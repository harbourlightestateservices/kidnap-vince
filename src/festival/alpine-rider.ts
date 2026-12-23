import { jumpLength } from '../../shared/festival/freestyle'
import { waterBoard } from './alpine-board'
import { snowPose } from './freestyle'
import { Boot, RiderContact } from './freestyle-contact'
import * as T from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { colors } from '../../shared/data'
import { tension, airTime, type AlpineState, type Rider } from '../../shared/festival/alpine'
import { recovery, waterTime } from '../../shared/festival/alpine-water'
import { sledTime } from '../../shared/festival/alpine-sled'
import { deployment, standUp } from '../../shared/festival/alpine-flight'
import {
  bank,
  bend,
  clamp,
  curve,
  flight,
  grade,
  heading,
  railRide,
  jumps,
  runAt,
  surface,
  towLead,
  water,
  wakePitch,
  type Run,
} from '../../shared/festival/alpine-course'
import { ball, box, group, line, shade, tube } from '../art'
import { CrewMotion } from '../stylist-motion'
import { Hand } from '../first-person-hands'
import { handColor } from '../stylist-grip'
import { ModelKit } from './kit'
import { drivingRig } from './bumper-scene'
import { cream, ice, ink, sunny, coral, track } from './alpine-land'
import type { ViewFrame } from './view'

export type MountainFrame = ViewFrame<AlpineState>
type RiderFrame = Pick<MountainFrame, 'actors' | 'low'>
const { sin, cos, PI, max } = Math
const tau = PI * 2
const colorOf = (i: number) => new T.Color(colors[i] || '#e84137').getHex()
const boot = 0x202635
const up = new T.Vector3(0, 1, 0)
const wakeContact = [-0.56, -0.293, 0, 0.293, 0.56] as const

// A late grab still needs time to get back to a two-handed landing.
function wakeGrab(r: Run, p: Rider, now: number) {
  if (p.move < p.jump || p.move < 0) return 0
  const span = clamp(p.jump + jumpLength(r, p) - p.move, 100, 671)
  return sin(PI * curve((now - p.move) / span))
}

