import { expect, it } from 'vitest'
import { Game } from '../server/game'
import { RoomTime } from '../server/roomTime'
import { bookmark, prepareResume } from '../server/bookmark'
import { names } from '../shared/data'
import { setup } from './city-helper'

function lobby() {
  const g = new Game(38)
  g.s.night = 6
  for (const id of names.slice(0, 2)) {
    g.join(id, id)
    g.input(id, { type: 'ready' })
  }
  return g
}

it('retains a guest during a lobby refresh even if the host starts before the new tab loads', () => {
  const g = lobby()
  g.drop(names[1])
  g.advance(20_000)
  g.input(names[0], { type: 'option', value: 'quick' })
  g.input(names[0], { type: 'start' })
  expect(g.s.phase).toBe('WORLD')
  g.join('visitor', 'Watcher')
  g.input('visitor', { type: 'standin', value: names[1], epoch: g.s.epoch })
  expect(g.seat('visitor')).toBeUndefined()
  expect(g.join(names[1], 'Guest')).toBe(names[1])
  expect(g.seat(names[1])?.nick).toBe(names[1])
  expect(g.s.host).toBe(names[0])
})

it('a lobby reservation expires when the host waits, freeing the seat and old session', () => {
  const g = lobby()
  g.drop(names[1])
  g.advance(30_001)
  expect(g.seat(names[1])).toBeUndefined()
  expect(g.disconnected.size).toBe(0)
  expect(g.join('visitor', 'Watcher')).toBe(names[1])
})

it('a player who leaves on purpose during a vote frees their seat, preserving the remaining votes', () => {
  const g = lobby()
  g.input(names[0], { type: 'start' })
  const vote = { type: 'vote', epoch: g.s.epoch, value: [2] }
  g.input(names[0], vote)
  g.forget(names[1])
  expect(g.seat(names[1])).toBeUndefined()
  expect(g.s.players[1].nick).toBe('')
  expect(g.disconnected.has(names[1])).toBe(false)
  g.input(names[1], { ...vote, value: [3] })
  g.advance(200)
  expect(g.s.reveal?.winner).toBe(2)
})

it('an offline guest does not hold up a new vote and can vote next round after reconnecting', () => {
  const g = lobby()
  g.drop(names[1])
  g.input(names[0], { type: 'start' })
  g.input(names[0], { type: 'vote', epoch: g.s.epoch, value: [1] })
  g.advance(200)
  expect(g.s.reveal?.winner).toBe(1)
  expect(g.join(names[1], 'Rejoined')).toBe(names[1])
  g.advance(6000)
  expect(g.eligible).toContain(names[1])
})

it('keeps an arrested character out of a restored lobby, even when the other five seats fill up', () => {
  const { game, s } = setup()
  s.players[1].caught = 'SWAT'
  const next = new Game(123)
  expect(prepareResume(next, bookmark(game)!)).toBe(true)
  next.join('host', 'Host')
  next.input('host', { type: 'claim', value: names[1] })
  expect(next.seat('host')?.id).toBe(names[0])
  for (let n = 0; n < 4; n++) next.join('p' + n, 'Crew')
  expect(next.join('waiting', 'Watcher')).toBe('')
  next.input('waiting', { type: 'claim', value: names[1] })
  expect(next.seat('waiting')).toBeUndefined()
  expect(next.s.players[1].online).toBe(false)
})

it('only lets the current connected host lock the room, transfer the role or remove another player', () => {
  const { game: g, s } = setup(6, 3)
  g.join('watcher', 'Watching')
  const run = (key: string, type: string, value?: string, epoch = s.epoch) =>
    g.input(key, { type, value, epoch })
  run('watcher', 'lock')
  run(names[1], 'remove', names[0])
  run(names[0], 'remove', names[0])
  run(names[0], 'handoff', names[2], s.epoch - 1)
  run(names[2], 'handoff', names[1])
  expect(s.host).toBe(names[0])
  expect(s.roomLocked).toBeFalsy()
  run(names[0], 'lock')
  expect(s.roomLocked).toBe(true)
  run('watcher', 'standin', names[5])
  expect(g.seat('watcher')).toBeUndefined()
  g.drop(names[1])
  run(names[0], 'handoff', names[1])
  expect(s.host).toBe(names[0])
  expect(g.join(names[1], 'Original')).toBe(names[1])
  run(names[0], 'handoff', names[1])
  expect(s.host).toBe(names[1])
  run(names[0], 'remove', names[1])
  run(names[0], 'lock')
  expect(s.roomLocked).toBe(true)
  run(names[1], 'lock')
  expect(s.roomLocked).toBe(false)
  s.players[0].cash = 87
  run(names[1], 'remove', names[0])
  expect(g.seat(names[0])).toBeUndefined()
  expect(s.roomLocked).toBe(true)
  expect(s.players[0]).toMatchObject({ nick: '', online: false, cash: 87 })
  run(names[0], 'remove', names[1])
  run(names[0], 'handoff', names[2])
  expect(s.host).toBe(names[1])
  expect(g.join(names[0], 'Back')).toBe('')
  run(names[0], 'standin', names[0])
  expect(g.seat(names[0])).toBeUndefined()
  g.reset()
  expect(g.s.roomLocked).toBe(true)
  expect(g.seat('watcher')).toBeUndefined()
})

