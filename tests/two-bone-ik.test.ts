import * as T from 'three'
import { expect, it } from 'vitest'
import { TwoBoneIK } from '../src/two-bone-ik'

function limb() {
  const frame = new T.Group(),
    upper = new T.Bone(),
    mid = new T.Bone(),
    end = new T.Bone()
  frame.position.set(-6, 0.81, 2)
  frame.rotation.set(0.21, 1.18, -0.26)
  frame.add(upper)
  upper.add(mid)
  mid.add(end)
  upper.position.set(0.14, 0.034, -0.021)
  mid.position.set(0.04, -0.42, 0.037)
  end.position.set(-0.02, -0.36, -0.04)
  const local = (joint: T.Object3D) => frame.worldToLocal(joint.getWorldPosition(new T.Vector3()))
  return { frame, upper, mid, end, local, ik: new TwoBoneIK(upper, mid, end) }
}

it('reaches a local target with the knee forward and the sole flat through a rotated parent', () => {
  const { frame, mid, end, local, ik } = limb()
  const target = new T.Vector3(0.24, -0.46, -0.08)
  ik.solve(target, new T.Vector3(0, 0, 1), 1, new T.Quaternion())
  expect(local(end).distanceTo(target)).toBeLessThan(1e-6)
  expect(local(mid).z).toBeGreaterThan(0.15)
  expect(end.getWorldQuaternion(new T.Quaternion()).angleTo(frame.quaternion)).toBeLessThan(1e-6)
  ik.solve(target, new T.Vector3(0, 0, -1))
  expect(local(mid).z).toBeLessThan(-0.15)
})

it('clamps unreachable or singular targets to the actual links, leaving bone lengths unchanged', () => {
  const { upper, mid, end, local, ik } = limb()
  const a = mid.position.clone(),
    b = end.position.clone()
  const pole = new T.Vector3(0, 0, 1)
  ik.solve(new T.Vector3(0.14, 0.034, 2), pole)
  expect(local(end).distanceTo(upper.position)).toBeCloseTo(a.length() + b.length(), 3)
  expect(local(end).z).toBeGreaterThan(0.75)
  ik.solve(upper.position, pole)
  expect(local(end).distanceTo(upper.position)).toBeCloseTo(a.length() - b.length(), 3)
  expect(mid.position.equals(a)).toBe(true)
  expect(end.position.equals(b)).toBe(true)
})

it('blends in from animation without resetting a wrist that has no orientation target', () => {
  const { mid, end, ik } = limb()
  mid.rotation.x = -0.55
  end.rotation.z = 0.135
  const first = mid.quaternion.clone(),
    hand = end.quaternion.clone()
  const target = new T.Vector3(0.12, 0.094, 0.43)
  const pole = new T.Vector3(0.2, -1, 0)
  ik.solve(target, pole, 0)
  expect(mid.quaternion.angleTo(first)).toBeLessThan(1e-6)
  ik.solve(target, pole, 0.5)
  const half = mid.quaternion.clone()
  ik.solve(target, pole)
  expect(mid.quaternion.angleTo(first)).toBeGreaterThan(0.1)
  expect(mid.quaternion.angleTo(half)).toBeCloseTo(first.angleTo(half), 5)
  expect(end.quaternion.angleTo(hand)).toBeLessThan(1e-6)
})
