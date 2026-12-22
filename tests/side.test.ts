import { it, expect } from 'vitest'
import { setup } from './city-helper'
import { action } from '../shared/sim'
import { bank, hospital, market, place, restrooms } from '../shared/city'
import { atDoor, publicRoom, nearDesk, canStep } from '../shared/visits'
import { places } from '../shared/city'
import { names } from '../shared/data'
import { stateFor } from '../server/festival/index'
import { stageName } from '../shared/festival/index'

function context(k = 51, n = 3) {
  const world = setup(3, n),
    { w, t, s, game, use } = world
  const q = place(k)
  Object.assign(w.van, { x: q.x - 2, z: q.road + 2.5, yaw: Math.PI / 2, speed: 0 })
  t.syncSeats()
  const enter = (i = 0) => {
    expect(atDoor(w, i)?.id).toBe(k)
    expect(action(w, i, s)?.id).toBe('visit:enter')
    use('visit:enter', i)
    expect(w.city?.guests?.[i].place).toBe(k)
    const v = w.city!.guests![i]
    if (restrooms.includes(k)) {
      expect(v.z).toBeGreaterThan(4)
      Object.assign(v, { x: 0, z: 0.95 })
    }
    expect(nearDesk(v)).toBe('counter')
    use('visit:counter', i)
    expect(v.menu).toBe('counter')
    return v
  }
  const view = (i = 0) => stateFor(s, names[i], t).world!
  const run = (ms: number) => {
    for (let j = 0; j < ms; j += 40) game.advance(game.now + 40)
  }
  return { ...world, enter, run, view }
}

it.each(places.filter(publicRoom).map(({ id }) => [id]))(
  'walks into %i on foot, approaches all desks, and walks out',
  (k) => {
    const { w, use, enter, run, t } = context(k)
    const q = place(k)
    t.leave(0)
    Object.assign(w.people[0], { x: q.x, z: q.road + Math.sign(q.z - q.road) * 8, stamp: 0, seat: -1 })
    const v = enter()
    use('visit:close')
    for (const [x, z, yaw, desk] of [
      [-4, 0, -Math.PI / 2, 'shelf'],
      [4, -0.5, Math.PI / 2, 'back'],
      [0, 5, Math.PI, 'door'],
    ] as const) {
      expect(canStep(x, z)).toBe(true)
      Object.assign(v, { x, z, yaw })
      expect(nearDesk(v)).toBe(desk)
    }
    use('visit:door')
    run(80)
    expect(w.city!.guests?.[0]).toBeUndefined()
    expect(w.step).toBe('road')
    expect(w.people[1].seat).toBe(1)
  },
)

it('splits into independent activities, with private inputs and an unaffected street driver', () => {
  const { s, t, w, view, use, run, enter } = context(51, 4)
  const v = enter(1)
  use('visit:invite', 1)
  const id = v.session
  enter(2)
  use('visit:join:' + id, 2)
  expect(w.city!.sessions![0].members).toEqual([1, 2])
  use('visit:start', 2)
  expect(view(1).festival).toBeUndefined()
  use('visit:start', 1)
  expect(view(2).festival?.kind).toBe('court')
  expect(w.step).toBe('road')
  const to = place(53)
  Object.assign(w.van, { x: to.x - 1, z: to.road + 2.2 })
  t.syncSeats()
  use('visit:enter', 3)
  use('visit:counter', 3)
  use('visit:solo', 3)
  expect(view(3).festival?.kind).toBe('alpine')
  expect(view(1).festival?.kind).toBe('court')
  expect(view(1).stop).toBe(51)
  expect(w.festival).toBeUndefined()
  expect(view(0).festival).toBeUndefined()
  expect(stateFor(s, '', t).world!.festival).toBeUndefined()
  const x = w.van.x
  for (let j = 0; j < 35; j++) {
    t.pads[0].go = 1
    t.pads[0].time = t.now
    run(40)
  }
  expect(w.van.x).toBeGreaterThan(x)
  expect(view(1).festival?.elapsed).toBeCloseTo(-3200)
  expect(view(3).festival?.elapsed).toBeCloseTo(-3200)
  expect(w.people[1].x).toBeCloseTo(place(51).x)
  use('visit:quit', 1)
  expect(view(1).festival).toBeUndefined()
  expect(w.city!.sessions![0].host).toBe(2)
  expect(view(2).festival).toBeDefined()
  expect(w.city!.sessions).toHaveLength(2)
  use('visit:leave', 2)
  expect(w.city!.sessions).toHaveLength(1)
  expect(w.city!.done).toEqual([])
})

