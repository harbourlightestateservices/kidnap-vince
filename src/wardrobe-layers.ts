import * as T from 'three'
import type { PersonalStyle } from '../shared/style'
import { Pieces, shade, type XYZ } from './stylist-accessories'
import { swatches } from './stylist-colors'
import { shapeFit } from './stylist-fit'

const { cos, sin, PI, abs, max } = Math
const { smoothstep, lerp } = T.MathUtils
const tau = PI * 2,
  ivory = 0xf8edd4,
  ink = 0x1c2132
const cloth = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.84 })
const sides = [-1, 1]

// Half-width, front and back depth in mm at hem, belly, chest and shoulder.
// The six tops were sculpted independently. The jacket follows each profile
// instead of applying the same scale factor to chest, waist and sleeves.
type Pattern = { body: XYZ[]; sleeve: number; pocket: number }
const patterns: Record<string, Pattern> = {
  Brandon: {
    body: [
      [181, 143, 159],
      [159, 123, 112],
      [157, 129, 119],
      [175, 136, 136],
    ],
    sleeve: 1,
    pocket: 79,
  },
  Dominic: {
    body: [
      [186, 141, 156],
      [172, 146, 132],
      [171, 142, 133],
      [181, 151, 142],
    ],
    sleeve: 1,
    pocket: 84,
  },
  Brody: {
    body: [
      [242, 240, 220],
      [243, 284, 174],
      [218, 227, 166],
      [214, 206, 174],
    ],
    sleeve: 1.22,
    pocket: 102,
  },
  Cameron: {
    body: [
      [213, 181, 196],
      [209, 210, 152],
      [196, 164, 140],
      [199, 165, 157],
    ],
    sleeve: 1.08,
    pocket: 94,
  },
  Grant: {
    body: [
      [215, 172, 178],
      [181, 151, 131],
      [169, 132, 124],
      [181, 148, 141],
    ],
    sleeve: 1.05,
    pocket: 84,
  },
  Vince: {
    body: [
      [185, 141, 155],
      [170, 139, 127],
      [169, 135, 126],
      [180, 146, 136],
    ],
    sleeve: 1,
    pocket: 84,
  },
}

// Batch every piece of a look into a single indexed draw bound to the same
// skeleton as the player. Use millimetres, as for the face attachments.
class Fabric extends Pieces {
  indices: number[] = []
  weights: number[] = []
  joints: T.Vector3[]
  constructor(mesh: T.SkinnedMesh) {
    super()
    this.joints = mesh.skeleton.boneInverses.map((m) =>
      new T.Vector3().setFromMatrixPosition(m).multiplyScalar(-1000),
    )
  }
  // Studs, eyelets and boot treads only need a few facets at game scale.
  // Keep the full profile for larger pieces such as a tie or scarf knot.
  override oval(c: number, x: number, y: number, z: number, w: number, h = w, d = w) {
    const radius = Math.max(w, h, d)
    super.oval(c, x, y, z, w, h, d, radius <= 14 ? 8 : 12, radius <= 9 ? 4 : radius <= 14 ? 6 : 8)
  }
  // Finish a section. Consecutive bones (spine segments, upper/lower arms
  // and legs) share the fold near a joint. Trim gets the same weights.
  bind(joint: number, fraction?: (y: number) => number) {
    for (let i = this.indices.length / 4; i < this.xyz.length / 3; i++) {
      const value = fraction ? fraction(this.xyz[i * 3 + 1]) : 0
      const bone = joint + Math.floor(value),
        amount = value % 1
      this.indices.push(bone, bone + (amount ? 1 : 0), 0, 0)
      this.weights.push(1 - amount, amount, 0, 0)
    }
  }
  attachTo(group: T.Group, base: T.SkinnedMesh, style: PersonalStyle) {
    const geometry = this.geometry()
    geometry.scale(0.001, 0.001, 0.001)
    geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.indices, 4))
    geometry.setAttribute('skinWeight', new T.Float32BufferAttribute(this.weights, 4))
    shapeFit(geometry, base.skeleton, style)
    const mesh = new T.SkinnedMesh(geometry, cloth)
    mesh.bind(base.skeleton, base.bindMatrix)
    mesh.boundingSphere = base.boundingSphere
    mesh.name = 'Wardrobe'
    group.add(mesh)
    Object.defineProperty(group.userData, 'customShape', { value: geometry })
  }
}

