import * as T from 'three'
import { TwoBoneIK } from './two-bone-ik'
import type { Celebration } from './stylist-celebration'

type Rig = Record<string, T.Object3D>
const { sin, cos, atan2, hypot, PI, max, min } = Math
const { clamp, lerp, smoothstep, damp } = T.MathUtils
const tau = PI * 2

// The same cast-specific footfall rate drives the camera hands and the
// world rig. Stride length compensates for cadence to keep the stance fixed.
const rhythm = [1, 0.969, 0.957, 1.051, 1.017, 1.032]
const tempo = [0, -0.091, 0.122, 0.059]
export const strideRate = (who: number, speed: number, walk = 0) =>
  Math.min(2.24, (0.83 + speed * 0.212) * (rhythm[who] ?? 1) *
    (1 + tempo[walk] * (1 - smoothstep(speed, 2, 5.2))))

// Offsets on the upper body keep both planted feet and the reach targets in
// rig space. A sprint, jump or action hands control back to the normal pose.
function bearing(b: Rig, idle: number, walk: number, rest: number, step: number, time: number, phase: number) {
  const pulse = sin(time * 3.45), swing = cos(tau * (phase + 0.036))
  if (idle === 1) {
    b.spine01.rotation.z += 0.097 * rest
    b.head.rotation.z -= (0.112 + 0.031 * pulse) * rest
    b.chest.rotation.y -= 0.137 * rest
    b.forearmL.rotation.x -= 0.25 * rest
    b.upper_armR.rotation.z -= 0.078 * rest
  } else if (idle === 2) {
    b.chest.rotation.x += 0.104 * rest
    b.head.rotation.x -= 0.083 * rest
    b.upper_armL.rotation.x -= 0.182 * rest
    b.upper_armR.rotation.x -= 0.095 * rest
    b.forearmL.rotation.x -= 1.29 * rest
    b.forearmR.rotation.x -= 1.23 * rest
    b.forearmL.rotation.z -= 0.395 * rest
    b.forearmR.rotation.z += 0.395 * rest
  } else if (idle === 3) {
    b.spine01.rotation.z += 0.097 * rest * pulse
    b.chest.rotation.y += 0.207 * rest * cos(time * 3.45)
    b.head.rotation.x += 0.115 * rest * sin(time * 6.9 - 0.37)
    b.forearmL.rotation.x -= (0.69 + 0.348 * pulse) * rest
    b.forearmR.rotation.x -= (0.69 - 0.348 * pulse) * rest
    b.upper_armL.rotation.z += 0.197 * rest
    b.upper_armR.rotation.z -= 0.197 * rest
  }
  if (walk === 1) {
    b.spine01.rotation.x -= 0.057 * step
    b.chest.rotation.z -= 0.052 * step * swing
    b.upper_armL.rotation.x -= 0.18 * step * swing
    b.upper_armR.rotation.x += 0.18 * step * swing
    b.forearmL.rotation.x += 0.14 * step
    b.forearmR.rotation.x += 0.14 * step
  } else if (walk === 2) {
    b.head.rotation.x -= 0.068 * step
    b.chest.rotation.y -= 0.091 * step * swing
    b.upper_armL.rotation.x += 0.297 * step * swing
    b.upper_armR.rotation.x -= 0.297 * step * swing
    b.forearmL.rotation.x -= 0.543 * step
    b.forearmR.rotation.x -= 0.543 * step
  } else if (walk === 3) {
    b.head.rotation.x -= 0.116 * step
    b.spine01.rotation.z += 0.102 * step * swing
    b.chest.rotation.z -= 0.191 * step * swing
    b.chest.rotation.y += 0.154 * step * swing
    b.upper_armL.rotation.z += 0.102 * step
    b.upper_armR.rotation.z -= 0.102 * step
  }
}

