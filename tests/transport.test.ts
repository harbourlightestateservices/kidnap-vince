import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { setup } from './city-helper'
import { forest, peak, place, taxi } from '../shared/city'
import { cabFare } from '../shared/services'

let math: typeof import('../src/transport')
beforeAll(async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal('localStorage', { getItem: () => null })
  math = await import('../src/transport')
})
afterAll(() => vi.unstubAllGlobals())

describe('passenger timing', () => {
  it('uses the signed ride interval on the first frame, after resume and at either terminus', () => {
    const ride = { start: 0, end: 16000, type: 'gondola' as const, target: peak }
    expect(math.travelFraction(ride)).toBe(0)
    expect(math.travelFraction({ ...ride, start: -1400, end: 14600 })).toBeCloseTo(0.0875)
    expect(math.travelFraction({ ...ride, start: -12000, end: 4000 })).toBe(0.75)
    expect(math.travelFraction({ ...ride, start: -16100, end: -100 })).toBe(1)
    expect(math.travelFraction({ ...ride, start: 0, end: 0 })).toBe(1)
  })
  it('rests for boarding and brakes smoothly, moving continuously in either direction', () => {
    let prior = 0
    for (let j = 0; j <= 1000; j++) {
      const u = math.journey(j / 1000)
      expect(u).toBeGreaterThanOrEqual(prior)
      expect(u - prior).toBeLessThan(0.0014)
      prior = u
    }
    expect(math.journey(0.06)).toBe(0)
    expect(math.journey(0.932)).toBe(1)
    expect(math.journey(0.18)).toBeCloseTo(1 - math.journey(0.812), 6)
  })
  it('keeps the car on the cable under every tower without a positional jump', () => {
    for (const s of [49, 98, 147]) {
      expect(math.cableLevel(s - 0.01)).toBeCloseTo(math.cableLevel(s + 0.01), 1)
      expect(math.cableLevel(s - 24.5)).toBeLessThan((math.cableLevel(s - 49) + math.cableLevel(s)) / 2)
    }
    expect(math.cableLevel(196) - math.cableLevel(0)).toBeCloseTo(71)
  })
})
it.each([
  [forest, peak],
  [peak, forest],
  [taxi, 1],
  [taxi, 58],
])('takes a single passenger from %i to %i without moving the crew', (origin, destination) => {
  const { game, s, w, t, use } = setup(6, 3)
  const q = place(origin)
  Object.assign(w.van, { x: q.x - 2, z: q.road + 2.5, yaw: Math.PI / 2, speed: 0 })
  t.syncSeats()
  const balance = s.players[1].cash ?? 0
  w.city!.votes[1] = destination
  use('visit:enter', 1)
  use('visit:counter', 1)
  use('desk:ride', 1)
  const ride = w.city!.guests![1].ride!
  expect(ride.target).toBe(destination)
  expect(ride.type).toBe(origin === taxi ? 'taxi' : 'gondola')
  expect(s.players[1].cash).toBe(balance - (origin === taxi ? cabFare(origin, destination) : 0))
  const duration = ride.end
  for (let ms = 0; ms < duration; ms += 40) {
    if (ms === 4000) expect(math.travelFraction(ride)).toBeCloseTo(ms / duration, 2)
    game.advance(game.now + 40)
  }
  expect(w.city!.guests?.[1]).toBeUndefined()
  expect(w.people[1].seat).toBeLessThan(0)
  expect(w.people[1].x).toBeCloseTo(place(destination).x)
  expect(w.people[0].seat).toBe(0)
  expect(w.step).toBe('road')
})
