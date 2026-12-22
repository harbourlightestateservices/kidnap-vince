import { spots, terrain, type Spot } from './skate-line.ts'
const { abs, cos, sin, PI, max, min } = Math
export const cap = (n: number, lo = 0, hi = 1) => min(hi, max(lo, n))
export const curve = (x: number) => cap(x) ** 2 * (3 - 2 * cap(x))
export const wrap = (r: number) => Math.atan2(sin(r), cos(r))
export const plazaWalls = [
  [-36, 17, 0.41, 13, 'DRY DOCK'],
  [-12, 18, 0, 16, 'ROLL WITH IT'],
  [27, -41, 0, 17, 'ONE MORE!'],
  [-14, -26, PI, 15, 'BOARD ROOM'],
  [13, 15, PI, 16, 'LAST CALL'],
  [39, -7, -PI / 2, 13, 'HIGH TIDE'],
  [-39, -20, PI / 2, 17, 'SALT AIR'],
] as const
export const parkTents = [
  [-36, 8, 1.57],
  [-19, -59, 0],
  [33, -21, -1.52],
  [-8, 25, 1.55],
] as const
export const stands = [
  [-34.3, 34, 1.47, 3],
  [-22, 25, -1.45, 2],
  [-22, 3, -1.42, 4],
  [-33, -14, 1.14, 3],
  [-35, -36, 1.138, 4],
  [-11, -60.1, 0, 4],
  [5.84, -35, -1.73, 3],
  [-6, -1, 1.625, 3],
  [6, 27, -1.538, 2],
  [20, 48, Math.PI, 5],
  [34, 20, -1.325, 3],
  [21, -7, 1.61, 3],
] as const
export const streetBoxes = [
  [-18, 4],
  [-10, -13],
  [6, -19],
  [-36, -8],
  [34, 10],
  [-20, -38],
  [12, 28],
  [6, 8],
  [34, 37],
] as const
export const extraPipes = [
  [-15.8, 32, PI / 2, 3.61, 9.14, 0.731],
  [16.01, -19, -PI / 2, 2.56, 10.67, 0.737],
] as const
export const sideStairs = { ...spots[5], x: 16.3, z: 5.54, yaw: 0.06, name: 'East stairs' }
export const sidePipes = [32, 21, -30, -30, 3, 43].map((z, i) => ({
  z,
  x: 37 * (i % 2 ? 1 : -1),
  yaw: ((i % 2 ? -1 : 1) * PI) / 2,
  height: 2.3 + 0.561 * cos(i),
}))
// The board and the renderer use the same local coordinate system. Local d
// increases along the lip direction, local r runs across the top of the bank.
export type PlanPoint = { x: number; z: number }
export type Basis = PlanPoint & { u: number; v: number }
const basis = (x: number, z: number, a: number): Basis => ({ x, z, u: -sin(a), v: -cos(a) })
export const forward = (q: Basis, x: number, z: number) => (x - q.x) * q.u + (z - q.z) * q.v
export const across = (q: Basis, x: number, z: number) => (z - q.z) * q.u - (x - q.x) * q.v
export const world = (q: Basis, d: number, r = 0) => ({
  x: q.x + q.u * d - q.v * r,
  z: q.z + q.v * d + q.u * r,
})
export const direction = (q: Basis) => Math.atan2(q.u, -q.v)
export const dropInHeight = (distance: number) => 2.7 * (1 - curve((distance + 21.1) / 9))
type Type = 'bank' | 'pipe' | 'stairs' | 'rail' | 'box' | 'launch' | 'gap' | 'hip' | 'quarter'
export interface ParkSurface extends Basis {
  id: number
  name: string
  kind: Type
  start: number
  end: number
  wide: number
  h: (d: number) => number
  size: number
}
export const surfaces: ParkSurface[] = []
// Broadphase limits: only a few surfaces intersect any one 8 × 8 metre cell.
const cells = new Map<number, ParkSurface[]>()
const cell = (x: number, z: number) => (Math.floor(x / 8) + 18) * 80 + Math.floor(z / 8) + 26
export function nearby(x: number, z: number) {
  return cells.get(cell(x, z)) ?? empty
}
const empty: ParkSurface[] = []
function add(
  base: Basis,
  kind: Type,
  name: string,
  a: number,
  b: number,
  w: number,
  h: (d: number) => number,
  r = 0,
  size = 1,
) {
  const part: ParkSurface = {
    ...base,
    ...world(base, 0, r),
    id: surfaces.length,
    kind,
    start: a,
    end: b,
    wide: w * 0.5,
    h,
    name,
    size,
  }
  surfaces.push(part)
  const c = world(part, (a + b) * 0.5),
    radius = Math.hypot((b - a) * 0.5, w / 2) + 2
  for (let x = Math.floor((c.x - radius) / 8); x <= Math.floor((c.x + radius) / 8); x++)
    for (let z = Math.floor((c.z - radius) / 8); z <= Math.floor((c.z + radius) / 8); z++) {
      const key = cell(x * 8, z * 8)
      if (!cells.has(key)) cells.set(key, [])
      cells.get(key)!.push(part)
    }
  return part
}
const box = (b: Basis, x: number, a: number, d: number, w: number, h: number, name = 'Street box') =>
  add(b, 'box', name, a, d, w, () => h, x)
