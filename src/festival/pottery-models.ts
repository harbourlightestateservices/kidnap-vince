import * as T from 'three'
import { ball, batch, box, line, ring, tube } from '../art'
import type { pieceAt, Profile } from '../../shared/festival/pottery'

export type Recipe = ReturnType<typeof pieceAt>
export const bands = [0.14, 0.5, 0.9]
export const radius = (units: number) => 0.34 + 0.0083 * units
export const units = (r: number) => Math.round((r - 0.34) / 0.0083)
const { sin, cos, PI, sqrt, abs } = Math
const tau = 2 * PI
const { lerp, smoothstep } = T.MathUtils
const cream = 0xffefc9,
  white = 0xfff9e8,
  ink = 0x152338,
  plum = 0x412334,
  gold = 0xffb934
const coral = 0xe94745,
  rose = 0xff8267,
  sea = 0x028888,
  blue = 0x196bae
const glazes = [
  0x188d94, 0x71bcaf, 0x9e6dd7, 0xb55a36, 0xfffbdf, 0xdb4536, 0xfff1c9, 0x288ac4, 0xffbd98, 0x192c46,
  0x83a3b2, 0xf8b267, 0xffedbe, 0xa85c34, 0x2994bd, 0x91ae31, 0x44aa63,
]

// Both the revolved surface and the aiming guide use this profile. The
// endpoints ease into a flat slope so the belly never develops a hard seam.
export function widthAt(shape: Profile, y: number) {
  const [foot, belly, lip] = bands
  if (y < foot)
    return (
      radius(shape[0]) * (0.86 + 0.14 * smoothstep(y, 0, foot)) +
      0.038 * Math.exp(-((y - 0.035) ** 2) / 0.0003)
    )
  if (y < belly) return radius(lerp(shape[0], shape[1], smoothstep(y, foot, belly)))
  if (y < lip) return radius(lerp(shape[1], shape[2], smoothstep(y, belly, lip)))
  return radius(shape[2]) + 0.038 * smoothstep(y, lip, 0.975)
}

const wet = new T.Color(0xcf744d),
  light = new T.Color(0xe89964),
  dark = new T.Color(0x6a332b)
const amber = new T.Color(gold),
  ivory = new T.Color(cream),
  red = new T.Color(coral),
  ocean = new T.Color(blue)
const enamel = glazes.map((v) => new T.Color(v))
function pigment({ id, glaze }: Recipe, y: number, a: number, out: T.Color, gilded: boolean) {
  const facing = cos(a)
  out.copy(enamel[id])
  if (id === 6 || id === 12) {
    if ((y > 0.07 && y < 0.245) || (y > 0.6 && y < 0.785)) out.copy(red)
  } else if (id === 11) {
    if (y < 0.32) out.copy(ocean)
    if ((y > 0.11 && y < 0.2) || (y > 0.24 && y < 0.27)) out.copy(ivory)
  } else if (id === 8) {
    if (y > 0.73 + 0.065 * cos(12 * a) + 0.017 * sin(24 * a) || y < 0.17) out.copy(ivory)
    if (y > 0.22 && y < 0.37 && sin(18 * a) > 0.6) out.copy(red)
  } else if (id === 15) {
    out.lerp(ivory, 0.11 * (1 + cos(a * 9)))
  } else if (id === 4) {
    if (y < 0.27) out.copy(ivory)
  } else {
    const bib = smoothstep(facing - 0.45 - ((y - 0.26) * 2.14) ** 2, -0.03, 0.05)
    out.lerp(ivory, bib * (id === 9 || id === 3 ? 1 : 0.66))
    if (y > 0.73 && y < 0.815 && sin(a * 17) > 0.58) out.lerp(ivory, 0.56)
  }
  if (y < 0.046 || y > 0.966 || (y > 0.095 && y < 0.115)) out.copy(amber)
  if (y > 0.935 && y < 0.95) out.copy(ivory)
  // A different hand-painted border on each order. The final foil is
  // reserved for a centred stamp, so it stays off the sample in the corner.
  if (y > 0.115 && y < 0.254) {
    const v = y - 0.184
    if (!glaze && abs(v) < 0.029 && cos(14 * a) > 0.46) out.copy(red)
    if (glaze === 1 && abs(v - sin(9 * a) * 0.032) < 0.016) out.copy(ocean)
    if (glaze === 2 && abs(v) < 0.049 * abs(sin(9 * a))) out.copy(ivory)
  }
  if (gilded && (y > 0.89 + 0.035 * cos(a * 16) || y < 0.103)) {
    out.copy(amber).lerp(ivory, 0.2 * (1 + sin(14 * a)))
  }
}

