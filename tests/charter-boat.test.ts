import { it, expect } from 'vitest'
import { Box3, Group, Mesh } from 'three'
import { buildCharter } from '../src/charter'
import { castFrame, castPoint } from '../src/activityMotion'
import { dockZ, reelLength } from '../shared/activities'
import { type Driver } from '../shared/sim'

it('docks stern to the gangway with a tapered bow, raised pilothouse and clear casting deck', () => {
  const boat = buildCharter(new Group())
  const hull = boat.hull
  const box = new Box3().setFromObject(hull)
  expect(box.max.y).toBeGreaterThan(4)
  expect(box.max.z - box.min.z).toBeGreaterThan(10)
  expect(box.min.z + dockZ).toBeGreaterThan(-14.62)
  expect(box.min.z + dockZ).toBeLessThan(-13.98)
  let beam = 0,
    stem = 0,
    tris = 0,
    parts = 0
  hull.traverse((mesh) => {
    if (!(mesh instanceof Mesh)) return
    parts++
    const geo = mesh.geometry,
      pos = geo.getAttribute('position')
    tris += (geo.index?.count || pos.count) / 3
    for (let i = 0; i < pos.count; ++i) {
      const z = pos.getZ(i),
        y = pos.getY(i)
      if (y > 0) continue
      if (z > 2.85) stem = Math.max(stem, Math.abs(pos.getX(i)))
      if (Math.abs(z) < 0.2) beam = Math.max(beam, Math.abs(pos.getX(i)))
    }
  })
  expect(beam).toBeGreaterThan(2.8)
  expect(stem).toBeGreaterThan(0)
  expect(stem).toBeLessThan(beam * 0.32)
  expect(tris).toBeLessThan(24000)
  expect(parts).toBeLessThanOrEqual(4)
  boat.dispose()
})

it('keeps the lure and returning fish in open water on short diagonal casts from all six spots', () => {
  for (let seat = 0; seat < 6; ++seat)
    for (let j = -10; j <= 10; ++j) {
      const x = (seat - 2.5) * 0.92
      for (const reeled of [0, 0.5, 0.99]) {
        const p = {
          x,
          z: 68.9,
          angle: Math.PI + j / 10,
          firedAt: 0,
          work: 1 + reeled * reelLength(3.6),
          energy: 0,
          extra: 3.6,
          tries: seat,
          until: 6000,
        } as Driver
        const pt = castPoint(p, { x, y: 2.1, z: p.z + 0.8 }, castFrame(p, 1800))
        expect(pt.z - p.z).toBeGreaterThan(3.21)
      }
    }
})
