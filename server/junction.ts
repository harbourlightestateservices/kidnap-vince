import { nearestCross, streets } from '../shared/blocks.ts'
import { weatherFront } from '../shared/weather.ts'
import { paradePace } from '../shared/fair.ts'
import { rideHandling, roadZ, trafficBuffer } from '../shared/road.ts'
import { clamp, type Body, type Motorist, type Point, type World } from '../shared/sim.ts'

// Give a vehicle that already entered the intersection time to clear it.
// At the stop line, player traffic has priority, then the avenue, then
// cars entering from a side street. Following traffic brakes in its lane.
export function yieldAt(w: World, a: Motorist, speed: number, cars: Motorist[], fleet = w.fleet ?? [w.van]) {
  const vertical = (a.street ?? 0) > streets.length
  const x = nearestCross(a.x),
    coast = roadZ(x)
  if (Math.abs(a.x - x) > 30) return speed
  const z = Math.abs(coast - a.z) < 31 ? coast : streets.find((t) => Math.abs(t - a.z) < 31)
  if (z === undefined) return speed
  const along = (vertical ? z - a.z : x - a.x) * a.dir
  // A braking car can overrun the stop line by one car length. Keep it
  // yielding through that margin instead of restarting into the junction.
  if (along < 5.9 || along > 27) return speed
  const conflicts = (b: Body, other?: Motorist) => {
    if (a === b) return false
    const dx = x - b.x,
      dz = z - b.z
    if (Math.abs(dx) > 29 || Math.abs(dz) > 29) return false
    // Even the priority street needs a clear exit. A queue on the far
    // side would leave us stopped broadside in the crossing.
    const exit = -(vertical ? dz : dx) * a.dir
    if (
      Math.abs(b.speed) < 0.65 &&
      exit > 0 &&
      exit < 13 &&
      Math.abs(vertical ? b.x - a.x : b.z - a.z) < 2.25
    )
      return true
    const f = dx * Math.sin(b.yaw) - dz * Math.cos(b.yaw)
    const side = dx * Math.cos(b.yaw) + dz * Math.sin(b.yaw)
    if (Math.abs(side) > 7.5 || f < -5) return false
    const gap = Math.max(Math.abs(dx), Math.abs(dz))
    if (!other) {
      // A driver behind us in our own lane is following, not crossing.
      // Braking for them would trap both cars at the line indefinitely.
      if ((vertical ? -Math.cos(b.yaw) : Math.sin(b.yaw)) * a.dir > 0.8 && f > along) return false
      // A stopped car on the far pavement is shopping, not merging.
      if (Math.abs(b.speed) < 0.25 && gap > 8.6) return false
      return gap < Math.max(13, Math.abs(b.speed) * 2.82)
    }
    const cross = (other.street ?? 0) > streets.length
    if (cross === vertical) {
      if (!vertical || a.dir === other.dir) return false
      return gap < 8.1 && Math.abs(dz) > Math.abs(dx) && Math.abs(dx) < 2
    }
    // Two stopped cars just over the line still have a clear lane in
    // front of them. The avenue has priority in this overlap, too.
    if (gap < 5.9 || (gap < 7.6 && (vertical || other.speed > 0.32))) return true
    if (vertical) return other.speed > 0.32 && f < 5 + other.speed * 2.24
    return false
  }
  if (fleet.some((v) => conflicts(v)) || cars.some((v) => conflicts(v, v))) {
    return Math.min(speed, Math.max(0, (along - 10.1) * 1.4))
  }
  return speed
}

// Both road networks use the same stopping distance and brake lights.
// Check feet on the actual driving line and anticipate a player stepping
// across it. Someone standing on the pavement should not block a lane.
export function driveTraffic(
  w: World,
  a: Motorist,
  speed: number,
  now: number,
  dt: number,
  power: number,
  onFoot: World['people'],
) {
  const s = Math.sin(a.yaw),
    c = Math.cos(a.yaw)
  speed = Math.min(speed, paradePace(w.city, a))
  const weather = w.city?.clock
  if (weather) {
    const caution = weather.season === 2 ? 0.27 : weather.season === 3 ? 0.21 : 0.13
    speed = Math.min(speed, 8.5 * (1 - caution * weatherFront(weather)))
  }
  const avoid = (p: Point & { yaw: number }, pace: number) => {
    const dx = p.x - a.x,
      dz = p.z - a.z
    if (Math.abs(dx) > 18 || Math.abs(dz) > 18) return
    const gap = dx * s - dz * c
    if (gap <= 0 || gap > 16) return
    const across = dx * c + dz * s
    if (Math.abs(across) > 1.48) {
      if (!pace) return
      const crossing = Math.sin(p.yaw - a.yaw) * pace
      const time = clamp((gap - 2.2) / Math.max(3, a.speed), 0, 1.4)
      if (Math.abs(across + crossing * time) > 1.48) return
    }
    speed = Math.min(speed, Math.max(0, gap - 3.9) * 1.27)
  }
  // A driver at the line may have stopped just short of a passing van.
  // Wait for the back corner, even after its centre has left the junction.
  if (speed > 0 && a.speed < 2.5) {
    for (const v of w.fleet ?? [w.van]) {
      const dx = v.x - a.x,
        dz = v.z - a.z
      if (Math.abs(dx) > 8 || Math.abs(dz) > 8) continue
      const gap = dx * s - dz * c
      const align = Math.abs(Math.cos(v.yaw - a.yaw))
      if (gap <= 0 || align > 0.8) continue
      const side = Math.sqrt(1 - align * align)
      const hull = rideHandling[w.ride ?? 0]
      const length = hull.halfLength * align + hull.halfWidth * side
      const width = hull.halfWidth * align + hull.halfLength * side
      if (
        gap < length + trafficBuffer.halfLength + 0.45 &&
        Math.abs(dx * c + dz * s) < width + trafficBuffer.halfWidth + 0.1
      )
        speed = 0
    }
  }
  for (const p of onFoot) avoid(p, p.speed)
  if (w.crossings) for (const p of w.crossings) avoid(p, 0)
  if ((a.yieldUntil ?? 0) > now || speed < 0.14) speed = 0
  if (speed < a.speed - 0.32 || speed === 0) a.braking = true
  else if (a.braking) delete a.braking
  a.speed += clamp(speed - a.speed, -12 * dt, power * dt)
}