const thread = (c: number) => (new T.Color(c).getHSL({ h: 0, s: 0, l: 0 }).l > 0.4 ? ink : ivory)
const defaultCoats = [0, 0x903548, 0xe47130, 0x1c5d67, 0x273658, 0xf5b924, 0x462e6c]
const baseShirt: Record<string, number> = {
  Brandon: 0x162a38,
  Dominic: 0xf1eae8,
  Brody: 0x8f0d16,
  Cameron: 0x161616,
  Grant: 0x222a40,
  Vince: 0x1c2a38,
}

function jacket(f: Fabric, pattern: Pattern, s: PersonalStyle, c: number, metal: number, formal: boolean) {
  const varsity = s.jacket === 1,
    puff = s.jacket === 2,
    rain = s.jacket === 5,
    star = s.jacket === 6,
    hood = s.jacket === 3 || rain,
    suit = s.jacket === 4 || star
  const seam = shade(c, 0.62),
    trim = swatches.trim[s.trim] || (star ? metal : thread(c)),
    lining = formal ? (s.jacketColor === 2 ? ink : 0x37405b) : star ? trim : shade(c, 1.31)
  const hem = f.joints[0].y - (rain ? 83 : suit ? 22 : 5),
    height = f.joints[4].y - hem + 81
  const { body } = pattern
  const width = f.joints[12].x
  const cross = [
    ...body,
    [width + (puff ? 4 : 35), 108 * pattern.sleeve, 135 * pattern.sleeve],
    [95 * pattern.sleeve, 85, 92],
  ]
  const y = [0, 0.29, 0.59, 0.78, 0.9, 1.003]
  const profile = (v: number, dim: number) => {
    const i = v < y[1] ? 0 : v < y[2] ? 1 : v < y[3] ? 2 : v < y[4] ? 3 : 4
    return lerp(cross[i][dim], cross[i + 1][dim], smoothstep(v, y[i], y[i + 1]))
  }
  const opening = (v: number) =>
    suit ? 0.2 + 0.33 * smoothstep(v, 0.4, 0.86) : 0.32 + 0.09 * cos(v * PI * 2)
  const surface = (a: number, v: number, offset = 0): XYZ => {
    const w = profile(v, 0),
      front = profile(v, 1),
      back = profile(v, 2)
    const quilt = puff ? 14 * sin(PI * 6 * v) ** 2 : 2 * sin(v * 38 + cos(2.1 * a))
    const ease = (puff ? 24 : rain ? 29 : 16) + quilt + offset
    const shape = (p: number) => Math.sign(p) * abs(p) ** 0.88
    return [
      (w + ease) * shape(sin(a)),
      hem + height * v + 4 * cos(a) * (1 - v) - 17 * smoothstep(v, 0.82, 1) * max(0, cos(a)),
      (front - back) * 0.5 + ((front + back) * 0.5 + ease) * shape(cos(a)),
    ]
  }
  const wrap = (u: number, v: number, offset = 0) => surface(lerp(opening(v), tau - opening(v), u), v, offset)
  const front = (d: number, x: number, v: number, dz = 0) => surface(d * (opening(v) + x), v, dz)
  const band = (color: number, start: number, width: number, offset: number) =>
    f.grid(color, 32, 2, (u, v) => wrap(u, start + width * v, offset))

  f.grid(c, 32, puff ? 36 : 18, wrap)
  for (const v of [0, 1]) f.grid(seam, 32, 2, (u, t) => wrap(u, v, -t * (puff ? 40 : 23)))
  if (!suit) {
    band(seam, 0, 0.072, 4)
    if (varsity) for (const v of [0.018, 0.047]) band(trim, v, 0.012, 6)
  }
  if (puff) for (let i = 1; i < 6; i++) band(seam, i / 6 - 0.003, 0.006, 1.6)
  if (rain) {
    // Storm flap, high-visibility yoke and reflective hem tape.
    band(seam, 0.64, 0.082, 5)
    band(trim, 0.667, 0.031, 8)
    band(trim, 0.099, 0.017, 7)
  }
  if (star) {
    // The back of the show jacket is visible from the sports cameras.
    const crest = (a: number, radius: number, raise: number) =>
      surface(PI - 0.655 * radius * sin(a), 0.557 + 0.193 * radius * cos(a), raise)
    for (let i = 0; i < 10; i++) {
      const a = i * PI / 5
      const start = i % 2 ? 0.46 : 1
      f.grid(i % 2 ? trim : shade(trim, 0.75), 3, 5, (u, v) =>
        crest(a + u * PI / 5, v * lerp(start, 1.46 - start, u), 9))
      f.oval(metal, ...crest(a, 1.189, 11), 7)
    }
    band(trim, 0.062, 0.016, 5)
  }
  if (!hood) {
    const height = puff ? 0.055 : 0.035
    f.grid(seam, 32, 5, (u, v) => wrap(u, 0.974 + height * v, 6 + 4 * sin(v * PI)))
    if (varsity) band(trim, 0.987, 0.012, 12)
  } else {
    // Soft folded hood, open on the back and resting over both shoulders.
    const edge = (u: number, v: number): XYZ => {
      const a = (u - 0.5) * 4.48
      return [
        (142 + v * 27) * sin(a),
        hem + height - 57 + v * 46 - (215 - 108 * v) * cos(a / 1.55) ** 4,
        -(180 + v * 48) * cos(a),
      ]
    }
    f.grid(c, 30, 10, edge)
    f.grid(seam, 30, 4, (u, v) => {
      const [x, y, z] = edge(u, 1)
      return [x * (1 - v * 0.36), y - v * 53, z * (1 - v * 0.47)]
    })
    f.stroke(
      lining,
      Array.from({ length: 21 }, (_, i) => edge(i / 20, 1)),
      8,
      25,
    )
  }
  for (const d of sides) {
    // Turn in the facing along the opening. The original shirt remains visible.
    f.grid(seam, 3, 32, (u, v) => front(d, 0, v, -u * (puff ? 29 : 20)))
    f.grid(hood || puff ? ink : seam, 2, 36, (u, v) => front(d, 0.073 * u, v, 4))
    if (puff || hood) f.grid(metal, 1, 36, (u, v) => front(d, 0.02 * u, v, 5))
    if (rain) {
      const flap = (u: number, v: number, extra: number) =>
        front(d, 0.093 + 0.65 * u, 0.187 + v * 0.208 + u * 0.023, extra)
      f.grid(seam, 7, 7, (u, v) => flap(u, v, 7))
      f.grid(c, 6, 4, (u, v) => flap(u, 0.75 + 0.28 * v, 13))
      for (const u of [0.17, 0.83]) f.oval(metal, ...flap(u, 0.896, 16), 6.2)
      for (let i = 0; i < 4; i++) f.oval(metal, ...front(d, 0.081, 0.477 + 0.104 * i, 11), 7)
    } else if (hood) {
      f.grid(lining, 6, 6, (u, v) =>
        front(d, 0.07 + u * (0.76 - 0.28 * v), 0.09 + 0.26 * v, 6 + sin(PI * u) * 7),
      )
      const end = d < 0 ? 0.674 : 0.715
      const path = [0.978, 0.916, 0.846, 0.77, end].map((v, i) => front(d, 0.118 + 0.048 * sin(i + d), v, 16))
      f.stroke(trim, path, 3.6, 14)
      f.oval(metal, ...path.at(-1)!, 5.8, 12, 5.8)
    } else if (suit) {
      // Notched lapels folded out from the V, with a welt and pocket square.
      f.grid(lining, 5, 15, (u, v) => front(d, 0.37 * u * v, 0.37 + 0.455 * v + 0.047 * u * v, 8 + 8 * u * v))
      f.grid(lining, 4, 6, (u, v) => front(d, u * (0.43 - 0.34 * v), 0.829 + 0.163 * v + 0.066 * u, 11))
      if (star) {
        for (let i = 0; i < 6; i++)
          f.oval(metal, ...front(d, 0.45 + i * 0.126, 0.844 - 0.011 * i, 14), 6.8)
        f.grid(trim, 2, 13, (u, v) => front(d, 0.04 * u, 0.06 + v * 0.348, 7))
      }
      if (d > 0) {
        f.grid(trim, 6, 3, (u, v) =>
          front(d, 0.35 + u * 0.31, 0.694 + v * (0.038 + 0.02 * sin(PI * 3 * u)), 7),
        )
        f.grid(seam, 5, 2, (u, v) => front(d, 0.31 + u * 0.41, 0.682 + 0.026 * v, 10))
        if (formal && s.jacketColor === 2) {
          // A coral boutonnière above the groom's pocket square.
          const [x, y, z] = front(d, 0.245, 0.759, 28)
          f.oval(0x277365, x + 9, y - 16, z - 4, 14, 30, 8)
          f.oval(0xa03941, x, y, z, 28, 26, 16)
          f.oval(0xe7574d, x - 8, y + 8, z + 9, 23, 21, 16)
          f.oval(0xffaa85, x + 2, y + 6, z + 18, 14, 12, 8)
        }
      }
      f.grid(lining, 5, 4, (u, v) => front(d, 0.18 + u * 0.57, 0.237 + 0.056 * v, 8))
    } else {
      f.grid(trim, 3, 8, (u, v) => front(d, 0.237 + 0.31 * v + 0.062 * u, 0.173 + 0.175 * v, 7))
      if (d > 0) {
        if (varsity) {
          const crest = (w: number, v: number) => front(d, 0.345 + w, 0.645 + 0.103 * v, 9)
          for (const side of sides) {
            f.grid(trim, 2, 5, (u, v) => crest(side * (0.137 * v + 0.082 * u), v))
            f.grid(trim, 3, 2, (u, v) => crest(side * (0.09 + 0.163 * u), 0.845 + 0.17 * v))
          }
        } else {
          f.grid(ink, 5, 4, (u, v) => front(d, 0.11 + 0.36 * u, 0.717 + 0.055 * v, 8))
          f.grid(ivory, 5, 1, (u, v) => front(d, 0.147 + 0.264 * u, 0.739 + 0.012 * v, 11))
        }
      }
    }
    if (d < 0 && (suit || varsity)) {
      const count = suit ? 2 : 5
      for (let i = 0; i < count; i++)
        f.oval(metal, ...front(d, 0.066, suit ? 0.341 + i * 0.112 : 0.14 + i * 0.173, 7), 9, 9, 6)
    }
  }
  // Each spine joint pivots near the middle of its blend on the original
  // torso. Match those weights so a bending player stays inside the garment.
  const [, waist, mid, chest] = f.joints
  f.bind(
    0,
    (y) =>
      smoothstep(y, waist.y - 110, waist.y + 77) +
      smoothstep(y, mid.y - 83, mid.y + 95) +
      smoothstep(y, chest.y - 88, chest.y + 86),
  )
  if (!puff) for (const d of sides) sleeve(f, pattern, d, c, seam, trim, varsity, suit, !!s.tattoo)
}

