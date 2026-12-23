import { Cockpit, Promenade } from './bumper-cab'
import { StrikeSparks, tireSlip } from './bumper-effects'
import * as T from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { ball, box, group, line, ring, shade, tube } from '../art'
import { CrewMotion } from '../stylist-motion'
import { freeSleeves } from '../stylist-mesh'
import { TwoBoneIK } from '../two-bone-ik'
import { active } from '../../shared/data'
import {
  boosting,
  bracing,
  protectedAt,
  radius,
  shieldMs,
  victoryMs,
  type BumperKart,
} from '../../shared/festival/bumper'
import {
  Basin,
  ModelKit,
  amber,
  angle,
  clamp,
  cyan,
  midnight,
  paintOf,
  red,
  rubber,
  shell,
  smooth,
  steel,
  tau,
  type BasinFrame,
} from './bumper-art'

type Mark = { x: number; y: number; front: boolean; depth: number }
const mix = (a: number, b: number, t: number) => a + (b - a) * t
export function controls(f: BasinFrame) {
  const { w, h } = f
  const flat = h < 445,
    phone = w < 650 && !flat
  const small = flat || phone || w < 940
  const gap = flat ? 8 : w < 430 ? 9 : 15
  const r = flat ? 47 : phone ? clamp(w * 0.147, 47, 61) : 57
  const stick = { x: gap + r + 9, y: h - gap - r - 11, r }
  const trigger = { x: w - gap - r - 9, y: stick.y, r: r * 0.93 }
  // Right thumb can hold a pedal and slide straight up to fire the boost.
  const bw = flat ? 53 : phone ? clamp(w * 0.144, 48, 67) : 71
  const pedal = { x: w - gap - bw * 2 - 6, y: h - gap - (flat ? 46 : 57), bw, bh: flat ? 46 : 57 }
  trigger.x = pedal.x + bw + 3
  trigger.r = flat ? 32 : phone ? 41 : 45
  trigger.y = pedal.y - trigger.r - 9
  const guardRadius = flat ? 25 : phone ? 29 : 34
  const brace = { x: trigger.x - trigger.r - guardRadius - 11, y: trigger.y, r: guardRadius }
  return { flat, phone, small, gap, stick, trigger, pedal, brace }
}
export type Layout = ReturnType<typeof controls>

// A driver across the pier can be a few pixels wide. Collapse
// sub-pixel triangles on each bone for this view only. Preserve every
// attribute (including the player's dyed vertex colors and skin weights)
// and switch back to the untouched source geometry for the winner close-up.
export function drivingRig(source: T.BufferGeometry, low: boolean) {
  const position = source.getAttribute('position') as T.BufferAttribute
  const joints = source.getAttribute('skinIndex') as T.BufferAttribute
  const weights = source.getAttribute('skinWeight') as T.BufferAttribute
  if (!position || !joints || !weights || !source.index || position.count < 6500) return source
  if (Object.values(source.attributes).some((a) => a instanceof T.InterleavedBufferAttribute)) return source
  const clusters = new Map<number, number>()
  const mapping = new Uint32Array(position.count),
    selected: number[] = []
  for (let i = 0; i < position.count; i++) {
    let influence = 0
    for (let j = 1; j < 4; j++)
      if (weights.getComponent(i, j) > weights.getComponent(i, influence)) influence = j
    const bone = joints.getComponent(i, influence)
    const y = position.getY(i)
    const scale = (low ? 23 : 32) * (y > 1.435 ? 1.7 : 1)
    const key =
      ((bone * 512 + Math.round(position.getX(i) * scale)) * 512 + Math.round(y * scale)) * 512 +
      Math.round(position.getZ(i) * scale)
    let remap = clusters.get(key)
    if (remap === undefined) {
      remap = selected.length
      selected.push(i)
      clusters.set(key, remap)
    }
    mapping[i] = remap
  }
  const indices: number[] = [],
    src = source.index.array
  const first = source.drawRange.start,
    end = Math.min(first + source.drawRange.count, src.length)
  for (let i = first; i < end; i += 3) {
    const a = mapping[src[i]],
      b = mapping[src[i + 1]],
      c = mapping[src[i + 2]]
    if (a !== b && b !== c && c !== a) indices.push(a, b, c)
  }
  const small = new T.BufferGeometry()
  for (const [key, raw] of Object.entries(source.attributes)) {
    const attr = raw as T.BufferAttribute
    // The GLBs are de-interleaved. Keep the original typed array format.
    const buffer = new T.BufferAttribute(
      attr.array.slice(0, selected.length * attr.itemSize),
      attr.itemSize,
      attr.normalized,
    )
    for (let j = 0; j < selected.length; j++) buffer.copyAt(j, attr, selected[j])
    small.setAttribute(key, buffer)
  }
  small.setIndex(indices)
  return small
}

