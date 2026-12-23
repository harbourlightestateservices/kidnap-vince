import { effectsOutput } from './audio'
import * as T from 'three'
import { forest, place } from '../shared/city'
import { cabFare } from '../shared/services'
import type { Visit } from '../shared/visits'
import { clamp, curve, sample } from '../shared/festival/alpine-course'
import { group, box, line, tube, ring, ball, shade } from './art'
import { ModelKit } from './festival/kit'
import { StreetPerson } from './street-people'
import { plaque } from './venueArt'
import { effectsContext, prefs } from './audio'
import type { Stage } from './stage'

const { abs, cos, sin, max, min, PI, exp, atan } = Math
const tau = 2 * PI
const ink = 0x142838,
  carbon = 0x17212d,
  steel = 0x657985,
  silver = 0xb1c6ce
const red = 0xc93a36,
  yellow = 0xffbc2b,
  paper = 0xfff0d5,
  mint = 0x50ebbd,
  white = 0xf5f8fc
const span = 196,
  bays = 4,
  rise = 71
type Ride = NonNullable<Visit['ride']>

// The server counts down both ends of the same interval, including while a
// passenger is reconnecting. Arrival and departure are stationary for doors.
export function travelFraction(ride: Ride) {
  const duration = ride.end - ride.start
  if (!(duration > 0)) return ride.end <= 0 ? 1 : 0
  return clamp(-ride.start / duration, 0, 1)
}
export function journey(t: number) {
  const q = clamp((t - 0.061) / 0.87, 0, 1),
    ramp = 0.166
  if (q < ramp) return (q * q) / (2 * ramp * (1 - ramp))
  if (q > 1 - ramp) return 1 - (1 - q) ** 2 / (2 * ramp * (1 - ramp))
  return (q - ramp * 0.5) / (1 - ramp)
}
export function cableLevel(s: number) {
  const u = clamp(s / span, 0, 1)
  const bay = (u * bays) % 1
  return 4.4 + rise * u - 4.79 * bay * (1 - bay)
}
const angle = (a: number) => Math.atan2(sin(a), cos(a))
const fade = (v: number) => clamp(v, 0, 1)
const tint = (color: number, q: number) => new T.Color(color).multiplyScalar(q).getHex()
const pack = (kit: ModelKit, root: T.Object3D, draw: (g: T.Group) => void) => {
  const g = group(root)
  draw(g)
  return kit.pack(g)
}

interface Trip {
  mirror?(gl: T.WebGLRenderer, scene: T.Scene, ts: number): void
  frame(t: number, sec: number, view: T.PerspectiveCamera, pan: number, tilt: number, quiet: boolean): void
}

// Instancing keeps hundreds of windows, trees and masonry blocks cheap even
// when the rider turns around. Each component has its own colour and rotation.
class Scenery {
  private parts: { matrix: T.Matrix4; color: T.Color }[][] = [[], [], [], []]
  private node = new T.Object3D()
  add(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    yaw = 0,
    pitch = 0,
    roll = 0,
    kind = 0,
  ) {
    const p = this.node
    p.position.set(x, y, z)
    p.rotation.set(pitch, yaw, roll, 'YXZ')
    p.scale.set(w, h, d)
    p.updateMatrix()
    this.parts[kind].push({ matrix: p.matrix.clone(), color: new T.Color(color) })
  }
  rock(color: number, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0) {
    this.add(color, x, y, z, w, h, d, yaw, 0, 0, 1)
  }
  tree(x: number, y: number, z: number, h: number, cold: boolean) {
    const a = sample(891, Math.floor(z * 13 + x * 27))
    const leaf = a > 0.54 ? 0x205b55 : 0x285259
    this.add(0x594035, x, y + h * 0.273, z, h * 0.072, h * 0.55, h * 0.072)
    for (let j = 0; j < 3; j++) {
      const width = h * (0.258 - 0.052 * j),
        height = h * (0.483 - 0.061 * j)
      const cy = y + h * (0.434 + 0.182 * j)
      this.add(leaf, x, cy, z, width, height, width, a * 5, 0, 0, 2)
      if (cold)
        this.add(0xdfefff, x, cy + 0.044 * h, z, width * 0.906, height * 0.885, width * 0.906, a * 5, 0, 0, 2)
    }
  }
  cottage(x: number, y: number, z: number, w: number, color: number, cold = true) {
    this.add(color, x, y + w * 0.297, z, w, 0.633 * w, w * 0.823)
    this.add(cold ? white : 0x374257, x, y + w * 0.676, z, w * 1.113, w * 0.637, w * 0.637, 0, PI * 0.25)
    this.add(0x773526, x - w * 0.26, y + w * 0.936, z, w * 0.119, w * 0.362, w * 0.137)
    for (const sign of [-1, 1]) {
      this.add(0xffdd98, x + sign * w * 0.26, y + w * 0.356, z + w * 0.416, w * 0.176, w * 0.151, 0.081)
      this.add(0xffdf97, x + sign * w * 0.505, y + w * 0.353, z, 0.066, w * 0.16, w * 0.181)
    }
    this.add(ink, x, y + w * 0.192, z + w * 0.414, w * 0.151, w * 0.4, 0.077)
    this.add(creamTrim, x, y + w * 0.59, z, w * 1.033, 0.066 * w, w * 0.871)
  }
  wire(a: T.Vector3, b: T.Vector3, width: number, color: number) {
    const d = b.clone().sub(a)
    const pin = this.node
    pin.position.lerpVectors(a, b, 0.5)
    pin.scale.set(width, d.length(), width)
    pin.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())
    pin.updateMatrix()
    this.parts[0].push({ matrix: pin.matrix.clone(), color: new T.Color(color) })
  }
  install(kit: ModelKit, root: T.Object3D) {
    const m = kit.keep(new T.MeshStandardMaterial({ roughness: 0.88, flatShading: true }))
    const shapes = [
      new T.BoxGeometry(),
      new T.DodecahedronGeometry(),
      new T.CylinderGeometry(0.023, 1, 1, 7),
      new T.CylinderGeometry(1, 1, 1, 10),
    ]
    shapes.forEach((g, j) => {
      kit.keep(g)
      if (!this.parts[j].length) return
      const mesh = kit.keep(new T.InstancedMesh(g, m, this.parts[j].length))
      this.parts[j].forEach(({ matrix, color }, i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, color)
      })
      root.add(mesh)
    })
  }
}
const creamTrim = 0xf8e8c9
const paints = [0xa03c39, 0xe9af50, 0x36787d, 0x365782, 0xd76243, 0x638574]

class Horizon {
  private sky: T.Group
  private flock: T.Group
  private key: T.DirectionalLight
  constructor(
    kit: ModelKit,
    scene: T.Scene,
    private lift: boolean,
  ) {
    const root = (this.sky = group(scene))
    const high = lift ? 0x266daf : 0x314778,
      mid = lift ? 0x66cbe8 : 0xa17697,
      base = lift ? 0xffedcc : 0xffbd81
    scene.background = new T.Color(base)
    scene.fog = new T.FogExp2(base, lift ? 0.00377 : 0.0084)
    const sky = new T.SphereGeometry(510, 40, 48)
    const vertices = sky.getAttribute('position'),
      colors: number[] = []
    for (let j = 0; j < vertices.count; j++) {
      const y = vertices.getY(j) / 510
      const color = new T.Color(base)
        .lerp(new T.Color(mid), curve((y + 0.076) / 0.5))
        .lerp(new T.Color(high), curve((y - 0.15) / 0.66))
      color.toArray(colors, j * 3)
    }
    sky.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    kit.mesh(
      root,
      sky,
      new T.MeshBasicMaterial({ side: T.BackSide, vertexColors: true, fog: false, depthWrite: false }),
    ).renderOrder = -10
    const glow = kit.paint(192, 192, (c) => {
      const g = c.createRadialGradient(96, 96, 0, 96, 96, 96)
      g.addColorStop(0, '#fffbe7')
      g.addColorStop(0.25, '#fffae8')
      g.addColorStop(0.273, '#ffde94a8')
      g.addColorStop(0.51, '#ffd89242')
      g.addColorStop(1, '#ffc47700')
      c.fillStyle = g
      c.fillRect(0, 0, 192, 192)
    })
    const sun = new T.Sprite(
      kit.keep(new T.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, fog: false })),
    )
    sun.position.set(lift ? -238 : 83, lift ? 117 : 48, -333)
    sun.scale.setScalar(lift ? 155 : 173)
    root.add(sun)
    // Each ridge follows an irregular skyline. The three lower rows break up
    // the rock faces so the crests can catch light independently of the valleys.
    for (let layer = 0; layer < 2; layer++) {
      const vertices: number[] = [],
        rgb: number[] = []
      const spread = layer ? 241 : 332,
        n = layer ? 92 : 111
      const seed = 998 + layer * 17
      const rows = Array.from({ length: n }, (_, k) => {
        const a = (tau * k) / n
        const t = a + layer * 1.155
        const q = sample(seed, k)
        const h =
          (lift ? 1 : 0.44) *
          ((layer ? 38 : 77) + 17 * sin(5 * t) + 16 * cos(11 * t) + 12 * cos(22 * t) + 29 * q)
        const depth = spread - 26 * sample(seed + 47, k)
        const mark = (d: number, y: number, delta = 0) =>
          new T.Vector3((depth - d) * sin(a + delta), y, (depth - d) * cos(a + delta))
        const snow = lift && h > (layer ? 61 : 85)
        return [
          mark(0, h),
          mark(8 + 8 * q, h - (snow ? 14 : 5) * (0.88 + sample(seed + 51, k) * 0.71), q * 0.024),
          mark(31 + 27 * q, h * 0.374 - 8, 0.021 * (q - 0.2)),
          mark(54 + 19 * q, -34 + 29 * q, -0.015 * q),
          mark(77, -220),
        ]
      })
      const rock = layer ? (lift ? 0x5883a8 : 0x66527b) : lift ? 0xa5c1d7 : 0x867090
      const shadow = layer ? (lift ? 0x38557b : 0x384773) : lift ? 0x8196b6 : 0x726b95
      const veil = new T.Color(lift ? 0xd1e5ec : 0xffc693)
      for (let k = 0; k < n; k++) {
        const l = rows[k],
          r = rows[(k + 1) % n]
        const snow = lift && max(l[0].y, r[0].y) > (layer ? 61 : 85)
        const tri = (a: T.Vector3, b: T.Vector3, c: T.Vector3, row: number) => {
          const normal = new T.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize()
          const light = clamp(0.52 + normal.x * 0.54 + normal.y * 0.35 + normal.z * 0.28, 0, 1)
          const ice = snow && row === 0
          const color = new T.Color(ice ? 0xaecbed : shadow).lerp(new T.Color(ice ? paper : rock), light)
          for (const p of [a, b, c]) {
            vertices.push(p.x, p.y, p.z)
            color
              .clone()
              .lerp(veil, 0.15 + 0.804 * curve((40 - p.y) / 97))
              .toArray(rgb, rgb.length)
          }
        }
        for (let j = 0; j < 4; j++) {
          tri(l[j], l[j + 1], r[j], j)
          tri(r[j], l[j + 1], r[j + 1], j)
        }
      }
      const geom = new T.BufferGeometry()
      geom.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
      geom.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
      kit.mesh(
        root,
        geom,
        new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, depthWrite: false, fog: false }),
      ).renderOrder = layer - 7
    }
    const clouds = new Scenery()
    for (let i = 0; i < 28; i++) {
      const turn = i * 0.43,
        d = 212 + sample(471, i) * 60
      for (let j = -3; j <= 3; j++) {
        clouds.rock(
          lift ? white : 0xffc899,
          d * sin(turn) + j * 10,
          32 + sample(453, i) * 41,
          d * cos(turn),
          18,
          2 + (4 - abs(j)) * sample(874, i + j) * 2.8,
          13,
          j,
        )
      }
    }
    clouds.install(kit, root)
    const flock = new Scenery()
    this.flock = group(scene)
    for (let j = 0; j < 8; j++) {
      const x = sample(484, j) * 24 - 12,
        y = sample(416, j) * 7
      for (const side of [-1, 1]) {
        flock.add(paper, x + 0.391 * side, y, j * 2, 0.857, 0.067, 0.241, 0, 0, side * 0.316)
        flock.add(ink, x + 0.961 * side, y + 0.094, j * 2, 0.416, 0.065, 0.17, 0, 0, -side * 0.231)
      }
    }
    flock.install(kit, this.flock)
    this.key = new T.DirectionalLight(lift ? 0xfff1d4 : 0xffc087, lift ? 2.11 : 1.76)
    this.key.position.set(-7, 8, 4)
    scene.add(new T.HemisphereLight(lift ? 0xe8f2ff : 0xffe7dd, 0x969fbd, lift ? 1.842 : 1.558), this.key)
  }
  draw(cam: T.Camera, t: number) {
    cam.getWorldPosition(this.sky.position)
    this.flock.position.set(
      this.lift ? -36 - 13 * sin(0.47 * t) : 24 - 6 * t,
      this.sky.position.y + (this.lift ? 5 : 15) + sin(0.8 * t) * 2,
      this.sky.position.z - (this.lift ? 34 : 45),
    )
    this.flock.rotation.z = 0.158 * sin(1.126 * t)
    if (!this.lift) this.key.intensity = 1.56 + 0.24 * sin(t * 2.69)
  }
}

