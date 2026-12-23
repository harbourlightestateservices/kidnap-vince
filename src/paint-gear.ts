import * as T from 'three'
import { group, box, tube, ball, ink, line, ring, shade, snow, gold, batch } from './art'
import { Hand } from './first-person-hands'
import { cap, teamTone, eye, turn, type Runner } from '../shared/paint'
import { deckAt } from '../shared/last-call'
const rubber = 0x121927,
  steel = 0x596376,
  white = 0xeddbad
// The hopper is offset from the feed neck to leave the centreline open for the sight.
export function marker(o: T.Object3D, c: number, detail = false) {
  const g = group(o)
  box(g, rubber, 0, 0, 0, 0.073, 0.084, 0.295, 1)
  box(g, c, 0, 0.026, -0.022, 0.078, 0.028, 0.216, 1)
  box(g, steel, 0, 0.047, 0.063, 0.059, 0.017, 0.136)
  box(g, ink, 0, -0.084, 0.073, 0.044, 0.125, 0.055, 1).rotation.x = 0.22
  box(g, rubber, 0, -0.064, -0.115, 0.052, 0.102, 0.047, 1)
  box(g, 0x343844, 0, -0.075, 0.019, 0.032, 0.009, 0.085)
  box(g, white, 0, -0.062, 0.021, 0.008, 0.029, 0.008).rotation.x = -0.17
  for (const [r, length, z, col] of [
    [0.026, 0.39, -0.331, rubber],
    [0.03, 0.065, -0.152, c],
    [0.031, 0.036, -0.499, steel],
    [0.032, 0.011, -0.475, c],
    [0.037, 0.054, 0.152, steel],
  ]) {
    tube(g, col, 0, 0, z, r, length).rotation.x = Math.PI / 2
  }
  tube(g, rubber, 0, -0.151, 0.212, 0.065, 0.19).rotation.x = Math.PI / 2
  ball(g, rubber, 0, -0.151, 0.299, 0.065, 0.065, 0.061)
  line(g, steel, [0.014, 0.032, -0.055], [0.109, 0.116, -0.055], 0.019)
  const feed = group(g, 0.122, 0.143, -0.047)
  feed.rotation.x = -0.19
  ball(feed, rubber, 0, 0, 0, 0.086, 0.071, 0.132)
  ball(feed, c, 0, 0.002, 0, 0.088, 0.014, 0.133)
  tube(feed, steel, 0, 0.04, 0.049, 0.069, 0.028).rotation.x = 0.22
  tube(feed, ink, 0, 0.056, 0.052, 0.062, 0.01).rotation.x = 0.22
  if (detail) {
    for (let k = 0; k < 6; k++) {
      box(g, steel, 0, 0.048, -0.054 + k * 0.019, 0.062, 0.006, 0.008)
      tube(g, steel, 0, 0, -0.187 - k * 0.015, 0.027, 0.007).rotation.x = 1.571
    }
    ring(g, steel, 0, 0.087, 0.045, 0.038, 0.006)
    box(g, c, 0, 0.082, 0.045, 0.005, 0.013, 0.004)
    box(g, rubber, 0, 0.062, -0.19, 0.012, 0.04, 0.009)
    box(g, 0xff9051, 0, 0.082, -0.19, 0.009, 0.009, 0.009)
    box(g, 0x172941, 0, 0, 0.189, 0.046, 0.048, 0.01, 1)
    box(g, c, 0, 0, 0.195, 0.031, 0.008, 0.005)
    for (const k of [-1, 1]) {
      for (let j = 0; j < 6; j++)
        box(g, ink, k * 0.039, 0.025, 0.058 - j * 0.022, 0.003, 0.025, 0.009).rotation.x = 0.46
      tube(g, white, k * 0.035, -0.006, -0.069, 0.004, 0.008).rotation.z = 1.57
    }
  }
  return g
}

