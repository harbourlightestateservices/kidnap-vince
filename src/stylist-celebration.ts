import * as T from 'three'
import type { Actor } from './actors'
import { TwoBoneIK } from './two-bone-ik'

const { PI, sin, cos, min, max } = Math
const { lerp, smoothstep } = T.MathUtils
const sides = [
  ['L', 1],
  ['R', -1],
] as const
type Side = 'L' | 'R'

// Dominant hand, weight shift, applause speed. The two sides of the
// podium each play to the winner first and then to the photographer.
const performers = [
  [-1, 0.054, 1.93], // Brandon
  [1, 0.035, 1.73], // Dominic
  [-1, 0.067, 2.13], // Brody
  [1, 0.029, 1.62], // Cameron
  [-1, 0.041, 1.84], // Grant
  [1, 0.061, 2.03], // Vince
]

// Wrist targets relative to the shoulder line. Mirror x and roll on the
// right. The tuxedo lineup has half the elbow room of the winners' stage.
type HandPose = [x: number, y: number, z: number, tilt: number, roll: number]
const formal: [left: HandPose, right: HandPose][] = [
  [
    [0.072, -0.318, 0.256, -1.89, -1.05],
    [0.071, -0.357, 0.219, -1.87, -1.16],
  ], // Brandon clasps his hands
  [
    [0.152, -0.113, 0.228, -1.912, -1.27],
    [0.142, -0.139, 0.227, -1.75, -1.18],
  ], // Dominic straightens both lapels
  [
    [0.286, -0.39, 0.247, -0.43, -0.19],
    [0.165, -0.093, 0.343, -1.93, -1.25],
  ], // Brody puts a hand over his heart
  [
    [0.231, -0.35, 0.277, -0.582, -0.77],
    [0.055, -0.209, 0.313, -1.88, -1.28],
  ], // Cameron tucks one arm across his waist
  [
    [0.069, -0.346, 0.245, -1.531, -1.44],
    [0.006, -0.264, 0.298, -1.211, -0.85],
  ], // Grant adjusts his cuff
  [
    [0.23, -0.362, 0.181, -0.68, -0.61],
    [0.239, 0.151, 0.167, -0.45, 2.885],
  ], // Vince waves to the photographer
]

/** Post-animation layer for the short podium shot. The animation clock
 * is the age of the shot, never frame count, so a late client can join
 * halfway through the applause. Targets are in the actor's own space. */
export class Celebration {
  private arms: Record<Side, TwoBoneIK>
  private shoulder = 0
  private readonly point = new T.Vector3()
  private readonly pole = new T.Vector3()
  private readonly wrist = new T.Quaternion()
  private readonly world = new T.Quaternion()
  private readonly q = new T.Quaternion()
  private readonly angle = new T.Euler()
  private readonly neutral = new T.Quaternion()
  private readonly axis = new T.Vector3()
  private mix = 0

  constructor(
    private a: Actor,
    private index: number,
  ) {
    const b = a.j
    this.arms = {
      L: new TwoBoneIK(b.upper_armL, b.forearmL, b.handL),
      R: new TwoBoneIK(b.upper_armR, b.forearmR, b.handR),
    }
    // All six rigs use upright local axes, with different bind lengths.
    let upper: T.Object3D | null = b.upper_armL
    while (upper && upper !== a.model) {
      this.shoulder += upper.position.y
      upper = upper.parent
    }
  }

  private reach(
    side: Side,
    d: number,
    x: number,
    y: number,
    z: number,
    tilt: number,
    roll: number,
    forwardElbow?: number,
  ) {
    const { model, j } = this.a
    const joint = j['clavicle' + side]
    this.point.set(d * x, this.shoulder + y, z).applyMatrix4(model.matrixWorld)
    joint.worldToLocal(this.point)
    // Keep elbows out for applause, forward for a close group shot.
    this.pole.set((forwardElbow ?? 0.831) * d, -0.712, forwardElbow === undefined ? -0.263 : 0.291)
    this.arms[side].solve(this.point, this.pole, this.mix)
    // Keep the palm open to the camera without hyperextending the hand.
    // Constrain swing separately from wrist roll. The roll term uses
    // sin(angle) so the sign of a quaternion cannot flip it at pi.
    const fore = j['forearm' + side],
      hand = j['hand' + side]
    this.wrist.setFromEuler(this.angle.set(tilt, 0, d * roll, 'YXZ'))
    const q = fore.getWorldQuaternion(this.q).invert().multiply(this.world).multiply(this.wrist)
    const axis = this.axis.set(0.017 * d, -0.151, 0.037).normalize()
    const twist = 1.27 * q.w * (q.x * axis.x + q.y * axis.y + q.z * axis.z)
    const swing = this.wrist.setFromUnitVectors(axis, this.point.copy(axis).applyQuaternion(q))
    const bend = 2 * Math.acos(min(1, swing.w))
    if (bend > 0.798) swing.slerp(this.neutral, 1 - 0.798 / bend)
    hand.quaternion.slerp(swing.multiply(q.setFromAxisAngle(axis, twist)), this.mix)
  }

