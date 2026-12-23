import { expect, it, describe } from 'vitest'
import { practice } from '../shared/festival/index.ts'
import alpine, { airTime, canMove, cue, duration } from '../shared/festival/alpine.ts'
import { clamp, flight, marker, rating, runAt, type Sport } from '../shared/festival/alpine-course.ts'

const stops: Sport[] = [53, 54, 55, 56, 57, 58, 59]
function solo(stop: Sport, seed = 73) {
  const m = practice(stop, duration, seed)
  for (const a of m.people) {
    a.active = a.i === 3
    a.bot = false
  }
  const d = alpine.init(m),
    r = runAt(stop),
    p = d.crew[3]!,
    a = m.people[3]
  function tick(ms = 50) {
    m.elapsed += ms
    return !!alpine.tick(d, m, ms / 1000)
  }
  return { m, d, r, p, a, tick }
}
function attempt(stop: Sport, mode: 'keys' | 'touch' | 'idle' | 'bot', seed = 73, dt = 40) {
  const { m, d, r, p, a, tick } = solo(stop, seed)
  a.bot = mode === 'bot'
  for (let n = 0; m.elapsed < duration; n++) {
    // A player checks their aim every ~120 ms. Keys are binary and touch
    // uses the same bounded analogue axes that the local thumbstick sends.
    if (mode !== 'idle' && !a.bot && n % Math.ceil(118 / dt) === 0) {
      const target = marker(r, d.seed, p.next)
      const axis = (v: number) => (mode === 'keys' ? Math.round(clamp(v * 2)) : clamp(v))
      const offset = (target: number, pos: number, velocity: number, top: number) =>
        axis(
          (((p.next >= r.count ? 0 : target) -
            pos -
            velocity * (stop === 57 ? 0.27 : stop === 58 ? 0.29 : 0.18)) *
            2.8) /
            top,
        )
      // Balance on the rail and flatten the wakeboard before landing.
      // The next marker only becomes the steering target after that.
      const land = stop === 54 && m.elapsed - p.jump >= airTime(r) * 0.52 && m.elapsed - p.jump < airTime(r)
      a.pad.steer =
        p.set?.slide && !p.set.caught
          ? axis(-p.set.balance * 1.65)
          : land
            ? 0
            : offset(target.x, p.x, p.vx, r.steer)
      a.pad.go = flight(r) ? offset(target.y, p.y, p.vy, r.steer * 0.66) : mode === 'keys' ? 0 : 0.31
      if (canMove(r, p, m.elapsed) && Math.abs(cue(r, d.seed, p, m.elapsed)) < 130)
        alpine.act(d, m, 3, 'move')
    }
    if (tick(dt)) break
  }
  return { p, d, r, m, rank: alpine.rank(d, m)[0] }
}

describe.each(stops)('activity %i', (stop) => {
  it('gives every entrant the same markers on a fresh seeded route', () => {
    const r = runAt(stop)
    for (const seed of [5, 999, 10025]) {
      for (let n = 0; n < r.count; n++) {
        const g = marker(r, seed, n)
        expect(g.s).toBeGreaterThan(n ? marker(r, seed, n - 1).s : 0)
        expect(g.s).toBeLessThan(r.length)
        expect(Math.abs(g.x)).toBeLessThan(r.edge)
        expect(g).toEqual(marker(r, seed, n))
        expect(g.x).not.toBe(marker(r, seed + 1, n).x)
      }
    }
  })
  it('can be completed above the outstanding threshold with discrete keys and analogue axes', () => {
    for (const mode of ['keys', 'touch'] as const) {
      for (const seed of [4, 73, 953]) {
        const { p, r, rank } = attempt(stop, mode, seed)
        expect(p.finish).toBeGreaterThan(45_000)
        expect(p.finish).toBeLessThan(duration)
        expect(p.next).toBe(r.count)
        expect(p.tricks).toBeLessThanOrEqual(p.hits)
        expect(rank.score).toBeGreaterThanOrEqual(90)
        expect(rank.score).toBeLessThanOrEqual(100)
        expect(rank.perfect).toBe(true)
        expect(rank.detail).toContain(p.points + ' pts')
        expect(rank.score).toBe(rating(r, p.points))
      }
    }
  })
  it('never rewards an idle rider with a pass', () => {
    for (const seed of [11, 92, 3483]) {
      const { p, rank } = attempt(stop, 'idle', seed, 80)
      expect(p.tricks).toBe(0)
      expect(rank.score).toBeLessThan(60)
    }
  })
  it('lets a bot take a solo run and is deterministic at the same timestep', () => {
    const a = attempt(stop, 'bot', 319),
      b = attempt(stop, 'bot', 319)
    expect(a.d).toEqual(b.d)
    expect(a.p.hits).toBeGreaterThan(0)
    expect(a.p.finish).toBeGreaterThan(0)
  })
})

