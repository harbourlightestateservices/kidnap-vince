import { HomeScene } from './home-scene'
import { doorTask, standOffset } from '../shared/homes'
import { partnerLook } from '../shared/phone'
import * as T from 'three'
import { ball, box, group, batch, line, ring, tube, bedroom, shade } from './art'
import { bedroomTarget, homeAddress, type Hazard, type Chore } from '../shared/bedrooms'
import { angle, pi, stopX, type World } from '../shared/sim'

const linen = 0xfff1d5,
  brass = 0xffbf49,
  ink = 0x243349,
  cherry = 0xf05a52
const palette = [0x46778d, 0x855269, 0x2c716e, 0x665482, 0x406083, 0x995b44]
const light = new T.MeshBasicMaterial({ color: 0xffd64a })
const danger = new T.MeshBasicMaterial({ color: 0xff7959 })
const moon = new T.MeshBasicMaterial({ color: 0xbaeaff })

function hazard(parent: T.Group, kind: Hazard['kind']) {
  const root = group(parent),
    a = group(root)
  if (kind === 'board') {
    box(a, 0x693e2f, 0, 0.04, 0, 1.56, 0.08, 0.44, 1)
    for (let n = -3; n <= 3; n++) box(a, 0xe6aa65, n * 0.21, 0.084, 0, 0.11, 0.016, 0.31).rotation.y = 0.45
    for (const d of [-1, 1]) box(root, cherry, 0, 0.082, d * 0.21, 1.56, 0.012, 0.028).material = danger
  } else {
    const rim = ring(root, cherry, 0, 0.023, 0, 0.53, 0.026)
    rim.rotation.x = pi / 2
    rim.material = danger
    if (kind === 'duck') {
      ball(a, brass, 0, 0.16, 0, 0.24, 0.16, 0.18)
      ball(a, brass, 0.12, 0.34, 0, 0.157)
      ball(a, 0xff672d, 0.263, 0.317, 0, 0.12, 0.045, 0.107)
      for (const d of [-1, 1]) {
        ball(a, ink, 0.198, 0.385, d * 0.117, 0.024)
        ball(a, 0xffdc58, -0.08, 0.19, d * 0.15, 0.12, 0.086, 0.052)
      }
    } else {
      box(a, 0x4d9ac8, 0, 0.17, 0, 0.55, 0.16, 0.28, 1)
      box(a, cherry, -0.15, 0.32, 0, 0.22, 0.24, 0.28)
      box(a, brass, -0.15, 0.44, 0, 0.29, 0.06, 0.34)
      tube(a, ink, 0.14, 0.31, 0, 0.056, 0.18, 1.45)
      for (const x of [-0.16, 0.16]) tube(a, brass, x, 0.098, 0, 0.093, 0.36).rotation.x = pi / 2
    }
    shade(root, 0, 0, 0.49, 0.34, 0.009)
  }
  batch(a)
  return root
}

