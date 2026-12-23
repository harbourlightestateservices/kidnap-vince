import * as T from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { Actor } from '../actors'
import { ball, box, group, line, shade } from '../art'
import { freeSleeves } from '../stylist-mesh'
import { colors, wear, type RoomState } from '../../shared/data'
import type { Diver } from '../../shared/festival/dive'
import { distanceFallen, rollTime, tau } from '../../shared/festival/dive-course'
import { bake, cream, gold, ink, navy, release, steel } from './dive-art'
import { flightPose, pitch, type FlightPose } from './dive-flight'

const { sin, cos, PI, max, min } = Math
const { smoothstep, lerp, clamp } = T.MathUtils
const seats = [
  [0, 0.986],
  [-1.267, 0.527],
  [1.267, 0.527],
  [-1.217, -3.24],
  [1.217, -3.24],
  [0.423, -4.873],
]

function harness(g: T.Group, accent: number, w: number) {
  box(g, ink, 0, -0.064, -w, 0.422, 0.513, 0.197, 1)
  box(g, accent, 0, -0.035, -w - 0.096, 0.381, 0.381, 0.117, 1)
  box(g, cream, 0, 0.097, -w - 0.156, 0.333, 0.033, 0.011)
  for (const d of [-1, 1]) {
    box(g, navy, 0.173 * d, 0.112, 0, 0.062, 0.06, 2 * w, 1)
    line(g, ink, [0.176 * d, 0.115, 0.123], [0.123 * d, -0.305, 0.171], 0.035)
    line(g, ink, [0.151 * d, -0.299, -w + 0.038], [0.161 * d, -0.319, 0.119], 0.03)
    box(g, gold, 0.146 * d, -0.137, 0.176, 0.077, 0.058, 0.043, 1)
    box(g, cream, 0.057 * d, -0.004, -w - 0.16, 0.154, 0.045, 0.024).rotation.z = -d * 0.571
  }
  box(g, ink, 0, -0.164, 0.154, 0.303, 0.031, 0.042)
  box(g, steel, 0, -0.163, 0.174, 0.067, 0.059, 0.035)
  return bake(g)
}
function fallback(g: T.Group, c: number) {
  const proxy = group(g)
  ball(proxy, c, 0, 1.23, 0, 0.213, 0.351, 0.173)
  ball(proxy, cream, 0, 1.664, 0, 0.172, 0.192, 0.166)
  box(proxy, ink, 0, 1.693, 0.122, 0.283, 0.093, 0.113, 1)
  for (const d of [-1, 1]) {
    line(proxy, navy, [d * 0.094, 1, 0], [d * 0.185, 0.329, -0.284], 0.089)
    line(proxy, c, [d * 0.185, 1.401, 0], [d * 0.741, 1.566, 0.034], 0.058)
  }
  bake(proxy)
  return group(g, 0, 1.349, 0.017)
}

