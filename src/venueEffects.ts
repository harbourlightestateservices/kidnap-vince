import { clearCast } from '../shared/boat'
import * as T from 'three'
import { castDistance, laserSolo, tagDrone } from '../shared/activities'
import { school } from '../shared/charter'
import { active, type RoomState } from '../shared/data'
import { clamp, eye, pi, stopX, visible, type Driver, type World } from '../shared/sim'
import { castFrame, castPoint, splashMs } from './activityMotion'
import { ball, box, group, line, ring, tube } from './art'

const ice = 0x72fff8,
  pink = 0xff4c92
const shell = 0x172d53
const white = 0xfffde9
const beamLife = 190

// Tag beams end at the server trace, even if the player pivots after firing.
// All the beam geometry is reusable. Only the unlit materials are owned here.
export class TagShow {
  readonly root: T.Group
  private points = new T.Vector3()
  private from = new T.Vector3()
  private to = new T.Vector3()
  private up = new T.Vector3(0, 1, 0)
  private lights = new Map<string, T.MeshBasicMaterial>()
  private shots: ReturnType<TagShow['createShot']>[] = []
  private drone?: T.Group
  constructor(scene: T.Scene) {
    this.root = group(scene)
  }

  private light(mesh: T.Mesh, color: number, opacity = 1) {
    const key = color + ':' + opacity
    let mat = this.lights.get(key)
    if (!mat) {
      mat = new T.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1 })
      this.lights.set(key, mat)
    }
    mesh.material = mat
    return mesh
  }
  private createShot() {
    const beam = group(this.root)
    const core = this.light(tube(beam, white, 0, 0, 0, 1, 1), white)
    const glow = this.light(tube(beam, pink, 0, 0, 0, 1, 1), pink, 0.55)
    const splash = group(this.root)
    this.light(ball(splash, white, 0, 0, 0, 0.077), white)
    const flash = this.light(ring(splash, pink, 0, 0, 0, 0.192, 0.029), pink)
    for (let j = 0; j < 6; j++) {
      const a = (pi * j) / 3
      this.light(
        box(splash, white, 0.296 * Math.cos(a), 0.296 * Math.sin(a), 0, 0.136, 0.039, 0.037),
        white,
      ).rotation.z = a
    }
    const arrow = group(this.root)
    for (const d of [-1, 1])
      this.light(box(arrow, white, d * 0.142, 0, 0, 0.399, 0.116, 0.041), 0xffc859).rotation.z = d * 0.643
    const bubble = group(this.root)
    this.light(ball(bubble, ice, 0, 0, 0, 0.67, 1.19, 0.67), ice, 0.24)
    for (const d of [-1, 1]) {
      const stripe = this.light(ring(bubble, ice, 0, d * 0.51, 0, 0.602, 0.022), ice, 0.88)
      stripe.rotation.x = pi * 0.5
      stripe.rotation.y = 0.12
    }
    return { beam, core, glow, splash, flash, bubble, arrow }
  }

  private createDrone() {
    const d = group(this.root)
    ball(d, shell, 0, 0, 0, 0.55, 0.49, 0.42)
    this.light(ring(d, pink, 0, 0, 0.2, 0.47, 0.047), pink)
    this.light(ring(d, pink, 0, 0, 0.404, 0.221, 0.039), pink)
    this.light(ball(d, white, 0, 0, 0.434, 0.107), white)
    for (const side of [-1, 1]) {
      box(d, shell, side * 0.58, -0.048, 0, 0.224, 0.362, 0.33, 1)
      for (const h of [-0.098, 0.008, 0.113]) {
        this.light(box(d, ice, side * 0.612, h, 0.161, 0.139, 0.051, 0.029), ice)
      }
    }
    return d
  }

  update(
    w: World,
    s: RoomState,
    i: number,
    now: number,
    camera: T.Camera,
    hand: T.Group,
    others: T.Group[],
    enabled: boolean,
  ) {
    this.root.visible = enabled
    if (!enabled) return
    if (laserSolo(w, s)) {
      const d = (this.drone ??= this.createDrone())
      const q = tagDrone(w, i, now)
      d.visible = true
      d.position.set(q.x, q.y, q.z)
      d.lookAt(camera.position)
    } else if (this.drone) this.drone.visible = false

    for (const [j, p] of w.people.entries()) {
      const a = (this.shots[j] ??= this.createShot())
      const hit = p.beam,
        age = now - (p.firedAt ?? -Infinity)
      const playing = p.inside && active(s.players[j])
      a.bubble.visible = playing && i !== j && p.extra > now
      a.arrow.visible =
        playing &&
        i !== j &&
        !a.bubble.visible &&
        Math.hypot(p.x - camera.position.x, p.z - camera.position.z) > 14.96 &&
        visible(p, w.people[i], stopX(w.trip))
      if (a.arrow.visible) {
        a.arrow.position.set(p.x, eye(p, j) + 0.719, p.z)
        a.arrow.quaternion.copy(camera.quaternion)
      }
      if (a.bubble.visible) {
        a.bubble.position.set(p.x, eye(p, j) - 0.59, p.z)
        a.bubble.rotation.y = now * 0.003
      }
      a.beam.visible = a.splash.visible = playing && !!hit && age >= 0 && age < beamLife
      if (!a.beam.visible || !hit) continue
      const progress = age / beamLife
      if (i === j) hand.localToWorld(this.from.set(0, 0, -0.276))
      else if (others[j]?.visible && others[j]?.userData.id === 2)
        others[j].localToWorld(this.from.set(0, 0.06, 0.304))
      else this.from.set(p.x + Math.sin(p.yaw) * 0.49, eye(p, j) - 0.224, p.z - Math.cos(p.yaw) * 0.49)
      this.to.set(hit.x, hit.y, hit.z)
      const length = this.points.subVectors(this.to, this.from).length()
      a.beam.position.lerpVectors(this.from, this.to, 0.5)
      a.beam.quaternion.setFromUnitVectors(this.up, this.points.normalize())
      const thickness = (1 - progress * 0.82) * (i === j ? 0.016 : 0.022)
      a.core.scale.set(thickness, length, thickness)
      a.glow.scale.set(thickness * 2.6, length, thickness * 2.6)
      const tint = i === j ? pink : ice
      this.light(a.glow, tint, 0.55)
      this.light(
        a.flash,
        hit.kind === 'hit' || hit.kind === 'drone' ? 0xffd249 : hit.kind === 'shield' ? ice : tint,
      )
      a.splash.position.copy(this.to).addScaledVector(this.points, -0.087)
      a.splash.quaternion.copy(camera.quaternion)
      a.splash.scale.setScalar((0.32 + 0.86 * progress) * (1 + Math.min(1.4, length * 0.047)))
    }
  }
  dispose() {
    this.root.removeFromParent()
    for (const a of this.lights.values()) a.dispose()
    this.lights.clear()
  }
}

