import * as T from 'three'
import { box, group, line, tube } from '../art'
import { terrain, type Spot } from '../../shared/festival/skate-line'
import { gold, teal, navy, ink, white, coral, metal, mint, orange, pi } from './sports-art'

const concrete = 0xafb6c1,
  graphite = 0x465370,
  lip = 0xdce0dc,
  yellow = 0xffc835
type Point = [number, number, number]

// Closed, faceted banks. The mesh and the board both use the same surface
// samples, including the transitions that join each halfpipe to its deck.
export function slab(
  g: T.Group,
  w: number,
  a: number,
  b: number,
  h: (d: number) => number,
  col: number,
  count: number,
  side = graphite,
  x = 0,
) {
  const top: number[] = [],
    sides: number[] = []
  const face = (p: number[], a: Point, b: Point, c: Point, d: Point) =>
    p.push(...a, ...b, ...c, ...a, ...c, ...d)
  const l = x - w / 2,
    r = x + w / 2
  for (let i = 0; i < count; i++) {
    const d = a + ((b - a) * i) / count,
      e = a + ((b - a) * (i + 1)) / count
    const y = h(d) + 0.012,
      v = h(e) + 0.012
    const p: Point = [l, y, -d],
      q: Point = [r, y, -d],
      u: Point = [l, v, -e],
      s: Point = [r, v, -e]
    face(top, p, q, s, u)
    face(sides, p, u, [l, 0, -e], [l, 0, -d])
    face(sides, s, q, [r, 0, -d], [r, 0, -e])
    if (i === 0) face(sides, q, p, [l, 0, -d], [r, 0, -d])
    if (i === count - 1) face(sides, u, s, [r, 0, -e], [l, 0, -e])
  }
  for (const [buffer, color] of [
    [top, col],
    [sides, side],
  ] as const) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(buffer, 3))
    geo.computeVertexNormals()
    g.add(new T.Mesh(geo, new T.MeshStandardMaterial({ color })))
  }
}
function edge(
  g: T.Group,
  x: number,
  d1: number,
  d2: number,
  y1: number,
  y2: number,
  w: number,
  col: number,
  rise = 0.031,
) {
  const a = box(
    g,
    col,
    x,
    (y1 + y2) / 2 + rise,
    -(d1 + d2) / 2,
    w,
    0.018,
    Math.hypot(y2 - y1, d2 - d1) + 0.004,
  )
  a.rotation.x = Math.atan2(y2 - y1, d2 - d1)
}
function paint(
  g: T.Group,
  x: number,
  a: number,
  b: number,
  h: (d: number) => number,
  w: number,
  col: number,
  n = 1,
) {
  for (let j = 0; j < n; j++) {
    const d = a + ((b - a) * j) / n,
      e = a + ((b - a) * (j + 1)) / n
    edge(g, x, d, e, h(d), h(e), w, col)
  }
}
export function rail(
  g: T.Group,
  x: number,
  a: number,
  b: number,
  y: number,
  v = y,
  height = 0.74,
  col = ink,
) {
  const n = Math.max(2, Math.ceil((b - a) / 3))
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      u = y + (v - y) * t
    tube(g, col, x, u - height / 2, -(a + (b - a) * t), 0.052, height)
    box(g, graphite, x, u - height + 0.027, -(a + (b - a) * t), 0.24, 0.054, 0.24)
  }
  line(g, col, [x, y, -a], [x, v, -b], 0.067)
  line(g, metal, [x, y + 0.057, -a], [x, v + 0.057, -b], 0.022)
}

export function block(
  g: T.Group,
  x: number,
  start: number,
  end: number,
  h: number,
  w: number,
  color: number,
) {
  const z = -(start + end) * 0.5,
    len = end - start
  // Recess the core under the coloured cap. Coplanar faces flickered on the drop-in.
  box(g, graphite, x, (h - 0.043) / 2, z, w, h - 0.043, len)
  box(g, color, x, h * 0.479, z, w + 0.022, h * 0.642, len + 0.022)
  box(g, lip, x, h - 0.035, z, w + 0.061, 0.07, len + 0.077)
  for (const s of [-1, 1]) {
    box(g, ink, x + s * (w / 2 - 0.013), h - 0.019, z, 0.088, 0.055, len + 0.113)
    box(g, metal, x + s * (w / 2 - 0.018), h + 0.006, z, 0.069, 0.01, len + 0.113)
    for (let i = 0; i < 3; i++)
      box(
        g,
        white,
        x + s * (w / 2 + 0.017),
        h * 0.477,
        z + len * 0.29 - i * 0.273,
        0.016,
        h * 0.49,
        0.119,
      ).rotation.x = 0.431
  }
}

export function stairs(g: T.Group, q: Spot) {
  const h = q.height,
    n = h > 1.3 ? 8 : 7,
    double = n === 8,
    w = 7.4,
    d = double ? 4.72 : 3.36
  const floor = (x: number) => terrain(q, x)
  slab(g, w, -9, 0, floor, concrete, 20)
  for (let i = 0; i < n; i++) {
    const z = i * 0.48 + (double && i > 3 ? 0.88 : 0)
    const len = double && i === 3 ? 1.36 : 0.48
    const y = (h * (n - i - 1)) / n + 0.024
    box(g, graphite, 0, y / 2, -z - len / 2, w, y, len + 0.002)
    box(g, lip, 0, y - 0.005, -z - len / 2, w + 0.009, 0.024, len)
    box(g, i % 2 ? white : gold, 0, y + 0.008, -z - len + 0.049, w + 0.013, 0.013, 0.098)
  }
  box(g, yellow, 0, h + 0.022, 0.14, w, 0.019, 0.255)
  for (const s of [-1, 1]) {
    slab(g, 0.75, -8.95, d, (v) => floor(v) + 0.31, teal, 25, navy, 3.45 * s)
    paint(g, 3.45 * s, -8.95, d, (v) => floor(v) + 0.31, 0.14, white, 25)
    rail(g, s * 1.575, -1.24, 0, h + 0.75)
    rail(g, s * 1.575, 0, d, h + 0.75, 0.75, 0.75, coral)
    paint(g, s * 1.925, -9, -1, floor, 0.114, yellow, 20)
  }
}