function valley(s: number, x: number) {
  const along = clamp(s / span, 0, 1)
  const base = rise * along - 1.22 - (17 + 6 * sin(s * 0.094)) * sin(PI * along)
  const fall = curve((-x - 7) / 57)
  const shoulder = max(0, x - 12) * 0.32
  return (
    T.MathUtils.lerp(base + shoulder, -4.36, fall) +
    min(1, abs(x) / 16) * (0.83 * sin(x * 0.35 + s * 0.082) + 0.647 * cos(s * 0.23))
  )
}
function ferry(kit: ModelKit, scene: T.Scene) {
  const hull = group(scene)
  const f = new Scenery()
  f.add(ink, 0, 0, 0, 5.02, 1.414, 17.392)
  f.add(red, 0, 0.689, 0, 5.18, 0.711, 17.453)
  f.add(paper, 0, 1.616, 0, 4.76, 1.581, 16.892)
  f.add(ink, 0, 1.763, -0.127, 4.796, 0.751, 16.96)
  f.add(white, 0, 2.569, 0, 5.157, 0.37, 17.694)
  for (let i = 0; i < 10; i++) f.add(white, 0, 1.925, (i - 4.5) * 1.69, 4.893, 0.946, 0.185)
  f.add(white, 0, 3.36, 3.7, 4.732, 0.912, 5.12)
  f.add(ink, 0, 3.81, 3.7, 4.762, 0.61, 5.142)
  f.add(paper, 0, 4.18, 3.7, 4.984, 0.256, 5.471)
  f.add(red, 0, 3.617, -1.5, 1.35, 1.879, 1.35, 0.14, 0, 0, 3)
  f.add(carbon, 0, 4.741, -1.5, 1.387, 0.476, 1.387, 0.14, 0, 0, 3)
  f.add(silver, 0, 5.208, 3.448, 0.127, 3.752, 0.127)
  for (const sign of [-1, 1]) {
    f.add(white, 2.18 * sign, 0.064, 2.656, 0.73, 0.123, 8.165, 0.143 * sign)
    f.add(0xb7f4fc, 3.421 * sign, -0.157, -10.69, 0.513, 0.089, 21.711, -0.116 * sign)
    for (let k = 0; k < 20; k++) {
      f.add(
        k % 2 ? 0x6ce3f1 : 0xe1fcff,
        sign * (0.324 + sample(88, k) * 3.08),
        -0.187,
        -8.72 - k * 0.746,
        0.509,
        0.098,
        1.251,
      )
    }
  }
  f.install(kit, hull)
  return hull
}

function mountain(kit: ModelKit, scene: T.Scene) {
  const g = new Scenery()
  const xVals = [
    -380, -271, -229, -197, -183, -165, -152, -143, -128, -100, -82, -67, -53, -42, -31, -24, -18, -13, -8,
    -2, 4, 9, 16, 26, 38, 59, 87, 126, 200,
  ]
  const pos: number[] = [],
    rgb: number[] = [],
    index: number[] = []
  const count = xVals.length
  for (let j = 0; j <= 88; j++) {
    const s = j * 3.5 - 45
    for (const [k, x] of xVals.entries()) {
      const seed = j * 101 + k
      let y = valley(s, x)
      if (x < -67) y -= 5
      if (x < -153) y += 10 + 7 * sin(s * 0.065) + 2.7 * cos(s * 0.19) + sample(seed, 731) * 4
      else if (x <= -143) y = -4.069 + sin(s * 0.192) * 0.354
      if (s > span + 12 && x > -47) y += (s - span - 12) * 0.48
      pos.push(x, y, -s)
      const cold = curve((s + 2 * x - 31) / 113)
      const color = new T.Color(0x678961).lerp(new T.Color(0xcbe5f4), cold)
      if (x < -24 && x > -67) color.lerp(new T.Color(0x636975), 0.43)
      if (x < -138) color.lerp(new T.Color(0x30647c), 0.741)
      color.multiplyScalar(0.849 + 0.22 * sample(seed, 357)).toArray(rgb, rgb.length)
      if (j && k) {
        const q = j * count + k
        index.push(q - count - 1, q - count, q, q - count - 1, q, q - 1)
      }
    }
  }
  const ground = new T.BufferGeometry()
  ground.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  ground.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  ground.setIndex(index)
  ground.computeVertexNormals()
  kit.mesh(
    scene,
    ground,
    new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide }),
  )
  g.add(0x18879a, -156, -6.4, -70, 272, 1, 651)
  for (let i = 0; i < 157; i++) {
    const x = -66 - sample(72, i) * 74
    g.add(
      i % 2 ? 0x65cce0 : 0x8ee4f3,
      x,
      -5.871,
      -276 * sample(197, i) + 31,
      0.081 + sample(573, i) * 0.28,
      0.041,
      0.55 + sample(252, i) * 3.4,
    )
  }
  for (let j = 0; j < 345; j++) {
    const s = sample(601, j) * 229 - 19
    const x = j % 2 ? 12 + sample(614, j) * 58 : -13 - sample(723, j) * 43
    const y = valley(s, x),
      h = 4.9 + sample(811, j) * 8.1
    if (j % 7 === 0) {
      g.rock(0x728590, x, y - 0.61, -s, h * 0.382, h * 0.418, h * 0.561, j)
      if (s > 67) g.rock(white, x, y + h * 0.274, -s, h * 0.333, h * 0.172, h * 0.48, j)
    } else g.tree(x, y - 0.61, -s, h, s + 2 * x > 65)
  }
  for (let j = 0; j < 31; j++) {
    const s = j * 8.54 - 29,
      x = -58 + 4.14 * sin(j * 0.64)
    g.cottage(x, valley(s, x) - 0.421, -s, 4 + 2.38 * sample(541, j), paints[j % paints.length], false)
    if (j % 7 === 0) g.add(0x9c7754, -68, -5.676, -s, 18, 0.611, 2.9)
  }
  // Across the inlet, the keeper's cottages, woods and beacon give a
  // fixed reference for the cable car's ascent and the ferry's crossing.
  for (let j = 0; j < 120; j++) {
    const s = j * 2.36 - 36,
      x = -162 - sample(14, j) * 12
    const y = valley(s, x) + 4.58 + 7 * sin(s * 0.065) + 2.7 * cos(s * 0.19)
    g.tree(x, y - 3.9, -s, 7.8 + sample(199, j) * 8.5, false)
  }
  for (let j = 0; j < 23; j++) {
    const s = j * 10.9 - 15
    if (abs(s - 106) < 16) continue
    g.rock(0x4c727c, -151, -6.372, -s, 9.147, 4.237, 11.4, j * 0.47)
    g.cottage(-149, -2.436, -s, 5.4 + 2.174 * sample(73, j), paints[(j + 4) % paints.length], false)
    if (j % 3 === 1) g.add(0x905632, -142, -5.416, -s, 14.32, 0.714, 3.266)
  }
  for (let j = 0; j < 14; j++) {
    g.rock(
      j % 2 ? 0x587386 : 0x74818a,
      -156 + j * 1.886,
      -6.347,
      -103 + sample(17, j) * 6,
      6.734,
      3.19,
      5.74,
      j * 0.51,
    )
  }
  const bx = -135,
    bz = -101
  for (let j = 0; j < 6; j++) {
    const r = 3.427 - j * 0.226
    g.add(j % 2 ? red : paper, bx, -1.857 + j * 3.172, bz, r, 3.211, r, 0, 0, 0, 3)
  }
  for (const [y, r, h, c] of [
    [15.66, 3.285, 0.644, ink],
    [17.512, 2.143, 3.163, 0xffdc74],
    [19.241, 2.524, 0.336, ink],
  ]) {
    g.add(c, bx, y, bz, r, h, r, 0, 0, 0, 3)
  }
  g.add(red, bx, 20.779, bz, 2.84, 3.27, 2.84, 0, 0, 0, 2)
  g.cottage(bx - 5.08, -3.14, bz + 6.694, 6.441, red, false)
  for (let j = 0; j < 14; j++) {
    const x = -126 + sample(659, j) * 23,
      z = 15 - j * 15.63
    const yaw = sample(612, j) * 0.96 - 0.48
    const l = 4.17 + sample(394, j) * 2.51
    const yacht = j % 3 === 1
    g.add(ink, x, -5.56, z, 2.55, 0.656, l, yaw)
    g.add(yacht ? white : paints[j % paints.length], x, -5.147, z, 2.587, 0.342, l + 0.055, yaw)
    g.add(paper, x, -4.51, z - 0.04, 1.774, 1.067, 2.1, yaw)
    g.add(ink, x, -4.37, z - 0.035, 1.802, 0.349, 2.123, yaw)
    if (yacht) {
      g.add(ink, x, -0.181, z, 0.124, 10.671, 0.146)
      for (let k = 0; k < 10; k++) {
        const w = (10 - k) * 0.478
        g.add(k === 3 ? yellow : paper, x, -3.487 + k * 0.868, z + w * 0.5, 0.116, 0.875, w)
      }
    } else {
      g.add(paper, x, -3.281, z, 0.081, 2.518, 0.087)
      g.add(red, x, -2.271, z - 0.564, 0.156, 0.69, 1.287)
    }
  }
  for (let j = 0; j < 27; j++) {
    const s = sample(368, j) * 146 + 26,
      x = 7 + sample(19, j) * 5
    g.tree(x, valley(s, x) - 0.75, -s, 4 + sample(77, j) * 5, s > 68)
  }
  g.install(kit, scene)
}

