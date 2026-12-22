import * as T from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { ball, box, group, line, shade, tube } from '../art'
import { CrewMotion } from '../stylist-motion'
import {
  airport,
  approach,
  beamDepth,
  beamSpread,
  blocked,
  carts,
  clamp,
  distance,
  gates,
  guards,
  takeoff,
  type Guard,
} from '../../shared/festival/flight-map'
import type { Pilot } from '../../shared/festival/flight'
import {
  amber,
  Batch,
  black,
  charcoal,
  Chopper,
  cos,
  cyan,
  Kit,
  light,
  navy,
  orange,
  paint,
  PI,
  red,
  sin,
  steel,
  tau,
  type Frame,
} from './flight-rig'

const mint = 0x18ad96
function hangars(kit: Kit, root: T.Group, gate: number) {
  const b = new Batch(kit, root)
  const near = approach - 6.38
  const beacons: T.Sprite[] = []
  for (const [i, x] of gates.entries()) {
    const open = i === gate,
      col = open ? mint : 0x47515c
    b.box(0x183047, x, 3.6, near - 14.66, 12.25, 7.21, 0.29)
    for (const s of [-1, 1]) {
      b.box(navy, x + s * 5.984, 3.611, near - 7.388, 0.37, 7.22, 14.81)
      b.box(steel, x + s * 3.183, 7.642, near - 7.293, 6.713, 0.254, 15.636, 0, 0, -s * 0.174)
      b.box(0x788e9e, x + s * 5.577, 3.35, near, 1.101, 6.671, 0.922)
      b.box(col, x + s * 5.563, 3.75, near + 0.59, 0.829, 5.714, 0.374)
      for (let j = 0; j < 7; j++)
        b.box(j % 2 ? black : amber, x + s * 5.575, 0.222 + j * 0.241, near + 0.821, 0.803, 0.24, 0.111)
      b.box(steel, x + s * 2.586, 7.966, near + 0.061, 6.677, 0.289, 0.551, 0, 0, -s * 0.193)
      b.shape(1, col, x + s * 4.768, 8.077, near + 0.228, 0.119, 0.371, 0.119)
      beacons.push(kit.beacon(root, open ? cyan : red, x + s * 4.768, 8.169, near + 0.383, 1.34))
    }
    for (let j = 0; j < 13; j++) {
      const w = 0.807
      b.box(j % 2 ? 0x345370 : 0x29445a, x + (j - 6) * w, 6.663, near + 0.268, w, 1.73, 0.63)
      if (!open) b.box(j % 2 ? 0x667789 : 0x8597a3, x + (j - 6) * w, 2.968, near + 0.246, w, 5.943, 0.195)
    }
    b.box(col, x, 6.3, near + 0.546, 11.638, 0.615, 0.326)
    for (let j = -2; j <= 2; j++)
      b.box(open ? 0xffefa9 : 0xaddae2, x + j * 1.911, 6.979, near + 0.659, 1.434, 0.468, 0.134)
    if (!open) {
      b.box(0x4c5969, x, 1.43, near + 0.38, 10.33, 0.761, 0.19)
      kit.sign(root, 'CLOSED', '#732d33', '#ffddbe', x, 3.53, near + 0.56, 4.91, 1.23)
    }
    kit.sign(
      root,
      'H' + (i + 1),
      open ? '#006555' : '#2f3f54',
      open ? '#b7ffdf' : '#f6dfb6',
      x,
      7.016,
      near + 0.924,
      3.28,
      2.54,
    )
    const lane = open ? 0xffd56a : 0xd7cdc3
    for (let j = 0; j < 15; j++) b.box(lane, x, 0.091, near + 2.1 + j * 2.49, 0.092, 0.017, 1.37)
    for (const s of [-1, 1]) {
      b.box(light, x + s * 5.166, 0.09, near + 21.63, 0.121, 0.012, 41.51)
      for (let j = 0; j < 24; j++) {
        b.box(j % 2 ? 0x9e4d36 : 0xffebb9, x + s * 5.166, 0.09, near + 1.967 + j * 1.705, 0.361, 0.039, 0.815)
      }
      for (let j = 0; j < 5; j++) {
        const z = near + 15.124 + 6.4 * j
        b.box(lane, x + s * 0.413, 0.103, z, 0.969, 0.025, 0.104, -0.63 * s)
      }
    }
    for (let n = 0; n < 40; n++) {
      const angle = (tau * n) / 40
      b.box(
        open ? 0x96fbd1 : light,
        x + 4.787 * sin(angle),
        0.101,
        approach - 0.793 + 4.787 * cos(angle),
        0.684,
        0.018,
        0.167,
        angle,
      )
    }
  }
  // The apron and runway are continuous with the north side of Terminal Way.
  b.box(0x555e66, airport.x, 0.016, airport.z - 36.5, 149, 0.112, 86.5)
  b.box(0x69707b, airport.x, 0.051, airport.z - 21.61, 42, 0.063, 42.88)
  // Expansion seams and twin tyre marks follow the baggage tugs.
  for (let k = 0; k < 12; k++) {
    b.box(0x545763, airport.x, 0.084, airport.z - k * 3.87, 42, 0.002, 0.031)
    b.box(0x54616b, airport.x - 20.8 + k * 3.78, 0.084, airport.z - 21.61, 0.033, 0.003, 42.6)
  }
  for (const x of gates) {
    for (const s of [-1, 1]) {
      for (let k = 0; k < 5; k++) {
        b.box(
          0x606570,
          x + 1.469 * s,
          0.086,
          airport.z - 9.4 - k * 6.501,
          0.169,
          0.002,
          4.743,
          0.014 * cos(k),
        )
      }
    }
  }
  b.box(0x343f50, 1641, 0.152, -595, 395, 0.151, 24)
  for (let j = 0; j < 22; j++) b.box(0xe9ddbc, 1454 + j * 18, 0.242, -595, 9.7, 0.022, 0.442)
  for (const s of [-1, 1]) {
    for (let k = 0; k < 42; k++) b.box(0xffdd87, 1459 + k * 9.16, 0.251, -595 + s * 11.3, 0.351, 0.161, 0.339)
    const fence = airport.x + 20.3 * s
    for (let j = 0; j < 18; j++) b.box(steel, fence, 1.6, airport.z - j * 2.35, 0.123, 3.2, 0.123)
    for (let j = 0; j < 4; j++)
      b.box(0x8ba4ac, fence, 0.63 + j * 0.776, airport.z - 19.91, 0.074, 0.098, 40.31)
    for (let j = 0; j < 3; j++) {
      const x = fence + 2.657 * s,
        z = airport.z - 6.23 - j * 15.5
      b.shape(1, steel, x, 6.3, z, 0.18, 12.6, 0.18)
      b.box(black, x, 12.56, z, 4.602, 1.201, 0.374)
      for (let k = -2; k <= 2; k++) b.box(0xffedb7, x + k * 0.862, 12.55, z + 0.236, 0.641, 0.832, 0.178)
      kit.beacon(root, 0xffdd8e, x, 12.546, z + 0.388, 7.629)
    }
  }
  for (const c of carts) {
    b.box(0x414450, c.x + 0.191, 0.087, c.z - 0.129, c.w * 2.21, 0.004, c.d * 2.245)
    b.box(0x313743, c.x, 0.089, c.z, c.w * 1.98, 0.005, c.d * 1.963)
    b.box(0x233345, c.x, 0.45, c.z, c.w * 2, 0.186, c.d * 2)
    b.box(0xffb542, c.x, 0.64, c.z, c.w * 2 - 0.08, 0.297, c.d * 2 - 0.057)
    for (const s of [-1, 1])
      for (const dir of [-1, 1]) {
        const x = c.x + s * (c.w - 0.329),
          z = c.z + dir * 0.911
        b.shape(1, 0x131d29, x, 0.313, z, 0.252, 0.138, 0.252, 0, PI / 2)
        b.shape(1, steel, x, 0.312, z + dir * 0.066, 0.129, 0.141, 0.129, 0, PI / 2)
      }
    for (let i = -2; i <= 2; i++) {
      const hue = [0x456a82, 0xc55e40, 0x259488, 0xe3a348, 0xb24540][i + 2]
      const x = c.x + i * c.w * 0.376,
        h = 1.026 + 0.26 * sin(i + c.x)
      b.box(hue, x, 0.72 + h / 2, c.z, c.w * 0.346, h, 1.33)
      const handle = 0.142
      b.box(black, x, 0.808 + h, c.z, 0.248, 0.044, 0.086)
      for (const s of [-1, 1]) b.box(black, x + s * 0.103, 0.758 + h, c.z, 0.042, handle, 0.074)
      b.box(0xf5d682, x + 0.07, 0.95, c.z + 0.687, 0.127, 0.183, 0.031, 0, 0, i * 0.137)
      b.box(0x33465b, x + 0.07, 1.014, c.z + 0.708, 0.089, 0.024, 0.019, 0, 0, i * 0.137)
      b.box(0xfff0ca, x, 0.73 + h * 0.674, c.z + 0.682, c.w * 0.34, 0.073, 0.023)
    }
  }
  // Glazed tower, a little passenger jet and the illuminated windsock.
  const x = airport.x - 28.4,
    z = approach - 17
  b.shape(1, 0xb2c0c3, x, 8.68, z, 2.292, 17.36, 2.292)
  b.shape(1, red, x, 13, z, 2.361, 0.832, 2.361)
  b.shape(1, black, x, 16.9, z, 5.18, 0.712, 5.18)
  b.shape(1, 0x27576d, x, 18.501, z, 4.446, 2.777, 4.446)
  b.shape(1, 0x395a68, x, 19.948, z, 5.213, 0.386, 5.213)
  b.shape(1, light, x, 21.79, z, 0.16, 4.36, 0.16)
  b.shape(2, red, x, 24, z, 0.29, 0.29, 0.29)
  for (let k = 0; k < 10; k++)
    b.box(light, x + 4.376 * sin((tau * k) / 10), 18.592, z + 4.376 * cos((tau * k) / 10), 0.12, 3, 0.156)
  kit.beacon(root, red, x, 24, z, 1.91)
  const jet = airport.x + 41
  b.shape(1, 0xf6e6c7, jet, 3.229, z, 1.626, 17.534, 1.626, 0, 0, PI / 2)
  b.shape(2, light, jet - 8.67, 3.179, z, 2.771, 1.583, 1.599)
  b.box(0xc44139, jet + 8.276, 5.073, z, 2.653, 5.581, 0.37, 0, 0, -0.359)
  b.box(0x9cbbcb, jet + 1.612, 2.665, z, 3.655, 0.345, 21.953, 0.266)
  for (let j = 0; j < 15; j++) b.box(navy, jet - 7 + j, 3.616, z + 1.578, 0.485, 0.566, 0.167)
  for (const s of [-1, 1]) {
    b.shape(1, 0xf5b045, jet - 0.179, 1.819, z + s * 6.43, 0.872, 3.918, 0.872, 0, 0, PI / 2)
    b.shape(1, black, jet - 2.13, 1.819, z + s * 6.43, 0.68, 0.2, 0.68, 0, 0, PI / 2)
    b.box(0xaac1c3, jet + 7.78, 4.67, z + s * 2.236, 2.181, 0.17, 4.79, -s * 0.313)
    for (let j = -1; j <= 1; j++)
      b.shape(1, black, jet + 3.259 * j, 0.584, z + s * 1.13, 0.602, 0.304, 0.602, 0, PI / 2)
  }
  // A windsock at the head of the runway gives the gates a background landmark.
  const pole = airport.x + 15.79
  b.shape(1, steel, pole, 7, z, 0.11, 14, 0.11)
  b.shape(1, red, pole, 8.28, z, 0.139, 1.717, 0.139)
  for (let i = 0; i < 7; i++) {
    const r = 0.74 - 0.063 * i
    b.shape(1, i % 2 ? light : red, pole - 0.608 * i, 13.89 - 0.146 * i, z, r, 0.698, r, 0, 0, PI * 0.57)
  }
  b.finish()
  return beacons
}

