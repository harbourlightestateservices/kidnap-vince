import { describe, expect, it } from 'vitest'
import golf, {
  clock,
  canPutt,
  complete,
  courses,
  cupRadius,
  holeLimit,
  moving,
  preview,
  putt,
  strokeLimit,
  sum,
  type GolfState,
  type Point,
} from '../shared/festival/golf.ts'
import { practice } from '../shared/festival/index.ts'

function setup(count = 1, seed = 37, skill = 1) {
  const m = practice(13, golf.duration, seed)
  m.difficulty = skill
  m.people.forEach((p, i) => {
    p.active = i < count
    p.bot = false
  })
  let d = golf.init(m)
  const tick = (ms = 50) => {
    m.elapsed += ms
    return golf.tick(d, m, ms / 1000)
  }
  const wait = (ms: number, step = 50) => {
    for (let n = 0; n < ms; n += step) tick(Math.min(ms - n, step))
  }
  const all = () => {
    while (m.elapsed < m.duration) if (tick()) return golf.rank(d, m)
    throw Error('Tournament did not finish before time')
  }
  const replay = () => {
    d = JSON.parse(JSON.stringify(d)) as GolfState
    return d
  }
  const fire = (a = 0, p = 0.52, i = 0) => golf.act(d, m, i, putt(d, i, a, p))
  return { m, d, tick, wait, all, fire, replay }
}
const sober = { edge: 0, impairment: 0 }

