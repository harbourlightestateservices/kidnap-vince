import * as T from 'three'
import type { Actor } from './actors'
import { dist, toward, type Driver, type World } from '../shared/sim'
import { disposeMs } from '../shared/incident'
import { activityGear } from '../shared/party'
import { pressDepth } from './rescue-motion'
import { TwoBoneIK } from './two-bone-ik'
import { ActionMotion } from './stylist-action'
import { StreetIdle } from './stylist-idle'
import { onCall } from './street-action'
import type { Leg } from './stylist-motion'

const { sin, cos, PI, abs, max, min, hypot } = Math
const { lerp, damp, clamp } = T.MathUtils
const up = new T.Vector3(0, 1, 0),
  across = new T.Vector3(1, 0, 0)
const sides = [
  ['L', 1],
  ['R', -1],
] as const
type Side = 'L' | 'R'

// The simulation keeps its authoritative point and yaw. All shifts, including
// dropping prone, are offsets of the animated model relative to that point.
export class StreetPose {
  private last = -1
  private x = 0
  private z = 0
  private forward = 1
  private strafe = 0
  private crouch = 0
  private prone = 0
  private aid = 0
  private dance = 0
  private phone = 0
  private carry = 0
  private grab = 0
  private patient = 0
  private distance = 0
  private locked = 0
  private burden = 0
  private water = 0
  private stroke = 0
  private floor: number
  private readonly arms: Record<Side, TwoBoneIK>
  private readonly motion: ActionMotion
  private readonly idle = new StreetIdle()
  private readonly feet: Record<Side, TwoBoneIK>
  private readonly anchors = { L: new T.Vector3(), R: new T.Vector3() }
  private readonly fixed = { L: false, R: false }
  private readonly point = new T.Vector3()
  private readonly pole = new T.Vector3()
  private readonly q = new T.Quaternion()
  private readonly target = new T.Quaternion()
  private readonly rotation = new T.Quaternion()

  constructor(private actor: Actor) {
    const b = actor.j
    this.floor = actor.name === 'Brody' ? 0.321 : actor.name === 'Cameron' ? 0.254 : 0.237
    const arm = (side: Side) => new TwoBoneIK(b['upper_arm' + side], b['forearm' + side], b['hand' + side])
    const leg = (side: Side) => new TwoBoneIK(b['thigh' + side], b['shin' + side], b['foot' + side])
    this.arms = { L: arm('L'), R: arm('R') }
    this.motion = new ActionMotion(actor, this.arms)
    this.feet = { L: leg('L'), R: leg('R') }
  }

  private plant(g: T.Group, leg: Leg, turn: number, lift: number, crawl: number) {
    const { sign: d, side, ankleHeight: h } = leg
    const { model, j: b } = this.actor
    const hip = b.pelvis.position
    const stance = this.prone
    const bend = this.crouch + this.aid
    const reducedStep = 1 - 0.55 * bend
    const width =
      leg.thigh.position.x +
      leg.shin.position.x +
      leg.foot.position.x +
      d * (0.049 * bend + 0.029 * this.dance)
    const stride = leg.travel * reducedStep
    let x = width * cos(turn) + stride * this.strafe
    let z = hip.z + leg.restZ - width * sin(turn) + stride * this.forward
    const yaw = g.rotation.y,
      c = cos(yaw),
      s = sin(yaw)
    // During support, remember the spot on the ground, not just the phase
    // of a looping animation. Bound correction across network discontinuities.
    const anchor = this.anchors[side]
    if (leg.support && stride !== 0 && !stance) {
      if (!this.fixed[side]) {
        anchor.set(g.position.x + x * c + z * s, 0, g.position.z + z * c - x * s)
        this.fixed[side] = true
      }
      const dx = anchor.x - g.position.x,
        dz = anchor.z - g.position.z
      x += leg.support * clamp(dx * c - dz * s - x, -0.085, 0.085)
      z += leg.support * clamp(dz * c + dx * s - z, -0.085, 0.085)
    } else this.fixed[side] = false
    // Roll the heel or toe around the planted point, including a sidestep.
    const roll = h * sin(leg.pitch) + leg.pivot * (1 - cos(leg.pitch))
    x += roll * sin(turn)
    z += roll * cos(turn)
    const pitch = lerp(leg.pitch, 1.245, stance)
    const toe = leg.toe
    const y = lerp(h + leg.rise + lift, h * cos(pitch) + toe * sin(pitch), stance)
    x = lerp(x, width + 0.06 * d, stance)
    z = lerp(z, hip.z - this.feet[side].length * 0.956 + 0.03 * d * crawl, stance)
    const inverse = this.q.copy(model.quaternion).invert()
    this.point.set(x, y, z).sub(model.position).applyQuaternion(inverse).sub(hip)
    this.pole.set(d * (0.063 + 0.41 * bend + 0.36 * stance), 0, 1)
    this.target
      .copy(inverse)
      .multiply(this.rotation.setFromAxisAngle(up, turn))
      .multiply(this.rotation.setFromAxisAngle(across, pitch))
    // The hip has already moved by the blended amount. Solve the leg fully
    // or a second blend would push its sole below the floor during the dip.
    this.feet[side].solve(this.point, this.pole, 1, this.target)
  }

