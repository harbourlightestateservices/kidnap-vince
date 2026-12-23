import * as T from 'three'
import { angle, pavement, type Driver, type World } from '../shared/sim'
import { intox } from '../shared/buzz'
import { pool } from '../shared/footing'
import { atWheel, seatHeight, vehicleOf } from '../shared/fleet'
import { StreetAction, envelope } from './street-action'
import { biteWrist, sipWrist } from './stylist-grip'
import type { Actor } from './actors'
import type { TwoBoneIK } from './two-bone-ik'

const { clamp, damp, lerp, smoothstep } = T.MathUtils
const { PI, sin, cos, abs, atan2, hypot, max, min } = Math
const sides = [['L', 1], ['R', -1]] as const
type Side = 'L' | 'R'

// A layer on the existing walk cycle. The world point belongs to the
// simulation. Put all leg, balance and interaction offsets on the mesh.
export class ActionMotion {
  readonly action = new StreetAction()
  private point = new T.Vector3()
  private pole = new T.Vector3()
  private world = new T.Quaternion()
  private wrist = new T.Quaternion()
  private rot = new T.Euler()
  private sway = 0
  private drunk = 0
  private dip = 0
  private brace = 0
  private shoulder = 0
  constructor(private a: Actor, private arms: Record<Side, TwoBoneIK>) {
    let bone: T.Object3D | null = a.j.upper_armL
    while (bone && bone !== a.model) {
      this.shoulder += bone.position.y
      bone = bone.parent
    }
  }

  // Targets in model space, with the pole outside the ribcage. Use the
  // actor's measured shoulder height so the six rigs can share a gesture.
  reach(side: Side, x: number, y: number, z: number, weight: number, pitch: number, roll = 0, yaw = 0) {
    if (weight < 0.001) return
    const { j, model } = this.a
    const joint = j['clavicle' + side]
    joint.worldToLocal(model.localToWorld(this.point.set(x, y, z)))
    this.wrist.copy(joint.getWorldQuaternion(this.world)).invert()
      .multiply(model.getWorldQuaternion(this.world))
      .multiply(this.world.setFromEuler(this.rot.set(pitch, yaw, roll, 'YXZ')))
    this.arms[side].solve(this.point, this.pole.set(side === 'L' ? 0.74 : -0.74, -1, -0.25), weight, this.wrist)
  }

  // Belt and shoulders lag behind the lateral force. One leg catches
  // the weight on the return, while the contact solver plants both shoes.
  balance(w: World, i: number, now: number, dt: number, reset: boolean, reduced: boolean) {
    const b = this.a.j, p = w.people[i]
    const { kind, weight, stroke } = this.action
    const free = !p.swimming && !p.stance && !p.lift && !p.inside && !p.ring && !w.incident && !w.jail
    const buzz = free && !reduced ? intox(p) : 0
    const drift = buzz ? clamp(p.sway ?? 0, -0.9, 0.9) : 0
    this.drunk = reset ? buzz : damp(this.drunk, buzz, 7.6, dt)
    this.sway = reset ? drift : damp(this.sway, drift, 9.6, dt)
    const heavy = kind === 'stumble' ? weight : 0
    const caught = kind === 'stumble' ? stroke : 0
    const lean = this.sway
    const sway = this.drunk
    const t = now * 0.001
    const miss = sway * sway * max(0, sin(t * 3.3 + i)) ** 6
    const lurch = 0.186 * heavy + 0.033 * caught + 0.081 * miss
    this.dip = lurch + 0.061 * abs(lean) + (kind === 'punch' ? 0.064 * (weight - stroke) : 0)
    this.brace = 0.086 * lean + 0.062 * heavy * (i % 2 ? -1 : 1)
    if (kind === 'Dumpster') this.dip += 0.11 * weight
    if (kind === 'pick') this.dip += 0.095 * weight
    if (this.dip < 0.0005 && abs(this.brace) < 0.0005 && sway < 0.001) {
      this.dip = this.brace = 0
      return false
    }
    b.spine01.rotation.x += 0.09 * sway + miss * 0.157 - 0.226 * heavy + 0.119 * caught
    b.spine02.rotation.z += 0.248 * lean - this.brace
    b.chest.rotation.z += 0.263 * lean - 0.1 * heavy
    b.chest.rotation.x += 0.082 * miss - 0.185 * heavy + 0.112 * caught
    b.head.rotation.x += -0.147 * heavy + 0.226 * caught + 0.105 * sway * sin(2.8 * t + i)
    b.head.rotation.z -= 0.194 * lean
    for (const [side, d] of sides) {
      const arm = b['upper_arm' + side].rotation
      arm.z += d * (0.437 * heavy + 0.167 * caught + 0.223 * sway + 0.27 * miss) - 0.38 * lean
      arm.x += 0.125 * sway * sin(t * 4.8 + d) - 0.51 * heavy + d * 0.22 * caught
      b['forearm' + side].rotation.x -= 0.315 * heavy + 0.123 * sway
    }
    return true
  }
  shift() {
    const v = this.a.model.position
    v.x -= this.brace
    v.y -= this.dip
  }

