import { angle, clamp, type Body, type Input } from '../shared/sim.ts'
import { slope } from '../shared/blocks.ts'
import type { rideHandling } from '../shared/road.ts'
type Ride = (typeof rideHandling)[number]

// Integrate tyres in the car's frame. Resolve collision impulses afterwards
// so a side impact is carried into the next substep just like cornering slip.
export function manual(v: Body, u: Input, ride: Ride, dt: number, target: number, boost: boolean) {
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
  const capacity = 9 + ride.grip * 0.6
  const scrub = clamp((demand - 4) / (capacity - 4), 0, 1.3) ** 2
  const requested = target * (1 - 0.16 * Math.min(1, scrub))
  const acceleration = braking
    ? ride.brake * (reverse && !u.brake ? 0.82 : 1) * (1 - 0.12 * scrub)
    : !u.go
      ? 2.66 + 1.03 * load * load + 1.7 * scrub
      : speed > Math.abs(requested)
        ? 4.6
        : ride.acc * (boost ? 1.52 : 1) * (1.06 - 0.18 * load * load - 0.2 * scrub)

  // Project gravity along the road. Approach the requested speed from
  // either direction so a stopped vehicle stays put, even on the pass.
  const grade = 9.81 * Math.sin(slope(v.z)) * Math.cos(v.yaw)
  const delta = requested - v.speed
  const budget = Math.max(0.32, acceleration + Math.sign(delta) * grade) * dt
  v.speed += clamp(delta, -budget, budget)

  // Trail braking unloads the rear. The pickup loses more traction than
  // the sedan at the same steering angle and regains it more gradually.
  const rate = Math.sign(v.speed) * ride.turn * Math.min(Math.abs(v.speed) / lock, 1)
  const turn = rate * wheel * (1 - 0.18 * load * load + 0.23 * brakeSlip - 0.082 * scrub) * dt
  const lateral = -(v.speed * Math.sin(turn)) * (0.49 + 0.38 * brakeSlip + 0.09 * scrub) * sideways
  const grip = ride.grip * (1 - 0.43 * brakeSlip) - 1.25 * scrub
  const fade = Math.exp(-grip * dt)
  // Integrate the sustained cornering force analytically for consistent
  // handling at both 25 Hz and split catch-up ticks.
  const slide = (v.slide || 0) * fade + (lateral * (1 - fade)) / Math.max(0.00001, grip * dt)
  return { yaw: angle(v.yaw + turn), slide }
}
