import { angle, clamp, type Body, type Input, type World } from '../shared/sim.ts'
import { capacity, vehicleOf } from '../shared/fleet.ts'
import { slope } from '../shared/blocks.ts'
import type { rideHandling } from '../shared/road.ts'
type Ride = (typeof rideHandling)[number]

// Clip only the top end. GPS requests a speed in m/s and needs accurate
// low-speed steering for tight turns, reverse manoeuvres and parking.
export function roadSpeed(v: Body, top: number) {
  return top * (1 - 0.00365 * (v.damage || 0))
}

export function payload(w: World, v: Body) {
  let seated = 0
  for (const p of w.people) if (p.seat >= 0 && vehicleOf(w, p.seat) === v) seated++
  // The solo driver is included in each ride's base acceleration rating.
  return Math.max(0, Math.min(capacity[w.ride || 0], seated) - 1) * 68
}

// Stop the old movement and its camera effects. Body damage belongs to
// the ride across checkpoints, driver changes and saved games.
export function stopRide(v: Body) {
  v.speed = v.slide = 0
  delete v.steering
  delete v.braking
  delete v.drift
  delete v.repair
  delete v.bump
  delete v.bumpAt
  delete v.impactX
  delete v.impactZ
}

export function recoverRide(v: Body, { x, z, yaw }: Pick<Body, 'x' | 'z' | 'yaw'>) {
  stopRide(v)
  Object.assign(v, { x, z, yaw })
}

// Only a real driver holding the brake can make repairs. Automatic stops
// for stale inputs, GPS, phone calls or a disconnected driver do not count.
export function serviceBrake(v: Body, dt: number, holding: boolean) {
  if (!holding || Math.hypot(v.speed, v.slide || 0) > 0.12) {
    delete v.repair
    return false
  }
  v.repair = (v.repair || 0) + dt / 3
  if (v.repair < 1 - 1e-6) return false
  delete v.damage
  delete v.dents
  delete v.repair
  return true
}

// Integrate tyres in the car's frame. Resolve collision impulses afterwards
// so a side impact is carried into the next substep just like cornering slip.
export function manual(
  v: Body, u: Input, ride: Ride, dt: number, target: number, boost: boolean, cargo = 0, winter = false,
) {
  const speed = Math.abs(v.speed)
  const load = clamp(speed / ride.speed, 0, 1.24)
  const reverse = u.go * v.speed < 0
  const braking = !!u.brake || reverse
  const previous = v.steering ?? 0
  const returning = Math.abs(u.steer) < Math.abs(previous) || previous * u.steer < 0
  const response = ride.response * (returning ? 1.68 : 1.14 - 0.18 * load)
  let wheel = previous + (u.steer - previous) * (1 - Math.exp(-response * dt))
  if (Math.abs(wheel) < 0.001) wheel = 0
  v.steering = wheel
  v.braking = braking && speed > 0.12

  // Lateral acceleration is speed times yaw rate. Beyond a gentle bend,
  // scrub takes power away from acceleration, then the front tyres start
  // to run wide. Low speed steering lock stays available for parking.
  const lock = 4 + 2.8 * clamp((speed - 3.6) / 4, 0, 1)
  const sideways = clamp((speed - 2.8) / 6, 0, 1)
  const brakeSlip = braking ? sideways : 0
  const steerRate = ride.turn * wheel * (1 - 0.18 * load * load)
  const demand = speed * Math.abs(steerRate) * sideways
  // A lightly loaded rear axle breaks away earlier on packed snow.
  const traction = (winter ? 0.89 - 0.18 * ride.tail : 1) * (1 - (v.damage || 0) * 0.0013)
  const capacity = (9 + ride.grip * 0.6) * traction
  const scrub = clamp((demand - 4) / (capacity - 4), 0, 1.3) ** 2
  // Braking into a turn unloads the rear axle. Cornering continues after
  // releasing the brake. Steering against the slide lets it hook up early.
  const counter = (v.slide || 0) * u.steer > 0.22
  const breakaway = !counter && u.brake && v.speed > 5
    ? clamp((Math.abs(wheel) - 0.31) * 2, 0, 1) * sideways * ride.tail
    : 0
  const previousDrift = v.drift || 0
  const recovery = breakaway > previousDrift ? 12 : counter || speed < 4 ? 12.4 : u.go > 0 ? 2.7 : 5.8
  const drift = breakaway + (previousDrift - breakaway) * Math.exp(-recovery * dt)
  if (drift > 0.005) v.drift = drift
  else if (previousDrift) delete v.drift
  const pull = ride.mass / (ride.mass + cargo)
  const launch = (1 - clamp(speed / 2.4, 0, 1)) ** 2
  const torque = 1.1 - (0.08 + ride.mass * 0.000061) * launch - 0.37 * load ** 3
  const requested = target * (1 - 0.16 * Math.min(1, scrub))
  const acceleration = braking
    ? ride.brake * (reverse && !u.brake ? 0.82 : 1) * (1 - 0.12 * scrub - 0.18 * drift) * (winter ? 0.82 : 1)
    : !u.go
      ? 2.66 + 1.03 * load * load + 1.7 * scrub
      : speed > Math.abs(requested)
        ? 4.6
        : ride.acc * (boost ? 1.52 : 1) * (torque - 0.17 * scrub) *
          (u.go > 0 ? pull * (1 - 0.004 * (v.damage || 0)) * (winter ? 0.93 : 1) : 1)

  // Project gravity along the road. Approach the requested speed from
  // either direction so a stopped vehicle stays put, even on the pass.
  const grade = 9.81 * Math.sin(slope(v.z)) * Math.cos(v.yaw)
  const delta = requested - v.speed
  const budget = Math.max(0.32, acceleration + Math.sign(delta) * grade) * dt
  v.speed += clamp(delta, -budget, budget)

  // Trail braking unloads the rear. The pickup loses more traction than
  // the sedan at the same steering angle and regains it more gradually.
  const rate = Math.sign(v.speed) * ride.turn * Math.min(Math.abs(v.speed) / lock, 1)
  const turn = rate * wheel * (1 - 0.18 * load * load + 0.23 * brakeSlip + 0.22 * drift - 0.082 * scrub) * dt
  const lateral = -(v.speed * Math.sin(turn)) * (0.49 + 0.38 * brakeSlip + 0.09 * scrub + 0.2 * drift) * sideways
  const grip = Math.max(1.42, (ride.grip * (1 - 0.38 * brakeSlip - 0.42 * drift) - 1.25 * scrub) * traction)
  const fade = Math.exp(-grip * dt)
  // Integrate the sustained cornering force analytically for consistent
  // handling at both 25 Hz and split catch-up ticks.
  const slide = (v.slide || 0) * fade + (lateral * (1 - fade)) / Math.max(0.00001, grip * dt)
  return { yaw: angle(v.yaw + turn), slide }
}