function station(kit: ModelKit, scene: T.Scene, top: boolean) {
  const s = top ? span : 0,
    y = cableLevel(s),
    d = top ? -1 : 1
  const platform = group(scene, 0, y, -s)
  platform.rotation.y = top ? 0 : PI
  const target = top ? 'Gull Summit' : 'Lookout Station'
  pack(kit, platform, (g) => {
    box(g, 0x59606c, 0, -2.632, -5.381, 17, 5.248, 7)
    box(g, 0xaab8b9, 0, -0.182, -5.381, 17.1, 0.356, 7)
    box(g, yellow, 0, -0.041, -1.962, 16.4, 0.089, 0.152)
    box(g, 0x87362d, 0, 1.61, -7.144, 16.1, 4.751, 3.07)
    box(g, 0x223645, 0, 4.26, -5.184, 17.281, 0.495, 8.2)
    box(g, top ? white : red, 0, 4.66, -5.184, 17.384, 0.476, 8.312)
    for (let k = -3; k <= 3; k++) {
      box(g, ink, k * 2.273, 1.661, -5.55, 2.185, 2.41, 0.222)
      box(g, k % 3 ? 0xffdf9d : 0x98d5e3, k * 2.273, 1.683, -5.413, 1.936, 2.114, 0.145)
      box(g, ink, k * 2.273, 1.66, -5.324, 0.076, 2.17, 0.049)
      box(g, ink, k * 2.273, 1.89, -5.314, 2, 0.081, 0.061)
    }
    for (const side of [-1, 1]) {
      box(g, steel, side * 2.914, 2.064, -2.476, 0.24, 4.129, 0.24)
      box(g, yellow, side * 2.914, 0.712, -2.476, 0.368, 1.457, 0.369)
      line(g, ink, [side * 2.917, 2.572, -2.48], [side * 4.307, 4.14, -2.48], 0.129)
      box(g, 0x423f38, side * 4.55, 0.431, -4.32, 2.163, 0.167, 0.61)
      for (const n of [-1, 1]) box(g, steel, side * 4.55 + n * 0.792, 0.198, -4.32, 0.104, 0.42, 0.45)
    }
  })
  plaque(
    kit,
    platform,
    target,
    0,
    1.978,
    -5.16,
    3.126,
    0.991,
    '#fff6ce',
    '#20394b',
    0,
    top ? 'Gull Mountain · Upper terminal' : 'Pine Ridge · Lower terminal',
  )
  const apron = group(scene, 3.64, y, -s + d * 0.17)
  pack(kit, apron, (g) => {
    box(g, 0x576574, 0.46, -2.3, 0, 5.73, 4.58, 4.7)
    box(g, yellow, -2.261, -0.025, 0, 0.222, 0.087, 4.574)
    box(g, ink, 1.76, 1.436, 0, 0.34, 2.872, 4.7)
    for (let j = 0; j < 8; j++) box(g, 0x586a72, -0.832, -0.006, 1.892 - j * 0.545, 2.616, 0.061, 0.512)
    box(g, red, -0.035, 2.994, 0, 4.06, 0.221, 4.812)
  })
  const host = new StreetPerson('walker', top ? 1 : 2)
  host.root.position.set(3.136, y + 0.034, -s + 0.174)
  host.root.rotation.y = -PI * 0.49
  scene.add(host.root)
  return host
}

