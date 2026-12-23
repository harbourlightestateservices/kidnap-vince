import { expect, it } from 'vitest'
import * as T from 'three'
import { StrikeSparks } from '../src/festival/bumper-effects'
import { ModelKit } from '../src/festival/kit'
import type { BumpEvent } from '../shared/festival/bumper'

const block: BumpEvent = { id: 2, from: 0, to: 1, at: 1020, x: 1, z: -2, kind: 'block', perfect: true }

function fixture() {
  const kit = new ModelKit()
  const scene = new T.Scene()
  const sparks = new StrikeSparks(scene, kit)
  const mesh = scene.children[0] as T.InstancedMesh
  const position = () => {
    const m = new T.Matrix4()
    mesh.getMatrixAt(0, m)
    return new T.Vector3().setFromMatrixPosition(m)
  }
  return { kit, sparks, mesh, position }
}

it('emits one burst at the real contact point and follows the paused clock', () => {
  const { kit, sparks, mesh, position } = fixture()
  sparks.draw([block], 1000, false, false)
  expect(mesh.visible).toBe(false)
  sparks.draw([block], 1020, false, false)
  const a = position()
  expect(mesh.visible).toBe(true)
  expect(a.x).toBeCloseTo(block.x)
  expect(a.z).toBeCloseTo(block.z)
  sparks.draw([block], 1190, false, false)
  const b = position()
  expect(b.y).toBeGreaterThan(a.y)
  expect(b.distanceTo(a)).toBeGreaterThan(0.3)
  sparks.draw([block], 1190, false, false)
  expect(position()).toEqual(b)
  sparks.draw([block], 1950, false, false)
  expect(mesh.visible).toBe(false)
  kit.dispose()
})

it('bounds a full event burst, reduces detail on phones and suppresses motion on request', () => {
  const { kit, sparks, mesh } = fixture()
  const events = Array.from({ length: 8 }, (_, i) => ({ ...block, id: i }))
  sparks.draw(events, 1140, false, false)
  const n = mesh.count
  expect(n).toBeLessThanOrEqual(mesh.instanceMatrix.count)
  expect(n).toBeGreaterThan(8)
  expect(Array.from(mesh.instanceMatrix.array).every(Number.isFinite)).toBe(true)
  sparks.draw(events, 1140, false, true)
  expect(mesh.count).toBeLessThan(n)
  expect(mesh.count).toBeGreaterThan(0)
  sparks.draw(events, 1140, true, false)
  expect(mesh.visible).toBe(false)
  expect(mesh.count).toBe(0)
  expect(kit.owned.has(mesh)).toBe(true)
  expect(kit.owned.has(mesh.geometry)).toBe(true)
  expect(kit.owned.has(mesh.material as T.Material)).toBe(true)
  kit.dispose()
  expect(kit.owned.size).toBe(0)
})
