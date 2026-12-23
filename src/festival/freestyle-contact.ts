import * as T from 'three'
import { TwoBoneIK } from '../two-bone-ik'

type Joints = Record<string, T.Object3D>
type Side = 'L' | 'R'

// Boot centres are in the frame shared by the rider and their equipment.
// Each cast member has a different ankle height and thigh/shin length.
export class Boot {
  readonly sole = new T.Vector3()
  readonly rotation = new T.Quaternion()
  private euler = new T.Euler(0, 0, 0, 'YXZ')
  set(x: number, y: number, z: number, yaw: number, pitch = 0, roll = 0) {
    this.sole.set(x, y, z)
    this.rotation.setFromEuler(this.euler.set(pitch, yaw, roll))
  }
}

class Limb {
  readonly target = new T.Vector3()
  readonly rotation = new T.Quaternion()
  readonly leg: TwoBoneIK
  readonly arm: TwoBoneIK
  readonly hip: T.Object3D
  readonly shoulder: T.Object3D
  readonly wrist: T.Object3D
  readonly height: number
  constructor(b: Joints, side: Side) {
    this.hip = b['thigh' + side]
    this.shoulder = b['upper_arm' + side]
    this.wrist = b['hand' + side]
    const ankle = b['foot' + side],
      knee = b['shin' + side]
    this.height = b.pelvis.position.y + this.hip.position.y + knee.position.y + ankle.position.y
    this.leg = new TwoBoneIK(this.hip, knee, ankle)
    this.arm = new TwoBoneIK(this.shoulder, b['forearm' + side], this.wrist)
  }
  // The skeleton origin sits at floor level in its upright bind pose.
  aim(boot: Boot, inverse: T.Quaternion, origin: T.Vector3) {
    this.rotation.multiplyQuaternions(inverse, boot.rotation)
    this.target
      .set(0, this.height, -0.06)
      .applyQuaternion(boot.rotation)
      .add(boot.sole)
      .sub(origin)
      .applyQuaternion(inverse)
  }
}

export class RiderContact {
  private inverse = new T.Quaternion()
  private waist = new T.Vector3()
  private axis = new T.Vector3()
  private target = new T.Vector3()
  private limbs: [Limb, Limb]
  private pelvis: T.Object3D
  constructor(
    private model: T.Object3D,
    b: Joints,
  ) {
    this.limbs = [new Limb(b, 'L'), new Limb(b, 'R')]
    this.pelvis = b.pelvis
  }
  plant(left: Boot, right: Boot, crouch: number, weight = 0, sitBack = 0) {
    const frame = this.model.parent!
    const [l, r] = this.limbs
    this.inverse.copy(frame.quaternion).invert()
    l.aim(left, this.inverse, frame.position)
    r.aim(right, this.inverse, frame.position)
    const bend = T.MathUtils.clamp(crouch, 0, 1)
    const hip = this.waist.lerpVectors(l.target, r.target, 0.5 - 0.5 * T.MathUtils.clamp(weight, -1, 1))
    hip.y += l.leg.length * (0.965 - 0.599 * bend)
    hip.z -= 0.034 + 0.182 * bend + sitBack
    // A planted foot sets the reach limit, including when one boot is on
    // the road and the other is higher up on the trucks.
    for (const limb of this.limbs) {
      const d = this.axis.subVectors(limb.target, hip).sub(limb.hip.position)
      const span = (limb.leg.length - 0.009) ** 2 - d.x * d.x - d.z * d.z
      hip.y = Math.min(hip.y, limb.target.y - limb.hip.position.y + Math.sqrt(Math.max(0, span)))
    }
    this.model.position.subVectors(hip, this.pelvis.position)
    this.inverse.copy(this.pelvis.quaternion).invert()
    for (const limb of this.limbs) {
      limb.target.sub(hip).applyQuaternion(this.inverse)
      limb.rotation.premultiply(this.inverse)
      this.axis.set(limb === l ? 0.21 : -0.21, 0, 1).applyQuaternion(limb.rotation)
      limb.leg.solve(limb.target, this.axis, 1, limb.rotation)
    }
  }
  grip(side: Side, x: number, y: number, z: number, amount: number) {
    if (amount < 0.001) return
    const limb = this.limbs[side === 'L' ? 0 : 1]
    const point = this.model.parent!.parent!.localToWorld(this.target.set(x, y, z))
    limb.shoulder.parent!.worldToLocal(point)
    // Aim the palm, leaving room for the knuckles beyond the wrist.
    point.addScaledVector(this.axis.subVectors(limb.shoulder.position, point).normalize(), 0.067)
    this.axis.set(side === 'L' ? 0.73 : -0.73, -0.22, -1)
    limb.arm.solve(point, this.axis, amount)
  }
  tow(handle: T.Object3D, grab: number, side = -1) {
    // The boat draws the handle away from the chest. Keep the line taut
    // as the shoulders fold into a grab and the free arm reaches for the correct edge.
    const [l, r] = this.limbs
    const left = handle.parent!.worldToLocal(l.shoulder.getWorldPosition(this.axis))
    const right = handle.parent!.worldToLocal(r.shoulder.getWorldPosition(this.target))
    const reach = Math.min(l.arm.length, r.arm.length)
    const y = (side > 0 ? left : right).y - 0.185 + 0.324 * grab
    const z = Math.max(right.z, left.z) - reach * 0.863 + 0.079 * grab
    handle.position.set(0, y, z)
    this.grip('R', 0.227, y, z, side > 0 ? 1 - grab : 1)
    this.grip('L', -0.227, y, z, side > 0 ? 1 : 1 - grab)
    this.grip(side > 0 ? 'R' : 'L', 0.29 * side, 0.12, 0.175, grab)
  }
  pole(side: Side, handle: T.Object3D) {
    const { wrist } = this.limbs[side === 'L' ? 0 : 1]
    handle.parent!.worldToLocal(wrist.localToWorld(handle.position.set(0, -0.059, 0.018)))
  }
}