const steel = 0x293743,
  brass = 0xe3a83d
export function makeRod(hand: T.Group) {
  const rod = group(hand)
  // Join the sections at their pivots so the last guide bends with the line.
  line(rod, steel, [0, -0.2, 0.25], [0.049, 0.038, -0.52], 0.016)
  line(rod, 0x995228, [0, -0.184, 0.197], [0.023, -0.081, -0.17], 0.029)
  for (let j = 0; j < 4; j++) {
    const z = 0.164 - j * 0.077
    ring(rod, j === 0 ? brass : steel, 0.003 + 0.005 * j, -0.169 + j * 0.022, z, 0.029, 0.005).rotation.x =
      0.27
  }
  const mid = group(rod, 0.049, 0.038, -0.52)
  const end = group(mid, 0.036, 0.189, -0.669)
  line(mid, steel, [0, 0, 0], [0.036, 0.189, -0.669], 0.013)
  line(end, steel, [0, 0, 0], [0.035, 0.153, -0.591], 0.009)
  const tip = group(end, 0.035, 0.153, -0.591)
  for (const g of [mid, end, tip]) {
    ring(g, 0xffc85e, 0, -0.022, 0, 0.022, 0.006)
    line(g, 0xef6453, [0, 0, 0], [-0.003, -0.016, 0.055], 0.016)
  }
  tube(rod, steel, -0.024, -0.071, -0.23, 0.056, 0.081).rotation.z = pi / 2
  tube(rod, 0x57cac4, -0.042, -0.071, -0.23, 0.055, 0.037).rotation.z = pi / 2
  tube(rod, brass, -0.068, -0.071, -0.23, 0.056, 0.014).rotation.z = pi / 2
  tube(rod, steel, -0.076, -0.071, -0.23, 0.026, 0.016).rotation.z = pi / 2
  const crank = group(rod, -0.082, -0.071, -0.23)
  line(crank, brass, [0, 0, 0], [-0.01, 0.062, 0.046], 0.009)
  tube(crank, steel, -0.031, 0.062, 0.046, 0.016, 0.048).rotation.z = pi / 2
  return { tip, mid, end, crank }
}