  // The waterline is shared with the jetty steps. Rotate about the hips,
  // then raise the shoulders to the surface. Each arm recovers as the
  // opposite one sweeps down. Keep the head up through the body roll.
  swim(amount: number, drive: number, phase: number) {
    const { j: b, model } = this.a
    const load = sin(phase), kick = sin(phase * 3), h = this.shoulder
    const lean = 0.168 + 0.938 * drive
    model.rotation.x = lerp(model.rotation.x, lean, amount)
    model.position.set(
      0.026 * load * drive * amount,
      lerp(model.position.y, pool.draft - 0.086 + 0.095 * drive - h * cos(lean) + 0.021 * cos(phase * 2), amount),
      lerp(model.position.z, -1.089 * sin(lean), amount),
    )
    b.spine01.rotation.x *= 1 - amount
    b.spine02.rotation.z = lerp(b.spine02.rotation.z, -0.235 * load * drive, amount)
    b.chest.rotation.set(
      lerp(b.chest.rotation.x, -0.044, amount),
      lerp(b.chest.rotation.y, 0.078 * cos(phase), amount),
      lerp(b.chest.rotation.z, -0.11 * load * drive, amount),
    )
    b.head.rotation.x = lerp(b.head.rotation.x, -0.854 * lean + 0.049 * load, amount)
    b.head.rotation.y = lerp(b.head.rotation.y, 0.217 * load * drive, amount)
    b.head.rotation.z = lerp(b.head.rotation.z, 0.14 * load * drive, amount)
    for (const [side, d] of sides) {
      const out = cos(phase) * d, pull = load * d, flutter = kick * d
      const thigh = b['thigh' + side].rotation
      const shin = b['shin' + side].rotation
      const foot = b['foot' + side].rotation
      thigh.set(lerp(thigh.x, lerp(-0.493 + 0.325 * out, -0.171 + 0.232 * flutter, drive), amount),
        thigh.y * (1 - amount), lerp(thigh.z, d * (0.317 - 0.25 * drive), amount))
      shin.set(lerp(shin.x, lerp(0.892 - 0.23 * pull, 0.341 + 0.208 * flutter, drive), amount),
        shin.y * (1 - amount), shin.z * (1 - amount))
      foot.set(lerp(foot.x, 0.52 + 0.22 * drive, amount), foot.y * (1 - amount), foot.z * (1 - amount))
      this.reach(side, d * lerp(0.555 + 0.072 * out, 0.229 + 0.186 * (1 - out * out), drive),
        h + lerp(-0.126 + 0.058 * pull, 0.448 * out, drive),
        lerp(0.279 + 0.137 * pull, 0.048 + 0.303 * pull, drive),
        amount, -1.316 - 1.49 * out * drive, -d * (0.677 - 0.458 * out))
    }
  }
  perform(g: T.Group, p: Driver) {
    const { kind, weight: u, stroke, age } = this.action
    if (kind === 'none' || kind === 'swim' || kind === 'stumble' || !u) return
    const { j: b, model } = this.a
    const h = this.shoulder
    if (kind === 'vault') {
      b.spine01.rotation.x += 0.434 * u
      b.chest.rotation.x += 0.219 * u
      b.head.rotation.x -= 0.405 * u
      b.chest.rotation.y += (0.301 - 0.458 * stroke) * u
      for (const [side, d] of sides) {
        const lead = side === 'L', thigh = b['thigh' + side].rotation, shin = b['shin' + side].rotation
        thigh.set(lerp(thigh.x, lead ? -1.737 : -0.358 + 0.231 * stroke, u), 0, lerp(thigh.z, d * 0.248, u))
        shin.x = lerp(shin.x, lead ? 1.921 : 1.754, u)
        this.reach(side, d * 0.404, h - 0.591, 0.506 - 0.47 * stroke + d * 0.031,
          u, -0.884 - 0.74 * stroke, -d * 0.26)
      }
      return
    }
    if (kind === 'punch') {
      // Wind up, drive through the shoulder, tuck the other fist, recoil.
      const twist = 0.64 * stroke - 0.159 * u
      b.spine01.rotation.y += 0.31 * twist
      b.chest.rotation.y += twist
      b.head.rotation.y -= 0.932 * twist
      b.chest.rotation.x += 0.153 * stroke
      b.clavicleR.rotation.y += 0.26 * stroke
      this.reach('L', 0.151, h - 0.073, 0.238, u, -2.56, -0.307)
      this.reach('R', -0.24 + 0.159 * stroke, h - 0.073 + 0.094 * stroke,
        0.129 + 0.542 * stroke, u, -2.18 + 0.85 * stroke, 0.694 * stroke)
      return
    }
    if (kind === 'board' || kind === 'exit') return
    if (kind === 'drink' || kind === 'eat' || kind === 'use') {
      const drink = kind === 'drink'
      const use = kind === 'use'
      b.head.rotation.x += use ? 0.091 * u : 0.077 * u - (drink ? 0.332 : 0.127) * stroke
      b.chest.rotation.x -= 0.079 * stroke
      b.head.rotation.y += 0.113 * u
      if (use) {
        this.reach('L', 0.21, h - 0.11 + 0.215 * stroke, 0.392, u, -1.85)
      } else {
        const pitch = -2.17 - 0.411 * stroke, roll = -0.57 * u
        model.worldToLocal(b.head.localToWorld(this.point.set(0, -0.033, 0.111)))
        this.wrist.setFromEuler(this.rot.set(pitch, 0, roll, 'YXZ'))
        if (drink) sipWrist(this.point, this.wrist, stroke)
        else biteWrist(this.point, this.wrist, this.action.item, stroke)
        this.point.z += 0.106 * (1 - stroke)
        this.reach('L', this.point.x, this.point.y, this.point.z, u, pitch, roll)
      }
      return
    }
    const target = p.gesture!
    const dx = target.x - g.position.x, dz = target.z - g.position.z
    const turn = angle(atan2(dx, dz) - g.rotation.y)
    const search = kind === 'Dumpster' || kind === 'Closet'
    const pick = kind === 'pick'
    const turnBody = clamp(turn, -1.08, 1.08)
    const sweep = clamp(turn - turnBody, -0.43, 0.43)
    const tilt = kind === 'Dumpster' ? 0.343 : pick ? 0.239 : 0.115
    model.rotation.y += turnBody * u
    b.spine01.rotation.x += tilt * u
    b.spine02.rotation.x += (search ? 0.137 : 0.061) * u
    b.chest.rotation.y += 0.184 * u + 0.12 * stroke + 0.59 * sweep * u
    b.chest.rotation.z += (pick ? -0.124 : -0.058) * u
    b.head.rotation.x += (kind === 'Dumpster' ? 0.128 : pick ? 0.044 : -0.081) * u
    b.head.rotation.y -= (pick ? 0.373 : 0.113) * u
    const pull = smoothstep(age, 231, 492)
    const near = clamp(hypot(dx, dz) - (search ? 0.55 : 0.11), 0.33, search ? 0.7 : 0.599)
    let x = -0.132 + sweep * 0.4, y = h - 0.173, z = near
    if (search) {
      x += 0.109 * stroke
      y += (kind === 'Closet' ? 0.228 : -0.294) * pull + 0.088 * stroke
      z += 0.036 * stroke
      this.reach('L', 0.309, kind === 'Closet' ? h + 0.047 : 1.288, near - 0.071, u, -1.42)
    } else if (kind === 'deflect') {
      b.chest.rotation.y += (-0.147 + 0.405 * stroke) * u
      this.reach('R', -0.287 + 0.487 * stroke + sweep * 0.29, h + 0.032 - 0.094 * stroke,
        near - 0.088 * stroke, u, -1.673, 0.72 + 0.44 * stroke, 0.55 * stroke)
      return
    } else if (pick) {
      x += 0.158 * pull
      y = 0.993 + 0.15 * pull
      z -= 0.327 * pull
    } else if (kind === 'door') z -= 0.259 * pull
    else if (kind === 'slide') x -= 0.294 * pull
    else if (kind === 'key') y += 0.19
    else if (kind === 'switch') y += 0.175 - 0.304 * pull
    else if (kind === 'unlock') y -= 0.17
    else if (kind === 'knock') z -= 0.083 * (1 + sin(age * 0.032))
    this.reach('R', x, y, z, u, pick ? -1.73 : -1.36, kind === 'unlock' ? 1.23 * pull : 0.321)
  }

