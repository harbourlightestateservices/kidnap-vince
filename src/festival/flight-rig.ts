import { effectsOutput } from '../audio'
import { effectsContext, prefs } from '../audio'
import * as T from 'three'
import { ball, batch, box, group, line, ring, softMask, tube } from '../art'
import { colors } from '../../shared/data'
import { clamp, cruise } from '../../shared/festival/flight-map'
import type { FlightState, Pilot } from '../../shared/festival/flight'
import type { ViewFrame } from './view'

export type Frame = ViewFrame<FlightState>
export type Brush = CanvasRenderingContext2D
export const { sin, cos, PI } = Math,
  tau = PI * 2
export const charcoal = 0x172338,
  steel = 0x5c7181,
  light = 0xe4efe8,
  red = 0xe84e39,
  orange = 0xff8c31,
  amber = 0xffcc4d,
  navy = 0x184356,
  black = 0x0c1623,
  cyan = 0x68f2db
export const paint = (i: number) => parseInt(colors[i].slice(1), 16)
export const type = ' "Barlow Condensed",sans-serif'
export function print(
  c: Brush,
  label: string,
  x: number,
  y: number,
  size: number,
  color: string,
  max = 2048,
) {
  c.font = '900 ' + size + 'px' + type
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.fillText(label, x, y, max)
}

