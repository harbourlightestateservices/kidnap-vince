import { expect, it } from 'vitest'
import { action, dist } from '../shared/sim'
import { Game } from '../server/game.ts'
import { names } from '../shared/data.ts'
import { setupFleet } from '../shared/fleet'
import { driveable, rideHandling, roadZ } from '../shared/road.ts'
import { atPlaza } from '../tests/plaza.ts'
function start(trip = -1, x?: number, ride = 0) {
  const g = new Game(6)
  for (const name of names) {
    g.join(name, name)
    g.input(name, { type: 'ready' })
  }
  g.input(names[0], { type: 'option', value: 'quick' })
  g.input(names[0], { type: 'start' })
  const t = g.street!,
    w = t.w
  if (trip >= 0) {
    atPlaza(t)
    if (ride) {
      g.s.ride = ride
      setupFleet(w, ride)
    }
    w.trip = w.stop = trip
    t.step('road', 60000)
    w.people.forEach((p, i) => Object.assign(p, { seat: ride && i ? -1 : i }))
    Object.assign(w.van, { x: x ?? 0, z: roadZ(x ?? 0) + 2, yaw: Math.PI / 2, speed: 10 })
    t.syncSeats()
  }
  g.s.sus = 0
  g.advance(g.now + 120)
  t.raid.begin()
  const r = w.raid!,
    c = r.pursuit!
  let seq = 0
  function advance(ms: number, go = 1, assist = false, use = '', steer = 0) {
    for (let j = 0; j < ms; j += 40) {
      g.input(names[0], {
        type: 'control',
        epoch: g.s.epoch,
        value: { seq: ++seq, go, steer, hold: assist, yaw: 0, pitch: 0, use },
      })
      g.advance(g.now + 40)
    }
  }
  return { g, t, w, r, c, advance }
}

it('shows the incoming unit turning onto the road without driving or scoring for the crew', () => {
  const { w, c, r, advance } = start(1, 239)
  const before = { ...w.van },
    unit = { ...c.police[0] }
  advance(4000)
  expect(dist(w.van, before)).toBe(0)
  expect(dist(unit, c.police[0])).toBeGreaterThan(12)
  expect(Math.abs(c.police[0].yaw - unit.yaw)).toBeGreaterThan(0.7)
  expect(c.progress.every((n) => n === 0)).toBe(true)
  expect(r.exposure.every((n) => n === 0)).toBe(true)
  expect(r.until - r.searchAt).toBeGreaterThan(35000)
})
it('never grants escape just for reaching a venue or holding the gas on a straight', () => {
  const { w, c, r, advance } = start(1, 239)
  advance(10500)
  expect(w.raid).toBe(r)
  expect(c.progress[0]).toBe(0)
  expect(r.escaped![0]).toBe(false)
})
it('makes a driver choose an alley, get behind cover, stay quiet and rejoin the road', () => {
  const { g, t, w, c, r, advance } = start(1, 225)
  advance(5600, 0)
  expect(action(w, 0, g.s)?.id).toBe('alley')
  advance(40, 0, false, 'alley')
  advance(5600, 0)
  expect(w.van.z).toBeLessThan(-47)
  advance(6000, 0)
  expect(c.progress[0]).toBeGreaterThan(0)
  expect(c.progress[0]).toBeLessThan(1)
  const before = c.progress[0]
  w.people[1].phoneNoise = g.now + 1600
  advance(1400, 0)
  expect(c.progress[0]).toBeLessThan(before)
  expect(r.hidden[0]).toBe(false)
  for (let i = 0; w.raid && i < 500; i++) advance(40, 0)
  expect(w.step).toBe('road')
  expect(w.van.z).toBeGreaterThan(-40)
  expect(g.s.players[0].caught).toBeFalsy()
  expect(r.escaped!.every(Boolean)).toBe(true)
  expect(c.progress[0]).toBe(1)
  expect(t.w.fleet![0]).toBe(w.van)
  expect(dist(w.van, c.police[0])).toBeGreaterThan(15)
})
it('puts moving civilian cars in both lanes on the same road as the players', () => {
  const { w, advance } = start(1, 50)
  const cars = w.traffic!
  expect(cars?.length).toBeGreaterThan(1)
  const before = cars.map((car) => ({ ...car }))
  advance(1000, 0)
  expect(cars.some((car, i) => car.x > before[i].x + 2)).toBe(true)
  expect(cars.some((car, i) => car.x < before[i].x - 2)).toBe(true)
  expect(cars.every((car) => Math.abs(car.z - roadZ(car.x)) < 5)).toBe(true)
})
it('responds to a civilian bumper without driving through it', () => {
  const { g, t, w } = start(1, 100)
  w.traffic = [{ x: 104.7, z: w.van.z, yaw: Math.PI / 2, speed: 3, id: 1, dir: 1 }]
  t.roll(w.van, { go: 1, steer: 0, yaw: 0, pitch: 0, seq: 1 }, 0.05)
  expect(w.van.bumpAt).toBe(g.now)
  expect(w.van.speed).toBeLessThan(5)
  // A rear-ended motorist gets pushed forward, freeing the lane.
  expect(w.traffic[0].speed).toBeGreaterThan(3)
})