export function halfPipe(g: T.Group, q: Spot, w = 10.9) {
  const h = q.height,
    bed = (x: number) => terrain(q, x)
  const sections = [
    [-15.5, -11, 13],
    [-11, -10, 1],
    [-10, -6.15, 18],
    [-6.15, -3.85, 1],
    [-3.85, 0, 18],
    [0, 0.72, 1],
    [0.72, 8.4, 16],
  ]
  for (const [a, b, n] of sections) {
    slab(g, w, a, b, bed, n === 1 ? graphite : 0x5785a3, n, 0x274262)
    for (const s of [-1, 1]) {
      paint(g, s * (w / 2 - 0.79), a, b, bed, 1.416, s < 0 ? teal : coral, n)
      paint(g, s * (w / 2 - 1.51), a, b, bed, 0.09, white, n)
    }
  }
  for (const d of [-10, 0]) {
    const dir = d === 0 ? 1 : -1
    const u = d === 0 ? 0.36 : -10.5
    box(g, 0xb3774a, 0, h - 0.036, -u, w + 0.4, 0.119, 0.86)
    line(g, metal, [-w / 2 - 0.13, h + 0.063, -d], [w / 2 + 0.13, h + 0.063, -d], 0.079)
    for (let i = 0; i < 22; i++)
      box(
        g,
        i % 2 ? yellow : ink,
        ((i + 0.5) / 22 - 0.5) * w,
        h + 0.027,
        -d - 0.185 * dir,
        w / 22,
        0.022,
        0.195,
      )
    for (const s of [-1, 1]) {
      block(g, s * (w / 2 - 1.11), u - 0.919, u + 0.919, h + 0.1, 2.59, teal)
      rail(g, s * (w / 2 - 0.144), u - 0.87, u + 0.87, h + 1.091, h + 1.091, 0.989)
    }
  }
  for (let i = 0; i < 10; i++) {
    const v = -9.96 + i * 1.075,
      y = bed(v) + 0.067
    for (const s of [-1, 1]) box(g, ink, s * (w / 2 - 0.21), y * 0.5, -v, 0.13, y, 0.127)
  }
  for (let j = 0; j < 4; j++) {
    const z = 0.14 + j * 0.192
    for (const d of [-10 + z, -z])
      box(g, j === 1 ? white : gold, 0, bed(d) + 0.037, -d, w - 3.14, 0.07, 0.091).rotation.x =
        d < -5 ? -0.8 : 0.8
  }
}

export function obstacle(g: T.Group, q: Spot) {
  const h = q.height,
    base = (x: number) => terrain(q, x)
  if (q.kind === 'stairs') return stairs(g, q)
  if (q.kind === 'pipe') return halfPipe(g, q)
  if (q.kind === 'rail' || q.kind === 'ledge') {
    if (q.kind === 'rail') {
      rail(g, 0, 0.81, 7.01, h - 0.025, h - 0.025, h - 0.025, coral)
      for (const s of [-1, 1]) block(g, s * 3.22, 0.76, 6.56, 0.451, 1.18, teal)
    } else {
      block(g, 0, 1.046, 7.1, h, 1.18, coral)
      for (const s of [-1, 1]) {
        rail(g, s * 2.312, 1.104, 6.431, 0.524, 0.524, 0.524, teal)
        block(g, s * 3.417, 2.016, 6.039, 0.347, 0.712, 0x8155a8)
      }
    }
    for (const s of [-1, 1]) box(g, 0xfac237, s * 0.93, 0.011, -3.87, 0.074, 0.014, 7.23)
    return
  }
  if (q.kind === 'gap') {
    slab(g, 5.2, -5.6, 0, base, 0x689495, 16, coral)
    slab(g, 5.2, 2.9, 8, base, 0x7da4a2, 13, teal)
    for (const x of [-2.18, 2.18]) {
      paint(g, x, -5.6, 0, base, 0.18, yellow, 16)
      paint(g, x, 2.9, 8, base, 0.18, yellow, 13)
      block(g, x, 0, 2.88, h * 0.7, 0.682, navy)
    }
    for (const a of [0.08, -3.05])
      for (let i = 0; i < 18; i++)
        box(g, i % 2 === 0 ? gold : ink, -2.38 + i * 0.28, h + 0.03, a, 0.29, 0.027, 0.295)
    return
  }
  const hip = q.kind === 'hip',
    wid = hip ? 6.44 : 4.311
  slab(g, wid, -5.2, 0, base, teal, 1)
  if (hip) {
    slab(g, wid, 0, 1.65, base, lip, 1)
    slab(g, wid, 1.65, 6.85, base, 0x49749b, 1)
    for (const s of [-1, 1]) rail(g, s * 2.22, -0.66, 1.8, h + 0.511, h + 0.511, 0.51)
  }
  for (const s of [-1, 1]) paint(g, s * (wid / 2 - 0.281), -5.2, 0, base, 0.231, yellow)
  box(g, white, 0, h + 0.024, 0.123, wid, 0.018, 0.158)
}
