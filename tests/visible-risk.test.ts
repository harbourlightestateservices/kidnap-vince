import { it, expect } from 'vitest'
import { setup } from './city-helper'
import {
  visibility,
  visibilityDetails,
  normalVisibility,
  outfitStats,
  vehicleStats,
  supplyRelief,
} from '../shared/loadout'
import { outfitNoise } from '../shared/gear'
import { unpack } from '../server/supplies'
it('the visibility explanation accounts for every fraction, seat change, prize replacement and override', () => {
  const { s, w } = setup()
  const a = s.players[0],
    p = w.people[0]
  a.gear = [1, 3, 1, 4, 6, 3, 8]
  a.concealment = 0.75
  p.visibility = 1.5
  for (const [ride, r] of vehicleStats.entries())
    for (const [outfit, f] of outfitStats.entries())
      for (const seat of [0, -1]) {
        s.ride = ride
        s.outfit = outfit
        p.seat = seat
        const parts = visibilityDetails(s, 0)
        expect(parts).toEqual({
          base: 2,
          prizes: outfitNoise(a.gear),
          actions: 1.5,
          outfit: f.visibility,
          ride: seat < 0 ? 0 : r.visibility,
          cover: -0.75,
        })
        expect(visibility(s, 0)).toBe(
          Math.min(
            12,
            Math.max(
              0,
              Object.values(parts).reduce((a, b) => a + b, 0),
            ),
          ),
        )
      }
  p.buzz = { units: 18, spores: 18, heroUntil: 11111 }
  expect(visibility(s, 0)).toBe(12)
  expect(normalVisibility(s, 0)).toBeLessThan(12)
})
it.each(['kit', 'outfit'] as const)(
  'spreads %s uses across the night, with no duplicate or empty charge',
  (slot) => {
    const { s, t, game } = setup(6, 6)
    s.outfit = 1
    s.kit = 0
    s.sus = 0
    unpack(t, 0, slot)
    const max = slot === 'kit' ? 12 : 10
    s.sus = 90
    expect(supplyRelief(s, slot, game.now)).toEqual({ amount: max, max, seconds: 0 })
    unpack(t, 0, slot)
    unpack(t, 0, slot)
    expect(s.sus).toBe(90 - max)
    expect(supplyRelief(s, slot, game.now)).toEqual({ amount: max / 2, max, seconds: 20 })
    game.now += 10000
    unpack(t, 1, slot)
    expect(s.sus).toBe(90 - max * 1.5)
    expect(supplyRelief(s, slot, game.now).seconds).toBe(10)
    game.now += 10000
    unpack(t, 2, slot)
    expect(s.sus).toBe(90 - max * 2.5)
  },
)
it('saves pure speed powers if every affected player already has a longer boost', () => {
  const { s, w, game, t } = setup(3, 2)
  s.kit = 2
  s.outfit = 3
  w.people[0].boostUntil = game.now + 20000
  unpack(t, 0, 'kit')
  unpack(t, 0, 'outfit')
  expect(s.players[0].kitUsed).toBeFalsy()
  expect(s.players[0].outfitUsed).toBeFalsy()
  game.now += 14999
  unpack(t, 0, 'outfit')
  expect(w.people[0].boostUntil).toBe(game.now + 10000)
  expect(s.players[0].outfitUsed).toBe(true)
})
it('mascot cover sends a real decoy out for officers to investigate on foot', () => {
  const { s, w, t, game } = setup(6, 3)
  s.outfit = 7
  w.people[0].seat = -1
  t.raid.begin()
  unpack(t, 0, 'outfit')
  expect(w.people[0].hiddenUntil).toBe(game.now + 3000)
  expect(w.effects?.at(-1)).toMatchObject({ id: 27, owner: 0 })
})

import { roleDescription, riskFactors, durationText } from '../src/risk-help'
it('shows the same timed benefits and personal risk factors as the simulation', () => {
  const { s, w, game } = setup(3, 2)
  const p = w.people[0]
  s.ride = 2
  s.outfit = 1
  p.focusUntil = game.now + 11500
  p.boostUntil = game.now + 8300
  expect(durationText(s, 0, game.now)).toMatch(/Speed 9s.*Focus 12s/)
  expect(durationText(s, 0, game.now + 12000)).toBe('')
  const factors = riskFactors(s, 0, game.now)
  expect(factors.source).toContain('Ride +2')
  expect(factors.source).toContain('Outfit −1')
  expect(factors.pressure).toContain('−15%')
  p.seat = -1
  expect(riskFactors(s, 0, game.now).pressure).toContain('−8%')
  expect(riskFactors(s, 0, game.now).source).not.toContain('Ride +2')
  p.buzz = { units: 18, spores: 18, heroUntil: game.now + 3800 }
  expect(riskFactors(s, 0, game.now).source).toContain('Hero Trip')
})
it('gives the local player an honest before-use estimate during a shared cooldown', () => {
  const { s, game, t } = setup(3, 2)
  s.sus = 30
  s.kit = 0
  unpack(t, 0, 'kit')
  expect(roleDescription(s, 1, 'kit', game.now)).toContain('−6 Group Sus now')
  expect(roleDescription(s, 1, 'kit', game.now)).toContain('20s')
  expect(roleDescription(s, 0, 'kit', game.now)).toBe('Used')
  expect(roleDescription(s, 1, 'kit', game.now + 20000)).toContain('−12 Group Sus')
})