// A short, fixed size polyline gives slack line a curve without rebuilding
// geometry every frame or drawing one solid cylinder per segment.
class FishingLine {
  private vertices = new T.BufferAttribute(new Float32Array(11 * 3), 3)
  private shape = new T.BufferGeometry()
  private tint: T.LineBasicMaterial
  mesh: T.Line
  constructor(parent: T.Group, local: boolean) {
    this.shape.setAttribute('position', this.vertices)
    this.tint = new T.LineBasicMaterial({
      color: local ? 0xffffda : 0xb4d2df,
      transparent: !local,
      opacity: local ? 1 : 0.63,
    })
    this.mesh = new T.Line(this.shape, this.tint)
    this.mesh.frustumCulled = false
    parent.add(this.mesh)
  }
  set(a: T.Vector3, b: T.Vector3, slack: number) {
    for (let n = 0; n <= 10; n++) {
      const t = n * 0.1
      this.vertices.setXYZ(
        n,
        a.x + (b.x - a.x) * t,
        a.y + (b.y - a.y) * t - slack * t * (1 - t) * 4,
        a.z + (b.z - a.z) * t,
      )
    }
    this.vertices.needsUpdate = true
  }
  dispose() {
    this.shape.dispose()
    this.tint.dispose()
  }
}

function makeFloat(parent: T.Group, local: boolean) {
  const root = group(parent)
  ball(root, local ? 0xfa3d30 : 0x258eb7, 0, 0.124, 0, 0.106, 0.186, 0.106)
  tube(root, white, 0, 0.136, 0, 0.111, 0.078)
  if (local) {
    tube(root, steel, 0, 0.344, 0, 0.023, 0.241)
    ball(root, 0xffd530, 0, 0.47, 0, 0.061, 0.096, 0.061)
  } else root.scale.setScalar(0.82)
  return root
}

function makeFish(parent: T.Group) {
  const root = group(parent)
  const tail = group(root, -0.169, 0, 0)
  ball(root, 0xffecbf, 0, -0.019, 0, 0.197, 0.067, 0.063)
  ball(root, 0xffeaad, 0.181, -0.029, 0, 0.041, 0.019, 0.035)
  for (const d of [-1, 1]) {
    ball(root, white, 0.145, 0.019, d * 0.041, 0.021)
    ball(root, 0x192535, 0.148, 0.019, d * 0.054, 0.013)
    ball(root, 0x819096, 0.088, 0.003, d * 0.06, 0.008, 0.043, 0.005).rotation.z = 0.23
    ball(root, 0xe8b672, 0.015, -0.026, d * 0.063, 0.045, 0.012, 0.012).rotation.z = 0.57
    ball(tail, 0xe69643, -0.054, d * 0.041, 0, 0.078, 0.028, 0.013).rotation.z = -d * 0.628
  }
  const details = ['Mackerel', 'Cod', 'Halibut'].map((name, k) => {
    const part = group(root)
    const color = [0x1587a2, 0xa47d41, 0x645740][k]
    ball(part, color, 0, 0.011, 0, 0.214, 0.077, 0.062)
    ball(part, color, -0.07, 0.079, 0, 0.066, 0.032, 0.01).rotation.z = 0.27
    for (const d of [-1, 1]) {
      for (let j = 0; j < 5; j++) {
        const x = -0.126 + j * 0.04
        const depth = d * (0.064 - Math.pow(x, 2) * 0.67)
        if (k === 0) ball(part, 0x183d57, x, 0.042, depth, 0.008, 0.027, 0.005).rotation.z = -0.28
        else ball(part, k === 1 ? 0x735124 : 0xba9263, x, 0.031 + (j % 2) * 0.017, depth, 0.009)
      }
    }
    if (name === 'Cod') line(part, brass, [0.161, -0.042, 0], [0.144, -0.072, 0], 0.005)
    return part
  })
  return { root, tail, details }
}

