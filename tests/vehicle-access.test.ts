import { describe, expect, it } from 'vitest'
import { Game } from '../server/game'
import { names, rides } from '../shared/data'
import { action, boarder, canWalk, dist, entrance, roadZ } from '../shared/sim'
import { insideCover } from '../shared/raid'
import { rideOption, vehicleIndex, vehicleOf } from '../shared/fleet'
import { atPlaza } from './plaza'
function start(ride = 0, opening = false) {
  const g = new Game(25)
  names.slice(0, 2).forEach((n) => g.join(n, n))
  g.s.ride = ride
  g.now = 1000
  g.open()
  const t = g.street!,
    w = t.w,
    [p, b] = w.people
  if (!opening) {
    atPlaza(t)
    t.party.end(true)
    t.step('road')
    w.trip = w.stop = 1
    for (let i = 0; i < 6; i++) Object.assign(w.people[i], { seat: i, stamp: 0 })
    w.fleet!.forEach((v, k) => Object.assign(v, { x: 70 - 7 * k, z: -34, yaw: Math.PI / 2, speed: 7 }))
    t.convoy.start()
    t.syncSeats()
  }
  function use(i: number, use: string, go = 0, yaw = w.people[i].yaw, sprint = false) {
    g.input(names[i], {
      type: 'control',
      epoch: g.s.epoch,
      value: { seq: t.pads[i].seq + 1, use, sprint, yaw, go, pitch: 0, steer: 0 },
    })
  }
  function advance(ms: number) {
    while (ms > 0) {
      const dt = Math.min(40, ms)
      g.advance(g.now + dt)
      ms -= dt
    }
  }
  return { g, t, w, p, b, use, advance }
}
for (const opening of [true, false]) {
  describe(opening ? 'opening drive' : 'between stops', () => {
    it.each(rides.map((r, i) => [r, i] as const))(
      'exits a moving %s, walks and gets back behind the wheel',
      (_, id) => {
        const { w, p, use, advance } = start(id, opening)
        const v = w.van
        v.speed = 8
        const origin = { ...v }
        use(0, 'exit')
        expect(p.seat).toBe(-1)
        expect(v.speed).toBe(0)
        expect(canWalk(p, v, w)).toBe(true)
        expect(insideCover(w, p)).toBe(false)
        advance(700)
        const step = { ...p }
        use(0, '', 1, v.yaw)
        advance(180)
        expect(dist(p, step)).toBeGreaterThan(0.35)
        expect(dist(v, origin)).toBeLessThan(0.3)
        use(0, 'board0')
        expect(p.seat).toBe(0)
        advance(700)
        use(0, '', 1)
        advance(300)
        expect(v.speed).toBeGreaterThan(0)
      },
    )
  })
}
it('allows a passenger to get out while the driver continues, but prevents boarding from afar', () => {
  const { w, p, b, use, advance } = start()
  use(1, 'exit')
  expect(b.seat).toBe(-1)
  expect(w.van.speed).toBe(7)
  for (let j = 0; j < 8; j++) {
    use(0, '', 1)
    advance(160)
  }
  use(1, 'board1')
  expect(p.seat).toBe(0)
  expect(b.seat).toBe(-1)
  expect(dist(b, w.van)).toBeGreaterThan(8)
})
it('offers the wheel to a passenger and handles competing entries without duplicating seats', () => {
  const { g, w, p, b, use, advance } = start()
  use(0, 'exit')
  expect(action(w, 1, g.s)?.id).toBe('takeover')
  use(1, 'takeover')
  expect(b.seat).toBe(0)
  advance(600)
  use(0, 'board0')
  expect(p.seat).toBe(-1)
  use(0, 'board1')
  expect(p.seat).toBe(1)
  expect(new Set(w.people.map((p) => p.seat)).size).toBe(6)
})
it('leaves an empty moped in place when other rides are still driving', () => {
  const { w, p, b, use, advance } = start(2)
  const bike = vehicleOf(w, b.seat),
    old = { ...bike }
  use(1, 'exit')
  advance(1300)
  expect(b.seat).toBe(-1)
  expect(dist(bike, old)).toBeLessThan(0.2)
  expect(w.parkedFleet?.[1]).toBe(false)
  use(1, 'board1')
  expect(vehicleIndex(w, b.seat)).toBe(1)
  expect(p.seat).toBe(0)
})
it('can return to the car during a crash without resetting or skipping the countdown', () => {
  const { t, w, p, use, advance } = start()
  t.incidents.contact(w.van, 0, { id: 42, dir: 1, x: 75, z: -34, yaw: 1.57, speed: 0 }, false)
  const due = w.incident!.until
  use(0, 'exit')
  advance(630)
  use(0, 'board0')
  expect(p.seat).toBe(0)
  expect(w.incident?.until).toBe(due)
  advance(due - t.now + 80)
  expect(w.raid?.pursuit?.kind).toBe('road')
})
it('switches to a foot search and preserves the actual seat when SWAT leaves', () => {
  const { t, w, p, b, use, advance } = start()
  t.raid.begin()
  const r = w.raid!
  use(0, 'exit')
  expect(p.seat).toBe(-1)
  expect(r.escaped?.[0]).toBe(false)
  advance(680)
  const prev = { ...p }
  use(0, '', 1, w.van.yaw)
  advance(130)
  expect(dist(p, prev)).toBeGreaterThan(0.2)
  advance(5700)
  expect(r.officers.some((o) => o.deployed)).toBe(true)
  use(0, 'board0')
  expect(p.seat).toBe(0)
  use(1, 'exit')
  expect(b.seat).toBe(-1)
  t.raid.finish()
  advance(w.limit - t.now + 50)
  expect(w.step).toBe('road')
  expect(boarder(w, 0)).toBe(0)
  expect(b.seat).toBe(-1)
})
it('allows a return to a parked ride before entering the venue', () => {
  const { t, w, p, use, advance } = start()
  Object.assign(w.van, { x: 247, z: -31.5 })
  t.park()
  use(0, 'exit')
  advance(700)
  use(0, 'board0')
  expect(p.seat).toBe(0)
  expect(w.step).toBe('activity')
})
it('starts a foot search if the driver got out just before the siren', () => {
  const { w, t, p, use, advance } = start()
  use(0, 'exit')
  t.raid.begin()
  expect(w.raid?.pursuit?.kind).toBe('road')
  expect(w.raid?.escaped?.[0]).toBe(false)
  advance(5500)
  expect(w.raid?.officers.some((o) => o.deployed)).toBeTruthy()
  use(0, 'board0')
  expect(p.seat).toBe(0)
})
it('lets a passenger take over only their own vehicle in a multi-car chase', () => {
  const { w, t, g, p, b, use, advance } = start(3)
  t.raid.begin()
  use(0, 'exit')
  expect(action(w, 1, g.s)?.id).toBe('takeover')
  use(1, 'takeover')
  advance(680)
  use(0, 'board1')
  expect(b.seat).toBe(0)
  expect(p.seat).toBe(1)
  t.raid.finish()
  advance(w.limit - t.now + 60)
  expect(b.seat).toBe(0)
  expect(p.seat).toBe(1)
  expect(new Set(w.people.map((p) => p.seat)).size).toBe(6)
})
it('does not strand the person who exited at the edge of the Vince chase', () => {
  const { t, p, w, use, advance } = start(0, true)
  use(0, 'exit')
  Object.assign(p, { x: 9, z: 0 })
  Object.assign(w.van, w.hunt!.bays[0])
  w.hunt!.parked[0] = true
  w.people.slice(1, 5).forEach((q, i) => t.hunt.leave(i + 1))
  advance(150)
  expect(w.step).toBe('meet')
  const here = { ...p }
  use(0, '', 1, Math.PI / 2)
  advance(250)
  expect(dist(here, p)).toBeGreaterThan(0.15)
})
it('keeps a missed laser-tag player outside the arena with working car doors', () => {
  const { w, p, t, use, advance } = start()
  w.trip = w.stop = 2
  Object.assign(w.van, { x: 433, z: -31.5 })
  t.park()
  w.goal = t.now
  use(0, 'exit')
  expect(p.seat).toBe(-1)
  advance(600)
  expect(rideOption(w, 0)?.id).toBe('board0')
  use(0, 'board0')
  expect(p.seat).toBe(0)
})
it('can get out and back in at every bend of the coastal road', () => {
  const { w, p, t } = start()
  for (let x = 20; x < 1809; x += 9) {
    Object.assign(w.van, { x, z: roadZ(x), yaw: Math.PI / 2 })
    t.syncSeats()
    t.leave(0)
    expect(p.seat, 'exit at ' + x).toBe(-1)
    expect(rideOption(w, 0)?.seat, 'board at ' + x).toBe(0)
    t.sit(0, 0)
  }
})

