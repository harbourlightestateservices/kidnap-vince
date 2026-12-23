// Last Call. Metres, Y up, +X towards the Ferris wheel, +Z towards the dunes.
// All playable surfaces and cover are shared by movement, paint, sight and scenery.
export type XZ = { x: number; z: number }
export type XYZ = XZ & { y: number }
export const W = 54,
  D = 33,
  boatYaw = 0.423
export function offset(x: number, z: number, a: number, u: number, v: number) {
  const c = Math.cos(a),
    s = Math.sin(a)
  return { x: x + u * c - v * s, z: z + u * s + v * c }
}
export const boatPoint = (u: number, v: number) => offset(0, 0, boatYaw, u, v)
export const ground = (x: number, z: number) => {
  if (z < 20) return 0
  const west = Math.max(0, 1 - ((x + 29) / 12) ** 2 - ((z - 28) / 8) ** 2)
  const east = Math.max(0, 1 - ((x - 30) / 11) ** 2 - ((z - 29) / 8) ** 2)
  return west * west * 2.1 + east * east * 1.6
}
export type Part =
  | 'wall'
  | 'shell'
  | 'hull'
  | 'deck'
  | 'stairs'
  | 'wood'
  | 'tower'
  | 'car'
  | 'bin'
  | 'crate'
  | 'barrel'
  | 'rock'
  | 'screen'
  | 'bus'
  | 'mast'
  | 'cabin'
  | 'roof'
  | 'engine'
  | 'tyre'
  | 'rail'
  | 'cabinet'
  | 'pole'
export type Block = XYZ & {
  w: number
  d: number
  h: number
  a: number
  c: number
  s: number
  type: Part
  tone: number
  rise: number
  index: number
}
export const field: Block[] = [],
  ladders: (XZ & { top: number; land: XZ })[] = []
const edges: Block[][] = Array.from({ length: 32 * 22 }, () => [])
const bx = (x: number) => Math.min(31, Math.max(0, Math.floor((x + 64) * 0.25)))
const bz = (z: number) => Math.min(21, Math.max(0, Math.floor((z + 44) * 0.25)))
export const nearby = (x: number, z: number) => edges[bx(x) + 32 * bz(z)]
function part(
  type: Part,
  x: number,
  z: number,
  y: number,
  w: number,
  d: number,
  h: number,
  a = 0,
  tone = 0,
  rise = 0,
) {
  const c = Math.cos(a),
    s = Math.sin(a),
    p = { x, y, z, w, d, h, a, c, s, type, tone, rise, index: field.length }
  field.push(p)
  const dx = Math.abs((c * w) / 2) + Math.abs((s * d) / 2) + 1.1,
    dz = Math.abs((c * d) / 2) + Math.abs((s * w) / 2) + 1.1
  for (let i = bx(x - dx); i <= bx(x + dx); i++)
    for (let j = bz(z - dz); j <= bz(z + dz); j++) edges[i + 32 * j].push(p)
}
export const inside = (b: Block, x: number, z: number, r = 0) =>
  Math.abs((x - b.x) * b.c + (z - b.z) * b.s) < b.w / 2 + r &&
  Math.abs((z - b.z) * b.c - (x - b.x) * b.s) < b.d / 2 + r
const level = (b: Block, x: number, z: number) =>
  b.y +
  b.h +
  (b.rise ? b.rise * Math.min(1, Math.max(0, ((x - b.x) * b.c + (z - b.z) * b.s) / b.w + 0.5)) : 0)