// A single indexed, open-topped lathe. The grid wraps around the seam and
// continues over the rolled lip and down into the hollow. Only attributes
// change during a pull, never allocating another GPU mesh for a new radius.
export class Clay {
  geo = new T.BufferGeometry()
  material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.47 })
  mesh = new T.Mesh(this.geo, this.material)
  private x: number[] = []
  private z: number[] = []
  private outer: number
  private positions: T.BufferAttribute
  private colors: T.BufferAttribute
  constructor(low: boolean) {
    const n = low ? 48 : 72
    this.outer = low ? 60 : 84
    const rows = this.outer + 1 + 6 + 12
    this.positions = new T.BufferAttribute(new Float32Array(n * rows * 3), 3).setUsage(T.DynamicDrawUsage)
    this.colors = new T.BufferAttribute(new Float32Array(n * rows * 3), 3).setUsage(T.DynamicDrawUsage)
    this.geo.setAttribute('position', this.positions)
    this.geo.setAttribute('color', this.colors)
    const faces: number[] = []
    for (let j = 0; j < n; j++) {
      this.x.push(sin((j * tau) / n))
      this.z.push(cos((j * tau) / n))
      for (let i = 0; i < rows - 1; i++) {
        const a = i * n + j,
          b = i * n + ((j + 1) % n)
        faces.push(a, b, a + n, b, b + n, a + n)
      }
    }
    this.geo.setIndex(faces)
    this.mesh.frustumCulled = false
  }
  update(recipe: Recipe, s: Profile, coated: number, selected: number, force = 0, gilded = false) {
    const { height: h } = recipe,
      outer = this.outer,
      n = this.x.length
    const c = new T.Color(),
      paint = new T.Color()
    this.material.roughness = 0.49 - 0.21 * coated
    for (let i = 0; i <= outer + 18; i++) {
      let y = (i * 0.973) / outer,
        r = 0
      const inside = i > outer + 6
      if (i <= outer) {
        r = widthAt(s, y) + 0.004 * sin(y * 213) + 0.002 * sin(y * 77)
      } else if (!inside) {
        const a = ((i - outer) * PI) / 6
        y = 0.973 + (0.047 * sin(a)) / h
        r = widthAt(s, 0.973) - 0.047 + 0.047 * cos(a)
      } else {
        const t = (i - outer - 6) / 12
        y = 0.973 - 0.575 * t
        r = (widthAt(s, y) - 0.094) * (1 - smoothstep(t, 0.76, 1))
      }
      // The ribs constrain the contact ring. A pinch pushes material up
      // and down, a pull thins the surrounding wall. Apply the displacement
      // to the inner surface and rolled rim too, preserving wall thickness.
      if (force && selected >= 0 && selected < 3) {
        const d = (Math.min(0.973, y) - bands[selected]) / 0.105
        const bulge = d * d * Math.exp(1 - d * d)
        r -= force * 0.032 * bulge * smoothstep(y, 0, 0.078) * smoothstep(r, 0, 0.167)
      }
      const facing = inside ? 0.56 - 0.51 * smoothstep(0.97 - y, 0.01, 0.57) : 1
      const mix = smoothstep(coated - y, -0.026, 0.025)
      const active = selected >= 0 && selected < 3 && !inside && abs(y - bands[selected]) < 0.032
      for (let j = 0; j < n; j++) {
        const k = i * n + j,
          a = (tau * j) / n
        const wheelMark = sin(13 * a + i * 0.63) * sin(7 * a + i * 0.29)
        const w = r * (1 + 0.003 * wheelMark)
        this.positions.setXYZ(k, w * this.x[j], y * h, w * this.z[j])
        c.copy(wet).lerp(light, 0.19 + 0.085 * sin(y * 138 + 0.21 * sin(a)))
        if (active) c.lerp(light, 0.87)
        if (mix) {
          pigment(recipe, y, a, paint, gilded)
          c.lerp(paint, mix)
        }
        if ((31 * i + 223 * j) % 139 === 30) c.lerp(dark, 0.19)
        c.multiplyScalar(facing * (0.98 + 0.025 * wheelMark - 0.16 * (1 - smoothstep(y, 0, 0.1))))
        this.colors.setXYZ(k, c.r, c.g, c.b)
      }
    }
    this.positions.needsUpdate = this.colors.needsUpdate = true
    this.geo.computeVertexNormals()
  }
  dispose() {
    this.geo.dispose()
    this.material.dispose()
  }
}

