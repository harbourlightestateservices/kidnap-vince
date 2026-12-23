import * as T from 'three'

// Target point, bend direction and optional end orientation all live in the
// upper joint's parent frame. The bind offsets need not point down an axis.
// Reuse the solver and its scratch vectors for the life of the limb.
export class TwoBoneIK {
  readonly length: number
  private readonly a: number
  private readonly b: number
  private readonly axis = new T.Vector3()
  private readonly bend = new T.Vector3()
  private readonly first = new T.Vector3()
  private readonly second = new T.Vector3()
  private readonly bind = new T.Vector3()
  private readonly q1 = new T.Quaternion()
  private readonly q2 = new T.Quaternion()

  constructor(
    private readonly upper: T.Object3D,
    private readonly mid: T.Object3D,
    private readonly end: T.Object3D,
  ) {
    this.a = mid.position.length()
    this.b = end.position.length()
    this.length = this.a + this.b
  }

  solve(target: T.Vector3, pole: T.Vector3, weight = 1, orientation?: T.Quaternion) {
    if (weight <= 0 || !this.a || !this.b) return
    const { a, b, axis, bend, first, second, bind, q1, q2, upper, mid, end } = this
    axis.subVectors(target, upper.position)
    const distance = axis.length()
    if (distance < 1e-7) axis.copy(mid.position)
    axis.normalize()
    const reach = T.MathUtils.clamp(distance, Math.abs(a - b) + 1e-5, this.length - 1e-5)
    bend.copy(pole).addScaledVector(axis, -pole.dot(axis))
    if (bend.lengthSq() < 1e-8) {
      if (Math.abs(axis.x) < 0.7) bend.set(1, 0, 0)
      else bend.set(0, 1, 0)
      bend.addScaledVector(axis, -bend.dot(axis))
    }
    // Intersect the two reach spheres in the plane chosen by the pole.
    const along = (a * a - b * b + reach * reach) / (2 * reach)
    first
      .copy(axis)
      .multiplyScalar(along)
      .addScaledVector(bend.normalize(), Math.sqrt(Math.max(0, a * a - along * along)))
    second.copy(axis).multiplyScalar(reach).sub(first)
    q1.setFromUnitVectors(bind.copy(mid.position).normalize(), first.normalize())
    upper.quaternion.slerp(q1, weight)
    second.applyQuaternion(q1.invert()).normalize()
    q2.setFromUnitVectors(bind.copy(end.position).normalize(), second)
    mid.quaternion.slerp(q2, weight)
    if (orientation) end.quaternion.slerp(q2.invert().multiply(q1).multiply(orientation), weight)
  }
}
