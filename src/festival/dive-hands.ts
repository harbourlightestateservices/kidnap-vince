import * as T from 'three'
import { ball, box, group, line, ring, tube } from '../art'
import { skinColors, swatches } from '../stylist-colors'
import { decodeStyle } from '../../shared/style'
import { colors } from '../../shared/data'
import { rollTime, tau } from '../../shared/festival/dive-course'
import { bake, cream, gold, ink, mint, navy, orange, red, release, steel } from './dive-art'
import type { Flight, FlightPose } from './dive-flight'

const { PI, sin, cos, tan, min, max } = Math
const { clamp, lerp, smoothstep } = T.MathUtils

// The diver wears a barometric dial on the outside of the left wrist.
function instrument(parent: T.Group) {
  const clock = group(parent, 0, -0.054, 0.058)
  clock.rotation.x = 0.371
  const dial = group(clock)
  for (const [c, r, z, h] of [
    [ink, 0.049, 0, 0.024],
    [steel, 0.045, 0.012, 0.009],
    [cream, 0.041, 0.017, 0.006],
  ]) {
    tube(dial, c, 0, 0, z, r, h).rotation.x = PI * 0.5
  }
  for (let j = 0; j < 36; j++) {
    const a = (tau * j) / 36,
      r = j % 3 ? 0.035 : 0.0325
    const tick = box(
      dial,
      j > 31 ? red : ink,
      -r * sin(a),
      r * cos(a),
      0.0205,
      j % 3 ? 0.0014 : 0.0024,
      j % 3 ? 0.0043 : 0.009,
      0.0015,
    )
    tick.rotation.z = a
  }
  box(dial, navy, 0, -0.018, 0.0204, 0.018, 0.004, 0.001)
  ball(dial, ink, 0, 0, 0.024, 0.0053)
  bake(dial)
  const needle = group(clock)
  box(needle, red, 0, 0.011, 0.0221, 0.0036, 0.042, 0.0015)
  bake(needle)
  return needle
}

function glove(root: T.Group, hand: number, skin: number, team: number) {
  const wrist = group(root)
  const palm = group(wrist)
  const glove = 0x203b52,
    pad = 0x355870
  // Palm, leather reinforcement, side piping, and stitched knuckle pads.
  ball(palm, glove, 0, 0.057, 0, 0.063, 0.078, 0.036)
  box(palm, glove, 0, 0.057, 0, 0.104, 0.094, 0.054, 1)
  box(palm, pad, 0, 0.055, 0.029, 0.087, 0.061, 0.017, 1)
  box(palm, team, 0, 0.035, 0.038, 0.078, 0.012, 0.002, 1)
  for (let i = 0; i < 3; i++) {
    const y = 0.051 + i * 0.009
    for (const side of [-1, 1])
      line(palm, i ? steel : cream, [0, y + 0.009, 0.039], [side * 0.019, y, 0.039], 0.0021)
  }
  const fingers: T.Group[] = []
  for (let j = 0; j < 4; j++) {
    const x = hand * (j - 1.5) * 0.0288
    const y = [0.105, 0.111, 0.106, 0.092][j]
    const scale = [0.989, 1.06, 0.974, 0.821][j]
    ball(palm, ink, x * 0.929, y - 0.016, 0.019, 0.0148, 0.024, 0.0143)
    box(palm, pad, x * 0.932, y - 0.016, 0.031, 0.019, 0.017, 0.006, 1)
    // Half-finger gloves expose the articulated fingertips in the player's tone.
    const digit = group(wrist, x, y, 0.001)
    digit.scale.setScalar(scale)
    tube(digit, glove, 0, 0.013, 0, 0.0156, 0.034, 0.93)
    ball(digit, glove, 0, 0.029, 0, 0.0144, 0.013, 0.0154)
    tube(digit, ink, 0, 0.032, 0, 0.015, 0.009, 0.98)
    tube(digit, skin, 0, 0.048, -0.002, 0.0138, 0.026, 0.873).rotation.x = -0.17
    ball(digit, skin, 0, 0.063, -0.006, 0.0126, 0.019, 0.0132).rotation.x = -0.327
    ball(digit, skin, 0, 0.075, -0.011, 0.0119, 0.012, 0.012)
    ball(digit, 0xfee3c6, 0, 0.071, 0.0007, 0.0073, 0.008, 0.00165).rotation.x = -0.311
    fingers.push(bake(digit))
  }
  const thumb = group(wrist, -hand * 0.039, 0.035, -0.003)
  ball(thumb, glove, -hand * 0.009, 0.015, 0, 0.021, 0.038, 0.025)
  tube(thumb, ink, -hand * 0.009, 0.037, 0, 0.019, 0.014, 0.96)
  ball(thumb, skin, -hand * 0.009, 0.053, 0, 0.0164, 0.023, 0.017)
  ball(thumb, skin, -hand * 0.011, 0.069, -0.004, 0.015, 0.015, 0.016)
  bake(thumb)
  const cuff = group(palm)
  tube(cuff, ink, 0, -0.005, 0, 0.056, 0.031, 0.973)
  tube(cuff, team, 0, -0.021, 0, 0.057, 0.012)
  tube(cuff, navy, 0, -0.055, 0, 0.059, 0.062, 0.948)
  tube(cuff, ink, 0, -0.079, 0, 0.061, 0.028)
  tube(cuff, steel, 0, -0.093, 0, 0.0628, 0.009)
  // Thick ripstop sleeve flares toward the elbow.
  tube(cuff, team, 0, -0.49, 0, 0.154, 0.8, 0.38)
  tube(cuff, cream, 0, -0.144, 0, 0.068, 0.017, 0.961)
  tube(cuff, ink, 0, -0.162, 0, 0.071, 0.022, 0.968)
  tube(cuff, cream, 0, -0.178, 0, 0.072, 0.008, 0.986)
  line(cuff, ink, [hand * 0.042, -0.103, 0.044], [hand * 0.105, -0.872, 0.107], 0.0046)
  if (hand > 0) {
    box(cuff, ink, 0, -0.053, 0.048, 0.084, 0.047, 0.023, 1)
    box(cuff, orange, 0, -0.055, 0.061, 0.073, 0.027, 0.011, 1)
    box(cuff, cream, 0, -0.055, 0.067, 0.034, 0.006, 0.003)
  }
  bake(palm)
  const needle = hand < 0 ? instrument(wrist) : undefined
  const loop = group(wrist, 0, 0.129, -0.029)
  for (const d of [-1, 1]) line(loop, ink, [d * 0.056, 0, 0], [d * 0.015, 0.089, 0], 0.005)
  box(loop, gold, 0, 0, 0, 0.139, 0.023, 0.023, 1)
  box(loop, red, 0, 0.083, 0.001, 0.042, 0.027, 0.016, 1)
  bake(loop)
  return { wrist, thumb, needle, loop, fingers }
}