function sleeve(
  f: Fabric,
  pattern: Pattern,
  d: number,
  c: number,
  seam: number,
  trim: number,
  varsity: boolean,
  suit: boolean,
  rolled: boolean,
) {
  const arm = d > 0 ? 12 : 20,
    top = f.joints[arm],
    elbow = f.joints[arm + 1],
    hand = f.joints[arm + 2]
  const bottom = rolled ? elbow.y - 13 : hand.y + 24,
    length = top.y - bottom
  const capHeight = 0.21 * (top.y - hand.y - 24) / length
  const radius = pattern.sleeve
  const surface = (u: number, v: number, extra = 0): XYZ => {
    const y = bottom + v * length
    const h = smoothstep(y, elbow.y - 12, top.y + 34)
    const z = lerp(hand.z, elbow.z, smoothstep(y, hand.y, elbow.y)) - 3 * h
    const x = lerp(lerp(hand.x, elbow.x, smoothstep(y, hand.y, elbow.y)), top.x, h)
    const cap = v <= 1 ? 1 : Math.sqrt(max(0, 1 - ((v - 1) / capHeight) ** 2))
    const cuff = rolled ? 74 + 5 * (1 - smoothstep(v, 0.096, 0.143)) : 47 + 23 * smoothstep(v, 0, 0.21)
    const r = (cuff + 23 * h) * radius * cap + extra
    return [x + r * sin(tau * u), y, z + r * (1 + 0.18 * h) * cos(tau * u)]
  }
  f.grid(varsity ? trim : c, 16, 24, (u, v) => surface(u, (1 + capHeight) * v))
  const band = (color: number, v0: number, v1: number, extra: number) =>
    f.grid(color, 16, 2, (u, v) => surface(u, lerp(v0, v1, v), extra))
  band(suit ? c : seam, 0, suit ? 0.05 : 0.13, 4)
  f.grid(seam, 16, 2, (u, v) => surface(u, 0, -28 * v))
  if (varsity) {
    for (const v of [0.027, 0.077]) band(trim, v, v + 0.021, 6)
    for (const v of [0.731, 0.789]) band(c, v, v + 0.031, 4)
  }
  if (suit) for (let i = 0; i < 3; i++) f.oval(trim, ...surface(d * 0.25, 0.045 + 0.032 * i, 6), 4.5)
  f.bind(arm, (y) => 1 - smoothstep(y, elbow.y - 53, elbow.y + 62))
}

