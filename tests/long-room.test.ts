import { it, expect } from 'vitest'
import { setup } from './city-helper'
import { names } from '../shared/data'
import { RoomTime } from '../server/roomTime'

it('keeps another player’s reserved seat when someone drops into an ongoing night', () => {
  const { game, s, w } = setup(11, 2)
  game.drop(names[1])
  expect(game.join('late', 'McBoatface')).toBe('')
  const join = (id: string) => game.input('late', { type: 'standin', value: id, epoch: s.epoch })
  join(names[1])
  expect(game.seat('late')).toBeUndefined()
  s.players[2].cash = 83
  const before = w.people[2].seat
  join(names[2])
  expect(game.seat('late')?.id).toBe(names[2])
  expect(game.seat('late')?.cash).toBe(83)
  expect(w.people[2].seat).toBe(before)
  expect(game.waiting.has('late')).toBe(false)
  expect(game.join(names[1], 'Back')).toBe(names[1])
  expect(s.host).toBe(names[0])
  expect(game.tokens.size).toBe(3)
})
it('does not give out a character during a raid or to two spectators at once', () => {
  const { game, s, t, w } = setup(3)
  game.join('other', 'GP')
  game.join('second', 'FB')
  const claim = (k: string) => game.input(k, { type: 'standin', value: names[4], epoch: s.epoch })
  t.raid.begin()
  claim('other')
  expect(game.seat('other')).toBeUndefined()
  t.raid.finish()
  const end = w.limit + 50
  while (game.now < end) game.advance(Math.min(end, game.now + 40))
  claim('other')
  claim('second')
  expect(game.seat('other')?.id).toBe(names[4])
  expect(game.seat('second')).toBeUndefined()
})
it('stops renewing empty rooms and ignores standby control packets', () => {
  const { s } = setup(11)
  const time = new RoomTime()
  const pass = time.join('owner')
  time.note({ type: 'control', value: { steer: 0, go: 0, hold: false, use: '' } }, 1000)
  expect(time.active(pass, s, 1500)).toBe(false)
  time.note({ type: 'control', value: { steer: 0, go: 1 } }, 2000)
  expect(time.active(pass, s, 3000)).toBe(true)
  expect(time.active(pass, s, 9 * 60_000)).toBe(false)
  expect(time.active('x'.repeat(48), s, 3000)).toBe(false)
  time.leave('owner')
  expect(time.active(pass, s, 3000)).toBe(false)
})
it('rejects renewal while idle in lobby or at the recap', () => {
  const { s } = setup(6)
  const time = new RoomTime()
  const pass = time.join('host')
  time.note({ type: 'control', value: { use: 'jump' } }, 2200)
  s.phase = 'LOBBY'
  expect(time.active(pass, s, 2300)).toBe(false)
  s.phase = 'RECAP'
  expect(time.active(pass, s, 2400)).toBe(false)
})