function plank(kit: ModelKit, root: T.Object3D, r: Run, c: number) {
  if (water(r)) return waterBoard(kit, root, r.stop === 53, c)
  const g = group(root)
  // A shaped rocker at the nose and tail, with a continuous edge and
  // a narrower waist. Bindings stand above the actual deck.
  const ski = r.stop === 55
  const half = ski ? 1.067 : 0.906
  const width = ski ? 0.077 : 0.189
  const depth = 0.072
  const steps = 30
  const coords: number[] = [],
    tints: number[] = [],
    index: number[] = []
  const add = (x: number, y: number, z: number, tint: number) => {
    coords.push(x, y, z)
    const rgb = new T.Color(tint)
    tints.push(rgb.r, rgb.g, rgb.b)
  }
  for (let j = 0; j <= steps; j++) {
    const q = j / steps,
      u = 2 * q - 1
    const w = width * (0.82 + 0.21 * u * u) * (0.31 + 0.69 * curve((1 - Math.abs(u)) / 0.07))
    const y = depth + 0.16 * Math.max(0, (Math.abs(u) - 0.696) / 0.304) ** 2
    const tint = j === 3 || j === 4 || j === 25 ? cream : j < 2 || j > 26 ? ink : j % 14 === 7 ? sunny : c
    for (const side of [-1, 1]) {
      add(w * side, y - depth, u * half, ink)
      add(w * side, y, u * half, tint)
    }
    if (j > 0) {
      const i = j * 4
      for (const [a, b] of [
        [0, 1],
        [1, 3],
        [3, 2],
        [2, 0],
      ])
        index.push(i + a - 4, i + b - 4, i + a, i + a, i + b - 4, i + b)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(tints, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  const material = new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true })
  kit.mesh(g, geo, material)
  const detail = group(g)
  for (const side of [-1, 1]) {
    const z = side * (ski ? 0.174 : 0.293)
    box(detail, ink, 0, depth + 0.039, z, 2 * width * 0.86, 0.073, ski ? 0.1 : 0.134, 1)
    box(detail, cream, 0, depth + 0.084, z, 2 * width * 0.792, 0.033, ski ? 0.08 : 0.07)
  }
  for (const side of [-1, 1])
    box(
      detail,
      cream,
      width * 0.31 * side,
      depth + 0.004,
      -half * 0.52,
      width * 0.12,
      0.015,
      half * 0.221,
    ).rotation.y = side * 0.21
  kit.pack(detail)
  return g
}

function sled(kit: ModelKit, root: T.Object3D, color: number) {
  const g = group(root)
  for (const side of [-1, 1]) {
    box(g, ink, side * 0.272, 0.057, 0, 0.079, 0.106, 1.824)
    box(g, 0xf09445, side * 0.266, 0.133, 0, 0.058, 0.11, 1.762)
    box(g, color, side * 0.3, 0.141, -0.99, 0.06, 0.131, 0.258).rotation.x = 0.544
    box(g, ink, side * 0.3, 0.255, -1.184, 0.067, 0.144, 0.225).rotation.x = 0.66
    ball(g, sunny, side * 0.272, 0.272, -1.215, 0.042)
  }
  for (let j = 0; j < 5; j++)
    box(g, 0xbf693f + 0x030600 * (j % 2), (j - 2) * 0.139, 0.223, 0, 0.133, 0.077, 1.953)
  box(g, color, 0, 0.274, -1.048, 0.694, 0.084, 0.247).rotation.x = 0.5
  box(g, ink, 0, 0.413, -1.173, 0.717, 0.079, 0.245).rotation.x = 0.891
  box(g, color, 0, 0.265, 0.432, 0.6, 0.128, 0.72, 1)
  return kit.pack(g)
}
function canopy(kit: ModelKit, root: T.Object3D, c: number) {
  const g = group(root)
  const fabric = group(g)
  for (let j = 0; j < 25; j++) {
    const a = (j - 12) * 0.083
    const cell = group(fabric, 5.55 * sin(a), 5.55 * cos(a), 0.14 - a * a * 0.894)
    cell.rotation.z = -a
    const color = j === 3 || j === 21 ? cream : j < 3 || j > 21 ? ink : j % 4 === 0 ? sunny : c
    const d = 2.43 - 0.95 * a * a
    box(cell, color, 0, 0, 0, 0.494, 0.308, d, 1)
    box(cell, ink, 0, -0.049, -d * 0.497, 0.412, 0.104, 0.074)
    if (j % 4 === 0 && j !== 12) line(fabric, ink, [0.39 * Math.sign(a), 1.2, 0], cell.position.toArray(), 0.012)
  }
  kit.pack(fabric)
  return g
}
function standIn(kit: ModelKit, body: T.Object3D, r: Run, c: number) {
  const g = group(body)
  const sit = r.stop === 57 || r.stop === 58
  const h = sit ? 0.357 : 0.847
  box(g, ink, 0, h + 0.295, 0, 0.464, 0.628, 0.352, 1)
  box(g, c, 0, h + 0.413, -0.01, 0.494, 0.438, 0.389, 1)
  box(g, cream, 0, h + 0.357, -0.03, 0.501, 0.091, 0.381)
  ball(g, cream, 0, h + 0.786, 0.041, 0.225, 0.232, 0.222)
  ball(g, ink, 0, h + 0.82, 0.131, 0.232, 0.116, 0.185)
  ball(g, c, 0, h + 0.924, 0, 0.236, 0.169, 0.247)
  for (const side of [-1, 1]) {
    const knee: [number, number, number] = [side * 0.181, h - (sit ? 0.08 : 0.4), sit ? 0.47 : 0.191]
    const foot: [number, number, number] = [side * 0.21, 0.092, sit ? 0.767 : 0]
    line(g, boot, [side * 0.123, h, 0], knee, 0.117)
    line(g, ink, knee, foot, 0.096)
    ball(g, ink, foot[0], foot[1], foot[2] + 0.057, 0.109, 0.101, 0.172)
    const reach = r.stop === 58 ? 0.834 : r.stop === 59 ? 0.45 : 0.056
    const elbow: [number, number, number] = [0.404 * side, h + 0.32 + reach * 0.37, 0.172]
    const hand: [number, number, number] = [
      side * (sit ? 0.358 : 0.657),
      h + 0.207 + reach,
      r.stop === 54 ? 0.493 : 0.233,
    ]
    line(g, c, [side * 0.178, h + 0.498, 0], elbow, 0.094)
    line(g, ink, elbow, hand, 0.071)
    ball(g, boot, ...hand, 0.09)
  }
  return kit.pack(g)
}

class Cast {
  private crew = new CrewMotion()
  private b: Record<string, T.Object3D> = {}
  private model: T.Object3D
  private bones = new Set<T.Skeleton>()
  private contact?: RiderContact
  private left = new Boot()
  private right = new Boot()
  private index: number
  constructor(kit: ModelKit, body: T.Group, r: Run, f: RiderFrame, i: number, focus: boolean) {
    this.index = i
    const a = f.actors?.[i]
    if (!a?.j.head) {
      this.model = standIn(kit, body, r, colorOf(i))
      return
    }
    const model = (this.model = clone(a.model))
    model.visible = true
    model.rotation.set(0, 0, 0)
    model.position.set(0, 0, 0)
    model.traverse((o) => {
      if (o instanceof T.Bone) this.b[o.name.replaceAll('.', '')] = o
      if (o instanceof T.SkinnedMesh) {
        o.frustumCulled = false
        this.bones.add(o.skeleton)
        // Remote riders keep their own outfits and skinning. Use the same
        // per-bone simplifier as the kart arena, only on the private clone.
        if (!focus) {
          const far = drivingRig(o.geometry, f.low)
          if (far !== o.geometry) o.geometry = kit.keep(far)
        }
      }
    })
    body.add(model)
    if (r.stop <= 56) this.contact = new RiderContact(model, this.b)
  }
  draw(
    r: Run,
    t: number,
    lean: number,
    move: number,
    jump: number,
    finish: number,
    boards: T.Group[],
    poles: T.Group[],
    handle?: T.Group,
    pose?: ReturnType<typeof snowPose>,
    load = 0,
    direction = -1,
    twist = 0,
    harness = 0,
    standing = 0,
  ) {
    const b = this.b,
      model = this.model
    if (!b.head) return
    const sideOn = r.stop === 53 || r.stop === 56,
      skis = r.stop === 55,
      tow = r.stop === 54
    const sit = r.stop === 57 || r.stop === 58,
      wing = r.stop === 59
    this.crew.pose(b, model, this.index, t, sit ? 'sit' : 'idle', lean, 0, 0)
    const crouch = pose?.crouch ?? 0
    const grip = pose?.grip ?? 0
    const spread = pose?.splay ?? 0
    b.spine01.rotation.x += 0.17 * crouch + (skis ? 1.16 : 1.252) * grip
    if (tow) b.spine01.rotation.x += 1.51 * move + load * 0.22
    b.chest.rotation.x = wing
      ? 0.025
      : skis
        ? 0.39 + move * 0.123
        : sit
          ? 0.151
          : 0.183 + jump * 0.16 + (tow ? 0.32 * move : 0)
    b.chest.rotation.x += 0.32 * crouch + (skis ? 0.094 : 0.268) * grip
    b.chest.rotation.z = lean * (sideOn ? 0.09 : 0.185)
    b.chest.rotation.y =
      (sideOn ? -0.52 : -lean * 0.172) * (1 - grip) + (pose?.twist ?? 0) * (1 - 1.38 * grip)
    b.head.rotation.y = (sideOn ? -0.847 : -lean * 0.354) * (1 - grip)
    b.head.rotation.x = wing ? -0.722 * (1 - harness) : -b.chest.rotation.x * 0.743 - grip * 0.43
    if (r.stop === 53) {
      // Lead with the shoulders while the back knee loads the rail.
      // Keep the gaze down the line and the hips over the planted feet.
      b.spine01.rotation.x += 0.145 + 0.34 * load + 0.117 * move
      b.chest.rotation.x += 0.085 + 0.18 * load
      b.chest.rotation.y = -0.58 + 0.21 * lean + 0.33 * direction * move
      b.chest.rotation.z = 0.097 - 0.151 * move + 0.092 * load
      b.head.rotation.y = -0.82 - 0.26 * direction * move
      b.head.rotation.x = -0.207 - load * 0.29
    } else if (tow) {
      b.chest.rotation.x += load * 0.148
      b.head.rotation.x -= 0.217 * load
      b.chest.rotation.y -= twist * 0.618
      b.head.rotation.y -= twist * 0.275
    }
    for (const [side, s] of [
      ['L', 1],
      ['R', -1],
    ] as const) {
      const upper = b['upper_arm' + side],
        lower = b['forearm' + side]
      if (wing) {
        upper.rotation.set(0.072 - harness * 1.57, 0, s * (1.327 - 0.824 * harness))
        lower.rotation.set(0.012 - 1.183 * harness, 0, s * 0.134 * (1 - harness))
        b['thigh' + side].rotation.z = s * 0.271 * (1 - harness)
      } else if (r.stop === 58) {
        upper.rotation.set(-1.495, 0, s * 0.503)
        lower.rotation.x = -1.203 + s * lean * 0.306
        b['thigh' + side].rotation.x *= 1 - standing
        b['thigh' + side].rotation.z *= 1 - standing
        b['shin' + side].rotation.x *= 1 - standing
        b['foot' + side].rotation.x *= 1 - standing
      } else if (tow) {
        const reach = s * direction < 0 ? move : 0
        upper.rotation.set(-1.16 + reach * 1.341, 0, s * (0.012 + 0.432 * reach))
        lower.rotation.set(-0.671 + reach * 0.519, 0, -s * 0.132)
      } else if (skis) {
        upper.rotation.set(-0.344 + move * 0.961 + s * lean * 0.18, 0, s * 0.384)
        lower.rotation.x = -0.826
      } else if (r.stop === 53) {
        const wind = lean * 0.36 + direction * move * 0.59
        upper.rotation.set(
          -0.32 - 0.36 * s + s * wind - 0.19 * load,
          0,
          s * (1.086 - 0.296 * load - 0.216 * s + wind * s * 0.56),
        )
        lower.rotation.set(-0.324 - 0.312 * load + 0.16 * s, 0, 0.118 * s)
      } else if (!sit) {
        upper.rotation.set(-0.533 + move * s * 0.609, 0, s * (1.13 + lean * 0.37 * s - 0.59 * jump))
        lower.rotation.x = -0.231 - move * 0.54
      } else {
        // Pull one cord into the turn and draw both arms back on a kick.
        const pull = move * 0.42 - s * lean * 0.255
        upper.rotation.set(-0.878 + pull, 0, s * 0.118)
        lower.rotation.set(-0.665 - pull * 0.36, 0, -s * 0.102)
        b['thigh' + side].rotation.set(-1.494 - 0.154 * move, 0, s * 0.132)
        b['shin' + side].rotation.x = 0.244 - 0.182 * move
        b['foot' + side].rotation.x = 0.381 - 0.122 * move
      }
      if (pose) {
        upper.rotation.z += 1.21 * s * spread + 0.32 * s * pose.impact
        upper.rotation.x -= spread * move
        upper.rotation.z += s * pose.fall
      }
      if (finish && !wing) upper.rotation.z += s * finish * 1.22
    }
    if (this.contact) {
      const { contact, left, right } = this
      if (skis) {
        for (let j = 0; j < 2; j++) {
          const ski = boards[j],
            foot = j ? right : left
          foot.sole.set(0, 0.079, 0).applyQuaternion(ski.quaternion).add(ski.position)
          foot.rotation.set(0, 1, 0, 0).premultiply(ski.quaternion)
        }
      } else if (tow) {
        left.set(-0.293, 0.17, 0, PI + 0.24)
        right.set(0.293, 0.17, 0, PI - 0.24)
      } else {
        const surf = r.stop === 53
        const y = surf ? 0.125 : 0.169,
          z = surf ? 0.367 : 0.293
        left.set(0, y, z, -PI * 0.5 + 0.246)
        right.set(0, y, -z, -PI * 0.5 - 0.32)
      }
      const normal = (skis ? 0.23 : 0.17) + 0.174 * lean ** 2 + 0.161 * jump + (pose ? 0 : move * 0.167)
      const bend =
        normal * (1 - 0.7 * spread) +
        0.69 * crouch +
        0.24 * grip +
        (tow ? 0.05 + 0.51 * move + 0.39 * load : r.stop === 53 ? 0.115 + 0.42 * load : 0)
      const reach = (pose?.side ?? 0) * grip
      const weight = skis
        ? lean * 0.22 * (1 - grip) + 0.365 * max(0, -reach)
        : -reach * 0.196 - (pose?.tilt ?? 0) * 0.09
      const shift =
        r.stop === 53 ? -0.159 + 0.33 * load - 0.124 * move : tow ? -lean * 0.108 * (1 - move) : weight
      contact.plant(left, right, bend, shift, !skis && reach < 0 ? -reach * 0.166 : 0)
      if (pose?.grip) {
        const hand = pose.side > 0 ? 'L' : 'R'
        if (skis) contact.grip(hand, -0.17, 0.094, -0.284, pose.grip)
        else contact.grip(hand, pose.side > 0 ? -0.15 : 0.15, 0.075, 0.04 * pose.side, pose.grip)
      }
      if (skis) {
        contact.pole('L', poles[0])
        contact.pole('R', poles[1])
      }
      if (handle) contact.tow(handle, move, direction)
    } else if (sit) model.position.y = r.stop === 57 ? -0.739 : -0.558 * (1 - standing) ** 2
  }
  hip(frame: T.Group, side: number, target: T.Vector3) {
    const hip = this.b.pelvis
    if (!hip) return target.set(side * 0.12, 0.54, 0)
    return frame.worldToLocal(hip.localToWorld(target.set(-0.121 * side, 0, 0.007)))
  }
  palm(frame: T.Group, side: number, target: T.Vector3) {
    const wrist = this.b[side < 0 ? 'handL' : 'handR']
    if (!wrist) return target.set(side * 0.299, 0.593, -0.082)
    return frame.worldToLocal(wrist.localToWorld(target.set(side * 0.01, -0.08, 0.009)))
  }
  dispose() {
    this.bones.forEach((b) => b.dispose())
  }
}

export class Athlete {
  root: T.Group
  private yaw: T.Group
  private body: T.Group
  private boards: T.Group[] = []
  private cast: Cast
  private chute?: T.Group
  private shadow?: T.Mesh
  private bar?: T.Group
  private poles: T.Group[] = []
  private wing?: T.Group
  private boots?: T.Group
  private shins: { side: number; ankle: T.Vector3; mesh: T.Mesh }[] = []
  private cords: { side: number; anchor: T.Vector3; mesh: T.Mesh; hip?: boolean }[] = []
  private contact = new T.Vector3()
  private end = new T.Vector3()
  readonly hand = new T.Vector3()
  readonly tag = new T.Vector3()
  constructor(
    kit: ModelKit,
    scene: T.Scene,
    private r: Run,
    f: RiderFrame,
    i: number,
    focus: boolean,
  ) {
    const c = colorOf(i)
    this.root = group(scene)
    this.yaw = group(this.root)
    this.body = group(this.yaw)
    this.cast = new Cast(kit, this.body, r, f, i, focus)
    if (r.stop === 57) {
      this.boards.push(sled(kit, this.yaw, c))
      const boots = (this.boots = group(this.yaw))
      for (const side of [-1, 1]) {
        const mesh = tube(this.yaw, cream, 0, 0, 0, 0.017, 1)
        mesh.name = side < 0 ? 'reinL' : 'reinR'
        this.cords.push({ side, mesh, anchor: new T.Vector3(side * 0.272, 0.272, -1.215) })
        const x = 0.168 * side
        line(boots, 0x25334a, [side * 0.176, 0.318, 0.037], [x, 0.378, -0.59], 0.113)
        tube(boots, ink, x, 0.388, -0.505, 0.114, 0.136).rotation.x = PI * 0.529
        box(boots, boot, x, 0.466, -0.662, 0.225, 0.371, 0.224, 1).rotation.x = -0.305
        box(boots, 0x965034, x, 0.587, -0.709, 0.223, 0.171, 0.175, 1).rotation.x = -0.312
        box(boots, cream, x, 0.538, -0.564, 0.163, 0.03, 0.062)
        box(boots, cream, x, 0.494, -0.571, 0.157, 0.025, 0.057)
        box(boots, boot, x, 0.473, -0.791, 0.242, 0.41, 0.052, 1).rotation.x = -0.27
      }
      kit.pack(boots)
    } else if (r.stop === 55) {
      for (const s of [-1, 1]) {
        const ski = plank(kit, this.yaw, r, c)
        ski.name = s < 0 ? 'skiL' : 'skiR'
        ski.position.set(s * 0.216, 0, -0.074)
        this.boards.push(ski)
        const pole = group(this.yaw, s * 0.496, 1.014, -0.352)
        pole.name = s < 0 ? 'poleL' : 'poleR'
        tube(pole, ink, 0, -0.52, 0, 0.02, 1.421)
        tube(pole, cream, 0, -0.51, 0, 0.021, 0.71)
        tube(pole, sunny, 0, -1.122, 0, 0.101, 0.031)
        tube(pole, boot, 0, 0.061, 0, 0.048, 0.241)
        this.poles.push(kit.pack(pole))
      }
    } else if (!flight(r)) {
      const board = plank(kit, this.yaw, r, c)
      board.name = 'board'
      this.boards.push(board)
      if (r.stop === 54) {
        board.rotation.y = PI * 0.5
        const boots = (this.boots = group(this.yaw))
        for (const side of [-1, 1]) {
          const foot = group(boots, 0.293 * side, 0.17, 0)
          foot.rotation.y = -0.24 * side
          ball(foot, boot, 0, 0.046, -0.018, 0.078, 0.071, 0.154)
          line(foot, 0x173446, [0, 0.053, 0.072], [0, 0.207, 0.101], 0.077)
          line(foot, c, [0, 0.16, 0.089], [0, 0.195, 0.101], 0.079)
          const ankle = new T.Vector3(0, 0.19, 0.101).applyQuaternion(foot.quaternion).add(foot.position)
          const leg = tube(this.yaw, 0x173446, 0, 0, 0, 0.068, 1, 1.21)
          leg.name = side < 0 ? 'Left shin' : 'Right shin'
          this.shins.push({ side, ankle, mesh: leg })
        }
        kit.pack(boots)
        this.bar = group(this.yaw)
        this.bar.name = 'towBar'
        line(this.bar, ink, [-0.396, 0, 0], [0.396, 0, 0], 0.04)
        for (const s of [-1, 1]) {
          line(this.bar, sunny, [s * 0.378, 0, 0], [0, 0, -0.296], 0.018)
          box(this.bar, coral, s * 0.387, 0, 0, 0.071, 0.129, 0.119)
        }
        kit.pack(this.bar)
      }
    } else {
      this.chute = canopy(kit, this.root, c)
      for (const side of [-1, 1]) {
        const riser = tube(this.yaw, ink, 0, 0, 0, 0.039, 1)
        riser.name = side < 0 ? 'riserL' : 'riserR'
        this.cords.push({ side, mesh: riser, anchor: new T.Vector3(side * 0.39, 1.2, 0), hip: true })
        const brake = tube(this.yaw, sunny, 0, 0, 0, 0.017, 1)
        brake.name = side < 0 ? 'brakeL' : 'brakeR'
        this.cords.push({ side, mesh: brake, anchor: new T.Vector3(side * 3.27, 4.384, 0.65) })
      }
      if (r.stop === 59) {
        const wing = (this.wing = group(this.body))
        for (const sign of [-1, 1]) {
          const shape = new T.Shape()
          shape.moveTo(sign * 0.151, 0.57)
          shape.lineTo(sign * 0.913, 1.398)
          shape.lineTo(sign * 0.216, 1.521)
          shape.closePath()
          const mesh = kit.mesh(
            wing,
            new T.ShapeGeometry(shape),
            new T.MeshStandardMaterial({ color: c, side: T.DoubleSide }),
          )
          mesh.position.z = -0.06
          line(wing, ice, [sign * 0.151, 0.569, -0.07], [sign * 0.914, 1.398, -0.07], 0.027)
        }
        box(this.body, boot, 0, 1.195, -0.18, 0.329, 0.632, 0.167, 1)
        box(this.body, sunny, 0, 1.174, -0.27, 0.231, 0.072, 0.032)
      }
    }
    if (!flight(r) && !water(r)) this.shadow = shade(scene, 0, 0, 0.716, 1.14)
  }
  draw(p: Rider, time: number, first: boolean, show: boolean, reduced: boolean) {
    const r = this.r,
      t = time * 0.001
    const travel = clamp(p.vx / r.steer)
    const lean = p.edge === undefined ? travel : travel * 0.66 + p.edge * 0.34
    const move =
      r.stop === 54 ? wakeGrab(r, p, time) : sin(PI * curve((time - p.move) / (r.stop === 59 ? 796 : 671)))
    const coast = deployment(r, p)
    const standing = flight(r) ? standUp(r, p) : 0
    const active = time >= r.start
    const length = water(r) ? waterTime(r, p) : jumpLength(r, p)
    const pose = r.stop === 55 || r.stop === 56 ? snowPose(r, p, time, first, reduced) : undefined
    const onRail = railRide(p.park) && time - p.jump < length
    const jump = jumps(r) || r.stop === 55 || r.stop === 53 ? sin(PI * clamp((time - p.jump) / length, 0, 1)) : 0
    const finish = p.finish ? curve((time - p.finish) / 410) : 0
    const turn = -heading(r, p.s)
    const edge = bank(r, p.s, p.x, t)
    // Follow the ramp angle at takeoff. A tall kicker lifts the equipment
    // clear of the lip before the character tucks for the jump.
    const approach = (r.stop === 55 || r.stop === 56) && p.y > 0.05 && time - p.jump > length
    const tow = r.stop === 54,
      surf = r.stop === 53
    const pressure = water(r) ? tension(p, time) : 0
    const landing = water(r) && p.landed !== undefined ? sin(PI * curve((time - p.landed) / 420)) : 0
    const shifty = tow && p.style === 'Shifty'
    const direction = tow && !shifty ? (p.style === 'Tail grab' ? 1 : -1) : (p.line ?? 1)
    const twist = shifty ? move * direction * (reduced ? 0.3 : 1.115) : 0
    const crash = water(r) && p.wipe !== undefined ? curve((time - p.wipe) / 125) * recovery(p, time) : 0
    const incline = grade(r, p.s, p.x, t) + (approach ? 0.22 * Math.sqrt(p.y) : 0)
    const kicker = tow ? (time - p.jump < length ? 1 - curve((time - p.jump) / 276) : curve(p.y / 0.15)) : 0
    const pitch = kicker
      ? T.MathUtils.lerp(incline, wakePitch(p.y + surface(r, p.s, p.x, t)), kicker)
      : incline
    const bankAngle = water(r)
      ? (edge - lean * (tow ? 0.157 : 0.147)) * (1 - kicker) * (1 - jump)
      : -lean * (r.stop === 57 ? 0.096 : r.stop === 55 ? 0.082 : 0.238) + edge * (1 - jump)
    this.root.visible = show
    if (!show) {
      this.shadow && (this.shadow.visible = false)
      return
    }
    this.root.position.copy(
      track(r, p.s, p.x, p.y + (flight(r) ? 0.048 * (1 - standing) : water(r) ? -0.027 + 0.046 * kicker : 0.053), t),
    )
    this.root.rotation.set(flight(r) ? 0 : pitch * (1 - jump * (onRail ? 0 : 0.71)), turn, bankAngle, 'YXZ')
    this.yaw.rotation.y = active ? -lean * 0.358 : 0
    this.yaw.rotation.x =
      jump * 0.198 + (!reduced && time - p.hit < 334 ? 0.114 * sin((time - p.hit) * 0.019) : 0)
    this.yaw.rotation.z = 0
    if (pose) {
      this.yaw.rotation.y += pose.yaw
      this.yaw.rotation.x += pose.tilt
      this.yaw.rotation.z += pose.bank
      // Revolve around the tucked centre of mass, keeping the bindings
      // and model rigidly together during a flip.
      const center = jump * 0.676
      this.yaw.position.set(0, -center, 0).applyQuaternion(this.yaw.quaternion)
      this.yaw.position.y += center
    }
    const body = this.body
    body.visible = !first
    body.position.set(0, r.stop === 53 ? 0.131 : 0.081, 0)
    body.rotation.set(0, PI, 0, 'YXZ')
    if (r.stop === 53 || r.stop === 56) {
      body.rotation.y = -PI * 0.5
      if (r.stop === 53) {
        this.yaw.rotation.y =
          -Math.atan2(p.vx, max(5, p.speed)) - direction * move * (0.329 + 0.215 * (p.flow ?? 0))
        this.yaw.rotation.x += 0.037 + move * 0.083
        if (jump > 0 && !reduced) {
          const spin = curve((time - p.jump) / length)
          this.yaw.rotation.y += first ? 0.34 * sin(spin * tau) : tau * spin
          this.yaw.rotation.z -= 0.31 * jump
        }
        // A board can follow a steep face without leaning the rider all
        // the way down to the water. The IK solver keeps both soles set.
        body.rotation.x = 0.224 * bankAngle - 0.115 * lean
      } else if (onRail && !p.set?.moves.length) {
        this.yaw.rotation.y += jump * 0.803
        this.yaw.rotation.x = move * 0.194
      } else if (!p.set?.moves.length && p.move >= p.jump && p.move >= 0 && !reduced)
        this.yaw.rotation.y += tau * curve((time - p.move) / max(225, p.jump + airTime(r) - p.move))
    } else if (r.stop === 54) {
      this.yaw.rotation.y += (-0.278 + 0.071 * lean) * (1 - kicker)
      this.yaw.rotation.y += twist
      this.yaw.rotation.z = shifty ? -0.182 * twist : direction * move * 0.553
      this.yaw.rotation.x += move * (shifty ? 0.122 : 0.432) + 0.046 * (1 - kicker) * (1 - jump)
      body.rotation.z = bankAngle * 0.31
      this.boots!.visible = first
      for (const shin of this.shins) shin.mesh.visible = first
      // Roll about the lower edge of the board. Running the centre of
      // both bindings at a fixed height lets the inside foot sink on a cut.
      if (jump < 0.14 && p.y < 0.18) {
        const boat = p.s + towLead(r, p.s, p.x, p.y)
        let lift = 0
        for (const z of wakeContact) {
          const v = this.contact.set(0, 0.064 + 0.114 * (z / 0.796) ** 4, z)
          v.applyQuaternion(this.boards[0].quaternion)
            .applyQuaternion(this.yaw.quaternion)
            .applyQuaternion(this.root.quaternion)
            .add(this.root.position)
          const floor = surface(r, -v.z, v.x - bend(r, -v.z), t, v.z + boat)
          lift = max(lift, floor + 0.007 - v.y)
        }
        this.root.position.y += lift
      }
      this.bar!.position.set(0, 1.18 - jump * 0.237, -0.671)
      this.bar!.visible = !first
    } else if (r.stop === 55) {
      if (onRail && !p.set?.moves.length) this.yaw.rotation.y += 0.617 * jump
      // Each ski traces the slope under its own running surface. On a
      // banked turn, a single height at the pelvis buries the downhill edge.
      let lift = 0
      for (const board of this.boards) {
        let clearance = 0
        if (jump < 0.16)
          for (const z of [-0.77, -0.37, 0, 0.37, 0.77]) {
            const v = this.contact.set(board.position.x, 0, board.position.z + z)
            v.applyQuaternion(this.yaw.quaternion)
              .applyQuaternion(this.root.quaternion)
              .add(this.root.position)
            const floor = surface(r, -v.z, v.x - bend(r, -v.z), t)
            clearance = Math.max(clearance, floor + 0.026 - v.y)
          }
        if (!onRail && jump > 0.001) {
          const sign = board.position.x > 0 ? 1 : -1
          board.rotation.y = sign * (-0.17 * jump + 0.61 * (pose?.splay ?? 0))
          board.position.x = sign * (0.216 + 0.259 * (pose?.splay ?? 0))
          board.rotation.x = 0.23 * jump
        } else {
          board.rotation.set(0, 0, 0)
          board.position.x = Math.sign(board.position.x) * 0.216
        }
        board.position.y = clearance * 1.08
        lift += board.position.y * 0.5
      }
      body.position.y += lift
      for (const [j, pole] of this.poles.entries()) {
        pole.visible = !first
        pole.rotation.x = -0.673 + move * 0.383 + lean * (j ? 1 : -1) * 0.162 - (pose?.grip ?? 0) * 1.264
        pole.rotation.z = (j ? 1 : -1) * (0.114 + 0.39 * jump)
        pole.position.y = 1.014 + lift
        pole.position.z = -0.337 + move * 0.771
      }
    } else if (r.stop === 57) {
      const air = clamp((time - p.jump) / sledTime(p), 0, 1)
      const lift = sin(PI * air)
      const slope = air > 0 && air < 1
        ? (0.189 * (1 - 2 * air) - (p.trim ?? 0) * 0.21) * sin(PI * Math.sqrt(air))
        : 0.193 * curve(p.y / 0.92)
      this.root.rotation.x += slope
      this.yaw.rotation.z += lean * lift * 0.21
      this.boots!.visible = first
      this.boots!.position.z = -move * 0.154
      this.boots!.rotation.x = move * 0.131 + lift * 0.116
      body.position.set(lean * 0.084, 0.348, 0.516)
      body.rotation.x = -0.15 + move * 0.24 - lift * 0.149
      body.rotation.z = lean * 0.093
    } else {
      const deploy = r.stop === 58 ? curve((time + 1983) / 1640) : coast
      this.chute!.visible = !first && deploy > 0.023
      this.chute!.scale.set(clamp(deploy * 1.38, 0, 1), deploy, deploy)
      this.chute!.position.y = r.stop === 59 ? (1 - deploy) * 1.61 : 0
      const flare = p.flare === undefined ? 0 : curve((time - p.flare) / 310)
      this.chute!.rotation.z = -lean * 0.212 - move * 0.082
      this.chute!.rotation.x = clamp(0.021 * p.vy, -0.2, 0.2) - 0.173 * flare
      if (r.stop === 59) {
        body.rotation.x = (1.806 - clamp(p.vy * 0.032, -0.27, 0.27)) * (1 - coast)
        body.position.set(0, 0.223 * (1 - coast), 0.958 * (1 - coast))
        if (!reduced) this.yaw.rotation.z = tau * curve((time - p.move) / 796)
        this.wing!.scale.x = 1 - 0.79 * curve(coast / 0.72)
        this.wing!.visible = coast < 0.72
      } else body.position.y *= 1 - standing
    }
    if (crash) {
      this.root.position.y -= 0.292 * crash
      this.yaw.rotation.z += crash * (reduced ? 0.205 : 1.075) * Math.sign(p.vx)
    }
    if (body.visible)
      this.cast.draw(
        r,
        t,
        lean,
        shifty ? 0 : move,
        jump,
        finish,
        this.boards,
        this.poles,
        this.bar,
        pose,
        pressure * (1 - jump) + 0.663 * landing + 0.36 * Math.abs(twist) + crash * 0.68,
        direction,
        twist,
        coast,
        standing,
      )
    for (const { mesh, side, anchor, hip } of this.cords) {
      mesh.visible = !first && (!this.chute || this.chute.visible)
      if (!mesh.visible) continue
      const point = hip ? this.cast.hip(this.yaw, side, this.contact) : this.cast.palm(this.yaw, side, this.contact)
      const end = this.chute ? this.yaw.worldToLocal(this.chute.localToWorld(this.end.copy(anchor))) : anchor
      mesh.position.lerpVectors(end, point, 0.5)
      mesh.scale.y = point.distanceTo(end)
      mesh.quaternion.setFromUnitVectors(up, point.sub(end).normalize())
    }
    if (this.bar) this.bar.localToWorld(this.hand.set(0, 0, -0.296))
    if (this.shadow) {
      this.shadow.visible = show
      this.shadow.position.copy(track(r, p.s, p.x, 0.074, t))
      const q = clamp(1 - p.y * 0.153, 0.37, 1)
      this.shadow.scale.set(0.94 * q, 1.36 * q, 1)
      this.shadow.rotation.set(-PI * 0.5 + incline, turn, edge, 'YXZ')
    }
    this.tag.copy(this.root.position)
    this.tag.y += flight(r) ? 1.687 : 2.254
  }
  // The ankles turn with the bindings, the knees stay beneath the
  // camera. Fixing both to the board makes a shifty rotate the legs
  // sideways through the hands.
  fitKnees(camera: T.Camera) {
    for (const { mesh, ankle, side } of this.shins) {
      if (!mesh.visible) continue
      const knee = this.contact.set(side * 0.232, -0.589, -0.079)
      this.yaw.worldToLocal(camera.localToWorld(knee))
      mesh.position.lerpVectors(ankle, knee, 0.5)
      mesh.scale.y = ankle.distanceTo(knee)
      mesh.quaternion.setFromUnitVectors(up, knee.sub(ankle).normalize())
    }
  }
  hide() {
    this.root.visible = false
    if (this.shadow) this.shadow.visible = false
  }
  dispose() {
    this.cast.dispose()
  }
}

function glove(kit: ModelKit, g: T.Group, r: Run, sign: number, c: number) {
  const flesh = boot
  // A sleeve tapers into a wrist strap, a padded palm and bent fingers.
  line(g, c, [sign * 0.202, -0.44, 0.303], [sign * 0.05, -0.09, 0.061], 0.143)
  ball(g, ink, sign * 0.032, -0.075, 0.05, 0.132, 0.103, 0.129)
  ball(g, cream, sign * 0.021, -0.061, 0.039, 0.128, 0.075, 0.126)
  box(g, flesh, 0, 0.046, 0, 0.181, 0.201, 0.158, 1)
  box(g, c, sign * 0.029, 0.04, 0.069, 0.146, 0.163, 0.048, 1)
  box(g, cream, sign * 0.033, 0.037, 0.102, 0.103, 0.028, 0.018)
  box(g, ink, sign * 0.033, 0.087, 0.094, 0.105, 0.025, 0.019)
  const open = r.stop === 59 || r.stop === 56
  if (!open) {
    for (let j = 0; j < 4; j++) {
      const y = -0.011 + 0.045 * j
      box(g, flesh, -sign * 0.049, y, -0.073, 0.178, 0.052, 0.099, 1)
      box(g, flesh, -sign * 0.112, y, -0.018, 0.074, 0.051, 0.097, 1)
    }
    line(g, flesh, [-sign * 0.056, 0.142, 0.036], [-sign * 0.158, 0.085, 0.019], 0.049)
  } else {
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.49) * 0.047,
        h = 0.142 - 0.031 * Math.abs(1 - j)
      line(g, flesh, [x, 0.085, 0], [x * 1.39, 0.105 + h, -0.039], 0.026)
      ball(g, flesh, x * 1.39, 0.105 + h, -0.039, 0.026)
    }
    line(g, flesh, [-sign * 0.059, 0.036, 0.021], [-sign * 0.153, 0.118, 0.039], 0.04)
  }
  if (r.stop === 55) {
    tube(g, ink, -sign * 0.091, 0.063, -0.04, 0.038, 0.369)
    tube(g, sunny, -sign * 0.091, 0.248, -0.04, 0.052, 0.048)
    line(g, ice, [-sign * 0.091, -0.038, -0.04], [-sign * 0.13, -0.921, 0.171], 0.021)
    tube(g, sunny, -sign * 0.107, -0.262, 0.011, 0.034, 0.204)
  }
  if (r.stop === 58) {
    line(g, ink, [-sign * 0.094, -0.049, -0.061], [sign * 0.021, 3.35, -0.163], 0.025)
    line(g, c, [-sign * 0.11, -0.067, -0.073], [sign * 0.107, 3.27, -0.129], 0.014)
    line(g, sunny, [-sign * 0.092, 0.076, -0.078], [sign * 0.136, 0.286, -0.118], 0.012)
    line(g, ink, [sign * 0.136, 0.286, -0.118], [sign * 0.274, 3.36, -0.112], 0.008)
    box(g, cream, -sign * 0.078, 0.251, -0.079, 0.086, 0.119, 0.067)
    box(g, ink, -sign * 0.078, 0.251, -0.038, 0.052, 0.059, 0.019)
  }
  if (r.stop === 57) {
    line(g, 0xc17b45, [-sign * 0.091, 0.112, -0.07], [-sign * 0.127, -0.708, -0.888], 0.028)
    line(g, sunny, [-sign * 0.091, 0.116, -0.076], [sign * 0.014, -0.236, -0.31], 0.018)
  }
  if (r.stop === 59) {
    const shape = new T.Shape()
    shape.moveTo(sign * 0.026, -0.076)
    shape.lineTo(sign * 0.181, -0.558)
    shape.lineTo(-sign * 0.231, -0.609)
    shape.closePath()
    const fabric = kit.mesh(
      g,
      new T.ShapeGeometry(shape),
      new T.MeshStandardMaterial({ color: c, side: T.DoubleSide }),
    )
    fabric.position.z = -0.126
    line(g, cream, [sign * 0.019, -0.106, -0.133], [-sign * 0.209, -0.615, -0.133], 0.016)
  }
  kit.pack(g)
}

