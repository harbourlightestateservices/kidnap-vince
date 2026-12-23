import { expect, it } from 'vitest'
import { setup } from './city-helper'
import { setupFleet } from '../shared/fleet'
import { crossDistance, marketZ } from '../shared/blocks'
import { dist, stopX } from '../shared/sim'
import { nearbyEntrance } from '../shared/getaway'

function chase(sus = 92, north = false, atSea = false, split = false) {
  const { game, w, t, s, use } = setup(3, 6)
  s.sus = sus
  const v = w.van
  Object.assign(
    v,
    north
      ? { x: 470.4, z: -167, yaw: 0, speed: 0 }
      : { x: 375, z: marketZ + 2.5, yaw: Math.PI / 2, speed: 0 },
  )
  if (split) {
    s.ride = 3
    setupFleet(w, s.ride)
    Object.assign(w.fleet![1], { ...v, x: v.x - 9 })
    t.convoy.start()
  }
  t.syncSeats()
  if (atSea) {
    w.trip = w.stop = 6
    t.step('activity', 45000)
    w.goal = game.now - 9000
    w.people.forEach((q, i) =>
      Object.assign(q, {
        x: stopX(6) + (i - 2.5) * 0.93,
        z: 68.9,
        inside: true,
        carry: 6,
        seat: -1,
      }),
    )
  }
  t.raid.begin()
  const r = w.raid!,
    c = r.pursuit!,
    unit = c.police[0]
  function advance(ms: number) {
    const end = game.now + ms
    while (game.now < end) game.advance(Math.min(game.now + 40, end))
  }
  advance(r.searchAt - game.now - 1)
  expect(r.exposure.every((n) => n === 0)).toBe(true)
  expect(c.blocks?.length ?? 0).toBe(0)
  if (!atSea) {
    Object.assign(unit, { x: v.x - (north ? 0 : 14.5), z: v.z + (north ? 14.5 : 0), yaw: v.yaw })
    v.speed = 10.2
  }
  return { game, t, w, r, c, advance, use, v, unit }
}

it.each([false, true])('telegraphs a one-lane roadblock on a hot pursuit (cross street %s)', (north) => {
  const { c, advance, v, r } = chase(92, north)
  advance(120)
  const b = c.blocks?.[0]
  expect(b).toBeDefined()
  expect(dist(v, b!)).toBeGreaterThan(35)
  expect(north ? b!.z < v.z : b!.x > v.x).toBe(true)
  if (!north) expect(crossDistance(b!.x)).toBeGreaterThan(12)
  expect(nearbyEntrance(b!)).toBeUndefined()
  expect(r.escaped?.[0]).toBe(false)
  Object.assign(
    v,
    north ? { x: b!.x - 5, z: b!.z + 2.5, speed: 10 } : { x: b!.x - 2.5, z: b!.z - 5, speed: 10 },
  )
  advance(80)
  expect(b!.hit).toBeUndefined()
  expect(v.speed).toBeGreaterThan(7)
})

it('allows a single breakaway impact, loses speed and keeps the ride driveable', () => {
  const { c, advance, v, r, game } = chase()
  advance(100)
  const b = c.blocks?.[0]
  expect(b).toBeDefined()
  Object.assign(v, { x: b!.x - 2.7, z: b!.z, speed: 10 })
  advance(40)
  const hit = b!.hit
  expect(hit).toBe(game.now)
  expect(v.speed).toBeGreaterThan(1)
  expect(v.speed).toBeLessThan(6)
  expect(r.exposure[0]).toBeLessThan(25)
  expect(r.escaped?.[0]).toBeFalsy()
  const after = v.speed
  game.input(game.s.players[0].id, {
    type: 'control',
    epoch: game.s.epoch,
    value: { seq: 1, go: 1, steer: 0, yaw: 0, pitch: 0, use: '' },
  })
  advance(80)
  expect(b!.hit).toBe(hit)
  expect(v.speed).toBeGreaterThan(after)
})

it('keeps low-pressure roads clear and checks the last contact instead of steering at an unseen car', () => {
  const { advance, c, v, unit, r } = chase(0)
  advance(120)
  const a = c.roads![0]
  expect(a.contact).toBeDefined()
  const seenX = v.x
  v.x += 60
  advance(80)
  expect(a.lost).toBe(true)
  expect(a.last?.x).toBeCloseTo(seenX, 0)
  const before = unit.x
  v.x = unit.x - 65
  advance(400)
  expect(unit.x).toBeGreaterThan(before)
  expect(a.last?.x).toBeCloseTo(seenX, 0)
  expect(r.hidden[0]).toBe(true)
  expect(c.blocks?.length ?? 0).toBe(0)
})

