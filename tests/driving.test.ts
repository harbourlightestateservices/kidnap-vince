import { atPlaza } from './plaza'
import { expect, it } from 'vitest'
import { Game } from '../server/game'
import { Street } from '../server/street'
import * as road from '../shared/sim'

function setup(ride = 0) {
  const g = new Game(12)
  g.s.ride = ride
  g.now = 2000
  const t = new Street(g)
  atPlaza(t)
  return t
}
const gas = { seq: 1, go: 1, steer: 0, yaw: 0, pitch: 0 }

it('recoils from a parked car and lets the driver back out', () => {
  const t = setup(),
    v = t.w.van
  Object.assign(v, { x: -6.87, z: -1.8, speed: 9 })
  t.roll(v, gas, 0.05)
  expect(v.speed).toBeLessThan(-1)
  expect(v.bumpAt).toBe(t.now)
  expect(v.bump).toBeGreaterThan(0.4)
  expect(road.driveable(v)).toBe(true)
  const z = v.z
  t.roll(v, { ...gas, go: -1 }, 0.1)
  expect(v.z).toBeGreaterThan(z)
})

it('slides along a kerb on a grazing hit instead of stopping dead', () => {
  const t = setup(),
    v = t.w.van
  Object.assign(v, { x: 2, z: 0, speed: 9, yaw: 0.107 })
  expect(road.driveable(v)).toBe(true)
  t.roll(v, gas, 0.1)
  expect(v.speed).toBeGreaterThan(4)
  expect(v.z).toBeLessThan(-0.4)
  expect(road.driveable(v)).toBe(true)
})

it('uses ride-specific acceleration, steering and clearance', () => {
  const bus = setup(4),
    moped = setup(2)
  for (const t of [bus, moped]) {
    for (let i = 0; i < 8; i++) t.roll(t.w.van, { ...gas, steer: 0.2 }, 0.1)
  }
  expect(moped.w.van.speed).toBeGreaterThan(bus.w.van.speed)
  expect(moped.w.van.yaw).toBeGreaterThan(bus.w.van.yaw)
  const narrow = { x: 2.8, z: -8, yaw: 0, speed: 0 }
  expect(road.driveable(narrow, 75, 2)).toBe(true)
  expect(road.driveable(narrow, 75, 4)).toBe(false)
})

it('transfers a rear impact to the vehicle in front without overlapping', () => {
  const t = setup(2),
    v = t.w.van
  v.speed = 8
  const lead = { ...v, speed: 1, z: -1.6 }
  t.w.fleet = [v, lead]
  road.separateFleet(t.w, 2, t.now)
  expect(lead.speed).toBeGreaterThan(v.speed)
  expect(v.z - lead.z).toBeGreaterThanOrEqual(1.84)
  expect(v.bumpAt).toBe(t.now)
})

it('never shoves a parked crew vehicle out of its space', () => {
  const t = setup(2),
    v = t.w.van
  v.speed = 8
  const spot = { x: 0, z: -1.6, speed: 0, yaw: 0 }
  const parked = { ...spot }
  t.w.fleet = [v, parked]
  t.w.parkedFleet = [false, true]
  road.separateFleet(t.w, 2, t.now)
  expect(parked).toEqual(spot)
  expect(v.speed).toBeLessThan(0)
  expect(v.z - parked.z).toBeGreaterThanOrEqual(1.84)
})

it('lets every ride negotiate the first junction without reaching a kerb', () => {
  for (let ride = 0; ride < 10; ride++) {
    const t = setup(ride)
    t.w.step = 'road'
    for (let n = 0; n < 350 && !t.w.parked; n++) {
      t.game.now += 80
      t.autoDrive(0.08)
    }
    expect(t.w.parked, 'stalled on ride ' + ride).toBe(true)
    expect(t.w.van.bumpAt, 'hit on ride ' + ride).toBeUndefined()
  }
})