// Clone each rig so that steering and victory poses never reparent or rotate
// the actor used by the street, arrest and raid cameras. The cloned skeleton
// owns its bone texture but shares the crew's fitted meshes and materials.
export class BumperDriver {
  private motion = new CrewMotion()
  private bones: Record<string, T.Object3D> = {}
  private skeletons = new Set<T.Skeleton>()
  private sleeves: T.SkinnedMesh[] = []
  private arms: TwoBoneIK[] = []
  private wheel: T.Group
  private readonly grip = new T.Vector3()
  private readonly pole = new T.Vector3()
  private readonly palm = new T.Vector3()
  private readonly wrist = new T.Quaternion()
  private detail: { mesh: T.SkinnedMesh; near: T.BufferGeometry; far: T.BufferGeometry }[] = []
  private model: T.Object3D
  pivot: T.Group
  constructor(
    seat: T.Group,
    kit: ModelKit,
    f: BasinFrame,
    private i: number,
  ) {
    this.wheel = group(seat, 0, 0.921, -0.344)
    this.wheel.rotation.x = -0.568
    ring(this.wheel, rubber, 0, 0, 0, 0.197, 0.026)
    box(this.wheel, steel, 0, 0, 0, 0.371, 0.05, 0.042)
    ball(this.wheel, midnight, 0, 0, 0.011, 0.071, 0.071, 0.036)
    box(this.wheel, amber, 0, 0.197, 0, 0.037, 0.053, 0.055)
    kit.pack(this.wheel)
    this.pivot = group(seat, 0, -0.11, 0.172)
    this.pivot.rotation.y = Math.PI
    const source = f.actors?.[i]
    if (source?.j.head) {
      this.model = clone(source.model)
      this.model.visible = true
      this.model.rotation.set(0, 0, 0)
      this.model.position.set(0, 0, 0)
      this.model.traverse((o) => {
        if (o instanceof T.Bone) this.bones[o.name.replaceAll('.', '')] = o
        if (o instanceof T.SkinnedMesh) {
          this.skeletons.add(o.skeleton)
          if (o.name !== 'Wardrobe') {
            const weights = o.geometry.getAttribute('skinWeight')
            freeSleeves(o, true)
            if (weights !== o.geometry.getAttribute('skinWeight')) this.sleeves.push(o)
          }
          const near = o.geometry,
            far = drivingRig(o.geometry, f.low)
          if (far !== near) this.detail.push({ mesh: o, near, far: kit.keep(far) })
          o.frustumCulled = false
        }
      })
      this.pivot.add(this.model)
      this.pivot.scale.setScalar(1.118)
      const b = this.bones
      this.arms = ['L', 'R'].map(
        (side) => new TwoBoneIK(b['upper_arm' + side], b['forearm' + side], b['hand' + side]),
      )
    } else {
      // Loading stand-in for the short interval before a cast model is available.
      const a = group(this.pivot)
      const color = paintOf(i)
      box(a, color, 0, 1.047, 0, 0.523, 0.663, 0.352, 1)
      for (const s of [-1, 1]) {
        line(a, color, [s * 0.243, 1.257, 0], [s * 0.315, 0.994, 0.218], 0.096)
        line(a, shell, [s * 0.315, 0.994, 0.218], [s * 0.193, 1.014, 0.435], 0.074)
      }
      ball(a, shell, 0, 1.517, 0, 0.315, 0.33, 0.308)
      ball(a, midnight, 0, 1.538, 0.115, 0.306, 0.177, 0.239)
      box(a, color, 0, 1.831, 0, 0.169, 0.031, 0.289)
      this.model = kit.pack(a)
    }
  }
  draw(time: number, turn: number, lean: number, won: number, close = false, steering = turn) {
    this.wheel.rotation.z = -steering * 0.851
    for (const part of this.detail) part.mesh.geometry = won > 0.38 || close ? part.near : part.far
    if (this.bones.head) {
      this.motion.pose(this.bones, this.model, this.i, time, 'sit', turn, 0, 0)
      this.bones.head.rotation.y += turn * 0.38
      this.bones.chest.rotation.z -= turn * 0.087
      this.bones.chest.rotation.x += lean * 0.176
      for (const [side, s] of [
        ['L', 1],
        ['R', -1],
      ] as const) {
        const arm = this.bones['upper_arm' + side],
          elbow = this.bones['forearm' + side]
        arm.rotation.x += turn * s * 0.167
        arm.rotation.z += s * 0.08
        if (won) {
          arm.rotation.x = mix(arm.rotation.x, -0.083, won)
          arm.rotation.z = mix(arm.rotation.z, s * 1.877, won)
          elbow.rotation.z = mix(elbow.rotation.z, s * (0.965 + Math.sin(time * 8) * 0.166), won)
        }
        if (won < 1) {
          // Keep the palm on the rotating spoke through full steering
          // lock. Approach from outside so the knuckles wrap the rubber.
          const point = this.wheel.localToWorld(this.grip.set(-s * 0.197, 0, 0))
          arm.parent!.worldToLocal(point)
          this.pole.subVectors(point, arm.position).normalize()
          this.pole.x -= s * 0.24
          this.palm.set(-s * 0.01, -0.08, 0.009)
          this.wrist.setFromUnitVectors(this.palm.normalize(), this.pole.normalize())
          point.addScaledVector(this.pole, -0.081)
          this.pole.set(s * 0.76, -0.74, -0.64)
          this.arms[side === 'L' ? 0 : 1].solve(point, this.pole, 1 - won, this.wrist)
        }
      }
    }
  }
  dispose() {
    // A driver can still be on the low-detail mesh when a raid begins.
    // Restore the actual shared model before releasing its seated sleeves.
    for (const part of this.detail) part.mesh.geometry = part.near
    for (const o of this.sleeves) freeSleeves(o, false)
    for (const s of this.skeletons) s.dispose()
    this.wheel.removeFromParent()
    this.pivot.removeFromParent()
  }
}

