import { stopX } from './road.ts'
import type { Body, Point } from './sim.ts'

export const introMs = 5200
export const turnMs = 3900
export const escapeMs = 7200
export const drivewayHeight = (z: number) => 0.008 + 0.17 * Math.max(0, Math.min(1, (-z - 39) / 1.5))
export const garages = Array.from({ length: 10 }, (_, j) => stopX(j) - 5)
export const entrances = garages.flatMap((center) =>
  [-1, 1].map((side) => ({ center, side, x: center + side * 15, z: -40 })),
)
export type Entrance = (typeof entrances)[number]
export type PullIn = { door: Entrance; from: Body; start: number; exit?: number; slot: number }
export type RoadSearch = {
  launch: Entrance
  dir: number
  hide?: PullIn
  contact?: number
  lost?: boolean
  noiseUntil?: number
  search?: number
  stalledSince?: number
}

export function closestEntrance(v: Point, maxX: number) {
  let best = entrances[0],
    gap = Infinity
  for (const a of entrances) {
    const d = Math.hypot(a.x - v.x, a.z - v.z)
    if (a.x <= maxX && d < gap) {
      best = a
      gap = d
    }
  }
  return best
}
// The tap zone spans both lanes, including a long vehicle pressed against the kerb.
// Direct steering uses the much narrower opening between the gate posts.
export function nearbyEntrance(v: Point, grace = 0) {
  if (v.z > -27 || v.z < -42.5) return
  const door = closestEntrance(v, Infinity)
  if (Math.abs(v.x - door.x) <= 16 + grace) return door
}

export function facingEntrance(v: Body, door: Entrance, halfLength: number) {
  const forward = Math.cos(v.yaw)
  const noseX = v.x + halfLength * Math.sin(v.yaw)
  return forward > 0.46 && v.z - halfLength * forward <= -38.45 && Math.abs(noseX - door.x) <= 5.5
}

// Cubic paths are in actual street coordinates. Both ends have a tangent
// aligned with the road or the garage so the cars turn on their wheels.
function curve(a: Point, b: Point, c: Point, d: Point, t: number) {
  const u = 1 - t
  const component = (key: 'x' | 'z') =>
    u * u * u * a[key] + 3 * t * u * u * b[key] + 3 * t * t * u * c[key] + t * t * t * d[key]
  const slope = (key: 'x' | 'z') =>
    u * u * (b[key] - a[key]) + 2 * t * u * (c[key] - b[key]) + t * t * (d[key] - c[key])
  return { x: component('x'), z: component('z'), yaw: Math.atan2(slope('x'), -slope('z')) }
}
export function rollout(a: Entrance, dir: number, t: number) {
  const z = -34 + dir * 2.6
  return curve({ x: a.x, z: -53 }, { x: a.x, z: -39 }, { x: a.x, z }, { x: a.x + dir * 17, z }, t)
}
export function alleyPose(h: PullIn, t: number) {
  const { door: a, from: v, slot } = h
  const z = -52.4 - (slot % 2) * 2.8
  const x = a.center + (Math.floor(slot / 2) - 1) * 4.8
  if (t < 0.52) {
    const lead = Math.max(1.4, Math.min(6, Math.abs(a.x - v.x) * 0.6))
    return curve(
      v,
      { x: v.x + Math.sin(v.yaw) * lead, z: v.z - Math.cos(v.yaw) * lead },
      { x: a.x, z: -37 },
      { x: a.x, z: -43 },
      t / 0.52,
    )
  }
  const u = (t - 0.52) / 0.48
  return curve({ x: a.x, z: -43 }, { x: a.x, z }, { x: a.x - a.side * 6, z }, { x, z }, u * (1 + u - u * u))
}
