import { it, expect } from 'vitest'
import * as T from 'three'
import { followTransform } from '../src/road-motion'
import { angle } from '../shared/sim'

for (const gap of [8, 16, 33, 110]) {
  it('places the camera’s ride in the correct block from its first frame at ' + gap + ' ms', () => {
    const van = new T.Group()
    const saved = new T.Vector3(774.93, 0.008, -38.35)
    const f = 1 - Math.exp(-gap / 57)
    followTransform(van, saved, 1.48, f)
    expect(van.position.distanceTo(saved)).toBeLessThan(1e-5)
    expect(van.rotation.y).toBeCloseTo(1.48)
    // A backgrounded tab can rejoin after the others drove out of sight.
    saved.set(847, 0.28, -66.2)
    followTransform(van, saved, -2.74, f)
    expect(van.position.distanceTo(saved)).toBeLessThan(1e-5)
    expect(angle(van.rotation.y + 2.74)).toBeCloseTo(0)
  })
}
it('preserves smooth motion and shortest steering arc between local samples', () => {
  const van = new T.Group()
  van.position.set(100, 0.08, -32)
  van.rotation.y = Math.PI - 0.4
  const target = new T.Vector3(102, 0.32, -37)
  const k = followTransform(van, target, 0.4 - Math.PI, 0.25)
  expect(k).toBe(0.25)
  expect(van.position.toArray()).toEqual([100.5, 0.14, -33.25])
  expect(van.rotation.y).toBeCloseTo(Math.PI - 0.2)
  expect(target.toArray()).toEqual([102, 0.32, -37])
})