it('routes every ride through longer coastal bends and around solid lane closures', () => {
  for (let trip = 1; trip <= 9; trip++) {
    const start = road.stopX(trip - 1)
    const end = road.stopX(trip)
    expect(end - start).toBeGreaterThan(155)
    const first = road.roadBlocks.find((q) => q.x > start && q.x < end)!
    expect(road.driveable({ ...first, yaw: Math.PI / 2, speed: 0 }, end)).toBe(false)
    for (let ride = 0; ride < 10; ride++) {
      const t = setup(ride),
        w = t.w
      w.stop = w.trip = trip
      w.step = 'road'
      Object.assign(w.van, { x: start - 2, z: -31.4, yaw: Math.PI / 2 })
      w.checkpoint = { ...w.van }
      let furthest = w.van.z,
        ticks = 0
      while (!w.parked && !w.takeover && ticks++ < 1000) {
        t.game.now += 50
        t.autoDrive(0.05)
        furthest = Math.min(furthest, w.van.z)
      }
      expect(furthest).toBeLessThan(-41)
      expect(w.van.bumpAt, 'hit on trip ' + trip + ' ride ' + ride).toBeUndefined()
      expect(ticks).toBeGreaterThan(280)
      expect(w.parked, 'stalled on trip ' + trip + ' ride ' + ride).toBe(true)
      expect(road.inBay(w)).toBe(true)
    }
  }
})

it('bounces a kart off the rail instead of pinning it at the edge', () => {
  const t = setup(),
    p = t.w.people[0]
  t.mount(0, 0)
  Object.assign(p, { z: -19.9, speed: 10, angle: 0 })
  t.race(0, gas, 0.05, false)
  expect(p.speed).toBeLessThan(0)
  expect(p.bumpAt).toBe(t.now)
  expect(road.roadPoint(p).r).toBeLessThan(15.06)
})

it('transfers momentum between karts without crediting a pushed kart with a gate', () => {
  const t = setup(),
    [p, q] = t.w.people
  t.mount(0, 0)
  t.mount(1, 1)
  Object.assign(p, { x: 42.1, speed: 12, progress: -1.9 })
  Object.assign(q, { x: 43.98, z: p.z, speed: 1, progress: -0.02 })
  t.race(0, gas, 0.05, false)
  expect(q.speed).toBeGreaterThan(3)
  expect(p.speed).toBeLessThan(9)
  expect(q.bumpAt).toBe(t.now)
  expect(q.gate).toBe(-1)
})

it('grants a speed burst once per forward crossing, never in reverse', () => {
  const t = setup(),
    p = t.w.people[0]
  t.mount(0, 0)
  expect(road.boostPads?.length).toBeGreaterThan(1)
  const { t: offset, r } = road.boostPads[0]
  for (const sign of [-1, 1]) {
    const at = road.track(offset - 0.3 * sign, r)
    Object.assign(p, at, { angle: at.yaw, speed: sign * 13 })
    t.race(0, { ...gas, go: sign }, 0.05, false)
    if (sign === -1) expect(p.boostUntil).toBeUndefined()
  }
  expect(p.boostUntil).toBeGreaterThan(t.now)
  expect(p.speed).toBeGreaterThan(15)
  const until = p.boostUntil
  t.game.now += 50
  t.race(0, gas, 0.05, false)
  expect(p.boostUntil).toBe(until)
})

it('requires three complete laps, with the whole pack able to finish', () => {
  const t = setup()
  t.w.trackStart = t.now
  for (let i = 0; i < 6; i++) t.mount(i, i)
  for (let n = 0; n < 1650 && t.w.people.some((p) => !p.finish); n++) {
    t.game.now += 50
    for (let i = 0; i < 6; i++) t.race(i, gas, 0.05, true)
  }
  for (const p of t.w.people) {
    expect(p.finish).toBeGreaterThan(30000)
    expect(p.progress).toBeGreaterThanOrEqual(465)
    expect(p.gate).toBe(30)
  }
})
