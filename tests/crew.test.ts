import { describe, it, expect } from 'vitest'
import { Game } from '../server/game'
import { names, rides, costumes, wear } from '../shared/data'
import { vehicleStats, outfitStats, kits, visibility } from '../shared/loadout'
function room(quick = true, ride = 0, n = 1) {
  const g = new Game(12)
  for (const name of names.slice(0, n)) {
    g.join(name, name)
    g.input(name, { type: 'ready' })
  }
  if (quick) {
    g.input(names[0], { type: 'option', value: 'quick' })
    g.input(names[0], { type: 'option', value: { ride } })
  }
  g.input(names[0], { type: 'start' })
  return g
}
function advance(g: Game, ms: number) {
  const end = g.now + ms
  while (g.now < end) g.advance(Math.min(g.now + 50, end))
}
describe('New day', () => {
  it('keeps choices private until every vote is in then shows a timed tally', () => {
    const g = room(false, 0, 2),
      s = g.s
    for (const [r, k] of [1, 3, 2].entries()) {
      expect(s.round).toBe(r)
      const vote = { type: 'vote', value: [k], epoch: s.epoch }
      g.input(names[0], vote)
      expect(s.reveal).toBeUndefined()
      g.input(names[1], vote)
      expect(s.reveal?.picks).toEqual({ Brandon: k, Dominic: k })
      expect(s.reveal?.winner).toBe(k)
      advance(g, 4400)
      expect(s.phase).toBe('VOTE')
      advance(g, 105)
    }
    expect(s.kit).toBe(2)
    expect(s.phase).toBe('WORLD')
  })
  it('makes every outfit and ride mechanically different and caps individual exposure', () => {
    expect(vehicleStats).toHaveLength(rides.length)
    expect(outfitStats).toHaveLength(costumes.length)
    expect(kits).toHaveLength(4)
    const g = room(),
      s = g.s,
      w = s.world!
    w.people[0].visibility = 100
    expect(visibility(s, 0)).toBe(12)
    w.people[0].visibility = 0
    s.ride = 0
    const enclosed = visibility(s, 0)
    s.ride = 2
    expect(visibility(s, 0)).toBeGreaterThan(enclosed)
  })
  it('starts the crew seated in the chosen vehicles with Vince outside and validates one use of each tool', () => {
    const g = room(true, 2),
      s = g.s,
      w = s.world!
    expect(w.step).toBe('hunt')
    expect(w.fleet).toHaveLength(6)
    expect(w.people.map((p) => p.seat)).toEqual([0, 1, 2, 3, 4, -1])
    advance(g, 800)
    const act = (use: string, seq: number) =>
      g.input(names[0], {
        type: 'control',
        epoch: s.epoch,
        value: { seq, yaw: 0, pitch: 0, steer: 0, go: 0, use },
      })
    s.outfit = 1
    s.kit = 0
    s.sus = 60
    act('kit', 1)
    advance(g, 1000)
    act('outfit', 2)
    expect(s.players[0].kitUsed).toBe(true)
    expect(s.players[0].outfitUsed).toBe(true)
    expect(s.sus).toBe(60 - 12 - 10)
    advance(g, 1000)
    const sus = s.sus
    act('kit', 3)
    act('outfit', 4)
    expect(s.sus).toBe(sus)
    expect(s.players[1].kitUsed).toBeFalsy()
  })
  it('preserves a full five seconds for each human even on the last prize', () => {
    const g = room(true, 0, 2),
      s = g.s
    s.order = names.slice(0, 2)
    g.draft()
    expect(s.end - g.now).toBe(5000)
    const prize = s.hand[1]
    g.input(names[0], { type: 'draft', epoch: s.epoch, value: prize })
    expect(s.draftPicks?.Brandon).toBe(prize)
    advance(g, 4900)
    expect(s.turn).toBe(names[1])
    expect(s.phase).toBe('DRAFT')
    advance(g, 100)
    expect(s.players[1].gear).toHaveLength(1)
    expect(wear[s.players[1].gear[0]]).toBeDefined()
  })
})

import { play } from './route'
for (let n = 0; n < 10; n++)
  it('drives to the marker, gets out and catches Vince in ' + rides[n], () => {
    const g = room(true, n),
      w = g.s.world!,
      start = w.van.x
    let parked = false,
      chased = false,
      walked = false
    for (let j = 1; j < 1500; j++) {
      g.input(names[0], { type: 'control', epoch: g.s.epoch, value: play(g.s, 0, j) })
      g.advance(g.now + 50)
      parked ||= !!w.hunt?.parked[0]
      if (w.chase) {
        chased = true
        walked ||= w.people[0].seat < 0
      }
      if (chased && !w.chase) break
    }
    expect(parked, JSON.stringify([w.step, w.van, w.hunt?.parked])).toBe(true)
    expect(start - w.van.x).toBeGreaterThan(90)
    expect(walked).toBe(true)
    expect(w.chase).toBeUndefined()
    expect(w.join).toBe(true)
    expect(w.doors.some(Boolean)).toBe(false)
    expect(g.now).toBeLessThan(73000)
  })

it('the crossing guard gives speeders time to slow down before reporting them', () => {
  for (const slow of [false, true]) {
    const g = room(),
      t = g.street!,
      v = t.w.van
    const before = g.s.sus
    v.x = 62
    v.speed = 11
    t.banter.tick()
    expect(t.w.voice?.line).toContain('30')
    if (slow) v.speed = 6
    g.now += 3200
    t.banter.tick()
    expect(g.s.sus).toBe(before + (slow ? 0 : 3))
  }
})