export function deckAt(x: number, z: number, limit: number) {
  let best = ground(x, z)
  for (const b of nearby(x, z))
    if (b.y < limit && inside(b, x, z, 0.321)) {
      const high = level(b, x, z)
      if (high <= limit + 0.001 && high > best) best = high
    }
  return best
}
export function solid(x: number, z: number, y: number, h: number, r = 0.32) {
  if (Math.abs(x) > W - r || Math.abs(z) > D - r || ground(x, z) > y + 0.27) return true
  for (const b of nearby(x, z))
    if (b.y < y + h - 0.013 && inside(b, x, z, r)) {
      const top = level(b, x, z),
        base = top - b.h
      if (base < y + h - 0.013 && top > y + (b.rise ? 0.24 : 0.037)) return true
    }
  return false
}
// Clip the segment against all six planes in local space, including sloped boards.
function clip(b: Block, p: XYZ, dx: number, dy: number, dz: number) {
  const ax = (p.x - b.x) * b.c + (p.z - b.z) * b.s,
    az = (p.z - b.z) * b.c - (p.x - b.x) * b.s
  const vx = dx * b.c + dz * b.s,
    vz = dz * b.c - dx * b.s
  const slope = b.rise / b.w
  const ay = p.y - b.y - b.h / 2 - (ax + b.w / 2) * slope,
    vy = dy - vx * slope
  let lo = 0,
    hi = 1
  for (let j = 0; j < 3; j++) {
    const x = j === 0 ? ax : j === 1 ? ay : az,
      v = j === 0 ? vx : j === 1 ? vy : vz,
      half = (j === 0 ? b.w : j === 1 ? b.h : b.d) / 2
    if (Math.abs(v) < 0.000001) {
      if (Math.abs(x) > half) return 2
      continue
    }
    const t0 = (-half - x) / v,
      t1 = (half - x) / v
    lo = Math.max(lo, Math.min(t0, t1))
    hi = Math.min(hi, Math.max(t0, t1))
    if (lo > hi) return 2
  }
  return lo
}
const seen: number[] = []
let rayID = 0
export function hitField(p: XYZ, q: XYZ) {
  const dx = q.x - p.x,
    dy = q.y - p.y,
    dz = q.z - p.z,
    steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 1.75))
  let first = 2
  const id = ++rayID
  for (let j = 0; j <= steps; j++) {
    const f = j / steps,
      x = p.x + dx * f,
      z = p.z + dz * f
    if (f > first + 1 / steps) break
    if (p.y + dy * f < ground(x, z) || Math.abs(x) > W || Math.abs(z) > D) first = Math.min(f, first)
    for (const b of nearby(x, z)) {
      if (seen[b.index] === id) continue
      seen[b.index] = id
      if (Math.max(q.y, p.y) < b.y || Math.min(q.y, p.y) > b.y + b.h + b.rise) continue
      const distance = clip(b, p, dx, dy, dz)
      if (distance < first) first = distance
    }
  }
  return first
}
export const clearShot = (p: XYZ, q: XYZ) => hitField(p, q) > 1
export const spawn = (team: number, i: number) => ({
  x: (team ? 1 : -1) * (47.4 + 2.15 * (i % 3)),
  z: (team ? -1 : 1) * (16.55 + 2.6 * (Math.floor(i / 3) % 2)),
})
function stairs(x: number, z: number, y: number, run: number, width: number, rise: number, a: number) {
  part('stairs', x, z, y - 0.21, run, width, 0.21, a, 0, rise)
}
for (const k of [-1, 1]) {
  part('wall', 0, 33 * k, 0, 108, 0.3, 2)
  part('wall', 54 * k, 0, 0, 0.3, 66, 2, 0)
  // Two staggered exits. Wreck sight lines never lead into the starting pens.
  part('screen', 44.7 * k, -18 * k, 0, 0.45, 10, 4)
  part('screen', 50.8 * k, -12.9 * k, 0, 6, 0.45, 2.55)
  part('screen', 50.8 * k, -23 * k, 0, 6, 0.45, 2.55)
  part('screen', 40.5 * k, -25.3 * k, 0, 5.1, 0.35, 2.3, 0.25)
  part('screen', 40.5 * k, -10.7 * k, 0, 5.1, 0.35, 2.3, 0.25)
}
// Local +X runs from the stern to the bow. Four independent breaches.
function shipPart(
  t: Part,
  u: number,
  v: number,
  y: number,
  w: number,
  d: number,
  h: number,
  angle = 0,
  tone = 0,
) {
  const p = boatPoint(u, v)
  part(t, p.x, p.z, y, w, d, h, boatYaw + angle, tone)
}
for (const k of [-1, 1]) {
  for (const [x, length] of [
    [-16.625, 13.75],
    [0, 12.5],
    [14.6, 9.7],
  ])
    shipPart('hull', x, k * 7, 0, length, 0.42, 3.58, 0, k)
  shipPart('hull', 22.8, k * 3.63, 0, 10.15, 0.4, 3.58, -k * 0.77, k)
  shipPart('hull', -25.22, k * 5.4, 0, 4.85, 0.42, 3.58, k * 0.74, k)
  shipPart('deck', -23.55, k * 3, 3.3, 6.8, 6, 0.3)
  shipPart('deck', 21.1, k * 2.48, 3.3, 3.7, 4.95, 0.3)
  shipPart('deck', 24.2, k * 1.24, 3.3, 2.5, 2.48, 0.3)
  // Fore and aft gangways. One up from each side, with an open underpass.
  const p = boatPoint(-k * 15, k * 11.83)
  stairs(p.x, p.z, 0, 9.2, 3, 3.6, boatYaw - (k * Math.PI) / 2)
  shipPart('rail', -k * 15.25, -k * 6.8, 3.6, 7, 0.23, 0.84)
  shipPart('rail', k * 6.5, -k * 6.8, 3.6, 5, 0.23, 1.02)
  shipPart('crate', k * 8, -k * 1.5, 0, 3, 1.8, 2.08, 0.2)
  shipPart('crate', k * 13.1, k * 2.35, 0, 3.5, 1.2, 1.06)
  shipPart('barrel', k * 16, -k * 4.3, 0, 1, 1, 1.3)
  shipPart('crate', k * 15, k * 1.5, 3.6, 2.7, 1.8, 1.3, -0.1)
  shipPart('cabin', k * 5.5, 0, 3.6, 0.4, 5, 3.05)
  shipPart('cabin', k * 3.65, k * 2.45, 3.6, 3.4, 0.25, 0.98)
  shipPart('cabin', -k * 3.7, k * 2.45, 3.6, 3.5, 0.25, 3.05)
}
shipPart('deck', -0.5, 0, 3.3, 39.8, 14.3, 0.3)
shipPart('hull', -27, 0, 0, 0.38, 7.7, 3.55)
shipPart('engine', 0, 0, 0, 5.4, 2.8, 2.55)
shipPart('roof', 0, 0, 6.45, 11.42, 5.5, 0.2)
shipPart('mast', -12, -0.9, 3.6, 2.1, 2.1, 6.7)
shipPart('mast', 12, 0.2, 3.6, 0.36, 0.36, 8)
const topStairs = boatPoint(-9.23, 1.55)
stairs(topStairs.x, topStairs.z, 3.6, 6.95, 1.6, 3.05, boatYaw)
shipPart('rail', 1, -2.55, 6.65, 6.2, 0.25, 0.92)
// Walk-in ruins. Corners are solid. Tall doors and shattered walls open on all sides.
export const buildings = [
  [12, -46, 5, 11, 10, 0],
  [10, -46, -6, 11, 10, 0],
  [11, -46, -18, 10, 9, -0.07],
  [0, -30, -26, 13, 9, 0],
  [4, -14, -26, 13, 10, 0],
  [6, 2, -26, 13, 10, 0],
  [8, 18, -26, 12, 10, 0],
  [13, 32, -26, 10, 9, 0.06],
  [2, 46, -6, 11, 10, 0],
  [15, 46, 6, 11, 10, 0],
  [14, 46, 18, 11, 10, 0],
].map(([stop, x, z, w, d, angle], i) => {
  const add = (type: Part, u: number, v: number, y: number, width: number, depth: number, h: number) => {
    const p = offset(x, z, angle, u, v)
    part(type, p.x, p.z, y, width, depth, h, angle, i)
  }
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      add('shell', (a * w) / 2, (b * (d + 2.8)) / 4, 0, 0.35, (d - 2.8) / 2, 5.95)
      add('shell', (a * (w + 2.8)) / 4, (b * d) / 2, 0, (w - 2.8) / 2, 0.35, a === b ? 5.95 : 1.06)
    }
  if (i === 0)
    for (const side of [-1, 1])
      for (const u of [-3.7, -2.63])
        for (const y of [0, 3.25]) {
          const p = offset(x, z, angle, u, side * 4.43)
          part('cabinet', p.x, p.z, y, 0.78, 0.94, 1.6, angle + Math.PI * 0.5, -side)
        }
  add('crate', 2.45, 2.65, 0, 2.1, 1.15, 1.23)
  add('roof', w * 0.23, -d * 0.23, 5.88, w * 0.57, d * 0.57, 0.19)
  if (i === 0 || i === 1 || i === 8 || i === 9 || i === 10) {
    add('wood', 0, 0, 3.04, w + 0.4, d + 0.25, 0.21)
    const k = x < 0 ? -1 : 1
    add('wood', -k * 6.57, 0, 3.04, 2.32, d + 1.1, 0.21)
    add('rail', -k * 7.52, 0.1, 3.25, 0.25, 4, 0.8)
  } else {
    add('wood', 0, 0, 3.04, w, d, 0.21)
    add('wood', 0, d / 2 + 1, 3.04, w + 1.1, 2.25, 0.21)
    add('rail', -3.88, d / 2 + 1.96, 3.25, 2.84, 0.19, 0.9)
  }
  return { x, z, stop, w, d, angle }
})
stairs(-34.36, 0, 0, 7.8, 2.05, 3.25, Math.PI)
stairs(34.36, 0.3, 0, 7.8, 2.05, 3.25, 0)
stairs(-34.5, 9, 0, 7.55, 1.6, 3.25, Math.PI)
stairs(34.45, 15, 0, 7.65, 1.68, 3.25, 0)
for (const u of [-31, -13, 2, 19, 32]) stairs(u, -14.82, 0, 7.9, 2.1, 3.25, -Math.PI / 2)
part('wood', 44.5, 0, 3.04, 12, 2.2, 0.21)
part('wood', 44.5, 12, 3.04, 12, 2.2, 0.21)
part('wood', -39.5, -13.2, 3.04, 2.6, 15, 0.21)
for (const x of [-38, -22, -6, 10, 25]) part('wood', x, -20, 3.04, 6, 2.6, 0.21)
for (const x of [-18, 18]) {
  part('tower', x, 28, 4.28, 4.8, 5, 0.22)
  for (const a of [-1, 1])
    for (const b of [-1, 1]) part('wood', x + a * 2, 28 + b * 2.22, 0, 0.23, 0.23, 6.96)
  part('rail', x, 25.68, 4.5, 4.45, 0.24, 0.93)
  part('roof', x, 28, 6.86, 5.4, 5.7, 0.28)
  ladders.push({ x, z: 31.21, top: 4.5, land: { x, z: 29.39 } })
}
// Offset cover keeps the long quayside and sand lanes from turning into firing lines.
for (const k of [-1, 1]) {
  for (const [x, z, a, h] of [
    [-37, 20, 0.7, 1.22],
    [-30, 13, -0.65, 2.18],
    [-22, 17, 0.2, 1.14],
    [-22.5, 4.5, 1.14, 1.28],
    [-12, 18, -0.34, 2.28],
    [-2, 22, 0.47, 1.18],
    [5, 16, -0.22, 1.21],
    [24, 1, 1.46, 1.16],
    [-34, -7, 0.72, 1.58],
    [35, 7, -0.81, 2.13],
  ]) {
    if (k === -1 && Math.abs(z) > 18) continue
    part('screen', k * x, k * z, 0, 3.25, 0.32, h, a)
  }
  for (const [x, z] of [
    [-35, 18],
    [-29, 11],
    [-35, 2],
    [-21, 18],
    [-11, 16],
    [-10, 16],
    [15, 20],
    [16, 20],
    [29, -6],
    [30, -6],
    [-9, -17],
  ]) {
    if (k === -1 && Math.abs(z) >= 18) continue
    part('barrel', k * x, k * z, 0, 0.91, 0.91, 1.08)
  }
  part('car', k * -33, k * 15, 0, 4.72, 2, 1.47, -0.25)
  part('car', k * 32, k * 4, 0, 4.3, 2, 1.48, 0.69)
  part('crate', k * 25, k * -7, 0, 2.45, 3, 1.48, 0.32)
  part('crate', k * -39, k * 12.75, 0, 2, 2, 1.13, 0.08)
}
part('bus', -40, 28, 0, 9.2, 2.8, 2.7, 0.2)
part('car', 40, 27, 0, 4.5, 2, 1.4, -0.47)
for (const [x, z, s] of [
  [-36, 24, 1.9],
  [-25, 26, 2.48],
  [-23, 25, 1.63],
  [-15, 23, 1.5],
  [-6, 29, 2.3],
  [-4, 29, 1.6],
  [5, 25, 2.2],
  [9, 28, 1.3],
  [21, 22, 2.65],
  [24, 23, 1.25],
  [34, 28, 2.06],
  [36, 30, 1.7],
  [45, 30, 1.7],
]) {
  part('rock', x, z, ground(x, z) - 0.62, 1.41 * s, 1.21 * s, 1.16 * s + 0.54, 0.34)
}
for (const x of [-14, 14]) for (const z of [-19, 19]) part('pole', x, z, 0, 0.17, 0.17, 7.2)
export const bushes = [
  [-49, 26],
  [-35, 22],
  [-33, 26],
  [-29, 29],
  [-23, 30],
  [-21, 23],
  [-14, 28],
  [-10, 25],
  [1, 29],
  [7, 23],
  [14, 27],
  [22, 27],
  [28, 23],
  [32, 27],
  [42, 24],
  [49, 26],
  [36, -18],
  [-41, -24],
  [-25, -18],
  [26, -18],
  [37, -30],
]
export const pods = (
  [
    [-39, 6, 0, 'paint'],
    [39, -6, 0, 'paint'],
    [-16, 21, 0, 'paint'],
    [15, -17, 0, 'paint'],
    [-1, -2.75, 0, 'paint'],
    [1, 2.75, 0, 'paint'],
    [-46, -6, 3.25, 'lens'],
    [46, 6, 3.25, 'lens'],
    [-18, 28, 4.5, 'hopper'],
    [2, -26, 3.25, 'hopper'],
    [0, 0, 6.65, 'barrel'],
    [-1, 25, 0, 'barrel'],
    [-49, 21.55, 0, 'paint'],
    [49, -21.55, 0, 'paint'],
  ] as const
).map(([x, z, y, item]) => ({ x, z, y, item }))
export const parts = () => field
