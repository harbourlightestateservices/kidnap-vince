import * as T from 'three'
import { ball, box, group, line, tube } from '../art'
import { forearm, gold, ink, navy, pack, white, type Arena } from './sports-art'
import type { climbPose } from './climb-guide'

function glove(stage: Arena, side: number) {
  const palm = group(stage.scene)
  const pad = group(palm)
  const skin = stage.skin
  ball(pad, ink, 0, 0.046, 0, 0.05, 0.064, 0.027)
  box(pad, ink, 0, 0.052, 0, 0.085, 0.076, 0.047, 1)
  box(pad, navy, 0, 0.05, 0.025, 0.069, 0.055, 0.012, 1)
  box(pad, gold, 0, 0.05, 0.032, 0.046, 0.008, 0.003)
  ball(pad, skin, -side * 0.032, 0.032, -0.014, 0.029, 0.042, 0.022)
  const a = [-side * 0.044, 0.053, -0.013],
    b = [-side * 0.066, 0.094, -0.056]
  line(pad, skin, a, b, 0.015)
  ball(pad, skin, b[0], b[1], b[2], 0.015)
  pack(pad)

  // The taped fingers share two pivots so they uncurl in flight and
  // hook over the lip on contact without one draw call per joint.
  const knuckles = group(palm, 0, 0.079, 0)
  const tips = group(palm, 0, 0.118, 0)
  for (let i = 0; i < 4; i++) {
    const x = side * (i - 1.5) * 0.0216,
      r = 0.012 - i * 0.00056
    const len = [0.041, 0.047, 0.043, 0.034][i]
    tube(knuckles, skin, x, 0.0195, 0, r, 0.039)
    ball(knuckles, skin, x, 0.039, 0, r)
    if (i === 1 || i === 2) tube(knuckles, white, x, 0.024, 0, r + 0.0007, 0.01)
    tube(tips, skin, x, len / 2, 0, r * 0.94, len)
    ball(tips, skin, x, len, 0, r * 0.94)
    line(tips, skin, [x, len, 0], [x, len + 0.009, -0.022], r * 0.84)
    ball(tips, skin, x, len + 0.009, -0.022, r * 0.84)
  }
  pack(knuckles)
  pack(tips)
  return { palm, tips }
}

export function climbArm(stage: Arena, index: number) {
  const side = index ? 1 : -1
  const { palm, tips } = glove(stage, side)
  const arm = forearm(stage.scene, stage.skin, stage.shirt)
  const sleeve = group(stage.scene)
  tube(sleeve, stage.shirt, 0, 0.5, 0, 0.069, 1, 1.16)
  ball(sleeve, stage.shirt, 0, 0, 0, 0.069, 0.17, 0.069)
  ball(sleeve, stage.shirt, 0, 1, 0, 0.083, 0.215, 0.083)
  pack(sleeve)
  const elbow = new T.Vector3(),
    shoulder = new T.Vector3()
  const axis = new T.Vector3(0, 1, 0),
    dir = new T.Vector3(),
    bend = new T.Vector3()
  function place(pose: ReturnType<typeof climbPose>, step: number, t: number, reduced: boolean) {
    const { y, lane, open, loose, grab } = pose.hands[index]
    const x = (lane - 1) * step
    const flick = reduced ? 0 : Math.sin(t * 0.029) * loose
    const shared = Math.max(0, 1 - Math.abs(lane - pose.hands[1 - index].lane))
    const dx = side * (Math.max(0, 1 - Math.abs(x) / 0.13) * (0.028 + 0.018 * shared) + 0.012 * flick)
    palm.position.set(x + dx, y - 0.078 + 0.039 * open, 0.083 + 0.143 * open + 0.15 * grab)
    palm.rotation.set(
      -0.245 - 0.24 * open + 0.23 * flick,
      side * (0.119 + 0.28 * open),
      side * (0.133 + 0.46 * loose + 1.25 * grab),
    )
    tips.rotation.x = -1.21 + 1.09 * open

    // Solve two equal bones about the shoulder-to-wrist axis. The elbow
    // swings out and down as the body comes up instead of stretching.
    shoulder.set(side * Math.min(0.21, step * 0.78) + pose.sway, pose.body - 0.118, 0.62)
    dir.subVectors(palm.position, shoulder)
    const radius = Math.sqrt(Math.max(0, 0.4 ** 2 - dir.lengthSq() / 4))
    dir.normalize()
    bend.set(side * 0.54, -1, 0.1)
    bend.addScaledVector(dir, -dir.dot(bend)).normalize()
    elbow.lerpVectors(shoulder, palm.position, 0.5).addScaledVector(bend, radius)
    arm(elbow, palm.position)
    sleeve.position.copy(elbow)
    dir.subVectors(shoulder, elbow)
    sleeve.scale.y = dir.length()
    sleeve.quaternion.setFromUnitVectors(axis, dir.normalize())
  }
  return { palm, elbow, place }
}

// Keep the rope pinched in the glove as the climber takes their weight
// on it, then let it slide out of the frame when they are back on rock.
export function belayLine(stage: Arena) {
  const axis = new T.Vector3(0, 1, 0),
    dir = new T.Vector3()
  function segment() {
    const root = group(stage.scene)
    tube(root, gold, 0, 0.5, 0, 0.008, 1)
    for (let j = 0; j < 16; j++) tube(root, navy, 0, (j + 0.5) / 16, 0, 0.0083, 0.01)
    pack(root)
    return (a: T.Vector3, b: T.Vector3, visible: number) => {
      root.visible = visible > 0
      if (!root.visible) return
      root.position.copy(a)
      dir.subVectors(b, a)
      root.scale.set(visible, dir.length(), visible)
      root.quaternion.setFromUnitVectors(axis, dir.normalize())
    }
  }
  const above = segment(),
    below = segment()
  const point = new T.Vector3(),
    end = new T.Vector3()
  return (pose: ReturnType<typeof climbPose>, step: number, hand: T.Group) => {
    const { rope, body, slippingHand } = pose
    const x = step * (slippingHand ? 1 : -1)
    point.set(x * (1.55 - 0.62 * rope), body + 0.076, 0.13)
    const grab = pose.hands[slippingHand].grab
    if (grab > 0) point.lerp(hand.localToWorld(end.set(0, 0.089, -0.043)), grab)
    above(point, end.set(x * 1.73, body + 1.26, 0.034), rope)
    below(point, end.set(x * 0.54, body - 0.77, 0.41), rope)
  }
}
