import { expect, it } from 'vitest'
import { setup } from './city-helper'
import { marketZ, west } from '../shared/blocks'
import { rideHandling, separateFleet, trafficContact } from '../shared/road'
import type { Body, Input } from '../shared/sim'
import { Autosave, bookmark, readable, resumeNight } from '../server/bookmark'

function street(id = 0) {
  const { s, w, t, game, use } = setup(6, 2)
  s.ride = w.ride = id
  s.season = 0
  w.traffic = []
  w.crossings = []
  const v = w.van
  const neutral: Input = { seq: 0, yaw: 0, pitch: 0, go: 0, steer: 0 }
  Object.assign(v, { x: 330, z: marketZ, yaw: Math.PI / 2, speed: 0 })
  t.syncSeats()
  function run(seconds: number, input: Partial<Input>, hz = 25, fresh = true) {
    for (let j = 0; j < Math.round(seconds * hz); j++) {
      game.now += 1000 / hz
      if (fresh) Object.assign(t.pads[0], neutral, { brake: false, time: game.now }, input)
      t.roll(v, { ...neutral, ...input }, 1 / hz, false, 0)
    }
  }
  function hit(speed = 11) {
    game.now += 1000
    Object.assign(v, { x: west + rideHandling[id].halfLength + 0.003, yaw: -Math.PI / 2, speed, slide: 0 })
    run(0.04, { go: 1 })
  }
  return { v, t, w, game, run, hit, use }
}

it('dents the struck end once and records local passenger recoil instead of relying on snapshot deltas', () => {
  const { v, run, hit } = street()
  hit()
  expect(v.damage).toBeGreaterThan(20)
  expect(v.damage).toBeLessThan(65)
  expect(v.dents?.[0]).toBeGreaterThan(20)
  expect(v.impactZ).toBeGreaterThan(0.8)
  expect(Math.abs(v.impactX!)).toBeLessThan(0.001)
  const damage = v.damage
  run(2, { go: 1 })
  expect(v.damage).toBe(damage)
  hit(2)
  expect(v.damage).toBe(damage)
})

it('records opposite contact directions for crew members in separate vehicles', () => {
  const { w, v } = street(2)
  Object.assign(v, { speed: 10, yaw: 0 })
  const lead: Body = { ...v, z: v.z - 1.82, speed: 0 }
  w.fleet = [v, lead]
  separateFleet(w, 2, 2000)
  expect(v.impactZ).toBeGreaterThan(0.4)
  expect(lead.impactZ).toBeLessThan(-0.4)
  expect(v.dents?.[0]).toBeGreaterThan(0)
  expect(lead.dents?.[2]).toBeGreaterThan(0)
  expect(lead.speed).toBeGreaterThan(v.speed)
})

it('takes a lateral hit on the visible panel and spares a stopped crew pushed by traffic', () => {
  const driver: Body = { x: 0, z: 0, speed: 0, yaw: 0, slide: 9 }
  const car = { id: 1, x: 2, z: 0, speed: 0, yaw: 0, dir: 1 }
  trafficContact(driver, 0, [car], 3000)
  expect(driver.impactX).toBeLessThan(-0.6)
  expect(driver.dents?.[1]).toBeGreaterThan(0)
  const parked: Body = { x: 0, z: 0, speed: 0, yaw: 0 }
  trafficContact(parked, 0, [{ ...car, x: 0, z: 4.85, speed: 10 }], 3000)
  expect(parked.bumpAt).toBe(3000)
  expect(parked.damage || 0).toBe(0)
})

it('loses power after heavy impacts, stays driveable, and cannot restore performance by resetting position', () => {
  const { w, v, use, run, hit } = street()
  w.checkpoint = { ...v, damage: 0 }
  for (let i = 0; i < 6; i++) hit()
  expect(v.damage).toBe(100)
  use('reset')
  expect(v.damage).toBe(100)
  expect(v.x).toBe(330)
  run(1, { go: 1 })
  expect(v.speed).toBeLessThan(4.5)
  run(4, { go: 1 })
  expect(v.speed).toBeGreaterThan(6)
  expect(v.speed).toBeLessThan(9)
})

it('only repairs on a continuous fresh brake hold at rest and clears all panel damage', () => {
  const { v, run, hit } = street()
  hit()
  run(0.6, { brake: true })
  run(1.1, { brake: true })
  expect(v.repair).toBeGreaterThan(0.3)
  run(0.2, { go: 1 })
  expect(v.repair || 0).toBe(0)
  run(4, { brake: true }, 25, false)
  expect(v.damage).toBeGreaterThan(0)
  expect(v.repair || 0).toBe(0)
  run(3.1, { brake: true })
  expect(v.damage || 0).toBe(0)
  expect(v.dents).toBeUndefined()
  expect(v.repair || 0).toBe(0)
  Object.assign(v, { x: 330, yaw: Math.PI / 2 })
  run(3, { go: 1 })
  expect(v.speed).toBeCloseTo(11.8)
})

it('a departing driver cannot leave a repair in progress for a new occupant', () => {
  const { v, run, hit, t } = street()
  hit()
  run(1.7, { brake: true })
  expect(v.repair).toBeGreaterThan(0.25)
  t.leave(0)
  expect(v.repair || 0).toBe(0)
  expect(v.damage).toBeGreaterThan(0)
})

it('saves panel condition immediately after a collision and a completed repair', () => {
  const { game, run, hit, v } = street()
  const auto = new Autosave()
  const clean = auto.take(game)!
  expect(readable(clean)).toBe(true)
  hit()
  const damaged = auto.take(game)
  expect(damaged?.state.world?.van.damage).toBeGreaterThan(0)
  run(4, { brake: true })
  expect(v.damage).toBeUndefined()
  const repaired = auto.take(game)
  expect(repaired).toBeDefined()
  expect(repaired?.state.world?.van.dents).toBeUndefined()
  expect(damaged?.state.world?.van.dents?.[0]).toBeGreaterThan(0)
})

