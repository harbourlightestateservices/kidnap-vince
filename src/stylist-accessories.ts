import * as T from 'three'
import type { PersonalStyle } from '../shared/style'
import { swatches } from './stylist-colors'
import { hasCap, sculpts } from './stylist-mesh'
import { box, tube } from './art'

export type XYZ = [number, number, number]
type Add = (bone: string, x: number, y: number, z: number) => T.Group
const { sin, cos, abs, PI, sqrt } = Math
const tau = PI * 2
const finish = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.7 })
export const shade = (c: number, n: number) => new T.Color(c).multiplyScalar(n).getHex()
const signs = [-1, 1]

// Millimetres in the same local space as the original face sculpts. Stitch
// head attachments into one indexed mesh so they cost just one extra draw.
export class Pieces {
  xyz: number[] = []
  colors: number[] = []
  tris: number[] = []
  grid(c: number, n: number, m: number, surface: (u: number, v: number) => XYZ) {
    const rgb = new T.Color(c)
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const k = this.xyz.length / 3
        this.xyz.push(...surface(i / n, j / m))
        this.colors.push(rgb.r, rgb.g, rgb.b)
        if (i && j) this.tris.push(k - n - 2, k - 1, k, k - n - 2, k, k - n - 1)
      }
  }
  oval(c: number, x: number, y: number, z: number, w: number, h = w, d = w) {
    this.grid(c, 12, 8, (u, v) => [
      x + w * cos(tau * u) * sin(v * PI),
      y + h * cos(v * PI),
      z + d * sin(tau * u) * sin(v * PI),
    ])
  }
  stroke(c: number, points: XYZ[], radius: number | ((t: number) => number), steps = 12) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    const path = curve.getSpacedPoints(steps)
    const frames = curve.computeFrenetFrames(steps, false)
    this.grid(c, 7, steps, (u, v) => {
      const i = Math.round(v * steps),
        r = typeof radius === 'function' ? radius(v) : radius
      return path[i]
        .clone()
        .addScaledVector(frames.normals[i], cos(tau * u) * r)
        .addScaledVector(frames.binormals[i], sin(tau * u) * r)
        .toArray()
    })
  }
  hoop(c: number, fn: (a: number) => XYZ, r: number) {
    this.stroke(
      c,
      Array.from({ length: 33 }, (_, i) => fn((tau * i) / 32)),
      r,
      36,
    )
  }
  geometry() {
    const shape = new T.BufferGeometry()
    shape.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    shape.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    shape.setIndex(this.tris)
    shape.computeVertexNormals()
    return shape
  }
  attach(add: Add, width: number) {
    if (!this.tris.length) return
    const g = add('head', 0, -0.127, -0.007)
    g.scale.set(width * 0.001, 0.001, 0.001)
    const shape = this.geometry()
    g.add(new T.Mesh(shape, finish))
    // This reference belongs to the original group. Object3D.copy serializes
    // enumerable user data, which would duplicate all of the custom vertices.
    Object.defineProperty(g.userData, 'customShape', { value: shape })
  }
}

export function releaseAccessories(g: T.Group) {
  g.userData.customShape?.dispose()
}