function marshal(root: T.Object3D, kit: Kit, index: number) {
  const g = group(root),
    shirt = group(g),
    hat = index ? light : amber,
    skin = index ? 0xbf7548 : 0xdf9766
  box(shirt, navy, 0, 1.122, 0, 0.532, 0.754, 0.311, 1)
  box(shirt, orange, 0, 1.178, 0.022, 0.566, 0.635, 0.326, 1)
  for (const s of [-1, 1]) box(shirt, 0xffef93, s * 0.157, 1.21, 0.022, 0.082, 0.548, 0.339)
  box(shirt, 0xfff8a2, 0, 1.064, 0.022, 0.575, 0.072, 0.363)
  box(shirt, black, 0, 0.892, 0.026, 0.586, 0.104, 0.371)
  ball(shirt, skin, 0, 1.663, 0, 0.202, 0.235, 0.185)
  ball(shirt, hat, 0, 1.834, 0, 0.219, 0.152, 0.202)
  box(shirt, hat, 0, 1.818, 0.141, 0.453, 0.055, 0.256, 1)
  for (const s of [-1, 1]) {
    box(shirt, black, s * 0.089, 1.708, 0.174, 0.159, 0.082, 0.042, 1)
    ball(shirt, navy, s * 0.193, 1.714, 0, 0.067, 0.117, 0.097)
    line(shirt, navy, [s * 0.249, 1.426, 0], [s * 0.43, 1.156, 0.11], 0.089)
    line(shirt, skin, [s * 0.43, 1.156, 0.11], [s * 0.356, 1.329, 0.363], 0.067)
    line(shirt, black, [s * 0.356, 1.272, 0.361], [s * 0.406, 1.52, 0.41], 0.049)
    line(shirt, 0xff6045, [s * 0.406, 1.52, 0.41], [s * 0.482, 1.891, 0.484], 0.041)
  }
  ball(shirt, 0x673628, 0, 1.59, 0.168, 0.092, 0.027, 0.029)
  kit.pack(shirt)
  const legs = [-1, 1].map((s) => {
    const leg = group(g, s * 0.13, 0.881, 0)
    box(leg, navy, 0, -0.346, 0, 0.199, 0.782, 0.254, 1)
    box(leg, black, 0, -0.729, 0.041, 0.226, 0.149, 0.322, 1)
    return kit.pack(leg)
  })
  shade(g, 0, 0, 0.56, 0.343, 0.111)
  const beam = kit.keep(new T.BufferGeometry())
  const n = 28,
    position = new T.BufferAttribute(new Float32Array((n + 2) * 3), 3)
  beam.setAttribute('position', position)
  beam.setIndex(Array.from({ length: n }, (_, i) => [0, i + 1, i + 2]).flat())
  const uv = new T.BufferAttribute(new Float32Array((n + 2) * 2), 2)
  uv.setXY(0, 0.5, 1)
  beam.setAttribute('uv', uv)
  const map = kit.surface(256, 256, (c) => {
    c.fillStyle = '#ff7a2b99'
    c.fillRect(0, 0, 256, 256)
    c.fillStyle = '#ff6323'
    c.beginPath()
    c.moveTo(0, 256)
    c.lineTo(128, 0)
    c.lineTo(256, 256)
    c.lineWidth = 12
    c.strokeStyle = '#ffa849'
    c.stroke()
    c.fillRect(0, 241, 256, 15)
    for (let i = -2; i < 10; i++) {
      c.beginPath()
      c.moveTo(i * 29, 259)
      c.lineTo(i * 29 + 18, 241)
      c.strokeStyle = '#ffdc7c'
      c.lineWidth = 8
      c.stroke()
    }
  })
  const material = kit.keep(
    new T.MeshBasicMaterial({ map, opacity: 0.84, transparent: true, side: T.DoubleSide, depthWrite: false }),
  )
  const lit = new T.Mesh(beam, material)
  lit.frustumCulled = false
  root.add(lit)
  const lamps = [-1, 1].map((s) => kit.beacon(g, 0xff7035, s * 0.465, 1.79, 0.569, 0.79))
  return (guard: Guard, t: number) => {
    const { x, z, yaw } = guard
    g.position.set(x, 0.043, z)
    g.rotation.y = yaw
    for (let k = 0; k < 2; k++) legs[k].rotation.x = 0.359 * sin(t * 0.0084 + PI * k + index)
    shirt.rotation.x = 0.055 + 0.018 * sin(t * 0.012)
    shirt.position.y = 0.026 * Math.abs(sin(t * 0.0084 + index))
    lit.visible = !guard.distracted
    for (const lamp of lamps) lamp.visible = lit.visible
    if (guard.distracted) return
    material.opacity = 0.84 + 0.047 * sin(t * 0.004)
    position.setXYZ(0, x, 0.136, z)
    for (let k = 0; k <= n; k++) {
      const offset = ((k / n) * 2 - 1) * (beamSpread + 0.35 / beamDepth)
      const dx = sin(yaw) + offset * cos(yaw),
        dz = cos(yaw) - offset * sin(yaw)
      let len = beamDepth
      for (let j = 0.32; j < beamDepth; j += 0.327) {
        if (blocked(x + j * dx, z + j * dz, 0)) {
          len = j
          break
        }
      }
      position.setXYZ(k + 1, x + len * dx, 0.136, z + len * dz)
      uv.setXY(k + 1, 0.5 + ((k / n - 0.5) * len) / beamDepth, 1 - len / beamDepth)
    }
    position.needsUpdate = uv.needsUpdate = true
  }
}