  apply(g: T.Group, p: Driver, i: number, w: World, now: number, reduced: boolean) {
    const { actor } = this,
      b = actor.j
    const dt = (now - this.last) / 1000
    const reset = reduced || this.last < 0 || dt < 0 || dt > 0.26
    this.last = now
    const blend = (from: number, to: number, k = 15) => {
      const v = reset ? to : damp(from, to, k, dt)
      return abs(v - to) < 0.002 ? to : v
    }
    const seated = p.seat >= 0
    const motion = this.motion
    motion.action.sample(w, i, now, reduced)
    const swimming = motion.action.kind === 'swim'
    this.water = seated ? 0 : blend(this.water, swimming ? 1 : 0, 15)
    this.stroke = blend(this.stroke, swimming ? motion.action.stroke : 0, 8)
    if (seated) {
      motion.seated(p, w, now, reduced)
      this.forward = 1
      this.strafe = this.dance = this.aid = this.prone = this.crouch = this.carry = this.grab = this.patient = this.burden = 0
    }
    const moving = !seated && p.speed > 0.1 && !p.lift
    const dx = g.position.x - this.x,
      dz = g.position.z - this.z,
      distance = hypot(dx, dz)
    const yaw = g.rotation.y
    if (!reset && moving && distance > 0.0001 && distance < 1.4) {
      this.strafe = blend(this.strafe, (dx * cos(yaw) - dz * sin(yaw)) / distance, 18)
      this.forward = blend(this.forward, (dz * cos(yaw) + dx * sin(yaw)) / distance, 18)
    } else if (!moving || reset) {
      this.strafe = blend(this.strafe, 0)
      this.forward = blend(this.forward, 1)
    }
    this.x = g.position.x
    this.z = g.position.z
    const turn = 1.04 * this.strafe
    const time = reduced ? 0 : now * 0.001
    const holding = w.step === 'meet' && w.chase && w.chase.holder >= 0 && (i === 5 || i === w.chase.holder)
    const incident = w.incident, lead = incident?.lead === i
    const wrestling = incident?.phase === 'wrestle' && (lead || incident.helpers.includes(i))
    const reviving = incident?.phase === 'revive' && lead
    const helping = p.ring?.kind === 'phantom' || reviving
    const caught = p.ring?.kind === 'swat' || (i === 5 && !!holding)
    const stow = swimming || motion.action.kind === 'vault' || !!holding || !!incident || !!p.ring
    const call = !stow && onCall(w, p)
    if (wrestling || reviving) {
      g.rotation.y = PI - toward(p, incident)
      this.distance = dist(p, incident)
    }
    const key = w.jail?.carrier === i
    const captive = !!w.jail && !w.jail.opened && w.jail.prisoners.includes(i)
    this.locked = blend(this.locked, captive ? 1 : 0, 8)
    const dancing = !seated && (p.dance ?? 0) > now && !p.stance && !w.incident && !holding && !p.ring && !call
    this.grab = blend(this.grab, holding || caught || wrestling ? 1 : 0)
    this.patient = blend(this.patient, reviving ? 1 : 0, 11)
    this.burden = blend(this.burden, lead && incident.carrying ? 1 : 0, 11)
    this.aid = blend(this.aid, helping ? 1 : 0, 11)
    this.prone = blend(this.prone, !helping && p.stance === 'prone' ? 1 : 0, 9)
    this.crouch = blend(this.crouch, !seated && !helping && p.stance === 'crouch' ? 1 : 0, 12)
    this.phone = stow ? 0 : blend(this.phone, call && !p.stance ? 1 : 0, 12)
    const delivery = w.step === 'return' && activityGear(w, p) > 0
    this.carry = blend(
      this.carry,
      (delivery || p.held >= 0 || motion.action.item >= 0) && !seated && !incident && !swimming && !p.inside && !holding && !helping && !dancing && !call && !p.stance ? 1 : 0,
    )
    this.dance = blend(this.dance, dancing ? (reduced ? 0.28 : min(1, ((p.dance ?? 0) - now) / 320)) : 0, 12)
    const { prone, crouch, aid, dance, phone, carry, grab, patient, burden } = this
    const balance = !seated && motion.balance(w, i, now, dt, reset, reduced)
    actor.streetReach = !!(prone || crouch || dance || aid || phone || carry || grab || burden || key || this.locked || balance || motion.action.weight)
    const idle = this.idle.advance(i,
      !actor.streetReach && !seated && !moving && !p.lift && !p.inside && !w.jail && !w.raid &&
        !w.incident && !p.ring && w.step !== 'places' && w.step !== 'prizes',
      dt, reset || seated || !!p.lift)
    const beat = reduced ? 1 : time * 9.6,
      rock = sin(beat),
      kick = cos(beat)
    const crawl = sin(time * 9) * min(1, p.speed)
    const pump = sin(time * 11)
    const low = crouch + aid
    const shift = p.lift || seated ? 0 : min(1, max(prone, low, dance, abs(this.strafe) * 8, (1 - this.forward) * 4))
    const press = reduced ? 0 : pressDepth(now)
    const push = reduced ? 0 : sin(time * 15.9)
    const toss = incident?.bin ? T.MathUtils.smoothstep(now - incident.until, -disposeMs + 128, -disposeMs + 575)
      * (1 - T.MathUtils.smoothstep(now - incident.until, -disposeMs + 692, -86)) : 0
    if (shift || balance || grab || burden || idle) {
      const model = actor.model,
        hip = b.pelvis.position
      const angle = PI * 0.5 * prone
      const height =
        hip.y + model.position.y - 0.431 * crouch - (0.592 + 0.015 * pump) * aid - 0.055 * (1 - kick) * dance
      model.rotation.x = angle
      model.position.set(
        0.045 * dance * rock,
        lerp(height, this.floor, prone) - hip.y * cos(angle) + hip.z * sin(angle),
        -0.116 * low - hip.y * sin(angle) + hip.z * (1 - cos(angle)),
      )
      if (idle) {
        actor.streetReach = true
        this.idle.gesture(actor, motion, i, time)
      }
      if (balance) motion.shift()
      model.position.y += patient * (0.081 - press) - (0.091 + 0.039 * push) * grab - (0.056 - 0.035 * toss) * burden
      model.position.z += (caught ? -0.066 : 0.142 + 0.029 * push) * grab + 0.033 * burden
      if (actor.steps)
        for (const leg of actor.steps)
          this.plant(g, leg, turn * (1 - prone), max(0, rock * leg.sign) * dance * 0.16, crawl)
      // Step into reach of the patient while the simulation retains the responder's spot.
      model.position.x += 0.357 * patient
      model.position.z += (this.distance - 0.449) * patient
      if (wrestling) model.position.z += (this.distance - 0.85) * grab
    } else this.fixed.L = this.fixed.R = false
    b.spine01.rotation.x += 0.21 * crouch + 1.16 * aid
    b.spine02.rotation.x += 0.16 * crouch + 0.32 * aid
    b.chest.rotation.x += 0.12 * crouch + (0.228 + 0.046 * pump) * aid - 0.24 * prone
    b.chest.rotation.y += 0.21 * turn + dance * 0.32 * rock + 0.15 * prone * crawl
    b.chest.rotation.z += 0.049 * turn + dance * 0.16 * kick
    b.head.rotation.x += -0.34 * crouch - 0.555 * aid - 0.62 * prone + dance * 0.125 * sin(2 * beat)
    b.head.rotation.y -= 0.15 * turn + phone * 0.15
    b.head.rotation.z += 0.083 * phone
    if (phone > 0) {
      actor.holdPhone(phone > 0.08, true)
      b.head.rotation.x += phone * 0.044 * sin(time * 6.2 + i)
      b.chest.rotation.y += phone * 0.054 * sin(time * 2.7)
    }
    const fret = sin(time * 3.3 + i * 1.193)
    if (key) {
      actor.holdKey()
      motion.reach('R', -0.238, 1.198 + 0.036 * fret, 0.368, 1, -1.867, 0.478)
    }
    if (this.locked) {
      b.spine01.rotation.x += 0.143 * this.locked
      b.head.rotation.y += this.locked * 0.296 * sin(time * 1.75 + i)
      b.head.rotation.x += this.locked * (0.075 * fret - 0.155)
      motion.reach('R', -0.023 + 0.041 * fret, 1.198, 0.264, this.locked, -1.396, 1.34)
      motion.reach('L', 0.055, 1.143 + 0.041 * fret, 0.359, this.locked, -1.925, -0.838)
    }
    if (grab) {
      b.spine01.rotation.x += grab * (caught ? -0.048 + 0.127 * push : 0.278 + 0.041 * push)
      b.chest.rotation.x += grab * (caught ? 0.19 * push : 0.159)
      b.chest.rotation.y += grab * (caught ? 0.31 : -0.143) * push
      b.head.rotation.x -= grab * (caught ? 0.137 * push : 0.31)
      b.head.rotation.z += grab * 0.1 * push
    }
    if (burden) {
      b.spine01.rotation.x -= burden * (0.069 - 0.214 * toss)
      b.chest.rotation.z -= 0.048 * burden * sin(time * 5.1)
      b.head.rotation.x += 0.213 * burden
      if (incident?.bin) g.rotation.y = PI - toward(p, incident.bin)
    }
    if (patient) {
      b.spine01.rotation.x -= 0.26 * patient
      b.spine02.rotation.x -= 0.14 * patient
    }
    for (const [side, d] of sides) {
      const arm = b['upper_arm' + side].rotation,
        fore = b['forearm' + side].rotation
      arm.x = lerp(arm.x, 0.19, low)
      fore.x = lerp(fore.x, -1.21, low)
      if (dance) {
        const lift = max(0, d * rock)
        arm.set(lerp(arm.x, -0.75 - lift * 0.9, dance), 0, lerp(arm.z, d * (1.03 + kick * d * 0.54), dance))
        fore.x = lerp(fore.x, -0.55 - 0.52 * lift, dance)
      }
      if (grab) {
        const pulse = sin(time * 15.9 + d)
        if (caught) motion.reach(side, d * (0.218 - 0.118 * pulse), 1.39 + 0.107 * pulse, 0.327 + 0.118 * push, grab, -1.876, -0.57 * d)
        else motion.reach(side, d * (0.207 + 0.032 * pulse), (wrestling ? 1.21 : 1.449) + 0.062 * pulse, 0.612 + 0.047 * push, grab, -1.391, -0.171 * d)
      }
      if (burden) motion.reach(side, d * 0.244, 0.93 + 0.592 * toss, 0.419 + 0.135 * toss, burden, -1.624, -1.18 * d)
      if (side === 'L' && carry) {
        arm.x = lerp(arm.x, -0.24 + 0.054 * sin(beat), carry)
        arm.z = lerp(arm.z, 0.13, carry)
        fore.x = lerp(fore.x, -1.03, carry)
        fore.z = lerp(fore.z, -0.52, carry)
        if (delivery) motion.reach('L', 0.224, 1.216 + 0.013 * sin(beat), 0.343, carry, -1.412, -0.862)
      }
      const joint = b['clavicle' + side]
      if (prone || aid) {
        // Both palms brace on the ground. Keep the elbows out from the ribs.
        const amount = max(prone, aid)
        this.point.set(
          lerp(d * lerp(0.167, 0.31, prone), 0.357 + 0.064 * d, patient),
          lerp(lerp(0.128 + 0.027 * pump, actor.name === 'Brandon' ? 0.081 : 0.068, prone), 0.441 - press + 0.016 * d, patient),
          lerp(lerp(0.45, 0.724 + 0.117 * d * crawl, prone), this.distance - 0.033, patient),
        )
        joint.worldToLocal(g.localToWorld(this.point))
        this.target
          .copy(joint.getWorldQuaternion(this.q))
          .invert()
          .multiply(g.quaternion)
          .multiply(this.rotation.setFromAxisAngle(across, -1.39))
          .multiply(this.rotation.setFromAxisAngle(up, -d * (1.47 - 0.43 * patient)))
        this.arms[side].solve(this.point, this.pole.set(d * 0.87, -0.76, 0.12), amount, this.target)
      } else if (side === 'L' && phone) {
        b.head.localToWorld(this.point.set(0.165, -0.083, 0.037))
        this.target.copy(joint.getWorldQuaternion(this.q)).invert()
          .multiply(b.head.getWorldQuaternion(this.q))
          .multiply(this.rotation.setFromAxisAngle(across, -2.925))
        this.arms.L.solve(
          joint.worldToLocal(this.point),
          this.pole.set(0.53, -1, 0.32),
          phone,
          this.target,
        )
      }
    }
    if (this.water) motion.swim(this.water, this.stroke, swimming ? motion.action.age : reduced ? 0.67 : now * 0.0064 + i * 1.381)
    motion.perform(g, p)
    motion.climb(g, p, w.ride ?? 0)
    const face = actor.expression
    if (!face) return
    const { kind, weight, stroke } = motion.action
    if (seated) face.z = face.w = 0.48
    if (key) face.w = 0.652
    if (this.locked) face.set(-0.006 * this.locked, 0.0035 * this.locked, 0.394, 0.44)
    if (carry || phone) face.z = phone ? 0.196 * phone : 0.492 * carry
    if (phone) {
      face.x = -0.0024 * phone
      face.y = (0.004 + 0.0037 * sin(time * 22.76) * sin(time * 4.922)) * phone
    }
    if (grab || aid || burden || prone) {
      const effort = max(grab, aid, burden)
      face.set(-0.0073 * effort, effort * (0.0048 + 0.0033 * push), 0.49 * grab, 0.49 * grab)
    }
    if (kind === 'punch') face.set(-0.0067 * weight, 0.0022 * weight, weight, weight)
    else if (kind === 'swim') face.set(-0.001, 0.0035, 0.04, 0.04)
    else if (kind === 'vault') face.set(-0.001, 0.0057 * weight, 0, 0)
    else if (kind === 'stumble') face.set(-0.0067 * weight, 0.0092 * weight, 0, 0)
    else if (kind === 'drink' || kind === 'eat') {
      face.x = -0.0018 * weight
      face.y = (kind === 'drink' ? 0.003 : 0.0088) * stroke
    } else if (kind === 'deflect') face.set(-0.0041 * weight, 0.005 * weight, 0, 0.099 * weight)
    else if (kind === 'knock') face.w = weight
    else if (kind !== 'none' && kind !== 'Dumpster' && kind !== 'Closet') face.w = 0.51 * weight
  }
}