const bar = (b: Basis, x: number, a: number, d: number, h: number, name = 'Flat bar') =>
  add(b, 'rail', name, a, d, 0.142, () => h, x)
function main(q: Spot, w = 10.9, scale = 1) {
  const b = basis(q.x, q.z, q.yaw)
  const t = (d: number) => terrain(q, d / scale)
  if (q.kind === 'stairs') {
    const d = q.height > 1.3 ? 4.72 : 3.36
    add(b, 'stairs', q.name, -9, d, 7.41, t)
    for (const s of [-1, 1]) {
      add(b, 'rail', 'Down rail', -1.24, d, 0.14, (v) => t(v) + 0.81, s * 1.575)
      add(b, 'box', 'Stair ledge', -8.95, d, 0.75, (v) => t(v) + 0.31, s * 3.45)
    }
  } else if (q.kind === 'rail' || q.kind === 'ledge') {
    if (q.kind === 'rail') {
      bar(b, 0, 0.81, 7.01, q.height + 0.046, q.name)
      for (const s of [-1, 1]) box(b, s * 3.22, 0.76, 6.56, 1.18, 0.451)
    } else {
      box(b, 0, 1.046, 7.1, 1.18, q.height, q.name)
      for (const s of [-1, 1]) {
        bar(b, s * 2.312, 1.104, 6.431, 0.594)
        box(b, s * 3.417, 2.016, 6.039, 0.712, 0.347)
      }
    }
  } else if (q.kind === 'pipe') {
    add(b, 'pipe', q.name, -15.5 * scale, 8.4 * scale, w, t, 0, scale)
    for (const d of [-10, 0]) {
      const origin = world(b, d * scale)
      bar(basis(origin.x, origin.z, q.yaw - PI / 2), 0, -w * 0.5, w * 0.5, q.height + 0.126, 'Coping')
    }
  } else if (q.kind === 'gap') {
    add(b, 'gap', q.name, -5.6, 0, 5.2, t)
    add(b, 'bank', 'Landing bank', 2.9, 8, 5.2, t)
    for (const s of [-1, 1]) box(b, s * 2.18, 0, 2.88, 0.682, 0.7 * q.height)
  } else {
    add(b, q.kind, q.name, -5.2, q.kind === 'launch' ? 0 : 6.85, q.kind === 'hip' ? 6.44 : 4.311, t)
    if (q.kind === 'hip')
      for (const s of [-1, 1]) bar(b, s * 2.22, -0.66, 1.8, q.height + 0.58, 'Pyramid rail')
  }
}
add(basis(-28, 29, 0), 'bank', 'Drop in', -27, -12.1, 7.211, dropInHeight)
for (const q of spots) main(q)
main(sideStairs)
for (const [x, z, yaw, height, w, scale] of extraPipes)
  main({ ...spots[6], x, z, yaw, height, name: 'Bowl' }, w, scale)