type Part = T.Object3D
function band(g: Part, col: number, x: number, y: number, z: number, r: number, w = 0.1) {
  const hoop = ring(g, col, x, y, z, 1, w)
  hoop.scale.setScalar(r)
  return hoop
}
function bow(g: Part, x: number, y: number, z: number, c = coral) {
  for (const d of [-1, 1]) ball(g, c, x + d * 0.128, y, z, 0.146, 0.12, 0.064).rotation.z = d * 0.43
  ball(g, gold, x, y, z + 0.04, 0.081, 0.083, 0.076)
}
function flower(g: Part, x: number, y: number, z: number, r: number, c: number) {
  for (let i = 0; i < 5; i++) {
    const a = (tau * i) / 5
    ball(g, c, x + r * sin(a) * 0.7, y + r * cos(a) * 0.7, z, 0.52 * r, 0.56 * r, 0.36 * r)
  }
  ball(g, gold, x, y, z + r * 0.23, r * 0.5)
}
function claws(g: Part, r: number, h: number) {
  for (const d of [-1, 1]) {
    line(g, coral, [d * (r - 0.24), h * 0.47, 0], [d * (r + 0.225), h * 0.54, 0.03], 0.094)
    line(g, coral, [d * (r + 0.22), h * 0.54, 0.03], [d * (r + 0.36), h * 0.68, 0.11], 0.091)
    const x = d * (r + 0.36),
      y = h * 0.69
    ball(g, coral, x, y, 0.12, 0.221, 0.184, 0.157)
    ball(g, coral, x + d * 0.115, y + 0.174, 0.12, 0.126, 0.226, 0.118).rotation.z = -0.48 * d
    ball(g, coral, x - d * 0.128, y + 0.14, 0.12, 0.096, 0.174, 0.11).rotation.z = 0.57 * d
    ball(g, rose, x + d * 0.07, y + 0.098, 0.23, 0.051, 0.083, 0.038)
  }
}
function formalHat(g: Part, h: number, r: number) {
  const hat = new T.Group()
  g.add(hat)
  hat.position.set(0.031, h + 0.015, 0)
  hat.rotation.z = -0.107
  tube(hat, ink, 0, 0, 0, r + 0.14, 0.089)
  tube(hat, ink, 0, 0.23, 0, r * 0.78, 0.44, 1.13)
  tube(hat, coral, 0, 0.119, 0, r * 0.842, 0.105)
  box(hat, gold, 0, 0.129, r * 0.82, 0.122, 0.114, 0.031, 1)
}
function moustache(g: Part, y: number, z: number) {
  for (const d of [-1, 1]) {
    ball(g, plum, d * 0.167, y, z, 0.205, 0.084, 0.076).rotation.z = -d * 0.25
    ball(g, plum, d * 0.357, y, z, 0.11, 0.052, 0.055).rotation.z = d * 0.56
  }
}
function whiskers(g: Part, y: number, z: number, c: number) {
  for (const d of [-1, 1]) {
    ball(g, c, d * 0.106, y, z, 0.15, 0.119, 0.13)
    for (const offset of [-1, 0, 1]) {
      line(
        g,
        ink,
        [d * 0.17, y + 0.037 * offset, z + 0.105],
        [d * 0.45, y + 0.145 * offset, z + 0.082],
        0.009,
      )
    }
  }
  ball(g, plum, 0, y + 0.078, z + 0.108, 0.109, 0.067, 0.07)
}
function wings(g: Part, c: number, r: number, y: number, flap: number) {
  for (const d of [-1, 1]) {
    ball(g, c, d * (r + 0.031), y, 0.008, 0.148, 0.402, 0.205).rotation.z = d * flap
  }
}
function eyes(g: Part, shape: Profile, h: number, level: number, id: number) {
  const face = widthAt(shape, level)
  const x = Math.min(0.212, face * 0.37)
  const goofy = id === 2 || id === 8 || id === 10 || id === 16
  const stern = id === 0 || id === 5 || id === 11
  for (const d of [-1, 1]) {
    const y = level * h + (goofy ? 0.047 : 0.012) * d,
      z = sqrt(widthAt(shape, y / h) ** 2 - x * x)
    const gaze = goofy ? d * 0.04 : stern ? -0.03 * d : id % 2 ? 0.023 : -0.019
    const brow = sqrt(widthAt(shape, (y + 0.198) / h) ** 2 - x * x)
    const cheek = widthAt(shape, (y - 0.123) / h)
    ball(
      g,
      rose,
      d * (x + 0.076),
      y - 0.132,
      sqrt(cheek * cheek - (x + 0.076) ** 2) - 0.01,
      0.083,
      0.044,
      0.057,
    )
    if (id === 4 || id === 7) {
      for (let i = 0; i < 4; i++) {
        const a = (i - 2) * 0.87,
          b = a + 0.87
        line(
          g,
          plum,
          [d * x + 0.115 * sin(a), y + 0.089 * cos(a), z + 0.043],
          [d * x + 0.115 * sin(b), y + 0.089 * cos(b), z + 0.043],
          0.031,
        )
      }
      if (id === 4)
        line(g, plum, [d * (x + 0.073), y + 0.072, z + 0.043], [d * (x + 0.165), y + 0.13, z + 0.045], 0.022)
    } else {
      const height = goofy ? 0.16 + 0.038 * d : 0.175
      ball(g, ink, d * x, y, z - 0.036, 0.174, height + 0.016, 0.146)
      ball(g, white, d * x, y + 0.006, z, 0.151, height, 0.157)
      ball(g, ink, d * x + gaze, y + 0.023, z + 0.131, 0.076, 0.094, 0.06)
      ball(g, white, d * x + gaze + 0.022, y + 0.067, z + 0.175, 0.025)
      ball(g, plum, d * (x + 0.022), y + 0.219, brow + 0.015, 0.109, 0.024, 0.062).rotation.z =
        d * (stern ? 0.28 : goofy ? 0.31 * d : -0.16)
    }
  }
}