// A stride has a planted interval and a recovery arc. Work in the rig's
// sagittal plane. Both the two link lengths and their bind angles differ
// between cast members, even though the joint names agree.
export class Leg {
  thigh: T.Object3D
  shin: T.Object3D
  foot: T.Object3D
  upper: number
  lower: number
  thighRest: number
  shinRest: number
  ankleHeight: number
  restDown: number
  restZ: number
  z = 0
  rise = 0
  pitch = 0
  travel = 0
  support = 0
  pivot = 0
  toe = 0
  constructor(
    b: Rig,
    public side: 'L' | 'R',
    public sign: number,
  ) {
    this.thigh = b['thigh' + side]
    this.shin = b['shin' + side]
    this.foot = b['foot' + side]
    const a = this.shin.position,
      k = this.foot.position
    this.upper = hypot(a.y, a.z)
    this.lower = hypot(k.y, k.z)
    this.thighRest = atan2(a.z, -a.y)
    this.shinRest = atan2(k.z, -k.y)
    this.restDown = -a.y - k.y
    this.restZ = a.z + k.z
    this.ankleHeight = b.pelvis.position.y + this.thigh.position.y - this.restDown
  }
  stride(phase: number, plant: number, length: number, move: number, run: number, footwear: number) {
    const f = (phase + (this.sign > 0 ? 0 : 0.5)) % 1
    const strike = 0.22 + 0.075 * run,
      roll = 0.54 + 0.17 * run
    let z: number,
      lift = 0,
      pitch: number
    if (f <= plant) {
      const t = f / plant
      // The support foot travels backwards at the character's speed.
      z = length * (1 - 2 * t)
      pitch = -strike * (1 - smoothstep(t, 0, 0.32)) + roll * smoothstep(t, 0.54, 1)
    } else {
      const t = (f - plant) / (1 - plant)
      z = -length * cos(PI * t) - (0.072 + 0.071 * run) * move * sin(tau * t)
      lift = (0.072 + 0.24 * run) * move * sin(PI * t) ** 2
      pitch = roll + 0.44 * run * sin(PI * min(1, t * 2)) - (roll + strike) * smoothstep(t, 0.09, 0.86)
    }
    // Roll around the heel and toe instead of pivoting through the floor.
    this.pitch = pitch * move
    // Distance from the ankle to the contact edge, scaled like the shoe.
    // Hiking tread extends another centimetre beyond the rubber trim.
    const toe = footwear === 2 ? 1.93 : footwear ? 1.86 : 1.71
    this.toe = this.ankleHeight * toe
    const pivot = this.pitch < 0 ? this.ankleHeight * (footwear ? -0.76 : -0.62) : this.toe
    this.pivot = pivot
    this.travel = z
    this.support = f <= plant ? 1 - smoothstep(f / plant, 0.8, 1) : 0
    this.rise = lift + pivot * sin(this.pitch) - this.ankleHeight * (1 - cos(this.pitch))
    this.z = this.restZ + z + this.ankleHeight * sin(this.pitch) + pivot * (1 - cos(this.pitch))
    const span = this.upper + this.lower - 0.0025 - 0.011 * move
    return Math.sqrt(max(0.01, span * span - this.z * this.z)) - this.restDown + this.rise
  }
  pose(height: number, air: number, ascent: number, sitting: boolean) {
    if (sitting) {
      this.thigh.rotation.set(-1.37, 0, 0.32 * this.sign)
      this.shin.rotation.set(1.25, 0, 0)
      this.foot.rotation.set(0.14, 0, 0)
      return
    }
    const a = this.upper,
      b = this.lower,
      d = this.restDown + height - this.rise
    const bend = Math.acos(clamp((d * d + this.z * this.z - a * a - b * b) / (2 * a * b), -1, 1))
    const leg = this.thighRest - atan2(this.z, d) - atan2(b * sin(bend), a + b * cos(bend))
    const shin = this.shinRest - this.thighRest + bend
    const knee = this.sign > 0 ? -0.14 - 0.17 * ascent : 0.12 + 0.11 * ascent
    this.thigh.rotation.set(lerp(leg, -0.64 - 0.29 * ascent + knee, air), 0, this.sign * 0.069 * air)
    this.shin.rotation.set(lerp(shin, 0.97 + 0.39 * ascent - knee * 0.41, air), 0, 0)
    this.foot.rotation.set(lerp(this.pitch - leg - shin, -0.14 + 0.22 * ascent, air), 0, 0)
  }
}