/** Dedicated near geometry keeps gloves crisp on narrow phone FOVs and
 * stops skis and sleeves clipping through a gate on a hard turn. */
export class Equipment {
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(68, 1, 0.01, 4)
  private hands: T.Group[] = []
  private brakeLines: T.Group[] = []
  private palms: Hand[] = []
  private elbow = new T.Vector3()
  private handle?: T.Group
  constructor(
    kit: ModelKit,
    private r: Run,
    index: number,
    style = '',
  ) {
    const c = colorOf(index)
    this.scene.add(new T.HemisphereLight(0xffffff, 0x86a0bc, 1.53))
    const sun = new T.DirectionalLight(0xffedd4, 2.65)
    sun.position.set(-3, 5, 1)
    this.scene.add(sun)
    const paint = water(r) ? kit.keep(new T.MeshStandardMaterial({
      color: handColor(index, style), vertexColors: true, roughness: 0.72,
    })) : undefined
    for (const sign of [-1, 1]) {
      const g = group(this.scene)
      if (paint) this.palms.push(new Hand(g, paint, sign))
      else glove(kit, g, r, sign, c)
      this.hands.push(g)
      if (r.stop === 59) {
        const riser = group(this.scene)
        glove(kit, riser, runAt(58), sign, c)
        this.brakeLines.push(riser)
      }
    }
    if (r.stop === 54) {
      const g = (this.handle = group(this.scene))
      line(g, boot, [-0.98, 0, 0], [0.98, 0, 0], 0.043)
      for (const sign of [-1, 1]) {
        line(g, coral, [sign * 0.71, 0, 0], [sign * 0.884, 0, 0], 0.052)
        line(g, sunny, [sign * 0.936, 0, 0], [0, 0, -0.584], 0.013)
      }
      kit.pack(g)
    }
  }
  pose(f: MountainFrame, p: Rider, camera: T.Camera, rope: T.Vector3) {
    const r = this.r,
      lean = clamp(p.vx / r.steer),
      t = f.time
    const drift = f.reduced ? 0 : sin(t * 0.0053) * 0.013
    const move = r.stop === 54 ? wakeGrab(r, p, t) : sin(PI * curve((t - p.move) / 624))
    const pose = p.set ? snowPose(r, p, t, true, f.reduced) : null
    const canopy = deployment(r, p)
    const flare = p.flare === undefined ? 0 : curve((t - p.flare) / 301)
    const ratio = (this.camera.aspect = f.w / f.h)
    this.camera.updateProjectionMatrix()
    const size = clamp(ratio * 0.946, 0.486, 1)
    const width = 0.675 * ratio
    const gap = r.stop === 54
      ? Math.min(0.428, width * 0.419)
      : width * (r.stop === 58 ? 0.787 : r.stop === 57 ? 0.687 : 0.806)
    const height =
      (r.stop === 58
        ? -0.186
        : r.stop === 59
          ? -0.344
          : r.stop === 54
            ? -0.318
            : r.stop === 57
              ? -0.355
              : -0.417) + drift
    for (const [j, g] of this.hands.entries()) {
      const sign = j ? 1 : -1
      const shift = lean * sign
      if (water(r)) {
        // The same articulated hands used for driving. Work in palm-size
        // coordinates so the knuckles actually curl around the tow bar.
        const scale = size * 2.112
        const palm = this.palms[j]
        const elbow = this.elbow.set(sign * width * (this.handle ? 0.54 : 1.08), -0.858, -0.322)
        elbow.divideScalar(scale)
        g.scale.setScalar(scale)
        if (this.handle) {
          const grab = p.style !== 'Shifty' && sign === (p.style === 'Tail grab' ? 1 : -1) ? move : 0
          const y = height + 0.077 * size - 0.05 * move
          palm.show(
            (sign * gap * (0.91 + grab * 0.17) - lean * 0.021) / scale,
            (y + 0.039 * scale - 0.381 * grab) / scale,
            (-1 - 0.056 * size + 0.032 * scale + grab * 0.168) / scale,
            -0.092 - 0.684 * grab, sign * 0.112, sign * (0.324 * grab - 0.05),
            0.827 - 0.672 * grab, false, elbow,
          )
        } else {
          const shoulder = sign * (p.line ?? 1) * move
          // Raise the rail-side wrist into the gap above a steering
          // thumb. Short landscape canvases need a little more reach.
          const short = curve((443 - f.h) / 155)
          palm.show(
            (sign * gap * (0.95 - 0.164 * short - 0.16 * shoulder) - lean * size * 0.089) / scale,
            (height + 0.073 + 0.117 * short - shift * 0.112 + 0.079 * shoulder + 0.064 * tension(p, t)) / scale,
            (-1 + 0.104 * shift) / scale,
            0.226 - 0.216 * shift, sign * (0.124 + 0.286 * shoulder), -sign * 0.176 + lean * 0.29,
            0.041 + 0.167 * tension(p, t), false, elbow,
          )
        }
        continue
      }
      const pull = move * (r.stop === 55 ? 0.176 : r.stop === 58 ? 0.124 : 0.05) + 0.146 * flare
      g.position.set(sign * gap - lean * 0.021, height - shift * 0.085 - pull, -1)
      g.rotation.set(
        -0.138 + move * 0.235,
        -sign * 0.26,
        sign * (r.stop === 59 ? -0.708 : 0.248) - lean * 0.145,
        'YXZ',
      )
      if (pose && pose.side === sign) {
        g.position.x -= pose.grip * sign * gap * 0.34
        g.position.y -= pose.grip * 0.23
        g.rotation.z += pose.grip * sign * 0.38
      }
      g.scale.setScalar(size)
      const riser = this.brakeLines[j]
      if (riser) {
        // Reach below the field of view to release the wing grips,
        // then lift the brake toggles as the canopy fills.
        const reach = f.reduced ? 0 : sin(PI * canopy) ** 2
        g.position.y += canopy * 0.163 - reach * 0.694
        g.visible = canopy < 0.49
        riser.visible = !g.visible
        riser.position.copy(g.position)
        riser.rotation.set(-0.139, -0.26 * sign, 0.248 * sign - lean * 0.145, 'YXZ')
        riser.scale.copy(g.scale)
      }
    }
    if (this.handle) {
      this.handle.position.set(-0.021 * lean, height + 0.077 * size - 0.05 * move, -1 - 0.056 * size)
      this.handle.scale.set(gap * 1.36, size, size)
      // Match the world rope to the visible eye-space handle even when
      // the camera banks and when a phone has a very narrow viewport.
      this.handle.localToWorld(rope.set(0, 0, -0.584))
      rope.project(this.camera).unproject(camera).sub(camera.position).setLength(1.42).add(camera.position)
    }
  }
  draw(f: MountainFrame) {
    const gl = f.gl
    const restore = gl.autoClear
    gl.autoClear = false
    gl.clearDepth()
    gl.render(this.scene, this.camera)
    gl.autoClear = restore
  }
}
