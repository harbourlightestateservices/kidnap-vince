import { it, expect } from 'vitest'
import { setup } from './city-helper'
import { completeEvent } from '../server/city'
import { normalVisibility } from '../shared/loadout'
import { names } from '../shared/data'
import { payPlaces } from '../server/rewards'
it('lets a diner order double as two waters and a minute of focus, within one food order', () => {
  const { s, w, use, game, t } = setup(6, 1)
  const p = w.people[0]
  p.buzz = { units: 8, spores: 6, doses: 1 }
  p.visibility = 4
  const before = normalVisibility(s, 0)
  s.sus = 70
  use('pizza:0:diner')
  expect(p.buzz?.units).toBe(6)
  expect(p.buzz?.spores).toBe(4)
  expect(p.focusUntil).toBe(game.now + 60000)
  expect(s.players[0].cash).toBe(28)
  expect(normalVisibility(s, 0)).toBe(before - 1)
  expect(s.sus).toBe(65)
  game.now += 1000
  use('pizza:0')
  expect(s.players[0].cash).toBe(28)
  w.stop = 4
  completeEvent(t)
  game.now += 2000
  use('pizza:0:diner')
  expect(p.buzz?.units).toBe(6)
  game.now += 2000
  use('pizza:1:diner')
  expect(p.buzz?.units).toBe(4)
})
it('limits a shared pizza to one per leg and people physically here', () => {
  const { s, w, use, game } = setup(6, 4)
  for (const [i, p] of w.people.entries()) Object.assign(p, { x: i === 2 ? 8 : 0, z: 0, visibility: 5 })
  const a = s.players
  s.sus = 70
  const before = a.map((_, i) => normalVisibility(s, i))
  use('pizza:0:box')
  expect(a[0].cash).toBe(21)
  expect(s.sus).toBe(63)
  expect(a.map((_, i) => before[i] - normalVisibility(s, i))).toEqual([1, 1, 0, 1, 0, 0])
  game.now += 1000
  use('pizza:0:box', 1)
  expect(a[1].cash).toBe(45)
  game.now += 1000
  use('pizza:0', 1)
  expect(a[1].cash).toBe(36)
  expect(s.sus).toBe(61)
})
it('will not charge for a useless share, unsupported price or an order beyond your means', () => {
  const { s, w, use, game } = setup(6, 1)
  w.people[0].buzz = { units: 4, spores: 0 }
  for (const [action, cash] of [
    ['pizza:0:box', 45],
    ['pizza:0:diner', 16],
    ['pizza:0:diner:0', 42],
    ['pizza:0:free', 20],
    ['pizza:1', 25],
  ] as const) {
    game.now += 300
    s.players[0].cash = cash
    use(action)
    expect(s.players[0].cash).toBe(cash)
    expect(w.city?.slices).toBeUndefined()
  }
})
it('pays for placement without funding a free late-game gadget every other round', () => {
  const { t, s, w } = setup(11, 6)
  s.order = [...names].reverse()
  payPlaces(t)
  expect(w.city?.payday).toEqual([4, 5, 6, 8, 10, 13])
  expect(s.players.map((a) => a.cash)).toEqual([49, 50, 51, 53, 55, 58])
})