// The pastry delivery is shared. Anyone still on the apron can see it
// cross behind the marshals. It stays above the walking lanes.
function cakeDelivery(parent: T.Group, kit: Kit, gate: number) {
  const root = group(parent),
    craft = group(root)
  box(craft, amber, 0, 1.336, 0, 1.32, 0.437, 0.909, 1)
  box(craft, navy, 0, 1.396, 0.421, 0.87, 0.214, 0.163, 1)
  const rotors: T.Group[] = []
  for (const s of [-1, 1]) {
    line(craft, black, [0, 1.23, 0], [s * 1.616, 1.507, 0], 0.079)
    tube(craft, red, s * 1.616, 1.599, 0, 0.154, 0.382)
    const rotor = group(root, s * 1.616, 1.812, 0)
    box(rotor, black, 0, 0, 0, 1.966, 0.041, 0.117)
    rotors.push(kit.pack(rotor))
    line(craft, navy, [s * 0.442, 1.2, 0], [s * 0.891, -0.83, 0], 0.028)
  }
  tube(craft, amber, 0, -0.79, 0, 1.008, 0.141)
  for (let i = 0; i < 3; i++) {
    const y = -0.555 + i * 0.365,
      r = 0.81 - 0.185 * i
    tube(craft, i === 1 ? 0xe78292 : 0xffdec8, 0, y, 0, r, 0.402)
    tube(craft, light, 0, y + 0.139, 0, r + 0.034, 0.117)
    for (let j = 0; j < 8; j++) {
      const a = j * PI * 0.25
      ball(craft, 0xe04c60, r * sin(a), y + 0.023, r * cos(a), 0.064)
    }
  }
  for (const s of [-1, 1]) ball(craft, 0xfe5c62, s * 0.119, 0.486, 0, 0.166, 0.171, 0.162)
  box(craft, 0xfe5c62, 0, 0.392, 0, 0.313, 0.317, 0.22).rotation.z = PI * 0.25
  kit.pack(craft)
  kit.sign(root, 'FREE CAKE', '#8a2034', '#fff0d6', 0, -1.287, 0.483, 2.583, 0.731)
  root.visible = false
  return (end: number, t: number, reduced: boolean) => {
    root.visible = end > 0 && t < end
    if (!root.visible) return
    const u = clamp(1 - (end - t) / 5090)
    const path = clamp(u * 1.621, 0, 0.162) + 0.689 * u + clamp((u - 0.868) * 1.129, 0, 0.149)
    root.position.set(
      airport.x + 63 * (path - 0.5) + (gates[gate] - airport.x) * 0.874 * sin(PI * u),
      3.938 + (reduced ? 0 : 0.362 * sin(t * 0.0069)),
      approach + 3.142,
    )
    root.rotation.z = reduced ? 0 : -0.087 + 0.021 * sin(t * 0.00644)
    root.rotation.y = -0.492 * (path - 0.5)
    for (const [i, rotor] of rotors.entries()) rotor.rotation.y = reduced ? 0 : (i ? 1 : -1) * t * 0.057
  }
}

