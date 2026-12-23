import { it, expect } from 'vitest'
import { setup } from './city-helper'
import { completeEvent } from '../server/city'
import { names } from '../shared/data'
import { recapPlaces, eventRecap, makeReport } from '../shared/report'

it('remembers the actual finish and prize order independently of score, disconnections and later play', () => {
  const { w, t, s } = setup(3, 6)
  s.order = ['Vince', 'Cameron', 'Brandon']
  w.stop = 10
  completeEvent(t)
  s.order.reverse()
  completeEvent(t)
  expect(recapPlaces(w.city!, 10)).toEqual(['Vince', 'Cameron', 'Brandon'])
  w.stop = 2
  completeEvent(t)
  s.order = []
  expect(eventRecap(w.city!, 10, 0)).toBe('1 Vince   ·   2 Cameron   ·   3 Brandon')
  expect(eventRecap(w.city!, 2, 1)).toBe('1 Brandon   ·   2 Cameron   ·   3 Vince')
  const restored = JSON.parse(JSON.stringify(s))
  expect(makeReport(restored, 'Cameron').events.map((a) => [a.winner, a.rank])).toEqual([
    ['Vince', 2],
    ['Brandon', 2],
  ])
  expect(makeReport(restored, 'Dominic').events[0].rank).toBe(0)
})
it('orders nightly points, shows shared ranks and gives both leaders credit', () => {
  const { game, s } = setup()
  s.players.forEach((p, j) => {
    p.total = [8, 9, 4, 2, 9, 7][j]
    p.passed = j === 5 || j === 0
  })
  game.morning()
  game.recap()
  const before = s.players.map((a) => a.id)
  const result = makeReport(s, 'Brandon')
  expect(result.rows.map((a) => a.rank)).toEqual([1, 1, 3, 4, 5, 6])
  expect(result.rows.map((a) => a.id)).toEqual(['Dominic', 'Grant', 'Brandon', 'Vince', 'Brody', 'Cameron'])
  expect(s.awards.join(' ')).toMatch(/High Score.*Dominic.*Grant/)
  expect(s.players.map((a) => a.id)).toEqual(before)
  expect(result.passed).toBe(2)
  expect(result.outcome).toBe('Party passed!')
})
it('accepts older saves without inventing any missing event winners', () => {
  const { w, s, t } = setup()
  w.city!.done = [4]
  expect(recapPlaces(w.city!, 4)).toEqual([])
  expect(eventRecap(w.city!, 4, 1)).toBe('')
  w.stop = 12
  s.order = names.slice()
  completeEvent(t)
  expect(makeReport(s, 'Vince').events.map((a) => [a.winner, a.rank])).toEqual([
    ['', 0],
    ['Brandon', 6],
  ])
  expect(eventRecap(w.city!, 12, 5)).toBe('1 Brandon   ·   2 Dominic   ·   3 Brody   ·   You 6th')
})
it('shows caught and sent-home outcomes without adding a fake winner when nobody makes it', () => {
  const { game, s } = setup()
  s.players.forEach((p) => {
    p.caught = 'SWAT'
  })
  s.players[0].sentHome = true
  s.players[0].caught = 'With Karinna'
  game.morning()
  const result = makeReport(s, '')
  expect(s.group).toBe(false)
  expect(result.rows.every((a) => a.rank === 1)).toBe(true)
  expect(result.passed).toBe(0)
  expect(result.rows[0].result).toBe('With Karinna')
  expect(result.rows[1].result).toMatch(/SWAT/)
  expect(s.awards.join(' ')).not.toMatch(/High Score/)
  expect(result.outcome).toBe('Nobody made it home')
})