class Lift implements Trip {
  private cab: T.Group
  private doors: T.Group[] = []
  private hangers: T.Group[] = []
  private passing: T.Group[] = []
  private staff: StreetPerson[]
  private ferry: T.Group
  private up: boolean
  private looking = false
  private yaw = 0
  private pitch = 0
  constructor(kit: ModelKit, scene: T.Scene, v: Visit, camera: T.PerspectiveCamera) {
    this.up = v.place === forest
    mountain(kit, scene)
    this.ferry = ferry(kit, scene)
    this.staff = [station(kit, scene, false), station(kit, scene, true)]
    const b = new Scenery()
    for (let j = 0; j <= bays; j++) {
      const s = (j * span) / bays,
        h = cableLevel(s),
        bottom = valley(s, -3.2) - 1
      if (j > 0 && j < bays) {
        const height = h + 4.014 - bottom
        b.add(0x4b5660, -3.17, bottom + height * 0.5, -s, 0.418, height, 0.418, 0, 0, 0, 3)
        b.add(0xc6c9c3, -3.17, bottom + 2, -s, 2.871, 4.38, 2.562)
        b.add(ink, -3.17, h + 3.751, -s, 8.133, 0.426, 0.563)
        for (const side of [-1, 1]) {
          b.wire(
            new T.Vector3(-3.17, h + 1.134, -s),
            new T.Vector3(-3.17 + side * 2.824, h + 3.731, -s),
            0.193,
            steel,
          )
          b.add(red, -3.17 + side * 3.21, h + 4.041, -s, 0.71, 0.423, 1.611)
        }
        for (let k = 0; k < height - 0.59; k += 0.581)
          b.add(silver, -2.69, bottom + k, -s, 0.17, 0.069, 0.601)
      }
      if (j === bays) break
      for (const x of [0, -6.38]) {
        for (let n = 0; n < 14; n++) {
          const a = s + ((span / bays) * n) / 14,
            z = s + ((span / bays) * (n + 1)) / 14
          b.wire(
            new T.Vector3(x, cableLevel(a) + 4.047, -a),
            new T.Vector3(x, cableLevel(z) + 4.047, -z),
            0.068,
            ink,
          )
        }
      }
    }
    b.install(kit, scene)
    const cab = (this.cab = group(scene))
    cab.add(camera)
    pack(kit, cab, (g) => {
      box(g, ink, 0, -0.127, 0, 2.703, 0.254, 2.824)
      box(g, red, 0, 2.333, 0, 2.845, 0.123, 2.903)
      box(g, creamTrim, 0, 2.248, 0, 2.791, 0.084, 2.862)
      for (let k = 0; k < 13; k++) box(g, steel, 0, 0.003, -1.254 + 0.208 * k, 2.521, 0.015, 0.031)
      for (const d of [-1, 1]) {
        const z = d * 1.342
        box(g, red, 0, 0.293, z, 2.621, 0.584, 0.116)
        box(g, ink, 0, 0.621, z, 2.568, 0.095, 0.142)
        box(g, carbon, 0, 0.095, z - d * 0.069, 2.512, 0.072, 0.081)
        box(g, red, 0, 2.083, z, 2.642, 0.272, 0.149)
        box(g, ink, 0, 1.927, z, 2.588, 0.066, 0.158)
        for (const side of [-1, 1]) {
          box(g, ink, side * 1.313, 1.167, z, 0.122, 2.176, 0.144)
          box(g, red, side * 1.246, 1.222, z, 0.077, 2.025, 0.158)
          tube(g, yellow, side * 1.1, 1.289, z - d * 0.147, 0.038, 1.577)
          for (const y of [0.541, 2.032])
            line(g, steel, [side * 1.1, y, z - d * 0.145], [side * 1.248, y, z], 0.045)
        }
        line(g, steel, [-1.217, 0.793, z - d * 0.134], [1.217, 0.793, z - d * 0.134], 0.031)
        line(g, ink, [-1.276, 2.142, z - d * 0.37], [1.276, 2.142, z - d * 0.37], 0.039)
        box(g, paper, 0.74, 2.182, z - d * 0.48, 0.719, 0.042, 0.191)
      }
      box(g, ink, -1.339, 0.296, 0, 0.125, 0.625, 2.714)
      box(g, red, -1.249, 0.346, 0, 0.173, 0.548, 2.51)
      box(g, ink, -1.334, 0.676, 0, 0.135, 0.079, 2.619)
      box(g, ink, -1.332, 2.091, 0, 0.161, 0.212, 2.732)
      box(g, 0x1b4c62, -1.013, 0.433, 0, 0.564, 0.147, 2.368, 1)
      box(g, 0x173a52, -1.196, 0.624, 0, 0.193, 0.258, 2.402, 1)
      box(g, steel, -1.027, 0.267, 0, 0.302, 0.389, 2.132)
      line(g, steel, [-1.206, 0.875, -1.306], [-1.206, 0.875, 1.306], 0.032)
    })
    for (const d of [-1, 1]) {
      const hanger = group(cab, d * 0.77, 2.143, -0.913)
      pack(kit, hanger, (g) => {
        tube(g, 0x84563d, 0, -0.119, 0, 0.016, 0.236)
        ring(g, yellow, 0, -0.304, 0, 0.083, 0.017)
      })
      this.hangers.push(hanger)
      const door = group(cab)
      pack(kit, door, (g) => {
        box(g, red, 1.32, 0.362, 0, 0.111, 0.72, 1.349)
        box(g, ink, 1.311, 0.75, 0, 0.132, 0.086, 1.359)
        box(g, red, 1.324, 2.067, 0, 0.119, 0.211, 1.356)
        box(g, ink, 1.303, 1.297, -d * 0.641, 0.14, 1.667, 0.086)
        line(g, yellow, [1.206, 0.776, -d * 0.481], [1.206, 1.493, -d * 0.481], 0.029)
        box(g, creamTrim, 1.254, 0.571, 0, 0.041, 0.068, 1.178)
      })
      this.doors.push(door)
    }
    for (const sign of [-1, 1]) {
      plaque(
        kit,
        cab,
        'Gull Lift',
        0,
        2.067,
        sign * 1.248,
        0.661,
        0.186,
        '#fff1c3',
        '#182f3b',
        sign === -1 ? 0 : PI,
      )
      plaque(
        kit,
        cab,
        'CAR 07',
        -0.41 * sign,
        0.356,
        sign * 1.27,
        0.385,
        0.154,
        '#fff7de',
        '#9e372d',
        sign === -1 ? 0 : PI,
      )
    }
    const gondola = group(scene)
    pack(kit, gondola, (g) => {
      box(g, ink, 0, 0.137, 0, 2.461, 0.334, 2.436, 1)
      box(g, red, 0, 0.497, 0, 2.706, 0.82, 2.704, 1)
      box(g, ink, 0, 0.925, 0, 2.579, 0.094, 2.578, 1)
      box(g, ink, 0, 1.952, 0, 2.579, 0.117, 2.578, 1)
      box(g, red, 0, 2.177, 0, 2.758, 0.452, 2.76, 1)
      box(g, steel, 0, 2.421, 0, 0.831, 0.183, 1.252, 1)
      box(g, ink, 0, 2.454, 0, 0.31, 0.187, 1.774, 1)
      for (const sign of [-1, 1]) {
        for (const edge of [-1, 1]) box(g, ink, sign * 1.224, 1.428, edge * 1.224, 0.181, 1.126, 0.184)
        box(g, ink, sign * 1.265, 1.471, 0, 0.084, 0.99, 0.073)
        box(g, creamTrim, sign * 1.352, 0.56, 0, 0.038, 0.118, 2.321)
        box(g, creamTrim, 0, 0.56, sign * 1.352, 2.321, 0.118, 0.04)
        box(g, 0x2a4353, sign * 1.204, 0.944, 0, 0.11, 0.461, 2.049)
        line(g, steel, [sign * 0.49, 2.421, 0], [0, 3.374, 0], 0.068)
        const person = group(g, 0.34, 0, sign * 0.533)
        person.rotation.y = PI / 2 + sign * 0.212
        box(person, sign > 0 ? yellow : 0x03888a, 0, 1.003, 0, 0.384, 0.62, 0.29, 1)
        ball(person, 0xb88060, 0, 1.41, 0.013, 0.146, 0.177, 0.143)
        ball(person, sign > 0 ? 0x452e21 : ink, 0, 1.523, -0.02, 0.158, 0.11, 0.177)
        for (const eye of [-1, 1]) ball(person, ink, 0.048 * eye, 1.432, 0.146, 0.016, 0.02, 0.011)
        box(person, sign > 0 ? 0xce7748 : mint, 0, 1.493, 0.104, 0.296, 0.044, 0.098, 1)
        ball(person, sign > 0 ? yellow : mint, 0, 1.644, -0.016, 0.054)
        ball(person, 0xe8aa73, 0, 1.383, 0.161, 0.026, 0.031, 0.039)
        line(
          person,
          sign > 0 ? yellow : 0x03888a,
          [0.181 * sign, 1.231, 0.041],
          [0.388 * sign, 1.15, 0.142],
          0.077,
        )
        line(
          person,
          sign > 0 ? yellow : 0x03888a,
          [0.381 * sign, 1.15, 0.133],
          [0.455 * sign, 1.527, 0.168],
          0.072,
        )
        ball(person, ink, 0.452 * sign, 1.612, 0.173, 0.074, 0.096, 0.067)
      }
      line(g, steel, [0, 2.277, 0], [0, 4.101, 0], 0.091)
      box(g, ink, 0, 4.081, 0, 0.25, 0.281, 1.273).rotation.x = atan(rise / span)
      for (const d of [-1, 1]) {
        const pulley = group(g, 0, 4.121 - d * 0.152, d * 0.451)
        pulley.rotation.z = PI / 2
        tube(pulley, steel, 0, 0, 0, 0.172, 0.282)
        tube(pulley, ink, 0, 0, 0, 0.076, 0.335)
      }
    })
    const glass = kit.mesh(
      gondola,
      new T.BoxGeometry(2.586, 1.041, 2.586),
      new T.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        color: 0x33719b,
        opacity: 0.411,
      }),
    )
    glass.position.y = 1.435
    this.passing.push(gondola)
    for (let i = 1; i < 5; i++) {
      const other = gondola.clone()
      scene.add(other)
      this.passing.push(other)
    }
  }
  frame(t: number, sec: number, camera: T.PerspectiveCamera, pan: number, tilt: number, quiet: boolean) {
    const u = journey(t)
    const s = span * (this.up ? u : 1 - u)
    this.ferry.position.set(-88.213, -5.713, -121.472 + sec * 4.5)
    this.ferry.rotation.z = quiet ? 0 : 0.018 * sin(sec * 2.14)
    const moving = curve(t / 0.168) * curve((1 - t) / 0.18)
    this.cab.position.set(0, cableLevel(s), -s)
    this.cab.rotation.z = quiet ? 0 : (0.012 * sin(sec * 1.68) + 0.006 * sin(s * 0.214)) * moving
    for (let j = 0; j < this.doors.length; j++) {
      const open = 1 - curve(t / 0.062) + curve((t - 0.931) / 0.065)
      this.doors[j].position.z = (j ? 1 : -1) * (0.667 + 1.026 * open)
      this.hangers[j].rotation.z = quiet ? 0 : sin(sec * 2.63 + j) * moving * 0.071
      this.staff[j].pose(sec * 3.32, 0, 0, -0.18, 0, 0, (1 - moving) * 0.72)
    }
    for (const [i, g] of this.passing.entries()) {
      const d = (span - s + (i * span) / this.passing.length) % span
      g.position.set(-6.38, cableLevel(d), -d)
      g.rotation.z = quiet ? 0 : sin(d * 0.343) * 0.026
      g.visible = d > 4 && d < span - 4
    }
    const coast = curve((t - 0.069) / 0.205) * curve((0.918 - t) / 0.162)
    const docking = curve((t - 0.77) / 0.143)
    const direction = this.up ? 1 : -1
    const phone = camera.aspect < 0.8
    const side = quiet ? 0.071 : coast
    camera.position.set(-0.351 * side, 1.462, direction * (0.089 + 0.181 * side))
    // Look along the cable on departure, then through the broad valley
    // window. Panning cancels the guided look until the next journey.
    const yaw = 0.015 + side * (1.317 + 0.129 * sin(sec * 0.63))
    const departure = this.up ? 0.115 : -0.256
    const pitch = T.MathUtils.lerp(
      T.MathUtils.lerp(departure, phone ? -0.143 : -0.172, side),
      -0.044,
      docking,
    )
    if (!this.looking) {
      this.yaw = this.up ? yaw : PI - yaw
      this.pitch = pitch
      this.looking = abs(pan) > 0.075 || abs(tilt) > 0.053
    }
    camera.rotation.set(clamp(this.pitch + tilt, -1.104, 0.935), this.yaw - pan, 0, 'YXZ')
  }
}

