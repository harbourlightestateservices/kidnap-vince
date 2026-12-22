import * as T from 'three'
import { expect, it } from 'vitest'
import { Game } from '../server/game'
import { Daylight, daylightProgress } from '../src/sky'
import { harbour } from '../src/ambience-harbour'
import { styleBlock, StreetLights } from '../src/ambience-lights'
import { weather } from '../src/ambience-weather'
import { stopX } from '../shared/road'

function route() {
  const g = new Game(98)
  g.join('host', 'Skipper')
  g.s.night = 6
  g.s.full = true
  g.setup()
  g.open()
  return g.street!.w
}
it.each([3, 6, 11] as const)('bases the evening on completed events in a %d-stop night', (target) => {
  const w = route(),
    city = w.city!
  city.target = target
  for (let i = 0; i <= target; i++) {
    const p = i / target
    expect(daylightProgress(w)).toBeCloseTo(p)
    city.pin = w.stop = 9
    city.visited.push(1, 17)
    expect(daylightProgress(w)).toBeCloseTo(p)
    city.done.push(i)
  }
  expect(daylightProgress(w)).toBe(1)
  delete w.city
  expect(daylightProgress(w)).toBe(1)
  w.stop = 0
  expect(daylightProgress(w)).toBe(0)
})

it('eases through sunset, joins at the current hour and resets to a fresh afternoon', () => {
  const d = new Daylight()
  d.update(0, 0, 1123)
  const noon = d.sun.clone()
  d.update(1, 0, 1139)
  expect(d.progress).toBeLessThan(0.001)
  d.update(2 / 3, 0, 41233)
  expect(d.sun.y).toBeLessThan(noon.y)
  expect(d.sun.y).toBeGreaterThan(0)
  expect(d.gold).toBeGreaterThan(0.93)
  expect(d.lamps).toBeGreaterThan(0.4)
  d.update(1, 0, 64100)
  expect(d.sun.y).toBeLessThan(0)
  expect(d.moon.y).toBeGreaterThan(0)
  expect(d.night).toBe(1)
  const spectator = new Daylight()
  spectator.update(1, 0, 826)
  expect(spectator.horizon.equals(d.horizon)).toBe(true)
  d.update(0, 0, 66532)
  expect(d.sun.equals(noon)).toBe(true)
  expect(d.lamps).toBe(0)
  d.update(1, 0, 0)
  expect(d.progress).toBe(1)
})

it('uses different seasonal light without a dark or invalid interval', () => {
  const d = new Daylight(),
    seasonal = new Set<number>()
  for (let season = 0; season < 4; season++) {
    d.update(0, season, 0)
    seasonal.add(d.zenith.getHex())
    for (let i = 0; i <= 50; i++) {
      d.update(i / 50, season, 0)
      expect(d.sun.length()).toBeCloseTo(1)
      expect(d.moon.length()).toBeCloseTo(1)
      expect(d.skyPower).toBeGreaterThan(1.18)
      expect(d.sunPower).toBeGreaterThan(0.64)
      expect(d.haze.toArray().every(Number.isFinite)).toBe(true)
    }
  }
  expect(seasonal.size).toBe(4)
})

it('retints streamed vegetation, leaves signage intact and restores summer on rematch', () => {
  const scene = new T.Scene(),
    lights = new StreetLights(scene),
    d = new Daylight()
  const cam = new T.PerspectiveCamera(),
    key = new T.PointLight(),
    bounce = new T.PointLight()
  const w = route(),
    p = w.people[0]
  const tree = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshStandardMaterial(), 3)
  const source = [0x81a459, 0xfff2c9, 0x2758da]
  source.forEach((n, i) => tree.setColorAt(i, new T.Color(n)))
  const tint = new T.Color()
  const colors = (season: number) => {
    lights.update(w, p, cam, d, 0, true, 1, key, bounce, season)
    styleBlock(scene, tree)
    return source.map((_, i) => {
      tree.getColorAt(i, tint)
      return tint.getHex()
    })
  }
  const leaves = new Set<number>()
  for (const season of [0, 1, 2, 3]) {
    const c = colors(season)
    expect(c.slice(1)).toEqual(source.slice(1))
    leaves.add(c[0])
  }
  expect(leaves.size).toBe(4)
  expect(colors(0)).toEqual(source)
})