it('warns before a van beam identifies the driver and lets a ducking passenger avoid it', () => {
  const { r, advance, game, w, v, use } = chase(0)
  advance(40)
  use('duck', 1)
  expect(r.lit?.[0]).toBeDefined()
  expect(r.exposure[0]).toBe(0)
  advance(440)
  expect(r.exposure[0]).toBeGreaterThan(0)
  expect(r.exposure[1]).toBe(0)
  expect(r.lit?.[1]).toBeUndefined()
  w.effects = [{ x: v.x, z: v.z, id: 28, start: game.now, end: game.now + 4000, owner: 1 }]
  advance(200)
  expect(r.lit?.[0]).toBeUndefined()
  expect(r.exposure[0]).toBe(0)
})

it('makes a boat spotlight a real threat beyond boarding distance and drops it in smoke', () => {
  const { r, c, w, unit, advance, game, use } = chase(0, false, true)
  expect(c.kind).toBe('sea')
  use('ski')
  const v = c.craft[0]
  Object.assign(v, { x: stopX(6), z: 107, yaw: Math.PI, speed: 11 })
  Object.assign(unit, { x: v.x, z: v.z - 14.5, yaw: Math.PI })
  advance(40)
  expect(r.lit?.[0]).toBeDefined()
  expect(r.exposure[0]).toBe(0)
  advance(440)
  expect(r.exposure[0]).toBeGreaterThan(0)
  w.effects = [{ x: unit.x, z: unit.z, id: 28, start: game.now, end: game.now + 3000, owner: 0 }]
  advance(40)
  expect(r.lit?.[0]).toBeUndefined()
  expect(r.hidden[0]).toBe(true)
})

it('draws the actual beam and barricade at their detection positions and reuses both after a cut', async () => {
  const { Group, PerspectiveCamera, Box3, Vector3 } = await import('three')
  const { RaidView } = await import('../src/raid')
  const { c, advance, w, game, v } = chase()
  advance(80)
  const parent = new Group()
  const camera = new PerspectiveCamera()
  camera.position.set(v.x, 1.4, v.z)
  const view = new RaidView(parent)
  view.prepare()
  const warmed = parent.getObjectByName('SWAT search pool')
  expect(warmed?.visible).toBe(false)
  expect(parent.getObjectByName('SWAT trail')?.visible).toBe(false)
  view.prepare()
  const render = (cut: boolean) => view.update(w, game.now, camera, true, cut)
  render(false)
  const barrier = parent.getObjectByName('SWAT roadblock')
  const pool = parent.getObjectByName('SWAT search pool')
  expect(barrier?.visible).toBe(true)
  expect(pool?.visible).toBe(true)
  expect(pool).toBe(warmed)
  const bounds = new Box3().setFromObject(barrier!, true)
  const width = bounds.getSize(new Vector3()).z
  expect(width).toBeGreaterThan(4)
  expect(width).toBeLessThan(5.6)
  expect(dist(bounds.getCenter(new Vector3()), c.blocks![0])).toBeLessThan(0.6)
  expect(dist(pool!.getWorldPosition(new Vector3()), v)).toBeLessThan(2.8)
  let draws = 0
  parent.traverseVisible(() => draws++)
  render(true)
  let duringCut = 0
  parent.traverseVisible(() => duringCut++)
  expect(duringCut).toBeLessThan(draws)
  render(false)
  expect(parent.getObjectByName('SWAT roadblock')).toBe(barrier)
  expect(parent.getObjectByName('SWAT search pool')).toBe(pool)
  c.blocks![0].hit = game.now
  render(false)
  expect(barrier?.visible).toBe(false)
  w.effects = [{ x: v.x, z: v.z, id: 28, start: game.now, end: game.now + 3000, owner: 1 }]
  render(false)
  expect(pool?.visible).toBe(false)
})

it('hides a jet ski when smoke lies between it and a distant spotlight', () => {
  const { r, c, w, unit, advance, game, use } = chase(0, false, true)
  use('ski')
  const v = c.craft[0]
  Object.assign(v, { x: stopX(6), z: 107, yaw: Math.PI, speed: 11 })
  Object.assign(unit, { x: v.x, z: v.z - 14.5, yaw: Math.PI })
  w.effects = [{ x: v.x, z: v.z - 7.25, id: 28, start: game.now, end: game.now + 3100, owner: 1 }]
  advance(40)
  expect(r.lit?.[0]).toBeUndefined()
  expect(r.hidden[0]).toBe(true)
  expect(c.progress[0]).toBeGreaterThan(0)
})

