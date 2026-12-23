import * as T from 'three'
import type { Actor } from './actors'
import type { Driver } from '../shared/sim'
import type { bullFrame, tossFrame } from './activityMotion'
import { TwoBoneIK } from './two-bone-ik'

type Motor = ReturnType<typeof bullFrame>
type Spill = ReturnType<typeof tossFrame>
const axle = 1.201
const spindle = new T.Object3D()
const anchor = new T.Vector3()
const pole = new T.Vector3()
const limbs = new WeakMap<T.Object3D, TwoBoneIK>()

// The mechanism and the wrists use the same local frame, even when the
// player is leaning against the turn and the piston is extending.
export function moveMachine(g: T.Object3D, m: Motor, reduced: boolean) {
  g.position.y = axle + (reduced ? 0 : (m.lift ?? 0))
  if (reduced) g.rotation.set(0, 0, 0)
  else g.rotation.set(m.pitch, m.roll * 0.214 + (m.twist ?? 0), m.roll, 'YXZ')
}

function plant(a: Actor, side: string, arm: boolean, weight: number) {
  const upper = a.j[(arm ? 'upper_arm' : 'thigh') + side]
  let solve = limbs.get(upper)
  if (!solve) {
    solve = new TwoBoneIK(upper, a.j[(arm ? 'forearm' : 'shin') + side], a.j[(arm ? 'hand' : 'foot') + side])
    limbs.set(upper, solve)
  }
  upper.parent!.worldToLocal(anchor)
  solve.solve(anchor, pole, weight)
}

function fall(a: Actor, g: T.Group, p: Driver, off: Spill) {
  const side = p.saddle?.side || 1
  const { seat, rise, flight, tilt, impact } = off
  const down = seat - rise
  g.rotation.set(-0.22 * flight + 0.24 * seat, -side * (0.52 * down + 1.19 * rise), tilt, 'YXZ')
  // Rotate about the pelvis, not the ankles. A low knee and one palm
  // catch the mat before the rider pushes up and steps into the stirrup.
  g.position.set(p.x + off.x, 1.59 + off.lift, p.z - 0.274 * seat)
  g.position.sub(anchor.set(0, a.j.pelvis.position.y - 0.384, 0).applyQuaternion(g.quaternion))
  a.j.chest.rotation.x += 0.37 * down + 0.41 * impact
  a.j.head.rotation.x += 0.19 * down
  a.j.head.rotation.z -= 0.28 * tilt
  for (const d of [-1, 1]) {
    const limb = d === 1 ? 'L' : 'R'
    const arm = a.j['upper_arm' + limb]
    arm.rotation.x += (d < 0 ? 1.65 : 0.74) * seat - 0.41 * flight
    arm.rotation.z += d * (0.62 * flight - (d < 0 ? 0.66 : 0.03) * seat)
    const handDown = d === side
    if (handDown || rise > 0) {
      const brace = handDown ? seat : rise
      pole.set(d * 0.37, 0.14, -0.66)
      anchor.set(p.x + off.x + d * 0.33 * down - side * 0.51 * rise,
        0.707 + (handDown ? 0.01 : 0.26) + 0.76 * rise, p.z + 0.184 * d)
      plant(a, limb, true, Math.max(0, brace - 0.82 * flight))
    }
    a.j['thigh' + limb].rotation.x += (d === side ? 0.74 : 0.25) * flight
    a.j['shin' + limb].rotation.x -= (d === side ? 0.68 : 0.91) * flight
    pole.set(d * 0.27, 0.85, 0.66)
    anchor.set(p.x + off.x - side * (0.47 + 0.147 * d) * down - side * 0.31 * rise,
      0.775, p.z + 0.21 + d * 0.206)
    plant(a, limb, false, Math.max(0, seat - 0.78 * flight))
  }
}

export function ridePose(a: Actor, g: T.Group, p: Driver, m: Motor, off: Spill | undefined, reduced: boolean) {
  if (!a.j.head) return
  if (off) return fall(a, g, p, off)
  moveMachine(spindle, m, reduced)
  const weight = reduced ? 0 : p.energy
  const posture = reduced ? 0 : p.saddle?.posture ?? 0
  const grip = p.saddle?.gripping
  g.rotation.set(spindle.rotation.x * 0.72, spindle.rotation.y, spindle.rotation.z * 0.58 + weight * 0.166, 'YXZ')
  g.position.set(p.x - 0.15 * weight, spindle.position.y - 0.207, p.z + 0.035 * posture)
  a.j.chest.rotation.x += 0.24 * posture + (grip ? 0.12 : 0)
  a.j.head.rotation.x -= 0.14 * posture + spindle.rotation.x * 0.26
  a.j.head.rotation.z -= 0.27 * g.rotation.z
  for (const d of [-1, 1]) {
    const limb = d === 1 ? 'L' : 'R'
    if (d < 0 && !grip) {
      a.j.upper_armR.rotation.z -= 0.38 * weight
      a.j.forearmR.rotation.x += spindle.rotation.x
      continue
    }
    pole.set(d * 0.58, -0.76, -0.26)
    anchor.set(d * 0.09, 0.574, 0.29).applyQuaternion(spindle.quaternion)
    anchor.x += p.x
    anchor.y += spindle.position.y
    anchor.z += p.z
    plant(a, limb, true, 1)
  }
}
