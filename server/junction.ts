import { nearestCross, streets } from '../shared/blocks.ts'
import { roadZ } from '../shared/road.ts'
import type { Body, Motorist, World } from '../shared/sim.ts'

// Give a vehicle that already entered the intersection time to clear it.
// At the stop line, player traffic has priority, then the avenue, then
// cars entering from a side street. Following traffic brakes in its lane.
export function yieldAt(w: World, a: Motorist, speed: number, cars: Motorist[]) {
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
  if (w.fleet?.some((v) => conflicts(v)) || cars.some((v) => conflicts(v, v))) {
    return Math.min(speed, Math.max(0, (along - 10.1) * 1.4))
  }
  return speed
}