export class CharterShow {
  root: T.Group
  private float: T.Group
  private line: FishingLine
  private arc: FishingLine
  private fish: ReturnType<typeof makeFish>
  private ripples: T.Group
  private spray: T.Group
  private shadow: T.Group
  private shoal: T.Group
  private marker: T.Group
  private tip = new T.Vector3()
  private end = new T.Vector3()
  private matrix = new T.Matrix4()
  private trajectory = new T.InstancedMesh(
    new T.SphereGeometry(1, 7, 4),
    new T.MeshBasicMaterial({ color: 0xfff6cd }),
    9,
  )
  private lastSplash?: number
  private others: { root: T.Group; float: T.Group; line: FishingLine }[] = []
  constructor(scene: T.Scene) {
    const root = (this.root = group(scene))
    this.float = makeFloat(root, true)
    this.line = new FishingLine(root, true)
    this.arc = new FishingLine(root, false)
    this.marker = group(root)
    ring(this.marker, 0xffcc57, 0, 0, 0, 0.64, 0.036).rotation.x = pi / 2
    for (const dir of [-1, 1]) {
      box(this.marker, white, 0.151 * dir, 0.312, 0, 0.392, 0.093, 0.063).rotation.z = dir * 0.657
    }
    this.trajectory.frustumCulled = false
    root.add(this.trajectory)
    this.ripples = group(root)
    for (let k = 0; k < 2; k++)
      ring(this.ripples, k ? 0xdafdf8 : 0x89e6df, 0, 0, 0, 1, 0.024).rotation.x = pi / 2
    this.spray = group(root)
    for (let k = 0; k < 10; k++) {
      const a = (pi * 2 * k) / 10
      ball(
        this.spray,
        k % 2 ? 0xe4ffff : 0x81dcf6,
        Math.sin(a),
        0.51 + 0.26 * (k % 3),
        Math.cos(a),
        0.073,
        0.131,
        0.073,
      )
    }
    this.fish = makeFish(root)
    this.shadow = group(root)
    ball(this.shadow, 0x0c3950, 0, 0, 0, 0.62, 0.029, 0.16)
    ball(this.shadow, 0x0c3950, -0.62, 0, 0, 0.116, 0.018, 0.19)
    this.shoal = group(root)
    for (let j = 0; j < 4; j++) {
      const a = j * 1.61
      const ripple = group(this.shoal, Math.sin(a) * 0.66, 0, Math.cos(a) * 0.67)
      const minnow = this.shadow.clone()
      ripple.add(minnow)
      minnow.scale.setScalar(0.64 - 0.046 * j)
      ring(ripple, 0x93efe9, 0, 0.022, 0, 0.43, 0.021).rotation.x = pi / 2
      ring(ripple, 0xe7ffff, 0.15, 0.027, 0, 0.212, 0.023).rotation.x = pi / 2
    }
  }