class Runner {
  root: T.Group
  private model: T.Object3D
  private bones: Record<string, T.Object3D> = {}
  private skeletons = new Set<T.Skeleton>()
  private motion = new CrewMotion()
  constructor(
    parent: T.Object3D,
    f: Frame,
    private i: number,
  ) {
    const source = f.actors?.[i]
    this.root = group(parent)
    if (source?.j.head) {
      this.model = clone(source.model)
      this.model.rotation.set(0, 0, 0)
      this.model.position.set(0, 0, 0)
      this.model.visible = true
      this.model.traverse((o) => {
        if (o instanceof T.Bone) this.bones[o.name.replaceAll('.', '')] = o
        if (o instanceof T.SkinnedMesh) this.skeletons.add(o.skeleton)
      })
      this.root.add(this.model)
    } else {
      this.model = group(this.root)
      ball(this.model, 0xc7835b, 0, 1.6, 0, 0.166, 0.214, 0.175)
      box(this.model, paint(i), 0, 1.138, 0, 0.512, 0.702, 0.33, 1)
      for (const s of [-1, 1]) tube(this.model, navy, 0.112 * s, 0.412, 0, 0.099, 0.851)
    }
    shade(this.root, 0, 0, 0.48, 0.311, 0.045)
  }
  draw(p: Pilot, t: number) {
    this.root.position.set(p.x, 0.087, p.z)
    this.root.rotation.y = PI - 0.759 * p.turn
    if (this.bones.head)
      this.motion.pose(this.bones, this.model, this.i, t, p.speed > 0.22 ? 'jog' : 'idle', 0, p.speed, 0)
  }
  dispose() {
    for (const s of this.skeletons) s.dispose()
  }
}

