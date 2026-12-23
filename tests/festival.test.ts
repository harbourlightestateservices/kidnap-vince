import { it, expect } from 'vitest'
import { stateFor } from '../server/festival/index'
import { setup } from './city-helper'
import { destination } from '../shared/sim'
import { place } from '../shared/city'
import { refresh } from '../server/rewards'
import { practice } from '../shared/festival/index'
import breakGame, { type BreakState, slide, ticket } from '../shared/festival/break'

it.each([16, 17, 18, 19, 20, 21])('plays %i as an optional break and pauses for raids', (stop) => {
  const { w, t, s, game, use } = setup()
  use('route:' + stop)
  Object.assign(w.van, destination(w))
  t.syncSeats()
  use('visit:enter')
  use('visit:counter')
  use('visit:solo')
  const view = () => stateFor(s, s.players[0].id, t).world!
  expect(w.step).toBe('road')
  expect(view().step).toBe('activity')
  expect(view().festival?.kind).toBe('break')
  expect(w.city?.guests?.[0].place).toBe(stop)
  function run(ms: number) {
    for (let i = 0; i < ms; i += 40) game.advance(game.now + 40)
  }
  run(5200)
  const f = view().festival!,
    before = f.elapsed
  t.startSquad()
  expect(w.raid?.interrupted).toBe('road')
  expect(view().festival).toBeUndefined()
  run(3000)
  expect(f.elapsed).toBe(before)
  t.raid.finish()
  run(1600)
  expect(w.raid).toBeFalsy()
  expect(w.step).toBe('road')
  expect(view().step).toBe('activity')
  expect(view().festival!.elapsed).toBeGreaterThan(before)
  run(f.duration)
  expect(view().festival).toBeUndefined()
  expect(w.city?.visited).toEqual([stop])
  expect(w.city?.done).toEqual([])
  expect(['road', 'return']).toContain(w.step)
  expect(w.city?.guests?.[0].result?.rows.map((r) => r.i)).toEqual([0])
  expect(s.players[0].cash).toBe(45)
})
it('takes real inputs once per action and pays only once', () => {
  const { w, t, s, use, game } = setup()
  use('route:16')
  Object.assign(w.van, destination(w))
  t.syncSeats()
  use('visit:enter')
  use('visit:counter')
  use('visit:solo')
  const view = () => stateFor(s, s.players[0].id, t).world!
  const d = view().festival!.data as BreakState
  use('fest:' + d.pattern[0])
  expect(d.crew[0].hits).toBe(0)
  const clock = view().festival!
  for (const [n, k] of d.pattern.entries()) {
    const { start, end } = ticket(0, n, 0)
    while (clock.elapsed < start + 665 && view().festival) game.advance(game.now + 40)
    use('fest:' + k)
    use('fest:' + k)
    expect(d.crew[0].step).toBe(n)
    const aim = slide(d, n, 0).target
    while (clock.elapsed < start + (end - start) * aim && view().festival) game.advance(game.now + 40)
    use('fest:' + k)
    use('fest:' + k)
    expect(d.crew[0].step).toBe(n + 1)
  }
  expect(d.crew[0].hits).toBe(12)
  for (let i = 0; i < 600 && view().festival; i++) game.advance(game.now + 40)
  expect(s.players[0].safetyPass).toBe(true)
  expect(s.players[0].cash).toBe(52)
  t.startSquad()
  t.raid.capture(0, 'Test')
  expect(w.people[0].ring).toBeFalsy()
  expect(s.players[0].safetyPass).toBeFalsy()
  expect(w.raid?.escaped?.[0]).toBe(true)
})
it('improves break rewards for every additional perfect performance up to wiping group Sus', () => {
  let prev = 101
  for (let n = 0; n <= 6; n++) {
    const { t, s, w } = setup()
    s.sus = 100
    w.stop = w.trip = 17
    refresh(
      t,
      s.players.map((_, i) => ({ i, perfect: i < n, score: i < n ? 100 : 60, detail: '' })),
    )
    expect(s.sus).toBeLessThan(prev)
    prev = s.sus
    if (n === 6) expect(s.sus).toBe(0)
  }
})
it('can finish every challenge alone with an idle crew without causing an unearned prize', () => {
  for (let stop = 16; stop <= 21; stop++) {
    const m = practice(stop, breakGame.duration)
    m.people.forEach((a) => {
      a.active = !a.i
      a.bot = false
    })
    const d = breakGame.init(m)
    for (; m.elapsed <= breakGame.duration; m.elapsed += 40) breakGame.tick(d, m, 0.04)
    const r = breakGame.rank(d, m)
    expect(r).toHaveLength(1)
    expect(r[0].perfect, place(stop).name).toBe(false)
  }
})