  climb(g: T.Group, p: Driver, ride: number) {
    const { kind, age } = this.action
    if (kind !== 'board' && kind !== 'exit') return
    const { model, j: b } = this.a
    const from = p.gesture!
    const seated = kind === 'board'
    const amount = smoothstep(age, 0, 640)
    const inSeat = seated ? amount : 1 - amount
    const startY = seated ? (pavement(from) ? 0.14 : 0.025) : seatHeight[ride] - 1.416
    this.point.set(from.x, startY, from.z).sub(g.position).applyQuaternion(this.world.copy(g.quaternion).invert())
    if (this.point.lengthSq() > 16) return
    const side = this.point.x < 0 ? -1 : 1
    const step = sin(PI * amount)
    model.position.copy(this.point).multiplyScalar(1 - amount)
    model.position.y += -0.384 * inSeat + 0.135 * step
    model.rotation.y = side * (seated ? -1 : 1) * 1.37 * (1 - amount)
    b.chest.rotation.x += 0.31 * step
    b.head.rotation.x += 0.095 * step
    for (const [s, d] of sides) {
      const high = (d === side ? 1 : 0.157) * step
      b['thigh' + s].rotation.set(-1.37 * inSeat - high, 0, d * (0.32 * inSeat + 0.17 * step))
      b['shin' + s].rotation.set(1.25 * inSeat + 0.815 * high, 0, 0)
      b['foot' + s].rotation.set(0.14 * inSeat + 0.192 * high, 0, 0)
      this.reach(s, d * (0.277 + 0.15 * step), this.shoulder - (d === side ? 0.34 : 0.054), 0.21,
        step, -1.34, d * 0.36)
    }
  }