export class Apron {
  private beacons: T.Sprite[]
  private ground: ReturnType<typeof marshal>[]
  private nearby: T.Group
  private cake: ReturnType<typeof cakeDelivery>
  private parked: Chopper[]
  private crew = new Map<number, Runner>()
  private traffic = new Map<number, Chopper>()
  constructor(
    private scene: T.Scene,
    private kit: Kit,
    gate: number,
  ) {
    this.nearby = group(scene)
    this.beacons = hangars(kit, this.nearby, gate)
    this.cake = cakeDelivery(this.nearby, kit, gate)
    this.ground = [marshal(this.nearby, kit, 0), marshal(this.nearby, kit, 1)]
    this.parked = gates.map((x, k) => {
      const a = new Chopper(this.nearby, kit, k === gate ? orange : 0x6a8594)
      a.root.position.set(x, 0.125, approach - 0.674)
      a.root.rotation.y = 2.91
      shade(this.nearby, x, approach - 0.674, 2.843, 2.476, 0.128)
      return a
    })
  }
  draw(f: Frame, me: number) {
    const t = f.time,
      d = f.event.data,
      p = d.crew[me]
    this.nearby.visible = distance(p, airport) < 920
    if (this.nearby.visible) {
      this.beacons.forEach((a, j) => {
        a.visible = !f.reduced ? sin(t * 0.004 + j * 0.21) > -0.7 : true
      })
      this.parked[d.gate].root.visible = p.mode === 'yard'
      this.cake(d.decoy, t, f.reduced)
      if (p.mode === 'yard' || distance(p, airport) < 178) {
        const patrol = guards(d, t)
        this.ground.forEach((fn, i) => fn(patrol[i], t))
      }
    }
    for (const a of this.crew.values()) a.root.visible = false
    for (const a of this.traffic.values()) a.root.visible = false
    for (let i = 0; i < d.crew.length; i++) {
      const q = d.crew[i]
      if (i === me || !q.active || q.mode === 'caught') continue
      const gap = distance(p, q)
      if (q.mode === 'yard') {
        if (gap > 62 || gap < 0.95) continue
        let runner = this.crew.get(i)
        if (!runner) {
          runner = new Runner(this.nearby, f, i)
          this.crew.set(i, runner)
        }
        runner.root.visible = true
        runner.draw(q, t * 0.001)
      } else if (q.mode !== 'check' && gap < 770 && Math.hypot(q.y - p.y, gap) > 7.1) {
        let other = this.traffic.get(i)
        if (!other) {
          other = new Chopper(this.scene, this.kit, paint(i))
          this.traffic.set(i, other)
        }
        other.root.visible = true
        other.root.position.set(q.x, q.y + 0.138, q.z)
        other.root.rotation.set(-q.speed * 0.003, -q.yaw, -q.turn * 0.22, 'YXZ')
        other.spin(
          t,
          f.reduced ? 0.03 : q.mode === 'landed' ? 0 : q.mode === 'lift' ? clamp((t - q.at) / takeoff) : 1,
        )
      }
    }
  }
  dispose() {
    for (const a of this.crew.values()) a.dispose()
  }
}
