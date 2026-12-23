import type { Place } from './city.ts'
import type { Routine } from './stories.ts'
import type { Crossing } from './incident.ts'

// A passer-by reads a list, goes through the door, collects a bag and
// walks out the other way. Ease only the first and last part of each leg.
function leg(t: number, seconds: number) {
  const ramp = 0.42
  if (t <= 0) return 0
  if (t >= seconds) return 1
  const near = Math.min(t, seconds - t)
  const amount = near < ramp ? near * near / (2 * ramp) : near - ramp / 2
  return t < seconds / 2 ? amount / (seconds - ramp) : 1 - amount / (seconds - ramp)
}
export function shoppingRun(q: Place, now: number) {
  const seconds = now / 1000 + q.id * 13.718
  const sign = Math.sign(q.z - q.road), side = Math.floor(seconds / 42) % 2 ? -1 : 1
  const t = seconds % 42, direction = sign > 0 ? Math.PI : 0
  const x = q.x + side * 6.2 * (1 - leg(t - 4, 5.6) - leg(t - 26, 5.6))
  const z = q.road + sign * (8.94 + 3.88 * (leg(t - 10, 3.6) - leg(t - 22, 3.6)))
  const walking = (t >= 4 && t < 9.6) || (t >= 10 && t < 13.6) || (t >= 22 && t < 25.6) || (t >= 26 && t < 31.6)
  const stroll = -side * Math.PI / 2
  const turn = (a: number, b: number, start: number, length = 0.65) => {
    const u = Math.max(0, Math.min(1, (t - start) / length))
    return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * u * u * (3 - 2 * u)
  }
  const yaw = t < 8 ? turn(direction, stroll, 3.45) :
    t < 19 ? turn(stroll, direction, 9.5) :
    t < 24 ? turn(direction, Math.PI - direction, 20.82, 1.18) :
    t < 30 ? turn(Math.PI - direction, stroll, 25.49) :
    t < 38 ? turn(stroll, Math.PI - direction, 31.42) : turn(Math.PI - direction, direction, 39.5, 1.68)
  const routine: Routine = walking ? 'walk' : t < 20 ? 'check' : 'look'
  return { id: 6300 + q.id, order: q.id, x, z, yaw, routine, bag: t >= 19 && t < 39 }
}

// The room is deeper than the storefront recess. Relate the visitor’s
// progress along that recess to the walk between the room door and till.
export function shopInterior(q: Place, a: Pick<Crossing, 'x' | 'z' | 'yaw'>) {
  const t = Math.min(1, (Math.abs(a.z - q.road) - 9.65) / 3.17)
  if (t <= 0 || Math.abs(a.x - q.x) > 0.55) return
  const side = q.id % 2 ? -1 : 1
  const x = side * (0.51 + 1.45 * Math.min(1, t * 1.8))
  const yaw = Math.PI + a.yaw - (q.z > q.road ? Math.PI : 0)
  return { x, z: 5.54 - t * 6.87, yaw }
}
