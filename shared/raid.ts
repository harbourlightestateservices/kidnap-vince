import { localSpots, type Hide, type Spot } from './hiding.ts'
import { angle, canWalk, clamp, dist, toward, type Point, type Driver, type Step, type World } from './sim.ts'

export type Arrival = 'van' | 'helicopter' | 'boat' | 'foot'
export type Officer = Point & { yaw: number; y: number; stride: number; alert: boolean; deployed: boolean }
export type RaidState = {
  body?: boolean
  riders?: number[]
  interrupted: Step
  mode: Arrival
  started: number
  searchAt: number
  until: number
  landing: Point
  approach: Point[]
  officers: Officer[]
  cover: Spot[]
  hiding?: Record<number, Hide>
  spotted?: number[]
  escaped?: boolean[]
  pursuit?: {
    kind: 'road' | 'sea'
    roads?: import('./getaway.ts').RoadSearch[]
    anchor: number
    craft: import('./sim.ts').Body[]
    police: import('./sim.ts').Body[]
    progress: number[]
    gap: number[]
    boarded: boolean[]
  }
  routes: Point[][]
  exposure: number[]
  hidden: boolean[]
  karts: (Point & { angle: number; kart: number })[]
}
export const viewAngle = 0.97,
  viewRange = 13
export const coverWidth = 2.24,
  coverDepth = 1.2
export function insideBounds(c: Spot, p: Point, margin = 0) {
  const side = c.kind === 'Closet' && !!c.facing
  return (
    Math.abs(c.x - p.x) < (side ? coverDepth : coverWidth) / 2 + margin &&
    Math.abs(c.z - p.z) < (side ? coverWidth : coverDepth) / 2 + margin
  )
}
export const insideCover = (_w: World, p: Point) => localSpots(p).some((c) => insideBounds(c, p, 0.25))

// Reuse the world's solid geometry so venue walls, cars, barriers and tag bunkers
// also stop searches. Standing players can be seen over low shelters.
function trace(w: World, a: Point, b: Point, low: boolean, walking = false) {
  const n = Math.ceil(dist(a, b) * 4)
  for (let j = 1; j <= n; j++) {
    const q = { x: a.x + ((b.x - a.x) * j) / n, z: a.z + ((b.z - a.z) * j) / n }
    if (!walking && w.effects?.some((e) => e.id === 28 && dist(q, e) < 3.1)) return (j - 1) / n
    if (
      !canWalk(q, w.van, w) ||
      (w.raid?.cover ?? localSpots(q)).some(
        (c) => (low || c.kind === 'Closet') && insideBounds(c, q, walking ? 0.25 : 0),
      )
    )
      return (j - 1) / n
  }
  return 1
}
const clearLine = (w: World, a: Point, b: Point, low: boolean, walking = false) =>
  trace(w, a, b, low, walking) === 1
export function beamRange(w: World, o: Point, yaw: number, low: boolean) {
  return (
    viewRange * trace(w, o, { x: o.x + viewRange * Math.sin(yaw), z: o.z - viewRange * Math.cos(yaw) }, low)
  )
}
export const clearRoute = (w: World, a: Point, b: Point) => clearLine(w, a, b, true, true)
export function officerSees(w: World, o: Point & { yaw: number }, p: Pick<Driver, 'x' | 'z' | 'stance'>) {
  const d = dist(o, p)
  return (
    d <= viewRange &&
    (d < 0.92 || Math.abs(angle(toward(o, p) - o.yaw)) < viewAngle) &&
    clearLine(w, o, p, !!p.stance)
  )
}
export function raidTarget(w: World, i: number): Point {
  const p = w.people[i],
    route = w.raid?.routes[i]
  return route?.findLast((q) => clearRoute(w, p, q)) ?? route?.[0] ?? p
}

// One path and room clock drive the transport on every client, including clients
// arriving halfway through a deployment. Models point along local -Z.
export const arrivalMs = 4900
export function transport(r: RaidState, now: number) {
  if (r.pursuit) {
    const q = r.pursuit.police[0]
    return { ...q, y: r.mode === 'boat' ? 0.09 : 0.02, t: 0 }
  }
  const t = clamp((now - r.started) / arrivalMs, 0, 1)
  const k = (1 - (1 - t) ** 1.7) * (r.approach.length - 1)
  const i = Math.min(Math.floor(k), r.approach.length - 2)
  const a = r.approach[i],
    b = r.approach[i + 1]
  return {
    x: a.x + (b.x - a.x) * (k - i),
    z: a.z + (b.z - a.z) * (k - i),
    yaw: toward(a, b),
    y: r.mode === 'helicopter' ? 5.5 + (1 - t) ** 2 * 11 : r.mode === 'boat' ? 0.09 : 0.021,
    t,
  }
}

// Keep the arrest shot on an open side of a vehicle or doorway. The camera
// and both escorts rotate as a unit so the hands remain in view.
export function custodyView(w: World, p: Point, distance: number) {
  for (const d of [distance, distance * 0.77, distance * 0.58])
    for (const yaw of [0, 0.65, -0.65, 1.32, -1.32, 1.76, -1.76, 2.3, -2.3, Math.PI]) {
      const q = { x: p.x + Math.sin(yaw) * d, z: p.z - Math.cos(yaw) * d, yaw }
      if (clearLine(w, p, q, false)) return q
    }
  return { x: p.x, z: p.z - distance, yaw: 0 }
}