  private preview(p: Driver, aim: Pick<Driver, 'pitch' | 'yaw'>) {
    const length = castDistance(aim.pitch)
    const pos = this.marker.position
    pos.set(p.x + Math.sin(aim.yaw) * length, 0.142, p.z + clearCast(-Math.cos(aim.yaw) * length))
    this.marker.rotation.y = -aim.yaw
    this.arc.set(this.tip, pos, -1.2375)
    this.marker.scale.setScalar(0.47 + length * 0.043)
    for (let j = 0; j < 9; j++) {
      const t = (j + 1) / 10
      const point = this.end.lerpVectors(this.tip, pos, t)
      point.y += t * (1 - t) * 4.95
      const size = (0.016 + 0.027 * t) * (0.53 + length * 0.046)
      this.matrix.makeScale(size, size, size).setPosition(point)
      this.trajectory.setMatrixAt(j, this.matrix)
    }
    this.trajectory.instanceMatrix.needsUpdate = true
  }

  private showFish(
    p: Driver,
    now: number,
    camera: T.PerspectiveCamera,
    reduced: boolean,
    landed: boolean,
    leap: number,
  ) {
    const { root, tail, details } = this.fish
    const kind = p.extra < 7 ? 0 : p.extra < 12 ? 1 : 2
    details.forEach((mesh, k) => {
      mesh.visible = k === kind
    })
    const beat = reduced ? 0 : Math.sin(now * 0.022)
    tail.rotation.y = beat * 0.59
    const scale = (landed ? Math.min(1.16, camera.aspect * 1.48) : 2.28) * (0.83 + p.progress * 0.045)
    root.scale.set(scale, scale * [0.84, 1.03, 1.28][kind], scale)
    root.quaternion.copy(camera.quaternion)
    if (landed) {
      const age = clamp((now - p.until + 820) / 1360, 0, 1)
      camera.localToWorld(
        root.position.set(-0.032, reduced ? 0 : -0.216 + 0.292 * Math.sin(pi * age), -0.866),
      )
      root.rotateY(reduced ? 0 : 0.32 * Math.sin(age * 9))
      root.rotateZ(0.079 + beat * 0.073)
    } else {
      root.position.copy(this.float.position)
      root.position.y = -0.33 + 1.39 * leap
      root.position.x += 0.28 * Math.cos(p.angle)
      root.rotateZ(reduced ? 0.28 : 0.36 + 0.72 * Math.cos((now - p.until) * 0.004))
    }
  }

