import { it, expect, vi } from 'vitest'
import * as T from 'three'
import { hallSightline } from '../src/circuit'
import { paving } from '../src/town'
import { releaseStreets } from '../src/street-lifetime'
import { pickupAddress } from '../shared/hunt'

it('only builds kart interiors inside a sightline to the open door or the room', () => {
  for (let i = 0; i < 5; i++) expect(hallSightline(pickupAddress(i))).toBe(false)
  for (const x of [-3, 6, 20, 36, 64, 84, 105]) expect(hallSightline({ x, z: -33 })).toBe(true)
  for (const x of [15, 30, 36, 42, 60, 80])
    for (const z of [-27, -23, 0, 24]) expect(hallSightline({ x, z })).toBe(true)
  for (const x of [-3, 0, 6, 97, 130, 230, 800]) expect(hallSightline({ x, z: 0 })).toBe(false)
  expect(hallSightline({ x: 38, z: -220 })).toBe(false)
})

it('retains one grain map for every colour of pavement through street cleanup', () => {
  const create = vi.fn(() => ({
    getContext: () => ({
      createImageData: () => ({ data: new Uint8Array(16) }),
      putImageData() {},
    }),
  }))
  vi.stubGlobal('document', { createElement: create })
  try {
    const g = new T.Group()
    const a = paving(g, 0x132333, 0, 0, 0, 6, 9)
    const b = paving(g, 0x627384, 0, 0, 0, 4, 3)
    const first = a.material.map!
    const free = vi.fn()
    first.addEventListener('dispose', free)
    expect(a.material).not.toBe(b.material)
    expect(a.material.color.getHex()).toBe(0x132333)
    expect(a.geometry.attributes.uv.getX(1)).toBeCloseTo(2)
    expect(b.geometry.attributes.uv.getX(1)).toBeCloseTo(4 / 3)
    expect(b.material.map).toBe(first)
    releaseStreets(g)
    expect(free).not.toHaveBeenCalled()
    expect(paving(g, 0xa2a2bc, 0, 0, 0, 4, 4).material.map).toBe(first)
    expect(create).toHaveBeenCalledTimes(1)
  } finally {
    vi.unstubAllGlobals()
  }
})