function shellOf(g: T.Group, color: number, i: number) {
  const base = group(g)
  tube(base, rubber, 0, 0.26, 0, 1.011, 0.335)
  ring(base, rubber, 0, 0.325, 0, 0.932, 0.14).rotation.x = Math.PI / 2
  ring(base, steel, 0, 0.381, 0, 0.969, 0.078).rotation.x = Math.PI / 2
  tube(base, color, 0, 0.464, 0, 0.963, 0.199, 0.958)
  tube(base, midnight, 0, 0.589, 0, 0.833, 0.101)
  box(base, midnight, 0, 0.64, 0.322, 0.792, 0.27, 0.73, 1)
  box(base, rubber, 0, 0.789, 0.508, 0.731, 0.604, 0.178, 1)
  box(base, color, 0, 0.944, 0.62, 0.858, 0.292, 0.21, 1)
  box(base, shell, 0, 0.683, -0.592, 1.074, 0.199, 0.42, 1)
  box(base, color, 0, 0.753, -0.572, 1.063, 0.168, 0.401, 1)
  box(base, shell, 0, 0.849, -0.572, 0.23, 0.027, 0.398)
  for (const s of [-1, 1]) {
    ball(base, color, s * 0.664, 0.651, 0.037, 0.228, 0.202, 0.569)
    ball(base, shell, s * 0.703, 0.725, 0.057, 0.108, 0.118, 0.433)
    ball(base, color, s * 0.47, 0.687, -0.488, 0.203, 0.183, 0.269)
    ball(base, midnight, s * 0.356, 0.688, -0.791, 0.157, 0.139, 0.089)
    ball(base, 0xffefa3, s * 0.356, 0.702, -0.84, 0.125, 0.104, 0.071)
    box(base, red, s * 0.438, 0.572, 0.767, 0.289, 0.116, 0.117, 1)
    line(base, amber, [0, 0.427, -1.037], [s * 0.59, 0.427, -0.844], 0.074)
    line(base, shell, [0, 0.565, -0.97], [s * 0.349, 0.56, -0.895], 0.036)
    line(base, midnight, [s * 0.356, 0.59, 0.649], [s * 0.449, 0.78, 0.723], 0.036)
    line(base, steel, [s * 0.597, 0.487, 0.57], [s * 0.712, 0.586, 0.497], 0.041)
  }
  box(base, midnight, 0, 0.777, 0.716, 1.132, 0.1, 0.21, 1)
  box(base, steel, 0, 0.848, 0.732, 1.172, 0.062, 0.235)
  line(base, steel, [0, 0.553, -0.512], [0, 0.91, -0.299], 0.034)
  // The spring antenna and colored marker help identify the car from the back.
  const s = i % 2 ? -1 : 1
  line(base, steel, [s * 0.565, 0.691, 0.456], [s * 0.655, 1.792, 0.613], 0.024)
  ball(base, midnight, s * 0.655, 1.792, 0.613, 0.111)
  ball(base, color, s * 0.655, 1.835, 0.61, 0.099)
}
function sparks(g: T.Group) {
  for (const side of [-1, 1]) {
    const plume = group(g, side * 0.41, 0, 0)
    tube(plume, 0xff6850, 0, 0, 0.371, 0.137, 0.765, 0.13).rotation.x = Math.PI / 2
    tube(plume, 0xffe677, 0, 0.046, 0.274, 0.12, 0.617, 0.16).rotation.x = Math.PI / 2
    tube(plume, shell, 0, 0.073, 0.19, 0.082, 0.492, 0.133).rotation.x = Math.PI / 2
  }
}
class Kart {
  root: T.Group
  shadow: T.Mesh
  private body: T.Group
  private driver: BumperDriver
  private bubbles: T.Mesh<T.SphereGeometry, T.MeshBasicMaterial>
  private ribbon: T.Group
  private jets: T.Group
  private hp: T.Mesh[] = []
  private discs: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>[] = []
  yaw = 0
  turn = 0
  private anchored = false
  constructor(
    scene: T.Scene,
    kit: ModelKit,
    f: BasinFrame,
    public seat: number,
  ) {
    this.root = group(scene)
    this.body = group(this.root)
    const color = paintOf(seat)
    const metal = group(this.body)
    shellOf(metal, color, seat)
    kit.pack(metal)
    this.shadow = shade(this.root, 0.075, 0.07, 1.164, 1.09, 0.024)
    this.driver = new BumperDriver(this.body, kit, f, seat)
    this.jets = group(this.body, 0, 0.374, 0.787)
    sparks(this.jets)
    kit.pack(this.jets)
    const bubble = new T.MeshBasicMaterial({
      color: cyan,
      transparent: true,
      opacity: 0.174,
      depthWrite: false,
      side: T.FrontSide,
    })
    this.bubbles = kit.mesh(this.body, new T.SphereGeometry(1.26, 22, 15), bubble)
    this.bubbles.position.y = 0.731
    this.bubbles.scale.y = 1.07
    this.ribbon = group(this.body)
    for (let j = 0; j < 2; j++) {
      const rim = ring(this.ribbon, cyan, 0, 0.379 + j * 0.769, 0, 1.175, 0.026)
      rim.rotation.x = Math.PI / 2
    }
    kit.pack(this.ribbon)
    for (let j = 0; j < 3; j++) {
      const life = ball(this.body, amber, (j - 1) * 0.271, 0.929, 0.727, 0.084, 0.071, 0.089)
      this.hp.push(life)
    }
    this.discs.push(
      kit.hoop(this.root, 1.176, 0.039, 0.071, color, 0.92),
      kit.hoop(this.root, 1.239, 0.044, 0.037, shell, 0.95),
    )
  }
  draw(f: BasinFrame, q: BumperKart, dt: number, target: number, won: number) {
    const { time: t, reduced } = f
    const alive = q.hp > 0,
      age = q.outAt === undefined ? 0 : clamp((t - q.outAt) / 1080)
    this.root.visible =
      active(f.s.players[this.seat]) && (alive || (!reduced && age < 1 && q.outAt !== undefined))
    if (!this.root.visible) return
    const turbo = boosting(q, t),
      guard = bracing(q, t),
      own = this.seat === target
    const a = 1 - Math.exp(-dt * 35)
    const predict = clamp((t - f.event.elapsed) / 1000, 0, 0.061)
    const pos = this.root.position
    const yawDelta = angle(q.yaw - this.yaw)
    this.turn = mix(this.turn, clamp(yawDelta * 4.76, -1, 1), 1 - Math.exp(-dt * 13))
    this.yaw = this.anchored ? angle(this.yaw + yawDelta * a) : q.yaw
    if (alive) {
      pos.x = mix(pos.x, q.x + q.vx * predict, this.anchored ? a : 1)
      pos.z = mix(pos.z, q.z + q.vz * predict, this.anchored ? a : 1)
      pos.y = 0
    } else {
      const a = Math.atan2(q.x, q.z),
        fly = smooth(age)
      pos.x = mix(q.x, 15.5 * Math.sin(a), fly)
      pos.z = mix(q.z, 15.5 * Math.cos(a), fly)
      pos.y = Math.sin(age * Math.PI) * 3.22 - 2.28 * age ** 7
    }
    this.anchored = true
    const hurt = 1 - clamp((t - (q.hurt ?? -9000)) / 416)
    const spin = q.hurt === undefined ? 0 : Math.sin((t - q.hurt) * 0.02) * hurt
    const cheer = this.seat === f.event.data.winner ? won : 0
    const skid = reduced ? 0 : tireSlip(q, t)
    this.body.visible = !own
    this.root.rotation.y = -this.yaw + (reduced ? 0 : age * tau * 0.885 + spin * 0.282)
    this.shadow.visible = alive
    const velocity = Math.hypot(q.vx, q.vz)
    const sway = Math.sin(t * 0.018 + this.seat * 5.18) * clamp(velocity / 7.5)
    this.body.position.y = 0.029 + (reduced ? 0 : sway * 0.013 + Math.abs(spin) * 0.116)
    this.body.rotation.x = reduced
      ? 0
      : (turbo ? -0.084 : guard ? -0.061 : 0.012 * sway) + spin * 0.117 + age * 0.566
    this.body.rotation.z = reduced
      ? 0
      : clamp(this.turn * 0.074 + skid * 0.087 + spin * 0.188 + Math.sin(Math.PI * age) * 0.62, -0.75, 0.75)
    const observer = f.event.data.cars[target]
    const dx = q.x - observer.x,
      dz = q.z - observer.z
    const visible = dx * Math.sin(observer.yaw) - dz * Math.cos(observer.yaw) > -2
    this.body.visible = visible && !own
    if (this.body.visible)
      this.driver.draw(
        reduced ? 0 : t * 0.001,
        reduced ? 0 : clamp(this.turn + skid * 0.59, -1, 1),
        turbo ? 1 : guard ? -0.76 : spin,
        cheer,
        dx * dx + dz * dz < (f.low ? 12 : 49),
        q.wheel ?? this.turn,
      )
    this.jets.visible = turbo && alive
    if (turbo) this.jets.scale.z = reduced ? 1 : 1.35 + 0.27 * Math.cos(t * 0.03)
    const shield = protectedAt(q, t) && alive && !cheer
    this.bubbles.visible = this.ribbon.visible = shield
    if (shield) {
      const remaining = clamp(1 - (t - q.hurt!) / shieldMs)
      this.bubbles.material.opacity = 0.061 + remaining * 0.217
      this.ribbon.scale.setScalar(0.927 + 0.118 * remaining)
    }
    for (let j = 0; j < 3; j++) this.hp[j].visible = j < q.hp
    this.discs[0].visible = alive && !own
    this.discs[1].visible = guard && alive && !own
    this.discs[0].material.color.setHex(shield ? cyan : guard ? amber : paintOf(this.seat))
  }
  dispose() {
    this.driver.dispose()
  }
}

