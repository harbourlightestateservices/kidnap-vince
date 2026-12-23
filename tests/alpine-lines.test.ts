import { describe, expect, it } from 'vitest'
import { practice } from '../shared/festival/index'
import alpine, { duration } from '../shared/festival/alpine'
import { altitude, fork, marker, proBonus, runAt, type Sport } from '../shared/festival/alpine-course'
import { fjordFloor } from '../src/festival/alpine-land'

function stage(stop: Sport, seed = 40, players = 1) {
  const r = runAt(stop),
    m = practice(stop, duration, seed)
  for (const a of m.people) {
    a.active = a.i < players
    a.bot = false
  }
  const d = alpine.init(m),
    p = d.crew[0]!,
    a = m.people[0]
  m.elapsed = 5000
  const advance = (ms: number, interval = 40) => {
    while (ms > 0) {
      const dt = Math.min(interval, ms)
      m.elapsed += dt
      alpine.tick(d, m, dt / 1000)
      ms -= dt
    }
  }
  const aim = (index: number, seconds: number) => {
    const q = marker(r, d.seed, index)
    Object.assign(p, { s: q.s - seconds * r.pace, x: q.x, y: q.y, speed: r.pace, next: index })
    return q
  }
  const act = (cmd: string) => alpine.act(d, m, 0, cmd)
  return { r, d, p, m, a, advance, aim, act }
}

describe.each([55, 56] as const)('summit run %i', (id) => {
  it('lets experienced rivals balance slides and land different tricks on the pro lines', () => {
    const { d, m } = stage(id, 73, 6)
    m.difficulty = 2
    for (const rival of m.people) rival.bot = true
    const moves = new Set<string>()
    const lines = new Set<string>()
    for (; m.elapsed < duration; m.elapsed += 50) {
      if (alpine.tick(d, m, 0.05)) break
      for (const player of d.crew) {
        if (!player?.set?.landing) continue
        for (const move of player.set.moves) moves.add(move)
        if (player.pro) lines.add(player.park!)
      }
    }
    expect(moves.size).toBeGreaterThan(1)
    expect(lines).toEqual(new Set(['big air', 'rail']))
  })

  it('offers a narrower second line on some jumps, with one scored landing per fork', () => {
    let forks = 0
    const r = runAt(id)
    for (let i = 0; i < r.count; i++) {
      const main = stage(id),
        alternate = stage(id)
      const q = main.aim(i, 0.1)
      if (!q.feature) continue
      alternate.aim(i, 0.1)
      alternate.p.x = -q.x
      for (const run of [main, alternate]) {
        run.act('style:pop')
        run.advance(180)
        expect(run.p.next).toBe(i + 1)
      }
      expect(main.p.hits).toBe(1)
      if (!alternate.p.hits) continue
      forks++
      const { p, advance, m } = alternate
      expect(p.hits).toBe(1)
      expect(p.set?.moves).toEqual(['pop'])
      const launch = p.points
      advance(p.set!.end - m.elapsed + 42)
      expect(p.tricks).toBe(1)
      expect(p.next).toBe(i + 1)
      expect(p.points).toBeGreaterThan(launch + 24)
      const banked = p.points
      advance(100)
      expect(p.points).toBe(banked)
      const wide = stage(id)
      wide.aim(i, 0.1)
      wide.p.x = -q.x + Math.sign(q.x) * (q.radius - 0.2)
      wide.advance(190)
      expect(wide.p.hits).toBe(0)
    }
    expect(forks).toBeGreaterThanOrEqual(2)
    expect(forks).toBeLessThan(r.count / 2)
  })

  it('cuts through deep powder at the shoulder more slowly than a groomed centre', () => {
    const fresh = stage(id),
      groomed = stage(id)
    fresh.p.x = fresh.r.edge - 0.95
    fresh.advance(740)
    groomed.advance(740)
    expect(fresh.p.hit).toBeLessThan(0)
    expect(fresh.p.speed).toBeLessThan(groomed.p.speed * 0.967)
  })

  it('pays a pro bonus only after the rider sticks the harder landing', () => {
    const regular = stage(id),
      clean = stage(id),
      late = stage(id)
    const { d, r } = regular
    const i = Array.from({ length: r.count }, (_, n) => n).find(
      (n) => fork(r, d.seed, n)?.feature === 'big air',
    )!
    const values = []
    for (const run of [regular, clean, late]) {
      const gate = run.aim(i, 0.1)
      if (run !== regular) run.p.x = -gate.x
      run.act('style:pop')
      run.advance(170)
      const launch = run.p.points
      if (run === late) {
        run.advance(run.p.set!.end - run.m.elapsed - 142)
        run.act('style:tre')
      }
      run.advance(run.p.set!.end - run.m.elapsed + 28)
      values.push(run.p.points - launch)
    }
    expect(values[1] - values[0]).toBe(proBonus)
    expect(values[2]).toBe(0)
  })
})