it('leaves the choice to take the alley to the human driver even under steer assist', () => {
  const { advance, c, w } = start(1, 224)
  advance(5950, 0, true)
  expect(c.roads![0].hide).toBeUndefined()
  expect(w.van.z).toBeGreaterThan(-40)
})
it('requires sustained separation on an open road after the first contact', () => {
  const { advance, c, w, r } = start(2, 266)
  advance(5300, 0)
  const unit = c.police[0]
  Object.assign(unit, { x: w.van.x - 26, z: -32, yaw: Math.PI / 2 })
  advance(200, 1, true)
  expect(c.progress[0]).toBe(0)
  w.people[0].boostUntil = 20000
  for (let i = 0; i < 800 && w.zone !== 3; i++) {
    advance(40, 0, true)
    expect(c.roads![0].hide).toBeUndefined()
  }
  expect(c.roads![0].hide).toBeUndefined()
  expect(c.progress[0]).toBe(1)
  expect(r.escaped![0]).toBe(true)
})

it.each(rideHandling.map((_, i) => i))(
  'drives ride %i into an open alley on throttle alone and rejoins facing along the road',
  (ride) => {
    const { w, g, advance, c } = start(1, 227, ride)
    advance(5320, 0)
    Object.assign(w.van, { x: 227, z: -32, yaw: 0, speed: 0, slide: 0 })
    // Allow a civilian crossing the entrance to clear the bumper.
    advance(3000)
    expect(c.roads![0].hide?.door.x).toBe(227)
    advance(4000, 0)
    expect(w.van.z).toBeLessThan(-47)
    for (let j = 0; w.raid && j < 620; j++) advance(40, 0)
    expect(g.s.players[0].caught).toBeFalsy()
    expect(w.step).toBe('road')
    expect(driveable(w.van, 270, ride)).toBe(true)
    expect(Math.sin(w.van.yaw)).toBeGreaterThan(0.9)
  },
)
it('accepts the alley button immediately after pressing assist', () => {
  const { w, advance, c } = start(1, 212)
  advance(5320, 0)
  Object.assign(w.van, { x: 209, z: -34, yaw: Math.PI / 2, speed: 10 })
  advance(40, 1, true, 'guide')
  Object.assign(w.van, { x: 216, z: -34 })
  advance(40, 1, true, 'alley')
  expect(c.roads![0].hide?.door.x).toBe(227)
})
it('keeps the turn available for a delayed tap and never makes passengers steer', () => {
  const { w, advance, c, g } = start(1, 226)
  advance(5320, 0)
  Object.assign(w.van, { x: 206, z: -34, yaw: Math.PI / 2, speed: 11 })
  expect(action(w, 0, g.s)?.id).toBe('guide')
  expect(action(w, 1, g.s)?.id).toBe('duck')
  advance(40, 1, false, 'alley')
  expect(c.roads![0].hide).toBeUndefined()
  Object.assign(w.van, { x: 241, z: -35 })
  expect(action(w, 0, g.s)?.id).toBe('alley')
  advance(40, 1, false, 'alley')
  expect(c.roads![0].hide?.door.x).toBe(227)
})
it('frees a van wedged against a solid curb without taking cover or awarding an escape', () => {
  const { w, advance, c, r } = start(1, 240)
  advance(5320, 0)
  Object.assign(w.van, { x: 242, z: -37.23, yaw: 0, speed: 0, slide: 0 })
  advance(2600, 1)
  expect(c.roads![0].hide).toBeUndefined()
  expect(w.van.z).toBeGreaterThan(-37)
  expect(Math.abs(Math.sin(w.van.yaw))).toBeGreaterThan(0.85)
  expect(c.progress[0]).toBe(0)
  expect(r.escaped![0]).toBe(false)
})

it.each([1, -1])('turns off the through lane from direction %i with real steering input', (dir) => {
  const { w, c, advance } = start(1, 223)
  advance(5360, 0)
  Object.assign(w.van, { x: 227 - dir * 5, z: -32, yaw: (dir * Math.PI) / 2, speed: 6 })
  w.traffic = []
  for (let step = 0; step < 45 && !c.roads![0].hide; step++) advance(40, 1, false, '', -dir)
  expect(c.roads![0].hide?.door.x).toBe(227)
})
it('never grabs a driver who passes the open gate or waits at the kerb', () => {
  const { w, c, advance } = start(1, 223)
  advance(5360, 0)
  Object.assign(w.van, { x: 219, z: -38.7, speed: 7, yaw: Math.PI / 2, slide: 0 })
  w.traffic = []
  advance(1650)
  expect(w.van.x).toBeGreaterThan(231)
  expect(c.roads![0].hide).toBeUndefined()
  Object.assign(w.van, { x: 227, z: -37, speed: 0, slide: 0, yaw: 0 })
  advance(1600, 0)
  expect(c.roads![0].hide).toBeUndefined()
  expect(w.van.z).toBeCloseTo(-37)
})
it('honours a tap just past the displayed turn range at speed', () => {
  const { w, c, advance, g } = start(2, 215)
  advance(5360, 0)
  Object.assign(w.van, { x: 273.8, z: -34, yaw: Math.PI / 2, speed: 10 })
  expect(action(w, 0, g.s)?.id).toBe('guide')
  advance(40, 1, false, 'alley')
  expect(c.roads![0].hide?.door.x).toBe(257)
})
