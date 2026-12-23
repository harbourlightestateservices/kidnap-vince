import { it, expect } from 'vitest'
import { setup } from './city-helper'
import {
  emptyCareer,
  readCareer,
  recordFinish,
  progressFor,
  eligible,
  earned,
  applyPatch,
  takeSeat,
} from '../src/career'
import { names } from '../shared/data'
function night() {
  const { game, s, w } = setup()
  s.players[0].passed = true
  s.players[0].total = 17
  s.players[0].cash = 92
  s.players[0].savings = 24
  s.interrupts = 3
  s.group = true
  w.city!.placings = { 2: [0, 3, 4], 4: [0, 2, 3], 6: [3, 0, 1] }
  w.city!.done = [2, 4, 6]
  w.city!.scores = { 20: { 0: { best: 100, awarded: true, perfect: true } } }
  w.city!.album = { 2: 0, 4: 0, 6: 0 }
  game.creditMoment(0, 'rescue')
  game.creditMoment(0, 'call')
  game.recap()
  return s
}
it('makes a local career from scored nights, identical on refresh and read-only on duplicate results', () => {
  const s = night()
  const p = emptyCareer()
  const r = recordFinish(p, s, names[0], 1700000000000)
  expect(p.totals).toMatchObject({
    nights: 1,
    events: 3,
    home: 1,
    wins: 2,
    points: 17,
    top3: 3,
    groups: 1,
    calls: 1,
    rescues: 1,
  })
  expect(p.best.points).toBe(17)
  expect(earned(p)).toEqual(expect.arrayContaining(['first', 'rescue', 'album', 'streak', 'safe']))
  expect(r).toEqual(earned(p))
  expect(p.history[0]).toMatchObject({ actor: 0, points: 17, home: true, won: 2, count: 3, target: 3 })
  const copy = readCareer(JSON.stringify(p))
  expect(copy).toEqual(p)
  expect(recordFinish(copy, s, names[0])).toEqual([])
  expect(copy).toEqual(p)
  const next = night()
  expect(recordFinish(copy, next, names[0])).not.toContain('rescue')
  expect(copy.totals.nights).toBe(2)
  expect(copy.totals.wins).toBe(4)
  expect(copy.best.points).toBe(17)
  expect(progressFor(copy, 'circuit')).toBe(2)
})
it('does not award late NPC results, lessons, unscored practice, spectators or partial nights', () => {
  const s = night()
  const p = emptyCareer()
  expect(eligible(s, names[0])).toBe(true)
  for (const me of ['unknown', '', names[0]]) {
    if (me === names[0]) s.practicing = true
    recordFinish(p, s, me)
  }
  delete s.practicing
  s.lesson = { page: 3, instance: 1 }
  recordFinish(p, s, names[0])
  delete s.lesson
  s.phase = 'WORLD'
  recordFinish(p, s, names[0])
  expect(p).toEqual(emptyCareer())
  s.phase = 'RECAP'
  expect(takeSeat(p, s, names[0])).toBe('')
  s.phase = 'WORLD'
  expect(takeSeat(p, s, names[0])).toBe(names[0])
  expect(takeSeat(p, s, names[2])).toBe(names[0])
  s.phase = 'RECAP'
  expect(takeSeat(readCareer(JSON.stringify(p)), s, names[2])).toBe(names[0])
})
it('handles damaged or untrusted storage and cannot equip a locked patch', () => {
  for (const bad of [
    'broken',
    '[]',
    '{}',
    JSON.stringify({
      version: 1,
      history: [null, 2, 'x'],
      totals: { nights: -2 },
      patch: 'rescue',
      seen: 'x',
      pending: [4],
      wins: [null, 140, {}],
    }),
  ])
    expect(readCareer(bad)).toEqual(emptyCareer())
  const p = emptyCareer()
  expect(applyPatch(p, 'first')).toBe(false)
  recordFinish(p, night(), names[0])
  expect(applyPatch(p, 'first')).toBe(true)
  expect(p.patch).toBe('first')
  expect(applyPatch(p, '__proto__')).toBe(false)
  expect(applyPatch(p, '')).toBe(true)
  expect(p.patch).toBe('')
})
it('keeps a bounded recent history and a separate lifetime total without storing private details', () => {
  const p = emptyCareer()
  const s = night()
  s.players[0].nick = 'Sensitive nickname'
  for (let j = 0; j < 32; j++) {
    s.runId = 'night-id-' + j
    recordFinish(p, s, names[0])
  }
  expect(p.history.length).toBe(12)
  expect(p.totals.nights).toBe(32)
  expect(p.seen.length).toBe(32)
  expect(JSON.stringify(p)).not.toContain('Sensitive nickname')
  expect(readCareer(JSON.stringify(p))).toEqual(p)
})