  // Return true only on the first splash, so camera and sound share a clock.
  update(
    p: Driver,
    aim: Pick<Driver, 'pitch' | 'yaw'>,
    now: number,
    camera: T.PerspectiveCamera,
    hand: T.Group,
    rod: ReturnType<typeof makeRod>,
    reduced: boolean,
    seconds: number,
  ) {
    this.root.visible = true
    const cast = castFrame(p, now)
    const swing = reduced ? 0 : cast.swing
    hand.rotation.set(swing, -(p.line?.rod ?? 0), swing * 0.26)
    hand.position.set(Math.min(0.23, camera.aspect * 0.261), -0.225 + swing * 0.14, -0.496)
    rod.crank.rotation.x = reduced ? 0 : cast.crank
    rod.mid.rotation.x = reduced ? 0 : -cast.bend * 1.06
    rod.end.rotation.x = reduced ? 0 : -cast.bend * 1.82
    rod.tip.localToWorld(this.tip.set(0, -0.022, 0))

    const landed = !p.work && p.tag.startsWith('Landed') && now < p.until + 540
    const guide = !p.work && p.until <= now && -Math.cos(aim.yaw) >= 0.52
    this.shoal.visible = guide
    if (guide) {
      const q = school(seconds)
      this.shoal.position.set(p.x + Math.sin(q.yaw) * q.range, 0.11, p.z - Math.cos(q.yaw) * q.range)
      this.shoal.rotation.y = reduced ? 0 : 0.18 * Math.sin(seconds * 1.42)
      this.shoal.children.forEach((ripple, j) => {
        const phase = seconds * 2.52 + j * 1.86
        ripple.children[0].position.x = reduced ? 0 : Math.sin(phase) * 0.21
        ripple.children[0].rotation.y = reduced ? 0 : Math.cos(phase) * 0.6
        ripple.children[1].scale.setScalar(reduced ? 1 : 1 + 0.32 * Math.sin(phase))
      })
    }
    this.marker.visible = this.trajectory.visible = this.arc.mesh.visible = guide
    this.line.mesh.visible = this.float.visible = !!p.work
    this.ripples.visible = this.spray.visible = this.shadow.visible = false
    this.fish.root.visible = landed
    if (landed) this.showFish(p, now, camera, reduced, true, 0)
    if (guide) this.preview(p, aim)
    if (!p.work) return false

    const { x, y, z } = castPoint(p, this.tip, cast)
    this.float.position.set(x, y, z)
    this.float.scale.setScalar(0.77 + 0.026 * cast.distance)
    const bite = now >= p.until
    this.float.rotation.z = bite && !reduced ? 0.235 * Math.sin((now - p.until) * 0.018) : 0
    this.end.copy(this.float.position)
    this.end.y += 0.417 * this.float.scale.y
    const slack = bite ? 0.14 * (1 - p.energy) : cast.flight < 1 ? 0.12 * cast.flight : 0.257
    this.line.set(this.tip, this.end, slack)
    if (cast.flight < 1) return false
    this.ripples.visible = true
    this.ripples.position.set(x, 0.15, z)
    this.ripples.children.forEach((r, j) => {
      const phase = ((now - (p.firedAt ?? 0) - splashMs) / (bite ? 836 : 1570) + j / 2) % 1
      r.scale.setScalar(0.22 + phase * (bite ? 0.94 : 0.62))
    })
    const hop = bite ? ((now - p.until) % 2470) / 904 : 1
    const leap = hop < 1 ? (reduced ? 0.48 : Math.sin(hop * pi)) : 0
    if (leap > 0.15) {
      this.fish.root.visible = true
      this.showFish(p, now, camera, reduced, false, leap)
    }
    this.shadow.visible = !reduced && hop >= 1 && now > p.until - 1160
    if (this.shadow.visible) {
      const a = (now - p.until) * 0.00325
      this.shadow.position.set(x + Math.cos(a) * 0.72, 0.105, z + Math.sin(a) * 0.42)
      this.shadow.rotation.y = -a - 0.5 * pi
    }
    const splash = hop < 1 ? hop : cast.splash
    this.spray.visible = !reduced && splash < 1
    this.spray.position.copy(this.ripples.position)
    const spread = 0.18 + 0.62 * splash
    this.spray.scale.set(spread, 3.1 * splash * (1 - splash), spread)
    const fresh = this.lastSplash !== p.tries && cast.splash < 1
    this.lastSplash = p.tries
    return fresh
  }

  otherLines(w: World, gear: T.Group[], now: number) {
    for (const [i, p] of w.people.entries()) {
      const a = gear[i]
      const visible = a?.visible && a.userData.id === 6 && !!p.work
      if (!visible) {
        if (this.others[i]) this.others[i].root.visible = false
        continue
      }
      if (!this.others[i]) {
        const root = group(this.root)
        this.others[i] = { root, line: new FishingLine(root, false), float: makeFloat(root, false) }
      }
      const other = this.others[i]
      other.root.visible = true
      a.localToWorld(this.tip.set(0, 0.48, 1.62))
      const point = castPoint(p, this.tip, castFrame(p, now))
      other.float.position.set(point.x, point.y, point.z)
      this.end.copy(other.float.position)
      this.end.y += 0.217
      other.line.set(this.tip, this.end, 0.113)
    }
  }

  dispose() {
    this.root.removeFromParent()
    this.line.dispose()
    this.arc.dispose()
    this.others.forEach((other) => other.line.dispose())
    this.trajectory.geometry.dispose()
    this.trajectory.material.dispose()
    this.trajectory.dispose()
  }
}
