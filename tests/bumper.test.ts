import { describe, expect, it } from 'vitest'
import bumper, {
  braceWindow,
  bracing,
  incoming,
  boostMs,
  boosting,
  hull,
  island,
  lives,
  pad,
  podium,
  post,
  protectedAt,
  radius,
  recharge,
  refuge,
  shieldMs,
  victoryMs,
  waveAt,
  type BumperState,
} from '../shared/festival/bumper.ts'
import { practice } from '../shared/festival/index.ts'

function round(count = 2, seed = 48393, skill = 1) {
  const m = practice(15, bumper.duration, seed)
  m.difficulty = skill
  m.people.forEach((p, i) => {
    p.active = i < count
    p.bot = false
  })
  const d = bumper.init(m)
  const tick = (ms = 50) => {
    m.elapsed += ms
    return bumper.tick(d, m, ms / 1000)
  }
  const wait = (ms: number, dt = 50) => {
    for (let n = 0; n < ms; n += dt) tick(Math.min(ms - n, dt))
  }
  const all = (step = 50) => {
    while (m.elapsed < m.duration) if (tick(step)) return bumper.rank(d, m)
    throw Error('No survivor at time limit')
  }
  const place = (i: number, x: number, z: number, yaw = 0, vx = 0, vz = 0) => {
    Object.assign(d.cars[i], { x, z, yaw, vx, vz })
    Object.assign(m.people[i].pad, { go: 0, steer: 0 })
  }
  function ram(to = 1, gap = 0.065) {
    place(0, 0, hull + gap / 2, 0, 0, -6.9)
    place(to, 0, -hull - gap / 2, Math.PI / 2)
    m.people[0].pad.go = 1
  }
  function separate(to = 1, wait = 2520) {
    m.elapsed += wait
    place(0, 0, 2.27)
    place(to, 0, -2.27)
    tick()
  }
  return { m, d, tick, wait, all, place, ram, separate }
}