it('keeps a dent on resume but drops transient steering, skid, impact and repair state', () => {
  const { game, v } = street()
  Object.assign(v, {
    damage: 51,
    dents: [47, 4, 0, 0],
    speed: 8,
    steering: 0.9,
    drift: 0.55,
    slide: 2,
    bumpAt: game.now,
    impactX: 0.7,
    braking: true,
    repair: 0.4,
  })
  const data = bookmark(game)!
  expect(readable(data)).toBe(true)
  resumeNight(game, data)
  const saved = game.street!.w.van
  expect(saved.damage).toBe(51)
  expect(saved.dents).toEqual([47, 4, 0, 0])
  expect(saved.speed).toBe(0)
  expect(saved.slide).toBe(0)
  expect(saved.steering || 0).toBe(0)
  expect(saved.braking).toBeFalsy()
  for (const key of ['repair', 'drift', 'bumpAt', 'impactX']) expect(saved).not.toHaveProperty(key)
})

it('still loads pre-damage saves and rejects invalid damage levels before driving', () => {
  const { game } = street()
  const legacy = bookmark(game)!
  expect(readable(legacy)).toBe(true)
  for (const damage of [NaN, -1, 150]) {
    const record = structuredClone(legacy)
    record.state.world!.fleet![0].damage = damage
    expect(readable(record)).toBe(false)
  }
  const record = structuredClone(legacy)
  record.state.world!.fleet![0].dents = [5, 0, -4, 7]
  expect(readable(record)).toBe(false)
  resumeNight(game, legacy)
  expect(game.street!.w.van.damage).toBeUndefined()
})

it('keeps the damage after a reset but ends the impact and slide at the old location', () => {
  const { v, hit, use } = street()
  hit()
  const damage = v.damage
  expect(v.bumpAt).toBeDefined()
  use('reset')
  expect(v.damage).toBe(damage)
  expect(v.bumpAt).toBeUndefined()
  expect(v.impactZ).toBeUndefined()
  expect(v.slide).toBe(0)
})

it('abandons a partial repair on driver disconnect', () => {
  const { t, run, v } = street()
  v.damage = 31
  run(1.3, { brake: true })
  expect(v.repair).toBeGreaterThan(0.34)
  t.drop(0, true)
  expect(v.repair).toBeUndefined()
  expect(v.damage).toBe(31)
})

it('adds the weight of passengers during takeoff while keeping the same cruising speed', () => {
  function launch(full: boolean) {
    const { v, w, run } = street()
    if (!full)
      w.people.slice(1).forEach((p) => {
        p.seat = -1
      })
    run(1.2, { go: 1 })
    const first = v.speed
    run(2.8, { go: 1 })
    return { first, cruise: v.speed }
  }
  const full = launch(true),
    empty = launch(false)
  expect(full.first).toBeLessThan(empty.first - 0.35)
  expect(full.cruise).toBeCloseTo(empty.cruise, 3)
})

it('eases off the line in a heavy bus and pulls harder in the middle of the torque curve', () => {
  const { v, run } = street(4)
  run(0.12, { go: 1 })
  const creep = v.speed
  run(0.6, { go: 1 })
  const speed = v.speed
  run(0.12, { go: 1 })
  expect(v.speed - speed).toBeGreaterThan(creep * 1.09)
})

it('lets the rear step out under trail braking, then recovers grip earlier when countersteering', () => {
  const drift = (counter: number, hz: number) => {
    const { v, run } = street(1)
    Object.assign(v, { x: 468, speed: 12, steering: 0.8 })
    run(0.24, { go: 1, steer: 1, brake: true }, hz)
    expect(v.drift).toBeGreaterThan(0.55)
    expect(v.slide).toBeLessThan(-2)
    run(0.16, { go: 1, steer: counter }, hz)
    const side = Math.abs(v.slide!)
    const yaw = v.yaw
    run(0.84, { go: 0, brake: true }, hz)
    expect(Math.abs(v.slide!)).toBeLessThan(0.1)
    expect(v.drift || 0).toBeLessThan(0.03)
    return { side, yaw }
  }
  const straight = drift(0, 25),
    catchIt = drift(-1, 25),
    split = drift(-1, 100)
  expect(straight.side).toBeGreaterThan(catchIt.side + 0.5)
  expect(Math.abs(catchIt.side - split.side)).toBeLessThan(0.13)
  expect(Math.abs(catchIt.yaw - split.yaw)).toBeLessThan(0.025)
})

it('lengthens winter stopping distance and lets the sedan hold a line better than the pickup', () => {
  function surface(id: number, season: number) {
    const { v, run, t } = street(id)
    t.s.season = season
    Object.assign(v, { x: 468, speed: 11, steering: 0.69 })
    run(0.28, { go: 1, steer: 0.7 })
    const side = Math.abs(v.slide!)
    Object.assign(v, { x: 330, z: marketZ, yaw: Math.PI / 2, speed: 11, steering: 0, slide: 0 })
    run(1.4, { brake: true })
    return { side, distance: v.x - 330 }
  }
  const snow = surface(3, 2),
    dry = surface(3, 0)
  expect(snow.distance).toBeGreaterThan(dry.distance + 0.6)
  expect(snow.side).toBeGreaterThan(dry.side * 1.14)
  expect(surface(1, 2).side).toBeGreaterThan(snow.side * 1.1)
})