const streetLength = 127
const lane = (s: number) => 2.181 * sin(s * 0.067) + 1.412 * sin(s * 0.119 + 0.44)
const sideOffset = (s: number) => 1.443 * (1 - curve(s / 19) + curve((s - streetLength + 19) / 19))
const taxiX = (s: number) => lane(s) + sideOffset(s)
const turnAt = (s: number) => -atan((taxiX(s + 0.32) - taxiX(s - 0.32)) / 0.64)
function wheelMesh(g: T.Group, x: number, y: number, z: number) {
  const wheel = group(g, x, y, z)
  wheel.rotation.z = PI / 2
  tube(wheel, carbon, 0, 0, 0, 0.323, 0.261)
  tube(wheel, silver, 0, 0, 0, 0.191, 0.276)
  tube(wheel, steel, 0, 0, 0, 0.103, 0.29)
}
function sedan(kit: ModelKit, scene: T.Scene, color: number, van = false) {
  const car = group(scene)
  pack(kit, car, (g) => {
    box(g, ink, 0, 0.376, 0, 1.873, 0.296, 4.275, 1)
    box(g, color, 0, 0.653, 0, 1.93, 0.537, 4.323, 1)
    const h = van ? 0.853 : 0.621
    box(g, 0x243d47, 0, 0.893 + h * 0.437, -0.131, 1.681, h, van ? 3.22 : 2.44, 1)
    box(g, color, 0, 0.864 + h, -0.147, 1.752, 0.145, van ? 3.204 : 2.198, 1)
    box(g, ink, 0, 0.573, 2.139, 1.057, 0.281, 0.107)
    box(g, paper, 0, 0.586, 2.201, 0.53, 0.124, 0.023)
    box(g, ink, 0, 0.819, 2.176, 1.851, 0.055, 0.051)
    for (const d of [-1, 1]) {
      box(g, 0xfff9dd, 0.724 * d, 0.694, 2.16, 0.332, 0.18, 0.073)
      box(g, red, 0.721 * d, 0.694, -2.16, 0.383, 0.225, 0.073)
      box(g, color, d * 0.799, 1.087, -0.137, 0.106, h, 0.165)
      box(g, color, d * 0.936, 0.978, 0.927, 0.249, 0.11, 0.142)
      for (const q of [-1, 1]) wheelMesh(g, 0.878 * d, 0.348, 1.379 * q)
    }
  })
  shade(car, 0, 0, 1.12, 2.17)
  return car
}

// The passenger can look along each cross street and across the water.
// The city blocks, ferry and bridge stay in place in the driver's mirror.
function waterfront(city: Scenery) {
  for (const crossing of [45.4, 95.28]) {
    city.add(0x303d49, -32.4, -0.063, -crossing, 54, 0.144, 11.2)
    for (let i = 0; i < 12; i++) city.add(0xffcf65, -10 - i * 4, 0.029, -crossing, 2, 0.025, 0.117)
    for (const side of [-1, 1]) {
      city.add(0xbda88e, -35, -0.004, -crossing + side * 6.09, 46, 0.31, 2.35)
      for (let i = 0; i < 5; i++) {
        const x = -23.31 - i * 8.065,
          z = -crossing + side * 12.34
        const h = 7.98 + 3.335 * Math.floor(sample(711 + side, i) * 3)
        const paint = paints[(i + (side === 1 ? 3 : 0)) % paints.length]
        city.add(paint, x, h * 0.5 - 0.11, z, 7.996, h, 9.717)
        city.add(ink, x, h, z, 8.076, 0.371, 9.96)
        city.add(ink, x, 1.845, z - side * 4.918, 7.847, 3.162, 0.154)
        for (const sign of [-1, 1]) {
          city.add(creamTrim, x + sign * 2.05, 1.71, z - side * 5.006, 2.641, 1.716, 0.112)
          for (const y of [4.972, 7.927, 10.883]) {
            if (y > h - 1.022) continue
            city.add(0xffc575, x + sign * 2.071, y, z - side * 4.93, 1.467, 1.611, 0.15)
            city.add(creamTrim, x + sign * 2.071, y - 0.861, z - side * 5.041, 1.749, 0.146, 0.296)
          }
        }
        city.add(ink, x, 1.913, z - side * 6.59, 0.13, 3.841, 0.13)
        city.add(0xffdd89, x, 3.755, z - side * 6.59, 0.444, 0.773, 0.444)
        city.add(ink, x, 4.212, z - side * 6.59, 0.578, 0.186, 0.578)
      }
    }
  }
  for (let j = 0; j < 26; j++) {
    const z = 31 - j * 7.88
    const h = 7.814 + sample(321, j) * 18.404
    city.add(j % 2 ? 0x456374 : 0x925956, -66.45, h * 0.5 - 0.337, z, 10.115, h, 7.611)
    city.add(j % 2 ? 0x875958 : 0x36465b, 88.11, h * 0.5 - 1.75, z, 13.55, h * 1.24, 7.688)
    for (let i = 0; i < 4; i++)
      city.add(i % 3 ? 0xffbc7d : 0x537394, -61.21, 1.791 + i * h * 0.221, z, 0.385, 0.809, 5.012)
  }
  city.add(ink, 54.9, 4.541, -40, 6.941, 0.759, 188)
  for (const side of [-1, 1]) {
    const x = 54.9 + side * 3.012
    city.add(red, x, 5.14, -40, 0.349, 0.576, 188)
    for (const z of [-74, -16]) {
      city.add(0x993a31, x, 9.831, z, 0.973, 25.251, 1.173)
      city.add(creamTrim, x, 22.643, z, 0.979, 0.455, 1.188)
      city.add(steel, x, 1.023, z, 2.368, 5.479, 3.521)
      if (side === 1) city.add(red, 54.9, 20.061, z, 6.1, 1.557, 1.113)
    }
    const cable = (i: number) => new T.Vector3(x, 9.81 + 12.106 * ((i - 8) / 8) ** 2, -74 + i * 3.625)
    for (let j = 0; j < 16; j++) {
      const p = cable(j)
      city.wire(p, cable(j + 1), 0.178, red)
      city.add(red, x, (p.y + 5) * 0.5, p.z, 0.078, p.y - 5, 0.078)
    }
    for (const d of [-1, 1]) {
      const top = cable(d === 1 ? 16 : 0)
      city.wire(top, new T.Vector3(x, 5.13, top.z + d * 37.61), 0.241, red)
    }
  }
}

