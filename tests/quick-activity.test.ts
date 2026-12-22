import { expect, it } from 'vitest'
import { Game } from '../server/game'
import { stateFor } from '../server/festival'
import { names } from '../shared/data'
import { isEvent } from '../shared/city'
import { choices, startActivity, practiceComplete, practiceReport } from '../src/quick-activity'

function lobby(i: number) {
  const g = new Game(85 + i)
  g.s.night = 6
  g.s.solo = true
  g.join('local', 'Guest')
  if (i !== 0) g.input('local', { type: 'claim', value: names[i] })
  return g
}

it.each(choices.flatMap((q) => q.ids))('launches practice %i for every character', (id) => {
  for (const [i, name] of names.entries()) {
    const g = lobby(i)
    expect(startActivity(g, id)).toBe(true)
    expect(g.seat('local')?.id).toEqual(name)
    const w = stateFor(g.s, name, g.street).world!
    expect(w.hunt).toBeUndefined()
    expect(w.step, name).not.toBe('road')
    if (!isEvent(id) || id >= 10) expect(w.festival?.kind, name).toBeTruthy()
    expect(w.trip, name).toEqual(id)
    expect(startActivity(g, id)).toBe(false)
  }
})
it('does not skip ahead in a joined, restored or invalid room', () => {
  const g = lobby(0)
  expect(startActivity(g, 9)).toBe(false)
  expect(startActivity(g, 999)).toBe(false)
  g.s.solo = false
  expect(startActivity(g, 0)).toBe(false)
  g.s.solo = true
  g.s.resume = { events: 1, total: 3 } as typeof g.s.resume
  expect(startActivity(g, 0)).toBe(false)
  expect(g.s.phase).toEqual('LOBBY')
})

it.each(choices.flatMap((q) => q.ids))(
  'finishes solo %i with playable results and no street interruptions',
  (id) => {
    const i = id % 6,
      g = lobby(i),
      s = g.s
    expect(startActivity(g, id)).toBe(true)
    const seat = s.players[i].id
    expect(practiceComplete(s, id, i)).toBe(false)
    for (let time = 0; time < 480000 && !practiceComplete(s, id, i); time += 75) {
      g.advance(g.now + 75)
      if (s.world?.raid) throw Error('Raid in practice')
      if (s.world?.people[i].phone?.state === 'call') throw Error('Call in practice')
    }
    const report = practiceReport(s, id, seat)
    expect(report, [id, s.phase, s.world?.step, g.now].join(' ')).toContain('Play again')
    expect(report).toContain('More activities')
    if (isEvent(id)) expect(report).toContain(seat)
    if ([51, 61, 62, 63].includes(id)) expect(report).toContain('Rating ')
    if (id === 51) expect(report).toContain('Win the match')
    if (id === 61) expect(report).toContain('Climb 15 m')
    if (id === 63) expect(report).toMatch(/Score (1800|2500|3400) pts/)
    expect(report).not.toMatch(/NaN|undefined/)
  },
  12000,
)
