import { expect, it } from 'vitest'
import { Game } from '../server/game'
import { names } from '../shared/data'
import { atWheel } from '../shared/fleet'
import { action, destination, local, toward, track } from '../shared/sim'
import { atPlaza } from './plaza'

function room(humans = 1, ride = 0) {
  const game = new Game(32)
  for (const name of names.slice(0, humans)) game.join(name, name)
  game.s.ride = ride
  game.setup()
  game.open()
  const t = game.street!,
    w = t.w
  atPlaza(t)
  t.party.end(true)
  function advance(ms = 40) {
    const until = game.now + ms
    while (game.now < until) game.advance(Math.min(until, game.now + 40))
  }
  return { t, w, game, advance }
}

it('pulls a kart racer out from behind the tyres as soon as a real driver boards', () => {
  const { t, w, game, advance } = room()
  Object.assign(w.van, destination(w), { yaw: Math.PI / 2 })
  for (const i of [1, 3, 4, 5]) t.sit(i, i)
  const [driver, , brody] = w.people
  Object.assign(brody, track(3, 14.9), { finish: 32000, kart: 1 })
  t.nextLeg()
  advance(800)
  Object.assign(driver, local(w.van, -1.91, -1.01))
  driver.yaw = toward(driver, local(w.van, -1.09, -1.01))
  function interact(seq: number, use: string) {
    expect(action(w, 0, game.s)?.id).toBe(use)
    game.input('Brandon', {
      type: 'control',
      epoch: game.s.epoch,
      value: { seq, use, yaw: driver.yaw, pitch: -0.18, steer: 0, go: 0 },
    })
  }
  interact(1, 'open0')
  advance(520)
  expect(brody.seat).toBe(-1)
  interact(2, 'seat0')
  advance()
  expect(w.people.map((p) => p.seat)).toEqual([0, 1, 2, 3, 4, 5])
  expect(brody.kart).toBe(-1)
  expect(brody.z).toBeLessThan(-25)
  advance(700)
  expect(w.step).toBe('road')
  expect(w.stop).toBe(1)
  expect(game.s.logs.join(' ')).not.toContain('Late departure')
})

it.each([0, 1, 2, 3, 4, 5, 6, 7, 8])('seats only active NPCs on return from stop %i', (stop) => {
  const { game, t, w, advance } = room(2)
  w.trip = w.stop = stop
  game.s.players[5].caught = 'SWAT'
  t.nextLeg()
  t.sit(1, 0)
  w.people[3].stamp = game.now + 3000
  advance(800)
  expect(w.people.slice(2, 5).every((p) => p.seat > 0)).toBe(true)
  expect(w.people[0].seat).toBe(-1)
  expect(w.people[5].seat).toBe(-1)
  expect(w.step).toBe('return')
  t.sit(0, 1)
  advance(800)
  expect(w.step).toBe('road')
  expect(w.people[1].seat).toBe(0)
})

it.each([
  [2, 4],
  [3, 3],
  [6, 2],
  [7, 4],
])('ride %i can summon NPCs from driver seat %i after Vince joins', (ride, wheel) => {
  const { t, w, advance } = room(2, ride)
  t.sit(1, wheel)
  advance()
  expect(w.people.slice(2).every((p) => p.seat >= 0)).toBe(true)
  expect(w.people[0].seat).toBe(-1)
  expect(w.people.some((p) => p.seat === 0)).toBe(false)
  t.sit(0, 0)
  advance(800)
  expect(w.step).toBe('road')
  expect(w.people[1].seat).toBe(wheel)
  expect(new Set(w.people.map((p) => p.seat)).size).toBe(6)
})

it('leaves another wheel free for a teammate when the first vehicle has a driver', () => {
  const { t, w, advance } = room(2, 3)
  t.sit(0, 0)
  advance()
  expect(w.people.slice(2).every((p) => p.seat >= 0 && !atWheel(w, p.seat))).toBe(true)
  t.sit(1, 3)
  advance(800)
  expect(w.step).toBe('road')
  expect(w.people[1].seat).toBe(3)
})

it('keeps the walking sequence for passengers but rescues a stranded NPC before last call', () => {
  const { t, w, advance } = room()
  Object.assign(w.van, destination(w), { yaw: Math.PI / 2 })
  for (const i of [0, 1, 3, 4, 5]) t.sit(i, i === 0 ? 1 : i === 1 ? 2 : i)
  Object.assign(w.people[2], track(3, 14.9), { kart: 1 })
  t.nextLeg()
  advance(800)
  expect(w.people[2].seat).toBe(-1)
  advance(20000)
  expect(w.step).toBe('road')
  expect(w.people[2].seat).toBe(0)
  expect(w.people[0].seat).toBe(1)
})