// Cache the last authored pose before street and activity overrides. A change
// of action blends from what was actually visible, even halfway through the
// previous transition. Locomotion already has its own continuous stride.
class Transition {
  private mode = ''
  private start = 0
  private duration = 0
  private seated = false
  private fromY = 0
  private y = 0
  private joints: { bone: T.Object3D; from: T.Quaternion; current: T.Quaternion; leg: boolean }[]
  constructor(b: Rig) {
    this.joints = Object.entries(b).map(([name, bone]) => ({
      bone,
      from: new T.Quaternion(),
      current: new T.Quaternion(),
      leg: /^(thigh|shin|foot)/.test(name),
    }))
  }
  blend(model: T.Object3D, time: number, mode: string, reset: boolean) {
    const tag = mode === 'jog' ? 'idle' : mode
    if (reset || mode === 'portrait') {
      this.duration = 0
    } else if (this.mode !== tag) {
      this.start = time
      this.seated = ['sit', 'bull'].includes(tag) || ['sit', 'bull'].includes(this.mode)
      this.duration = this.seated ? 0.195 : tag === 'caught' ? 0.211 : 0.247
      this.fromY = this.y
      for (const p of this.joints) p.from.copy(p.current)
    }
    this.mode = tag
    const amount = this.duration ? 1 - smoothstep(time - this.start, 0, this.duration) : 0
    if (amount && this.seated) model.position.y = lerp(model.position.y, this.fromY, amount)
    this.y = model.position.y
    for (const p of this.joints) {
      if (amount && (!p.leg || this.seated)) p.bone.quaternion.slerp(p.from, amount)
      p.current.copy(p.bone.quaternion)
    }
  }
}