function hairstyle(g: Pieces, name: string, s: PersonalStyle, color: number) {
  const cap = hasCap(name, s),
    cropped = !!sculpts[name].cap && s.hat === 1
  if (cap || s.cut === 1 || (!s.cut && !cropped)) return
  const short = name === 'Cameron'
  const yTop = short ? 278 : 291
  const crown = (a: number, t: number): XYZ => {
    const f = cos(a),
      rim = f > 0 ? 165 + 70 * Math.pow(f, 0.64) : 165 + 66 * f
    const y = rim + (yTop - rim) * Math.sin(t * PI * 0.5)
    const r = y < 215 ? 1 : Math.sqrt(Math.max(0, 1 - Math.pow((y - 215) / (yTop - 215), 2.36)))
    const back = 1 - 0.094 * Math.max(0, (164 - y) / 66)
    return [(83.5 - 1.9 * Math.sin(PI * t)) * r * sin(a) * back, y, 11 + 107 * f * r * back]
  }
  g.grid(color, 50, 16, (u, t) => crown(tau * u, t))
  if (!s.cut || s.cut === 2) return
  if (s.cut === 3) {
    for (let j = -6; j <= 6; j++) {
      const x = j * 10,
        k = x / 64,
        h = yTop + 20 - 32 * k * k,
        z = 100 - 39 * k * k
      g.stroke(
        shade(color, 0.85 + 0.27 * cos(3 * j)),
        [
          [x, 224, z - 11],
          [x + 4, 246, z + 6],
          [x - 7, h - 10, z + 2],
          [x - 21, h, z - 34],
          [x - 19, h - 10, z - 87],
          [x - 9, h - 37, z - 130],
        ],
        (t) => 0.4 + 12 * (0.65 + 0.4 * sin(t * PI)) * (1 - t ** 6),
      )
      g.stroke(
        shade(color, 1.36),
        [
          [x + 3, 233, z],
          [x + 6, 251, z + 13],
          [x - 7, h - 4, z + 10],
          [x - 20, h + 9, z - 23],
          [x - 26, h + 3, z - 68],
        ],
        (t) => 1.4 * sin(t * PI) + 0.15,
      )
    }
  }
  if (s.cut === 4) {
    for (let row = 0; row < 4; row++) {
      const n = [18, 14, 10, 5][row]
      for (let i = 0; i < n; i++) {
        const angle = (tau * (i + row * 0.43)) / n,
          t = 0.21 + 0.19 * row + 0.042 * sin(i * 3)
        const [x, y, z] = crown(angle, t)
        const r = 17 + 3 * sin(i + 2 * row)
        g.oval(shade(color, 1 + 0.22 * cos(i * 5 + row)), x, y, z, r, 1.13 * r, r)
      }
    }
  }
  if (s.cut === 5) {
    for (let j = 0; j < 15; j++) {
      const a = 0.29 + j * 0.152,
        y = 183 + (yTop - 190) * sin(a),
        z = 13 + 99 * cos(a)
      const x = 6 * sin(j * 7)
      g.stroke(
        shade(color, 0.95 + 0.21 * cos(j * 4)),
        [
          [x, y - 6, z],
          [x, y + 14, z + 11 * cos(a)],
          [x - 5, y + 31, z + 23 * cos(a)],
          [x + 3, y + 53 + 4 * sin(j), z + 29 * cos(a) - 26],
        ],
        (t) => 0.18 + 16 * (1 - t ** 1.65),
        8,
      )
    }
  }
}

function whiskers(g: Pieces, name: string, choice: number, c: number) {
  if (choice < 4) return
  const n = choice === 4 ? 7 : 20
  for (let i = -n; i <= n; i++) {
    const u = i / 20,
      a = abs(u)
    const x = sin(u * 1.35) * (64 + 18 * a * a)
    const y = (name === 'Brandon' ? 34 : name === 'Vince' ? 55 : 68) + (name === 'Brandon' ? 96 : 65) * a * a
    const z = 108 - 78 * a * a
    const length = 34 + 3 * sin(i * 11) - 7 * a
    g.stroke(
      shade(c, 0.95 + 0.19 * sin(i * 4)),
      [
        [x, y + 5, z - 14],
        [x, y, z + 1],
        [x * 0.97, y - 14, z + 6],
        [x * 0.88, y - length, z - 3],
        [x * 0.8, y - length - 4, z - 15],
      ],
      (t) => 0.15 + 6 * (1 - t ** 6),
      8,
    )
  }
}