export class GunView {
  s = new T.Scene()
  cam = new T.PerspectiveCamera(61, 1, 0.014, 4)
  base = group(this.s)
  weapon = group(this.base)
  optic = group(this.base)
  ext = group(this.base)
  pod = group(this.s)
  lid = group(this.base, 0.122, 0.2, 0.055)
  handMaterial = new T.MeshStandardMaterial({ color: 0x42485a, roughness: 0.8, vertexColors: true })
  left = new Hand(this.s, this.handMaterial, -1)
  right = new Hand(this.s, this.handMaterial, 1)
  aim = 0
  phase = 0
  side = -1
  constructor() {
    const sun = new T.DirectionalLight(0xffce9e, 2.34)
    sun.position.set(-1, 3, -1)
    this.s.add(sun, new T.HemisphereLight(0xdfeaff, 0xc08098, 1.71))
    tube(this.pod, 0xbbc9cd, 0, 0, 0, 0.039, 0.224)
    tube(this.pod, rubber, 0, 0.108, 0, 0.044, 0.02)
    for (let i = -1; i <= 1; i++) tube(this.pod, 0x44b59c, 0, -0.078 + 0.014 * i, 0, 0.041, 0.007)
    tube(this.lid, steel, 0, 0.003, -0.048, 0.063, 0.011)
    tube(this.ext, 0x9fb3c7, 0, 0, -0.563, 0.028, 0.089).rotation.x = Math.PI / 2
    ring(this.optic, ink, 0, 0.09, -0.02, 0.055, 0.011)
    ring(this.optic, 0xffb843, 0, 0.09, -0.015, 0.051, 0.003)
  }
  draw(
    gl: T.WebGLRenderer,
    aspect: number,
    p: Runner,
    now: number,
    dt: number,
    aiming: boolean,
    reduced: boolean,
  ) {
    const c = this.cam
    if (p.team !== this.side) {
      this.weapon.clear()
      const gun = marker(this.weapon, teamTone[p.team], true)
      batch(gun)
      this.side = p.team
    }
    c.aspect = aspect
    c.fov = aspect < 0.8 ? 75 : 61
    c.updateProjectionMatrix()
    const r = cap(1 - (p.load - now) / 1470, 0, 1)
    const pouring = !!p.load
    const load = pouring ? Math.sin(r * Math.PI) : 0
    this.aim += ((aiming && !pouring && !p.move ? 1 : 0) - this.aim) * Math.min(1, dt * 17)
    const a = this.aim,
      b = 1 - a
    const recoil = p.fire ? Math.max(0, 1 - (now - p.fire) / 128) : 0
    this.phase += Math.min(6, p.speed) * dt * 2.71
    const gait = (reduced ? 0 : Math.min(1, p.speed / 4.8)) * (1 - a * 0.81)
    const vault = p.move ? Math.max(0, Math.sin((Math.PI * (now - p.move.at)) / (p.move.end - p.move.at))) : 0
    const x = (aspect < 0.78 ? 0.089 : 0.151) * b - 0.116 * load + Math.sin(this.phase) * gait * 0.012
    const y =
      -(aspect < 0.78 ? 0.222 : 0.201) * b -
      0.087 * a -
      0.02 * load +
      0.004 * recoil -
      0.013 * gait * Math.cos(this.phase * 2) -
      0.24 * vault
    const z = -0.515 + 0.035 * a - 0.173 * load + 0.024 * recoil
    this.base.position.set(x, y, z)
    this.base.rotation.set(
      0.127 * b + recoil * 0.061 - 0.18 * load - 0.6 * vault,
      0.129 * b - 0.18 * load,
      0.06 * b + 0.79 * load - 0.045 * p.lean,
      'YXZ',
    )
    this.lid.rotation.x = 0.18 + load * 2.5
    this.optic.visible = p.lens
    this.ext.visible = p.barrel
    this.base.updateMatrixWorld()
    const v = new T.Vector3(0.023, -0.092, 0.091).applyMatrix4(this.base.matrixWorld)
    this.right.show(v.x, v.y, v.z, -0.22, -0.11, 1.37, 0.88, true)
    const w = new T.Vector3(-0.02, -0.082, -0.118).applyMatrix4(this.base.matrixWorld)
    this.pod.visible = pouring
    if (pouring) {
      const t = cap((0.49 - Math.abs(0.51 - r)) * 3.12, 0, 1)
      this.pod.position.set(-0.22 + 0.146 * t, -0.5 + 0.631 * t, -0.42 - 0.244 * t)
      this.pod.rotation.z = 0.3 - 2.55 * t
      w.lerp(this.pod.position, cap(load * 1.65, 0, 1))
    }
    this.left.show(
      w.x - 0.016,
      w.y - 0.016,
      w.z + 0.009,
      -0.24 + load * 0.3,
      0.31,
      -1.45 + load * 0.6,
      0.87,
      true,
    )
    const auto = gl.autoClear
    gl.autoClear = false
    gl.clearDepth()
    gl.render(this.s, c)
    gl.autoClear = auto
  }
}
export function mask(o: T.Group, tone: number) {
  ball(o, rubber, 0, 0.012, 0, 0.168, 0.204, 0.182)
  tube(o, tone, 0, 0.077, 0, 0.179, 0.056)
  ball(o, steel, 0, -0.033, -0.117, 0.16, 0.16, 0.101)
  box(o, rubber, 0, 0.034, -0.164, 0.321, 0.168, 0.143, 1)
  box(o, 0x365477, 0, 0.034, -0.194, 0.292, 0.116, 0.109, 1)
  box(o, tone, 0, 0.047, -0.252, 0.258, 0.049, 0.009)
  box(o, 0xc6feff, -0.066, 0.062, -0.258, 0.093, 0.013, 0.004)
  box(o, rubber, 0, 0.122, -0.132, 0.349, 0.04, 0.232, 1)
  for (const k of [-1, 1])
    for (let i = 0; i < 3; i++)
      box(o, rubber, k * 0.059, -0.066 - 0.025 * i, -0.209, 0.061, 0.011, 0.028).rotation.z = 0.21 * k
}
export function suit(parent: T.Scene, team: number) {
  const c = teamTone[team],
    root = group(parent),
    torso = group(root, 0, 0.84, 0),
    head = group(torso, 0, 0.73, 0)
  mask(head, c)
  box(torso, ink, 0, 0.28, 0, 0.51, 0.617, 0.334, 1)
  box(torso, c, 0, 0.39, -0.007, 0.545, 0.253, 0.366, 1)
  box(torso, rubber, 0, 0.34, -0.112, 0.35, 0.39, 0.198, 1)
  box(torso, steel, 0, 0.018, 0, 0.462, 0.096, 0.355)
  box(torso, 0xe5dbc8, 0, 0.413, 0.184, 0.23, 0.045, 0.02)
  for (let i = 0; i < 3; i++) box(torso, rubber, -0.116 + i * 0.116, 0.095, 0.192, 0.083, 0.195, 0.085, 1)
  for (const k of [-1, 1]) {
    ball(torso, c, k * 0.286, 0.446, 0, 0.109, 0.121, 0.129)
    line(torso, ink, [k * 0.29, 0.43, 0], [k * 0.365, 0.24, -0.118], 0.093)
    line(torso, steel, [k * 0.37, 0.24, -0.12], [0.074, 0.416, -0.422 - k * 0.124], 0.076)
    ball(torso, rubber, 0.074, 0.416, -0.422 - k * 0.124, 0.073)
  }
  const hands = group(torso, 0.069, 0.49, -0.409)
  const grip = marker(hands, c)
  batch(grip)
  const tag = group(torso)
  for (const k of [-1, 1]) {
    box(tag, c, 0.214 * k, 0.38, -0.19, 0.049, 0.4, 0.053).rotation.z = -k * 0.175
    box(tag, steel, 0.214 * k, 0.368, -0.228, 0.064, 0.077, 0.067)
    box(tag, 0x354356, 0.14 * k, 0.173, -0.207, 0.102, 0.184, 0.077)
    box(tag, c, 0.14 * k, 0.216, -0.25, 0.104, 0.037, 0.019)
  }
  batch(tag)
  const legs = [-1, 1].map((k) => {
    const leg = group(root, k * 0.139, 0.87, 0)
    tube(leg, ink, 0, -0.22, 0, 0.122, 0.405, 1.1)
    box(leg, steel, 0, -0.342, -0.07, 0.209, 0.17, 0.144, 1)
    const shin = group(leg, 0, -0.414, 0)
    tube(shin, ink, 0, -0.177, 0, 0.087, 0.395, 1.14)
    box(shin, 0x171b25, 0, -0.376, -0.044, 0.202, 0.141, 0.332, 1)
    batch(shin)
    const upper = group(leg)
    upper.add(...leg.children.slice(0, 2))
    batch(upper)
    return { leg, shin, k }
  })
  const upper = group(torso)
  upper.add(...torso.children.filter((a) => a !== head && a !== hands && a !== tag && a !== upper))
  batch(upper)
  batch(head)
  const shadow = shade(parent, 0, 0, 0.51, 0.32)
  const plate = group(root, 0, 2.18, 0)
  const dot = box(plate, c, 0, 0, 0, 0.23, 0.23, 0.052)
  dot.rotation.z = Math.PI * 0.25
  return { root, shadow, plate, head, torso, legs, team, hands, tag, seat: -1 }
}