// The phase belongs to the actor. A speed boundary, a landing or a room
// update cannot restart a footstep at an unrelated point in wall time.
export class CrewMotion {
  footwear = 0
  idleStyle = 0
  walkStyle = 0
  legs?: Leg[]
  private blend?: Transition
  private greeter?: TwoBoneIK
  private readonly greeting = new T.Quaternion()
  private readonly basis = new T.Quaternion()
  private readonly tilt = new T.Euler()
  private readonly outside = new T.Vector3(-0.879, -1, 0.06)
  private reader?: TwoBoneIK
  private readonly target = new T.Vector3()
  private readonly pole = new T.Vector3(0.38, -1, -0.2)
  private readonly wrist = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -2.56)
  private last = -1
  private phase = 0
  private speed = 0
  private lift = 0
  private rising = 0
  private landed = -1
  private wave = 0
  private cheer = 0
  private reactionMode = ''
  private reactionAge = 0
  private dip = 0
  pose(
    b: Rig,
    model: T.Object3D,
    index: number,
    t: number,
    mode: string,
    dir: number,
    pace: number,
    lift: number,
    reaction?: Celebration,
  ) {
    if (!this.legs) this.legs = [new Leg(b, 'L', 1), new Leg(b, 'R', -1)]
    this.blend ??= new Transition(b)
    const dt = t - this.last
    const reset = this.last < 0 || dt < 0 || dt > 0.28 || !t
    this.last = t
    const seated = mode === 'sit' || mode === 'bull',
      portrait = mode === 'portrait'
    const target = mode === 'jog' || mode === 'tag' ? clamp(pace, 0, 6.2) : 0
    if (reset) {
      this.phase = (0.11 + 0.17 * index) % 1
      this.landed = -1
      this.rising = 0
    }
    const blend = (value: number, to: number, k: number) => (reset ? to : damp(value, to, k, dt))
    this.speed = seated ? 0 : blend(this.speed, target, 14)
    if (this.speed < 0.025) this.speed = 0
    this.wave = blend(this.wave, mode === 'wave' ? 1 : 0, 13)
    this.cheer = blend(this.cheer, !reaction && mode === 'cheer' ? 1 : 0, 14)
    if (!reset && this.lift > 0 && !lift) this.landed = t
    if (!reset && lift !== this.lift) this.rising = blend(this.rising, lift > this.lift ? 1 : -1, 19)
    this.lift = lift
    const air = smoothstep(lift, 0.006, 0.34),
      impact = this.landed < 0 ? 0 : clamp((t - this.landed) / 0.25, 0, 1)
    const land = sin(impact * PI) * (1 - impact)
    const speed = this.speed,
      run = smoothstep(speed, 1.5, 4.95),
      move = smoothstep(speed, 0, 1.15)
    const sprint = smoothstep(speed, 3.58, 5.51) * (1 - air)
    const cadence = strideRate(index, speed, this.walkStyle),
      plant = lerp(0.546, 0.232, smoothstep(speed, 1.3, 4.6))
    const length = min(0.37, (0.5 * speed * plant) / cadence)
    if (!reset) this.phase = (this.phase + cadence * move * dt * (1 - air * 0.84)) % 1
    const phase = this.phase
    const stride = cos(tau * (phase + 0.036)) * move
    const heel = cos(tau * (phase - plant * 0.5) * 2)
    const bounce = lerp(-0.045 + 0.031 * heel, -0.036 - 0.051 * cos(tau * (phase - 0.054) * 2), run) * move
    const breath = portrait ? 0 : sin(t * 2.05 + index * 0.94)
    const sway = portrait ? 0 : sin(t * 1.37 + index * 1.73)
    const liftArms = sin(t * 6.6 + index * 0.73)
    const hop = this.cheer * (0.078 * max(0, liftArms) - 0.031 * max(0, -liftArms))
    let pelvis = bounce - 0.152 * land + min(0, hop)
    for (const leg of this.legs) {
      const limit = leg.stride(phase, plant, length, move, run, this.footwear)
      // Ease into the reach limit to avoid locking the knee on heel strike.
      const ease = max(0, 1 - Math.abs(limit - pelvis) / 0.046)
      pelvis = min(pelvis, limit) - 0.0115 * move * ease * ease
    }
    model.position.set(0, seated ? -0.384 : pelvis * (1 - air) + max(0, hop), 0)
    model.rotation.set(0, 0, 0)
    const gait = move * (1 - air),
      turn = (0.112 + 0.037 * sprint) * stride,
      falling = air * (1 - this.rising) * 0.5,
      lean = 0.034 * gait + 0.162 * run + 0.124 * sprint + 0.072 * air + 0.263 * land
    const shrug = mode === 'caught',
      shy = !reaction && mode === 'blush'
    const look = Math.tanh(1.6 * sin(t * 0.79 + index * 1.21)) + 0.28 * sin(t * 0.43 + index)
    b.spine01.rotation.set(lean * 0.48, turn * 0.3, -0.018 * stride)
    b.spine02.rotation.set(0.006 * breath, 0, 0.009 * sway * (1 - gait))
    b.chest.rotation.set(
      seated ? 0.16 : 0.52 * lean + 0.012 * breath + (shy ? 0.14 : 0),
      turn + 0.025 * sway - this.wave * 0.051,
      mode === 'bull' ? dir * 0.42 + breath * 0.125 : -0.019 * stride + 0.012 * sway + 0.03 * this.wave,
    )
    b.head.rotation.set(
      shy
        ? 0.33
        : mode === 'phone'
          ? 0.245
          : -0.54 * lean + 0.164 * falling + 0.097 * land + 0.026 * breath - 0.048 * this.cheer + 0.028 * this.wave * sin(t * 3),
      portrait ? 0 : look * (0.123 - 0.075 * gait) - 0.9 * turn,
      shrug ? 0.27 : shy ? -0.125 : 0.028 * sway + 0.016 * stride,
    )
    for (const { side, sign: d } of this.legs) {
      const arm = b['upper_arm' + side],
        fore = b['forearm' + side],
        hand = b['hand' + side]
      const swing = stride * d
      const wave = d < 0 ? this.wave : 0
      const raise = shrug ? 1 : this.cheer
      const flex = sin(tau * (phase - 0.14)) * d * move
      let reach = 0.012 * breath - 0.025 + 0.17 * gait + swing * (0.42 + 0.29 * run + 0.147 * sprint)
      let elbow = -0.105 - 0.29 * gait - 0.73 * run - 0.198 * sprint + 0.185 * flex + 0.018 * sway
      let spread = 0.043 + 0.019 * breath + 0.026 * gait + sprint * (0.055 + 0.027 * swing)
      const wrist = 0.025 * breath
      let twist = 0.034 + 0.056 * gait - 0.286 * sprint - 0.078 * run
      if (seated) {
        reach = mode === 'bull' && d < 0 ? -1.77 + 0.21 * breath : -0.8
        elbow = -0.57
        spread = mode === 'bull' && d < 0 ? 0.81 + 0.13 * sway : 0.036
      } else {
        reach = lerp(reach, -0.41 + d * (0.46 + 0.24 * this.rising), air)
        spread = lerp(spread, 0.53 + 0.099 * this.rising, air) + land * 0.33
        elbow = lerp(elbow, -0.86 - 0.23 * d, air) + 0.332 * falling - 0.211 * land
        twist = lerp(twist, 0.17, air)
      }
      if (raise > 0.001) {
        reach = lerp(reach, -0.22 - 0.08 * d * breath, raise)
        spread = lerp(spread, shrug ? 1.31 : 1.89 + 0.21 * liftArms + 0.085 * d, raise)
        elbow = lerp(elbow, shrug ? -0.13 : -0.31 + 0.12 * liftArms, raise)
        twist = lerp(twist, shrug ? 1.48 : 0.53 - 0.145 * liftArms, raise)
      }
      if (mode === 'sleep') reach = -1.4
      if (d === 1) {
        if (mode === 'throw') {
          const cast = sin(t * 2.8 + index)
          reach = -1.52 - 0.83 * cast
          elbow = -0.68 - 0.46 * cast
          spread = 0.28
          b.chest.rotation.y = -0.17 * cast
        } else if (mode === 'fish') {
          reach = -0.59
          elbow = -0.84 + 0.17 * breath
        } else if (mode === 'tag') {
          reach = -1.29
          elbow = -0.32
        }
      }
      b['clavicle' + side].rotation.z = d * (0.013 * breath + 0.081 * wave + 0.057 * raise - 0.013 * flex)
      arm.rotation.set(reach, 0, d * spread)
      fore.rotation.set(elbow, 0, d * twist)
      hand.rotation.set(0.084 * flex - 0.067 * raise, d * 0.14 * wave, d * wrist)
    }
    if ((this.idleStyle || this.walkStyle) && (mode === 'idle' || mode === 'jog')) {
      const free = (1 - air) * (1 - land)
      bearing(b, this.idleStyle, this.walkStyle, (1 - move) * free, move * (1 - run) * free, t + index, phase)
    }
    if (this.wave > 0.001) {
      this.greeter ??= new TwoBoneIK(b.upper_armR, b.forearmR, b.handR)
      // The swing starts in the elbow. Let the open palm trail the wrist
      // while keeping the fingers upright and the thumb toward the face.
      const beat = t * (6.57 + 0.139 * index) + 0.572 * index
      const swing = sin(beat)
      const height = b.pelvis.position.y + 0.634 + 0.021 * cos(beat * 2)
      model.localToWorld(this.target.set(-0.403 + 0.079 * swing, height, 0.163 + 0.021 * sin(beat + 0.39)))
      b.clavicleR.getWorldQuaternion(this.greeting).invert()
        .multiply(model.getWorldQuaternion(this.basis))
        .multiply(this.basis.setFromEuler(this.tilt.set(-3.052, -1.437, 0.041 - 0.291 * sin(beat - 0.412), 'ZYX')))
      this.greeter.solve(b.clavicleR.worldToLocal(this.target), this.outside, this.wave, this.greeting)
    }
    if (mode === 'phone') {
      this.reader ??= new TwoBoneIK(b.upper_armL, b.forearmL, b.handL)
      // Keep the display under the eyes as the head moves and nods.
      b.head.localToWorld(this.target.set(0.113, -0.188, 0.326))
      this.reader.solve(b.clavicleL.worldToLocal(this.target), this.pole, 1, this.wrist)
    }
    // Cut directly to the pose for a group photo or reduced motion.
    // Live reactions play from the wind-up, then ease out through the knees.
    if (reaction) this.reactionAge = reset ? 1.04 : this.reactionMode === mode ? this.reactionAge + dt : 0
    this.reactionMode = mode
    const dip = reaction?.react(this.reactionAge, mode === 'cheer') ?? 0
    this.dip = seated ? 0 : blend(this.dip, dip, 19)
    if (this.dip < 0.00005) this.dip = 0
    pelvis -= this.dip
    model.position.y -= this.dip * (1 - air)
    for (const leg of this.legs) leg.pose(pelvis, air, this.rising, seated)
    this.blend.blend(model, t, mode, reset)
  }
}