function headwear(g: Pieces, choice: number, c: number, metal: number) {
  if (choice < 2) return
  const seam = shade(c, 1.36),
    dark = shade(c, 0.47)
  if (choice === 7) {
    // Pilot cap with a braided cord and a raised anchor badge.
    const crown = (a: number, t: number): XYZ => {
      const r = 1 + 0.22 * sin(PI * t) - 0.23 * t ** 8
      return [96 * r * sin(a), 207 + 94 * t + 12 * cos(a) * t, 9 + 112 * r * cos(a)]
    }
    g.grid(c, 40, 10, (u, v) => crown(tau * u, v))
    g.grid(c, 40, 4, (u, v) => {
      const [x, y, z] = crown(tau * u, 1)
      return [x * v, y + 5 * (1 - v), 9 + (z - 9) * v]
    })
    g.grid(0x1a2132, 40, 3, (u, v) => crown(tau * u, -0.12 + v * 0.245))
    const peak = (t: number, v: number): XYZ => [
      t * 91,
      201 - 12 * v - 6 * t * t,
      106 - 54 * t * t + v * (72 - 56 * t ** 4),
    ]
    g.grid(0x1a2132, 24, 4, (u, v) => peak(u * 2 - 1, v))
    g.stroke(
      metal,
      Array.from({ length: 15 }, (_, i) => peak((i - 7) / 7, 0.93)),
      1.8,
      18,
    )
    for (const h of [0.16, 0.22]) g.hoop(metal, (a) => crown(a, h), 2.6)
    g.oval(dark, 0, 260, 144, 22, 26, 5)
    g.hoop(metal, (a) => [5 * sin(a), 273 + 5 * cos(a), 149], 1.8)
    g.stroke(
      metal,
      [
        [0, 246, 149],
        [0, 270, 149],
      ],
      2,
      2,
    )
    g.stroke(
      metal,
      [
        [-13, 257, 149],
        [0, 246, 149],
        [13, 257, 149],
      ],
      2,
    )
    return
  }
  if (choice === 8) {
    // Curled brim and a pinched crown, with a leather band and conchos.
    const crown = (a: number, t: number): XYZ => {
      const r = 1 - (0.16 + 0.13 * Math.max(0, cos(a)) ** 2) * t
      return [100 * r * sin(a), 215 + 107 * t - 13 * cos(2 * a) * t, 9 + 117 * r * cos(a)]
    }
    g.grid(c, 48, 8, (u, v) => crown(u * tau, v))
    g.grid(c, 48, 6, (u, v) => {
      const [x, y, z] = crown(u * tau, 1)
      return [x * v, y - 32 * (1 - v), z * v]
    })
    const brim = (a: number, t: number): XYZ => [
      (100 + t * 66) * sin(a),
      215 + t * (64 * sin(a) ** 4 - 14 * cos(a)) * (0.47 + 0.53 * t),
      9 + (117 + t * 77) * cos(a),
    ]
    g.grid(c, 56, 8, (u, v) => brim(u * tau, v))
    g.hoop(dark, (a) => brim(a, 1), 3)
    g.grid(0x482e25, 48, 3, (u, v) => {
      const [x, y, z] = crown(u * tau, 0.23 * v)
      return [x * 1.03, y, z * 1.03]
    })
    for (let i = -3; i <= 3; i++) {
      const [x, y, z] = crown(i * 0.39, 0.115)
      g.oval(metal, x * 1.04, y, z * 1.04, 6, 7, 5)
    }
    return
  }
  const backwards = choice === 3,
    knit = choice === 4,
    bucket = choice === 5,
    felt = choice === 6
  const cap = choice === 2 || backwards
  const band = knit ? 194 : bucket ? 218 : felt ? 214 : 207
  const height = knit ? 124 : felt ? 99 : 104
  const shell = (a: number, t: number, offset = 0): XYZ => {
    const r = knit || cap ? sqrt(Math.max(0, 1 - t ** 2.67)) : 1 - 0.15 * t - 0.1 * t ** 18
    const pinch = felt ? 1 - 0.108 * t * Math.max(0, cos(a)) ** 3 : 1
    return [
      (93 * r + offset) * sin(a) * pinch,
      band + t * height - (1 - t) * 7 * (1 - cos(a)),
      12 + (114 * r + offset) * cos(a),
    ]
  }
  g.grid(c, 48, 14, (u, v) => shell(u * tau, v))
  if (cap || knit) {
    const n = knit ? 32 : 6
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) * tau) / n
      g.stroke(
        seam,
        Array.from({ length: 8 }, (_, k) => shell(a, k * 0.139, 0.7)),
        knit ? 1.25 : 0.95,
      )
    }
    g.oval(knit ? c : seam, 0, band + height + (knit ? 12 : 0), 12, knit ? 24 : 6)
  } else {
    g.grid(c, 48, 5, (u, t) => {
      const [x, y, z] = shell(u * tau, 1)
      return [x * t, y - (felt ? 12 : 0) * (1 - t), 12 + (z - 12) * t]
    })
  }
  if (cap) {
    const dir = backwards ? -1 : 1
    const visor = (u: number, v: number, dy = 0): XYZ => {
      const x = 2 * u - 1
      return [
        x * (86 - v * 4),
        band - 6 * x * x - 6 * v - 11 * x * x * v + dy - (backwards ? 12 : 0),
        12 + dir * ((1 - v) * (101 - 60 * x * x) + v * (181 - 42 * x * x - 59 * x ** 8)),
      ]
    }
    for (const dy of [0, -5]) g.grid(dy ? dark : c, 30, 5, (u, v) => visor(u, v, dy))
    g.grid(c, 30, 1, (u, v) => visor(u, 1, -v * 5))
    g.stroke(
      seam,
      Array.from({ length: 17 }, (_, i) => visor(i / 16, 0.92, 0.3)),
      0.8,
      25,
    )
    // Round sunset badge on the front panel.
    g.oval(0xfff0c4, 0, 243, 12 + dir * 109, 21, 20, 4)
    g.oval(metal, 0, 247, 12 + dir * 113, 10, 10, 2)
    g.stroke(
      dark,
      [
        [-16, 239, 12 + dir * 113],
        [0, 237, 12 + dir * 116],
        [16, 239, 12 + dir * 113],
      ],
      2,
    )
  } else if (!knit) {
    const brim = (a: number, t: number): XYZ => [
      (93 + 46 * t) * sin(a),
      band - 7 * (1 - cos(a)) + t * (bucket ? -16 : 7 - 9 * cos(2 * a)),
      12 + (114 + 42 * t) * cos(a),
    ]
    g.grid(c, 48, 6, (u, v) => brim(u * tau, v))
    g.hoop(seam, (a) => brim(a, 1), 2)
    if (bucket) for (const t of [0.56, 0.78]) g.hoop(seam, (a) => brim(a, t), 0.87)
  }
  g.grid(knit ? dark : felt ? 0x222334 : seam, 48, 4, (u, v) =>
    shell(u * tau, v * (knit ? 0.24 : felt ? 0.21 : 0.055), knit ? 5 : 2),
  )
  for (const t of [0, knit ? 0.24 : felt ? 0.21 : 0.055]) g.hoop(seam, (a) => shell(a, t, knit ? 5 : 2), 1.5)
}