type Bones = Record<string, T.Object3D>
interface Pose {
  time: number
  jump: number
  seat: number
  tucked: number
  openness: number
  flying: number
  down: number
  roll: number
  tilt: number
}
function pose(b: Bones, p: Pose) {
  const { time: t, jump: u, seat, tucked: c, openness: q, flying: f, down: d, roll, tilt } = p
  const ready = 1 - smoothstep(u, 0, 0.279)
  const wave = sin(t * 0.0054),
    land = 1 - f
  const step = sin(11.21 * u) * smoothstep(u, 0, 0.094) * (1 - smoothstep(u, 0.27, 0.497)) * land
  const fall = 1 - smoothstep(u, 0.655, 1.236)
  const twist = 0.137 * tilt + 0.091 * wave * land
  b.spine01.rotation.set(0.046 + 0.293 * c - 0.16 * f + 0.07 * q, twist * 0.28, -0.103 * tilt)
  b.spine02.rotation.set(0.121 * c - 0.032 * f, 0.05 * step, 0)
  b.chest.rotation.set(0.196 * c - 0.073 * f - 0.041 * q, twist, step * 0.043 + 0.047 * wave)
  b.head.rotation.set(
    0.051 * wave - 0.545 * f - 0.068 * q - 0.189 * c,
    -twist + 0.124 * cos(t * 0.0031),
    -0.053 * wave,
  )
  for (const sign of [-1, 1]) {
    const s = sign < 0 ? 'R' : 'L'
    const arm = b['upper_arm' + s],
      fore = b['forearm' + s]
    const knee = sin(0.0077 * t + sign * 1.321)
    const drum = sin(t * 0.008 + sign * 2)
    const swing = step * sign
    const cheer = ready * ((seat === 2 && sign < 0) || (seat === 3 && sign > 0) ? 1 : 0)
    const brace = ready * (seat % 3 === 0 || seat === 1 ? 1 : 0)
    let reach = 0.013 + 0.449 * swing + 0.459 * c - 0.33 * brace - 0.127 * cheer
    let spread = 0.063 + 0.04 * wave + cheer * (0.878 + 0.114 * drum) + brace * 0.051
    let elbow = -0.166 - 0.46 * c - 0.375 * step * step - brace * (1.329 + 0.166 * knee)
    let wrist = 0.045 + cheer * (1.59 + 0.274 * drum) - brace * 0.293
    let thigh = -0.581 * c - 0.608 * swing
    let shin = 1.041 * c + 0.654 * max(0, swing)
    if (f > 0) {
      const tuck = 0.41 * roll
      reach = lerp(reach, 0.073 + 0.12 * drum, f)
      spread = lerp(spread, 1.196 + 0.123 * drum - 0.194 * sign * tilt - tuck, f)
      elbow = lerp(elbow, 0.11 + 0.16 * knee - 0.552 * tuck, f)
      wrist = lerp(wrist, 0.745 + 0.254 * wave, f)
      thigh = lerp(thigh, 0.141 + 0.087 * knee - 0.335 * fall * sign - 0.331 * roll, f)
      shin = lerp(shin, 0.534 + 0.127 * drum + 0.468 * fall + 0.628 * roll, f)
    }
    if (q > 0) {
      reach = lerp(reach, -0.12 - 0.077 * sign * drum, q)
      spread = lerp(spread, 1.556 + 0.088 * wave, q)
      elbow = lerp(elbow, -0.266 + 0.11 * knee, q)
      wrist = lerp(wrist, 1.496 + 0.064 * wave, q)
      thigh = lerp(thigh, -0.688 + 0.107 * knee, q)
      shin = lerp(shin, 0.869 + 0.185 * drum, q)
    }
    if (d > 0) {
      spread += d * 0.323 * drum
      reach += d * 0.931 * knee
      thigh -= d * 0.541 * wave
      shin += d * 0.127 * drum
    }
    b['clavicle' + s].rotation.z = sign * (0.077 * f + 0.087 * q - 0.016 * swing)
    arm.rotation.set(reach, 0, sign * spread)
    fore.rotation.set(elbow, 0, sign * wrist)
    b['hand' + s].rotation.set(-0.144 * f, 0, 0.148 * sign * f)
    b['thigh' + s].rotation.set(thigh, 0, sign * (0.038 + 0.257 * f + 0.123 * q))
    b['shin' + s].rotation.x = shin
    b['foot' + s].rotation.x =
      lerp(-thigh - shin, 0.182 + 0.134 * wave, max(q, f)) + (seat < 3 ? 0.107 * ready : 0)
  }
}