const projected = new T.Vector3()
export class BumperScene {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(38, 1, 0.054, 384)
  private arena: Basin
  private kit = new ModelKit()
  private karts: Kart[]
  private last = -1e6
  private width = 0
  private height = 0
  private cab: Cockpit
  private pier: Promenade
  private sparks: StrikeSparks
  constructor(f: BasinFrame) {
    this.arena = new Basin(this.scene, this.kit, f.low)
    this.pier = new Promenade(this.scene, this.kit, f.low)
    this.sparks = new StrikeSparks(this.scene, this.kit)
    this.karts = f.event.data.cars.map((_, i) => new Kart(this.scene, this.kit, f, i))
    this.cab = new Cockpit(this.scene, this.kit)
    this.scene.fog = new T.Fog(0x9875a3, 20, 68)
  }
  project(x: number, z: number, height = 0.55): Mark {
    projected.set(x, height, z).applyMatrix4(this.camera.matrixWorldInverse)
    const depth = -projected.z
    projected.applyMatrix4(this.camera.projectionMatrix)
    return {
      x: (projected.x + 1) * 0.5 * this.width,
      y: (1 - projected.y) * 0.5 * this.height,
      front: depth > 0.08,
      depth,
    }
  }
  location(i: number) {
    return this.karts[i].root.position
  }
  heading(i: number) {
    return this.karts[i].yaw
  }
  render(f: BasinFrame, target: number) {
    const d = f.event.data,
      t = f.time
    const dt = clamp((t - this.last) / 1000, 0, 0.068)
    this.width = f.w
    this.height = f.h
    this.last = t
    const victory = d.finish ? smooth((t - d.finish + victoryMs) / 1045) : 0
    this.arena.draw(f)
    this.sparks.draw(d.events, t, f.reduced, f.low)
    for (const kart of this.karts) kart.draw(f, d.cars[kart.seat], dt, target, victory)
    const cart = this.karts[target]
    this.cab.draw(f, this.camera, this.location(target), cart.yaw, d.cars[target].wheel ?? cart.turn, target)
    this.pier.draw(f, this.camera.position)
    f.gl.render(this.scene, this.camera)
  }
  dispose() {
    this.karts.forEach((k) => k.dispose())
    this.scene.clear()
    this.kit.dispose()
  }
}