function frames(g: Pieces, choice: number, trim: number) {
  if (choice < 2) return
  const aviator = choice === 4,
    clear = choice === 2,
    sporty = choice === 5
  const frame = choice === 3 ? 0x371f32 : sporty ? 0x212433 : trim
  for (const side of signs) {
    const point = (a: number, t = 1): XYZ => {
      const power = aviator ? 0.79 : sporty ? 0.44 : 1
      const f = (x: number) => Math.sign(x) * Math.pow(abs(x), power)
      const x = side * (37 + t * (clear ? 26 : 30) * f(cos(a)))
      return [
        x,
        170 + t * ((sporty ? 16 : clear ? 23 : 22) * f(sin(a)) - (aviator ? 3 * cos(a) : 0)),
        134 - 0.0039 * x * x,
      ]
    }
    if (!clear) {
      g.grid(choice === 3 ? 0x562036 : sporty ? 0x124866 : 0x203045, 40, 4, (u, t) => point(tau * u, t))
      g.stroke(
        choice === 3 ? 0xffac78 : 0x8ad8db,
        [
          [side * 23, 179, 134],
          [side * 32, 181, 132],
          [side * 41, 181, 129],
        ],
        1.5,
      )
    }
    g.hoop(frame, (a) => point(a), clear ? 2.4 : sporty ? 3.1 : 2)
    g.stroke(
      frame,
      [
        [side * 62, 178, 119],
        [side * 75, 178, 113],
        [side * 84, 176, 84],
        [side * 86, 172, 24],
        [side * 84, 157, -7],
      ],
      2.8,
    )
    g.oval(trim, side * 68, 178, 118, 2.5)
  }
  g.stroke(
    frame,
    [
      [-11, 176, 133],
      [0, 182, 135],
      [11, 176, 133],
    ],
    2.3,
  )
  if (aviator)
    g.stroke(
      trim,
      [
        [-18, 188, 133],
        [0, 188, 134],
        [18, 188, 133],
      ],
      1.9,
    )
}

