import { atPlaza } from './plaza'
import { it, expect } from 'vitest'
import { Game } from '../server/game'
import { names } from '../shared/data'
import { arrival } from '../shared/fleet'
import { dist, action, destination, stopX } from '../shared/sim'
import { play } from './route'
it.each([2, 3, 6, 7])('all drivers in ride %i can travel together, no roadside rescue', (ride) => {
  const g = new Game(8)
  g.s.ride = ride
  g.setup()
  g.open()
  atPlaza(g.street!)
  const t = g.street!,
    w = t.w
  t.party.end(true)
  for (let j = 0; j < 6; j++) t.sit(j, j)
  for (let trip = 0; trip < 10; trip++) {
    w.trip = w.stop = trip
    w.parked = false
    t.convoy.start()
    t.step('road')
    for (let j = 0; j < 1050 && w.step === 'road'; j++) {
      g.now += 50
      t.convoy.tick(0.05)
    }
    expect(w.parked, 'stalled trip ' + trip + ' ' + JSON.stringify(w.fleet)).toBe(true)
    for (const [j, v] of w.fleet!.entries()) expect(dist(v, arrival(w, j))).toBeLessThan(0.1)
    expect(g.s.logs.join(' ')).not.toContain('Roadside rescue')
  }
})
it.each([1, 2, 3, 4, 5, 6, 7, 8, 9])(
  'ride %i permits an actual seat interaction and a complete first trip',
  (ride) => {
    const g = new Game(8)
    g.join('a', 'a')
    g.s.ride = ride
    g.setup()
    g.open()
    const t = g.street!,
      w = t.w
    let seated = false,
      parked = false
    for (let n = 1; n < 1450 && w.step !== 'grid'; n++) {
      const u = play(g.s, 0, n)
      if (w.step === 'meet' && u.use?.startsWith('seat')) seated = true
      g.input('a', { type: 'control', epoch: g.s.epoch, value: u })
      g.advance(g.now + 50)
      if (w.step === 'park') parked = true
    }
    expect(seated, 'never found seat ' + JSON.stringify(w.people[0])).toBe(true)
    expect(parked, 'stuck on ' + w.step + JSON.stringify(w.fleet)).toBe(true)
    expect(w.step).toBe('grid')
  },
)
