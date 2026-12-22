import { expect, it } from 'vitest'
import { Game } from '../server/game'
import { action, destination, entrance, stopX, stops } from '../shared/sim'
import { competitions, place, available, places, cityPath } from '../shared/city'
import { driveable, roadZ } from '../shared/road'
import { heightsZ, marketZ, crossRoads, cityEnd } from '../shared/blocks'
import { setupFleet } from '../shared/fleet'
import { Navigation } from '../server/navigation'
import { atPlaza } from './plaza'
import { names, rounds, wear } from '../shared/data'

import { setup } from './city-helper'

it.each([3, 6, 11] as const)('offers all 11 venues, credits each once and opens home after %i', (night) => {
  const { game, w, s, t, use } = setup(night)
  expect(rounds(s)).toBe(night)
  expect(competitions).toHaveLength(11)
  expect(competitions.every((n) => available(w, n))).toBe(true)
  expect(available(w, 9)).toBe(false)
  for (const [index, k] of [10, 6, 15, 12, 2, 0, 11, 14, 4, 13, 8].slice(0, night).entries()) {
    use('route:' + k)
    expect(w.stop).toBe(k)
    expect(w.sign).toBe(stops[k])
    expect(entrance(w).x).toBe(stopX(k))
    Object.assign(w.van, destination(w))
    t.syncSeats()
    expect(action(w, 0, s)?.id).toBe('enterVenue')
    use('enterVenue')
    expect(w.step).not.toBe('road')
    s.order = names.slice()
    t.step('places', 3000)
    expect(w.city!.done).toHaveLength(index + 1)
    expect(available(w, k)).toBe(false)
    expect(available(w, 9)).toBe(index + 1 === night)
    t.nextLeg()
    t.outing.depart()
    t.step('road')
    w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0, inside: false, kart: -1 }))
    t.convoy.start()
    t.syncSeats()
    game.now += 2000
    use('route:' + k)
    expect(w.stop).not.toBe(k)
  }
  expect(w.stop).toBe(9)
})
it('awards a full winner-first draft in all 11 rounds and clears old stock only after exhausting it', () => {
  const { game, s } = setup(11)
  const drawn = new Set<number>()
  for (let j = 0; j < 11; j++) {
    s.order = [...names].reverse()
    game.draft()
    expect(new Set(s.hand).size).toBe(6)
    expect(s.turn).toBe('Vince')
    for (let i = 0; i < 6; i++) {
      expect(s.turn).toBe(s.order[i])
      const id = s.hand[0]
      if (drawn.size < wear.length) expect(drawn.has(id)).toBe(false)
      drawn.add(id)
      game.choose(s.players[5 - i], id)
    }
  }
  expect(drawn.size).toBe(wear.length)
})
it('only the host sets night length, rejects bogus modes, keeps it on rematch', () => {
  const g = new Game(333)
  g.join('a', 'Host')
  g.join('b', 'Guest')
  for (const [k, v] of [
    ['a', 11],
    ['b', 6],
    ['a', 4],
    ['a', '3'],
  ] as const)
    g.input(k, { type: 'option', value: { night: v } })
  expect(g.s.night).toBe(11)
  g.reset()
  expect(g.s.night).toBe(11)
})
it('allows unplanned stops from the vehicle and on foot, never enters from across the map', () => {
  const { w, t, s, use } = setup()
  use('route:4')
  use('enterVenue')
  expect(w.step).toBe('road')
  Object.assign(w.van, { x: place(10).x, z: heightsZ })
  t.syncSeats()
  expect(action(w, 0, s)?.label).toContain(place(10).name)
  Object.assign(w.people[0], { ...place(11), seat: -1 })
  expect(action(w, 0, s)?.label).toContain(place(11).name)
  use('enterVenue')
  expect(w.stop).toBe(11)
  expect(w.step).toBe('activity')
})
it('has connected north/south intersections with no invisible end wall for all ten vehicles', () => {
  for (const x of crossRoads)
    for (let ride = 0; ride < 10; ride++)
      for (let z = heightsZ; z < roadZ(x); z += 3)
        expect(driveable({ x, z, yaw: 0, speed: 0 }, cityEnd, ride, true), x + ' ' + z + ' ' + ride).toBe(
          true,
        )
  for (const z of [marketZ, heightsZ])
    for (let x = 100; x < 1790; x += 4)
      expect(driveable({ x, z, yaw: Math.PI / 2, speed: 0 }, cityEnd, 4, true)).toBe(true)
})
it('routes on both sides of the city in either direction', () => {
  for (const a of places)
    for (const b of places) {
      const path = cityPath({ x: a.x, z: a.road }, b)
      const q = path.at(-1)!
      expect(q.x).toBeCloseTo(b.x, 1)
      expect(Math.abs(q.z - b.road)).toBeLessThan(4)
      for (const p of path)
        if (!driveable({ ...p, yaw: 0, speed: 0 }, cityEnd, 2, true))
          throw Error(a.name + ' → ' + b.name + ' blocked ' + JSON.stringify(p))
    }
})
it('follows the pin across the grid without missing a turn or pulling humans into an event', () => {
  const { s, t, w, use } = setup()
  w.traffic = []
  const nav = new Navigation(t)
  for (const ride of [0, 2, 4, 5]) {
    s.ride = w.ride = ride
    for (const [start, end] of [
      [0, 10],
      [10, 13],
      [13, 5],
      [5, 12],
      [12, 7],
      [7, 1],
      [1, 0],
      [8, 11],
      [3, 14],
      [14, 1],
      [15, 10],
      [15, 0],
    ]) {
      use('route:' + end)
      nav.reset()
      const a = place(start),
        b = place(end),
        v = w.van
      Object.assign(v, { x: a.x, z: a.road, yaw: Math.PI / 2, speed: 0 })
      for (let j = 0; j < 9000; j++) {
        nav.drive(0, 0, 0.04)
        if (Math.abs(v.x - b.x) < 11 && Math.abs(v.z - b.road) < 6 && v.speed < 0.18) break
      }
      if (Math.abs(v.x - b.x) >= 11 || Math.abs(v.z - b.road) >= 6 || v.speed > 0.19)
        throw Error(a.name + ' → ' + b.name + ' ' + ride + ' ' + JSON.stringify(v))
      expect(w.step).toBe('road')
    }
  }
})

it.each([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])(
  'guides the entire fleet out of the plaza after pickup in ride %i',
  (ride) => {
    const { game, s, t, w } = setup()
    s.ride = ride
    Object.assign(w.van, { x: 0, z: 0, yaw: 0, speed: 0 })
    setupFleet(w, ride)
    w.city!.pin = 11
    w.traffic = []
    t.convoy.start()
    t.syncSeats()
    for (let n = 0; n < 550; n++) {
      game.now += 40
      for (const u of t.pads) Object.assign(u, { time: game.now, hold: true, go: 0, steer: 0, brake: false })
      t.convoy.tick(0.04)
      if (w.fleet!.every((v) => v.x > 20)) break
    }
    for (const v of w.fleet!) expect(v.x).toBeGreaterThan(20)
    expect(w.incident).toBeFalsy()
    expect(w.fleet!.every((v) => driveable(v, cityEnd, ride, true))).toBe(true)
  },
)