function shops(kit: ModelKit, scene: T.Scene, target: number) {
  const city = new Scenery()
  const address = place(target)
  const hills = address.z < -440
  const shops = [7, 21, 50, 3, 16, 18, 19, 51, 1, 12, 5, 20, 52, 2, 13, 17, 10]
  city.add(0x58646e, 0, -0.281, -63, 31, 0.454, 246)
  city.add(0x246f7d, 51, -1.462, -61, 79, 1.03, 274)
  city.add(0x586b60, -53, -1.311, -63, 87, 2.103, 267)
  for (let j = 0; j < 146; j++) {
    const z = 35 - j * 1.46
    city.add(
      j % 2 ? 0xd79965 : 0x69aabe,
      21 + sample(628, j) * 41,
      -0.921,
      z,
      0.7 + sample(432, j) * 8,
      0.04,
      0.13,
    )
  }
  for (let i = 0; i < 62; i++) {
    const s = i * 3.52 - 37
    const z = -s,
      turn = -atan((lane(s + 1) - lane(s - 1)) * 0.5)
    const w = lane(s)
    const cross = (s > 40 && s < 50) || (s > 90 && s < 101)
    city.add(0x343f4d, w - 0.734, -0.07, z, 13.17, 0.162, 3.824, turn)
    if (!cross) city.add(0xffce65, w - 1.841, 0.032, z, 0.131, 0.025, 2.167, turn)
    for (const sign of [-1, 1]) {
      if (!cross) {
        const edge = sign === 1 ? 3.29 : -6.88
        city.add(0xf4dfbb, w + edge - 0.15 * sign, 0.039, z, 0.086, 0.031, 3.782, turn)
        city.add(0xb2a99a, w + edge + 2 * sign, 0.016, z, 4.023, 0.316, 3.981, turn)
        city.add(0xe1cfb5, w + edge, 0.115, z, 0.272, 0.233, 3.931, turn)
        if (i % 4 === 1) {
          const x = w + edge + sign * 0.537
          city.add(ink, x, 2.632, z, 0.095, 5.181, 0.111)
          city.add(ink, x, 0.53, z, 0.23, 1.037, 0.241)
          city.add(ink, x - 0.539 * sign, 5.158, z, 1.19, 0.107, 0.128)
          city.add(0xffdf94, x - sign * 1.065, 4.979, z, 0.481, 0.276, 0.322)
          city.add(ink, x - sign * 1.065, 5.172, z, 0.637, 0.164, 0.456)
          if (sign < 0) city.wire(new T.Vector3(x, 4.678, z), new T.Vector3(w + 4, 4.87, z), 0.028, ink)
        }
      } else {
        for (let n = 0; n < 6; n++)
          city.add(0xe6dbc3, w - 5.8 + n * 1.57, 0.044, z, 0.764, 0.036, 1.753, turn)
      }
    }
    if (i % 3 === 1 && s > 18 && s < 76) {
      const x = w + 7.68
      city.add(0x172f41, x, 0.928, z, 0.113, 1.471, 0.123)
      city.add(0x932b2a, x, 1.031, z, 0.112, 0.115, 10.74)
      city.add(0xffe9a2, x, 1.717, z, 0.219, 0.207, 0.219)
    }
  }

  for (let j = 0; j < 21; j++)
    for (const d of [-1, 1]) {
      const s = j * 10.26 - 27
      const road = lane(s)
      const x = road + (d === 1 ? 10.63 : -14.411),
        z = -s
      const a = sample(target + 174, j + d * 124)
      if ((s > 37 && s < 52) || (s > 88 && s < 103)) continue
      if (d === 1 && s > 22 && s < 85) {
        if (j % 2 === 1) {
          const m = x + 5 + a * 2
          city.add(0x784636, m, -0.426, z, 2.57, 0.906, 5.72)
          city.add(paper, m, 0.114, z, 2.628, 0.823, 5.566)
          city.add(ink, m, 0.713, z - 0.53, 2.13, 0.961, 2.832)
          city.add(paper, m, 1.28, z - 0.53, 2.244, 0.173, 2.977)
          city.add(ink, m, 2.71, z, 0.11, 3.017, 0.109)
          city.add(red, m + 0.571, 4.032, z, 1.262, 0.547, 0.097)
        } else city.add(0x96785b, x + 5, -0.697, z, 16, 0.611, 3.71)
        continue
      }
      const local = d === 1 && j === 15
      const q = local ? address : place(shops[(j + (d === 1 ? 3 : 0)) % shops.length])
      const accent = local ? yellow : paints[(j + (d === 1 ? 1 : 0)) % paints.length]
      const y = 5.959 + 2.832 * Math.floor(a * 3)
      city.add(accent, x, y * 0.5 - 0.07, z, 7.135, y, 9.733)
      city.add(hills && s > 88 ? white : ink, x, y + 0.139, z, 7.321, 0.364, 9.877)
      city.add(tint(accent, 0.64), x, y - 0.541, z, 7.242, 0.167, 9.842)
      const face = x - d * 3.591
      city.add(0x1f3b48, face, 1.767, z, 0.21, 3.211, 9.411)
      for (const sign of [-1, 1]) {
        city.add(0xffcb7b, face - 0.125 * d, 1.543, z + sign * 2.355, 0.108, 1.734, 3.244)
        city.add(0x254451, face - 0.207 * d, 1.647, z + sign * 2.168, 0.106, 1.914, 0.121)
        city.add(0xffe7ba, face - 0.171 * d, 2.295, z + sign * 2.342, 0.153, 0.128, 3.383)
        city.add(ink, x + 2.092 * sign, y - 1.66, z + 4.887, 1.47, 1.523, 0.095)
        city.add(0xffda85, x + 2.092 * sign, y - 1.66, z + 4.944, 1.218, 1.327, 0.036)
        city.add(creamTrim, x + 2.092 * sign, y - 1.658, z + 4.97, 0.074, 1.315, 0.046)
      }
      for (let row = 0; row < 3 && 4.696 + row * 2.852 < y - 0.672; row++)
        for (let n = -2; n <= 2; n++) {
          city.add(ink, face, 4.754 + row * 2.852, z + n * 1.788, 0.17, 1.54, 1.291)
          city.add(
            (n + j + row) % 3 ? 0xffdc9f : 0x50727a,
            face - 0.114 * d,
            4.736 + row * 2.852,
            z + n * 1.788,
            0.117,
            1.263,
            1.068,
          )
          city.add(creamTrim, face - 0.22 * d, 4.01 + row * 2.852, z + n * 1.788, 0.344, 0.146, 1.379)
        }
      city.add(creamTrim, face - d * 0.24, 1.286, z, 0.13, 2.146, 1.174)
      city.add(0x1d3949, face - d * 0.328, 1.36, z, 0.094, 1.891, 0.945)
      for (let k = 0; k < 11; k++) {
        city.add(
          k % 2 ? creamTrim : accent,
          face - d * 0.717,
          2.818,
          z + (k - 5) * 0.829,
          1.531,
          0.246,
          0.828,
          0,
          0,
          d * 0.219,
        )
      }
      if (s >= -6 && s <= streetLength + 20) {
        plaque(
          kit,
          scene,
          q.name,
          face - 0.197 * d,
          3.518,
          z,
          6.451,
          0.962,
          '#fff0c0',
          '#10364c',
          (-d * PI) / 2,
        )
        const front = face - d * 1.274
        city.add(ink, front, 4.355, z + 3.949, 2.28, 0.127, 0.187)
        city.add(ink, front, 3.88, z + 3.947, 1.174, 1.176, 0.208)
        plaque(kit, scene, q.mark, front, 3.875, z + 4.066, 1.1, 1.09, '#ffdb69', '#152e43')
        if (!local && j % 4 === 2) {
          const treeX = face - d * 2.437
          city.add(0x604530, treeX, 1.763, z - 2.88, 0.188, 3.561, 0.181)
          city.rock(0x326f53, treeX, 3.991, z - 2.881, 1.45, 1.883, 1.634)
          city.rock(0x62875c, treeX - 0.12 * d, 4.698, z - 2.991, 1.249, 1.573, 1.517)
        }
      }
    }
  if (hills) {
    for (let j = 0; j < 49; j++) {
      const x = -13 + sample(91, j) * 40,
        z = -165 - sample(37, j) * 13
      city.tree(x, -0.35, z, 6 + sample(96, j) * 13, true)
    }
  }
  for (let j = 0; j < 20; j++) {
    const x = (j - 10) * 7
    const h = 11 + sample(883, j) * 31
    city.add(j % 2 ? 0x425872 : 0x77536a, x, h * 0.5, -189 + sin(j * 3.231) * 9, 6.74, h, 9)
  }
  for (const s of [41, 90]) {
    const x = lane(s) + 3.264
    city.add(ink, x, 2.917, -s, 0.158, 5.914, 0.163)
    city.add(ink, x - 2, 5.758, -s, 4.7, 0.121, 0.113)
    city.add(ink, x - 3.46, 5.161, -s, 0.681, 1.678, 0.411)
    for (let j = 0; j < 3; j++)
      city.rock(
        [0x6f2d2b, 0x714e22, 0x30ea90][j],
        x - 3.46,
        5.684 - j * 0.506,
        -s + 0.253,
        0.199,
        0.193,
        0.132,
      )
  }
  waterfront(city)
  city.install(kit, scene)
  const arrival = group(scene, taxiX(streetLength) + 3.074, 0.023, -streetLength - 3.177)
  arrival.rotation.y = -0.674
  pack(kit, arrival, (g) => {
    for (const d of [-1, 1]) box(g, ink, d * 0.95, 1.413, 0, 0.095, 2.836, 0.094)
    box(g, yellow, 0, 2.183, 0, 2.312, 1.372, 0.215)
  })
  plaque(kit, arrival, address.name, 0, 2.185, 0.122, 2.206, 1.267, '#fff8d6', '#213a46', 0, address.area)
}

function dashboard(kit: ModelKit, cab: T.Group, target: number, fare: number) {
  const targetName = place(target).name
  pack(kit, cab, (g) => {
    box(g, carbon, 0, 0.674, -0.849, 2.071, 0.46, 0.452, 1)
    box(g, ink, 0, 0.874, -0.955, 2.125, 0.154, 0.55, 1)
    box(g, 0x253f50, 0, 0.851, -0.722, 2.143, 0.074, 0.189)
    box(g, yellow, 0, 0.815, -0.613, 2.081, 0.026, 0.037)
    box(g, carbon, -0.463, 0.925, -0.759, 0.649, 0.332, 0.246, 1)
    for (const x of [-0.61, -0.352]) {
      ring(g, steel, x, 0.941, -0.629, 0.109, 0.012)
      for (let j = -4; j <= 4; j++) {
        const angle = j * 0.547
        box(
          g,
          j === 4 ? red : paper,
          x + 0.086 * sin(angle),
          0.941 + 0.085 * cos(angle),
          -0.622,
          0.007,
          0.019,
          0.006,
        ).rotation.z = -angle
      }
    }
    for (const x of [-0.91, 0.276, 0.877]) {
      box(g, steel, x, 0.739, -0.603, 0.169, 0.113, 0.054)
      for (let j = 0; j < 4; j++) box(g, ink, x, 0.704 + j * 0.023, -0.571, 0.151, 0.012, 0.023)
    }
    box(g, ink, 0.577, 0.665, -0.59, 0.388, 0.204, 0.055, 1)
    box(g, steel, 0.577, 0.703, -0.554, 0.125, 0.031, 0.035)
    box(g, carbon, -0.006, 0.596, -0.572, 0.408, 0.466, 0.192, 1)
    box(g, 0x43576a, -0.006, 0.617, -0.469, 0.38, 0.089, 0.049)
    for (let j = 0; j < 7; j++) {
      box(g, j === 4 ? red : carbon, -0.16 + j * 0.051, 0.616, -0.443, 0.041, 0.053, 0.029)
      box(g, j === 4 ? paper : steel, -0.16 + j * 0.051, 0.63, -0.427, 0.014, 0.007, 0.01)
    }
    for (let j = 0; j < 3; j++) {
      const dial = group(g, -0.137 + j * 0.131, 0.476, -0.465)
      dial.rotation.x = PI / 2
      tube(dial, silver, 0, 0, 0, 0.047, 0.057)
      tube(dial, ink, 0, 0.032, 0, 0.041, 0.024)
      box(dial, paper, 0, 0.041, -0.027, 0.007, 0.015, 0.013)
    }
    box(g, 0x162b37, 0.112, 1.015, -0.79, 0.54, 0.168, 0.156, 1)
    box(g, yellow, 0.112, 1.109, -0.792, 0.493, 0.024, 0.143)
    for (let k = 0; k < 8; k++) box(g, ink, -0.103 + 0.061 * k, 1.11, -0.719, 0.03, 0.023, 0.012)
    box(g, carbon, 0.052, 0.35, -0.11, 0.324, 0.312, 0.739, 1)
    tube(g, silver, 0.023, 0.552, -0.187, 0.017, 0.194)
    ball(g, boot, 0.023, 0.65, -0.187, 0.049, 0.059, 0.053)
    tube(g, 0xe5d1a3, 0.08, 0.569, 0.081, 0.055, 0.196, 1.24)
    tube(g, 0x35594b, 0.08, 0.573, 0.081, 0.063, 0.077, 1.13)
    tube(g, 0xf1eee0, 0.08, 0.681, 0.081, 0.074, 0.026)
  })
  const meter = kit.paint(608, 154, (c) => {
    c.fillStyle = '#041818'
    c.fillRect(0, 0, 608, 154)
    c.font = '900 37px "Barlow Condensed", sans-serif'
    c.fillStyle = '#69ead6'
    c.fillText('CAB CO.', 24, 46)
    c.fillText('FARE', 458, 46)
    c.font = '900 58px "Barlow Condensed", sans-serif'
    c.fillStyle = '#fff6d6'
    c.fillText(targetName.toUpperCase(), 23, 116, 389)
    c.fillStyle = '#ffcf45'
    c.fillText('$' + fare, 453, 116, 133)
  })
  const screen = kit.mesh(cab, new T.PlaneGeometry(0.468, 0.124), new T.MeshBasicMaterial({ map: meter }))
  screen.position.set(0.112, 1.011, -0.706)
  plaque(
    kit,
    cab,
    'FM 94.5',
    -0.005,
    0.746,
    -0.47,
    0.335,
    0.122,
    '#56ebbd',
    '#122b32',
    0,
    'Gull Harbour Radio',
  )
  const needle = group(cab, -0.612, 0.941, -0.614)
  box(needle, red, 0, 0.039, 0, 0.008, 0.082, 0.009)
  return needle
}
const boot = 0x292329