function legs(f: Fabric, d: number, pattern: Pattern, s: PersonalStyle, metal: number) {
  const thigh = d > 0 ? 8 : 16,
    hip = f.joints[thigh],
    knee = f.joints[thigh + 1],
    ankle = f.joints[thigh + 2]
  const c = swatches.pants[s.pants] || 0x25344a
  const edge = swatches.trim[s.trim] || shade(c, 1.32),
    dark = shade(c, 0.68)
  if (s.legs === 2) {
    const y = lerp(hip.y, knee.y, 0.625),
      x = lerp(hip.x, knee.x, 0.625)
    const panel = (u: number, v: number, extra: number): XYZ => [
      x + d * (pattern.pocket + extra - 23 * (2 * u - 1) ** 2 - 13 * (2 * v - 1) ** 4),
      y + 134 * (v - 0.5),
      8 + 146 * (u - 0.5),
    ]
    f.grid(dark, 8, 9, (u, v) => panel(u, v, 16))
    f.grid(edge, 8, 9, (u, v) => panel(0.055 + u * 0.89, 0.047 + v * 0.91, 22))
    f.grid(c, 8, 4, (u, v) => panel(u, 0.731 + v * 0.284, 28))
    for (const u of [0.166, 0.834]) f.oval(metal, ...panel(u, 0.822, 30), 5, 6, 6)
    f.bind(thigh)
  }
  if (s.legs) {
    const cuff = s.legs === 3,
      boot = s.footwear === 2
    const bottom = boot ? 187 : cuff ? 162 : 152
    const ring = (color: number, y: number, h: number, r: number) =>
      f.grid(color, 18, 3, (u, v) => [
        ankle.x - d * 4 + (r + sin(v * PI) * 2) * sin(u * tau),
        y + h * v + 3 * sin(u * tau * 3),
        ankle.z + (r + 3) * cos(u * tau),
      ])
    ring(cuff ? edge : dark, bottom, cuff ? 68 : 52, 70)
    ring(dark, bottom + (cuff ? 55 : 42), 9, 73)
    if (cuff) ring(shade(edge, 1.48), bottom + 5, 4, 73)
    f.bind(thigh + 1)
  }
}

