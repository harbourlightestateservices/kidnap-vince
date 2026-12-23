import { it, expect } from 'vitest'
import { WalkBack, canWalkBack } from '../shared/walkBack'
import { insideCover } from '../shared/raid'
import { select } from '../server/city'
import { names } from '../shared/data'
import { competitions } from '../shared/city'
import { track, entrance, type Input } from '../shared/sim'
import { rideOption, setupFleet } from '../shared/fleet'
import { setup } from './city-helper'

function endAt(stop: number, n = 1, ride = 0) {
  const { game, t, s, w } = setup(11, n)
  select(w, stop)
  s.ride = ride
  setupFleet(w, ride)
  w.fleet!.forEach((_, k) => t.convoy.park(k))
  t.step('return', 95000)
  w.goal = 0
  const door = entrance(w)
  w.people.forEach((p, i) =>
    Object.assign(p, {
      x: door.x + (i - 2.5) * 0.8,
      z: stop >= 10 ? door.z + 1 : stop === 6 ? -14.36 : -18,
      yaw: 0,
      inside: false,
      kart: -1,
      seat: -1,
      lastSeat: i,
      stamp: 0,
    }),
  )
  return { game, t, s, w }
}
const neutral = (seq: number): Input => ({ go: 0, steer: 0, yaw: 0, pitch: -0.1, seq })

for (const stop of competitions)
  it('walks to the ride and boards from venue ' + stop + ' using regular movement', () => {
    const { game, t, w, s } = endAt(stop, 6, stop === 15 ? 2 : 0)
    if (stop === 0) w.people.forEach((p, i) => Object.assign(p, track(5 + i * 12)))
    const walkers = w.people.map((p, i) => {
      const walker = new WalkBack()
      walker.start(w, i)
      return walker
    })
    for (let j = 1; j <= 490 && w.step === 'return'; j++) {
      for (let i = 0; i < 6; i++) {
        if (w.people[i].seat >= 0) continue
        const u = neutral(j)
        walkers[i].drive(w, i, u, game.now)
        game.input(names[i], { type: 'control', epoch: s.epoch, value: u })
      }
      const from = w.people.map((p) => ({ x: p.x, z: p.z }))
      game.advance(game.now + 60)
      w.people.forEach((p, i) => {
        if (p.seat < 0 && Math.hypot(from[i].x - p.x, from[i].z - p.z) > 0.55) throw Error('Skipped walk')
      })
    }
    const left = w.people
      .map((p, i) => (p.seat >= 0 ? null : [i, p.x, p.z, rideOption(w, i)?.id, walkers[i].running]))
      .filter(Boolean)
    expect(left, JSON.stringify(left)).toEqual([])
    expect(t.w.step).toBe('road')
  })
it('manual input immediately cancels, and a raid interrupts the walk', () => {
  const { w, t } = endAt(4)
  const guide = new WalkBack()
  expect(canWalkBack(w, 0)).toBe(true)
  guide.start(w, 0)
  const u = { ...neutral(1), steer: -1 }
  guide.drive(w, 0, u, 60)
  expect(guide.running).toBe(false)
  expect(u.steer).toBe(-1)
  guide.start(w, 0)
  t.raid.begin()
  guide.drive(w, 0, neutral(2), 120)
  expect(canWalkBack(w, 0)).toBe(false)
  expect(guide.running).toBe(false)
})
it('a player leaving the fishing boat never lands inside the cover by the pier', () => {
  const { w, t } = endAt(6)
  Object.assign(w.people[3], { x: 1219.4, z: -18 })
  t.nextLeg()
  expect(insideCover(w, w.people[3])).toBe(false)
})