class Cab implements Trip {
  private steamer: T.Group
  private body: T.Group
  private target: T.WebGLRenderTarget
  private reverse = new T.PerspectiveCamera(34, 240 / 76, 0.11, 613)
  private last = -Infinity
  private wheel: T.Group
  private needle: T.Group
  private driver = new StreetPerson('walker', 2)
  private pendant: T.Group
  private other: T.Group[] = []
  private walkers: StreetPerson[] = []
  private door: T.Group
  private pitch = 0
  private looking = false
  private yaw = 0
  private axis = new T.Vector3(0, -1, 0)
  private wrist = new T.Vector3()
  private shoulder = new T.Vector3()
  private elbow = new T.Vector3()
  private vector = new T.Vector3()
  constructor(kit: ModelKit, scene: T.Scene, v: Visit, camera: T.PerspectiveCamera) {
    const target = v.ride!.target
    shops(kit, scene, target)
    this.steamer = ferry(kit, scene)
    this.body = group(scene)
    const cab = this.body
    cab.add(camera)
    pack(kit, cab, (g) => {
      box(g, carbon, 0, 0.312, 0, 2.098, 0.339, 3.411)
      box(g, 0x293e48, 0, 1.924, 0.418, 2.246, 0.16, 2.715)
      box(g, creamTrim, 0, 1.828, 0.265, 2.138, 0.022, 2.411)
      box(g, yellow, 0, 0.804, -1.592, 2.143, 0.114, 1.542, 1)
      box(g, ink, 0, 0.861, -1.228, 2.133, 0.037, 0.093)
      box(g, ink, 0, 1.722, -0.819, 2.127, 0.173, 0.228, 1)
      box(g, ink, 0, 1.741, 1.698, 2.107, 0.203, 0.158)
      box(g, ink, 0, 0.732, 1.622, 2.11, 0.773, 0.295)
      box(g, 0x233442, 0, 1.089, 1.493, 2.083, 0.774, 0.295, 1)
      box(g, 0x233442, 0, 0.693, 1.273, 1.981, 0.277, 0.624, 1)
      for (const d of [-1, 1]) {
        const x = d * 1.041
        const pillar = line(g, ink, [x, 0.808, -1.126], [x * 0.91, 1.808, -0.754], 0.081)
        pillar.scale.x *= 0.73
        line(g, yellow, [x + 0.014 * d, 0.807, -1.174], [x * 0.91, 1.828, -0.826], 0.052)
        line(g, ink, [x, 0.894, 0.674], [x * 0.91, 1.852, 0.661], 0.08)
        line(g, ink, [x, 0.846, 1.616], [x * 0.91, 1.827, 1.39], 0.105)
        box(g, ink, x, 0.694, 1.17, 0.114, 0.491, 1.026)
        box(g, yellow, x, 0.928, 1.16, 0.147, 0.051, 1.026)
        box(g, 0x243445, x * 0.497, 0.567, -0.047, 0.618, 0.237, 0.682, 1)
        box(g, 0x223641, x * 0.505, 0.912, d === 1 ? 1.157 : 0.203, 0.593, 0.666, 0.183, 1).rotation.x = 0.051
        box(g, 0x2e4653, x * 0.494, 1.322, d === 1 ? 1.198 : 0.224, 0.343, 0.234, 0.135, 1)
        box(g, ink, x * 0.494, 1.708, -0.668, 0.737, 0.185, 0.077, 1).rotation.x = -0.231
        box(g, 0x516170, x * 0.494, 1.706, -0.627, 0.487, 0.142, 0.022)
        box(g, creamTrim, x * 0.494, 1.721, -0.611, 0.391, 0.013, 0.007)
        box(g, creamTrim, x * 0.494, 1.69, -0.611, 0.293, 0.009, 0.007)
        box(g, creamTrim, x * 0.494, 1.664, -0.611, 0.317, 0.01, 0.007)
        for (const z of [-0.441, 0.265]) {
          line(g, creamTrim, [x * 0.846, 1.804, z], [x * 0.847, 1.746, z + 0.081], 0.021)
          line(g, creamTrim, [x * 0.846, 1.748, z + 0.076], [x * 0.847, 1.747, z + 0.297], 0.019)
          line(g, creamTrim, [x * 0.846, 1.744, z + 0.29], [x * 0.847, 1.804, z + 0.333], 0.018)
        }
      }
      box(g, ink, 0, 1.709, -0.713, 0.051, 0.224, 0.059)
      box(g, carbon, 0, 1.573, -0.674, 0.433, 0.151, 0.071, 1)

      line(g, steel, [-0.837, 0.879, -1.166], [-0.193, 0.868, -1.143], 0.011)
      line(g, steel, [0.024, 0.877, -1.169], [0.735, 0.871, -1.141], 0.011)
    })
    // The mirror looks out from the back window. Keeping the camera behind
    // the whole cabin prevents self-sampling in the small reflection pass.
    const targetView = (this.target = kit.keep(new T.WebGLRenderTarget(240, 76)))
    targetView.texture.offset.x = 1
    targetView.texture.repeat.x = -1
    const rear = kit.mesh(
      cab,
      new T.PlaneGeometry(0.397, 0.12),
      new T.MeshBasicMaterial({
        map: targetView.texture,
        color: 0xc3d4e5,
        fog: false,
      }),
    )
    rear.position.set(0, 1.575, -0.632)
    cab.add(this.reverse)
    this.reverse.position.set(0.038, 1.357, 1.841)
    this.reverse.rotation.set(-0.036, PI, 0, 'YXZ')
    this.door = group(cab, 1.035, 0, -1.063)
    for (const d of [-1, 1]) {
      const door = d === 1 ? this.door : group(cab, -1.035, 0, -1.063)
      pack(kit, door, (g) => {
        box(g, 0x243946, 0, 0.636, 0.852, 0.159, 0.591, 1.752)
        box(g, carbon, 0, 0.923, 0.853, 0.161, 0.075, 1.749)
        box(g, yellow, 0, 0.842, 0.849, 0.179, 0.046, 1.752)
        box(g, ink, -d * 0.082, 0.689, 1.063, 0.163, 0.138, 0.841, 1)
        box(g, silver, -d * 0.109, 0.761, 0.602, 0.04, 0.044, 0.24)
        box(g, yellow, d * 0.121, 1.013, 0.198, 0.16, 0.101, 0.141)
        box(g, ink, d * 0.227, 1.056, 0.239, 0.267, 0.168, 0.133, 1)
        box(g, 0x88a4ae, d * 0.227, 1.056, 0.307, 0.225, 0.133, 0.022, 1)
      })
    }
    this.pendant = group(cab, 0.161, 1.517, -0.623)
    pack(kit, this.pendant, (g) => {
      line(g, creamTrim, [0, 0, 0], [0, -0.092, 0], 0.003)
      box(g, 0x7b4934, 0, -0.176, 0, 0.014, 0.047, 0.018)
      for (let j = 0; j < 3; j++)
        tube(g, 0x198469, 0, -0.109 - j * 0.027, 0, 0.029 + 0.008 * j, 0.057, 0.03).scale.z = 0.009
      ball(g, yellow, 0, -0.108, 0, 0.009)
    })
    this.needle = dashboard(kit, cab, target, v.ride?.fare ?? cabFare(v.place, target))
    this.wheel = group(cab, -0.439, 1.016, -0.533)
    const mount = group(cab, -0.439, 0.979, -0.61)
    line(mount, carbon, [0, -0.192, -0.213], [0, 0.03, 0.08], 0.064)
    pack(kit, this.wheel, (g) => {
      ring(g, ink, 0, 0, 0, 0.206, 0.024)
      box(g, carbon, 0, 0, 0, 0.136, 0.111, 0.071, 1)
      for (const d of [-1, 1]) {
        line(g, ink, [0, 0, 0], [d * 0.191, 0.062, 0], 0.027)
        line(g, steel, [d * 0.049, 0.004, 0.018], [d * 0.137, 0.033, 0.017], 0.013)
      }
      line(g, ink, [0, 0, 0], [0, -0.205, 0], 0.03)
      ball(g, yellow, 0, 0.016, 0.04, 0.027, 0.021, 0.008)
    })
    const a = this.driver
    cab.add(a.root)
    a.root.position.set(-0.439, 0, -0.006)
    a.root.rotation.y = PI
    a.root.scale.setScalar(1)
    pack(kit, a.head, (g) => {
      ball(g, 0x59372b, 0, 0.019, -0.063, 0.092, 0.078, 0.061)
      for (let k = 0; k < 28; k++) {
        const a = (k * tau) / 28
        box(g, k % 2 ? yellow : ink, 0.099 * sin(a), 0.077, 0.115 * cos(a), 0.024, 0.018, 0.014).rotation.y =
          a
      }
    })
    for (let j = 0; j < 5; j++) this.other.push(sedan(kit, scene, paints[j], j === 2))
    for (let j = 0; j < 6; j++) {
      const a = new StreetPerson('walker', (j + 3) % 8)
      scene.add(a.root)
      this.walkers.push(a)
    }
  }
  mirror(gl: T.WebGLRenderer, scene: T.Scene, ts: number) {
    if (ts > this.last && ts - this.last < 76) return
    this.last = ts
    const previous = gl.getRenderTarget()
    gl.setRenderTarget(this.target)
    try {
      gl.render(scene, this.reverse)
    } finally {
      gl.setRenderTarget(previous)
    }
  }
  private link(g: T.Group, a: T.Vector3, b: T.Vector3) {
    g.position.copy(a)
    this.vector.subVectors(b, a)
    g.scale.y = this.vector.length()
    g.quaternion.setFromUnitVectors(this.axis, this.vector.normalize())
  }
  private steer(sec: number, t: number, turn: number, quiet: boolean) {
    const a = this.driver
    this.wheel.rotation.set(-0.36, 0, turn, 'XYZ')
    const look = quiet ? 0 : -1.173 * (1 - curve(t / 0.151) + curve((t - 0.866) / 0.114))
    a.pose(sec * 3.44, 0, 0, look + turn * 0.12)
    a.hips.position.y = 0.627
    a.torso.rotation.x = 0.084 + turn * 0.027
    a.torso.rotation.y = look * 0.364
    a.torso.rotation.z = -turn * 0.117
    for (let j = 0; j < 2; j++) {
      const d = j ? 1 : -1
      a.thighs[j].rotation.set(-1.399, 0, 0.156 * d)
      a.shins[j].rotation.x = 1.037
      a.feet[j].rotation.x = 0.203
      this.wheel.localToWorld(this.wrist.set(-d * 0.194, 0.081, 0.016))
      a.torso.worldToLocal(this.wrist)
      this.shoulder.set(d * 0.214, 0.426, 0.003)
      this.elbow.set(d * 0.288, 0.174 + 0.053 * turn * d, 0.164)
      this.link(a.arms[j], this.shoulder, this.elbow)
      this.link(a.sleeves[j], this.elbow, this.wrist)
      a.hands[j].position.copy(this.wrist)
      a.hands[j].rotation.set(-1.16, d * 0.24, 0.07)
    }
  }
  frame(t: number, sec: number, cam: T.PerspectiveCamera, pan: number, tilt: number, quiet: boolean) {
    const u = journey(t),
      s = u * streetLength
    const yaw = turnAt(s)
    this.steamer.position.set(32.772, -0.768, -66.211 + 3.779 * sec)
    this.steamer.rotation.z = quiet ? 0 : 0.021 * sin(sec * 2.31)
    const turn = clamp((turnAt(s + 3) - turnAt(s - 2.5)) * 3.4, -0.7, 0.7)
    const running = curve(t / 0.19) * curve((1 - t) / 0.186)
    const bob = quiet ? 0 : (0.007 * sin(s * 0.573) + 0.003 * cos(2 * s)) * running
    this.body.position.set(taxiX(s), bob, -s)
    this.body.rotation.set(quiet ? 0 : 0.0031 * sin(s * 0.419), yaw, quiet ? 0 : -turn * 0.026, 'YXZ')
    this.door.rotation.y = 0.88 * (1 - curve(t / 0.064) + curve((t - 0.934) / 0.062))
    this.needle.rotation.z = 1.819 - running * 2.116
    this.pendant.rotation.z = quiet ? 0 : turn * 0.379 + 0.091 * sin(sec * 6.1)
    this.steer(sec, t, turn, quiet)
    for (const [j, car] of this.other.entries()) {
      const d = 34 + j * 45 - 9.4 * sec
      car.visible = d > s - 35 && d < s + 130
      car.position.set(lane(d) - 3.657, 0.018, -d)
      car.rotation.y = -atan((lane(d + 1) - lane(d - 1)) * 0.5)
    }
    this.walkers.forEach((a, j) => {
      const d = j % 2 ? 1 : -1
      const x = j % 3 ? -8.636 : 4.953
      const where = 13 + j * 21 + sec * 1.26 * d
      a.root.visible = abs(where - s) < 72
      if (!a.root.visible) return
      const intersection = abs(where - 45.41) < 4.734 || abs(where - 95.28) < 4.946
      a.root.position.set(lane(where) + x, intersection ? 0.027 : 0.189, -where)
      a.root.rotation.y = (d === 1 ? PI : 0) - atan((lane(where + 1) - lane(where - 1)) * 0.5)
      a.pose(sec * 6.8 + j, 0.68, j === 1 ? 1 : 0, j === 3 ? 0.234 : 0)
    })
    const phone = cam.aspect < 0.8
    const handoff = curve((t - 0.744) / 0.192)
    const glance = quiet ? 0 : 0.285 * (1 - curve(t / 0.191)) - 1.079 * handoff
    cam.position.set(phone ? 0.092 : 0.172, 1.274, phone ? 0.769 : 0.683)
    if (!this.looking) {
      this.yaw = (phone ? 0.136 : 0.154) + glance
      this.pitch = -0.128 + (quiet ? 0 : 0.124 * handoff)
      this.looking = abs(pan) > 0.075 || abs(tilt) > 0.053
    }
    cam.rotation.set(clamp(this.pitch + tilt, -1.06, 0.826), this.yaw - pan, 0, 'YXZ')
  }
}