function sneakers(f: Fabric, d: number, s: PersonalStyle, metal: number) {
  const foot = d > 0 ? 10 : 18,
    ankle = f.joints[foot]
  const boot = s.footwear === 2,
    low = s.footwear === 3,
    deck = s.footwear === 4,
    formal = s.footwear === 5,
    twoTone = s.footwear === 6
  const c = swatches.shoes[s.shoes] || [0, 0xb43340, 0x985a2e, 0x1c567b, 0x26525b, 0x683b31, 0x942d59][s.footwear]
  const trim = swatches.trim[s.trim] || thread(c),
    sole = boot || formal ? 0x34292b : ivory
  const scale = ankle.y / 117
  const toe = (t: number) => Math.sign(t) * abs(t) ** 0.71
  const ring = (u: number, y: number, extra: number): XYZ => {
    const t = smoothstep(y, 41, 132)
    const length = lerp(147, 76, t)
    const x = ankle.x + d * lerp(15, 0, t)
    return [
      x + (68 + extra) * scale * toe(sin(u * tau)),
      y * scale,
      (lerp(48, -19, t) + (length + extra) * toe(cos(u * tau))) * scale,
    ]
  }
  const strip = (color: number, a: number, b: number, extra: number, rows = 2) =>
    f.grid(color, 22, rows, (u, v) => ring(u, lerp(a, b, v), extra))
  const height = low || deck ? 104 : boot ? 198 : formal ? 119 : twoTone ? 147 : 162
  strip(c, 23, height, 2, 14)
  strip(sole, 4, 32, 6)
  strip(boot ? 0x6f4431 : c, 19, 24, 8)
  const lining = boot ? ink : formal ? shade(c, 0.52) : trim
  strip(lining, height - (formal || deck ? 7 : 19), height, 5)
  f.grid(lining, 22, 3, (u, v) => ring(u, height, 5 - v * 27))
  if (deck) {
    // Moccasin seam and a lace running right around the collar.
    f.grid(trim, 19, 2, (u, v) => ring(0.4 * u - 0.2, 54 + 21 * (2 * u - 1) ** 2 + v * 4, 6))
    strip(trim, 79, 83, 6)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) f.oval(metal, ...ring(side * (0.151 + 0.103 * i), 81, 6), 5)
      f.stroke(trim, [ring(0, 80, 8), ring(side * 0.062, 93, 15), ring(side * 0.078, 84, 18),
        ring(0, 80, 8), ring(side * 0.036, 59, 9)], 3.3, 12)
    }
    f.bind(foot)
    return
  }
  if (formal) {
    // The toe panel curves up to a point, with tiny punched brogue holes.
    const toeHeight = (u: number) => 48 + 21 * (1 - Math.sin(abs(u) * 24)) * (1 - abs(u) * 3.1)
    f.grid(shade(c, 0.63), 30, 5, (u, v) => ring(0.46 * u - 0.23, lerp(31, toeHeight(0.46 * u - 0.23), v), 5))
    f.grid(trim, 30, 1, (u, v) => ring(0.46 * u - 0.23, toeHeight(0.46 * u - 0.23) + 2 * v, 7))
    for (let i = -8; i <= 8; i++) {
      const a = 0.023 * i
      f.grid(ink, 3, 1, (u, v) => ring(a + (u - 0.5) * 0.006, toeHeight(a) - 6 + 3 * v, 7))
    }
  }
  if (twoTone) {
    strip(trim, 28, 36, 7)
    for (const side of [-1, 1]) {
      const panel = (u: number, v: number) =>
        ring(side * (0.094 + u * 0.341 + 0.039 * v), 32 + v * (49 + 42 * u), 7)
      f.grid(trim, 13, 6, panel)
      f.grid(c, 10, 2, (u, v) => panel(0.05 + 0.824 * u, v * 0.083 + 0.083))
      f.oval(metal, ...ring(side * 0.278, 95, 11), 6, 14, 14)
    }
  }
  for (const j of [-1, 1]) {
    if (!boot && !formal && !twoTone)
      f.grid(trim, 3, 7, (u, v) => ring(j * (0.153 + u * 0.043 + v * 0.079), 41 + v * 49, 6))
    const count = boot ? 5 : low || formal ? 2 : twoTone ? 3 : 4
    for (let i = 0; i < count; i++) {
      const y = 78 + i * (formal ? 16 : 21)
      const point = (v: number) => ring(j * (0.077 - 0.154 * v), y + v * 15, 8)
      f.stroke(boot ? 0xffb62b : trim, [point(0), point(0.5), point(1)], 3.4, 6)
      f.oval(metal, ...point(0), 5.4)
    }
  }
  if (boot) {
    for (let k = 0; k < 14; k++) {
      const [x, y, z] = ring(k / 14, 12, 6)
      f.oval(ink, x, y, z, 13, 10, 14)
    }
  }
  f.bind(foot)
}