it('releases the lamp glows of evicted blocks before drawing the same street again', () => {
  const scene = new T.Scene(),
    lights = new StreetLights(scene),
    d = new Daylight()
  const cam = new T.PerspectiveCamera(),
    key = new T.PointLight(),
    bounce = new T.PointLight()
  const w = route(),
    p = w.people[0]
  p.seat = -1
  d.update(1, 0, 0)
  cam.position.set(200, 1.7, -180)
  const batch = scene.children.find((o) => o instanceof T.InstancedMesh) as T.InstancedMesh
  const count = () => {
    lights.update(w, p, cam, d, 0, true, 1, key, bounce, 0)
    return batch.visible ? batch.count : 0
  }
  const geometry = new T.BoxGeometry(),
    material = new T.MeshStandardMaterial()
  expect(count()).toBe(0)
  for (let i = 0; i < 25; i++) {
    const block = new T.InstancedMesh(geometry, material, 1)
    block.setColorAt(0, new T.Color(0xfff2c9))
    block.setMatrixAt(0, new T.Matrix4().makeTranslation(200, 4.8, -178))
    styleBlock(scene, block)
    styleBlock(scene, block)
    expect(count()).toBe(3)
    block.dispose()
    expect(count()).toBe(0)
  }
})

it('avoids snow indoors or in reduced motion and budgets fewer flakes on a phone', () => {
  const scene = new T.Scene(),
    update = weather(scene, new Daylight())
  const batch = scene.children[0] as T.Mesh<T.InstancedBufferGeometry>
  update(2, 1200, false, true)
  expect(batch.visible).toBe(true)
  const full = batch.geometry.instanceCount
  update(2, 1200, true, true)
  expect(batch.geometry.instanceCount).toBeLessThan(full)
  update(2, 0, false, true)
  expect(batch.visible).toBe(false)
  update(2, 1200, false, false)
  expect(batch.visible).toBe(false)
  update(0, 1200, false, true)
  expect(batch.visible).toBe(false)
})

it('keeps moving boats clear of the fishing charter, hides the wakes indoors and freezes at reduced motion', () => {
  const scene = new T.Scene(),
    bay = harbour(scene, new Daylight()),
    cam = new T.Vector3(298, 1.621, -32)
  const out = (x: number) => x === -9999
  bay.update(cam, 61, true, false)
  expect(out(bay.ferry.x)).toBe(false)
  const x = bay.ferry.x
  bay.update(cam, 62, true, false)
  expect(bay.ferry.x).toBeGreaterThan(x)
  for (let t = 0; t <= 420; t += 5) {
    cam.x = stopX(6)
    bay.update(cam, t, true, false)
    for (const q of [bay.ferry, bay.sail]) expect(out(q.x) || Math.abs(q.x - stopX(6)) > 151).toBe(true)
  }
  cam.x = 331
  bay.update(cam, 0, true, false)
  const pose = scene.children.map((a) => a.position.toArray())
  bay.update(cam, 0, true, false)
  expect(scene.children.map((a) => a.position.toArray())).toEqual(pose)
  bay.update(cam, 250, false, false)
  expect(out(bay.ferry.x) && out(bay.sail.x)).toBe(true)
  expect(scene.children.every((o) => !o.visible)).toBe(true)
  scene.traverse((o) => {
    if (o instanceof T.Mesh)
      expect(o.geometry.getAttribute('position').array.every(Number.isFinite)).toBe(true)
  })
})
