import { places } from '../city.ts'
import type { FlightState } from './flight.ts'

export interface Point {
  x: number
  z: number
}
export interface AirPoint extends Point {
  y: number
}
export const airport = { x: 1696, z: -521 }
export const gates = [airport.x - 12.6, airport.x, airport.x + 12.6]
export const approach = airport.z - 36
export const takeoff = 3380
export const touchdown = 3460
export const range = 49
export const approachSpeed = 23
export const roof = 34
export const ceiling = 141
export const bounds = { west: -46, east: 1880, north: -618, south: 112 }
export const cruise = 58
export const clamp = (x: number, min = 0, max = 1) => Math.max(min, Math.min(max, x))
export const delta = (x: number) => Math.atan2(Math.sin(x), Math.cos(x))
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const bearing = (a: Point, b: Point) => Math.atan2(b.x - a.x, a.z - b.z)
export const ease = (v: number) => {
  const s = clamp(v)
  return s * s * (3 - 2 * s)
}

// The skids touch the road. The actor steps onto the side of the same
// street as the venue entrance. No approximate or off-map destinations.
export const pads = places
  .filter(
    (q) =>
      q.id !== 47 &&
      q.road >= -511 &&
      q.road <= -29 &&
      Math.abs(q.z - q.road) <= 12 &&
      distance(q, airport) > 126,
  )
  .map((q) => ({ id: q.id, name: q.name, x: q.x, z: q.road, exit: q.road + Math.sign(q.z - q.road) * 7.65 }))
export type Pad = (typeof pads)[number]
export const padById = (id: number) => pads.find((a) => a.id === id)
export function nearestPad(p: Point, preferred = -1, radius = range) {
  let nearest: Pad | undefined,
    best = radius
  for (const pad of pads) {
    const d = distance(p, pad)
    if (pad.id === preferred && d <= radius) return pad
    if (d < best) {
      nearest = pad
      best = d
    }
  }
  return nearest
}

// Luggage carts divide the apron into three lanes. All three routes are
// clear on the centreline, with space to change lanes behind each cart.
export const carts = [-1, 1].flatMap((side) =>
  [11, 22, 31].flatMap((depth, i) => [
    { x: airport.x + side * 6.3, z: airport.z - depth, w: i === 1 ? 2.39 : 1.75, d: 1.03 },
    { x: airport.x + side * 18.8, z: airport.z - depth + 1.36, w: 1.81, d: 0.93 },
  ]),
)
export function blocked(x: number, z: number, extra = 0.35) {
  return carts.some((o) => Math.abs(o.x - x) < o.w + extra && Math.abs(o.z - z) < o.d + extra)
}
export interface Guard extends Point {
  yaw: number
  distracted: boolean
}
export const beamDepth = 9.1,
  beamSpread = 0.56
export function guards(d: FlightState, elapsed: number): Guard[] {
  const t = elapsed * 0.001
  return [0, 1].map((i) => {
    const phase = t * (0.54 + 0.098 * i) + d.watch + i * 2.48
    const distracted = d.decoy > 0 && elapsed < d.decoy
    const turn =
      d.decoy <= 0
        ? 0
        : distracted
          ? ease((elapsed - d.decoy + 5090) / 310)
          : 1 - ease((elapsed - d.decoy) / 310)
    return {
      x: airport.x + Math.sin(phase) * 13.85,
      z: airport.z - (i ? 29.6 : 16.35),
      yaw: 0.42 * Math.cos(phase * 1.11) + turn * Math.PI * (i ? -1 : 1),
      distracted,
    }
  })
}
export function lit(p: Point, g: Guard) {
  if (g.distracted) return false
  const dx = p.x - g.x,
    dz = p.z - g.z
  if (Math.hypot(dx, dz) < 1.62) return true
  const forward = dz * Math.cos(g.yaw) + dx * Math.sin(g.yaw)
  if (
    forward < 0 ||
    forward > beamDepth ||
    Math.abs(dx * Math.cos(g.yaw) - dz * Math.sin(g.yaw)) > forward * beamSpread + 0.35
  )
    return false
  for (let j = 1; j <= 8; j++) if (blocked(g.x + (dx * j) / 9, g.z + (dz * j) / 9, 0)) return false
  return true
}

// Floating wedding luggage is optional. The first two bags are on the
// recommended westbound flight from any of the three hangars.
export const cargo: AirPoint[] = [
  { x: 1506, z: -463, y: 58 },
  { x: 1316, z: -365, y: 61 },
  { x: 945, z: -242, y: 78 },
  { x: 1175, z: -95, y: 49 },
  { x: 687, z: -430, y: 73 },
  { x: 520, z: -189, y: 59 },
  { x: 277, z: -91, y: 57 },
  { x: 861, z: -123, y: 68 },
  { x: 1607, z: -232, y: 79 },
  { x: 1226, z: -515, y: 69 },
  { x: 386, z: -342, y: 57 },
  { x: 109, z: -421, y: 63 },
]
export const pickupRadius = 24,
  balloonRadius = 23
const routes = [
  [1537, -358, 56],
  [1363, -460, 66],
  [1416, -176, 55],
  [1200, -367, 59],
  [884, -401, 74],
  [830, -194, 64],
  [513, -110, 54],
  [333, -467, 73],
  [651, -311, 53],
  [388, -264, 59],
]
export function gusts(elapsed: number) {
  return routes.map(([x, z, y], i) => ({
    x: x + 24 * Math.sin(0.0004 * elapsed + i * 1.64),
    y: y + 9 * Math.cos(0.00069 * elapsed + i * 2.11),
    z: z + 25 * Math.cos(0.00049 * elapsed + i * 4.64),
  }))
}
export const airDistance = (a: AirPoint, b: AirPoint) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
export function bagCount(bits: number) {
  let count = 0
  for (let n = bits; n; n &= n - 1) count++
  return count
}