// Feet swing forward under the harness before the flare. These stay aligned
// to gravity as the diver looks up at the wing and back down the airstrip.
function boot(parent: T.Object3D, side: number, color: number, team: number) {
  const ankle = group(parent)
  line(ankle, ink, [0, 0, 0], [side * 0.025, 0.464, 0.141], 0.076)
  ball(ankle, ink, side * 0.025, 0.466, 0.147, 0.088, 0.079, 0.092)
  line(ankle, ink, [side * 0.025, 0.461, 0.147], [-side * 0.042, 0.673, 0.829], 0.091)
  line(ankle, navy, [side * 0.025, 0.476, 0.176], [side * 0.024, 0.497, 0.242], 0.098)
  line(ankle, team, [side * 0.028, 0.504, 0.117], [side * 0.027, 0.497, 0.169], 0.012)
  line(ankle, navy, [0, 0.044, 0.012], [0, 0.119, 0.036], 0.082)
  const shoe = group(ankle, 0, -0.073, -0.072)
  box(shoe, ink, 0, -0.024, 0, 0.145, 0.064, 0.295, 1)
  box(shoe, cream, 0, -0.005, 0, 0.146, 0.047, 0.297, 1)
  box(shoe, color, 0, 0.039, 0.009, 0.144, 0.097, 0.274, 1)
  ball(shoe, color, 0, 0.031, -0.102, 0.073, 0.053, 0.069)
  box(shoe, team, 0, 0.063, -0.013, 0.083, 0.062, 0.118, 1)
  for (let j = 0; j < 4; j++)
    box(shoe, cream, 0, 0.092, 0.022 - j * 0.023, 0.076, 0.008, 0.009).rotation.y =
      side * (j % 2 ? -0.17 : 0.17)
  box(shoe, cream, 0, 0.063, -0.131, 0.105, 0.012, 0.016, 1)
  return bake(ankle)
}
export class FlightHands {
  private brake = 0
  private previous = -1
  private root: T.Group
  private feet: T.Group[]
  private hands: ReturnType<typeof glove>[]
  readonly grips = [new T.Vector3(), new T.Vector3()]
  constructor(
    scene: T.Scene,
    f: Flight,
    readonly pilot: number,
  ) {
    this.root = group(scene)
    const p = f.s.players[pilot]
    const skin = skinColors[decodeStyle(p?.style).skin] || 0xd99368
    const team = parseInt(colors[pilot]?.slice(1) || 'ffc434', 16)
    this.hands = [-1, 1].map((side) => glove(this.root, side, skin, team))
    const shoes = swatches.shoes[decodeStyle(p?.style).shoes] || navy
    this.feet = [-1, 1].map((side) => boot(scene, side, shoes, team))
  }
  update(f: Flight, v: FlightPose, camera: T.PerspectiveCamera) {
    const player = f.event.data.crew[this.pilot]
    const half = tan((camera.fov * PI) / 360),
      width = half * camera.aspect
    const size = min(1.13, width / 0.936, half / 0.723)
    const t = f.reduced ? 0 : f.time * 0.001
    const roll = f.reduced ? 0 : sin(PI * clamp((f.time - player.roll) / rollTime, 0, 1))
    const pull = smoothstep(v.age, 0, 302) * (1 - smoothstep(v.age, 302, 737))
    const lean = clamp(player.vx * 0.146, -1, 1)
    const push = clamp(-player.vz * 0.151, -1, 1)
    const hands = smoothstep(v.age, 217, 847)
    const dt = f.time - this.previous
    const target = player.braking ? 1 : 0
    this.brake =
      f.reduced || dt < 0 || dt > 290 ? target : lerp(this.brake, target, 1 - Math.exp(-dt * 0.018))
    this.previous = f.time
    const spreadArms = this.brake * (1 - hands)
    const cabin = 1 - smoothstep(v.exit, 185, 898)
    this.root.quaternion.copy(camera.quaternion)
    this.root.position.copy(camera.position)
    const toe = smoothstep(v.age, 1840, 2470) * (1 - smoothstep(v.age, 3410, 3990))
    for (const [i, foot] of this.feet.entries()) {
      foot.visible = toe > 0.005
      if (!foot.visible) continue
      const side = i ? 1 : -1
      foot.position.set(
        side * (0.148 + 0.057 * toe),
        -1.49 + 0.184 * toe + 0.036 * sin(5 * t) * side,
        -0.036 - 0.582 * toe + 0.045 * cos(4 * t) * side,
      )
      foot.rotation.set(0.236 * toe, -side * 0.128, side * 0.081 * toe)
    }
    this.hands.forEach(({ wrist, thumb, needle, loop, fingers }, i) => {
      const side = i ? 1 : -1
      const wind = f.reduced
        ? 0
        : sin(2.716 * t + i * 1.71) * 0.56 + 0.27 * sin(17.079 * t + i * 3.32) + 0.17 * cos(21.881 * t + i)
      const fold = 0.035 + 0.497 * cabin + 0.31 * roll + hands * 1.24
      const reach = side > 0 ? pull : 0
      const flight = 0.043 * wind + 0.087 * lean * side
      const step = f.reduced ? 0 : side * sin(0.015 * v.exit) * sin(PI * clamp(v.exit / 711, 0, 1))
      const x =
        0.708 +
        0.085 * cabin -
        0.117 * roll -
        0.481 * reach -
        0.036 * hands +
        flight * 0.39 -
        0.073 * step +
        0.091 * spreadArms
      const y =
        -0.591 -
        0.151 * cabin +
        0.042 * wind +
        0.083 * push -
        0.137 * lean * side +
        0.15 * roll -
        0.192 * reach +
        0.168 * spreadArms +
        0.374 * hands -
        0.19 * v.flare +
        0.156 * step +
        (f.touch ? 0.052 * v.fly * (1 - hands) : 0)
      const depth = 0.493 - 0.056 * roll - 0.118 * reach + 0.022 * wind + 0.081 * step
      wrist.position.set(side * x * width * depth, y * half * depth, -depth)
      wrist.scale.setScalar(size)
      wrist.rotation.set(
        lerp(-0.762 + 0.081 * wind - 0.123 * cabin + 0.216 * step + 0.32 * spreadArms, -0.153, hands),
        -side * (0.14 + 0.078 * wind + 0.319 * roll),
        side * (0.321 + 0.097 * cabin - 0.328 * hands + 0.076 * wind),
        'ZXY',
      )
      fingers.forEach((finger, j) => {
        const spread = (j - 1.5) * (0.154 + 0.04 * wind + 0.079 * spreadArms) * (1 - hands)
        finger.rotation.set(-fold * (0.84 + 0.074 * j) - 0.043 * j, 0, -side * spread, 'ZXY')
      })
      thumb.rotation.set(-0.18 - 0.55 * hands, side * 0.29, -side * (-0.85 + 0.603 * hands))
      if (needle) needle.rotation.z = (-tau * 0.93 * v.altitude) / 3400
      loop.visible = hands > 0.08
      loop.scale.setScalar(max(0.01, hands))
      this.grips[i].set(0, 0.091, 0)
      loop.localToWorld(this.grips[i])
    })
  }
  dispose() {
    for (const foot of this.feet) release(foot)
    release(this.root)
  }
}