// Clone bones, never the vertex buffers. The world keeps its own transforms,
// pose and parentage through a raid, a reconnect or a late spectator join.
export class FlyingCast {
  root: T.Group
  torso: T.Group
  twist: T.Group
  private model: T.Group
  private bones: Bones = {}
  private reset: T.SkinnedMesh[] = []
  private shadow: T.Mesh
  private lastRoll = -1
  private facing = 1
  private then = -1
  private position = new T.Vector3()
  readonly color: number
  readonly eye = new T.Vector3()
  constructor(
    scene: T.Object3D,
    actor: Actor | undefined,
    s: RoomState,
    readonly i: number,
  ) {
    this.root = group(scene)
    this.shadow = shade(this.root, 0, 0.04, 0.459, 0.274, -0.988)
    this.torso = group(this.root)
    this.twist = group(this.torso)
    this.model = group(this.twist, 0, -1.007, 0)
    this.color = parseInt(colors[i].slice(1), 16)
    const p = s.players[i]
    let chest: T.Object3D
    if (actor && !actor.missing && actor.j.head) {
      actor.fit(p.gear, s.outfit, p.style)
      const copy = clone(actor.model)
      copy.position.set(0, 0, 0)
      copy.traverse((o) => {
        if (o instanceof T.Bone) this.bones[o.name.replaceAll('.', '')] = o
        if (o.userData.id != null && wear[o.userData.id]?.slot === 'back') o.visible = false
        if (o instanceof T.SkinnedMesh && o.name !== 'Wardrobe') {
          const was = o.geometry.getAttribute('skinWeight')
          freeSleeves(o, true)
          if (was !== o.geometry.getAttribute('skinWeight')) this.reset.push(o)
        }
      })
      this.model.add(copy)
      chest = this.bones.chest
    } else chest = fallback(this.model, this.color)
    harness(group(chest), this.color, p.id === 'Brody' ? 0.218 : 0.168)
  }
  move(
    p: Diver,
    seat: number,
    time: number,
    lag: number,
    deployed: number,
    reduced: boolean,
    view: FlightPose = flightPose(time, p.jump, -1, reduced, 1),
    pilotX = 0,
    pilotZ = 0,
  ) {
    const t = max(0, time)
    const age = p.jump < 0 ? -1 : max(0, (t - p.jump) * 0.001)
    const elapsed = this.then < 0 ? 0 : min(0.118, max(0, (time - this.then) * 0.001))
    const first = this.then < 0
    this.then = time
    const roll = clamp((t - p.roll) / rollTime, 0, 1)
    if (p.roll !== this.lastRoll) {
      this.lastRoll = p.roll
      this.facing = Math.sign(p.vx || 1)
    }
    const tumble = p.out ? smoothstep(t - p.when, 0, 924) : 0
    if (tumble >= 1) {
      this.root.visible = false
      return
    }
    this.root.visible = true
    const step = smoothstep(age, 0.095, 0.461)
    this.shadow.visible = step < 0.32
    this.shadow.rotation.x = -PI * 0.5 + (seat < 3 ? 0.117 : 0)
    const away = smoothstep(age, 0.377, 1.426)
    const drive = view.fly * smoothstep(age, 0.368, 1.634)
    const stand = 1.007
    const bend = smoothstep(age, 0, 0.115) * (1 - smoothstep(age, 0.115, 0.459))
    const hop = 0.643 * sin(PI * clamp((age - 0.289) * 1.209, 0, 1))
    const [x0, z0] = seats[seat]
    const dx = p.x + lag * p.vx - pilotX
    const dz = p.z + lag * p.vz - pilotZ
    // Stagger the other jumpers in depth rather than drawing a flat formation.
    // Offset a close pass to one side to leave a clear sightline to the gate.
    const pass = 1 - smoothstep(Math.hypot(dx, dz), 0.34, 2.07)
    const spread = pass * 1.025 * (dx === 0 ? (seat % 2 ? 1 : -1) : Math.tanh(dx * 4))
    const before = lerp(z0, 2.618, step)
    const lift = view.cabinY - 0.81 * distanceFallen((age - 0.498) * 1000)
    const depth = 4.19 + 0.639 * seat + 0.391 * sin(0.001 * t + this.i * 2.54)
    const px = lerp(x0, dx + spread, drive)
    const pz = lerp(
      view.cabinZ - before - 8.32 * max(0, age - 0.459),
      -depth * cos(pitch) + dz * sin(pitch),
      drive,
    )
    const py = lerp(
      lift + stand - 0.147 * bend + hop + 0.075 - 0.109 * max(0, before),
      -depth * sin(pitch) - dz * cos(pitch),
      drive,
    )
    const bob = reduced ? 0 : 0.112 * sin(0.00388 * t + this.i * 2.15)
    this.position.set(
      px + sin(this.i + 0.3) * tumble * 4.31,
      py + bob * max(0.13, drive) + tumble * 6.312,
      pz + tumble * cos(this.i + 0.3) * 4.31,
    )
    const turn = clamp(p.vx * 0.146, -1, 1),
      forward = clamp(-p.vz * 0.159, -1, 1)
    if (first || reduced || drive < 1) this.root.position.copy(this.position)
    else this.root.position.lerp(this.position, 1 - Math.exp(-24 * elapsed))
    this.root.rotation.order = 'YXZ'
    const glance = (1 - smoothstep(age, 0, 0.487)) * (seat < 3 ? 1 : 0.228)
    this.root.rotation.y = PI + Math.sign(x0) * (1.047 * glance + 0.166 * (1 - drive)) - 0.397 * turn
    this.root.rotation.x = 0
    this.root.rotation.z = 0.082 * turn
    this.torso.rotation.x = (1.729 + 0.082 * forward) * away * (1 - deployed) + (reduced ? 0 : tumble * 5.021)
    this.twist.rotation.y = -0.312 * turn + (reduced ? 0 : tau * roll * this.facing + tumble * 5.174)
    this.root.scale.setScalar(1 - 0.854 * tumble)
    if (this.bones.head)
      pose(this.bones, {
        time: reduced ? 0 : time + this.i * 531,
        jump: age,
        seat,
        tucked: bend,
        openness: deployed,
        flying: away * (1 - deployed),
        down: tumble,
        roll: sin(PI * roll),
        tilt: turn,
      })
    this.eye.copy(this.root.position)
  }
  dispose() {
    for (const mesh of this.reset) freeSleeves(mesh, false)
    release(this.root)
  }
}
