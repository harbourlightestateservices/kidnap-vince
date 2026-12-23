import * as T from 'three'
import type { Actor } from './actors'
import type { Driver, World } from '../shared/sim'
import { TwoBoneIK } from './two-bone-ik'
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
  private floor: number
  private readonly arms: Record<Side, TwoBoneIK>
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

  apply(g: T.Group, p: Driver, i: number, w: World, now: number, reduced: boolean, punch: number) {
    const { actor } = this,
      b = actor.j
    const dt = (now - this.last) / 1000
    const reset = reduced || this.last < 0 || dt < 0 || dt > 0.26
    this.last = now
    const blend = (from: number, to: number, k = 15) => {
      const v = reset ? to : damp(from, to, k, dt)
      return abs(v - to) < 0.002 ? to : v
    }
    const moving = p.speed > 0.1 && !p.lift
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
    const helping = p.ring?.kind === 'phantom'
    const call = p.phone?.state === 'talking' && !p.phone.paused && !p.ring
    const lift =
      !reduced && !w.raid && !call && !holding && !p.stance && p.swipeAt !== undefined
        ? Math.max(0, sin(PI * clamp((now - p.swipeAt) / 950, 0, 1)))
        : 0
    const dancing = (p.dance ?? 0) > now && !p.stance && !w.incident && !holding && !p.ring && !call
    this.grab = blend(this.grab, holding ? 1 : 0)
    this.aid = blend(this.aid, helping ? 1 : 0, 11)
    this.prone = blend(this.prone, !helping && p.stance === 'prone' ? 1 : 0, 9)
    this.crouch = blend(this.crouch, !helping && p.stance === 'crouch' ? 1 : 0, 12)
    this.phone = blend(this.phone, call && !p.stance ? 1 : 0, 12)
    this.carry = blend(
      this.carry,
      p.held >= 0 && !p.inside && !holding && !helping && !dancing && !call && !p.stance ? 1 : 0,
    )
    this.dance = blend(this.dance, dancing ? (reduced ? 0.28 : min(1, ((p.dance ?? 0) - now) / 320)) : 0, 12)
    const { prone, crouch, aid, dance, phone, carry, grab } = this
    actor.streetReach = !!(prone || crouch || dance || aid || phone || carry || grab || punch || lift > 0.01)
    const beat = reduced ? 1 : time * 9.6,
      rock = sin(beat),
      kick = cos(beat)
    const crawl = sin(time * 9) * min(1, p.speed)
    const pump = sin(time * 11)
    const low = crouch + aid
    const shift = p.lift ? 0 : min(1, max(prone, low, dance, abs(this.strafe) * 8, (1 - this.forward) * 4))
    if (shift) {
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
      if (actor.steps)
        for (const leg of actor.steps)
          this.plant(g, leg, turn * (1 - prone), max(0, rock * leg.sign) * dance * 0.16, crawl)
    } else this.fixed.L = this.fixed.R = false
    b.spine01.rotation.x += 0.21 * crouch + 1.16 * aid
    b.spine02.rotation.x += 0.16 * crouch + 0.32 * aid
    b.chest.rotation.x += 0.12 * crouch + (0.228 + 0.046 * pump) * aid - 0.24 * prone
    b.chest.rotation.y += 0.21 * turn + dance * 0.32 * rock + 0.15 * prone * crawl - 0.36 * punch
    b.chest.rotation.z += 0.049 * turn + dance * 0.16 * kick
    b.head.rotation.x += -0.34 * crouch - 0.555 * aid - 0.62 * prone + dance * 0.125 * sin(2 * beat)
    b.head.rotation.y -= 0.15 * turn + phone * 0.15
    b.head.rotation.z += 0.083 * phone
    if (phone > 0) actor.holdPhone(true)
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
        const pulse = sin(time * 19 + d)
        arm.set(
          lerp(arm.x, i === 5 ? -0.45 + 0.48 * pulse : -1.35 + pulse * 0.06, grab),
          0,
          lerp(arm.z, d * (i === 5 ? 0.72 : 0.19), grab),
        )
        fore.x = lerp(fore.x, i === 5 ? -1.18 : -0.37, grab)
        b.chest.rotation.y += 0.09 * pulse * grab
      } else if (side === 'R' && punch > 0) {
        arm.x = lerp(arm.x, -1.49, punch)
        fore.x = lerp(fore.x, -1.2 * (1 - punch), min(1, punch * 3))
      } else if (side === 'R' && lift > 0.01) {
        arm.x = lerp(arm.x, -0.64, lift)
        arm.z = lerp(arm.z, 0.19, lift)
        fore.x = lerp(fore.x, -1.36, lift)
        b.chest.rotation.y -= 0.18 * lift
      }
      if (side === 'L' && carry) {
        arm.x = lerp(arm.x, -0.24 + 0.054 * sin(beat), carry)
        arm.z = lerp(arm.z, 0.13, carry)
        fore.x = lerp(fore.x, -1.03, carry)
        fore.z = lerp(fore.z, -0.52, carry)
      }
      const joint = b['clavicle' + side]
      if (prone || aid) {
        // Both palms brace on the ground. Keep the elbows out from the ribs.
        const amount = max(prone, aid)
        this.point.set(
          d * lerp(0.167, 0.31, prone),
          lerp(0.128 + 0.027 * pump, actor.name === 'Brandon' ? 0.081 : 0.068, prone),
          lerp(0.45, 0.724 + 0.117 * d * crawl, prone),
        )
        joint.worldToLocal(g.localToWorld(this.point))
        this.target
          .copy(joint.getWorldQuaternion(this.q))
          .invert()
          .multiply(g.quaternion)
          .multiply(this.rotation.setFromAxisAngle(across, -1.39))
          .multiply(this.rotation.setFromAxisAngle(up, -d * 1.47))
        this.arms[side].solve(this.point, this.pole.set(d * 0.87, -0.76, 0.12), amount, this.target)
      } else if (side === 'L' && phone) {
        b.head.localToWorld(this.point.set(0.153, -0.073, -0.026))
        this.arms.L.solve(
          joint.worldToLocal(this.point),
          this.pole.set(0.53, -1, 0.32),
          phone,
          this.target.setFromAxisAngle(across, -2.92).multiply(this.rotation.setFromAxisAngle(up, -1.37)),
        )
      }
    }
  }
}
