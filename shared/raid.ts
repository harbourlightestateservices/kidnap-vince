import { doorway, enclosed, inFront, localSpots, type Hide, type Spot } from './hiding.ts'
import { angle, canWalk, clamp, dist, toward, type Point, type Driver, type Step, type World } from './sim.ts'

export type Arrival = 'van' | 'helicopter' | 'boat' | 'foot'
export type Assignment = 'sweep' | 'watch' | 'pursue' | 'flank' | 'check' | 'listen' | 'track' | 'door' | 'decoy'
export type Officer = Point & {
  yaw: number
  y: number
  stride: number
  alert: boolean
  deployed: boolean
  task?: Assignment
  next?: Point
}
export type Clue = Point & { kind: 'sight' | 'noise' | 'phone' | 'print'; until: number }
export type Tracks = Point & { yaw: number; until: number }
export const searchTier = (sus: number) => sus >= 80 ? 2 : sus >= 50 ? 1 : 0
export const soundRange = (tier: number, phone: boolean) => (phone ? 17 : 6.8) + tier * 1.15
export type RaidState = {
  tier?: number
  clues?: Record<number, Clue>
  tracks?: Record<number, Tracks>
  lit?: Record<number, number>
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
    blocks?: import('./getaway.ts').Roadblock[]
    nextBlock?: number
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
  // All landmarks are cardinal. Only a quarter-turn swaps depth and width.
  const side = Math.abs(c.facing ?? 0) === Math.PI / 2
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
export function beamRange(w: World, o: Point, yaw: number, low: boolean, limit = Infinity) {
  const reach = Math.min(viewRange + (w.raid?.tier || 0), limit)
  return reach * trace(w, o, { x: o.x + reach * Math.sin(yaw), z: o.z - reach * Math.cos(yaw) }, low)
}
export const clearRoute = (w: World, a: Point, b: Point) => clearLine(w, a, b, true, true)
export const clearBeam = (w: World, a: Point, b: Point) => clearLine(w, a, b, false)
// Keep the original smoke radius near a vehicle, and test the whole sight
// line so that throwing smoke between a patrol and a friend protects them.
export function smokeScreen(w: World, a: Point, b: Point, radius: number) {
  if (!w.effects?.length) return false
  const dx = b.x - a.x, dz = b.z - a.z
  const square = dx * dx + dz * dz
  return w.effects.some(e => {
    if (e.id !== 28) return false
    const x = e.x - a.x, z = e.z - a.z
    const t = square ? clamp((x * dx + z * dz) / square, 0, 1) : 0
    return Math.hypot(x - t * dx, z - t * dz) < radius
  })
}
export function officerSees(w: World, o: Point & { yaw: number }, p: Pick<Driver, 'x' | 'z' | 'stance'>) {
  const d = dist(o, p)
  return (
    d <= viewRange + (w.raid?.tier || 0) &&
    (d < 0.92 || Math.abs(angle(toward(o, p) - o.yaw)) < viewAngle) &&
    clearLine(w, o, p, !!p.stance)
  )
}

// An ally can draw attention once per struggle. The same reach and physical
// blockers decide the on-screen action and whether the server accepts it.
export function distractTarget(w: World, i: number) {
  const r = w.raid, p = w.people[i]
  if (!r || w.zone !== 2 || r.pursuit?.kind === 'sea' || !p || p.seat >= 0 ||
    p.ring || p.arrestedAt !== undefined || r.hiding?.[i]?.inside || r.escaped?.[i]) return -1
  let best = -1, reach = 2.8
  for (const [j, q] of w.people.entries()) {
    if (q.ring?.kind !== 'swat' || q.seat >= 0) continue
    if (q.ring.helper === i) return -1
    if (q.ring.helpers) continue
    const d = dist(p, q)
    if (d <= reach && clearRoute(w, p, q)) {
      best = j
      reach = d
    }
  }
  return best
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

// A single room-time sweep drives the ground pool, minimap and detection,
// including with reduced motion enabled and on clients joining mid-search.
export type Beam = Point & { y: number; aim: Point; radius: number }
export const lightWarning = 360
export function searchBeam(w: World, r: RaidState, now: number, unit = 0): Beam | undefined {
  const airborne = r.mode === 'helicopter'
  const patrol = r.pursuit?.police[unit]
  if (!airborne && (!patrol || patrol.x < -200 || now < r.searchAt)) return
  const craft = airborne ? transport(r, now) : patrol!
  const offset = airborne ? 1.87 : r.mode === 'boat' ? -1.04 : 1.26
  const x = craft.x + offset * Math.sin(craft.yaw)
  const z = craft.z - offset * Math.cos(craft.yaw)
  const age = (now - r.searchAt) / 1000
  const sweep = Math.sin(age * (airborne ? 0.86 : 0.94) + unit * 1.91)
  const yaw = craft.yaw + sweep * (airborne ? 0.79 : 0.255)
  const reach = airborne ? 7.2 : 14.5 - offset
  const aim = { x: x + Math.sin(yaw) * reach, z: z - Math.cos(yaw) * reach }
  if (smokeScreen(w, craft, aim, 3.1)) return
  return {
    x,
    z,
    y: 'y' in craft ? craft.y - 0.89 : r.mode === 'boat' ? 2.49 : 2.64,
    aim,
    radius: (airborne ? 2.54 : 2.75) + 0.12 * (r.tier ?? 0),
  }
}

// Keep the arrest shot on an open side of a vehicle or doorway. The camera
// and both escorts rotate as a unit so the hands remain in view.
export function custodyView(w: World, p: Point, distance: number) {
  // Step clear of the open door for the custody shot. Keep the authoritative
  // player position untouched, including when an escort cannot fit outside.
  const door = w.raid?.cover.find(c => enclosed(c) && dist(p, c) < 2 && dist(p, doorway(c)) < 0.8)
  const outside = door && inFront(door, 2.96, door.kind === 'Recycling bin' ? 0.49 : 0)
  const mark = outside && clearRoute(w, p, outside) ? outside : p
  const angles = [0, 0.65, -0.65, 1.32, -1.32, 1.76, -1.76, 2.3, -2.3, Math.PI]
  if (door && mark !== p) angles.unshift(door.facing ?? 0)
  for (const d of [distance, distance * 0.77, distance * 0.58])
    for (const yaw of angles) {
      const q = { x: mark.x + Math.sin(yaw) * d, z: mark.z - Math.cos(yaw) * d, yaw, mark }
      if (clearLine(w, mark, q, false)) return q
    }
  return { x: p.x, z: p.z - distance, yaw: 0, mark: p }
}
