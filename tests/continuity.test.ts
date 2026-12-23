import { test, expect } from 'vitest'
import { HostRecovery, SceneDelivery } from '../server/continuity'
import { setup } from './city-helper'
import { metadata, readable } from '../server/bookmark'
import { names } from '../shared/data'

test('a host who disconnects mid-raid passes the last playable save to the next phone', () => {
  const { game, t, s } = setup(11, 3)
  const saves = new HostRecovery()
  const before = saves.take(game)!
  expect(readable(before)).toBe(true)
  const oldCash = s.players[1].cash
  t.raid.begin()
  s.players[1].cash = 0
  game.drop(names[0])
  expect(s.host).toBe(names[1])
  const recovery = saves.take(game)!
  expect(recovery).toBeDefined()
  expect(readable(recovery)).toBe(true)
  expect(metadata(recovery).character).toBe(names[1])
  expect(recovery.state.players[1].cash).toBe(oldCash)
  expect(recovery.state.world?.raid).toBeFalsy()
  expect(recovery.state.players.some((p) => p.nick || p.online)).toBe(false)
  expect(before.state.host).toBe(names[0])
  expect(saves.take(game)).toBeUndefined()
  saves.reconnected()
  expect(saves.take(game)?.state.host).toBe(names[1])
  saves.reset()
  expect(saves.take(game)).toBeUndefined()
})
test('an empty socket can still have a full browser queue. Resume with only the latest picture', () => {
  const q = new SceneDelivery()
  q.open('phone')
  for (let i = 1; i <= 3; i++) {
    expect(q.send('phone', true, 0)).toBe(true)
    expect(q.issue('phone')).toBe(i)
  }
  for (let i = 0; i < 500; i++) {
    expect(q.send('phone', true, 0)).toBe(false)
    expect(q.send('desktop', true, 0)).toBe(true)
    expect(q.issue('desktop')).toBeUndefined()
  }
  for (const invalid of [-1, 0, 4, 1000, 1.2, '2', NaN, null]) {
    q.received('phone', invalid)
    expect(q.send('phone', false, 0)).toBe(false)
  }
  q.received('phone', 3)
  expect(q.send('phone', false, 0)).toBe(true)
  expect(q.issue('phone')).toBe(4)
  expect(q.send('phone', false, 0)).toBe(false)
  q.received('phone', 1)
  expect(q.send('phone', true)).toBe(true)
  q.issue('phone')
  q.issue('phone')
  q.received('phone', 3)
  expect(q.send('phone', true, 0)).toBe(false)
  q.left('phone')
  expect(q.send('phone', false)).toBe(false)
  expect(q.issue('phone')).toBeUndefined()
})
test('suppress out-of-date pictures on a single congested phone, then refresh even when the scene is stationary', () => {
  const q = new SceneDelivery()
  expect(q.send('slow', true, 150000)).toBe(false)
  expect(q.send('fast', true, 0)).toBe(true)
  expect(q.send('fast', false, 0)).toBe(false)
  expect(q.send('slow', false, 100000)).toBe(false)
  expect(q.send('slow', false, 0)).toBe(true)
  expect(q.send('slow', false, 0)).toBe(false)
  expect(q.send('slow', true, 1000000)).toBe(false)
  q.left('slow')
  expect(q.send('slow', false, 0)).toBe(false)
})
test('cannot recover a prior match through a rematch', () => {
  const { game, s } = setup(3, 2)
  const saves = new HostRecovery()
  expect(saves.take(game)).toBeDefined()
  s.phase = 'LOBBY'
  saves.reset()
  game.drop(names[0])
  expect(saves.take(game)).toBeUndefined()
})

test('distinguishes a stalled decoder from a slow connection or a legacy spectator', () => {
  const q = new SceneDelivery()
  q.open('phone', 500)
  for (let j = 0; j < 3; j++) q.issue('phone')
  expect(q.stalled('phone', 10_500)).toBe(false)
  expect(q.stalled('legacy', 21_000)).toBe(false)
  expect(q.received('phone', 4, 20_000)).toBe(false)
  expect(q.stalled('phone', 21_000)).toBe(true)
  expect(q.received('phone', 2, 21_000)).toBe(true)
  expect(q.stalled('phone', 21_500)).toBe(false)
  q.issue('phone')
  q.issue('phone')
  expect(q.received('phone', 2, 41_000)).toBe(false)
  expect(q.stalled('phone', 41_100)).toBe(true)
  q.left('phone')
  expect(q.stalled('phone', 60_000)).toBe(false)
})
