import * as T from 'three'
import { ball, batch, box, group, line, pools, ring, shade, tube } from '../art'
import {
  centres,
  currentPiece,
  showTime,
  stampAt,
  type Potter,
  type Profile,
} from '../../shared/festival/pottery'
import { bands, Clay, sculpt, widthAt, type Recipe } from './pottery-models'

const { cos, sin, PI, max, abs } = Math
const { smoothstep, damp } = T.MathUtils
const tau = 2 * PI
const cream = 0xffecc5,
  shell = 0xfff8d9,
  ink = 0x11283b,
  navy = 0x21435b
const teal = 0x138780,
  mint = 0x5bd9c1,
  sky = 0x96e5df,
  coral = 0xf25e43,
  gold = 0xffb336
const walnut = 0x692e24,
  wood = 0xc57241,
  biscuit = 0xeaa363,
  iron = 0x9eb1b5
const pitch = 0.224
export const horizon = cos(pitch)
export const depth = sin(pitch)
export interface Framing {
  w: number
  h: number
  cx: number
  scale: number
  base: number
  sample: { x: number; y: number; r: number }
}
type Part = T.Object3D
function trim(o: Part, c: number, y: number, r: number, t = 0.034) {
  const hoop = ring(o, c, 0, y, 0, 1, t)
  hoop.scale.setScalar(r)
  hoop.rotation.x = PI / 2
}
function lamp(g: Part, x: number, y: number, z: number) {
  line(g, ink, [x, y, z], [x, 8, z], 0.02)
  tube(g, ink, x, y, z, 0.096, 0.26)
  tube(g, teal, x, y - 0.134, z, 0.42, 0.25, 0.38)
  tube(g, gold, x, y - 0.257, z, 0.424, 0.033)
  ball(g, 0xffed93, x, y - 0.281, z, 0.226, 0.121, 0.226)
}