// The named addition lives in a separate batch for the player's last press.
// Use the local radius at each feature to keep it attached to wide and
// pinched variants of the same recipe.
export function sculpt(recipe: Recipe) {
  const body = new T.Group(),
    stamp = new T.Group()
  const { id, height: h, shape } = recipe
  const r = widthAt(shape, 0.5),
    lip = widthAt(shape, 0.97),
    base = widthAt(shape, 0.14)
  const eyeLine = id === 2 || id === 10 ? 0.66 : 0.58
  const y = h * (eyeLine - 0.114),
    z = widthAt(shape, y / h) + 0.045
  eyes(body, shape, h, eyeLine, id)
  switch (id) {
    case 0: // A cod in tails.
      formalHat(stamp, h, lip)
      wings(body, 0x0b626b, r, 0.5 * h, 0.59)
      bow(body, 0, 0.31 * h, widthAt(shape, 0.31) + 0.046, ink)
      band(body, rose, 0, y, z, 0.135, 0.42).scale.y = 0.087
      ball(body, plum, 0, y, z, 0.091, 0.054, 0.018)
      break
    case 1: // Elderly, very important manatee.
      wings(body, sea, r, h * 0.39, -0.46)
      whiskers(body, y, z, 0xb6dfbf)
      bow(body, 0, h * 0.268, widthAt(shape, 0.268) + 0.023)
      band(stamp, gold, -0.212, eyeLine * h - 0.019, widthAt(shape, eyeLine) + 0.084, 0.186)
      line(
        stamp,
        gold,
        [-0.394, eyeLine * h - 0.019, widthAt(shape, eyeLine) + 0.075],
        [-0.34, y - 0.24, z + 0.01],
        0.016,
      )
      break
    case 2:
      for (let i = 0; i < 8; i++) {
        const a = (i * tau) / 8
        for (let j = 0; j < 4; j++) {
          const rad = base + 0.11 * j
          ball(
            body,
            0x8a52bf,
            rad * sin(a - 0.1 * j),
            0.125 + 0.02 * j * j,
            rad * cos(a - 0.1 * j),
            0.138,
            0.115,
            0.137,
          )
        }
        ball(
          body,
          0xf7aacf,
          (base + 0.331) * sin(a - 0.3),
          0.39,
          (base + 0.331) * cos(a - 0.3),
          0.086,
          0.047,
          0.078,
        )
      }
      band(body, plum, 0, y, z, 0.083, 0.38)
      bow(stamp, 0, 0.372 * h, widthAt(shape, 0.372) + 0.055, 0xff5757)
      break
    case 3:
      whiskers(body, y, z, 0xffd191)
      for (const d of [-1, 1]) {
        ball(body, 0x8b452b, d * (lip - 0.031), h - 0.004, 0, 0.24, 0.23, 0.15)
        ball(body, 0xffb28a, d * (lip - 0.029), h + 0.044, 0.105, 0.129, 0.118, 0.062)
        ball(
          body,
          0x8b452b,
          d * 0.31,
          0.258 * h,
          widthAt(shape, 0.258) - 0.055,
          0.228,
          0.141,
          0.178,
        ).rotation.z = d * 0.19
      }
      band(stamp, gold, 0, 0.224 * h, widthAt(shape, 0.224) + 0.103, 0.219, 0.21)
      box(
        stamp,
        0x4bd1eb,
        0,
        h * 0.224 + 0.235,
        widthAt(shape, 0.224) + 0.097,
        0.138,
        0.122,
        0.107,
        1,
      ).rotation.z = PI * 0.25
      break
    case 4:
      wings(body, 0x90a5bb, r, h * 0.462, -0.47)
      ball(body, gold, 0, y, z, 0.19, 0.091, 0.252)
      ball(body, 0xe57832, 0, y - 0.067, z, 0.155, 0.051, 0.201)
      for (let i = 0; i < 7; i++) {
        const a = (i - 3) * 0.43
        flower(
          stamp,
          sin(a) * lip,
          h - 0.008 + 0.067 * cos(a),
          cos(a) * lip,
          0.154,
          [cream, rose, coral][i % 3],
        )
      }
      break
    case 5:
      claws(body, r, h)
      moustache(body, y, z)
      for (const d of [-1, 1]) {
        line(body, coral, [d * (lip - 0.052), h - 0.04, 0], [d * (lip + 0.207), h + 0.32, 0], 0.029)
        ball(body, rose, d * (lip + 0.207), h + 0.32, 0, 0.057)
      }
      band(stamp, gold, 0, h + 0.012, 0, lip, 0.067).rotation.x = PI * 0.5
      for (let i = -2; i <= 2; i++) {
        const a = i * 0.39
        tube(stamp, gold, lip * sin(a), h + 0.11, lip * cos(a), 0.141, 0.268 - 0.046 * abs(i), 0.06)
        ball(stamp, 0xef6ca9, lip * sin(a), h + 0.246 - 0.024 * abs(i), lip * cos(a), 0.058)
      }
      break
    case 6:
      tube(body, ink, 0, h - 0.052, 0, lip + 0.045, 0.136)
      for (const d of [-1, 1]) band(body, gold, d * (r + 0.057), y, 0.002, 0.212, 0.25)
      bow(body, 0, 0.308 * h, widthAt(shape, 0.308) + 0.051, blue)
      ball(body, ink, 0, y, z, 0.125, 0.035, 0.056)
      band(body, gold, 0, h + 0.116, 0, 0.18, 0.23)
      for (const d of [-1, 1]) {
        box(
          stamp,
          ink,
          d * 0.201,
          eyeLine * h + 0.01,
          widthAt(shape, eyeLine) + 0.199,
          0.394,
          0.319,
          0.129,
          1,
        )
        box(
          stamp,
          0x97eeff,
          d * 0.201 - 0.035,
          eyeLine * h + 0.059,
          widthAt(shape, eyeLine) + 0.266,
          0.131,
          0.032,
          0.013,
        ).rotation.z = 0.64
      }
      box(stamp, ink, 0, eyeLine * h + 0.067, widthAt(shape, eyeLine) + 0.172, 0.113, 0.057, 0.081)
      break
    case 7:
      tube(body, 0x4de6eb, 0, h - 0.042, 0, lip - 0.024, 0.059)
      wings(body, 0x22619a, r, h * 0.412, -0.88)
      for (let i = 0; i < 11; i++) {
        const x = (i - 5) * 0.052
        ball(body, ink, x, y + 0.89 * x * x, z - 0.038 * x * x, 0.03, 0.024, 0.026)
      }
      for (const d of [-1, 1]) {
        for (let i = 0; i < 9; i++) {
          const u = i / 8
          ball(stamp, 0x4de6eb, d * 0.36 * u, h + 0.62 * u * (2 - 1.35 * u), 0, 0.089 - 0.023 * u)
        }
        ball(stamp, 0x98fcff, d * 0.455, h + 0.204, 0.008, 0.067, 0.092, 0.065)
        ball(stamp, 0x4de6eb, d * 0.273, h + 0.537, 0.008, 0.047, 0.062, 0.056)
      }
      break
    case 8:
      claws(body, r, h)
      for (let i = 0; i < 15; i++) {
        const a = (tau * i) / 15
        ball(body, cream, lip * 0.91 * sin(a), h - 0.023, lip * 0.91 * cos(a), 0.14, 0.105, 0.14)
      }
      ball(body, coral, 0, y, z, 0.127, 0.057, 0.066)
      tube(body, cream, 0, h - 0.069, 0, lip, 0.09)
      ball(stamp, coral, 0, h + 0.144, 0, 0.212, 0.222, 0.212)
      line(stamp, sea, [0, h + 0.3, 0], [0.13, h + 0.548, 0], 0.021)
      ball(stamp, 0x4eac5b, 0.19, h + 0.469, 0, 0.117, 0.055, 0.044).rotation.z = 0.543
      break
    case 9:
      wings(body, ink, r, h * 0.46, -0.41)
      for (const d of [-1, 1]) ball(body, gold, d * 0.328, 0.088, base * 0.72, 0.307, 0.098, 0.38)
      ball(body, 0xf68726, 0, y, z, 0.176, 0.088, 0.171)
      band(stamp, coral, 0, h * 0.314, 0, widthAt(shape, 0.314), 0.11).rotation.x = PI * 0.5
      box(stamp, coral, 0.23, h * 0.196, base + 0.035, 0.18, 0.44, 0.095, 1).rotation.z = 0.21
      for (let i = 0; i < 2; i++)
        box(stamp, cream, 0.25, 0.298 - i * 0.069, base + 0.094, 0.176, 0.027, 0.012).rotation.z = 0.19
      break
    case 10:
      tube(body, 0x547187, 0, h - 0.052, 0, lip + 0.04, 0.113)
      whiskers(body, y, z, 0xe4dbc1)
      wings(body, 0x547187, r, h * 0.405, -0.631)
      ball(stamp, coral, 0, h + 0.209, 0.034, 0.3)
      tube(stamp, cream, 0, h + 0.209, 0.034, 0.302, 0.12)
      band(stamp, gold, 0, h + 0.209, 0.034, 0.298, 0.071).rotation.x = PI * 0.5
      ball(stamp, white, -0.095, h + 0.365, 0.263, 0.045)
      break
    case 11:
      bow(body, 0, 0.259 * h, widthAt(shape, 0.259) + 0.083)
      moustache(stamp, y, z + 0.049)
      for (const d of [-1, 1]) band(body, gold, d * (r + 0.02), y, 0.006, 0.156, 0.178)
      tube(body, ink, 0, h, 0, lip + 0.063, 0.116)
      tube(body, cream, 0, h + 0.152, 0, lip + 0.02, 0.23, 1.11)
      ball(body, cream, 0, h + 0.276, 0, lip + 0.1, 0.07, lip + 0.1)
      ball(body, gold, 0, h + 0.146, lip + 0.105, 0.103, 0.103, 0.037)
      break
    case 12:
      bow(body, 0, y, z)
      tube(stamp, ink, 0, h, 0, lip + 0.053, 0.104)
      tube(stamp, 0xffc75b, 0, h + 0.151, 0, 0.31, 0.299)
      for (let j = 0; j < 6; j++)
        tube(stamp, ink, 0.322 * sin((j * tau) / 6), h + 0.167, 0.322 * cos((j * tau) / 6), 0.023, 0.289)
      tube(stamp, coral, 0, h + 0.362, 0, 0.41, 0.216, 0.13)
      ball(stamp, gold, 0, h + 0.483, 0, 0.087)
      break
    case 13: // Matrimoose. Broad velvet antlers with three tines apiece.
      bow(body, 0, 0.267 * h, widthAt(shape, 0.267) + 0.04)
      ball(body, 0xe4aa6a, 0, y, z + 0.041, 0.333, 0.178, 0.182)
      for (const d of [-1, 1]) {
        ball(body, plum, d * 0.142, y + 0.018, z + 0.193, 0.053, 0.064, 0.031)
        const ear = widthAt(shape, 0.74)
        ball(body, 0x773822, d * ear, 0.75 * h, 0, 0.158, 0.313, 0.109).rotation.z = -d * 0.93
        ball(body, rose, d * ear, 0.76 * h, 0.066, 0.098, 0.212, 0.063).rotation.z = -d * 0.93
        const x = lip * 0.67
        line(stamp, 0x633029, [d * x, h - 0.085, 0.48 * lip], [d * (x + 0.206), h + 0.248, 0.23], 0.069)
        ball(stamp, 0x7c4130, d * (x + 0.368), h + 0.248, 0.23, 0.369, 0.136, 0.092)
        for (let k = 0; k < 3; k++) {
          const sx = x + 0.166 + 0.199 * k
          const tip = [d * (sx + 0.09 * k), h + 0.497 + (k === 1 ? 0.115 : 0), 0.211]
          line(stamp, 0x7c4130, [d * sx, h + 0.253, 0.23], tip, 0.066)
          ball(stamp, 0xf2bd79, tip[0], tip[1], tip[2], 0.07)
        }
      }
      break
    case 14: { // A mug of cocoa with a marshmallow wedding party.
      const cocoa = 0x632c21
      tube(body, cocoa, 0, h - 0.074, 0, lip - 0.07, 0.052)
      band(body, blue, r + 0.291, h * 0.568, 0, 0.42, 0.234).scale.y = 0.524
      ball(body, blue, r + 0.285, h * 0.842, 0, 0.129, 0.125, 0.104)
      moustache(body, y, z + 0.059)
      bow(body, 0, 0.301 * h, widthAt(shape, 0.301) + 0.051, gold)
      for (const d of [-1, 1]) {
        const sweet = new T.Group()
        stamp.add(sweet)
        sweet.position.set(d * 0.293, h + 0.112, 0.076)
        sweet.rotation.z = d * 0.239
        tube(sweet, white, 0, 0, 0, 0.23, 0.438)
        for (const s of [-1, 1]) ball(sweet, ink, 0.081 * s, 0.036, 0.211, 0.031, 0.043, 0.032)
        ball(sweet, rose, 0, -0.052, 0.219, 0.041, 0.025, 0.026)
        if (d === 1) flower(sweet, 0.117, 0.2, 0.111, 0.093, coral)
        else {
          tube(sweet, ink, 0, 0.228, 0, 0.263, 0.036)
          tube(sweet, ink, 0, 0.32, 0, 0.158, 0.162)
        }
      }
      for (let j = 0; j < 14; j++) {
        const a = j * tau / 14
        ball(stamp, j % 3 ? cream : rose, 0.717 * sin(a), h - 0.022, 0.717 * cos(a), 0.108, 0.078, 0.112)
      }
      break
    }
    case 15: { // A pickle with a pearl necklace and a scalloped bridal veil.
      ball(body, coral, 0, y, z + 0.035, 0.139, 0.074, 0.069)
      for (let j = 0; j < 12; j++) {
        const a = (j - 5.5) * 0.194
        const v = 0.344 - 0.045 * cos(a * 1.6)
        const pearl = widthAt(shape, v) + 0.027
        ball(body, white, pearl * sin(a), v * h, pearl * cos(a), 0.061)
      }
      for (let j = -4; j <= 4; j++) {
        const a = j * 0.414
        const x = sin(a) * (r + 0.079)
        const veil = ball(stamp, 0xdff7ff, x * 0.884, h * 0.651, -cos(a) * r, 0.231, h * 0.391, 0.181)
        veil.rotation.z = x * 0.214
        ball(stamp, white, x, h * 0.29, -cos(a) * r, 0.213, 0.158, 0.168)
        flower(stamp, lip * sin(a), h + 0.052, lip * cos(a), 0.139, j % 2 ? 0xe97196 : cream)
      }
      bow(stamp, 0, h + 0.216, 0.07, 0xd52c6c)
      break
    }
    case 16: { // A frog prince in a bow tie, with three webbed toes per foot.
      bow(body, 0, 0.271 * h, widthAt(shape, 0.271) + 0.045, ink)
      for (let j = -9; j <= 9; j++) {
        const x = j * 0.046
        const v = y - 0.047 + 0.31 * x * x
        const radius = widthAt(shape, v / h)
        ball(body, plum, x, v, sqrt(radius * radius - x * x), 0.037, 0.027, 0.032)
      }
      ball(body, rose, 0.107, y - 0.118, widthAt(shape, (y - 0.111) / h) + 0.026, 0.064, 0.107, 0.054).rotation.z = 0.42
      for (const d of [-1, 1]) {
        ball(body, 0x369a55, d * (base - 0.064), 0.258, 0.06, 0.296, 0.323, 0.354)
        for (let j = -1; j <= 1; j++) {
          const x = d * (base - 0.099 + j * 0.112)
          ball(body, 0x68bc36, x, 0.088, 0.406, 0.083, 0.073, 0.223)
          ball(body, 0xd4de42, x, 0.09, 0.601, 0.081)
        }
      }
      tube(stamp, gold, 0, h + 0.026, 0, lip, 0.112)
      for (let j = 0; j < 7; j++) {
        const a = j * tau / 7
        const x = 0.455 * sin(a), z = 0.455 * cos(a)
        tube(stamp, gold, x, h + 0.202, z, 0.199, 0.321, 0.09)
        ball(stamp, j % 2 ? 0xc92251 : 0x36c9d4, x, h + 0.365, z, 0.079)
      }
      break
    }
  }
  batch(body)
  batch(stamp)
  return { body, stamp }
}