  // The whole crew can be shoulder to shoulder outside the podium shot.
  // Keep one hand nearer the sternum, and raise the other vertically.
  react(age: number, win: boolean) {
    const { index: i, a } = this
    const { j: b, model } = a
    const [lead, dip, speed] = performers[i]
    const beat = age * PI * speed + 0.73 * i
    const pump = 0.5 + 0.5 * sin(beat)
    const answer = 0.5 + 0.5 * sin(beat - 1.42)
    const raise = smoothstep(age, 0.111, 0.501)
    const cycle = age % (4.31 + 0.1 * i)
    const duck = smoothstep(cycle, 0.031, 0.48) * (1 - smoothstep(cycle, 1.41, 2.47))
    const rub = smoothstep(cycle, 0.23, 0.95) * (1 - smoothstep(cycle, 1.76, 2.65))
    this.mix = 1
    b.spine02.rotation.z += lead * (win ? 0.053 * (pump - 0.3) : 0.046 * duck)
    b.chest.rotation.x += win ? 0.055 - 0.122 * pump : 0.046 + 0.091 * duck
    b.chest.rotation.y += lead * (win ? 0.078 * answer : -0.087 * duck)
    b.head.rotation.x = win ? -0.027 - 0.084 * answer : 0.084 + 0.218 * duck + 0.026 * sin(beat)
    b.head.rotation.y += lead * (win ? 0.112 * cos(beat * 0.68) : -0.129 * duck + 0.13 * (1 - duck))
    b.head.rotation.z += lead * (win ? -0.046 + 0.037 * pump : -0.129 * duck)
    model.getWorldQuaternion(this.world)
    for (const [side, d] of sides) {
      const main = d === lead
      b['clavicle' + side].rotation.z += d * (win ? 0.065 * pump : main ? 0.035 * rub : -0.035 * duck)
      if (win) {
        if (main)
          this.reach(
            side,
            d,
            0.263 + 0.024 * answer,
            lerp(-0.31, 0.174 + 0.198 * pump, raise),
            0.126 + 0.065 * (1 - pump) + 0.172 * sin(PI * raise),
            -0.313,
            raise * (2.924 + 0.132 * cos(beat)),
            0.215,
          )
        else
          this.reach(
            side,
            d,
            0.192 + 0.064 * answer,
            -0.074 + 0.152 * answer,
            0.262,
            -1.91,
            0.41 + 0.31 * answer,
            0.215,
          )
      } else if (main) {
        // Aim at the side of the head in its own bowing frame. The curved
        // approach clears the chin on the way up and down.
        const temple = model.worldToLocal(
          b.head.localToWorld(this.point.set(d * 0.199, -0.028 + 0.019 * sin(beat), 0.043)),
        )
        const arc = sin(PI * rub)
        this.reach(
          side,
          d,
          lerp(0.211, d * temple.x, rub) + 0.066 * arc,
          lerp(-0.207, temple.y - this.shoulder, rub),
          lerp(0.232, temple.z, rub) + 0.102 * arc,
          lerp(-1.23, -0.32, rub),
          lerp(-0.566, 3.433, rub),
          0.215,
        )
      } else this.reach(side, d, 0.313, -0.356, 0.137, -0.517, -0.217)
    }
    return win ? dip * 0.66 * (1 - pump) * smoothstep(age, 0, 0.212) : 0.032 * duck
  }

