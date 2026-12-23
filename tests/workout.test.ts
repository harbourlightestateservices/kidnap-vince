import { describe, expect, it } from 'vitest'
import { practice } from '../shared/festival'
import workout, {
  activeTime,
  bell,
  flight,
  liftSide,
  target,
  throwCycle,
  wallResult,
  type Plan,
} from '../shared/festival/workout'

function session(n = 1, seed = 229) {
  const m = practice(52, workout.duration, seed)
  for (const a of m.people) {
    a.bot = false
    a.active = a.i < n
  }
  const d = workout.init(m)
  let done = false
  function step(ms: number, interval = 40) {
    while (ms > 0 && !done) {
      const dt = Math.min(interval, ms)
      ms -= dt
      m.elapsed += dt
      done = !!workout.tick(d, m, dt / 1000)
    }
    return done
  }
  const act = (command: string, i = 0) => workout.act(d, m, i, command)
  const rank = () => workout.rank(d, m)
  return { d, m, step, act, rank }
}

function choose(plan: Plan, seed = 229) {
  const r = session(1, seed)
  r.act('pick:' + plan)
  r.step(2100)
  return { ...r, p: r.d.players[0] }
}

describe('Iron Gull Gym', () => {
  it.each([
    [0, 0, 5, 'centre'],
    [-198, 0, 5, 'left'],
    [0, 199, 3, 'high'],
    [346, 0, 3, 'right'],
    [0, -347, 0, 'low'],
    [-333, 118, 0, 'left'],
  ] as const)(
    'reports the same impact error and points for a wall throw offset %i,%i',
    (dx, dy, last, side) => {
      const { act, p, d, step, m, rank } = choose('wall')
      const s = p.station!
      if (s.type !== 'wall') throw Error('Expected wall ball')
      const point = target(d.seed, d.set, m.elapsed - bell(d) + flight)
      act('wall:0:' + (point.x + dx) + ':' + (point.y + dy))
      const result = wallResult(s, d.seed, d.set)
      expect(result).toMatchObject({ points: last, side, aim: point })
      expect(result.cm).toBe(Math.round(Math.hypot(dx, dy) / 10))
      step(flight + 80)
      expect(rank()[0].score).toBe(last)
    },
  )
  it('starts the selected station straight away for a solo visitor', () => {
    const { d, step, act } = session()
    act('pick:row')
    step(40)
    expect(d.players[0]).toMatchObject({ plan: 'row', station: { type: 'row' } })
  })

  it('keeps six separate choices on the same clock and advances the circuit only', () => {
    const { d, step, act, m, rank } = session(6)
    const plans = ['box', 'bench', 'row', 'wall', 'all', 'row']
    plans.slice(0, 5).forEach((name, i) => act('pick:' + name, i))
    step(2100)
    expect(d.set).toBe(-1)
    act('pick:row', 5)
    step(40)
    expect(d.set).toBe(0)
    expect(d.players.map((p) => p.station?.type)).toEqual(['box', 'bench', 'row', 'wall', 'box', 'row'])
    act('pick:row', 1)
    m.people[5].active = false
    step(15000)
    expect(d.mask).toBe(31)
    expect(d.players.slice(0, 5).map((p) => p.station?.type)).toEqual([
      'box',
      'bench',
      'row',
      'wall',
      'bench',
    ])
    step(14000)
    expect(d.players[4].station?.type).toBe('row')
    step(14000)
    expect(d.players[4].station?.type).toBe('wall')
    expect(step(m.duration)).toBe(true)
    expect(rank().map((r) => r.score)).toEqual([0, 0, 0, 0, 0])
  })

  it('starts the default circuit after a short wait and never credits idle visitors', () => {
    const { d, step, act, m, rank } = session(2)
    act('pick:wall')
    step(10700)
    expect(d.players[0].plan).toBe('wall')
    expect(d.players[1].plan).toBe('all')
    expect(step(workout.duration - m.elapsed, 65)).toBe(true)
    expect(rank().map((r) => r.score)).toEqual([0, 0])
  })

  it('rejects commands before GO, after the bell, from locked or absent players, and invalid choices', () => {
    const { d, m, act } = session(2)
    const start = structuredClone(d)
    m.elapsed = -1
    act('pick:wall')
    m.elapsed = m.duration
    act('pick:wall')
    m.elapsed = 120
    m.people[1].locked = true
    for (const i of [-1, 1, 2, 6]) act('pick:box', i)
    for (const cmd of ['pick:', 'pick:boxing', 'pick:__proto__', '', '100', 'score:99', 'pick:row:1'])
      act(cmd)
    expect(d).toEqual(start)
  })

  it('rewards the called punches and duck, with recovery after a wrong strike', () => {
    const { act, step, p, rank } = choose('box')
    act('box:0:D')
    act('box:0:A')
    expect(p.misses).toBe(1)
    expect(rank()[0].score).toBe(0)
    step(600)
    act('box:0:A')
    act('box:0:D')
    expect(rank()[0].score).toBe(1)
    step(400)
    act('box:0:D')
    step(400)
    act('box:0:S')
    expect(rank()[0]).toMatchObject({ score: 5, perfect: false })
    expect(p.station).toMatchObject({ count: 1 })
    expect(rank()[0].detail).toMatch(/1 combo/i)
  })

  it('makes the bar fall on one arm, then counts a level lockout', () => {
    const { p, step, m, rank } = choose('bench')
    const s = p.station
    if (s?.type !== 'bench') throw Error('Expected press rack')
    m.people[0].pad.steer = 1
    step(2100)
    expect(p.misses).toBeGreaterThan(0)
    expect(s.count).toBe(0)
    for (let j = 0; j < 24 && !s.count; j++) {
      m.people[0].pad.steer = s.lean > 0 ? -1 : 1
      step(200)
    }
    expect(s.count).toBe(1)
    expect(rank()[0].score).toBe(5)
    expect(rank()[0].detail).toMatch(/1 rep/i)
  })

  it('settles the bar level when a brief lift is released', () => {
    const { p, step, m } = choose('bench')
    m.people[0].pad.steer = -1
    step(150)
    m.people[0].pad.steer = 0
    step(790)
    expect(p.station).toMatchObject({ height: 0, lean: 0, count: 0 })
    expect(p.misses).toBe(0)
  })

  it('ranks clean form above extra throws across plans, using extra work between specialists', () => {
    const { act, step, d, rank } = session(2)
    act('pick:bench')
    act('pick:wall', 1)
    step(2000)
    const [bench, wall] = d.players
    bench.points[0] = wall.points[0] = 25
    wall.extra = 15
    wall.misses = 1
    expect(rank().map((r) => r.i)).toEqual([0, 1])
    wall.misses = 0
    const cleanOrder = rank().map((r) => r.i)
    bench.extra = 16
    expect(rank().map((r) => r.i)).toEqual(cleanOrder)
    bench.plan = 'wall'
    expect(rank().map((r) => r.i)).toEqual([0, 1])
    wall.extra = 17
    expect(rank().map((r) => r.i)).toEqual([1, 0])
  })

  it('distinguishes a short tug from a full stroke and requires a return to the catch', () => {
    const { act, p, step, rank } = choose('row')
    const s = p.station
    if (s?.type !== 'row') throw Error('Expected rowing machine')
    act('row:0:pull')
    step(210)
    act('row:0:release')
    expect(s.count).toBe(0)
    expect(s.error).toBeLessThan(0)
    act('row:0:pull')
    expect(s.held).toBe(-1)
    step(850)
    act('row:0:pull')
    step(s.target)
    act('row:0:release')
    act('row:0:release')
    expect(s.count).toBe(15)
    expect(s.error).toBe(0)
    expect(rank()[0]).toMatchObject({ score: 5 })
    expect(rank()[0].detail).toContain('15 m')
    step(850)
    act('row:0:pull')
    step(500)
    act('row:0:cancel')
    expect(s.held).toBe(-1)
    expect(p.misses).toBe(1)
    act('row:0:pull')
    step(1950)
    expect(s.held).toBe(-1)
    expect(p.misses).toBe(2)
    expect(s.count).toBe(15)
    expect(s.error).toBeGreaterThan(0)
  })

  it('clears a suspended stroke on lock and rejects a stale release in the next set', () => {
    const { act, step, p, m, rank } = choose('row')
    act('row:0:pull')
    step(460)
    m.people[0].locked = true
    step(650)
    expect(p.station).toMatchObject({ held: -1 })
    m.people[0].locked = false
    step(14000)
    act('row:0:pull')
    expect(p.station).toMatchObject({ held: -1 })
    act('row:1:pull')
    step(900)
    act('row:0:release')
    expect(rank()[0].score).toBe(0)
    act('row:1:release')
    expect(rank()[0].score).toBeGreaterThan(0)
  })

  it('rejects impossible wall throws, scores after contact and never counts a rebound twice', () => {
    const { act, p, step, rank } = choose('wall')
    const before = structuredClone(p)
    for (const cmd of ['wall:0:0:NaN', 'wall:0:-4000:50', 'wall:0:0:50.1', 'wall:1:0:0', 'wall:0:0:0:1'])
      act(cmd)
    expect(p).toEqual(before)
    act('wall:0:-1100:-600')
    step(200)
    expect(p.misses).toBe(0)
    expect(rank()[0].score).toBe(0)
    step(590)
    expect(p.misses).toBe(1)
    act('wall:0:0:0')
    step(1200)
    expect(p.misses).toBe(1)
    expect(rank()[0].score).toBe(0)
  })

  it('judges the moving plate at contact, including a last-second throw, on slow and fast ticks', () => {
    for (const ms of [16, 75]) {
      const { act, d, step, m, rank } = choose('wall')
      step(720, ms)
      // Seed 229. The plate moves from (624, -139) to (213, 163) during this throw.
      act('wall:0:213:163')
      step(451, ms)
      expect(rank()[0].score).toBe(0)
      step(90, ms)
      expect(rank()[0].score).toBe(5)
      step(bell(d) + activeTime - 80 - m.elapsed, ms)
      const spot = target(d.seed, 0, activeTime - 80 + flight)
      act('wall:0:' + (spot.x + 275) + ':' + spot.y)
      step(600, ms)
      expect(rank()[0].score).toBe(8)
    }
  })

  it.each(['box', 'bench', 'row', 'wall', 'all'] as const)(
    'can score gold through real %s inputs',
    (plan) => {
      const { act, d, p, m, rank, step } = choose(plan)
      for (let j = 0; j < 1750; j++) {
        const s = p.station,
          t = m.elapsed - bell(d)
        if (s?.type !== 'bench') m.people[0].pad.steer = 0
        if (s && t > 100 && t < activeTime) {
          if (s.type === 'box' && t > s.ready + 190) act('box:' + d.set + ':' + s.cue[s.step])
          // Read the heavier end every 320ms. A fixed cadence is tested separately.
          if (s.type === 'bench' && j % 8 === 0) m.people[0].pad.steer = liftSide(s, d.set, t)
          if (s.type === 'row') {
            if (s.held < 0 && t > s.at + 900) act('row:' + d.set + ':pull')
            else if (s.held >= 0 && t >= s.held + s.target) act('row:' + d.set + ':release')
          }
          if (s.type === 'wall' && t >= s.at + throwCycle + 230) {
            const spot = target(d.seed, d.set, t + flight)
            act('wall:' + d.set + ':' + spot.x + ':' + spot.y)
          }
        }
        if (step(40)) break
      }
      expect(rank()[0].score, JSON.stringify(p)).toBeGreaterThanOrEqual(90)
      expect(rank()[0].score).toBeLessThanOrEqual(100)
      expect(rank()[0].perfect).toBe(true)
      expect(p.points.every((v) => v <= 25)).toBe(true)
    },
  )

  it('scales practice rivals through the same four exercises and ranks just the active seats', () => {
    const averages = [0, 1, 2].map((level) => {
      const { m, d, step, rank } = session(6)
      m.difficulty = level
      for (const a of m.people) a.bot = true
      step(34500, 67)
      m.people[0].active = false
      step(workout.duration, 67)
      const results = rank()
      expect(results).toHaveLength(5)
      expect(results.map((r) => r.i)).not.toContain(0)
      expect(results.map((r) => r.score)).toEqual(results.map((r) => r.score).sort((a, b) => b - a))
      expect(JSON.stringify(d).length).toBeLessThan(2600)
      return results.reduce((total, r) => total + r.score, 0) / 5
    })
    expect(averages[0]).toBeLessThan(60)
    expect(averages[1]).toBeGreaterThan(averages[0])
    expect(averages[2]).toBeGreaterThan(averages[1])
    expect(averages[2]).toBeGreaterThanOrEqual(90)
  })
})

