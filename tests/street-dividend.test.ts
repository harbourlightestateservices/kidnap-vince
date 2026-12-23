import { it, expect } from 'vitest'
import { setup } from './city-helper'
import { completeEvent } from '../server/city'
import { normalVisibility } from '../shared/loadout'

it.each([1, 2, 6])(
  'sells one slice per actual player between events, with bounded team relief for %d',
  (crew) => {
    const { w, game, s, use, t } = setup(6, crew)
    s.sus = 77
    const cash = s.players.map((p) => p.cash)
    for (let i = 0; i < crew; i++) {
      w.people[i].visibility = 4
      const before = normalVisibility(s, i)
      game.now += 150
      use('pizza:0', i)
      expect(s.players[i].cash).toBe(cash[i]! - 9)
      expect(normalVisibility(s, i)).toBe(before - 1)
      game.now += 150
      use('pizza:0', i)
      expect(s.players[i].cash).toBe(cash[i]! - 9)
    }
    expect(s.sus).toBe(77 - 5 - 2 * (crew - 1))
    w.stop = 0
    completeEvent(t)
    const current = s.players[0].cash
    game.now += 150
    use('pizza:0')
    expect(s.players[0].cash).toBe(current)
    game.now += 150
    use('pizza:1')
    expect(s.players[0].cash).toBe(current! - 9)
  },
)
it('keeps the snack budget honest and leaves zero visibility untouched', () => {
  const { game, s, w, use } = setup()
  const a = s.players[0]
  a.cash = 8
  a.concealment = 15
  s.sus = 2
  use('pizza:0')
  expect(a.cash).toBe(8)
  a.cash = 9
  for (const op of ['pizza:-1', 'pizza:6', 'pizza:0:0', 'pizza:x']) {
    game.now += 200
    use(op)
    expect(a.cash).toBe(9)
  }
  w.step = 'activity'
  game.now += 200
  use('pizza:0')
  expect(a.cash).toBe(9)
  w.step = 'road'
  game.now += 200
  use('pizza:0')
  expect(a.concealment).toBe(15)
  expect(a.cash).toBe(0)
  expect(s.sus).toBe(0)
})

import { recordDriving } from '../server/rewards'
it('counts only uninterrupted driving once per leg and does not farm the full crew benefit', () => {
  const { w, s, t } = setup(6, 6)
  s.sus = 70
  const drive = (i: number, d: number, guided = false) => {
    for (let j = 0; j < d; j++) recordDriving(t, i, 1, guided, false)
  }
  drive(0, 140)
  recordDriving(t, 0, 0.1, false, true)
  drive(0, 145)
  expect(s.sus).toBe(70)
  drive(0, 5)
  expect(s.sus).toBe(64)
  expect(s.players[0].cash).toBe(49)
  drive(0, 500)
  expect(s.sus).toBe(64)
  for (let i = 1; i < 6; i++) drive(i, 170)
  expect(s.sus).toBe(60)
  expect(s.players.every((a) => a.cash === 49)).toBe(true)
  w.stop = 0
  completeEvent(t)
  drive(1, 160, true)
  expect(s.sus).toBe(57)
  expect(s.players[1].cash).toBe(51)
})
it('does not reward a bot, a tow, a race, a raid, or an empty driver seat', () => {
  const { s, w, t } = setup()
  s.sus = 75
  for (const i of [1, -1]) for (let j = 0; j < 200; j++) recordDriving(t, i, 1, false, false)
  recordDriving(t, 0, 560, false, false)
  w.step = 'race'
  for (let j = 0; j < 200; j++) recordDriving(t, 0, 1, false, false)
  w.step = 'road'
  t.raid.begin()
  for (let j = 0; j < 200; j++) recordDriving(t, 0, 1, false, false)
  expect(s.players[0].cash).toBe(45)
  expect(s.sus).toBe(75)
})
