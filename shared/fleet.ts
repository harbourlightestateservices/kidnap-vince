import { rides } from './data.ts'
import { local, seatAt, dist, boarder, destination, type World, type Body, type Point } from './sim.ts'
export const capacity = [6, 6, 1, 3, 6, 6, 2, 2, 6, 6]
export const countFor = (ride: number) => 6 / capacity[ride]
export const rideOf = (w: World) => w.ride || 0
export const vehicleIndex = (w: World, seat: number) => Math.max(0, Math.floor(seat / capacity[rideOf(w)]))
export const vehicleOf = (w: World, seat: number) => w.fleet?.[vehicleIndex(w, seat)] || w.van
export const atWheel = (w: World, seat: number) => seat >= 0 && seat % capacity[rideOf(w)] === 0
export const openRide = (ride: number) => [2, 6, 7, 8].includes(ride)
export const seatHeight = [1.876, 1.62, 1.54, 1.27, 1.94, 1.39, 1.51, 1.59, 1.67, 1.8]
export function chairAt(ride: number, seat: number) {
  const id = seat % capacity[ride],
    x = id % 2 ? 0.47 : -0.47,
    row = Math.floor(id / 2)
  if (!ride) return seatAt(seat)
  if (ride === 2 || ride === 7) return { x: 0, z: ride === 2 ? 0.13 : id ? 0.54 : -0.39, yaw: 0 }
  if (ride === 6) return { x: x * 0.76, z: 0.14, yaw: 0 }
  if (ride === 3) return { x: id === 2 ? 0 : x, z: id === 2 ? 0.83 : -0.23, yaw: 0 }
  if (ride === 1) return { x, z: [-0.51, 0.34, 1.38][row], yaw: 0 }
  return { x, z: [-1, -1, 0, 0, -1.76, -1.12, 0, 0, -1, -1.34][ride] + row * 1.11, yaw: 0 }
}
export function rideLabel(ride: number) {
  const n = countFor(ride)
  return n === 1
    ? rides[ride]
    : n + ' × ' + ['', '', 'Moped', 'Sedan', '', '', 'Golf cart', 'Tandem', '', ''][ride]
}
export function arrival(w: World, k: number, origin = false) {
  const p = origin ? w.checkpoint : destination(w)
  const space = [0, 0, 2.2, 5.55, 0, 0, 3.95, 3.68, 0, 0][rideOf(w)]
  return local({ ...p, yaw: Math.PI / 2, speed: 0 }, 0, space * k)
}
export function setupFleet(w: World, ride: number) {
  w.ride = ride
  w.fleet = Array.from({ length: countFor(ride) }, (_, k) =>
    k ? { x: 0, z: k * ([2, 7].includes(ride) ? 3.3 : 5.2), speed: 0, yaw: 0 } : w.van,
  )
  w.parkedFleet = w.fleet.map(() => false)
  w.starts = w.fleet.map((v) => ({ ...v }))
}
export function mountPoint(w: World, n: number) {
  const ride = rideOf(w),
    v = vehicleOf(w, n),
    q = chairAt(ride, n)
  return local(v, q.x === 0 ? 0 : Math.sign(q.x) * (ride === 6 ? 0.72 : 1.01), q.z)
}
export function bestSeat(w: World, pos: Point) {
  const choices = Array.from({ length: 6 }, (_, j) => j).filter((k) => boarder(w, k) < 0)
  const cost = (n: number) => dist(pos, mountPoint(w, n)) + (atWheel(w, n) ? 0 : 1.25)
  return choices.sort((a, b) => cost(a) - cost(b))[0] ?? 0
}
export function rideSpot(w: World, n: number) {
  const k = vehicleIndex(w, n),
    v = vehicleOf(w, n),
    r = rideOf(w),
    q = chairAt(r, n)
  return local(v, q.x === 0 ? -0.92 : Math.sign(q.x) * (r === 6 ? 1.21 : 1.78), q.z)
}
export const dockable = (w: World, k: number) => {
  const v = w.fleet![k],
    q = arrival(w, k)
  return dist(v, q) < 4.2 && Math.abs(v.z - q.z) < 2.64
}
