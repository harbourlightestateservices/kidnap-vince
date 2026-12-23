import { expect, it, vi } from 'vitest'
import * as T from 'three'
import { streets } from '../src/town'
import { releaseStreets } from '../src/street-lifetime'

function snapshot(root: T.Group) {
  const meshes: T.Mesh[] = []
  root.traverse((x) => {
    if (x instanceof T.Mesh) meshes.push(x)
  })
  return {
    geometry: meshes.map((m) => m.geometry.uuid),
    mats: meshes.map((m) => (m.material as T.MeshStandardMaterial).color.getHex()),
    colors: meshes
      .map((m) => m.geometry.attributes.color)
      .filter(Boolean)
      .map((c) => Buffer.from(c.array.buffer).slice().toString('base64')),
  }
}

it('retints the same roads and trees to match fresh streets in every season', () => {
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({
        fillRect() {},
        fillText() {},
        createImageData: () => ({ data: new Uint8Array(12) }),
        putImageData() {},
      }),
    }),
  })
  const root = new T.Group()
  try {
    const paint = streets(root, 0)
    const warm = snapshot(root)
    expect(paint).toBeDefined()
    for (const season of [2, 1, 3, 0]) {
      paint.change(season)
      const next = snapshot(root)
      expect(next.geometry).toEqual(warm.geometry)
      const fresh = new T.Group()
      streets(fresh, season)
      const expected = snapshot(fresh)
      expect(next.mats).toEqual(expected.mats)
      expect(next.colors.length).toBeGreaterThan(6)
      expect(next.colors.every((c, i) => c === expected.colors[i])).toBe(true)
      expect(next.colors.some((c, i) => c !== warm.colors[i])).toBe(season === 1 || season === 2)
      releaseStreets(fresh)
    }
  } finally {
    releaseStreets(root)
    vi.unstubAllGlobals()
  }
}, 15000)
