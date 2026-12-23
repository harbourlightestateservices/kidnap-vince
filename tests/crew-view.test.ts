import { expect, it } from 'vitest'
import * as T from 'three'
import { actorFor } from './cast-fixture'
import { names } from '../shared/data'
import { encodeStyle } from '../shared/style'
import { sculpts } from '../src/stylist-mesh'

const camera = new T.PerspectiveCamera(38, 1, 0.06, 80)
const scene = new T.Scene()
function visible(mesh: T.SkinnedMesh, y: number, z: number, look: number) {
  camera.position.set(0, y, z)
  camera.lookAt(0, look, z - 2)
  camera.updateMatrixWorld()
  const g = mesh.geometry
  const before = { ...g.drawRange }
  const render = [
    {} as T.WebGLRenderer,
    scene,
    camera,
    g,
    mesh.material as T.Material,
    null as unknown as T.Group,
  ] as const
  mesh.onBeforeRender(...render)
  const count = Math.min(g.index!.count, g.drawRange.count)
  mesh.onAfterRender(...render)
  expect(g.drawRange).toEqual(before)
  return count
}
it.each(names)('clips only off-camera faces and seats in both views for %s', async (name) => {
  const actor = await actorFor(name),
    mesh = actor.surface!,
    g = mesh.geometry
  const neck = sculpts[name].neck
  // Only current sculpts have this stable index order and bounded rig.
  const bone = new T.Vector3()
  const pos = g.getAttribute('position'),
    joints = g.getAttribute('skinIndex'),
    weights = g.getAttribute('skinWeight')
  let headReach = 0,
    bodyReach = 0
  const headBones = new Set<number>()
  for (let k = 0; k < pos.count; k++) {
    for (let m = 0; m < 4; m++) {
      if (!weights.getComponent(k, m)) continue
      const id = joints.getComponent(k, m)
      const reach = bone
        .fromBufferAttribute(pos, k)
        .applyMatrix4(mesh.bindMatrix)
        .applyMatrix4(mesh.skeleton.boneInverses[id])
        .length()
      if (k < neck) bodyReach = Math.max(bodyReach, reach)
      else {
        headBones.add(id)
        headReach = Math.max(headReach, reach)
      }
    }
  }
  expect([...headBones].every((k) => k === 4 || k === 6)).toBe(true)
  expect(headReach).toBeLessThan(0.225)
  expect(bodyReach).toBeLessThan(0.5)
  for (const look of ['', encodeStyle({ hair: 3, hat: 2, jacket: 3, beard: 2, footwear: 1 }), '']) {
    actor.fit([], -1, look)
    actor.animate(1.8, 'idle', 0)
    actor.root.updateMatrixWorld(true)
    const index = g.index!,
      count = Math.min(g.drawRange.count, index.count)
    let head = 0
    while (head < count && index.getX(head) < neck) head++
    expect(head % 3).toBe(0)
    let mismatch = 0
    for (let j = head; j < count; j++) if (index.getX(j) < neck) mismatch++
    expect(mismatch).toBe(0)
    expect(visible(mesh, 1, 4, 1)).toBe(count)
    expect(visible(mesh, 0.6, -1, 0.6)).toBe(0)
    expect(visible(mesh, 0.25, 1, 0.25)).toBe(head)
    expect(visible(mesh, 1.6, 1, 1.6)).toBe(count)
    actor.animate(0.5, 'sit', 0)
    actor.root.updateMatrixWorld(true)
    expect(visible(mesh, 1, -1, 1)).toBe(0)
    expect(visible(mesh, 0.94, 2, 0.94)).toBe(Math.min(index.count, g.drawRange.count))
  }
})