it('excludes nonparticipants and late arrivals and removes a departing player', () => {
  const m = practice(55, duration)
  for (const a of m.people) a.active = a.i === 1 || a.i === 5
  const d = alpine.init(m)
  expect(d.crew.map((p) => !!p)).toEqual([false, true, false, false, false, true])
  m.people[1].active = false
  m.people[0].active = true
  m.elapsed = 3000
  alpine.tick(d, m, 0.05)
  expect(alpine.rank(d, m).map((a) => a.i)).toEqual([5])
  expect(d.crew[1]).toBeNull()
  expect(d.crew[0]).toBeNull()
  m.people[5].active = false
  expect(alpine.tick(d, m, 0.05)).toBe(true)
})
it('ignores premature, duplicate, spoofed, bot and frozen moves', () => {
  const { a, m, d, p, tick } = solo(55)
  const attempt = (cmd = 'move') => alpine.act(d, m, 3, cmd)
  m.elapsed = -4600
  const before = structuredClone(d)
  tick()
  attempt()
  expect(d).toEqual(before)
  m.elapsed = 1850
  a.locked = true
  attempt()
  a.locked = false
  a.bot = true
  attempt()
  a.bot = false
  attempt('trick 100000')
  expect(p.move).toBeLessThan(0)
  attempt()
  tick()
  attempt()
  expect(p.move).toBe(1850)
  m.elapsed = duration
  attempt()
  expect(p.move).toBe(1850)
})
it.each([54, 56] as const)('awards only a single aerial trick per jump in %i', (stop) => {
  const { d, r, m, p } = solo(stop)
  m.elapsed = 3500
  alpine.act(d, m, 3, 'move')
  expect(p.tricks).toBe(0)
  p.jump = m.elapsed
  for (let n = 0; n < airTime(r); n += 10) {
    m.elapsed = p.jump + n
    alpine.act(d, m, 3, 'move')
  }
  expect(p.tricks).toBe(1)
})
it('bounds untrusted input, keeps snapshots finite and detaches them from server state', () => {
  const { a, d, p, tick } = solo(57)
  a.pad.go = Infinity
  a.pad.steer = NaN
  for (let j = 0; j < 200; j++) tick()
  expect(p.s).toBeGreaterThan(0)
  const snap = alpine.view!(d, 3)
  expect(JSON.parse(JSON.stringify(snap))).toEqual(snap)
  snap.crew[3]!.points = 9999
  expect(p.points).not.toBe(9999)
})
it('ties break by raw points, then hits and time, independent of the viewer', () => {
  const m = practice(58, duration)
  const d = alpine.init(m)
  for (const [i, p] of d.crew.entries()) {
    p!.points = 1400
    p!.hits = 11
    p!.finish = 36500 - i * 100
  }
  d.crew[0]!.points++
  d.crew[1]!.hits++
  expect(alpine.rank(d, m).map((a) => a.i)).toEqual([0, 1, 5, 4, 3, 2])
  expect(alpine.rank(d, m)).toEqual(alpine.rank(alpine.view!(d, -1), m))
})

// The steering is identical. Only the time of the trick input changes.
function ride(stop: Sport, aim: 'mash' | 'timed' | 'loaded' | 'coast', seed = 325) {
  const { m, d, r, p, a, tick } = solo(stop, seed)
  const press = (value: string) => alpine.act(d, m, 3, value)
  let charging = false
  for (let n = 0; m.elapsed < duration; n++) {
    if (n % 4 === 0) {
      const target = marker(r, d.seed, p.next)
      const land =
        stop === 54 && m.elapsed - p.jump > airTime(r) * 0.48 && m.elapsed - p.jump < airTime(r) * 1.14
      a.pad.steer =
        p.set?.slide && !p.set.caught
          ? clamp(-p.set.balance * 1.65)
          : land
            ? 0
            : clamp(((target.x - p.x - 0.22 * p.vx) * 2.6) / r.steer)
      if (flight(r)) a.pad.go = clamp(((target.y - p.y - 0.24 * p.vy) * 2.5) / (r.steer * 0.66))
      const dt = cue(r, d.seed, p, m.elapsed)
      const tap = () => {
        if (stop <= 54) {
          press('water:down')
          press('water:up')
        } else if (stop <= 56) {
          press('charge')
          press('style:pop')
        } else press('move')
      }
      if (aim === 'mash') tap()
      if (aim === 'timed' && canMove(r, p, m.elapsed) && Math.abs(dt) < 130) tap()
      if (aim === 'loaded') {
        if (!charging && dt > 810 && dt < 1280) {
          press(stop <= 54 ? 'water:down' : 'charge')
          charging = true
        }
        if (charging && canMove(r, p, m.elapsed) && Math.abs(dt) < 135) {
          press(stop <= 54 ? 'water:up' : p.next % 2 ? 'style:heel' : 'style:kick')
          charging = false
        }
      }
    }
    if (tick(40)) break
  }
  return { p, rank: alpine.rank(d, m)[0].score }
}
it.each(stops)('reserves gold for deliberate play on the %i course with accurate steering', (stop) => {
  const seeds = [39, 111, 274, ...Array.from({ length: 8 }, (_, i) => (i + 21) * 928673)]
  for (const seed of seeds) {
    const coast = ride(stop, 'coast', seed),
      mash = ride(stop, 'mash', seed),
      timed = ride(stop, 'timed', seed)
    expect(coast.rank).toBeGreaterThanOrEqual(60)
    expect(mash.rank).toBeLessThan(90)
    expect(timed.rank).toBeGreaterThanOrEqual(90)
    expect(timed.rank).toBeGreaterThanOrEqual(mash.rank + 5)
    expect(mash.p.tricks).toBeLessThanOrEqual(mash.p.hits)
    if (stop <= 56 && stop !== 55) expect(ride(stop, 'loaded', seed).rank).toBeGreaterThanOrEqual(90)
  }
})
