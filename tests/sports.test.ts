import { describe, it, expect } from 'vitest'
import { practice } from '../shared/festival'
import sports, { type Round, type Sport } from '../shared/festival/sports'
import { climbingRoute, catchBand } from '../shared/festival/sports-rules'

const places = [61] as const
function fixture<K extends Sport>(place: K, n = 1, seed = 944) {
  const m = practice(place, sports.duration, seed)
  for (const a of m.people) {
    a.bot = false
    a.active = a.i < n
  }
  const d = sports.init(m)
  const p = d.players[0] as Extract<Round, { game: K }>
  let stopped = false
  const step = (ms: number, delta = 40) => {
    while (ms > 0 && !stopped) {
      const dt = Math.min(ms, delta)
      m.elapsed += dt
      stopped = !!sports.tick(d, m, dt * 0.001)
      ms -= dt
    }
    return stopped
  }
  const act = (cmd: string, i = 0) => sports.act(d, m, i, cmd)
  const standings = () => sports.rank(d, m)
  return { d, m, p, step, act, standings }
}
describe('Independent climbing rounds', () => {
  it('tracks only the people in this activity and drops a seat after departure', () => {
    const { m, d, step } = fixture(61, 3)
    expect(d.mask).toBe(7)
    m.people[1].active = false
    step(60)
    expect(d.mask).toBe(5)
  })
  it.each(places)('ignores locked, inactive, early and impossible commands at stop %i', (place) => {
    const { d, m, act, standings } = fixture(place, 2)
    const before = JSON.stringify(d)
    const commands = [
      'load',
      'shoot',
      'lift:0',
      'hold:2',
      'tile:17',
      'trick:1',
      'catch',
      'score:100',
      'lift:NaN',
      'tile:-1',
      'trick:9',
      'hold:3',
      '127.7',
      '',
    ]
    m.elapsed = -1
    for (const cmd of commands) act(cmd)
    m.elapsed = 1000
    m.people[1].locked = true
    for (const i of [-1, 1, 2, 6]) for (const cmd of commands) act(cmd, i)
    expect(JSON.stringify(d)).toBe(before)
    expect(standings().map((r) => r.score)).toEqual([0, 0])
  })
  it.each(places)(
    'ends on a hard clock, excludes departing players and keeps the snapshot small at %i',
    (place) => {
      const { d, m, step, standings } = fixture(place, 6)
      for (const a of m.people) a.bot = true
      step(11235)
      m.people[4].active = false
      expect(step(sports.duration - 11235)).toBe(true)
      expect(sports.duration).toBeLessThanOrEqual(54000)
      expect(JSON.stringify(d).length).toBeLessThan(2100)
      const rank = standings()
      expect(rank).toHaveLength(5)
      expect(rank.map((r) => r.i)).not.toContain(4)
      expect(rank[0].score).toBeGreaterThanOrEqual(60)
      for (const [i, r] of rank.entries()) {
        expect(Number.isInteger(r.score)).toBe(true)
        expect(r.score).toBeLessThanOrEqual(i ? rank[i - 1].score : 100)
        expect(r.perfect).toBe(r.score >= 90)
        expect(r.detail).toMatch(/\d/)
      }
    },
  )
  it('accepts a steady grip, blocks instant repeats, and gives a double step on a timed shortcut', () => {
    const { p, d, m, act, step } = fixture(61)
    const row = climbingRoute(d.seed, 0)
    act('hold:' + row.steady)
    act('hold:' + row.steady)
    expect(p.height).toBe(1)
    step(1250)
    const next = climbingRoute(d.seed, 1)
    while (!catchBand(next, m.elapsed)) step(30)
    act('hold:' + next.fast)
    expect(p.height).toBe(3)
    step(1250)
    const third = climbingRoute(d.seed, 3)
    while (catchBand(third, m.elapsed)) step(30)
    act('hold:' + third.fast)
    expect(p.height).toBe(3)
    expect(p.misses).toBe(1)
  })
})
