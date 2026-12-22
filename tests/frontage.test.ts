import { describe, expect, it } from 'vitest'
import * as T from 'three'
import { Block } from '../src/districts'
import { frontage } from '../src/frontages-new'
import { airport, peak, places, surf, wake, type Place } from '../shared/city'
import { crossDistance, rise, atYard, verge } from '../shared/blocks'
import { roadZ } from '../shared/road'
import { landmarks } from '../shared/hiding'
import { action, canWalk } from '../shared/sim'
import { setup } from './city-helper'

// Let the real Block bake every instance pose. Only the text rasterizer
// requires a browser, so record the same plate coordinates here instead.
function build(q: Place) {
  const b = new Block(new T.Group())
  const plates: Parameters<Block['sign']>[] = []
  b.sign = (...args) => {
    plates.push(args)
    return new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial())
  }
  const handled = frontage(b, q)
  const count = b.parts.flat().length
  b.finish()
  const parts: T.Box3[] = []
  const corners: T.Vector3[] = []
  const pose = new T.Matrix4()
  for (const m of b.root.children) {
    if (!(m instanceof T.InstancedMesh)) continue
    m.geometry.computeBoundingBox()
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, pose)
      parts.push(m.geometry.boundingBox!.clone().applyMatrix4(pose))
      if (q.id === surf || q.id === wake) {
        const { min, max } = m.geometry.boundingBox!
        for (const x of [min.x, max.x])
          for (const z of [min.z, max.z])
            for (const y of [min.y, max.y]) corners.push(new T.Vector3(x, y, z).applyMatrix4(pose))
      }
    }
  }
  b.release()
  return { parts, plates, count, handled, corners }
}
const newer = places.filter((p) => p.id >= airport && p.id <= peak)
describe('street entrances', () => {
  it.each(newer)('can be reached and entered on foot at $name', (q) => {
    const { w, s, game, use } = setup()
    const p = w.people[0],
      face = Math.sign(q.road - q.z)
    Object.assign(w.van, { x: q.x + 22, z: q.road, speed: 0 })
    Object.assign(p, { seat: -1, inside: false, yaw: face > 0 ? 0 : Math.PI })
    for (const side of [-1, 1, 0])
      for (let step = 0; step <= 40; step++) {
        p.x = q.x + side
        p.z = q.road - face * step * 0.25
        expect(canWalk(p, w.van, w), q.name + ' at ' + p.z).toBe(true)
      }
    const next = action(w, 0, s)
    expect(next?.id).toBe('visit:enter')
    expect(next?.label).toContain(q.name)
    game.now += 270
    use('visit:enter')
    expect(w.city?.guests?.[0]?.place).toBe(q.id)
  })
  it('leaves previous buildings and the generic fallback alone', () => {
    for (const q of [...places.slice(0, airport), { ...places[airport], id: -1 }]) {
      const result = build(q)
      expect(result.handled).toBe(false)
      expect(result.count).toBe(0)
      expect(result.plates).toHaveLength(0)
    }
  })
  it.each(newer)('preserves the door and street at $name', (q) => {
    const { parts, count, handled, plates, corners } = build(q)
    expect(handled).toBe(true)
    expect(parts).toHaveLength(count)
    expect(count).toBeLessThanOrEqual(210)
    expect(plates.length).toBeLessThanOrEqual(3)
    const face = Math.sign(q.road - q.z)
    const y = rise(q.z)
    const approach = new T.Box3().setFromPoints([
      new T.Vector3(q.x - 1.16, y + 0.32, q.z - 0.68 * face),
      new T.Vector3(q.x + 1.16, y + 2.51, q.road + face),
    ])
    const angleToRoad =
      q.id === surf || q.id === wake
        ? Math.PI - Math.atan((roadZ(q.x + 1) - roadZ(q.x - 1)) / 2)
        : face > 0
          ? 0
          : Math.PI
    const streetSigns = plates.filter(
      ([, x, yy, z, , , angle]) =>
        Math.cos(angle - angleToRoad) > 0.99 &&
        Math.abs(q.x - x) < 3.5 &&
        yy > 2.7 &&
        yy < 7 &&
        (q.road - z) * face > 8.2,
    )
    expect(streetSigns.length).toBeGreaterThan(0)
    expect(parts.some((box) => box.intersectsBox(approach))).toBe(false)
    const threshold = new T.Box3().setFromCenterAndSize(
      new T.Vector3(q.x, y + 0.185, q.z - face * 0.48),
      new T.Vector3(1, 0.14, 0.8),
    )
    expect(parts.some((box) => box.intersectsBox(threshold))).toBe(true)
    for (const box of parts) {
      expect(Number.isFinite(box.min.x + box.max.x + box.min.y + box.max.y + box.min.z + box.max.z)).toBe(
        true,
      )
      expect(box.max.y - y).toBeLessThan(26)
      for (const x of [box.min.x, box.max.x]) {
        expect(crossDistance(x)).toBeGreaterThanOrEqual(verge)
        if (face === 1) expect(atYard(x, q.road)).toBe(false)
      }
      if (!corners.length) expect(face === 1 ? q.road - box.max.z : box.min.z - q.road).toBeGreaterThan(7)
    }
    // A world-aligned bounding box spans opposite sides of a rotated pier.
    // Test its transformed corners against the curved waterfront instead.
    if (corners.length) expect(Math.min(...corners.map((v) => v.z - roadZ(v.x)))).toBeGreaterThan(7)
    for (const c of landmarks()) {
      if (Math.abs(c.x - q.x) > 15 || Math.abs(c.z - q.z) > 4) continue
      const cover = new T.Box3().setFromCenterAndSize(
        new T.Vector3(c.x, rise(c.z) + 1.13, c.z),
        new T.Vector3(2, 1.9, 1.24),
      )
      expect(parts.some((box) => box.intersectsBox(cover))).toBe(false)
    }
  })
})
