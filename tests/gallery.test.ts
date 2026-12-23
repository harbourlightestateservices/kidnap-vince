import { it, expect } from 'vitest'
import { setup } from './city-helper'
import { names } from '../shared/data'
import { bookmark } from '../server/bookmark'
import { followed, eligibleViews } from '../shared/gallery'
it('follows the chosen active actor but never takes their controls, even after a rescue', () => {
  const { s, t } = setup(3, 4)
  expect(followed(s, 0, 3)).toBe(0)
  t.outing.lose(0, 'Street')
  expect(followed(s, 0, 3)).toBe(3)
  t.outing.lose(3, 'Street')
  expect(followed(s, 0, 3)).toBe(1)
  expect(followed(s, -1, 5)).toBe(5)
  s.players[0].caught = ''
  expect(followed(s, 0, 5)).toBe(0)
  expect(eligibleViews(s)).toEqual([0, 1, 2, 4, 5])
})
it('keeps the camera on the rescue inside jail or a live competitor after elimination', () => {
  const { s, t, w } = setup(3, 4)
  t.outing.lose(0, 'Street')
  w.jail = { members: [1, 3], leader: 3 } as any
  expect(followed(s, 0, 5)).toBe(3)
  expect(followed(s, 0, 1)).toBe(1)
  delete w.jail
  w.festival = {
    kind: 'bumper',
    data: { cars: [{ hp: 0 }, { hp: 0 }, { hp: 1 }, { hp: 2 }, { hp: 3 }, { hp: 0 }] },
  } as any
  expect(eligibleViews(s)).toEqual([2, 3, 4])
})
it('accepts a rate-limited cheer from a captured player only, without spending, outing or affecting the target', () => {
  const { game, t, s } = setup(3, 4)
  const shout = (i: number, to: number, epoch = s.epoch) =>
    game.input(names[i], { type: 'cheer', value: names[to], epoch })
  shout(0, 1)
  expect(s.cheer).toBeUndefined()
  t.outing.lose(0, 'Street')
  t.outing.lose(3, 'Street')
  shout(0, 1, s.epoch - 1)
  shout(0, 9)
  shout(0, 3)
  expect(s.cheer).toBeUndefined()
  const before = JSON.stringify([game.seed, s.sus, s.players])
  shout(0, 1)
  expect(s.cheer).toMatchObject({ from: 0, to: 1 })
  expect(JSON.stringify([game.seed, s.sus, s.players])).toEqual(before)
  expect(bookmark(game)?.state.cheer).toBeUndefined()
  shout(3, 2)
  expect(s.cheer?.to).toBe(1)
  game.now += 3600
  shout(0, 2)
  expect(game.tallies[0].cheer).toBe(1)
  shout(3, 2)
  expect(s.cheer?.to).toBe(2)
  game.now += 15000
  shout(0, 2)
  expect(game.tallies[0].cheer).toBe(2)
  game.reset()
  expect(game.s.cheer).toBeUndefined()
})
it('allows private onlookers, never anonymous public chat or unaffiliated senders', () => {
  const { game, s } = setup(3, 6)
  const shout = () => game.input('guest', { type: 'cheer', value: names[2], epoch: s.epoch })
  shout()
  expect(s.cheer).toBeUndefined()
  game.join('guest', 'Reader')
  s.listed = true
  shout()
  expect(s.cheer).toBeUndefined()
  s.listed = false
  shout()
  expect(s.cheer).toMatchObject({ to: 2, from: -1 })
})