  photo(seconds: number, reduced: boolean, choice=0) {
    const { index: i, a } = this
    const { model, j: b } = a
    const t = reduced ? 0 : seconds
    const lead = performers[i][0]
    const breath = sin(t * (1.85 + 0.08 * i) + i * 1.73)
    const glance = sin(0.92 * t + i * 2.13)
    const wave = sin(t * 4.31)
    const tug = (0.5 + 0.5 * cos(t * 2.13 + i)) ** 3
    this.mix = 1
    b.spine02.rotation.z = 0.016 * lead + 0.012 * glance
    b.chest.rotation.set(
      0.014 * breath - 0.028,
      lead * (0.075 + 0.021 * glance),
      lead * (0.028 + 0.017 * breath),
    )
    b.head.rotation.set(
      -0.035 + 0.021 * breath,
      -0.33 * a.root.rotation.y - 0.072 * lead + 0.043 * glance,
      lead * ((i === 5 ? -0.096 : -0.054) + 0.027 * glance),
    )
    model.getWorldQuaternion(this.world)
    for (const [side, d] of sides) {
      const waveHand = choice===1 ? d===lead : choice===0 && i===5 && d<0
      const target:HandPose=choice===2
        ? [.261,.32+.027*wave*d,.091,-.34,2.87]
        : waveHand ? formal[5][1] : formal[i][side === 'L' ? 0 : 1]
      const [x, y, z, tilt, roll] = target
      const lift = i === 1 ? 0.042 * tug : i === 4 && d < 0 ? 0.031 * tug : 0.011 * breath
      b['clavicle' + side].rotation.z = d * (0.012 + lift * 0.41 + (waveHand ? 0.058 : 0))
      this.reach(
        side,
        d,
        x + (waveHand ? 0.036 * wave : 0.01 * glance),
        y + lift + (waveHand ? 0.019 * cos(4.31 * t) : 0),
        z + 0.009 * breath,
        tilt,
        roll + (waveHand ? 0.474 * sin(t * 4.31 - 0.38) : 0.062 * glance),
        x < 0.2 ? 0.418 : x > 0.25 ? 0.234 : 0.215,
      )
    }
    return choice===2 ? 'cheer' : 'portrait'
  }