describe('Coach cues reward player control', () => {
  const train = (plan: Plan, cycle = 0, seed = 49) => {
    const { m, d, act, p, step, rank } = choose(plan, seed)
    let last = -900,
      key = 1
    while (m.elapsed < m.duration) {
      const t = m.elapsed - bell(d),
        s = p.station
      if (s && t >= 0 && t < activeTime) {
        const move = (cmd: string) => act(plan + ':' + d.set + ':' + cmd)
        if (s.type === 'box' && (cycle ? m.elapsed >= last + cycle : t >= s.ready + 170)) {
          move(cycle ? 'ADS'[Math.floor(m.elapsed / cycle) % 3] : s.cue[s.step])
          last = m.elapsed
        }
        if (s.type === 'row') {
          if (s.held < 0) move('pull')
          else if (t - s.held >= (cycle || s.target)) move('release')
        }
        if (s.type === 'bench') {
          key = s.lean > 0.22 ? -1 : s.lean < -0.22 ? 1 : key
          m.people[0].pad.steer = cycle
            ? Math.floor((m.elapsed + (seed % cycle)) / cycle) % 2
              ? 1
              : -1
            : key
        }
      }
      if (step(40)) break
    }
    return rank()[0].score
  }
  it.each(['box', 'row', 'bench'] as const)(
    'can reach gold through the whole %s session by following the cue',
    (plan) => {
      for (const seed of [6, 113, 8742]) expect(train(plan, 0, seed)).toBeGreaterThanOrEqual(90)
    },
  )
  it.each([
    ['row', 800],
    ['row', 960],
    ['row', 1000],
    ['row', 1100],
    ['bench', 160],
    ['bench', 360],
    ['bench', 500],
    ['box', 240],
    ['box', 500],
  ] as const)('does not give gold for looping %s every %i ms without looking', (plan, cycle) => {
    const grades = [6, 113, 8742, 918].map((seed) => train(plan, cycle, seed))
    expect(Math.max(...grades)).toBeLessThan(90)
    expect(grades.reduce((s, n) => s + n, 0) / grades.length).toBeLessThan(65)
  })
  it('resets only the current boxing combo on a missed strike', () => {
    const { act, p, step, rank } = choose('box')
    const s = p.station!
    if (s.type !== 'box') throw Error()
    for (const k of 'ADS') {
      act('box:0:' + k)
      step(530)
    }
    act('box:0:' + s.cue[0])
    step(400)
    act('box:0:' + (s.cue[1] === 'A' ? 'D' : 'A'))
    expect(s.step).toBe(0)
    expect(rank()[0].score).toBe(5)
  })
})