it.each([1, 3, 5, 7, 16, 17, 18, 19, 20, 21, 47, 49, 51, 52, 53, 54, 55, 56, 57, 58, 59, 61, 62, 63])(
  'opens a %i round and cleans it up on disconnect',
  (k) => {
    const { t, w, use, enter, view, run } = context(k)
    const v = enter(1)
    if (k === bank) {
      use('visit:close', 1)
      Object.assign(v, { x: -4, z: 0, yaw: -Math.PI / 2 })
      use('visit:shelf', 1)
    }
    use('visit:solo', 1)
    expect(view(1).festival?.kind).toBe(stageName(k))
    run(5200)
    expect(view(1).festival?.elapsed).toBeGreaterThan(0)
    expect(view(0).festival).toBeUndefined()
    t.drop(1)
    expect(view(1).festival).toBeUndefined()
    expect(w.city!.sessions).toHaveLength(0)
  },
)

it('makes bank balances and transfers authoritative and local to the appropriate desk', () => {
  const { s, use, enter } = context(bank)
  use('desk:save', 2)
  expect(s.players[2].cash).toBe(45)
  enter(1)
  use('desk:save', 1)
  use('desk:save', 1)
  expect([s.players[1].cash, s.players[1].savings]).toEqual([25, 20])
  use('desk:wire:1', 1)
  use('desk:wire:3', 1)
  expect(s.players[1].cash).toBe(25)
  use('desk:wire:2', 1)
  expect(s.players[1].cash).toBe(15)
  expect(s.players[2].cash).toBe(55)
  use('desk:withdraw', 1)
  use('desk:withdraw', 1)
  use('desk:withdraw', 1)
  expect(s.players[1].cash).toBe(35)
  expect(s.players[1].savings).toBe(0)
})

it('runs the clinic and night shift task once per person, and resolves a cash purchase at the stall', () => {
  const { s, w, t, use, enter, run } = context(hospital)
  const v = enter(1)
  t.buzz.consume(1, 30)
  expect(w.people[1].buzz?.units).toBeGreaterThan(0)
  use('desk:treat', 1)
  expect(w.people[1].buzz).toBeUndefined()
  expect(s.players[1].cash).toBe(33)
  use('visit:close', 1)
  Object.assign(v, { x: 4, z: 0, yaw: 1.57 })
  use('visit:back', 1)
  use('desk:help', 1)
  for (const n of v.errand!.pattern) {
    use('desk:tap:' + n, 1)
    run(200)
  }
  expect(s.players[1].cash).toBe(50)
  use('desk:help', 1)
  expect(v.errand).toBeUndefined()
  const other = context(market)
  other.enter()
  other.use('desk:buy:p32')
  expect(other.s.players[0].cash).toBe(43)
  expect(other.s.players[0].bag).toContain(32)
  other.use('desk:buy:p12')
  expect(other.s.players[0].cash).toBe(43)
})
it('holds a side game through a short phone reconnect without making the visit public', () => {
  const { s, game, t, w, view, use, enter, run } = context(51)
  enter(1)
  use('visit:solo', 1)
  const desk = enter(2)
  expect(desk.menu).toBe('counter')
  expect(view(1).city!.guests?.[2].menu).toBeUndefined()
  expect(view(2).city!.guests?.[2].menu).toBe('counter')
  expect(view(0).city!.guests?.[2].menu).toBeUndefined()
  expect(stateFor(s, '', t).world!.city!.guests?.[2].menu).toBeUndefined()
  const start = view(1).festival!
  game.drop(names[1])
  expect(w.city!.guests?.[1]).toBeDefined()
  run(6200)
  game.join(names[1], 'Reconnected')
  expect(view(1).festival).toBe(start)
  expect(view(1).festival!.elapsed).toBeCloseTo(1600)
  expect(view(1).step).toBe('activity')
  expect(view(0).step).toBe('road')
  expect(w.people[1].seat).toBe(-1)
  expect(t.pads[1].go).toBe(0)
})

it('releases a stale connection after 15s and immediately releases a player who leaves on purpose', () => {
  const { game, w, use, enter, run } = context(51)
  enter(1)
  use('visit:invite', 1)
  const id = w.city!.sessions![0].id
  enter(2)
  use('visit:join:' + id, 2)
  game.drop(names[1])
  run(10000)
  expect(w.city!.guests?.[1]?.session).toBe(id)
  run(5120)
  expect(w.city!.guests?.[1]).toBeUndefined()
  expect(w.city!.sessions![0].host).toBe(2)
  game.forget(names[2])
  expect(w.city!.guests?.[2]).toBeUndefined()
  expect(w.city!.sessions).toHaveLength(0)
})