it('resolves a split poll between top choices only', () => {
  const g = room(false, 0, 5)
  g.random = () => 0.99
  for (const [i, v] of [3, 4, 2, 3, 4].entries())
    g.input(names[i], { type: 'vote', value: [v], epoch: g.s.epoch })
  expect([3, 4]).toContain(g.s.reveal?.winner)
})
it('keeps Vince’s setup open when he hosts alone and keeps him free to dodge', () => {
  const g = new Game(3)
  g.join('v', 'Vince')
  g.input('v', { type: 'claim', value: 'Vince' })
  g.input('v', { type: 'ready' })
  g.input('v', { type: 'start' })
  advance(g, 14200)
  expect(g.s.phase).toBe('VOTE')
  expect(g.s.reveal).toBeUndefined()
  g.input('v', { type: 'setup', value: { scene: 3, season: 0, pool: [0, 1] }, epoch: g.s.epoch })
  advance(g, 14000)
  expect(g.s.phase).toBe('WORLD')
  expect(g.s.scene).toBe(3)
  expect(g.s.world?.people[5].seat).toBe(-1)
  let n = 0
  while (!g.s.world?.chase && n++ < 840) advance(g, 50)
  expect(
    g.s.world?.chase,
    JSON.stringify([g.s.world?.step, g.s.ride, g.s.world?.van, g.s.world?.hunt?.parked]),
  ).toBeDefined()
})
it('restores the convoy after an interrupted approach', () => {
  const g = room(true, 2, 5),
    w = g.s.world!,
    t = g.street!
  for (const p of w.people) p.hiddenUntil = g.now + 40000
  advance(g, 900)
  const seats = w.people.map((p) => p.seat),
    timeLeft = w.limit - g.now
  t.raid.begin()
  expect(w.raid?.interrupted).toBe('hunt')
  expect(w.openingAlert).toBe(true)
  expect(w.raid?.pursuit?.kind).toBe('road')
  for (let i = 0; i < 500 && w.raid; i++) advance(g, 50)
  expect(w.step).toBe('hunt')
  expect(w.people.map((p) => p.seat)).toEqual(seats)
  expect(w.limit - g.now).toBeGreaterThan(timeLeft - 6000)
})

it('keeps a distinct trade-off on every ballot card before outfit abilities', () => {
  const rides = vehicleStats.map((v) => [v.speed, v.acc, v.turn, v.delay, -v.sus, -v.visibility])
  const styles = outfitStats.map((v) => [v.delay, -v.sus, -v.visibility])
  for (const options of [rides, styles]) {
    for (const card of options) {
      for (const other of options) {
        if (card !== other) expect(card.some((stat, i) => stat > other[i])).toBe(true)
      }
    }
  }
})

it('sends a foot search to Vince during the opening chase even though he never had a car seat', () => {
  const g = room(true, 0, 6),
    w = g.s.world!,
    t = g.street!,
    v = w.people[5]
  expect(w.step).toBe('hunt')
  expect(v.seat).toBe(-1)
  expect(v.lastSeat).toBeUndefined()
  const original = { x: v.x, z: v.z }
  for (const p of w.people) p.hiddenUntil = g.now + 74000
  t.raid.begin()
  const r = w.raid!
  expect(r.pursuit?.kind).toBe('road')
  expect(r.escaped?.[5]).toBe(false)
  expect(r.routes[5]).toBeDefined()
  expect(r.cover.length).toBeGreaterThan(0)
  const cars = r.pursuit!.police.length
  const start = g.now
  for (let i = 0; i < 15; i++) {
    g.input(names[5], {
      type: 'control',
      epoch: g.s.epoch,
      value: { seq: 50 + i, go: 1, steer: 0, yaw: 0, pitch: 0 },
    })
    advance(g, 50)
  }
  expect(Math.hypot(v.x - original.x, v.z - original.z)).toBeGreaterThan(0.25)
  expect(r.escaped?.[5]).toBe(false)
  advance(g, r.searchAt - start - 750 + 200)
  expect(r.officers.length).toBeGreaterThan(cars)
  expect(r.officers[cars].deployed).toBe(true)
  expect(r.escaped?.[5]).toBe(false)
  advance(g, 7450)
  expect(r.escaped?.[5]).toBe(true)
  for (let i = 0; i < 1300 && w.raid; i++) advance(g, 50)
  expect(w.step).toBe('hunt')
  expect(v.seat).toBe(-1)
  expect(Math.hypot(v.x - original.x, v.z - original.z)).toBeLessThan(0.4)
})
it('does not count standing in view as hiding from the foot officer in a mixed chase', () => {
  const g = room(true, 0, 6),
    w = g.s.world!,
    t = g.street!,
    v = w.people[5]
  Object.assign(v, { x: 4.1, z: -3.8 })
  t.raid.begin()
  const r = w.raid!
  advance(g, r.searchAt - g.now + 300)
  const cop = r.officers.at(-1)!
  Object.assign(cop, { x: v.x, z: v.z + 1.61, yaw: 0, alert: true, deployed: true })
  advance(g, 380)
  expect(r.exposure[5]).toBeGreaterThan(0)
  expect(r.escaped?.[5]).toBe(false)
})

it('starts a real foot search for everyone when the last car is pulling in', () => {
  const g = room(true, 0, 6),
    w = g.s.world!
  w.hunt!.pulling.fill(1)
  g.street!.raid.begin()
  const raid = w.raid!
  expect(raid.pursuit).toBeUndefined()
  expect(raid.escaped).toEqual([false, false, false, false, false, false])
  expect(raid.searchAt - raid.started).toBeGreaterThan(7500)
  expect(w.people.every((p) => p.seat < 0)).toBe(true)
})