describe('Mini Golf Quest', () => {
  it('draws mirror-image curved putts with an identical straight default and quantized moves', () => {
    const { d } = setup()
    const line = (spin: -1 | 0 | 1) => preview(courses[0], [0, 1.13], 0, 0.34, 0, sober, true, spin)
    expect(line(0)).toEqual(preview(courses[0], [0, 1.13], 0, 0.34, 0, sober))
    const left = line(-1),
      right = line(1)
    expect(left.end[0]).toBeLessThan(-0.38)
    expect(right.end[0]).toBeCloseTo(-left.end[0], 6)
    expect(right.end[1]).toBeCloseTo(left.end[1], 6)
    expect(right.end[1]).toBeLessThan(line(0).end[1])
    expect(putt(d, 0, 0, 0.34)).toBe('putt 0 0 0 340')
    expect(putt(d, 0, 0, 0.34, -1)).toBe('putt 0 0 0 340 -1')
  })

  it('rejects invalid spin, spends it through cushions and matches a restored shot', () => {
    const { d, m, replay, tick } = setup(2)
    for (const spin of ['3', '-2', '1.7', '0', ' 1', 'left', '1 1'])
      golf.act(d, m, 0, 'putt 0 0 10900 460 ' + spin)
    expect(d.balls[0].shots).toBe(0)
    const at: Point = [d.balls[0].x, d.balls[0].y]
    const bank = preview(courses[0], at, 1.09, 0.46, 0, sober, true, -1)
    expect(bank.banks).toBeGreaterThan(0)
    golf.act(d, m, 0, putt(d, 0, 1.09, 0.46, -1))
    expect(d.balls[0].shots).toBe(1)
    tick(115)
    const copy = replay()
    for (let i = 0; moving(copy.balls[0]) && i < 120; i++) tick([50, 38, 76][i % 3])
    expect(copy.balls[0].x).toBeCloseTo(bank.end[0], 5)
    expect(copy.balls[0].y).toBeCloseTo(bank.end[1], 5)
    expect(copy.balls[0].spin).toBeUndefined()
    expect(copy.balls[0].banks).toBe(bank.banks)
  })

  it('a skimming shot skips the lip while a centre putt at the same speed drops', () => {
    const puttFrom = (x: number) => preview(courses[0], [x, 10.1], 0, 0.196, 0, sober)
    expect(puttFrom(0).result).toBe('cup')
    const graze = puttFrom(0.475)
    expect(graze.hit).toBe('lip')
    expect(graze.result).toBe('rest')
    expect(graze.end[0]).toBeGreaterThan(0.5)
    expect(puttFrom(-0.475).end[0]).toBeCloseTo(-graze.end[0], 5)
    expect(preview(courses[0], [0.475, 10.1], 0, 0.125, 0, sober).result).toBe('cup')
  })

  it('timestamps the cup on the physics slice for fair tie breaks across network rates', () => {
    const result = (ms: number) => {
      const { d, fire, tick } = setup()
      fire()
      while (moving(d.balls[0])) tick(ms)
      return [d.balls[0].ms, d.balls[0].hitAt]
    }
    expect(result(83)).toEqual(result(17))
    expect(result(50)).toEqual(result(10))
  })

  it('detaches drop locations and scorecards in a spectator snapshot', () => {
    const { d } = setup()
    d.balls[0].spray = [1, 2]
    const b = golf.view!(d, -1).balls[0]
    b.card.push(7)
    b.spray![1] = -25
    expect(d.balls[0].card).toEqual([])
    expect(d.balls[0].spray).toEqual([1, 2])
  })

  it('provides nine different playable greens with distinct fairways', () => {
    expect(courses).toHaveLength(9)
    expect(new Set(courses.map((c) => c.name)).size).toBe(9)
    expect(new Set(courses.map((c) => JSON.stringify(c.lane))).size).toBe(9)
    for (const c of courses) {
      expect(c.lane[0][0]).toBe(0)
      expect(c.rails).toHaveLength(c.lane.length * 2)
      expect(c.rails.every((r) => r.sq > 0)).toBe(true)
      const [x, y] = c.cup
      expect(preview(c, [x, y - 1], 0, 0.075, 0, sober).result).toBe('cup')
    }
  })

  it('allows multiple simultaneous shots and ignores their mutual collisions', () => {
    const { d, m, fire, wait } = setup(6)
    expect(new Set(d.balls.map((b) => b.x)).size).toBe(6)
    for (let i = 0; i < 6; i++) {
      const b = d.balls[i]
      fire(Math.atan2(-b.x, 12.5 - b.y), 0.53, i)
    }
    expect(d.balls.every(moving)).toBe(true)
    wait(1920, 32)
    expect(d.balls.every((b) => b.card[0] === 1)).toBe(true)
    expect(d.next).toBeGreaterThan(m.elapsed)
    wait(2000)
    expect(d.hole).toBe(1)
    expect(d.balls.every((b) => !b.shots && b.card.length === 1)).toBe(true)
  })

  it('rejects invalid, stale and duplicate commands and enforces control locks', () => {
    const { d, m, fire, wait } = setup(2)
    const b = d.balls[0]
    for (const bad of [
      'cup',
      'putt',
      'putt 0 0 NaN 100',
      'putt 0 0 0 1001',
      'putt 0 0 0 9',
      'putt 0 0 31500 840',
      'putt 0 0 -500 456 extra',
      'putt 1 0 0 500',
      'putt 0 1 0 500',
    ]) {
      golf.act(d, m, 0, bad)
    }
    m.people[0].locked = true
    fire()
    m.people[0].locked = false
    m.people[0].bot = true
    fire()
    m.people[0].bot = false
    fire(0, 0.45, 4)
    expect(b.shots).toBe(0)
    expect(d.balls[4].shots).toBe(0)
    const valid = putt(d, 0, 0.23, 0.23)
    golf.act(d, m, 0, valid)
    fire()
    expect(b.shots).toBe(1)
    wait(2500)
    expect(canPutt(d, b, m.elapsed)).toBe(true)
    golf.act(d, m, 0, valid)
    expect(b.shots).toBe(1)
    fire()
    expect(b.shots).toBe(2)
  })

  it('matches the preview through every obstacle at variable server cadence', () => {
    for (const [n, c] of courses.entries()) {
      for (const [a, p] of [
        [0, 0.71],
        [0.465, 0.96],
        [-0.27, 0.82],
      ]) {
        const { m, d, fire, tick } = setup()
        d.hole = n
        const b = d.balls[0],
          origin: Point = [c.tee, 1.13]
        b.card = Array(n).fill(2)
        b.x = origin[0]
        b.y = origin[1]
        const shot = preview(c, origin, a, p, clock(d, m.elapsed), sober)
        fire(a, p)
        for (let j = 0; moving(b) && j < 140; j++) tick([41, 57, 36, 67][j % 4])
        expect(moving(b), c.name).toBe(false)
        const [x, y] = shot.result === 'splash' ? origin : shot.end
        expect(b.x, c.name).toBeCloseTo(x, 5)
        expect(b.y, c.name).toBeCloseTo(y, 5)
        expect(complete(d, b)).toBe(shot.result === 'cup')
      }
    }
  })

  it('keeps random bank shots and spring rebounds inside the painted course', () => {
    const rng = practice(13, golf.duration, 2047).random
    for (const c of courses) {
      let at: Point = [c.tee, 1.13]
      for (let j = 0; j < 20; j++) {
        const roll = preview(c, at, rng() * Math.PI * 2 - Math.PI, 0.3 + 0.7 * rng(), rng() * 21, sober)
        const inside = roll.path.every(([x, y]) => {
          const section = c.lane.findIndex(([t]) => t >= y)
          if (section < 1) return false
          const [a, l0, r0] = c.lane[section - 1],
            [b, l1, r1] = c.lane[section]
          const t = (y - a) / (b - a)
          return x >= l0 + t * (l1 - l0) && x <= r0 + t * (r1 - r0)
        })
        expect(inside, c.name).toBe(true)
        at = roll.result === 'rest' ? roll.end : [c.tee, 1.13]
      }
    }
  })

  it('banks off cushions, drags in sand and accelerates through jets', () => {
    const bank = preview(courses[0], [0, 2.8], Math.PI / 2, 0.36, 0, sober)
    expect(bank.hit).toBe('rail')
    expect(bank.end[0]).toBeLessThan(0.1)
    const slow = preview(courses[2], [0.9, 5.2], 0, 0.25, 0, sober)
    const fast = preview(courses[2], [-2, 5.2], 0, 0.25, 0, sober)
    expect(slow.hit).toBe('sand')
    expect(fast.end[1] - slow.end[1]).toBeGreaterThan(4)
  })

  it('returns a splash to the last lie, charging just the putt', () => {
    const { m, d, fire, wait } = setup()
    d.hole = 4
    d.phase = 0
    const b = d.balls[0]
    b.card = [2, 2, 2, 2]
    b.x = -2.5
    b.y = 5.6
    fire(0, 0.52)
    wait(500)
    expect([b.x, b.y, b.shots, b.hit]).toEqual([-2.5, 5.6, 1, 'splash'])
    expect(b.spray?.[1]).toBeGreaterThanOrEqual(courses[4].canal![0])
    expect(canPutt(d, b, m.elapsed)).toBe(false)
    wait(550)
    expect(canPutt(d, b, m.elapsed)).toBe(true)
  })

  it('teleports into a short putt at the Narrows and curves around the eddy', () => {
    const tunnel = preview(courses[6], [-2.72, 1.13], 0, 0.24, 0, sober)
    expect(tunnel.hit).toBe('tunnel')
    expect(tunnel.end[1]).toBeGreaterThan(14)
    expect(tunnel.result).toBe('rest')
    expect(preview(courses[6], [-2.72, 1.13], 0, 0.36, 0, sober).result).toBe('cup')
    const eddy = preview(courses[7], [0.2, 6], 0, 0.33, 0, sober)
    expect(eddy.hit).toBe('eddy')
    expect(Math.abs(eddy.end[0] - 0.2)).toBeGreaterThan(0.25)
  })

  it('gives a modest cup tolerance bonus and a measurable intoxication penalty', () => {
    const boosted = { edge: 1, impairment: 0 },
      dizzy = { edge: -1, impairment: 1 }
    expect(cupRadius(boosted) - cupRadius(dizzy)).toBeLessThan(0.2)
    const line = (p: typeof sober) => preview(courses[0], [0.5, 10.1], 0, 0.141, 0, p)
    expect(line(boosted).result).toBe('cup')
    expect(line(dizzy).result).toBe('rest')
  })

  it('counts putts struck before the horn while blocking late injections', () => {
    const { d, m, fire, wait } = setup(2)
    m.elapsed = holeLimit - 30
    d.balls[0].x = 0
    fire()
    wait(50)
    fire(0, 0.5, 1)
    expect(d.balls[1].shots).toBe(0)
    expect(d.balls[1].card).toEqual([7])
    expect(d.balls[0].card).toEqual([])
    wait(1750)
    expect(d.balls[0].card).toEqual([1])
  })

  it('picks up the ball after six strokes, scoring seven and locking the lie', () => {
    const { d, m, fire, wait } = setup()
    for (let n = 0; n < strokeLimit; n++) {
      fire(0.1, 0.01)
      wait(600)
    }
    const b = d.balls[0]
    expect(b.shots).toBe(6)
    expect(b.card).toEqual([7])
    expect(canPutt(d, b, m.elapsed)).toBe(false)
    expect(d.next).toBeGreaterThan(m.elapsed)
  })

  it('stays still during interruption, survives hydration and omits simulation-only data from updates', () => {
    const { m, d, tick, wait, fire, replay } = setup(6)
    for (let i = 0; i < 6; i++) fire(i * 0.05, 0.58, i)
    wait(275)
    const before = JSON.stringify(d)
    for (let i = 0; i < 20; i++) tick(0)
    expect(JSON.stringify(d)).toBe(before)
    const view = golf.view!(d, -1)
    expect(view.balls[0].from).toBeUndefined()
    expect(d.balls[0].from).toBeDefined()
    expect(JSON.stringify(view).length).toBeLessThan(1450)
    const copy = replay()
    wait(1000)
    expect(m.elapsed).toBe(1275)
    expect(copy.balls[0].y).toBeGreaterThan(d.balls[0].y)
  })

  it('hands a disconnected player to a bot and drops eliminated players from progress and results', () => {
    const { m, d, fire, wait, all } = setup(3, 91)
    fire(0.3, 0.24)
    wait(1400)
    m.people[1].active = m.people[2].active = false
    m.people[0].bot = true
    const r = all()
    expect(r.map((v) => v.i)).toEqual([0])
    expect(d.balls[0].card).toHaveLength(9)
    expect(sum(d.balls[0].card)).toBeLessThan(48)
    expect(d.balls[1].card).toEqual([])
  })

  it('finishes idle tables before the hard cap and breaks all ties in seeded tee order', () => {
    const { d, m, all } = setup(6, 1971)
    const ranks = all()
    expect(ranks.map((v) => v.score)).toEqual(Array(6).fill(63))
    expect(ranks.map((v) => v.i)).toEqual(Array.from({ length: 6 }, (_, i) => (d.draw + i) % 6))
    expect(m.elapsed).toBeLessThan(golf.duration)
    expect(golf.rank(d, m)).toEqual(ranks)
  })

  it('sorts by fewest strokes, completed cups, aces, then lower accumulated time', () => {
    const { d, m } = setup(5)
    const cards = [
      [1, 1, 7, 2, 2, 2, 2, 2, 2],
      [1, 3, 3, 3, 3, 2, 2, 2, 2],
      [1, 3, 3, 3, 3, 2, 2, 2, 2],
      [3, 3, 3, 2, 2, 2, 2, 2, 2],
      [4, 2, 2, 2, 2, 2, 2, 2, 2],
    ]
    cards.forEach((card, i) => {
      d.balls[i].card = card
      d.balls[i].ms = 5000 - i * 500
    })
    const ranks = golf.rank(d, m)
    expect(ranks.map((v) => v.i)).toEqual([4, 2, 1, 3, 0])
    expect(ranks.map((v) => v.score)).toEqual([20, 21, 21, 21, 21])
  })

  it('plays all nine holes on every difficulty, with a reproducible advantage for experienced bots', () => {
    const scores = [0, 1, 2].map((difficulty) => {
      const { d, m, all } = setup(6, 9733, difficulty)
      m.people.forEach((p) => (p.bot = true))
      const ranks = all()
      expect(ranks).toHaveLength(6)
      expect(d.balls.every((b) => b.card.length === 9)).toBe(true)
      expect(d.balls.every((b) => b.card.every((s) => s >= 1 && s <= 7))).toBe(true)
      return sum(ranks.map((r) => r.score))
    })
    expect(scores[0]).toBeGreaterThan(scores[2])
    expect(scores[1]).toBeGreaterThan(scores[2])
  })
})