// A clapboard workshop with a broad window on the harbour. The background
// is part of the scene, so the changing phone crop doesn't need a second sky.
function harbour(g: T.Group) {
  box(g, 0xffdba0, 0, 0.8, -10, 65, 18, 0.15)
  box(g, 0x84dadc, 0, 2, -9.6, 30, 2.14, 0.12)
  ball(g, 0xffdc71, 1.83, 0.608, -8.93, 0.447, 0.454, 0.096)
  for (const d of [-1, 1]) {
    ball(g, cream, d * 1.7, 1.224, -8.384, 0.822, 0.066, 0.031)
    for (let j = 0; j < 4; j++)
      ball(g, cream, d * 1.7 + j * 0.21 - 0.32, 1.228, -8.379, 0.202, 0.13 + 0.043 * (j % 3), 0.079)
    for (let j = 0; j < 9; j++)
      ball(g, 0x428593, d * (0.084 + 0.58 * j), -0.405, -8.02, 1.15, 0.484 + 0.094 * (j % 4), 0.32)
  }
  for (let j = 0; j < 17; j++) {
    const x = j * 0.414 - 3.27
    const house = group(g, x, -0.072 + 0.093 * sin(4 * x), -7.64)
    const c = [0xf47759, cream, 0xd6e6b5, 0x247680, 0xfbbe5d][j % 5]
    box(house, c, 0, 0, 0, 0.368, 0.32, 0.217)
    box(house, navy, 0, 0.196, 0, 0.422, 0.132, 0.279).rotation.x = 0.68
    box(house, shell, 0.076, 0, 0.116, 0.094, 0.123, 0.025)
    box(house, navy, -0.094, -0.046, 0.116, 0.085, 0.17, 0.025)
  }
  box(g, 0x3093a4, 0, -1.65, -6.32, 22, 3.14, 0.09)
  for (let j = 0; j < 27; j++) {
    box(
      g,
      j % 3 === 0 ? 0xffde8f : sky,
      sin(25 * j) * 3.2,
      -0.124 - 0.096 * (j % 7),
      -6.12,
      0.172 + 0.136 * (1 + cos(23 * j)),
      0.018,
      0.019,
    )
  }
  for (const d of [-1, 1]) {
    const boat = group(g, 1.702 * d, -0.366, -5.77)
    tube(boat, cream, 0, 0.291, 0, 0.021, 0.751)
    box(boat, navy, 0, 0, 0, 0.618, 0.122, 0.162, 1)
    box(boat, gold, 0, 0.064, 0, 0.674, 0.041, 0.156)
    for (let j = 0; j < 7; j++)
      box(boat, shell, -0.011 - j * 0.018, 0.537 - j * 0.067, 0, 0.042 + j * 0.034, 0.077, 0.042)
    box(boat, coral, 0.082, 0.609, 0, 0.173, 0.087, 0.033)
  }
  for (const d of [-1, 1]) {
    for (let k = 0; k < 16; k++) {
      box(g, k % 2 === 0 ? 0x276a70 : 0x2a6f70, d * 11.942, 0.036 + k * 0.44, -3.57, 18, 0.43, 0.3)
    }
    box(g, walnut, d * 3.034, 2, -3.54, 0.25, 7, 0.48)
    box(g, wood, d * 2.944, 2, -3.385, 0.109, 7, 0.31)
    box(g, biscuit, d * 1.429, 2, -3.58, 0.077, 7, 0.23)
    lamp(g, d * 2.392, 2.672, -2.197)
  }
  box(g, 0x235360, 0, -0.409, -3.47, 48, 1.27, 0.365)
  box(g, walnut, 0, 0.294, -3.384, 6.383, 0.196, 0.49)
  box(g, biscuit, 0, 0.398, -3.372, 6.475, 0.096, 0.642)
  box(g, wood, 0, 1.902, -3.398, 6.274, 0.102, 0.348)
  let px = -4.9,
    py = 2.493
  for (let i = -11; i <= 11; i++) {
    const x = i * 0.408,
      y = 1.762 + x * x * 0.031
    line(g, ink, [px, py, -2.714], [x, y, -2.714], 0.016)
    px = x
    py = y
    line(g, ink, [x, y, -2.714], [x, y - 0.086, -2.714], 0.017)
    ball(g, i % 3 === 0 ? 0xffc44e : 0xffeba8, x, y - 0.131, -2.714, 0.053, 0.075, 0.056)
  }
}
function brushCup(g: Part, x: number, z: number) {
  const cup = group(g, x, -0.561, z)
  tube(cup, navy, 0, 0.362, 0, 0.346, 0.723, 1.04)
  tube(cup, cream, 0, 0.686, 0, 0.365, 0.068)
  tube(cup, ink, 0, 0.72, 0, 0.31, 0.02)
  for (let i = 0; i < 6; i++) {
    const a = group(cup, (i - 2.5) * 0.085, 0.72, (i % 2) * 0.132 - 0.07)
    a.rotation.z = 0.413 - i * 0.16
    const h = 1.051 + 0.107 * sin(42 * i)
    tube(a, [wood, coral, teal, biscuit][i % 4], 0, h * 0.335, 0, 0.046, h * 0.801)
    tube(a, iron, 0, h * 0.764, 0, 0.059, 0.191)
    tube(a, 0xa44833, 0, h * 0.965, 0, 0.058, 0.248, 0.48)
    tube(a, [coral, mint, cream, gold][i % 4], 0, h * 1.065, 0, 0.043, 0.107, 0.14)
  }
  for (let i = -1; i <= 1; i++) {
    ball(cup, gold, 0.136 * i, 0.376, 0.34 - 0.032 * abs(i), 0.032, 0.058, 0.031)
  }
}
function glazeBowl(g: Part, x: number, z: number, c: number, s: number) {
  const bowl = group(g, x, -0.57, z)
  bowl.scale.setScalar(s)
  tube(bowl, cream, 0, 0.187, 0, 0.297, 0.373, 1.54)
  trim(bowl, navy, 0.335, 0.446, 0.054)
  tube(bowl, c, 0, 0.385, 0, 0.424, 0.043)
  trim(bowl, biscuit, 0.4, 0.461, 0.065)
  for (let i = -1; i <= 1; i++) {
    const a = i * 0.278 + 0.31
    ball(bowl, c, 0.453 * sin(a), 0.3 + 0.021 * i, 0.453 * cos(a), 0.06, 0.116 + 0.019 * i, 0.066)
  }
}
function counter(g: T.Group) {
  for (let i = 0; i < 14; i++) {
    const z = -3.132 + i * 0.77
    box(g, [0xb5643b, 0xbf7146, 0xb96b42, 0xc47845][i % 4], 0, -0.731, z, 54, 0.307, 0.759)
    for (let j = -3; j <= 3; j++) {
      box(
        g,
        j % 2 ? 0x9e542f : 0xd58757,
        1.772 * j + 0.476 * sin(j * i),
        -0.573,
        z + 0.247 * sin(j * 8 + i * 32),
        0.64 + 0.322 * cos(j + 5),
        0.006,
        0.014,
      )
    }
  }
  brushCup(g, -2.861, -1.302)
  glazeBowl(g, -2.282, -0.239, teal, 0.877)
  glazeBowl(g, -3.138, 0.386, coral, 1.058)
  glazeBowl(g, 2.8, -1.504, 0xcc5328, 1.17)
  glazeBowl(g, 2.318, -0.626, gold, 0.827)
  const sponge = group(g, 2.235, -0.45, 0.523)
  sponge.rotation.y = -0.632
  box(sponge, gold, 0, 0, 0, 0.732, 0.237, 0.504, 1)
  for (let i = 0; i < 15; i++) {
    ball(sponge, 0xb06a27, sin(i * 3.18) * 0.31, 0.118, sin(i * 7.16) * 0.161, 0.024, 0.008, 0.034)
  }
  for (let j = 0; j < 4; j++) {
    const tool = group(g, 2.733 + j * 0.224, -0.489 + j * 0.015, 0.186 + j * 0.231)
    tool.rotation.y = 0.57 + 0.12 * j
    tube(tool, j % 2 ? wood : walnut, 0, 0, 0.171, 0.087, 1.13).rotation.x = PI / 2
    tube(tool, iron, 0, 0, -0.464, 0.089, 0.211).rotation.x = PI / 2
    box(tool, cream, 0, 0, -0.891, 0.116, 0.052, 0.632, 1)
  }
  for (let i = 0; i < 10; i++) {
    const x = -1.791 - 0.563 * abs(cos(i * 5.31))
    ball(g, 0xb96540, x, -0.55, 0.76 + i * 0.074, 0.18 + 0.054 * sin(i), 0.141, 0.138)
  }
  for (let j = 0; j < 2; j++) {
    const d = j ? 1 : -1
    box(g, biscuit, d * 4.696, 0.961, -3.066, 3.051, 0.101, 0.472)
    for (let k = 0; k < 6; k++) {
      const x = d * (3.529 + k * 0.568)
      const mug = group(g, x, 1.019, -3.05)
      tube(mug, [teal, gold, cream, coral][(j + k) % 4], 0, 0.265, 0, 0.19, 0.53, 1.04)
      trim(mug, cream, 0.537, 0.201, 0.074)
      tube(mug, ink, 0, 0.533, 0, 0.178, 0.019)
      ring(mug, cream, 0.18, 0.26, 0, 0.136, 0.035)
    }
  }
}
function pedestal(g: T.Group, turntable: T.Group) {
  tube(g, ink, 0, -0.444, 0, 1.449, 0.26)
  tube(g, teal, 0, -0.351, 0, 1.593, 0.341, 1.094)
  tube(g, mint, 0, -0.2, 0, 1.774, 0.118)
  tube(g, navy, 0, -0.143, 0, 1.725, 0.104)
  trim(g, 0x086764, -0.262, 1.717, 0.022)
  for (let i = 0; i < 6; i++) {
    const a = (i - 2.5) * 0.347
    ball(g, iron, 1.69 * sin(a), -0.337, 1.69 * cos(a), 0.051, 0.05, 0.051)
  }
  tube(turntable, 0xd6aa79, 0, -0.09, 0, 1.661, 0.14)
  tube(turntable, shell, 0, -0.041, 0, 1.645, 0.074)
  trim(turntable, 0xb9875e, -0.002, 1.61, 0.021)
  trim(turntable, navy, -0.003, 1.548, 0.019)
  for (let j = 0; j < 6; j++) {
    trim(turntable, j === 5 ? 0xb88056 : 0xd9ac76, -0.002, 0.593 + j * 0.146, 0.008)
  }
  for (let i = 0; i < 24; i++) {
    const a = (tau * i) / 24
    box(
      turntable,
      i % 3 ? wood : coral,
      1.442 * sin(a),
      0.002,
      1.442 * cos(a),
      0.036,
      0.008,
      i % 3 ? 0.062 : 0.158,
    ).rotation.y = a
  }
}
// The thumbs rest on top of the horizontal handles and the fingers
// curl underneath. Build in the tool's own space so the grip never slips.
function shapingHands(g: T.Group, d: number) {
  const glove = 0xffdc91,
    crease = 0xce8d49
  const x = 0.564 * d
  const wrist = [0.704 * d, -0.103, 0.344]
  const cuff = [0.87 * d, -0.248, 0.624]
  line(g, glove, wrist, cuff, 0.164)
  line(g, crease, [0.795 * d, -0.188, 0.498], [0.876 * d, -0.252, 0.634], 0.183)
  line(g, glove, [0.811 * d, -0.2, 0.531], [0.867 * d, -0.245, 0.621], 0.19)
  ball(g, glove, 0.663 * d, -0.017, 0.22, 0.195, 0.149, 0.251).rotation.y = d * 0.39
  ball(g, glove, x, 0.038, 0.149, 0.201, 0.132, 0.106)
  // The back of each knuckle catches a little glaze.
  for (let n = 0; n < 4; n++) {
    const a = (0.428 + 0.083 * n) * d,
      b = -0.087 + Math.abs(n - 1.3) * 0.014
    line(g, crease, [a, b, 0.144], [a, -0.12, 0.021], 0.046)
    ball(g, glove, a, b, 0.126, 0.05, 0.087, 0.077)
    ball(g, glove, a, -0.107, 0.031, 0.043, 0.044, 0.098)
    ball(g, glove, a, -0.083, -0.053, 0.047, 0.069, 0.054)
  }
  line(g, crease, [0.521 * d, 0.128, 0.159], [0.393 * d, 0.109, 0.035], 0.059)
  line(g, glove, [0.566 * d, 0.115, 0.177], [0.411 * d, 0.133, 0.074], 0.071)
  ball(g, glove, 0.401 * d, 0.126, 0.048, 0.073, 0.064, 0.077)
  ball(g, 0xcb8054, 0.38 * d, 0.171, 0.041, 0.04, 0.017, 0.025)
  ball(g, 0xcb8054, 0.446 * d, 0.182, 0.079, 0.018, 0.012, 0.016)
  ball(g, 0xcb8054, 0.631 * d, 0.144, 0.205, 0.026, 0.013, 0.033)
}
// The sleeves follow the wrist without rotating through the worktop.
function sleeve(parent: T.Scene) {
  const body = group(parent)
  tube(body, navy, 0, 0.5, 0, 0.166, 1, 6.4)
  tube(body, 0x162f49, 0, 0.027, 0, 0.194, 0.059, 1.11)
  tube(body, teal, 0, 0.042, 0, 0.222, 0.022, 1.09)
  tube(body, mint, 0, 0.059, 0, 0.238, 0.006, 1.02)
  tube(body, 0x193750, 0, 0.098, 0, 0.265, 0.026, 1.12)
  tube(body, navy, 0, 0.117, 0, 0.287, 0.019, 0.96)
  batch(body)
  return body
}
function paddle(g: T.Group, d: number) {
  // Wooden ribs skim the clay at the two sides of the active band.
  box(g, 0xe4a462, 0.123 * d, 0, 0, 0.246, 0.234, 0.161, 1)
  box(g, 0x98512c, 0.227 * d, 0, 0, 0.221, 0.12, 0.127, 1)
  tube(g, iron, 0.291 * d, 0, 0, 0.092, 0.202).rotation.z = PI / 2
  tube(g, teal, 0.572 * d, 0, 0, 0.105, 0.372).rotation.z = PI / 2
  tube(g, mint, 0.475 * d, 0, 0, 0.11, 0.022).rotation.z = PI / 2
  ball(g, cream, 0.754 * d, 0, 0, 0.102, 0.104, 0.1)
  shapingHands(g, d)
  batch(g)
}
function light(scene: T.Scene) {
  const sun = new T.DirectionalLight(0xffe1bd, 2.54)
  sun.position.set(-3, 6, 5)
  const rim = new T.DirectionalLight(0xb3e2e8, 2.28)
  rim.position.set(3, 2, -4)
  scene.add(sun, rim, new T.HemisphereLight(0xfff7e7, 0xffd9d4, 1.63))
}
function freeBatch(g: Part) {
  g.traverse((o) => {
    if (o instanceof T.InstancedMesh) o.dispose()
    if (o instanceof T.Mesh && o.geometry.attributes.color) {
      o.geometry.dispose()
      o.material.dispose()
    }
  })
  g.clear()
}
function setup(scene: T.Scene, wheel: T.Group) {
  const set = group(scene)
  harbour(set)
  counter(set)
  pedestal(set, wheel)
  batch(set)
  batch(wheel)
  pools(scene, ink, 0.65, [
    [0.06, -0.569, 0.132, 2.55, 2.28],
    [-2.86, -0.569, -1.22, 0.642, 0.583],
    [-2.28, -0.569, -0.23, 0.623, 0.638],
    [-3.1, -0.569, 0.371, 0.69, 0.682],
    [2.76, -0.569, -1.39, 0.76, 0.684],
    [2.32, -0.569, -0.561, 0.522, 0.589],
    [2.29, -0.569, 0.603, 0.701, 0.592],
    [3.12, -0.568, 0.487, 0.831, 1.296, 0.566],
    [-2.136, -0.569, 1.113, 0.724, 0.622],
  ])
  light(scene)
  scene.background = new T.Color(0x276a70)
  scene.fog = new T.Fog(0x78bdbf, 20.7, 31.6)
}