export function accessorize(add: Add, name: string, s: PersonalStyle) {
  const p = sculpts[name]
  if (!p) return
  const g = new Pieces(),
    metal = swatches.metal[s.metal]
  const hat = swatches.hatColor[s.hatColor] || 0x204574
  hairstyle(g, name, s, swatches.hair[s.hair] || p.dye)
  whiskers(g, name, s.beard, swatches.whiskers[s.whiskers] || p.beard)
  headwear(g, s.hat, hat, metal)
  frames(g, s.glasses, metal)
  if (s.ears === 3) {
    g.stroke(
      0x242535,
      [
        [-99, 143, 2],
        [-100, 128, -86],
        [-60, 121, -137],
        [0, 129, -151],
        [60, 121, -137],
        [100, 128, -86],
        [99, 143, 2],
      ],
      8,
      28,
    )
  }
  for (const d of signs) {
    if (s.ears === 1) g.oval(metal, 87 * d, 121, 20, 5)
    if (s.ears === 2) g.hoop(metal, (a) => [d * (87 + 11 * cos(a)), 111 + 13 * sin(a), 15 + 4 * cos(a)], 2.1)
    if (s.ears === 3) {
      g.oval(0x262638, 99 * d, 142, 9, 22, 41, 36)
      g.oval(metal, 111 * d, 142, 9, 14, 35, 32)
      g.oval(0x252636, 119 * d, 142, 9, 10, 26, 23)
      g.oval(metal, 125 * d, 142, 9, 5, 10, 10)
    }
  }
  g.attach(add, p.width)
  if (!s.wrist) return
  for (const d of signs) {
    if (s.wrist !== 3 && d < 0) continue
    const hand = add(d > 0 ? 'handL' : 'handR', 0, 0.005, -0.002)
    hand.rotation.x = -0.26
    const radius = name === 'Brody' ? 0.057 : 0.046
    tube(
      hand,
      s.wrist === 3 ? hat : s.wrist === 2 ? metal : 0x302731,
      0,
      0,
      0,
      radius,
      s.wrist === 3 ? 0.077 : 0.036,
    )
    if (s.wrist === 1) {
      box(hand, metal, 0, 0, radius, 0.062, 0.069, 0.021, 1)
      box(hand, 0x143c45, 0, 0, radius + 0.012, 0.048, 0.054, 0.009, 1)
      box(hand, 0x85eed1, 0, 0.008, radius + 0.017, 0.03, 0.006, 0.003)
    } else {
      for (const a of signs)
        tube(
          hand,
          s.wrist === 3 ? 0xfff2d8 : 0x383143,
          0,
          a * (s.wrist === 3 ? 0.02 : 0.009),
          0,
          radius + 0.001,
          0.006,
        )
    }
  }
}