function prop(parent: T.Group, kind: Chore) {
  const a = group(parent)
  if (kind === 'shoes') {
    for (const d of [-1, 1]) {
      const shoe = group(a, d * 0.149, 0.016, 0)
      shoe.rotation.y = d * 0.161
      box(shoe, linen, 0, 0.053, 0, 0.233, 0.082, 0.447, 1)
      box(shoe, d < 0 ? 0x365c82 : 0x396891, 0, 0.136, 0.014, 0.228, 0.142, 0.401, 1)
      ball(shoe, ink, 0, 0.213, 0.09, 0.073, 0.021, 0.09)
      for (const z of [-0.109, -0.059, -0.009]) box(shoe, linen, 0, 0.211, z, 0.146, 0.019, 0.018)
      batch(shoe)
    }
    return a
  } else if (kind === 'keys') {
    tube(a, 0x487577, 0, 0.086, 0, 0.271, 0.151, 1.27)
    tube(a, 0xf7c975, 0, 0.157, 0, 0.309, 0.028)
    ring(a, ink, 0, 0.202, 0, 0.089, 0.017).rotation.x = pi / 2
    for (const d of [-1, 1]) {
      box(a, brass, 0.164 * d, 0.212, 0, 0.169, 0.031, 0.057)
      box(a, brass, 0.223 * d, 0.211, -0.039, 0.037, 0.033, 0.061)
    }
  } else if (kind === 'bear') {
    for (const d of [-1, 1]) {
      ball(a, 0x9a5e38, d * 0.19, 0.52, 0, 0.102)
      ball(a, 0x9a5e38, d * 0.19, 0.19, 0, 0.1, 0.16, 0.1)
      ball(a, ink, d * 0.085, 0.413, -0.17, 0.024)
    }
    ball(a, 0xbf8553, 0, 0.195, 0, 0.208)
    ball(a, 0xbf8553, 0, 0.4, 0, 0.21, 0.197, 0.18)
    ball(a, linen, 0, 0.34, -0.147, 0.11, 0.083, 0.05)
    ball(a, ink, 0, 0.382, -0.198, 0.026)
  } else if (kind === 'lamp') {
    tube(a, brass, 0, 0.168, 0, 0.042, 0.34)
    tube(a, 0xffbd64, 0, 0.4, 0, 0.23, 0.26, 0.6)
    tube(a, linen, 0, 0.28, 0, 0.234, 0.034)
  } else if (kind === 'alarm') {
    tube(a, cherry, 0, 0.24, 0, 0.217, 0.15).rotation.x = pi / 2
    tube(a, linen, 0, 0.24, -0.08, 0.18, 0.015).rotation.x = pi / 2
    line(a, ink, [0, 0.38, -0.099], [0, 0.23, -0.099], 0.013)
    line(a, ink, [0, 0.23, -0.099], [0.09, 0.18, -0.099], 0.013)
    for (const d of [-1, 1]) ball(a, brass, d * 0.169, 0.42, 0, 0.107, 0.068, 0.09)
  } else if (kind === 'mobile') {
    tube(a, linen, 0, 0.32, 0, 0.026, 0.65)
    box(a, linen, 0, 0.64, 0, 0.62, 0.035, 0.048)
    for (const d of [-1, 1]) {
      tube(a, linen, d * 0.26, 0.51, 0, 0.009, 0.25)
      ball(a, d === -1 ? brass : cherry, d * 0.26, 0.37, 0, 0.091)
    }
  } else if (kind === 'radio') {
    box(a, 0x446483, 0, 0.182, 0, 0.48, 0.357, 0.235, 1)
    tube(a, ink, 0.17, 0.42, 0, 0.021, 0.38)
    box(a, 0xa7ffe5, 0, 0.26, -0.12, 0.33, 0.07, 0.027)
    for (let j = -2; j < 3; j++) box(a, linen, j * 0.055, 0.121, -0.12, 0.024, 0.085, 0.022)
  } else {
    box(a, 0xa25570, 0, 0.126, 0, 0.45, 0.25, 0.33, 1)
    box(a, brass, 0, 0.23, 0, 0.46, 0.05, 0.34)
    ball(a, linen, 0, 0.354, 0, 0.088)
    ring(a, brass, 0.283, 0.159, 0, 0.071, 0.016)
  }
  batch(a)
  return a
}

