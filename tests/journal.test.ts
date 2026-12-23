import { it, expect } from 'vitest'
import { setup } from './city-helper'
import { Game } from '../server/game'
import { bookmark, resumeNight, readable } from '../server/bookmark'
import { honours, lineFor } from '../shared/journal'
import { names } from '../shared/data'
import { recordDriving } from '../server/rewards'

it('keeps the scorecard out of live snapshots, carries it through a saved night, and resets between nights', () => {
  const { game, s, w } = setup()
  const id = s.runId
  expect(id).toMatch(/^[a-z0-9-]{8,50}$/)
  const seed = game.seed
  game.creditMoment(2, 'rescue')
  game.creditMoment(2, 'rescue')
  game.creditMoment(-1, 'rescue')
  game.creditMoment(2, 'revive')
  expect(s.tallies).toBeUndefined()
  expect(game.seed).toBe(seed)
  const b = JSON.parse(JSON.stringify(bookmark(game)))
  expect(readable(b)).toBe(true)
  const g = new Game(321)
  resumeNight(g, b)
  g.creditMoment(2, 'rescue')
  g.recap()
  expect(g.s.runId).toBe(id)
  expect(g.s.tallies?.[2]).toMatchObject({ rescue: 3, revive: 1 })
  expect(game.s.tallies).toBeUndefined()
  g.reset()
  g.open()
  expect(g.s.runId).not.toBe(id)
  g.recap()
  expect(g.s.tallies?.[2]?.rescue).toBeUndefined()
  expect(w.city).toBeDefined()
})

it('records a real clean driving payout once and reports a capture even if later rescued', () => {
  const { game, s, t } = setup()
  for (let i = 0; i < 168; i++) recordDriving(t, 0, 1, false, false)
  t.outing.lose(0, 'Street')
  s.players[0].caught = ''
  s.players[0].passed = true
  game.recap()
  const line = lineFor(s, 0)
  expect(line).toMatchObject({ clean: 1, busted: 1, home: 1 })
  expect(honours(s).some((a) => a.who.includes(names[0]) && a.kind === 'clean')).toBe(true)
})

it('uses final placings, local records and joint winners for awards and never rewards a zero', () => {
  const { game, w, s } = setup()
  expect(honours(s)).toEqual([])
  w.city!.done = [2, 4]
  w.city!.placings = { 2: [1, 2, 0], 4: [2, 3, 4] }
  w.city!.scores = {
    20: { 1: { best: 91, awarded: true, perfect: true } },
    32: { 1: { best: 69, awarded: true, perfect: false } },
  }
  w.city!.album = { 7: 1, 8: 3 }
  for (const i of [1, 4]) game.creditMoment(i, 'call')
  game.recap()
  expect(lineFor(s, 1)).toMatchObject({ wins: 1, entered: 1, gold: 1, clears: 2, pictures: 1 })
  expect(lineFor(s, 0)).toMatchObject({ wins: 0, entered: 1 })
  expect(honours(s).find((a) => a.kind === 'call')?.who).toEqual([names[1], names[4]])
  expect(honours(s).every((a) => a.n > 0 && a.who.length > 0)).toBe(true)
})

it('loads an old save and ignores forged counts and IDs without carrying arbitrary strings into the recap', () => {
  const { game } = setup()
  const b = bookmark(game)!
  b.state.runId = 'unsuitable <br>'
  b.tallies = [{ rescue: -4, busted: Infinity, call: 3, revive: 1.5, evil: 'text' }] as any
  const g = new Game(412)
  resumeNight(g, b)
  g.recap()
  expect(g.s.runId).toMatch(/^[a-z0-9-]{8,50}$/)
  expect(g.s.tallies?.[0]).toEqual({ call: 3 })
  expect(g.s.tallies).toHaveLength(6)
})