it('sprints on fresh foot input and returns to walking on release', () => {
  const { use, advance, p } = start()
  use(0, 'exit')
  advance(600)
  use(0, '', 1, Math.PI / 2, true)
  advance(180)
  expect(p.speed).toBeGreaterThan(5)
  use(0, '', 1, Math.PI / 2)
  advance(180)
  expect(p.speed).toBeCloseTo(3.62)
  p.stance = 'crouch'
  use(0, '', 1, Math.PI / 2, true)
  advance(100)
  expect(p.speed).toBeLessThan(2.2)
  advance(500)
  expect(p.speed).toBe(0)
})
it.each([0, 2, 4, 6, 8])('allows foot entry with the ride left behind at stop %i', (k) => {
  const { w, p, t, advance, use } = start(2)
  w.stop = w.trip = k
  use(0, 'exit')
  Object.assign(p, entrance(w), { z: -24.7 })
  advance(200)
  expect(w.step).toBe(k ? 'activity' : 'park')
  expect(p.seat).toBe(-1)
  expect(dist(p, entrance(w))).toBeLessThan(3.5)
  expect(w.fleet!.every((v) => v.speed === 0 && dist(v, entrance(w)) < 18)).toBe(true)
  expect(t.s.world?.parked).toBe(true)
})
it.each([0, 2, 3, 7])('lets passengers or drivers enter from the road without aligning ride %i', (ride) => {
  const { w, p, t, use, g } = start(ride)
  use(1, 'enterVenue')
  expect(w.step).toBe('road')
  Object.assign(vehicleOf(w, 1), { x: entrance(w).x + 7, z: -36, yaw: -1, speed: 6 })
  t.syncSeats()
  expect(action(w, 1, g.s)?.id).toBe('enterVenue')
  use(1, 'enterVenue')
  expect(w.step).toBe('activity')
  expect(p.seat).toBe(-1)
  expect(dist(p, entrance(w))).toBeLessThan(4)
})
