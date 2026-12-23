import * as T from 'three'
import { expect, it, vi } from 'vitest'
import { Block } from '../src/districts'
import { asphalt, glass } from '../src/town'

function frontage() {
  const b = new Block(new T.Group())
  b.box(glass, 10, 5, -20, 1.56, 1.92, 0.13)
  b.box(glass, 11, 5, -20, 0.11, 2, 1.12)
  b.box(0xe2af71, 10, 8, -20, 2.14, 1.31, 0.15)
  b.box(glass, 0, 0.37, -10, 0.12, 0.14, 0.09)
  b.box(0x873f40, 25, 6, -27, 12, 12, 14)
  b.box(asphalt, 6, -0.09, -16, 32, 0.191, 14)
  b.box(0xfff2c9, 12, 5, -18, 0.29, 0.1, 0.63)
  b.finish()
  return b
}

it('gives glass, lit panes, siding and asphalt different treatments without extra draws', () => {
  const b = frontage()
  expect(b.root.children).toHaveLength(1)
  const mesh = b.root.children[0] as T.InstancedMesh
  const detail = mesh.geometry.getAttribute('surface')
  expect(detail).toBeInstanceOf(T.InstancedBufferAttribute)
  expect(detail.count).toBe(mesh.count)
  expect(detail.array.byteLength).toBeLessThanOrEqual(mesh.count * 4)
  expect(detail.getX(0)).toBe(detail.getX(1))
  expect(detail.getX(3)).toBe(0)
  const ids = [0, 2, 4, 5, 6].map((i) => detail.getX(i))
  expect(new Set(ids).size).toBe(5)
  expect(ids.every((i) => i > 0)).toBe(true)
  b.release()
})

it('keeps room choices deterministic across eviction, with independent buffers for each block', () => {
  const a = frontage(),
    b = frontage()
  const each = (block: Block) => (block.root.children[0] as T.InstancedMesh).geometry
  const g = each(a),
    saved = each(b)
  expect(g).not.toBe(saved)
  expect(g.getAttribute('surface').array).toEqual(saved.getAttribute('surface').array)
  const removed = vi.fn(),
    live = vi.fn()
  g.addEventListener('dispose', removed)
  saved.addEventListener('dispose', live)
  a.release()
  expect(removed).toHaveBeenCalledOnce()
  expect(live).not.toHaveBeenCalled()
  b.release()
  expect(live).toHaveBeenCalledOnce()
})