function sleeper(root: T.Group, baby: boolean, owner = -1) {
  const { skin, hair, glasses, wavy } = partnerLook(owner)
  const a = group(root, baby ? -2.6 : 0.836, baby ? 1.15 : 1.35, baby ? -14.46 : -8.87)
  a.name = baby ? 'baby' : 'wife'
  const face = group(a, 0, baby ? 0.17 : 0.23, -0.065)
  ball(face, baby ? 0xe7af89 : skin, 0, 0, 0, 0.245, 0.24, 0.24)
  ball(a, linen, 0, 0.026, 0, baby ? 0.31 : 0.56, 0.2, baby ? 0.27 : 0.4)
  if (baby) face.scale.setScalar(0.75)
  else {
    ball(face, hair, 0, 0.14, 0.056, 0.27, 0.15, 0.221)
    for (const d of [-1, 1]) ball(face, hair, 0.206 * d, 0.046, 0.044, 0.117, 0.21, 0.203)
    ball(face, hair, 0.16, 0.21, 0.108, 0.14)
    if (glasses) {
      for (const d of [-1, 1]) ring(face, ink, 0.093 * d, 0.04, -0.235, 0.079, 0.009)
      box(face, ink, 0, 0.04, -0.24, 0.034, 0.014, 0.014)
    }
    if (wavy)
      for (const d of [-1, 1])
        for (let n = 0; n < 4; n++)
          ball(face, hair, d * (0.244 + 0.028 * (n % 2)), 0.188 - n * 0.096, -0.047, 0.093)
  }
  for (const d of [-1, 1]) {
    ball(face, 0xed997b, d * 0.134, -0.019, -0.202, 0.044, 0.018, 0.014)
    line(face, 0x32232d, [0.048 * d, 0.03, -0.236], [0.126 * d, 0.047, -0.213], 0.012)
  }
  if (baby) {
    ball(face, 0x69d8ca, 0, -0.07, -0.229, 0.084, 0.05, 0.032)
    ring(face, linen, 0, -0.083, -0.259, 0.044, 0.011)
  } else ball(face, 0xaf665f, 0, -0.087, -0.224, 0.043, 0.012, 0.016)
  batch(face)
  const eyes = group(a, 0, baby ? 0.17 : 0.23, -0.065)
  if (baby) eyes.scale.setScalar(0.75)
  for (const d of [-1, 1]) {
    ball(eyes, linen, 0.091 * d, 0.041, -0.225, 0.051, 0.061, 0.018)
    ball(eyes, ink, 0.091 * d, 0.039, -0.243, 0.023, 0.031, 0.012)
  }
  batch(eyes)
  const zzz = group(a, 0, 0.45, 0)
  for (let j = 0; j < 3; j++) {
    const z = group(zzz, 0.132 * j, 0.164 * j)
    z.scale.setScalar(1 + j * 0.18)
    for (const y of [-0.052, 0.052]) box(z, linen, 0, y, 0, 0.112, 0.018, 0.013).material = moon
    line(z, linen, [-0.048, 0.052, 0], [0.048, -0.052, 0], 0.01).material = moon
  }
  return (level: number, t: number, visible = true, tuck = 0) => {
    a.visible = visible
    if (!visible) return
    const stirring = level > 70
    eyes.visible = level >= 100 || (stirring && Math.sin(t * 0.006) > 0.56)
    face.rotation.y = T.MathUtils.smoothstep(tuck, 0.18, 0.95) * 1.06
    eyes.rotation.y = face.rotation.y
    eyes.rotation.z = face.rotation.z
    zzz.visible = level < 100 && !eyes.visible
    zzz.children.forEach((letter, j) => {
      const breath = t * 0.0023 - j * 0.91
      letter.position.x = 0.132 * j + 0.036 * Math.sin(breath)
      letter.position.y = 0.164 * j + 0.021 * Math.cos(breath)
    })
    zzz.position.y = 0.64 + 0.047 * Math.sin(t * 0.0021)
    face.position.y = (baby ? 0.17 : 0.23) + 0.008 * Math.sin(t * 0.0028)
    face.rotation.z = stirring ? 0.075 * Math.sin(t * 0.013) : 0
    zzz.scale.setScalar(stirring ? 0.64 : 1)
  }
}