export function animateSuit(
  a: ReturnType<typeof suit>,
  p: Runner,
  now: number,
  t: number,
  yaw: number,
  friend: boolean,
  visible: boolean,
  dt: number,
) {
  const snap = !a.root.visible || a.seat !== p.seat
  a.root.visible = a.shadow.visible = visible
  if (!visible) return
  a.seat = p.seat
  const r = a.root.position
  const lag = snap || Math.hypot(r.x - p.x, r.y - p.y, r.z - p.z) > 0.63 ? 1 : 1 - Math.exp(-dt * 46)
  r.x += (p.x - r.x) * lag
  r.y += (p.y - r.y) * lag
  r.z += (p.z - r.z) * lag
  a.root.rotation.y += turn(-p.yaw - a.root.rotation.y) * lag
  a.shadow.position.set(r.x, deckAt(r.x, r.z, r.y + 0.05) + 0.03, r.z)
  a.plate.visible = friend && !!p.hp
  a.plate.rotation.y = p.yaw - yaw
  const duck = +p.crouch,
    step = t * 11 + p.seat,
    pace = cap(p.speed / 4, 0, 1),
    up = Math.abs(p.vy) > 1
  const e = eye(p),
    lean = p.lean ? ((e.x - p.x) * Math.cos(p.yaw) + (e.z - p.z) * Math.sin(p.yaw)) / 0.49 : 0
  const climb = p.move ? cap((now - p.move.at) / (p.move.end - p.move.at), 0, 1) : 0
  const tuck = Math.sin(climb * Math.PI)
  const reload = p.load ? Math.sin(cap(1 - (p.load - now) / 1470, 0, 1) * Math.PI) : 0
  const kick = p.fire ? cap(1 - (now - p.fire) / 137, 0, 1) : 0
  a.torso.position.set(
    0.257 * lean,
    0.84 - duck * 0.61 + Math.sin(step * 2) * 0.022 * pace - 0.042 * Math.abs(lean) - tuck * 0.07,
    0,
  )
  a.torso.rotation.set(p.pitch * 0.21 - tuck * 0.19, 0, -lean * 0.325)
  a.head.rotation.x = p.pitch * 0.79
  a.hands.rotation.set(
    p.pitch * 0.79 + kick * 0.059 - 0.35 * tuck + 0.29 * reload,
    0.33 * reload,
    0.61 * reload - lean * 0.07,
  )
  a.hands.position.z = -0.409 + 0.066 * reload + 0.04 * kick
  a.plate.position.set(0.45 * lean, 2.035 - 0.6 * duck, 0)
  if (!p.hp) {
    const z = cap(1 - (p.back - now) / 3050, 0, 1)
    a.torso.position.y -= 0.59 * Math.min(1, z * 3)
    a.torso.rotation.x = -0.45
  }
  for (const { leg, shin, k } of a.legs) {
    leg.position.y = 0.87 - 0.51 * duck - 0.035 * tuck
    leg.rotation.x =
      duck * 1.25 +
      k * 0.61 * pace * Math.cos(step) +
      (up && k > 0 ? 0.59 : 0) +
      tuck * (0.55 + k * 0.46 * Math.sin(climb * 18))
    shin.rotation.x =
      -1.64 * duck - 0.6 * pace * Math.max(0, k * Math.sin(step)) - (up ? 0.57 : 0) - 0.8 * tuck
  }
}