  pose(seconds: number, rank: number, reduced: boolean) {
    const { index: i, a } = this
    const { j: b, model } = a
    const [lead, dip, speed] = performers[i]
    const t = reduced ? 4.21 : max(0, min(seconds, 4.7))
    const photo = smoothstep(t, 2.74, 3.73)
    const wave = t * (5.58 + 0.182 * i) + 0.75 * i
    const beat = sin(wave)
    const prepare = smoothstep(t, 0, 0.257) * (1 - smoothstep(t, 0.262, 0.646))
    const lift = smoothstep(t, 0.213, 0.812)
    const settle = 1 - smoothstep(t, 3.55, 4.036)
    const pop = sin((t - 0.541) * (3.05 + 0.072 * i)) ** 2 * lift * settle
    const win = rank === 0,
      clap = rank === 1
    const slump = smoothstep(t, 0.11, 0.612) * (1 - smoothstep(t, 1.483, 2.324))
    const trace = smoothstep(t, 0.48, 0.894) * (1 - smoothstep(t, 1.177, 1.852))
    const applause = (0.5 + 0.5 * cos(2 * PI * ((t - 0.694) * speed - 0.047 * i))) ** 1.3
    const open = applause * (1 - photo)
    const look = smoothstep(t, 0.18, 0.772) * (1 - smoothstep(t, 2.14, 3.641))
    const lean = win ? 0.033 * beat * settle : 0.047 * (clap ? open : slump)
    const sway = (win ? lead : clap ? 1 : -1) * (0.032 + 0.029 * beat * settle)
    const weight = (this.mix = smoothstep(t, 0, 0.396))
    // Absorb the anticipation and follow-through in the knees. Both shoes
    // stay on the same contact points right through the shoulder bounce.
    const sink = win ? dip * (prepare + 0.73 * pop) : clap ? 0.024 * open * weight : 0.055 * slump
    const height = model.position.y - sink
    model.position.y = height
    if (a.steps) for (const leg of a.steps) leg.pose(height, 0, 0, false)
    b.spine01.rotation.x += 0.32 * sink
    b.spine02.rotation.z += sway * weight * 0.441
    b.chest.rotation.x +=
      weight *
      (win ? 0.122 * prepare - 0.066 * lift + lean : clap ? 0.071 + lean : 0.176 * slump - 0.024 * photo)
    b.chest.rotation.y += weight * (win ? -0.098 * lead * beat * settle : clap ? 0.112 * look : -0.087 * look)
    b.chest.rotation.z += sway * weight
    b.head.rotation.x = lerp(
      b.head.rotation.x,
      win
        ? -0.149 * lift * settle + 0.073 * prepare + 0.046 * beat * settle
        : clap
          ? -0.039 + 0.094 * open
          : 0.236 * slump - 0.039 * photo + 0.032 * beat * settle,
      weight,
    )
    b.head.rotation.y = lerp(b.head.rotation.y, (win ? 0.3 * beat : clap ? 0.412 : -0.32) * look, weight)
    b.head.rotation.z = lerp(
      b.head.rotation.z,
      -sway + (win ? 0.064 * lead : clap ? 0.053 : 0.145 * slump),
      weight,
    )
    model.getWorldQuaternion(this.world)
    for (const [side, d] of sides) {
      const main = d === lead
      const joint = b['clavicle' + side]
      joint.rotation.z += d * weight * (win ? 0.065 * lift : clap ? 0.017 : -0.055 * slump)
      if (win) {
        // An asymmetric wind-up, a couple of pumps, then a held portrait.
        // Vary the silhouette as well as timing for each cast member.
        const high = smoothstep(t, main ? 0.176 : 0.319, main ? 0.721 : 0.976)
        const arc = sin(high * PI)
        const pump = pop * (main ? 1 : 0.76)
        let x = 0.335 + 0.074 * d * beat * settle
        let y = 0.406 - 0.19 * pump
        let z = 0.139 + 0.086 * pump
        let tilt = -0.381
        let roll = 2.963 + 0.112 * beat * settle
        if (i === 0) {
          x += main ? 0.094 : -0.045
          y += main ? -0.054 : 0.033
        } else if (i === 1 && !main) {
          x = 0.122
          y = -0.118 + 0.037 * beat * settle
          z = 0.257
          tilt = -1.52
          roll = -0.919
        } else if (i === 2) {
          x = main ? 0.37 : 0.43
          y = main ? 0.349 - 0.174 * pump : 0.179 - 0.072 * pump
          z = 0.168
          roll = 3.197
        } else if (i === 3) {
          if (main) {
            x -= 0.111 * trace
            y -= 0.17 * trace
            roll += 0.39 * trace
          } else {
            x = 0.123
            y = -0.186
            z = 0.247
            tilt = -1.621
            roll = -0.892
          }
        } else if (i === 4) {
          x = main ? 0.266 : 0.392
          y = main ? 0.426 - 0.21 * pump : 0.066 + 0.136 * beat * settle
          z = main ? 0.108 : 0.229
        } else if (i === 5) {
          x = main ? 0.422 : 0.196
          y = main ? 0.302 - 0.113 * pump : 0.42 - 0.195 * pump
          z = 0.139
          roll += main ? -0.274 : 0.094
        }
        this.reach(
          side,
          d,
          lerp(0.318, x, high) + arc * 0.068,
          lerp(-0.334, y, high),
          lerp(0.157, z, high) + arc * (y < 0 ? 0.036 : 0.125),
          lerp(-0.685, tilt, high),
          lerp(0.041, roll, high),
        )
      } else if (clap) {
        const gather = smoothstep(t, 0.18, 0.619)
        const last = main ? 0.179 : 0.086
        const x = lerp(0.334, 0.052 + 0.191 * open, gather) + photo * last
        const y = lerp(-0.36, -0.109 + 0.026 * beat * settle, gather) + photo * (main ? 0.179 : -0.139)
        const z = lerp(0.183, 0.298 + 0.02 * open, gather) - 0.057 * photo
        this.reach(side, d, x, y, z, lerp(-0.531, -2.175, gather), photo * (main ? 0.361 : -0.491))
      } else {
        // A sheepish rub of the temple, a glance at the winner and a
        // one-handed salute. The low hand stays clear of the hip.
        const high = main ? smoothstep(t, 2.04, 2.782) : 0
        const rub = main ? trace : 0
        const x = 0.331 - 0.107 * rub + 0.069 * high + 0.058 * sin(wave) * high * settle
        const y = -0.375 + 0.568 * rub + 0.506 * high
        const z = 0.137 + 0.049 * rub + 0.069 * high + 0.138 * sin(PI * (rub + high))
        const arm = high + rub
        this.reach(
          side,
          d,
          x,
          y,
          z,
          -0.571 - 0.354 * arm,
          2.977 * arm - 0.339 + rub * 0.711 + 0.307 * beat * high * settle,
        )
      }
    }
    return win ? 'cheer' : !clap && slump > 0.333 ? 'blush' : 'idle'
  }
}