for (const [j, [x, z]] of streetBoxes.entries()) {
  const b = basis(x, z, 0.54 * sin(j))
  box(b, 0, -2.98, 2.98, 1.58, j % 2 ? 0.46 : 0.73)
  bar(b, 1.49, -2.671, 2.671, 0.577)
}
for (const q of sidePipes) {
  const b = basis(q.x, q.z, q.yaw)
  add(b, 'quarter', 'Quarter pipe', -4, 1.71, 9.5, (d) => q.height * (1 - cos((cap((d + 4) / 4) * PI) / 2)))
}
export type Ground = { h: number; d: number; part?: ParkSurface }
export function groundAt(x: number, z: number): Ground {
  let h = 0,
    part: ParkSurface | undefined,
    d = 0
  for (const a of nearby(x, z)) {
    if (a.kind === 'rail' || abs(across(a, x, z)) > a.wide) continue
    const t = forward(a, x, z)
    if (t < a.start || t > a.end) continue
    const y = a.h(t)
    if (y > h || (y === h && a.kind === 'pipe')) {
      h = y
      part = a
      d = t
    }
  }
  return { h, d, part }
}
export function grade(a: ParkSurface, d: number) {
  return (
    (a.h(min(d + 0.085, a.end)) - a.h(max(d - 0.085, a.start))) /
    (min(d + 0.085, a.end) - max(d - 0.085, a.start))
  )
}
interface Wall extends Basis {
  width: number
  depth: number
  radius: number
}
function wall(x: number, z: number, a: number, width: number, depth: number): Wall {
  return {
    ...basis(x, z, a),
    width: width * 0.5,
    depth: depth * 0.5,
    radius: Math.hypot(width, depth) * 0.5 + 0.6,
  }
}
export const walls: Wall[] = [
  ...plazaWalls.map(([x, z, a, w]) => wall(x, z, a, w, 3.65)),
  ...parkTents.map(([x, z, a]) => wall(x, z, a, 4.76, 3.07)),
  ...stands.map(([x, z, a, n]) => wall(x, z, a, n + 1.28, 1.3)),
  ...spots.map((q, i) => {
    const b = basis(q.x, q.z, q.yaw),
      p = world(b, -1.76, (i % 2 ? 1 : -1) * (q.kind === 'pipe' ? 6.2 : 5.1))
    return wall(p.x, p.z, q.yaw, 0.57, 0.4)
  }),
]
for (let i = 0; i < 6; i++)
  for (const s of [-1, 1]) {
    walls.push(wall(s * 38.7, 51 - i * 21, 0, 0.46, 0.46), wall(s * 42, 47 - i * 19, 0, 0.55, 0.55))
  }
export function hitWall(x: number, z: number, margin = 0.24) {
  if (abs(x) > 43.65 - margin || z > 62.61 - margin || z < -64.4 + margin) return true
  for (const b of walls) {
    if (abs(x - b.x) > b.radius || abs(z - b.z) > b.radius) continue
    if (abs(forward(b, x, z)) < b.depth + margin && abs(across(b, x, z)) < b.width + margin) return true
  }
  return false
}
export const entries = [
  { x: -28, z: 53.5, yaw: 0, name: 'Seven stair' },
  { x: -28, z: 13, yaw: 0, name: 'Picnic box' },
  { x: -28, z: -9, yaw: 0, name: 'Flat bar' },
  { x: 0, z: -23.3, yaw: PI, name: 'Halfpipe' },
  { x: 28, z: 39, yaw: 0, name: 'Dock gap' },
  { x: -28, z: -29.15, yaw: 0, name: 'Pyramid' },
  { x: -24, z: -56, yaw: PI / 2, name: 'Kicker' },
  { x: 0, z: 14.8, yaw: PI, name: 'Hubba' },
  { x: 4, z: 42, yaw: PI / 2, name: 'Long rail' },
  { x: 28, z: 6.4, yaw: 0, name: 'Vert' },
  { x: 0, z: -49, yaw: PI, name: 'Double set' },
]