function formalTie(f: Fabric, pattern: Pattern, groom: boolean) {
  const y = f.joints[3].y + 130
  const z = pattern.body[3][1] + 17
  const color = groom ? 0x162237 : 0x923644
  for (const d of sides) {
    // Folded silk wings, with the outer edges curving back into the collar.
    f.grid(color, 16, 7, (u, v) => [
      d * (7 + 69 * v),
      y + (13 + 21 * v) * sin(tau * u) + 4 * v,
      z + (13 + 11 * v) * cos(tau * u) - 9 * v,
    ])
    f.grid(shade(color, 0.7), 16, 2, (u, v) => [
      d * 76,
      y + 34 * v * sin(tau * u) + 4,
      z + 24 * v * cos(tau * u) - 9,
    ])
  }
  f.oval(shade(color, 1.38), 0, y, z + 10, 19, 24, 16)
  f.oval(0xe9bc6d, 0, y - 51, z - 9, 7, 7, 5)
  f.bind(3)
}

function neckwear(f: Fabric, pattern: Pattern, s: PersonalStyle, metal: number, jacket: number) {
  const shoulder = f.joints[4].y
  const depth = pattern.body[3][1],
    w = pattern.sleeve
  const y = shoulder - 12,
    z = depth - 18
  const c = swatches.trim[s.trim] || (s.jacket ? thread(jacket) : swatches.hatColor[s.hatColor] || 0xbb3645)
  if (s.neck === 1) {
    const bottom = y - 177,
      front = pattern.body[2][1] + 10
    for (const d of sides)
      f.stroke(
        metal,
        [
          [d * 86 * w, y + 5, 40],
          [d * 78 * w, y - 42, depth + 5],
          [d * 41, y - 138, depth + 9],
          [0, bottom, front],
        ],
        4.4,
        16,
      )
    f.oval(metal, 0, bottom - 24, front, 28, 28, 8)
    f.oval(ink, 0, bottom - 24, front + 6, 22, 22, 5)
    f.stroke(
      metal,
      [
        [-12, bottom - 16, front + 12],
        [0, bottom - 34, front + 12],
        [12, bottom - 16, front + 12],
      ],
      3.4,
      8,
    )
  }
  if (s.neck === 2) {
    for (const d of sides)
      f.grid(c, 14, 8, (u, v) => [
        d * (8 + 66 * v),
        y + 7 + (18 + 19 * v) * sin(u * tau),
        z + (14 + 7 * v) * cos(u * tau) - 9 * v,
      ])
    f.oval(shade(c, 0.7), 0, y + 7, z + 8, 17, 23, 17)
  }
  if (s.neck === 3) {
    const loop = (a: number, v: number): XYZ => [
      (128 * w + 13 * sin(v * PI)) * sin(a),
      y + 4 + 81 * v - 18 * cos(a),
      (depth + 23 + 14 * sin(PI * v)) * cos(a),
    ]
    f.grid(c, 32, 7, (u, v) => loop(u * tau, v))
    f.hoop(shade(c, 0.7), (a) => loop(a, 0.717), 6)
    const tail = (u: number, v: number): XYZ => [
      8 + 74 * u + 20 * v,
      y + 21 - v * 227,
      depth + 35 + 11 * sin(PI * u) + 16 * v,
    ]
    f.grid(c, 9, 10, tail)
    for (const start of [0.77, 0.88])
      f.grid(jacket, 9, 2, (u, v) => {
        const [x, y, z] = tail(u, start + 0.057 * v)
        return [x, y, z + 2]
      })
  }
  if (s.neck === 4 || s.neck === 5) {
    const wheel = s.neck === 5
    const front = pattern.body[2][1] + 21
    const curb = (t: number): XYZ => [
      96 * w * t, y - 29 - (wheel ? 117 : 95) * (1 - abs(t) ** 1.41),
      lerp(front, depth + 16, abs(t)) - 77 * t ** 6,
    ]
    f.stroke(shade(metal, 0.73), Array.from({ length: 19 }, (_, i) => curb(i / 9 - 1)), wheel ? 5.1 : 7, 25)
    if (wheel) {
      const [, h] = curb(0)
      const hub = (a: number, r: number): XYZ => [r * sin(a), h - 39 + r * cos(a), front + 8]
      f.hoop(metal, a => hub(a, 32), 4.5)
      for (let i = 0; i < 4; i++) f.stroke(metal, [hub(i * PI / 4, -42), hub(i * PI / 4, 42)], 3.2, 3)
      f.oval(metal, ...hub(0, 0), 10, 10, 6)
    } else {
      for (let i = -8; i <= 8; i++) {
        const [x, h, z] = curb(i / 8)
        const turn = i % 2 ? 1.04 : -0.23
        f.grid(metal, 12, 4, (u, v) => {
          const a = tau * u, b = tau * v
          const r = 9 + 3.2 * cos(b)
          return [x + r * cos(a), h + sin(a) * r * cos(turn), z + 3.2 * sin(b) + sin(a) * r * sin(turn)]
        })
      }
    }
  }
  f.bind(3)
}