  seated(p: Driver, w: World, now: number, reduced: boolean) {
    const v = vehicleOf(w, p.seat), b = this.a.j
    const drive = atWheel(w, p.seat), ride = w.ride || 0
    const ms = now - (v.bumpAt ?? -1000)
    const shock = reduced ? 0 : envelope(ms, 0, 91, 110, 385) - 0.237 * envelope(ms, 151, 378, 408, 633)
    const duck = p.stance === 'crouch' ? 1 : 0
    const side = clamp(v.impactX ?? 0, -1, 1) * shock
    const front = clamp(v.impactZ ?? v.bump ?? 0, -1, 1) * shock
    b.spine01.rotation.x += 0.176 * front + 0.33 * duck
    b.spine02.rotation.z -= 0.237 * side
    b.chest.rotation.x += 0.208 * front + 0.291 * duck
    b.chest.rotation.z -= 0.157 * side
    b.head.rotation.x += 0.203 * front + 0.21 * duck
    b.head.rotation.z -= 0.209 * side
    if (this.action.kind === 'board') return
    if (!drive) {
      for (const [s, d] of sides) {
        const hand = b['upper_arm' + s].rotation
        hand.x += 0.452 - 0.546 * abs(shock)
        hand.z += d * 0.078 * shock
        b['forearm' + s].rotation.x += -0.173 - 0.41 * duck
      }
      return
    }
    const bars = ride === 2 || ride === 7
    const wheel = -0.89 * (v.steering ?? w.wheel ?? 0)
    for (const [s, d] of sides) {
      const radius = ride === 4 || ride === 9 ? 0.201 : 0.178
      const y = 1.385 - (bars ? 0.38 : 0.402) + 0.384
      this.reach(s, d * (bars ? 0.274 : radius * cos(wheel)), y - (bars ? 0 : d * radius * sin(wheel)),
        ride === 2 ? 0.539 : 0.438, 1, -1.759, d * 0.061)
    }
  }
}
