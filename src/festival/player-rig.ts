import * as T from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { Actor } from '../actors'
import { CrewMotion } from '../stylist-motion'

// A local, fully articulated copy of the selected player. Venue poses never
// modify the skeleton, custom clothing or accessories used back on the street.
export class PlayerRig {
  readonly root = new T.Group()
  readonly body: T.Object3D
  readonly joints: Record<string, T.Object3D> = {}
  private bones = new Set<T.Skeleton>()
  private motion = new CrewMotion()
  private tmp = new T.Vector3()
  private aim = new T.Vector3()
  private bend = new T.Vector3()
  private upper = new T.Vector3()
  private lower = new T.Vector3()

  constructor(
    parent: T.Object3D,
    actor: Actor,
    readonly seat: number,
  ) {
    this.body = clone(actor.model)
    this.body.visible = true
    this.body.position.set(0, 0, 0)
    this.body.rotation.set(0, 0, 0)
    this.body.traverse((o) => {
      if (o instanceof T.Bone) this.joints[o.name.replaceAll('.', '')] = o
      if (o instanceof T.SkinnedMesh) {
        this.bones.add(o.skeleton)
        o.frustumCulled = false
      }
    })
    parent.add(this.root)
    this.root.add(this.body)
  }

  reset(t: number) {
    this.body.position.set(0, 0, 0)
    const b = this.joints
    if (!b.head) return false
    this.motion.pose(b, this.body, this.seat, t, 'idle', 0, 0, 0)
    return true
  }

  // Lower the hips as the knees bend, keeping the soles on the deck.
  ground(height: number) {
    const b = this.joints
    this.body.updateWorldMatrix(true, true)
    b.footL.getWorldPosition(this.upper)
    b.footR.getWorldPosition(this.lower)
    this.root.worldToLocal(this.upper)
    this.root.worldToLocal(this.lower)
    this.body.position.y += height - (this.upper.y + this.lower.y) * 0.5
    this.body.position.z -= (this.upper.z + this.lower.z) * 0.5
  }

  // Two-link arm IK in the upper arm's parent space. Solve the elbow
  // geometrically so both hands stay on the grip even on a mirrored stance.
  reach(side: 'L' | 'R', goal: T.Vector3) {
    const b = this.joints,
      arm = b['upper_arm' + side],
      elbow = b['forearm' + side],
      hand = b['hand' + side]
    const u = elbow.position.length(),
      v = hand.position.length() + 0.061
    const target = arm.parent!.worldToLocal(this.aim.copy(goal)).sub(arm.position)
    const d = T.MathUtils.clamp(target.length(), Math.abs(u - v) + 0.001, u + v - 0.001)
    target.normalize()
    const h = (u * u - v * v + d * d) / (2 * d)
    const pole = this.bend.set(side === 'L' ? 0.6 : -0.6, -0.22, -1)
    pole.addScaledVector(target, -pole.dot(target)).normalize()
    const upper = this.upper
      .copy(target)
      .multiplyScalar(h)
      .addScaledVector(pole, Math.sqrt(Math.max(0, u * u - h * h)))
    const lower = this.lower.copy(target).multiplyScalar(d).sub(upper)
    arm.quaternion.setFromUnitVectors(this.tmp.copy(elbow.position).normalize(), upper.normalize())
    lower.applyQuaternion(this.inv.copy(arm.quaternion).invert()).normalize()
    elbow.quaternion.setFromUnitVectors(this.tmp.copy(hand.position).normalize(), lower)
    hand.quaternion.identity()
  }
  private inv = new T.Quaternion()

  dispose() {
    this.bones.forEach((s) => s.dispose())
    this.root.removeFromParent()
  }
}