// Fitted cuffs cover the decimated junction between the team top and skin.
// Bind the whole cap to the humerus so the hem stays round in a deep reach.
function crewCuff(f: Fabric, d: number, color: number, scale: number) {
  const arm = d > 0 ? 12 : 20
  const shoulder = f.joints[arm],
    elbow = f.joints[arm + 1]
  const hem = shoulder.y - 178
  const shape = (u: number, v: number, extra = 0): XYZ => {
    const y = hem + v * 256,
      h = smoothstep(y, hem, shoulder.y)
    const x = lerp(elbow.x, shoulder.x, (y - elbow.y) / (shoulder.y - elbow.y))
    const taper = y <= shoulder.y ? 1 : Math.sqrt(max(0, 1 - ((y - shoulder.y) / 78) ** 2))
    const r = (71 + 8 * h) * scale * taper + extra
    return [x + d * 8 + sin(tau * u) * r, y, -15 + cos(tau * u) * r * (1.13 + 0.21 * h)]
  }
  f.grid(color, 16, 16, (u, v) => shape(u, v))
  const edge = shade(color, 0.69)
  f.grid(edge, 16, 2, (u, v) => shape(u, v * 0.08, 2))
  f.grid(edge, 16, 2, (u, v) => shape(u, 0, -31 * v))
  f.grid(thread(color), 16, 2, (u, v) => shape(u, 0.021 + v * 0.016, 3))
  f.bind(arm)
}

