import { it, expect } from 'vitest'
import { setup } from './city-helper'
import { names } from '../shared/data'
import { action, dist } from '../shared/sim'
import { pinFor, place, bank } from '../shared/city'
import { streetFare } from '../shared/services'
import { stateFor } from '../server/festival'
import { yieldAt } from '../server/junction'
import { streets, crossRoads } from '../shared/blocks'

function split() {
  const r = setup(3, 3),
    { w, t, use, game } = r
  const outside = (id: number, i = 1) => {
    const p = w.people[i],
      q = place(id)
    if (p.seat >= 0) t.leave(i)
    Object.assign(p, { x: q.x, z: q.z - 2 * Math.sign(q.z - q.road), seat: -1, stamp: 0 })
    return p
  }
  const run = (n = 1) => {
    for (let k = 0; k < n; k++) game.advance(game.now + 40)
  }
  const view = (i: number) => stateFor(r.s, names[i], t).world!
  const request = () => {
    outside(51)
    use('visit:enter', 1)
    use('visit:counter', 1)
    use('visit:solo', 1)
    expect(view(1).festival?.kind).toBe('court')
    outside(10, 0)
    use('enterVenue', 0)
  }
  return { ...r, c: w.city!, outside, request, run, view }
}
it('makes a finished private detour or Crew GPS switch fall back to the live vote', () => {
  const { w, c, use, outside, view } = split()
  use('route:51', 1)
  use('route:10', 2)
  expect(view(1).city!.pin).toBe(51)
  expect(view(1).city!.crewPin).toBe(10)
  use('route:crew', 1)
  expect(pinFor(c, 1)).toBe(10)
  use('route:51', 1)
  outside(51)
  use('visit:enter', 1)
  expect(c.guests?.[1]?.place).toBe(51)
  use('visit:leave', 1)
  expect(pinFor(c, 1)).toBe(10)
  expect(c.votes[2]).toBe(10)
  expect(w.step).toBe('road')
})
it('charges actual distance for a curbside taxi, keeps the fleet and other players in place, ignores duplicate requests', () => {
  const { w, c, s, use, run, outside } = split()
  const p = outside(bank),
    v = { ...w.van },
    fare = streetFare(p, 51)
  expect(fare).toBeGreaterThanOrEqual(6)
  use('route:51', 1)
  use('visit:hail:51', 1)
  use('visit:hail:48', 1)
  expect(c.guests?.[1].ride).toMatchObject({ fare, target: 51 })
  expect(s.players[1].cash).toBe(45 - fare)
  expect(c.guests?.[0]).toBeUndefined()
  run(245)
  expect(dist(p, place(51))).toBeLessThan(3)
  expect(dist(w.van, v)).toBeLessThan(1)
  expect(c.guests?.[1]).toBeUndefined()
  expect(pinFor(c, 1)).toBe(0)
  expect(s.players[1].cash).toBe(45 - fare)
})
it('rejects transit exploits while seated, broke, nearby or on invalid routes', () => {
  const { c, s, use, outside } = split()
  use('visit:hail:51', 0)
  outside(bank)
  for (const n of [bank, 99, 9, -1]) use('visit:hail:' + n, 1)
  expect(s.players[1].cash).toBe(45)
  s.players[1].cash = 0
  use('visit:hail:51', 1)
  expect(s.players[1].cash).toBe(0)
  expect(c.guests?.[1]).toBeUndefined()
  expect(c.guests?.[0]).toBeUndefined()
})
it('waits for a side activity then regroups exactly once if the initiator stays at the door', () => {
  const { c, request, run, w, s, use, view } = split()
  request()
  expect(c.gather).toMatchObject({ host: 0, place: 10 })
  expect(action(w, 0, s)?.label).toBe('Cancel regroup')
  run(12)
  expect(w.step).toBe('road')
  expect(view(1).festival).toBeDefined()
  use('visit:leave', 1)
  run(2)
  expect(w.step).toBe('activity')
  expect(w.festival?.kind).toBe('poker')
  expect(c.gather).toBeUndefined()
})
it.each(['distance', 'cancel', 'timeout'])('clears a group request on %s', (why) => {
  const { w, c, run, request, game, use } = split()
  request()
  if (why === 'distance') w.people[0].x += 40
  else if (why === 'cancel') use('enterVenue', 0)
  else c.gather!.until = game.now
  run(2)
  expect(c.gather).toBeUndefined()
  use('visit:leave', 1)
  run(2)
  expect(w.step).toBe('road')
})
it('keeps one right of way when both streets have stopped at the line', () => {
  const { w } = setup()
  const k = 4,
    x = crossRoads[2],
    z = streets[k]
  const a = { x: x - 6.6, z: z + 2.82, id: 74, street: k + 1, yaw: Math.PI / 2, speed: 0, dir: 1 }
  const b = { x: x + 2.71, z: z + 6.6, id: 93, street: streets.length + 3, yaw: 0, speed: 0, dir: -1 }
  expect(yieldAt(w, a, 6, [a, b])).toBe(6)
  expect(yieldAt(w, b, 6, [a, b])).toBe(0)
})