it('keeps solo independent of host tools and does not allow a spectator to fill a locked lobby', () => {
  const g = new Game(71)
  g.s.solo = true
  g.join('local', 'Owner')
  g.input('local', { type: 'lock', epoch: g.s.epoch })
  expect(g.s.roomLocked).toBeFalsy()
  g.s.solo = false
  for (const id of names.slice(1)) g.join(id, id)
  g.join('visitor', 'Observer')
  g.input('local', { type: 'remove', value: names[2], epoch: g.s.epoch })
  g.input('visitor', { type: 'claim', value: names[2] })
  expect(g.seat('visitor')).toBeUndefined()
  expect(g.seat(names[2])).toBeUndefined()
  expect(g.join('extra', 'Fresh')).toBe('')
  g.input('local', { type: 'lock', epoch: g.s.epoch })
  g.input('visitor', { type: 'claim', value: names[2] })
  expect(g.seat('visitor')?.id).toBe(names[2])
})

it('does not count unknown or neutral samples as active play, but recognizes a draft pick', () => {
  const time = new RoomTime()
  const { s } = setup()
  const pass = time.join('local')
  for (const sample of [
    { type: 'control', value: { seq: 1, go: 0, steer: 0, yaw: 0.3, pitch: 0.1 } },
    { type: 'control', value: { go: 'not a number', use: {} } },
    { type: 'unknown' },
  ]) time.note(sample, 0)
  expect(time.active(pass, s, 1000)).toBe(false)
  time.note({ type: 'draft', value: 1 }, 2300)
  expect(time.active(pass, s, 2700)).toBe(true)
})

it('offers an idle public host’s role to an active player, then releases a long-idle lobby slot', () => {
  const g = lobby(), time = new RoomTime()
  g.s.listed = true
  for (const id of names.slice(0, 2)) time.touch(g, id, 1000)
  time.touch(g, names[1], 85_000)
  expect(time.sweep(g, 92_000)).toEqual([])
  expect(g.s.players[0].away).toBe(true)
  expect(g.s.host).toBe(names[1])
  time.touch(g, names[0], 97_000)
  expect(g.s.players[0].away).toBeFalsy()
  expect(g.s.host).toBe(names[1])
  time.touch(g, names[1], 270_000)
  expect(time.sweep(g, 278_000)).toEqual([names[0]])
  expect(g.seat(names[0])).toBeUndefined()
  expect(g.s.roomLocked).toBeFalsy()
})

it.each([false, true])('releases a reservation only on an uninterrupted public street (listed %s)', listed => {
  const { game, t, s } = setup(3, 3), time = new RoomTime()
  s.listed = listed
  time.touch(game, names[0], 10)
  game.drop(names[2])
  game.now += 180_100
  time.touch(game, names[1], 180_200)
  t.step('race')
  expect(time.sweep(game, 180_500)).toEqual([])
  expect(game.seat(names[2])).toBeDefined()
  t.step('road')
  expect(time.sweep(game, 181_000)).toEqual(listed ? [names[0]] : [])
  expect(game.tokens.has(names[2])).toBe(!listed)
  expect(s.host).toBe(names[listed ? 1 : 0])
})

it('reserves the last socket for a returning player instead of admitting an eleventh watcher', () => {
  const { game } = setup(6, 6)
  for (let j = 0; j < 10; j++) game.join('watch' + j, 'Fan')
  game.drop(names[4])
  expect(game.canEnter()).toBe(false)
  expect(game.canEnter('other')).toBe(false)
  expect(game.canEnter(names[4])).toBe(true)
  game.s.roomLocked = true
  game.drop('watch0')
  expect(game.canEnter()).toBe(false)
  expect(game.canEnter(names[4])).toBe(true)
  game.s.roomLocked = false
  expect(game.canEnter()).toBe(true)
})