it('highlights physical cover only for the player who gets out of the pursued ride', async () => {
  const { Group, PerspectiveCamera, Sprite } = await import('three')
  const { RaidView } = await import('../src/raid')
  const { w, r, game, advance, use } = chase()
  advance(40)
  use('exit', 0)
  advance(660)
  const p = w.people[0]
  expect(p.seat).toBe(-1)
  expect(r.routes[0]).toBeDefined()
  const parent = new Group()
  const view = new RaidView(parent)
  const camera = new PerspectiveCamera()
  camera.position.set(p.x, 1.45, p.z)
  const markers = (viewer: number) => {
    view.update(w, game.now, camera, true, false, viewer)
    let count = 0
    parent.traverseVisible((o) => {
      if (o instanceof Sprite && o.material.color.getHex() === 0x51ffdb) ++count
    })
    return count
  }
  expect(markers(1)).toBe(0)
  expect(markers(0)).toBeGreaterThan(0)
  expect(markers(1)).toBe(0)
})

it('uses the on-foot escape meter after dismount and never moves an unseen guard across town', () => {
  const { w, r, game, advance, use, c } = chase(0)
  advance(40)
  use('exit', 0)
  advance(680)
  const p = w.people[0],
    officer = r.officers.find((o) => o.deployed)!
  expect(officer).toBeDefined()
  r.spotted![0] = game.now
  p.hiddenUntil = game.now + 9000
  const before = { ...officer }
  p.x += 70
  advance(80)
  expect(
    dist(
      before,
      r.officers.find((o) => o.deployed)!,
    ),
  ).toBeLessThan(0.4)
  advance(3700)
  expect(c.progress[0]).toBeGreaterThan(0.4)
  expect(c.progress[0]).toBeLessThan(0.8)
  expect(r.escaped?.[0]).toBe(false)
  advance(3800)
  expect(c.progress[0]).toBe(1)
  expect(r.escaped?.[0]).toBe(true)
})

it('allows a second van to radio a clear sighting but never through smoke', async () => {
  const { raidCue } = await import('../src/raidIntel')
  const { c, advance, v, w, game, unit } = chase(0, false, false, true)
  expect(c.police.length).toBe(2)
  advance(80)
  const road = c.roads![0]
  expect(road.contact).toBeDefined()
  Object.assign(unit, { x: v.x - 62, z: v.z, yaw: v.yaw })
  Object.assign(c.police[1], { x: v.x - 19, z: v.z, yaw: v.yaw })
  w.effects = [{ x: v.x - 9.5, z: v.z, id: 28, start: game.now, end: game.now + 2200, owner: 1 }]
  advance(80)
  expect(road.lost).toBe(true)
  w.effects = []
  advance(80)
  expect(road.lost).toBe(false)
  expect(dist(road.last!, v)).toBeLessThan(0.5)
  expect(raidCue(w, 0, game.now, v.yaw, true)?.heading).toMatch(/backup/i)
})

it('continues to the last clear point while the nearby driver turns behind smoke', () => {
  const { c, advance, v, w, game, unit, r } = chase(0)
  advance(120)
  const road = c.roads![0]
  const before = { ...unit },
    contact = { ...road.last! }
  Object.assign(v, { x: unit.x - 22, z: unit.z, yaw: -Math.PI / 2, speed: 0 })
  w.effects = [{ x: v.x + 11, z: v.z, id: 28, start: game.now, end: game.now + 3000, owner: 0 }]
  advance(340)
  expect(r.hidden[0]).toBe(true)
  expect(road.last).toEqual(contact)
  expect(dist(unit, contact)).toBeLessThan(dist(before, contact) - 1)
})

it('lets a driver break contact behind a city block and reacquires an actual sighting', () => {
  const { c, r, advance, unit, v } = chase(0)
  Object.assign(v, { x: 454, z: marketZ + 2.5, speed: 0 })
  Object.assign(unit, { x: 448.6, z: v.z, yaw: Math.PI / 2 })
  advance(40)
  const road = c.roads![0]
  expect(road.contact).toBeDefined()
  const seen = { ...road.last! }
  Object.assign(v, { x: 470.4, z: marketZ - 19.5, yaw: 0, speed: 0 })
  advance(320)
  expect(dist(unit, v)).toBeLessThan(32)
  expect(road.last).toEqual(seen)
  expect(road.lost).toBeFalsy()
  advance(2200)
  expect(road.lost).toBe(true)
  expect(r.hidden[0]).toBe(true)
  Object.assign(v, { x: unit.x + 14, z: unit.z, yaw: Math.PI / 2 })
  advance(120)
  expect(road.lost).toBe(false)
  expect(r.hidden[0]).toBe(false)
})
