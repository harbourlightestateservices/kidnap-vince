import { describe, it, expect } from 'vitest'
import { names, wear } from '../shared/data'
import { equipped, outfitNoise, prizeTip, replaces } from '../shared/gear'
import { normalVisibility } from '../shared/loadout'
import { setup } from './city-helper'
describe('prize wardrobe', () => {
  it('keeps a single fitted model per slot, while collecting every pick', () => {
    const history = [3, 15, 3, 1, 6, 26, 35, 14, 21, 30, 19]
    const active = equipped(history)
    expect(active).toHaveLength(7)
    expect(new Set(active.map((id) => wear[id].slot)).size).toBe(7)
    expect(active).toEqual([26, 6, 35, 14, 21, 30, 19])
    expect(replaces(history, 7)).toBe(26)
    expect(history.length).toBe(11)
    expect(outfitNoise(active)).toBeLessThanOrEqual(8)
    expect(outfitNoise([3, 26])).toBeLessThan(outfitNoise([3]))
  })
  it('shows the new visibility before a swap and pays once even for a replayed input', () => {
    const { game, s } = setup(11, 2),
      a = s.players[0]
    s.outfit = 0
    s.order = names.slice(0, 2)
    a.gear = [3, 24, 6]
    game.draft()
    s.hand = [26, 1]
    const current = normalVisibility(s, 0)
    const after = normalVisibility(s, 0, 26)
    expect(after).toBeLessThan(current)
    const before = a.cash!
    const request = { type: 'draft' as const, value: 26, epoch: s.epoch }
    game.input('Brandon', request)
    game.input('Brandon', request)
    expect(normalVisibility(s, 0)).toBe(after)
    expect(a.gear).toEqual([3, 24, 6, 26])
    expect(a.cash).toBe(before + prizeTip(26))
    expect(prizeTip(26)).toBeLessThan(prizeTip(3))
    expect(s.turn).toBe('Dominic')
  })
  it('offers six different prizes throughout a full night, with all forty available before repeats', () => {
    const { game, s } = setup(11, 6)
    const bag: number[] = []
    s.order = [...names]
    for (let round = 0; round < 11; round++) {
      game.prepareDraft()
      expect(new Set(s.hand).size).toBe(6)
      for (const id of s.hand) {
        game.used.add(id)
        bag.push(id)
      }
    }
    expect(new Set(bag.slice(0, 40)).size).toBe(40)
    expect(bag.length).toBe(66)
    expect(bag.every((i) => prizeTip(i) > 0)).toBe(true)
  })
})
