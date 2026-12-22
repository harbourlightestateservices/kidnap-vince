import { angle, clamp, type Body, type Input } from '../shared/sim.ts'
import type { rideHandling } from '../shared/road.ts'
type Ride = (typeof rideHandling)[number]

// Integrate tyres in the car's frame. Resolve collision impulses afterwards
// so a side impact is carried into the next substep just like cornering slip.
export function manual(v: Body, u: Input, ride: Ride, dt: number, target: number, boost: boolean) {
  const speed = Math.abs(v.speed)
  const load = clamp(speed / ride.speed, 0, 1.24)
  const reverse = u.go * v.speed < 0
  const braking = !!u.brake || reverse
  const acceleration = u.brake
    ? ride.brake
    : reverse
      ? 0.82 * ride.brake
      : !u.go
        ? 2.66 + 1.03 * load * load
        : speed > Math.abs(target)
          ? 4.6
          : (boost ? ride.acc * 1.52 : ride.acc) * (1.06 - 0.18 * load * load)
  v.speed += clamp(target - v.speed, -acceleration * dt, acceleration * dt)

  const previous = v.steering ?? 0
  const returning = Math.abs(u.steer) < Math.abs(previous) || previous * u.steer < 0
  const response = ride.response * (returning ? 1.68 : 1.14 - 0.18 * load)
  let wheel = previous + (u.steer - previous) * (1 - Math.exp(-response * dt))
  if (Math.abs(wheel) < 0.001) wheel = 0
  v.steering = wheel
  v.braking = braking && speed > 0.12

  // More lock at low speeds for alley turns. Holding the brake allows
  // the rear to swing out at speed, with progressive recovery on release.
  const lock = 4 + 2.8 * clamp((speed - 3.6) / 4, 0, 1)
  const sideways = clamp((speed - 2.8) / 6, 0, 1)
  const brakeSlip = braking ? sideways : 0
  const rate = Math.sign(v.speed) * ride.turn * Math.min(Math.abs(v.speed) / lock, 1)
  const turn = rate * wheel * (1 - 0.18 * load * load + 0.23 * brakeSlip) * dt
  const lateral = -(v.speed * Math.sin(turn)) * (0.49 + 0.38 * brakeSlip) * sideways
  const grip = ride.grip * (1 - 0.43 * brakeSlip)
  const fade = Math.exp(-grip * dt)
  // Integrate the sustained cornering force analytically for consistent
  // handling at both 25 Hz and split catch-up ticks.
  const slide = (v.slide || 0) * fade + (lateral * (1 - fade)) / Math.max(0.00001, grip * dt)
  return { yaw: angle(v.yaw + turn), slide }
}