interface Sculpture {
  id: number
  decorations: ReturnType<typeof sculpt>
  copy: T.Group
  badge: T.Group
}
export class Studio {
  private scene = new T.Scene()
  private sample = new T.Scene()
  private cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 52)
  private portrait = new T.OrthographicCamera(-1.93, 1.93, 3.127, -0.733, 0.1, 23)
  private clay: Clay
  private glazed: Clay
  private wheel = group(this.scene)
  private piece = group(this.scene)
  private shadow = shade(this.scene, 0, 0, 1, 1, 0.012)
  private sleeves = [sleeve(this.scene), sleeve(this.scene)]
  private up = new T.Vector3(0, 1, 0)
  private arm = new T.Vector3()
  private ribs = [group(this.scene), group(this.scene)]
  private mount = group(this.sample)
  private backing = new T.Mesh(new T.CircleGeometry(1.921, 48), new T.MeshBasicMaterial({ color: 0xffe2ac }))
  private order?: Sculpture
  private pressure = 0
  private force = 0
  private angle = 0
  private ribsY = bands[0]
  private previous = -1
  private coat = 0
  private phase = -1
  private gilded = false
  shape: Profile = [50, 50, 50]
  constructor(low: boolean) {
    this.clay = new Clay(low)
    this.glazed = new Clay(true)
    this.piece.add(this.clay.mesh)
    this.mount.add(this.glazed.mesh)
    this.ribs.forEach((r, i) => paddle(r, i ? 1 : -1))
    setup(this.scene, this.wheel)
    light(this.sample)
    this.cam.position.set(0, depth * 20, horizon * 20)
    this.cam.lookAt(0, 0, 0)
    this.portrait.position.set(0, 2, 10)
    this.portrait.lookAt(0, 0, 0)
    this.backing.position.set(0, 1.221 - 0.54, -2.7)
    this.backing.rotation.x = -Math.atan(0.2)
    this.sample.add(this.backing)
  }
  private clearRecipe() {
    if (!this.order) return
    this.piece.remove(this.order.decorations.body, this.order.decorations.stamp)
    this.mount.remove(this.order.copy, this.order.badge)
    freeBatch(this.order.decorations.body)
    freeBatch(this.order.decorations.stamp)
    this.order = undefined
  }
  private change(n: number, item: Recipe, p: Potter) {
    this.clearRecipe()
    this.glazed.update(item, item.shape, 1, 3)
    const decorations = sculpt(item),
      copy = decorations.body.clone(),
      badge = decorations.stamp.clone()
    this.piece.add(decorations.body, decorations.stamp)
    this.mount.add(copy, badge)
    this.order = { id: n, decorations, copy, badge }
    this.shape = [...p.r]
    this.ribsY = bands[p.band] ?? bands[2]
    this.coat = p.band === 0 ? 0 : p.band === 1 ? 0.325 : p.band === 2 ? 0.725 : 1
    this.phase = -1
  }
  private move(time: number, item: Recipe, p: Potter, reduced: boolean) {
    const n = currentPiece(p)
    if (this.order?.id !== n) this.change(n, item, p)
    const dt = Math.min(0.12, Math.max(0, (time - this.previous) * 0.001))
    this.previous = time
    const age = max(0, time - p.at),
      show = p.band === 4,
      finishing = p.band >= 3
    const target = finishing ? 1 : p.band === 0 ? 0 : p.band === 1 ? 0.325 : 0.725
    let dirty = this.phase !== p.band
    this.phase = p.band
    if (abs(target - this.coat) > 0.001) {
      this.coat = reduced || abs(target - this.coat) < 0.006 ? target : damp(this.coat, target, 16, dt)
      dirty = true
    }
    for (let i = 0; i < 3; i++) {
      const q = this.shape[i],
        t = p.r[i]
      if (q === t) continue
      this.shape[i] = reduced || abs(q - t) < 0.14 ? t : damp(q, t, 32, dt)
      dirty = true
    }
    const force = reduced || finishing ? 0 : T.MathUtils.clamp(p.velocity / 76, -1, 1)
    if (this.force !== force) {
      this.force =
        Math.abs(force - this.force) < 0.017 || reduced || finishing ? force : damp(this.force, force, 25, dt)
      dirty = true
    }
    const gilded = show && p.star
    if (dirty || this.gilded !== gilded)
      this.clay.update(item, this.shape, this.coat, p.band, this.force, gilded)
    this.gilded = gilded
    const { body, stamp } = this.order!.decorations
    body.visible = finishing
    stamp.visible = show
    const beat = (ms: number) => 1 - Math.exp(-ms * 0.013) * cos(ms * 0.022)
    if (body.visible) {
      const scale = show || reduced ? 1 : beat(age)
      body.scale.setScalar(scale)
      body.position.y = item.height * 0.5 * (1 - scale)
    }
    if (show) {
      const scale = reduced ? 1 : beat(age)
      const lean = p.rushed ? (item.id % 2 ? 0.141 : -0.141) : 0
      const drop = reduced ? 0 : (1 - smoothstep(age, 0, 163)) * 0.42
      stamp.scale.setScalar(scale)
      stamp.rotation.z = lean - drop * 0.51
      stamp.position.set(item.height * 0.64 * sin(lean) * scale, item.height * 0.67 * (1 - scale) + drop, 0)
    }
    const angle = show ? sin(age * 0.006) * 0.225 - 0.123 : stampAt(p, time) * 1.182
    if (reduced) this.angle = 0
    else if (!finishing) this.angle += dt * (2.42 + 0.47 * centres(p) + 0.71 * abs(this.force) + (p.star ? 1.45 : 0))
    else {
      const turn = angle - this.angle
      this.angle += Math.atan2(sin(turn), cos(turn)) * smoothstep(age, 0, 182)
    }
    this.wheel.rotation.y = this.angle
    this.piece.rotation.y = this.wheel.rotation.y
    this.mount.rotation.y = reduced ? -0.21 : -0.236 + 0.186 * sin(time * 0.00187)
    const exit = show && !reduced ? smoothstep(age / showTime, 0.74, 1) : 0
    this.piece.position.set(exit * 2.1, exit * 1.49, 0)
    const arrival = !reduced && n > 0 && p.band === 0 ? smoothstep(age, 0, 218) : 1
    const size = 1 - exit,
      spread = 1 + 0.23 * (1 - arrival)
    this.piece.scale.set(size * spread, size * (0.14 + 0.86 * arrival), size * spread)
    this.shadow.scale.setScalar((widthAt(this.shape, bands[0]) + 0.411) * this.piece.scale.x * 1.47)
    const pos = bands[p.band] ?? bands[2]
    this.ribsY = reduced ? pos : damp(this.ribsY, pos, 18, dt)
    const parked = finishing ? (reduced ? 1 : smoothstep(age, 0, 200)) : 0
    const pressure = finishing || reduced ? 0 : p.hold > 0 ? 1 : abs(this.force) * 0.71
    this.pressure = damp(this.pressure, pressure, 13, dt)
    this.ribs.forEach((g, index) => {
      const sign = index ? 1 : -1
      g.visible = parked < 1
      g.position.set(sign * (widthAt(this.shape, this.ribsY) + parked * 0.6), this.ribsY * item.height, 0.019)
      g.scale.setScalar((1 - parked) * arrival)
      g.rotation.x = 0.07 * this.pressure - this.force * 0.066
      g.rotation.y = sign * (0.062 * this.pressure - this.force * 0.096)
      g.rotation.z =
        sign *
        (0.28 - 0.12 * this.pressure - this.ribsY * 0.32 + (reduced ? 0 : 0.052 * cos(time * 0.006 + index)))
      const sleeve = this.sleeves[index]
      sleeve.visible = g.visible
      if (g.visible) {
        g.updateMatrix()
        sleeve.position.set(0.853 * sign, -0.227, 0.589).applyMatrix4(g.matrix)
        const dir = this.arm.set(3.65 * sign, -0.13 - 0.57 * g.position.y, 14.72).sub(sleeve.position)
        sleeve.scale.set(g.scale.x, dir.length(), g.scale.x)
        sleeve.quaternion.setFromUnitVectors(this.up, dir.normalize())
      }
    })
  }
  draw(gl: T.WebGLRenderer, frame: Framing, time: number, item: Recipe, p: Potter, reduced: boolean) {
    this.move(time, item, p, reduced)
    const { w, h, cx, scale, base, sample } = frame
    Object.assign(this.cam, {
      left: -cx / scale,
      right: (w - cx) / scale,
      top: base / scale,
      bottom: (base - h) / scale,
    })
    this.cam.updateProjectionMatrix()
    const before = gl.autoClear
    gl.autoClear = true
    gl.setViewport(0, 0, w, h)
    gl.render(this.scene, this.cam)
    gl.autoClear = false
    gl.clearDepth()
    gl.setViewport(sample.x - sample.r, h - sample.y - sample.r, 2 * sample.r, 2 * sample.r)
    gl.render(this.sample, this.portrait)
    gl.setViewport(0, 0, w, h)
    gl.autoClear = before
  }
  dispose() {
    this.clearRecipe()
    this.clay.mesh.removeFromParent()
    this.glazed.mesh.removeFromParent()
    this.clay.dispose()
    this.glazed.dispose()
    this.backing.geometry.dispose()
    this.backing.material.dispose()
    freeBatch(this.scene)
    this.sample.clear()
  }
}