export class Kit {
  private owned = new Set<{ dispose: () => void }>()
  readonly stamp = this.keep(new T.PlaneGeometry(1, 1))
  readonly tint = this.keep(new T.MeshStandardMaterial({ roughness: 0.8 }))
  private shapes: T.BufferGeometry[] = []
  private signs = new Map<string, T.MeshBasicMaterial>()
  keep<A extends { dispose: () => void }>(item: A) {
    this.owned.add(item)
    return item
  }
  shape(id: number) {
    return (this.shapes[id] ??= this.keep(
      id === 0
        ? new T.BoxGeometry()
        : id === 1
          ? new T.CylinderGeometry(1, 1, 1, 10)
          : id === 2
            ? new T.IcosahedronGeometry(1, 0)
            : new T.CylinderGeometry(0.025, 1, 1, 7),
    ))
  }
  pack(g: T.Group) {
    batch(g)
    const m = g.children[0] as T.Mesh<T.BufferGeometry, T.Material>
    if (m) {
      this.keep(m.geometry)
      this.keep(m.material)
    }
    return g
  }
  surface(w: number, h: number, draw: (c: Brush) => void) {
    const cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    draw(cv.getContext('2d')!)
    const map = this.keep(new T.CanvasTexture(cv))
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    return map
  }
  plane(
    parent: T.Object3D,
    material: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    yaw = 0,
  ) {
    const m = new T.Mesh(this.stamp, material)
    m.position.set(x, y, z)
    m.scale.set(w, h, 1)
    m.rotation.y = yaw
    parent.add(m)
    return m
  }
  sign(
    parent: T.Object3D,
    label: string,
    bg: string,
    fg: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    yaw = 0,
  ) {
    const key = label + bg + fg
    let mat = this.signs.get(key)
    if (!mat) {
      const map = this.surface(label.length <= 4 ? 160 : 480, 128, (c) => {
        const width = c.canvas.width
        c.fillStyle = bg
        c.fillRect(0, 0, width, 128)
        c.strokeStyle = fg
        c.lineWidth = 3
        c.strokeRect(5, 5, width - 10, 118)
        print(c, label, width * 0.5, 62, 93, fg, width - 24)
      })
      mat = this.keep(new T.MeshBasicMaterial({ map }))
      this.signs.set(key, mat)
    }
    return this.plane(parent, mat, x, y, z, w, h, yaw)
  }
  beacon(parent: T.Object3D, color: number, x: number, y: number, z: number, w: number) {
    const m = new T.Sprite(
      this.keep(
        new T.SpriteMaterial({
          color,
          map: softMask(),
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      ),
    )
    m.position.set(x, y, z)
    m.scale.setScalar(w)
    parent.add(m)
    return m
  }
  dispose() {
    for (const item of this.owned) item.dispose()
    this.owned.clear()
    this.signs.clear()
  }
}

// Every static district shares unit geometry. The tiled batches let the
// camera cull whole blocks behind the cabin or beyond the fog.
export class Batch {
  private items: { color: number; matrix: T.Matrix4 }[][] = [[], [], [], []]
  private frame = new T.Object3D()
  constructor(
    private kit: Kit,
    private root: T.Object3D,
  ) {}
  shape(
    id: number,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    yaw = 0,
    pitch = 0,
    roll = 0,
  ) {
    const p = this.frame
    p.position.set(x, y, z)
    p.scale.set(w, h, d)
    p.rotation.set(pitch, yaw, roll, 'YXZ')
    p.updateMatrix()
    this.items[id].push({ color: c, matrix: p.matrix.clone() })
  }
  box(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    yaw = 0,
    pitch = 0,
    roll = 0,
  ) {
    this.shape(0, c, x, y, z, w, h, d, yaw, pitch, roll)
  }
  finish() {
    const col = new T.Color()
    this.items.forEach((arr, id) => {
      if (!arr.length) return
      const m = this.kit.keep(new T.InstancedMesh(this.kit.shape(id), this.kit.tint, arr.length))
      arr.forEach(({ color, matrix }, i) => {
        m.setMatrixAt(i, matrix)
        m.setColorAt(i, col.setHex(color))
      })
      m.computeBoundingSphere()
      this.root.add(m)
      arr.length = 0
    })
  }
}

export class Chopper {
  root: T.Group
  private main: T.Group
  private tail: T.Group
  private light: T.Sprite
  constructor(scene: T.Object3D, kit: Kit, color: number) {
    const g = (this.root = group(scene)),
      body = group(g)
    ball(body, color, 0, 1.48, 0.32, 1.108, 0.91, 2.197)
    ball(body, black, 0, 1.238, -0.554, 1.021, 0.804, 1.631)
    ball(body, 0x205166, 0, 1.59, -0.652, 1.021, 0.8, 1.574)
    line(body, color, [0, 2.54, -0.011], [0, 1.318, -2.237], 0.071)
    ball(body, color, 0, 0.991, -1.489, 0.765, 0.303, 0.868)
    ball(body, light, 0, 0.945, -2.011, 0.26, 0.187, 0.243)
    box(body, charcoal, 0, 2.254, 0.195, 1.213, 0.545, 2.071, 1)
    tube(body, black, 0, 2.607, 0.028, 0.117, 0.692)
    tube(body, steel, 0, 2.89, 0.028, 0.258, 0.119)
    for (const s of [-1, 1]) {
      line(body, color, [s * 0.98, 1.119, 0.084], [s * 0.932, 2.285, -0.179], 0.079)
      line(body, light, [s * 0.99, 1.186, 0.84], [s * 0.757, 1.169, -1.575], 0.059)
      line(body, black, [s * 0.975, 0.13, 1.605], [s * 0.975, 0.13, -1.554], 0.076)
      line(body, black, [s * 0.975, 0.13, -1.554], [s * 0.975, 0.35, -1.919], 0.075)
      for (const z of [-0.851, 0.802]) line(body, steel, [0.62 * s, 0.795, z], [0.968 * s, 0.137, z], 0.062)
      ball(body, black, 0.55 * s, 2.268, 1.133, 0.235, 0.234, 0.394)
      box(body, light, s * 0.986, 1.405, 0.088, 0.066, 0.056, 0.295, 1)
      box(body, black, s * 0.94, 1.781, 0.627, 0.15, 0.574, 0.728, 1)
    }
    line(body, color, [0, 1.523, 1.46], [0, 2.13, 5.667], 0.211)
    box(body, color, 0, 2.515, 5.479, 0.151, 1.617, 0.691).rotation.x = 0.397
    box(body, black, 0, 2.018, 4.951, 2.13, 0.097, 0.493)
    for (let j = 0; j < 3; j++)
      box(body, light, 0, 1.881 + 0.044 * j, 3.855 + j * 0.262, 0.452, 0.434, 0.125).rotation.x = -0.17
    kit.pack(body)
    this.main = group(g, 0, 2.933, 0.024)
    this.tail = group(g, 0.171, 2.716, 5.681)
    for (let k = 0; k < 2; k++) {
      const rotor = group(this.main)
      rotor.rotation.y = (k * PI) / 2
      box(rotor, black, 0, 0, 0, 9.89, 0.043, 0.201)
      for (const s of [-1, 1]) {
        box(rotor, amber, s * 4.805, 0.005, 0, 0.308, 0.047, 0.204)
        box(rotor, light, s * 4.537, 0.005, 0, 0.098, 0.047, 0.204)
      }
      box(this.tail, charcoal, 0, 0, 0, 0.053, 0.115, 1.518).rotation.x = (k * PI) / 2
    }
    kit.pack(this.main)
    kit.pack(this.tail)
    this.light = kit.beacon(g, red, 0, 3.348, 5.769, 1.113)
  }
  spin(t: number, speed: number) {
    this.main.rotation.y = t * speed * 0.019
    this.tail.rotation.x = t * speed * 0.028
    this.light.visible = t % 1110 < 245
  }
}

const dial = (c: Brush, name: string, max: number, step: number) => {
  c.translate(128, 128)
  c.fillStyle = '#0b1726'
  c.fillRect(-128, -128, 256, 256)
  const ticks = max / step
  for (let i = 0; i <= ticks * 2; i++) {
    const a = (-0.754 + (i / ticks) * 0.754) * PI
    const x = sin(a),
      y = -cos(a)
    c.beginPath()
    c.moveTo(x * 115, y * 115)
    c.lineTo(x * (i % 2 ? 108 : 97), y * (i % 2 ? 108 : 97))
    c.lineWidth = i % 2 ? 3 : 5
    c.strokeStyle = i > ticks * 1.6 ? '#ff9270' : '#f3edda'
    c.stroke()
    if (!(i % 2)) print(c, String((i * step) / 2), x * 78, y * 78, 27, '#f4f9ec', 45)
  }
  print(c, name, 0, 79, 22, '#73ddde')
}
function hand(g: T.Group, s: number, shade: number, shirt: number) {
  const wrist = group(g)
  wrist.scale.x = s
  line(wrist, shirt, [0.17, -0.461, 0.126], [0.061, -0.203, 0.066], 0.139)
  line(wrist, light, [0.069, -0.232, 0.077], [0.039, -0.173, 0.043], 0.128)
  line(wrist, shade, [0.044, -0.206, 0.04], [0.01, 0.075, 0.009], 0.106)
  ball(wrist, shade, 0.029, 0.031, 0.013, 0.143, 0.167, 0.114)
  for (let k = 0; k < 4; k++) {
    const x = -0.107 + 0.052 * k
    line(wrist, shade, [x, 0.071, 0.042], [x, 0.169, 0.003], 0.043)
    ball(wrist, shade, x, 0.166, 0.003, 0.044, 0.051, 0.049)
    line(wrist, shade, [x, 0.166, 0.003], [x, 0.154, -0.051], 0.044)
  }
  ball(wrist, shade, -0.088, 0.042, 0.036, 0.069, 0.118, 0.064).rotation.z = 0.58
  ball(wrist, 0xe4ac85, -0.145, 0.103, 0.075, 0.032, 0.039, 0.023)
  line(wrist, black, [0, -0.426, -0.068], [0, 0.24, -0.067], 0.055)
  box(wrist, charcoal, 0, 0.226, -0.065, 0.143, 0.096, 0.136, 1)
  box(wrist, s < 0 ? cyan : red, 0, 0.242, 0.01, 0.075, 0.051, 0.031, 1)
  return wrist
}

export function cockpitLayout(w: number, h: number, touch: boolean) {
  const short = h < 455,
    narrow = w < 620 && !short
  const unit = Math.min(h * 0.084, w * (touch ? 0.082 : 0.099), 67)
  const y = h - unit * 1.363
  return { w, h, short, narrow, unit, y }
}

export class Cockpit {
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(60, 1, 0.1, 8200)
  private pod = group(this.scene)
  private panel = group(this.scene)
  private brow = group(this.scene)
  private sides: T.Group[] = []
  private controls: T.Group[] = []
  private needles: T.Group[] = []
  private warning: T.Mesh
  private ticket = group(this.scene)
  private skin: number
  private shirt: number
  constructor(kit: Kit, gate: number, me: number) {
    this.skin = [0xd38a5d, 0xbc714a, 0xd68154, 0xd18a65, 0xd68963, 0xd08353][me] || 0xc97953
    this.shirt = paint(me)
    const key = new T.DirectionalLight(0xffdfaa, 2.04)
    key.position.set(-2, 2, 1.54)
    const back = new T.DirectionalLight(0xffd39d, 2.18)
    back.position.set(0, 1, -1.49)
    this.scene.add(key, back, new T.HemisphereLight(0xe8f8ff, 0x7e8bbe, 1.89))
    const arch = group(this.brow)
    box(arch, black, 0, 0, 0, 1.1, 0.067, 0.055)
    box(arch, steel, 0, -0.034, 0, 1.09, 0.009, 0.05)
    for (const s of [-1, 1]) {
      box(arch, charcoal, s * 0.33, -0.04, 0.013, 0.218, 0.049, 0.049, 1)
      box(arch, amber, s * 0.33, -0.059, 0.042, 0.147, 0.004, 0.009)
      const frame = group(this.scene)
      const bar = group(frame)
      line(bar, black, [s * 0.341, 0.544, -0.003], [s * 0.535, -0.395, 0.006], 0.026)
      line(bar, steel, [s * 0.362, 0.544, 0.015], [s * 0.56, -0.395, 0.026], 0.01)
      line(bar, charcoal, [s * 0.384, 0.53, -0.009], [s * 0.57, -0.38, -0.01], 0.016)
      for (let k = 0; k < 6; k++) ball(bar, steel, s * (0.365 + k * 0.0251), 0.425 - k * 0.122, 0.023, 0.007)
      kit.pack(bar)
      this.sides.push(frame)
    }
    kit.pack(arch)
    const tray = group(this.panel)
    box(tray, black, 0, 0, -0.015, 1.4, 0.225, 0.078)
    box(tray, charcoal, 0, 0.046, 0, 1.29, 0.132, 0.024)
    box(tray, steel, 0, 0.107, 0.002, 1.21, 0.008, 0.021)
    for (const s of [-1, 1]) {
      box(tray, charcoal, s * 0.384, 0.065, 0, 0.47, 0.183, 0.062, 1).rotation.z = s * 0.107
      box(tray, steel, s * 0.39, 0.142, -0.01, 0.459, 0.024, 0.025).rotation.z = s * 0.107
      box(tray, black, s * 0.391, 0.104, 0.041, 0.135, 0.044, 0.023)
      for (let k = 0; k < 8; k++) box(tray, navy, s * (0.332 + 0.017 * k), 0.104, 0.056, 0.009, 0.035, 0.009)
    }
    kit.pack(tray)
    const base = group(this.pod)
    box(base, charcoal, 0, -0.453, -0.59, 5.592, 3.398, 0.756, 1)
    box(base, steel, 0, -0.43, -0.499, 5.447, 3.239, 0.73, 1)
    box(base, black, 0, -0.414, -0.411, 5.316, 3.126, 0.694, 1)
    box(base, 0x183342, 0, -0.057, 0.027, 0.897, 1.366, 0.112, 1)
    const circle = kit.keep(new T.CircleGeometry(0.911, 48))
    for (const s of [-1, 1]) {
      const x = s * 1.554
      ring(base, steel, x, 0, 0.038, 0.993, 0.078)
      ring(base, charcoal, x, 0, 0.058, 0.936, 0.063)
      const face = kit.surface(256, 256, (c) =>
        dial(c, s < 0 ? 'm/s' : 'ALT', s < 0 ? 60 : 150, s < 0 ? 10 : 30),
      )
      const meter = new T.Mesh(circle, kit.keep(new T.MeshBasicMaterial({ map: face })))
      meter.position.set(x, 0, 0.083)
      this.pod.add(meter)
      const needle = group(this.pod, x, 0, 0.121)
      box(needle, s < 0 ? amber : cyan, 0, 0.315, 0, 0.041, 1.028, 0.032)
      ball(needle, red, 0, 0, 0.031, 0.12, 0.12, 0.061)
      kit.pack(needle)
      this.needles.push(needle)
      for (let k = 0; k < 3; k++) {
        box(base, k === 2 ? red : steel, s * (1.32 + 0.23 * k), -1.161, 0.006, 0.155, 0.124, 0.115, 1)
      }
      const control = group(this.scene)
      kit.pack(hand(control, s, this.skin, this.shirt))
      this.controls.push(control)
    }
    kit.pack(base)
    this.warning = new T.Mesh(kit.shape(0), kit.keep(new T.MeshBasicMaterial({ color: 0xff674f })))
    this.warning.position.set(0, 0.85, 0.016)
    this.warning.scale.set(0.61, 0.142, 0.125)
    this.pod.add(this.warning)
    const wrist = group(this.ticket)
    line(wrist, this.shirt, [-0.99, -1.234, -0.28], [-0.403, -0.459, -0.255], 0.265)
    ball(wrist, this.skin, -0.408, -0.386, -0.159, 0.357, 0.406, 0.198)
    ball(wrist, this.skin, -0.577, -0.136, 0.018, 0.125, 0.276, 0.119).rotation.z = -0.52
    ball(wrist, 0xe7aa82, -0.507, -0.007, 0.115, 0.062, 0.09, 0.037).rotation.z = -0.49
    kit.pack(wrist)
    const map = kit.surface(384, 256, (c) => {
      c.fillStyle = '#fff0c4'
      c.fillRect(0, 0, 384, 256)
      c.fillStyle = '#e55237'
      c.fillRect(0, 0, 384, 62)
      print(c, 'GULL HARBOUR   ✈', 194, 31, 46, '#fff5db', 360)
      print(c, 'H' + (gate + 1), 171, 143, 153, '#13293a')
      print(c, 'CREW PASS', 165, 228, 32, '#005353')
      for (let k = 0; k < 23; k++) {
        c.fillStyle = '#10192d'
        c.fillRect(289, 71 + k * 7.55, 78, (k % 4) + 1)
      }
    })
    kit.plane(this.ticket, kit.keep(new T.MeshBasicMaterial({ map })), 0, 0, 0, 1.2, 0.8)
  }
  draw(f: Frame, p: Pilot, i: number) {
    const { w, h, unit: r, y, short, narrow } = cockpitLayout(f.w, f.h, f.touch)
    const { camera, pod, panel, brow, ticket } = this
    const t = f.time * 0.001,
      fly = p.mode !== 'yard'
    const focal = Math.max(h, w * 0.73)
    camera.position.z = focal
    camera.aspect = w / h
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan((0.5 * h) / focal))
    camera.updateProjectionMatrix()
    const noise = f.reduced ? 0 : sin(t * 39.6) * Math.min(1, Math.abs(p.speed) / cruise + 0.32)
    pod.visible = panel.visible = brow.visible = fly
    ticket.visible = !fly
    brow.scale.set(w, h, h)
    brow.position.y = 0.526 * h
    panel.scale.set(w, h, h)
    panel.position.y = -0.478 * h
    // Offset the gauges and controls toward the pilot, compensating their
    // projection so the scale and HUD readout remain aligned at any aspect.
    const depth = h * 0.18,
      face = 1 - depth / focal
    pod.scale.setScalar(r * face)
    pod.position.set(0, (h * 0.5 - y + 0.47 * noise) * face, depth)
    this.warning.visible = p.stun > f.time || (p.alarms > 1 && sin(t * 10) > 0)
    this.sides.forEach((g) => {
      g.visible = fly
      g.scale.set(w, h, Math.min(h, w))
    })
    this.controls.forEach((g, k) => {
      g.visible = fly
      const s = 2 * k - 1
      const x = Math.min(w * 0.386, Math.max(r * 3.77, w * (f.touch ? 0.266 : 0.231)))
      const scale = Math.min(h * (short ? 0.541 : 0.421), w * 0.321)
      const inset = h * 0.226,
        grip = 1 - inset / focal
      g.scale.setScalar(scale * grip)
      g.position.set(
        (s * x + 0.034 * scale * p.turn) * grip,
        (-h * 0.5 + scale * (0.335 + 0.009 * noise)) * grip,
        inset,
      )
      g.rotation.set(-0.137 + (k ? -0.0045 * p.speed : -0.012 * p.vy), 0.108 * s, -0.035 * s - 0.202 * p.turn)
      this.needles[k].rotation.z = PI * (0.754 - 1.508 * clamp(k ? p.y / 150 : Math.abs(p.speed) / 60))
    })
    const using = f.event.data.caller === i
    const lift = using ? sin(PI * clamp((f.time - f.event.data.decoy + 5090) / 610)) : 0
    const bob = f.reduced ? 0 : sin(t * 9.62) * clamp(p.speed * 0.184)
    const size = Math.min(w * 0.214, h * 0.256, 164)
    ticket.scale.setScalar(size)
    ticket.rotation.set(-0.21 + 0.138 * lift, -0.197, -0.097 + 0.038 * bob)
    ticket.position.set(
      w * (narrow && f.touch ? -0.103 : -0.178),
      -0.423 * h + size * (0.052 * bob + 0.157 + 0.426 * lift),
      0,
    )
    const clear = f.gl.autoClear
    f.gl.autoClear = false
    f.gl.clearDepth()
    f.gl.render(this.scene, camera)
    f.gl.autoClear = clear
  }
}

// Rotor downwash, a turbine harmonic and the slower blade beat share the
// existing effects bus. An interruption always releases these nodes.
function engine(ctx: AudioContext) {
  const master = ctx.createGain(),
    thump = ctx.createGain(),
    whine = ctx.createGain(),
    wind = ctx.createGain()
  const rotor = ctx.createOscillator(),
    motor = ctx.createOscillator(),
    pulse = ctx.createOscillator()
  const filter = ctx.createBiquadFilter(),
    source = ctx.createBufferSource(),
    mod = ctx.createGain()
  master.gain.value = thump.gain.value = whine.gain.value = wind.gain.value = 0
  rotor.type = 'triangle'
  pulse.type = 'sine'
  motor.type = 'sine'
  source.buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const samples = source.buffer.getChannelData(0)
  for (let k = 0; k < samples.length; k++) samples[k] = Math.random() * 2 - 1
  source.loop = true
  filter.type = 'lowpass'
  filter.Q.value = -3
  pulse.connect(mod).connect(thump.gain)
  rotor.connect(thump).connect(master)
  motor.connect(whine).connect(master)
  source.connect(filter).connect(wind).connect(master)
  master.connect(effectsOutput(ctx))
  for (const a of [source, rotor, motor, pulse]) a.start()
  source.onended = () => {
    for (const a of [source, rotor, motor, pulse, mod, thump, whine, wind, master, filter]) a.disconnect()
  }
  return {
    ctx,
    mix(level: number, power: number, speed: number) {
      const t = ctx.currentTime
      master.gain.setTargetAtTime(level * 0.01, t, 0.03)
      thump.gain.setTargetAtTime(0.07 * power, t, 0.054)
      mod.gain.setTargetAtTime(0.059 * power, t, 0.059)
      whine.gain.setTargetAtTime(0.011 * power, t, 0.061)
      wind.gain.setTargetAtTime(0.041 * power + 0.131 * speed, t, 0.083)
      filter.frequency.setTargetAtTime(288 + speed * 1400, t, 0.086)
      rotor.frequency.setTargetAtTime(39 + 44 * power, t, 0.062)
      pulse.frequency.setTargetAtTime(3 + 10.3 * power, t, 0.052)
      motor.frequency.setTargetAtTime(66 + 234 * power + 26 * speed, t, 0.068)
    },
    close() {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.014)
      for (const a of [source, rotor, motor, pulse]) a.stop(ctx.currentTime + 0.105)
    },
  }
}
export class RotorAudio {
  private active?: ReturnType<typeof engine>
  private last = -1000
  private hide = () => {
    if (document.hidden) this.dispose()
  }
  draw(p: Pilot, t: number) {
    const ctx = effectsContext()
    if (
      !ctx ||
      ctx.state !== 'running' ||
      !prefs.effects ||
      document.hidden ||
      p.mode === 'yard' ||
      p.mode === 'caught'
    ) {
      if (this.active) this.dispose()
      return
    }
    if (this.active?.ctx !== ctx) {
      this.dispose()
      this.active = engine(ctx)
      document.addEventListener('visibilitychange', this.hide)
    }
    if (t - this.last < 49 && t >= this.last) return
    this.last = t
    const power =
      p.mode === 'check'
        ? 0.08 + 0.089 * p.stamps
        : p.mode === 'lift'
          ? 0.348 + 0.652 * clamp((t - p.at) / 1960)
          : p.mode === 'landed'
            ? clamp(1 - (t - p.at) / 1610)
            : 1
    this.active.mix(prefs.effects, power, clamp(Math.abs(p.speed) / cruise))
  }
  dispose() {
    this.active?.close()
    this.active = undefined
    document.removeEventListener('visibilitychange', this.hide)
  }
}