// One room at a time. Reuse its meshes across spectating, reconnects and raid resumes.
export class BedroomScene {
  root = new T.Group()
  private houses = new Map<number, HomeScene>()
  private tables = group(this.root)
  private furniture = group(this.root)
  private marker = group(this.root)
  private quilt: T.Object3D
  private wife = Array.from({ length: 6 }, (_, i) => sleeper(this.furniture, false, i))
  private baby = sleeper(this.furniture, true)
  private accents: T.Mesh[] = []
  private hazards = new Map<string, T.Group>()
  private items = new Map<Chore, T.Group>()
  constructor() {
    bedroom(this.furniture)
    for (const j of [1, 2, 4]) {
      const stand = group(this.tables)
      if (j === 4) {
        box(stand, 0x6c9088, 0, 0.248, 0, 0.904, 0.466, 0.577, 1)
        box(stand, linen, 0, 0.503, 0, 0.962, 0.068, 0.613, 1)
        box(stand, brass, 0, 0.31, -0.304, 0.164, 0.072, 0.027)
      } else {
        box(stand, 0x885139, 0, 0.509, 0, 0.858, 0.097, 0.58, 1)
        for (const d of [-1, 1])
          for (const n of [-1, 1]) box(stand, 0x613f32, d * 0.341, 0.26, n * 0.209, 0.083, 0.528, 0.083)
        box(stand, 0xbd8867, 0, 0.182, 0, 0.795, 0.057, 0.505)
      }
      batch(stand)
      shade(stand, 0, 0, 0.695, 0.47, 0.007)
    }
    this.quilt = this.furniture.getObjectByName('nursery-quilt')!
    this.quilt.name = 'private-quilt'
    const trim = group(this.furniture)
    for (const d of [-1, 1]) {
      const x = d * 5.68
      this.accents.push(box(this.furniture, palette[0], x, 2.59, -15.44, 0.16, 5.28, 18.52))
      for (const y of [0.38, 1.28, 3.98]) box(trim, linen, x - d * 0.103, y, -15.44, 0.091, 0.087, 18.52)
      for (let j = 0; j < 23; j++)
        box(trim, 0xb1a095, x - d * 0.105, 0.84, -6.61 - j * 0.78, 0.074, 0.84, 0.049)
      for (let j = 0; j < 3; j++) {
        const z = -10.8 - j * 4.6
        box(trim, 0x6c463a, x - d * 0.148, 2.56, z, 0.084, 1.33, 1.96)
        box(trim, linen, x - d * 0.197, 2.56, z, 0.032, 1.21, 1.85)
        box(trim, 0x316179, x - d * 0.226, 2.56, z, 0.049, 1.05, 1.66)
        ball(trim, brass, x - d * 0.256, 2.74, z + 0.37, 0.022, 0.179, 0.179)
        box(trim, 0x548e92, x - d * 0.259, 2.254, z, 0.037, 0.465, 1.66)
      }
    }
    this.accents.push(box(this.furniture, palette[0], 0, 1.216, -10.98, 3.78, 0.055, 0.42, 1))
    batch(trim)
    this.marker.name = 'task'
    const rim = ring(this.marker, brass, 0, 0, 0, 0.56, 0.03)
    rim.rotation.x = pi / 2
    rim.material = light
    for (const d of [-1, 1])
      line(this.marker, brass, [0, 0.95, 0], [0.14 * d, 1.08, 0], 0.023).material = light
    for (const m of this.accents) m.material = new T.MeshStandardMaterial({ roughness: 0.9 })
  }
  update(w: World, i: number, t: number) {
    const r = w.bedrooms?.[i]
    this.root.visible = !!r && w.step === 'house'
    if (!r || !this.root.visible) return
    const h = homeAddress(w, i)
    const x = h?.x ?? stopX(w.trip)
    this.furniture.position.set(x, 0, h?.z ?? 0)
    for (const house of this.houses.values()) house.root.visible = false
    this.tables.visible = !!h
    if (h && r.home) {
      if (!this.houses.has(i)) this.houses.set(i, new HomeScene(this.root, h, i))
      const house = this.houses.get(i)!
      house.root.visible = true
      house.update(r, t)
      this.tables.children.forEach((a, n) => {
        const task = r.tasks[[1, 2, 4][n]]
        a.visible = task.kind !== 'shoes'
        a.position.set(task.x + standOffset(h, [1, 2, 4][n]), 0.247, task.z + 0.16)
      })
    }
    this.furniture.scale.x = r.side
    for (const m of this.accents) (m.material as T.MeshStandardMaterial).color.setHex(palette[r.theme])
    const stirred = r.home && r.home.hush > 0 ? r.home.listenAt : 0
    this.wife.forEach((show, j) => show(stirred === 2 ? 78 : r.wife, t, i === j, r.home?.tuck))
    this.baby(stirred === 4 ? 78 : r.baby, t)
    this.quilt.scale.y = 1 + (r.baby > 70 ? 0.15 : 0.04) * Math.sin(t * (r.baby > 70 ? 0.017 : 0.0032))
    for (const a of this.hazards.values()) a.visible = false
    r.hazards.forEach((h, j) => {
      const key = h.kind + j
      if (!this.hazards.has(key)) this.hazards.set(key, hazard(this.root, h.kind))
      const a = this.hazards.get(key)!
      a.visible = true
      a.position.set(h.x, r.home ? 0.274 : 0.245, h.z)
      a.rotation.y = h.kind === 'train' && r.home && Math.cos(r.home.train) < 0 ? Math.PI : 0
      a.rotation.z = j === r.contact && t ? Math.sin(t * 0.027) * 0.145 : 0
    })
    for (const a of this.items.values()) a.visible = false
    r.tasks.forEach((task, j) => {
      if (r.home ? doorTask(j) : j < r.done) return
      if (!this.items.has(task.kind)) this.items.set(task.kind, prop(this.root, task.kind))
      const a = this.items.get(task.kind)!
      a.visible = true
      const raised = r.home && task.kind !== 'shoes'
      a.position.set(
        task.x + (raised && h ? standOffset(h, j) : 0),
        raised ? 0.796 : 0.27,
        task.z + (raised ? 0.16 : 0),
      )
      const live = j === r.done
      if (task.kind === 'shoes') {
        a.children[0].visible = !r.home?.steps || j < r.done
        if (j < r.done && h) a.position.set(x + r.side * 4.71, 0.26, h.z - 24.24)
      }
      if (task.kind === 'mobile') a.rotation.y = j >= r.done ? t * 0.0017 : 0
      if (task.kind === 'alarm') a.rotation.z = live ? Math.sin(t * 0.049) * 0.09 : 0
      if (task.kind === 'lamp') a.scale.y = j < r.done ? 0.81 : 1
      if (task.kind === 'bear') a.rotation.z = 0
      if (task.kind === 'bear' && r.home && j < r.done) {
        a.position.set(x - r.side * 3.55, 1.005, (h?.z ?? 0) - 14.43)
        a.rotation.z = r.side * 0.428
      }
      if (task.kind === 'keys') a.rotation.y = live ? r.charge * 0.453 : 0
    })
    const target = bedroomTarget(w, i)
    this.marker.visible = !r.home?.tuck
    const door = r.home && doorTask(r.done)
    this.marker.position.set(target.x, r.tasks[r.done] ? (door ? 0.36 : 0.29) : 1.32, target.z)
    this.marker.rotation.y = -w.people[i].yaw
    this.marker.scale.setScalar(1 + 0.045 * Math.sin(t * 0.004))
  }
}

// Keep the transition local to the successful player. Camera motion is based
// on server progress, so a paused search or a rejoin cannot skip the finish.
export function homeCamera(cam: T.PerspectiveCamera, w: World, i: number, reduced: boolean) {
  const h = homeAddress(w, i),
    state = w.bedrooms?.[i]?.home
  if (!h || !state?.tuck) return
  const u = reduced ? 1 : T.MathUtils.smoothstep(state.tuck, 0, 0.86)
  const turn = reduced ? 1 : T.MathUtils.smoothstep(state.tuck, 0.19, 0.92)
  cam.position.x += (h.x - h.side * 0.81 - cam.position.x) * u
  cam.position.z += (h.z - 9.37 - cam.position.z) * u
  cam.position.y += (1.59 - cam.position.y) * u + Math.sin(u * pi) * 0.227
  cam.rotation.x += (-0.108 - cam.rotation.x) * u
  const yaw = -h.side * 1.839
  cam.rotation.y += angle(yaw - cam.rotation.y) * turn
  if (!reduced) cam.rotation.z += h.side * 0.156 * turn
}
