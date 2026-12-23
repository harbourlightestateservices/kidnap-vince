import { expect, it } from 'vitest'
import { Game } from '../server/game'
import { beginFestival, stateFor } from '../server/festival'
import { names } from '../shared/data'
import { startActivity } from '../src/quick-activity'
import type { PokerState } from '../shared/festival/poker'
import type { PotteryState } from '../shared/festival/pottery'
import type { BrawlState } from '../shared/festival/brawl'
import type { GolfState } from '../shared/festival/golf'
import type { DiveState } from '../shared/festival/dive'
import type { BumperState } from '../shared/festival/bumper'
import { festivalControls } from './festival-controls'

function contest(stop: number) {
  const game = new Game(917)
  for (const name of names) {
    game.join(name, name)
    game.input(name, { type: 'ready' })
  }
  game.input(names[0], { type: 'option', value: 'quick' })
  game.input(names[0], { type: 'start' })
  const s = game.s,
    street = game.street!,
    w = street.w
  delete w.hunt
  delete w.chase
  w.stop = w.trip = stop
  w.join = true
  for (const q of w.people)
    Object.assign(q, { seat: -1, kart: -1, carry: -1, held: -1, inside: true, stamp: 0 })
  s.sus = 0
  expect(beginFestival(street)).toBe(true)
  return { s, w, game, street, f: w.festival! }
}

it('leaves roads, calls, rings, raids and other events to the city pilot', () => {
  const { s, w, game } = contest(11)
  const action = () => festivalControls(s, 0, 54, game.now)
  expect(action()?.seq).toBe(54)
  w.people[0].phone = { state: 'call' } as (typeof w.people)[0]['phone']
  expect(action()).toBeUndefined()
  delete w.people[0].phone
  w.people[0].ring = {} as (typeof w.people)[0]['ring']
  expect(action()).toBeUndefined()
  delete w.people[0].ring
  w.raid = {} as typeof w.raid
  expect(action()).toBeUndefined()
  delete w.raid
  w.festival!.kind = 'court'
  expect(action()).toBeUndefined()
  w.step = 'road'
  expect(action()).toBeUndefined()
})

it.each(names)('opens dock practice for %s without skipping the countdown or ejecting a starter', (name) => {
  const g = new Game(112)
  g.s.night = 6
  g.s.solo = true
  g.join('local', 'Test')
  if (name !== names[0]) g.input('local', { type: 'claim', value: name })
  expect(startActivity(g, 12)).toBe(true)
  const w = g.s.world!,
    seat = names.indexOf(name)
  const crowd = () =>
    (stateFor(g.s, name, g.street).world!.festival!.data as BrawlState).fighters.filter((p) => !p.out)
  for (let n = 0; n < 30; n++) g.advance(g.now + 40)
  expect(w.step).toBe('activity')
  expect(w.festival!.elapsed).toBeCloseTo(-3400, 0)
  expect(crowd()).toHaveLength(6)
  expect(festivalControls(g.s, seat, 1, g.now)).toMatchObject({ go: 0, steer: 0 })
  expect(festivalControls(g.s, seat, 1, g.now)?.use).toBeUndefined()
  for (let n = 0; n < 117; n++) g.advance(g.now + 40)
  expect(w.step).toBe('activity')
  expect(w.festival!.elapsed).toBeGreaterThan(1200)
  expect(crowd()).toHaveLength(6)
})

it('lets a bumper defender read the on-screen closing warning before spending a boost', () => {
  const { s, game, street, f } = contest(15)
  f.elapsed = 2180
  const d = f.data as BumperState
  Object.assign(d.cars[0], { x: 0, z: 1.6, yaw: 0, vx: 0, vz: 0 })
  Object.assign(d.cars[1], { x: 0, z: -1.6, yaw: Math.PI, vx: 0, vz: 7 })
  const input = () => festivalControls(stateFor(s, names[0], street), 0, 71, game.now)
  expect(input()?.use).toBe('fest:brace')
  d.cars[1].vz = -7
  expect(input()?.use).toBe('fest:boost')
})

it.each([10, 11, 12, 13, 14, 15])('uses public six-player inputs at stop %i', (stop) => {
  const { s, game, street, f } = contest(stop)
  let controls = 0,
    actions = 0
  const first = new Set<number>()
  for (let seq = 1; seq <= 346 && !f.results; seq++) {
    for (const [i, name] of names.entries()) {
      const publicState = stateFor(s, name, street)
      const u = festivalControls(publicState, i, seq, game.now)
      if (!u) continue
      if (!Number.isFinite(u.go + u.steer + u.yaw + u.pitch) || Math.abs(u.go) > 1 || Math.abs(u.steer) > 1)
        throw Error('Invalid controls')
      if (u.use && !u.use.startsWith('fest:')) throw Error('Wrong command channel')
      if (u.use || u.steer || u.go || u.hold) first.add(i)
      if (u.use) actions++
      controls++
      game.input(name, { type: 'control', epoch: s.epoch, value: u })
    }
    game.advance(game.now + 50)
  }
  expect(controls).toBeGreaterThan(100)
  expect(actions).toBeGreaterThan(1)
  expect(first.size).toBe(6)
  if (stop === 10) {
    const p = f.data as PokerState
    expect(p.board.length > 0 || p.handNo > 1).toBe(true)
  } else if (stop === 11) expect((f.data as PotteryState).crew.every((p) => p.made > 0)).toBe(true)
  else if (stop === 12) expect((f.data as BrawlState).fighters.some((p) => p.dealt > 0)).toBe(true)
  else if (stop === 13)
    expect((f.data as GolfState).balls.every((p) => p.card[0] && p.card[0] < 7)).toBe(true)
  else if (stop === 14) expect((f.data as DiveState).crew.some((p) => p.roll > 0 && p.passed > 0)).toBe(true)
  else expect((f.data as BumperState).cars.some((q) => q.hits > 0)).toBe(true)
})