describe('Bumper Basin knockout', () => {
  it.each([16, 50, 78])(
    'reads a head-on ram, times a brace and returns the charge on a clean block at %i ms',
    (ms) => {
      const { d, m, wait, place } = round()
      place(0, 0, 2.25, 0, 0, -7)
      place(1, 0, -2.25, Math.PI)
      m.people[0].pad.go = 1
      const threat = incoming(d, 1, 0)
      expect(threat?.seat).toBe(0)
      expect(threat?.ms).toBeGreaterThan(300)
      expect(threat?.ms).toBeLessThan(390)
      expect(incoming(d, 0, 0)).toBeUndefined()
      wait(235, ms)
      bumper.act(d, m, 1, 'brace')
      expect(bracing(d.cars[1], m.elapsed)).toBe(true)
      bumper.act(d, m, 1, 'boost')
      expect(boosting(d.cars[1], m.elapsed)).toBe(false)
      wait(142, ms)
      const [a, b] = d.cars
      expect(d.events.at(-1)).toMatchObject({ kind: 'block', from: 1, to: 0, perfect: true })
      expect([a.hp, b.hp, a.hits, b.hits]).toEqual([3, 3, 0, 0])
      expect(a.vz).toBeGreaterThan(1.8)
      expect(bracing(b, m.elapsed)).toBe(false)
      expect(b.ready).toBeLessThanOrEqual(m.elapsed)
      bumper.act(d, m, 1, 'boost')
      expect(boosting(b, m.elapsed)).toBe(true)
    },
  )
  it('stops only a front hit and loses the charge when mistimed or interrupted', () => {
    for (const cause of ['side', 'late', 'locked', 'rear'] as const) {
      const { d, m, tick, ram, wait } = round()
      bumper.act(d, m, 1, 'brace')
      if (cause === 'late') wait(braceWindow + 120)
      ram()
      d.cars[1].yaw = cause === 'side' ? Math.PI / 2 : cause === 'rear' ? 0 : Math.PI
      m.people[1].locked = cause === 'locked'
      tick()
      expect(d.cars[1].hp, cause).toBe(2)
      expect(bracing(d.cars[1], m.elapsed)).toBe(false)
      expect(d.cars[1].ready).toBeGreaterThan(m.elapsed)
    }
  })
  it('approach warning ignores cars moving away and does not disclose plans', () => {
    const { d, place, ram, tick } = round()
    place(1, 0, -2.25, Math.PI)
    place(0, 0, 2.25, Math.PI, 0, 7)
    expect(incoming(d, 1, 0)).toBeUndefined()
    ram()
    tick()
    const copy = bumper.view!(d, -1)
    copy.pads[0] = 123
    copy.events[0].to = 0
    copy.out.push(0)
    expect(d.pads[0]).toBe(0)
    expect(d.events[0].to).toBe(1)
    expect(d.out).toEqual([])
  })
  it('transfers tangential slip to yaw on both rims and damps the spin off contact', () => {
    function brush(side: number) {
      const { d, m, tick, place, wait } = round()
      place(0, 0, hull + 0.02, 0, side * 4, -6.3)
      place(1, 0, -hull - 0.02, Math.PI / 2)
      m.people[0].pad.go = 1
      tick(16)
      const kick = d.cars[1].spin ?? 0
      expect(Math.abs(kick)).toBeGreaterThan(0.18)
      expect(d.cars[0].spin).toBeCloseTo(kick, 2)
      wait(910)
      expect(Math.abs(d.cars[1].spin ?? 0)).toBeLessThan(0.05)
      return kick
    }
    expect(brush(1)).toBeCloseTo(-brush(-1), 2)
  })

  // Separate skill levels keep the 60 complete matches independent of one
  // wall-clock budget and identify which field had a bad start.
  it.each([0, 1, 2])('gives the idle driver time to orient before attack on skill %i', (level) => {
    for (let n = 0; n < 20; n++) {
      const seed = n * 673 + 17
      const { m, d, wait, all } = round(6, seed, level)
      m.people.forEach((p) => (p.bot = p.i !== 0))
      wait(1700)
      expect(d.cars[0].hp, 'starting lives, seed ' + seed).toEqual(3)
      all()
      expect(
        d.cars.filter((q) => q.hp > 0),
        'survivors, seed ' + seed,
      ).toHaveLength(1)
      expect(
        d.cars.some((q) => q.hits),
        'no contact, seed ' + seed,
      ).toBe(true)
    }
  })
  it('drives forward and reverse in the local frame and can pivot off a rail', () => {
    for (const yaw of [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5]) {
      const { m, d, wait, place } = round(2)
      place(0, 0, 0, yaw)
      place(1, 4.6, 4.6)
      m.people[0].pad.go = 1
      wait(245)
      const car = d.cars[0],
        along = () => car.x * Math.sin(yaw) - car.z * Math.cos(yaw)
      expect(along()).toBeGreaterThan(0.39)
      m.people[0].pad.go = -1
      wait(600)
      expect(along()).toBeLessThan(0)
      m.people[0].pad.go = 0
      m.people[0].pad.steer = 1
      const start = car.yaw
      wait(300)
      expect(Math.sin(car.yaw - start)).toBeGreaterThan(0.53)
    }
  })
  it('starts six distinct, separated karts facing into the arena', () => {
    const { d } = round(6)
    expect(d.winner).toBe(-1)
    expect(d.out).toEqual([])
    for (const q of d.cars) {
      expect(q.hp).toBe(lives)
      expect(q.x * Math.sin(q.yaw) - q.z * Math.cos(q.yaw)).toBeLessThan(0)
      expect(Math.hypot(q.x, q.z) + hull).toBeLessThan(radius(d, 0))
      for (const other of d.cars)
        if (q !== other) expect(Math.hypot(q.x - other.x, q.z - other.z)).toBeGreaterThan(2 * hull)
    }
  })
  it('costs exactly one life on a driven nose hit and pushes the victim away', () => {
    const { m, d, tick, ram } = round()
    ram()
    tick()
    const [a, b] = d.cars
    expect([a.hp, a.hits, b.hp, b.hits]).toEqual([3, 1, 2, 0])
    expect(b.vz).toBeLessThan(-3)
    expect(protectedAt(b, m.elapsed)).toBe(true)
    expect(d.events.at(-1)).toMatchObject({ from: 0, to: 1, kind: 'ram' })
  })
  it('cannot farm a pinned car by waiting through the shield without separating', () => {
    const { m, d, tick, ram, separate } = round()
    ram()
    tick()
    for (let n = 0; n < 4; n++) {
      m.elapsed += 3000
      ram(1, 0.001)
      tick(15)
    }
    expect(d.cars[1].hp).toBe(2)
    expect(d.cars[0].hits).toBe(1)
    separate()
    ram()
    tick()
    expect(d.cars[1].hp).toBe(1)
  })
  it('blocks repeat attacks from both the original opponent and third parties during recovery', () => {
    const { m, d, tick, ram, separate, place } = round(3)
    place(2, 3, 3)
    ram()
    tick()
    separate(1, 400)
    place(0, 3, 3)
    place(2, 0, hull + 0.02, 0, 0, -6.4)
    place(1, 0, -hull - 0.02)
    m.people[2].pad.go = 1
    tick()
    expect(d.cars[1].hp).toBe(2)
    expect(d.cars[2].hits).toBe(0)
    expect(d.events.at(-1)?.kind).toBe('shield')
    place(2, 3, 3)
    separate(1, shieldMs - 350)
    ram()
    tick()
    expect(protectedAt(d.cars[1], m.elapsed)).toBe(false)
    expect(d.cars[1].hp).toBe(2)
  })
  it('ignores glances, low speed contact, coasting and forced impacts', () => {
    for (const mode of ['slow', 'side', 'coast', 'lock']) {
      const { m, d, tick, ram } = round()
      ram(1, 0.004)
      if (mode === 'slow') d.cars[0].vz = -0.6
      if (mode === 'side') {
        d.cars[0].yaw = Math.PI / 2
        m.people[0].pad.steer = 1
        m.people[0].pad.go = 0
      }
      if (mode === 'coast') m.people[0].pad.go = 0
      if (mode === 'lock') m.people[0].locked = true
      tick()
      expect(d.cars[1].hp, mode).toBe(3)
      expect(d.cars[0].hits, mode).toBe(0)
    }
  })
  it('rebounds equal head-ons without damage; a turbo breaks the dead heat', () => {
    const { m, d, ram, tick, separate } = round()
    const approach = () => {
      ram()
      d.cars[1].yaw = Math.PI
      d.cars[1].vz = 6.9
      m.people[1].pad.go = 1
    }
    approach()
    tick()
    expect(d.events.at(-1)?.kind).toBe('clash')
    expect(d.cars.slice(0, 2).map((q) => q.hp)).toEqual([3, 3])
    expect(d.cars[0].vz).toBeGreaterThan(0)
    separate()
    approach()
    bumper.act(d, m, 1, 'boost')
    tick()
    expect(d.cars.slice(0, 2).map((q) => q.hp)).toEqual([2, 3])
    expect(d.cars[1].hits).toBe(1)
  })
  it('awards survival over hit totals, with the first knockout in last place', () => {
    const { d, m, place, tick, ram, separate, all } = round(4)
    place(2, 3, 3)
    place(3, -3, -3)
    d.cars[2].hits = 13
    for (const i of [2, 1, 3]) {
      for (let hp = 2; hp >= 0; hp--) {
        separate(i)
        ram(i)
        tick()
        expect(d.cars[i].hp).toBe(hp)
        expect(d.out.includes(i)).toBe(!hp)
      }
    }
    expect(d.out).toEqual([2, 1, 3])
    expect(d.cars[0].kos).toBe(3)
    expect(d.winner).toBe(0)
    const win = d.finish - victoryMs
    const standings = all()
    expect(m.elapsed - win).toBeGreaterThanOrEqual(victoryMs)
    expect(standings.map((p) => p.i)).toEqual([0, 3, 1, 2])
    expect(standings.map((p) => p.score)).toEqual([4, 3, 2, 1])
    expect(standings.at(-1)?.detail).toContain('Out 1st')
  })
  it('rejects invalid or early power requests, bot commands and requests during cooldown', () => {
    const { m, d, place, tick } = round()
    place(0, 0, 0, Math.PI / 2)
    const drive = m.people[0],
      boost = () => bumper.act(d, m, 0, 'boost')
    bumper.act(d, m, 0, 'hit 1')
    bumper.act(d, m, 0, 'boost 2')
    bumper.act(d, m, 5, 'boost')
    m.elapsed = -600
    boost()
    m.elapsed = 0
    drive.locked = true
    boost()
    drive.locked = false
    drive.bot = true
    boost()
    drive.bot = false
    expect(d.cars.every((q) => q.ready === 0)).toBe(true)
    boost()
    const b = d.cars[0]
    expect(boosting(b, m.elapsed)).toBe(true)
    expect(b.turbo).toBe(boostMs)
    expect(b.vx).toBeGreaterThan(10)
    tick()
    boost()
    expect(b.ready).toBe(recharge(drive))
    expect(b.turbo).toBe(boostMs)
  })
  it('lets a spent boost recharge on a pad, which then cools for everyone', () => {
    const { m, d, tick, place } = round()
    const q = pad(d, 0, 0)
    place(0, q.x, q.z)
    d.cars[0].ready = 3300
    tick()
    expect(d.cars[0].ready).toBeLessThanOrEqual(m.elapsed)
    expect(d.events.at(-1)?.kind).toBe('charge')
    expect(d.pads[0]).toBeGreaterThan(5000)
    place(0, 0, 0)
    place(1, q.x, q.z)
    d.cars[1].ready = 3300
    tick()
    expect(d.cars[1].ready).toBe(3300)
  })
  it('bounces off the rail and spring posts without charging a life', () => {
    const { d, tick, place } = round()
    place(1, 0, 0)
    place(0, radius(d, 0) - hull - 0.009, 0, Math.PI / 2, 6.2)
    tick()
    expect(d.cars[0].vx).toBeLessThan(0)
    const p = post(d, 0, 0)
    place(0, p.x, p.z + p.r + hull + 0.013, 0, 0, -6.21)
    tick()
    expect(d.cars[0].vz).toBeGreaterThan(0)
    expect(d.cars[0].hp).toBe(3)
    expect(d.events.at(-1)?.kind).toBe('spring')
    expect(post(d, 0, 36000).r).toBe(0)
  })
  it('steers relative to the cockpit, with bounded speed and visible handicap effects', () => {
    const { d, m, place, wait } = round()
    place(0, 0, 0, Math.PI / 2)
    place(1, -4.92, -4.88)
    m.people[0].pad.go = 1
    wait(452)
    expect(d.cars[0].x).toBeGreaterThan(1.5)
    expect(Math.abs(d.cars[0].z)).toBeLessThan(0.05)
    m.people[0].pad.steer = -1
    wait(619)
    expect(d.cars[0].vz).toBeLessThan(-3)
    expect(d.cars[0].z).toBeLessThan(-0.5)
    const base = recharge(m.people[0])
    expect(recharge({ edge: 1, impairment: 0 })).toBeLessThan(base)
    expect(recharge({ edge: -1, impairment: 0.77 })).toBeGreaterThan(base)
  })
  it('handles high-tide knockouts in distance order without eliminating the last kart', () => {
    const { d, m, place, tick } = round(4)
    d.wave = 6
    m.elapsed = waveAt(d.wave) - 50
    const spot = island(d)
    place(0, spot.x, spot.z)
    for (let i = 1; i <= 3; i++) {
      const a = Math.atan2(spot.x, spot.z) + (i * Math.PI) / 2
      place(i, (4 - i * 0.17) * Math.sin(a), (4 - i * 0.17) * Math.cos(a))
    }
    d.cars.forEach((q) => {
      if (q.hp) q.hp = 1
    })
    const { danger, safe } = refuge(d, [0, 1, 2, 3])
    expect(danger).toHaveLength(3)
    expect(safe).toBe(0)
    tick()
    expect(d.winner).toBe(0)
    expect(d.cars.filter((q) => q.hp > 0)).toHaveLength(1)
    expect(d.out).toEqual(danger)
    expect(podium(d, [0, 1, 2, 3])).toEqual([0, ...danger.reverse()])
    expect(d.cars.every((q) => q.hits === 0)).toBe(true)
  })
  it('ends a frozen or idle table with exactly one survivor on every frame cadence', () => {
    for (const ms of [33, 50, 79]) {
      const { d, m, all } = round(6)
      m.people.forEach((p) => (p.locked = true))
      const rank = all(ms)
      expect(m.elapsed).toBeLessThan(bumper.duration)
      expect(d.out).toHaveLength(5)
      expect(d.out.every((i) => d.cars[i].hp === 0)).toBe(true)
      expect(rank[0].i).toBe(d.winner)
      expect(rank.at(-1)?.i).toBe(d.out[0])
      expect(new Set(rank.map((r) => r.score)).size).toBe(6)
      expect(d.cars.filter((q) => q.hp)).toHaveLength(1)
    }
  })
  it('preserves state and deadlines on pause; omits bot internals from the wire', () => {
    const { m, d, wait, tick } = round(6)
    m.people.forEach((p) => (p.bot = true))
    wait(6500)
    const before = JSON.stringify(d)
    for (let i = 0; i < 20; i++) tick(0)
    expect(JSON.stringify(d)).toBe(before)
    const copy = JSON.parse(before) as BumperState
    const publicState = bumper.view!(d, 0)
    expect(publicState.engine).toBeUndefined()
    expect(d.engine).toBeDefined()
    expect(JSON.stringify(publicState).length).toBeLessThan(2100)
    tick(17)
    expect(JSON.stringify(d)).not.toEqual(before)
    expect(copy.cars.every((q) => Number.isFinite(q.yaw + q.vx + q.vz))).toBe(true)
  })
  it('keeps a solo winner and removes inactive entrants without creating spoofed eliminations', () => {
    const solo = round(1)
    expect(solo.all().map((r) => r.i)).toEqual([0])
    expect(solo.d.cars[0].hp).toBe(3)
    expect(solo.m.elapsed).toBeLessThan(2500)
    const { m, d, tick, all } = round(3)
    tick()
    m.people[1].active = m.people[2].active = false
    expect(all().map((r) => r.i)).toEqual([0])
    expect(d.out).toEqual([])
  })
  it('supports bot takeover and keeps the winner, knockouts and placement consistent at each difficulty', () => {
    for (const skill of [0, 1, 2]) {
      const { d, m, wait, all } = round(6, 7734, skill)
      wait(1100)
      m.people.forEach((p) => (p.bot = true))
      m.people[4].active = false
      const ranks = all()
      expect(ranks).toHaveLength(5)
      expect(d.out).toHaveLength(4)
      expect(ranks.map((r) => r.i)).toEqual([d.winner, ...d.out.slice().reverse()])
      expect(d.out.includes(4)).toBe(false)
      expect(d.cars.reduce((s, q) => s + q.hits, 0)).toBeGreaterThan(3)
      expect(d.cars.every((q) => q.hp >= 0 && q.hp <= lives && q.hits >= q.kos)).toBe(true)
      expect(m.elapsed).toBeLessThan(bumper.duration)
    }
  })
})
