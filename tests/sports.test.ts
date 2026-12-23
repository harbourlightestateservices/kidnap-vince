import { describe, it, expect } from 'vitest'
import { practice } from '../shared/festival'
import sports, { type Round, type Sport } from '../shared/festival/sports'
import { climbingRoute, catchBand } from '../shared/festival/sports-rules'
import { climbContact, climbGuide, motionAge } from '../src/festival/climb-guide'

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
  it('keeps grips bolted to the wall as a second hand replaces the lead on a faster pull', () => {
    const { d, p, m, act } = fixture(61)
    const before = [0, 1].map((i) => climbContact(p, i, 1000))
    const row = climbingRoute(d.seed, 0)
    m.elapsed = Math.round(1.5 * row.period - row.start)
    act('hold:' + row.fast)
    for (let arm = 0; arm < 2; arm++) {
      const start = climbContact(p, arm, 0)
      const end = climbContact(p, arm, motionAge(p, p.wait))
      expect(start.y).toBeCloseTo(before[arm].y, 5)
      expect(end.y).toBeCloseTo(end.anchor, 5)
      expect(end.y).toBeGreaterThan(start.y + 0.5)
      for (let time = p.held; time <= p.wait; time += 10) {
        const contact = climbContact(p, arm, motionAge(p, time))
        expect([start.anchor, end.anchor]).toContain(contact.anchor)
        expect(contact.y).toBeGreaterThanOrEqual(start.y)
        expect(contact.y).toBeLessThanOrEqual(end.y + 0.00001)
        const support = climbContact(p, 1 - arm, motionAge(p, time))
        expect(Math.min(contact.arc, support.arc)).toBeLessThan(0.001)
      }
    }
  })
  it('replaces a cleared height goal with gold, summit and a final score instead of overfilling it', () => {
    const { p } = fixture(61)
    expect(climbGuide(p).goal).toBe(30)
    expect(climbGuide({ ...p, height: 30 }).goal).toBe(46)
    expect(climbGuide({ ...p, height: 46 }).goal).toBe(48)
    expect(climbGuide({ ...p, height: 48, doubles: 9 }).label).toContain('100')
    expect(climbGuide({ ...p, height: 48, doubles: 0 }).label).toContain('94')
  })
  it('keeps the steady route viable while six timed doubles can complete a 100-point ascent', () => {
    const { p, m, d, act, standings } = fixture(61)
    const take = (fast: boolean) => {
      const row = climbingRoute(d.seed, p.height)
      m.elapsed = p.wait
      if (fast) while (!catchBand(row, m.elapsed)) m.elapsed += 10
      act('hold:' + (fast ? row.fast : row.steady))
    }
    for (let n = 0; n < 30; n++) take(false)
    expect(standings()[0]).toMatchObject({ score: 60, perfect: false })
    for (let n = 0; n < 6; n++) take(true)
    for (let n = 0; n < 4; n++) take(false)
    expect(standings()[0]).toMatchObject({ score: 90, perfect: true })
    take(false)
    take(false)
    expect(m.elapsed).toBeLessThan(m.duration)
    expect(standings()[0]).toMatchObject({ score: 100, perfect: true })
    expect(standings()[0].detail).toMatch(/6 doubles/)
  })
  it('rewards the centre of a timed grip with a quicker pull and identifies an early or late attempt', () => {
    const { p, m, d, act } = fixture(61)
    const route = climbingRoute(d.seed, 0)
    function choose(phase: number) {
      m.elapsed = Math.round((phase + 1) * route.period - route.start)
      act('hold:' + route.fast)
    }
    choose(0.08)
    expect(p).toMatchObject({ feedback: 'early', height: 0, misses: 1 })
    choose(0.92)
    expect(p).toMatchObject({ feedback: 'late', height: 0, misses: 2 })
    m.elapsed = Math.round(2.5 * route.period - route.start)
    act('hold:' + route.fast)
    expect(p).toMatchObject({ feedback: 'perfect', height: 2, doubles: 1 })
    expect(p.wait - p.held).toBeLessThan(900)
    const second = climbingRoute(d.seed, 2)
    m.elapsed = p.wait - 1
    act('hold:' + second.steady)
    expect(p.height).toBe(2)
    m.elapsed = p.wait
    act('hold:' + second.steady)
    expect(p).toMatchObject({ height: 3, doubles: 1, feedback: 'steady' })
  })
  it('breaks a height tie by who reached it first, then by fewer slips, regardless of seat', () => {
    const { m, d, act, standings } = fixture(61, 3)
    const row = climbingRoute(d.seed, 0)
    act('hold:' + (3 - row.fast - row.steady), 1)
    m.elapsed = 1200
    act('hold:' + row.steady, 1)
    act('hold:' + row.steady, 2)
    m.elapsed = 1300
    act('hold:' + row.steady)
    expect(standings().map((p) => p.i)).toEqual([2, 1, 0])
  })
  it('never gives full shortcut credit for the last half metre or extra input above the summit', () => {
    const { p, m, d, act, standings } = fixture(61)
    for (let n = 0; n < 47; n++) {
      m.elapsed = p.wait
      act('hold:' + climbingRoute(d.seed, p.height).steady)
    }
    const row = climbingRoute(d.seed, p.height)
    m.elapsed = p.wait
    while (!catchBand(row, m.elapsed)) m.elapsed += 10
    act('hold:' + row.fast)
    expect(p).toMatchObject({ height: 48, doubles: 0 })
    expect(standings()[0].score).toBe(94)
    const end = { ...p }
    m.elapsed = p.wait + 120
    act('hold:' + row.fast)
    expect(p).toEqual(end)
  })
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

it('keeps a steady clear possible while making the steep pitches worth timing', () => {
  const { p, d, m, act, standings } = fixture(61)
  const times: number[] = []
  for (let n = 0; n < 48; n++) {
    if (n === 30) expect(standings()[0].score).toBe(60)
    m.elapsed = p.wait + 220
    act('hold:' + climbingRoute(d.seed, p.height).steady)
    times.push(p.wait - m.elapsed)
    if (m.elapsed >= m.duration) break
  }
  expect(standings()[0].score).toBeGreaterThanOrEqual(60)
  expect(standings()[0].score).toBeLessThan(90)
  expect(times[13]).toBeGreaterThan(times[2] + 220)
})
it('makes repeating A S D unreliable when those taps include loose holds', () => {
  const grades = Array.from({ length: 40 }, (_, id) => {
    const { m, step, act, standings } = fixture(61, 1, (21 + id) * 928673)
    const cadence = [160, 180, 200, 240, 317][id % 5]
    while (!step(cadence)) act('hold:' + ((m.elapsed / cadence) % 3))
    return standings()[0].score
  })
  expect(grades.filter((score) => score >= 60).length).toBeLessThan(10)
  expect(Math.max(...grades)).toBeLessThan(90)
})