// A folded bathrobe belt hugs the waist as the chest twists and the knees
// bend. The knotted ties rest against the hem instead of rotating from the ribs.
function robeBelt(f: Fabric, pattern: Pattern) {
  const [low, high] = pattern.body
  const waist = f.joints[1].y
  const trim = 0x162840,
    cloth = 0xbb7560
  const wrap = (u: number, v: number, offset = 0): XYZ => {
    const a = u * tau
    const taper = 0.47 + 0.24 * v
    const depth = lerp(low[1], high[1], taper)
    const back = lerp(low[2], high[2], taper)
    const ease = 11 + 3 * sin(v * PI) + offset
    return [
      (lerp(low[0], high[0], taper) + ease) * sin(a),
      waist + 52 * (v - 0.5) - 8 * cos(a) + 4 * sin(a * 2),
      (depth - back) * 0.5 + ((depth + back) * 0.5 + ease) * cos(a),
    ]
  }
  f.grid(cloth, 32, 5, wrap)
  for (const edge of [0, 1]) {
    f.grid(trim, 32, 1, (u, v) => wrap(u, edge + (edge ? -1 : 1) * v * 0.091, 2))
    f.grid(trim, 32, 1, (u, v) => wrap(u, edge, -v * 17))
  }
  const [x, y, z] = wrap(0.036, 0.51, 9)
  for (const d of sides) {
    const tie = (u: number, v: number, offset = 0): XYZ => [
      x + 42 * (u - 0.5) + d * (11 + 34 * v),
      y - (d > 0 ? 132 : 165) * v + d * 8 * (u - 0.5),
      lerp(z, low[1] + 20, v) + 7 * sin(PI * u) + 6 * sin(PI * v) + offset,
    ]
    f.grid(cloth, 6, 7, tie)
    f.grid(trim, 6, 1, (u, v) => tie(u, 0.885 + v * 0.055, 2))
  }
  f.oval(shade(cloth, 0.72), x, y, z + 3, 42, 28, 22)
  f.oval(cloth, x, y, z + 9, 28, 34, 26)
  f.bind(0, (h) => smoothstep(h, f.joints[0].y - 61, waist + 31))
}

export function tailoredLayer(
  base: T.SkinnedMesh,
  name: string,
  s: PersonalStyle,
  voted?: number,
  outfit = -1,
  formal = false,
) {
  const pattern = patterns[name]
  if (!pattern || !(s.jacket || s.legs || s.footwear || s.neck || voted)) return
  const f = new Fabric(base)
  const c = swatches.jacketColor[s.jacketColor] || defaultCoats[s.jacket],
    metal = swatches.metal[s.metal]
  if (s.jacket) jacket(f, pattern, s, c, metal, formal)
  if (formal) formalTie(f, pattern, name === 'Vince')
  if (outfit === 2) robeBelt(f, pattern)
  if (s.neck) neckwear(f, pattern, s, metal, c || ink)
  for (const d of sides) {
    if (!s.jacket && voted) crewCuff(f, d, voted, pattern.sleeve)
    if (s.jacket === 2) {
      const shirt = voted || swatches.shirt[s.shirt] || baseShirt[name]
      sleeve(f, pattern, d, shirt, shade(shirt, 0.73), shirt, false, false, !!s.tattoo)
    }
    if (s.legs) legs(f, d, pattern, s, metal)
    if (s.footwear) sneakers(f, d, s, metal)
  }
  const group = new T.Group()
  base.parent!.add(group)
  f.attachTo(group, base, s)
  return group
}
