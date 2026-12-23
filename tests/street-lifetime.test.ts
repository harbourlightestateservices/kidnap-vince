import { expect, it, vi } from 'vitest'
import * as T from 'three'
import { box, group, pools, shade, softMask } from '../src/art'
import { paving } from '../src/town'
import { releaseStreets } from '../src/street-lifetime'
import { staticMesh } from '../src/festival/static-mesh'
const disposed = (q: { dispose(): void }) => vi.spyOn(q, 'dispose')

it('releases each expired batch, map, instanced buffer and sign once without touching shared terrain or primitives', () => {
  const root = new T.Group()
  const stall = group(root)
  const icon = box(stall, 0x224466, 0, 0, 0, 2, 2, 2)
  const shared = shade(stall, 2, 0)
  const instanced = pools(root, 0x224466, 0.2, [[1, 2, 3, 4, 5]])
  const data = new T.Texture()
  const geometry = new T.PlaneGeometry(1, 1)
  const material = new T.MeshBasicMaterial({ map: data })
  const custom = new T.Mesh(geometry, material)
  root.add(custom, custom.clone())
  const baked = group(root)
  box(baked, 0x7799bb, 1, 2, 3, 0.5, 0.5, 1)
  staticMesh(baked)
  const output = baked.children[0] as T.Mesh<T.BufferGeometry, T.Material>
  const retained = [
    icon.geometry,
    icon.material,
    shared.geometry,
    shared.material,
    instanced.material as T.Material,
    softMask(),
  ].map(disposed)
  const removed = [data, geometry, material, output.geometry, output.material, instanced].map(disposed)
  releaseStreets(root)
  releaseStreets(root)
  expect(root.children).toHaveLength(0)
  for (const fn of retained) expect(fn).not.toHaveBeenCalled()
  for (const fn of removed) expect(fn).toHaveBeenCalledTimes(1)
  vi.restoreAllMocks()
})
it('keeps shared pavement paint alive when replacing a season', () => {
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({ createImageData: () => ({ data: new Uint8Array(8) }), putImageData() {} }),
    }),
  })
  try {
    const a = new T.Group(),
      b = new T.Group()
    const p = paving(a, 0xaea330, 0, 0, 0, 12, 12),
      other = paving(b, 0xaea330, 0, 0, 0, 11, 11)
    expect(p.material).toBe(other.material)
    const shared = [p.material, p.material.map!, other.geometry].map(disposed)
    const removed = disposed(p.geometry)
    releaseStreets(a)
    expect(removed).toHaveBeenCalledOnce()
    shared.forEach((fn) => expect(fn).not.toHaveBeenCalled())
  } finally {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  }
})
