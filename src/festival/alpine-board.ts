import * as T from 'three'
import { box, line, ball, group } from '../art'
import { ink, cream, sunny, coral } from './alpine-land'
import type { ModelKit } from './kit'

// The tail pad is under the back foot. The foil thins into the rail
// instead of extruding a full-height slab at the edges of the board.
export function waterBoard(kit: ModelKit, parent: T.Object3D, surf: boolean, color: number) {
  const root = group(parent)
  const half = surf ? 1.183 : 0.796
  const width = surf ? 0.328 : 0.239
  const deck = surf ? 0.12 : 0.064
  const vertices: number[] = [],
    colors: number[] = [],
    triangles: number[] = []
  const stations = 44
  const shape = (u: number) => {
    const a = Math.abs(u)
    if (!surf) return 0.925 + 0.098 * a * a - 0.181 * Math.pow(a, 20)
    return u < 0
      ? Math.sqrt(1 - 0.9999 * u * u) * (1 - 0.16 * a * a)
      : 1 - 0.24 * u * u - 0.096 * u ** 4 - 0.238 * u ** 10
  }
  const accent = color === coral ? 0x49edcc : coral
  // Lay out each stripe in the same curved plane as the board. Hard
  // seams at colour changes keep the graphics crisp on a phone.
  const tint = (j: number) => {
    if (surf) {
      if (j < 3 || j === 8 || j === 35) return cream
      if (j < 6 || j >= 40) return ink
      if (j === 6 || j === 38) return sunny
      if (j === 7 || j > 35) return accent
    } else {
      const end = Math.min(j, stations - 1 - j)
      if (end === 0 || end === 4) return ink
      if (end === 1) return sunny
      if (end === 2 || end === 3) return accent
      if (end === 5 || end === 9) return cream
    }
    return color
  }
  const row = (j: number, paint: number) => {
    const u = (2 * j) / stations - 1
    const w = width * shape(u)
    const nose = Math.max(0, (-u - 0.27) / 0.73)
    const tail = Math.max(0, (u - 0.44) / 0.56)
    const lift = surf ? 0.184 * nose * nose + 0.059 * tail * tail : 0.114 * Math.pow(u, 4)
    const thick = deck * (1 - 0.36 * u ** 4)
    const point = (x: number, y: number, c: number) => {
      vertices.push(x * w, deck + lift + y * thick, u * half)
      const rgb = new T.Color(c)
      colors.push(rgb.r, rgb.g, rgb.b)
    }
    point(-1, -0.48, ink)
    point(-0.94, -0.137, cream)
    point(-0.881, -0.049, paint)
    point(-0.651, 0, paint)
    point(0, 0, paint)
    point(0.651, 0, paint)
    point(0.881, -0.049, paint)
    point(0.94, -0.137, cream)
    point(1, -0.48, ink)
    point(0.908, -0.88, ink)
    point(0, -1, ink)
    point(-0.908, -0.88, ink)
  }
  const n = 12
  for (let j = 0; j < stations; j++) {
    const base = vertices.length / 3
    const paint = tint(j)
    row(j, paint)
    row(j + 1, paint)
    for (let k = 0; k < n; k++) {
      const i = base + k,
        next = base + ((k + 1) % n)
      triangles.push(i, i + n, next, next, i + n, next + n)
    }
    for (let k = 1; k < n - 1; k++) {
      if (!j) triangles.push(0, k, k + 1)
      if (j === stations - 1) triangles.push(base + n, base + n + k + 1, base + n + k)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(triangles)
  geo.computeVertexNormals()
  kit.mesh(root, geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.43 }))
  const rig = group(root)
  const stripe = surf ? -0.616 : 0
  for (const sign of [-1, 1]) {
    // Chevron and colour marks double as an orientation cue in the air.
    for (let j = 0; j < 2; j++) {
      line(
        rig,
        j ? cream : ink,
        [0, deck + (surf ? 0.05 : 0.009), stripe - 0.115 + j * 0.072],
        [0.144 * sign, deck + (surf ? 0.022 : 0.008), stripe + 0.018 + j * 0.067],
        0.019,
      )
    }
    if (surf) {
      const pad = group(rig, sign * 0.106, deck + 0.007, 0.488)
      box(pad, ink, 0, 0, 0, 0.186, 0.019, 0.601, 1)
      for (let row = 0; row < 7; row++) {
        box(
          pad,
          row === 6 ? sunny : 0x245269,
          0,
          0.011,
          0.064 * row - 0.152,
          0.145,
          0.009,
          0.021,
        ).rotation.y = sign * 0.21
      }
      box(pad, ink, 0, 0.025, 0.286, 0.17, 0.048, 0.064, 1).rotation.x = -0.24
      box(rig, ink, sign * 0.16, -0.037, 0.758, 0.018, 0.129, 0.172).rotation.x = -0.42
    } else {
      const shoe = group(rig, 0, deck, sign * 0.293)
      shoe.rotation.y = -sign * 0.24
      box(shoe, ink, 0, 0.041, 0, 0.381, 0.087, 0.176, 1)
      box(shoe, cream, 0, 0.093, 0, 0.358, 0.026, 0.169, 1)
      box(shoe, ink, -0.141, 0.156, 0, 0.056, 0.163, 0.166, 1)
      box(shoe, accent, -0.166, 0.174, 0, 0.02, 0.054, 0.167)
      for (const s of [-1, 1]) {
        box(shoe, ink, 0.028, 0.137, s * 0.067, 0.186, 0.095, 0.032, 1)
        ball(shoe, sunny, 0.015, 0.158, s * 0.087, 0.029, 0.022, 0.014)
        box(rig, ink, s * 0.143, 0.024, sign * 0.642, 0.021, 0.091, 0.189)
      }
    }
  }
  if (surf) {
    box(rig, cream, 0, deck + 0.002, 0.159, 0.014, 0.009, 1.178)
    box(rig, ink, 0, -0.031, 0.907, 0.022, 0.143, 0.191).rotation.x = -0.55
    ball(rig, ink, 0, deck + 0.048, 1.021, 0.037, 0.016, 0.037)
    ball(rig, cream, 0, deck + 0.059, 1.022, 0.014, 0.009, 0.014)
  }
  kit.pack(rig)
  return root
}
