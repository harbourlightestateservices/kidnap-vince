import * as T from 'three'
import { expect, it } from 'vitest'
import { Daylight } from '../src/sky'
import { weather } from '../src/ambience-weather'

it('brings a spring shower through the city, then lets the paving dry before night', () => {
  const day = new Daylight()
  day.update(0, 3, 0)
  const noon = day.sunPower
  expect(day.rain).toBe(0)
  expect(day.wetness).toBe(0)
  day.update(1 / 3, 3, 0)
  expect(day.rain).toBeGreaterThan(0.9)
  expect(day.sunPower).toBeLessThan(noon * 0.8)
  day.update(0.54, 3, 0)
  expect(day.rain).toBe(0)
  expect(day.wetness).toBeGreaterThan(0.58)
  day.update(1, 3, 0)
  expect(day.wetness).toBe(0)
  for (const s of [0, 1, 2]) {
    day.update(1 / 3, s, 0)
    expect(day.rain).toBe(0)
    expect(day.wetness).toBe(0)
  }
})

it('keeps the same weather for late joiners, including the winter lights and reduced motion', () => {
  const host = new Daylight(),
    later = new Daylight()
  for (const [season, at] of [
    [3, 0.34],
    [3, 0.5],
    [2, 0.32],
    [2, 1],
    [1, 1],
    [0, 1],
  ]) {
    host.update(0, season, 0)
    host.update(at, season, 90000)
    later.update(at, season, 0)
    for (const key of ['rain', 'wetness', 'aurora'] as const) expect(later[key]).toBe(host[key])
    expect(later.aurora).toBe(season === 2 && at === 1 ? 1 : 0)
  }
})

it('shows passing showers in the same batch as spring petals and hides them indoors or during reduced motion', () => {
  const day = new Daylight(),
    scene = new T.Scene()
  const update = weather(scene, day)
  const mesh = scene.children[0] as T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>
  day.update(0.33, 3, 0)
  update(3, 7000, false, true)
  expect(scene.children).toHaveLength(1)
  expect(mesh.material.uniforms.rain?.value).toBeGreaterThan(0.92)
  const count = mesh.geometry.instanceCount
  update(3, 7000, true, true)
  expect(mesh.geometry.instanceCount).toBeLessThan(count)
  expect(mesh.geometry.instanceCount).toBeLessThanOrEqual(390)
  update(3, 7000, false, false)
  expect(mesh.visible).toBe(false)
  update(3, 0, false, true)
  expect(mesh.visible).toBe(false)
})