class RideSound {
  private motor?: OscillatorNode
  private source?: AudioBufferSourceNode
  private gain?: GainNode
  private cutoff?: BiquadFilterNode
  private previous = -1
  frame(lift: boolean, t: number) {
    const ctx = effectsContext()
    if (!ctx || ctx.state !== 'running' || !prefs.effects || document.hidden) return
    const now = ctx.currentTime
    if (!this.gain) {
      const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const channel = noise.getChannelData(0)
      for (let k = 0; k < channel.length; k++) channel[k] = sample(48, k) * 2 - 1
      const source = (this.source = ctx.createBufferSource())
      const cutoff = (this.cutoff = ctx.createBiquadFilter())
      const gain = (this.gain = ctx.createGain())
      gain.gain.value = 0
      source.buffer = noise
      source.loop = true
      cutoff.type = 'lowpass'
      source.connect(cutoff).connect(gain).connect(effectsOutput(ctx))
      const motor = (this.motor = ctx.createOscillator())
      const motorGain = ctx.createGain()
      motor.type = lift ? 'sine' : 'triangle'
      motorGain.gain.value = lift ? 0.091 : 0.272
      motor.connect(motorGain).connect(gain)
      source.start()
      motor.start()
    }
    const moving = curve(t / 0.191) * curve((1 - t) / 0.174)
    const rumble = lift ? sin(journey(t) * tau * bays) ** 32 : 0
    this.cutoff!.frequency.setTargetAtTime((lift ? 370 : 536) + moving * 208 + rumble * 388, now, 0.07)
    this.motor!.frequency.setTargetAtTime(lift ? 142 + 31 * moving : 52 + 38 * moving, now, 0.061)
    const gain = this.gain.gain
    gain.cancelScheduledValues(now)
    gain.setTargetAtTime(prefs.effects * (0.00041 + 0.00071 * moving + 0.00057 * rumble), now, 0.034)
    gain.setTargetAtTime(0, now + 0.146, 0.064)
    const chime = (hz: number, delay: number) => {
      const note = ctx.createOscillator(),
        env = ctx.createGain()
      const start = now + delay
      note.frequency.value = hz
      env.gain.setValueAtTime(0.00001, start)
      env.gain.linearRampToValueAtTime(prefs.effects * 0.0006, start + 0.009)
      env.gain.exponentialRampToValueAtTime(0.00001, start + 0.342)
      note.connect(env).connect(effectsOutput(ctx))
      note.start(start)
      note.stop(start + 0.353)
    }
    if (this.previous >= 0 && this.previous < 0.922 && t >= 0.922) {
      chime(lift ? 932 : 622, 0)
      chime(lift ? 698 : 784, 0.137)
    } else if (this.previous >= 0 && this.previous < 0.062 && t >= 0.062) chime(lift ? 687 : 112, 0)
    this.previous = t
  }
  dispose() {
    this.motor?.stop()
    this.source?.stop()
    this.source?.disconnect()
    this.gain?.disconnect()
  }
}

/** A separate cabin scene lets the town and every other player's journey
 * continue without moving the world camera or reparenting a cast member. */
export class Transport {
  private scene = new T.Scene()
  private kit = new ModelKit()
  private camera = new T.PerspectiveCamera(68, 1, 0.021, 675)
  private viewport = new T.Vector2()
  private horizon: Horizon
  private trip: Trip
  private audio = new RideSound()
  private lift: boolean
  private last = -1
  private time = 0
  private initialYaw = 0
  private initialPitch = 0
  private pan = 0
  private tilt = 0
  constructor(v: Visit) {
    this.lift = v.ride?.type === 'gondola'
    this.horizon = new Horizon(this.kit, this.scene, this.lift)
    this.trip = this.lift
      ? new Lift(this.kit, this.scene, v, this.camera)
      : new Cab(this.kit, this.scene, v, this.camera)
  }
  frame(stage: Stage, v: Visit, ts: number) {
    const ride = v.ride
    if (!ride) return
    const t = travelFraction(ride)
    const dt = (ts - this.last) * 0.001
    const fresh = this.last < 0,
      reset = fresh || dt < 0 || dt > 0.33 || abs(t - this.time) > 0.115
    this.last = ts
    const controls = stage.controls
    const yaw = controls?.yaw ?? v.yaw,
      pitch = controls?.pitch ?? v.pitch
    if (fresh) {
      this.initialYaw = yaw
      this.initialPitch = pitch
    }
    const blend = reset ? 1 : 1 - exp(-max(0, dt) * 27)
    this.pan += blend * angle(yaw - this.initialYaw - this.pan)
    this.tilt += blend * (pitch - this.initialPitch - this.tilt)
    this.time = reset || t > 0.985 ? t : T.MathUtils.lerp(this.time, t, blend)
    const sec = (this.time * (ride.end - ride.start)) / 1000
    const camera = this.camera
    stage.gl.getSize(this.viewport)
    camera.aspect = max(1, this.viewport.x) / max(1, this.viewport.y)
    camera.fov = (this.lift ? 62 : 59) + clamp(1.35 - camera.aspect, 0, 1) * (this.lift ? 13 : 18)
    camera.updateProjectionMatrix()
    this.trip.frame(this.time, sec, camera, this.pan, this.tilt, stage.reduced)
    this.horizon.draw(camera, sec)
    this.audio.frame(this.lift, t)
    this.trip.mirror?.(stage.gl, this.scene, ts)
    stage.gl.render(this.scene, camera)
  }
  dispose() {
    this.audio.dispose()
    this.kit.dispose()
    this.scene.clear()
  }
}