describe('Sled Shed', () => {
  it('allows two riders to trade places without spawning on top of one another', () => {
    const { d } = stage(57, 70, 6)
    const x = d.crew.map((rider) => rider!.x).sort((a, b) => a - b)
    for (let j = 1; j < x.length; j++) expect(x[j] - x[j - 1]).toBeGreaterThan(0.8)
  })

  it('transfers speed into the leading sled on contact and keeps both on the course', () => {
    const { d, p, r, advance } = stage(57, 70, 2)
    const lead = d.crew[1]!
    Object.assign(p, { x: 0, s: 59, next: 1, speed: r.pace * 1.32 })
    Object.assign(lead, { x: 0, s: 61, next: 1, speed: r.pace * 0.81 })
    advance(80, 80)
    expect(lead.s - p.s).toBeGreaterThan(1.61)
    expect(lead.speed).toBeGreaterThan(p.speed)
    expect(p.hit).toBeGreaterThan(0)
    const contact = p.hit
    advance(380)
    expect(p.hit).toBe(contact)
    expect(Math.abs(lead.x)).toBeLessThan(r.edge)
  })

  it('takes the striped jumps and penalizes collisions on the wrong side of the chicane', () => {
    const jumps = [],
      collisions = []
    for (let i = 0; i < runAt(57).count; i++) {
      const good = stage(57),
        wrong = stage(57)
      const gate = good.aim(i, 0.25)
      wrong.aim(i, 0.25)
      wrong.p.x = -Math.sign(gate.x) * 2.2
      good.act('move')
      good.advance(570)
      wrong.advance(570)
      if (wrong.p.hit > 0) {
        expect(wrong.p.speed).toBeLessThan(good.p.speed)
        expect(wrong.p.hits).toBe(0)
        collisions.push(i)
      }
      if (good.p.y < 0.3) continue
      jumps.push(i)
      const launch = good.p.points
      good.advance(680)
      expect(good.p.y).toBe(0)
      expect(good.p.points).toBeGreaterThan(launch)
    }
    expect(jumps.length).toBeGreaterThanOrEqual(3)
    expect(collisions.length).toBeGreaterThanOrEqual(4)
  })

  it('ranks finishers by race time and keeps individual gate ratings', () => {
    const { m, d } = stage(57, 11, 3)
    d.crew.forEach((p, i) => {
      if (p) Object.assign(p, { points: 1840 + i * 45, hits: 22, finish: i < 2 ? 58000 + i * 315 : 0 })
    })
    const rows = alpine.rank(d, m)
    expect(rows.map((row) => row.i)).toEqual([0, 1, 2])
    expect(rows[1].score).toBeGreaterThan(rows[0].score)
    expect(rows[0].detail).toMatch(/58\.0+s/)
  })
})

describe.each([58, 59] as const)('wind on flight %i', (id) => {
  it('lets the pilot flare once over the bullseye, separately from the last ring', () => {
    const coasting = stage(id),
      flared = stage(id)
    for (const run of [coasting, flared]) {
      const { p, r, act, advance } = run
      Object.assign(p, { s: r.length - r.pace * 0.515, next: r.count, hits: 10, speed: r.pace })
      if (run === flared) act('move')
      advance(120)
      if (run === flared) act('move')
      advance(760)
      expect(p.finish).toBeGreaterThan(0)
      expect(p.tricks).toBe(0)
    }
    expect(flared.p.gain).toBeGreaterThan(coasting.p.gain + 7)
  })

  it('converts an on-time manoeuvre into lift or speed through the gate', () => {
    const coasting = stage(id),
      powered = stage(id)
    for (const run of [coasting, powered]) {
      run.aim(4, 0.28)
      if (run === powered) run.act('move')
      run.advance(640)
      expect(run.p.hits).toBe(1)
    }
    if (id === 58) expect(powered.p.y).toBeGreaterThan(coasting.p.y + 0.94)
    else expect(powered.p.speed).toBeGreaterThan(coasting.p.speed + 1.6)
  })

  it('drifts with the wind, gives equal riders the same air and varies across flights', () => {
    const gust = (seed: number) => {
      const { d, p, advance, r } = stage(id, seed, 2)
      for (const rider of d.crew) if (rider) Object.assign(rider, { s: r.length * 0.29, next: 8 })
      advance(930)
      expect(d.crew[1]).toEqual(p)
      return p.x
    }
    const offsets = [32, 51, 77, 114, 395].map(gust)
    expect(Math.max(...offsets) - Math.min(...offsets)).toBeGreaterThan(0.8)
  })

  it('rewards a controlled touchdown over diving through the beach', () => {
    const clean = stage(id),
      dive = stage(id)
    for (const run of [clean, dive]) {
      const { p, r, a, advance } = run
      Object.assign(p, { s: r.length - 14, next: r.count, hits: 10, speed: r.pace })
      a.pad.go = run === dive ? -1 : 0
      while (!p.finish) {
        advance(20)
        expect(altitude(r, p.s) + p.y).toBeGreaterThanOrEqual(fjordFloor(r, p.s, p.x) - 0.06)
      }
    }
    expect(clean.p.gain).toBeGreaterThan(dive.p.gain + 12)
  })

  it('a near miss that contacts the ring frame costs more speed than open air', () => {
    const rim = stage(id),
      clear = stage(id)
    for (const run of [rim, clear]) {
      const q = run.aim(2, 0.02)
      run.p.x -= Math.sign(q.x) * (q.radius + (run === rim ? 0.225 : 2.1))
      run.p.chain = 2
      run.advance(60)
      expect(run.p.hits).toBe(0)
      expect(run.p.chain).toBe(0)
    }
    expect(rim.p.hit).toBeGreaterThan(0)
    expect(clear.p.hit).toBeLessThan(0)
    expect(rim.p.speed).toBeLessThan(clear.p.speed * 0.9)
  })
})
