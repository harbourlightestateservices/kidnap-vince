import { describe, expect, it } from 'vitest'
import dive, { flareTarget, flareClose, landingCall, readyAt, projectDiver } from '../shared/festival/dive'
import {
  airRadius,
  clearance,
  deployment,
  distanceFallen,
  finals,
  leapBy,
  maxWaves,
  recharge,
  steerAt,
  strikeAt,
  waveAt,
  zoneDistance,
} from '../shared/festival/dive-course'
import { practice } from '../shared/festival'

function flight(seed = 19, count = 6) {
  const m = practice(14, dive.duration, seed)
  m.people.forEach((a) => {
    a.bot = false
    a.active = a.i < count
  })
  const d = dive.init(m),
    a = m.people[0],
    p = d.crew[0]
  function tick(ms: number, step = 50) {
    while (ms > 0) {
      const delta = Math.min(ms, step)
      m.elapsed += delta
      if (dive.tick(d, m, delta / 1000)) return true
      ms -= delta
    }
    return false
  }
  function command(code: string, i = 0) {
    dive.act(d, m, i, code)
  }
  return { m, d, p, a, tick, command }
}

describe('Cloud Nine • a seeded descent', () => {
  it('increases speed, contains all the obstacle families and keeps the final deployment inside the clock', () => {
    expect(strikeAt(0)).toBeGreaterThan(steerAt + 2500)
    const types = new Set<string>()
    for (let j = 0; j < maxWaves; j++) {
      const w = waveAt(64791, j)
      expect(w).toEqual(waveAt(64791, j))
      expect(w.at - w.open).toBeGreaterThan(1500)
      expect(w.kind === 'eye').toBe(j >= finals)
      if (j > 1 && j < finals) expect(w.at - w.open).toBeLessThanOrEqual(strikeAt(j - 1) - strikeAt(j - 2))
      types.add(w.kind)
    }
    expect(types.size).toBe(6)
    expect(strikeAt(maxWaves - 1) + deployment).toBeLessThan(dive.duration)
    expect(distanceFallen(-100)).toBe(0)
    expect(distanceFallen(1000)).toBeCloseTo(4.87, 1)
    expect(distanceFallen(62000) - distanceFallen(61000)).toBeCloseTo(49, 1)
  })
  it('leaves at least one navigable safe pocket on every regular wave', () => {
    for (const seed of [8, 1719, 23814, 53524, 972221, 988171]) {
      for (let k = 0; k < finals; k++) {
        const wave = waveAt(seed, k)
        let best = -Infinity,
          worst = Infinity
        for (let a = 0; a < 60; a++)
          for (const r of [0, 1.5, 3, 4.5, 5.25]) {
            const d = clearance(wave, Math.sin(a * 0.105) * r, Math.cos(a * 0.105) * r)
            best = Math.max(best, d)
            worst = Math.min(worst, d)
          }
        expect(best).toBeGreaterThan(0.55)
        expect(worst).toBeLessThan(0)
      }
    }
  })
  it('uses rounded capsule endpoints for biplanes and birds', () => {
    const z = { x: 0, z: 0, angle: Math.PI / 2, half: 3, radius: 1 }
    expect(zoneDistance(z, 0, 3.5)).toBeCloseTo(-0.5)
    expect(zoneDistance(z, 0, 4.5)).toBeCloseTo(0.5)
    expect(zoneDistance(z, 2, -1)).toBeCloseTo(1)
    expect(zoneDistance(z, 3, -7)).toBeCloseTo(4)
  })
})

describe('Cloud Nine • controls and recovery', () => {
  it.each([20, 80])('brakes into a gap and predicts the tracked path at %i ms', (step) => {
    const run = (hold: boolean) => {
      const { tick, p, a, m } = flight()
      tick(steerAt)
      a.pad.steer = 1
      tick(320, step)
      a.pad.hold = hold
      const before = { ...p }
      const estimate = projectDiver(p, 1, 0, m.elapsed, 480, 0, 0, hold)
      expect(p).toEqual(before)
      tick(480, step)
      expect(p.x).toBeCloseTo(estimate.x, 1)
      expect(p.z).toBeCloseTo(estimate.z, 1)
      expect(!!p.braking).toBe(hold)
      return p.x
    }
    expect(run(false) - run(true)).toBeGreaterThan(1.1)
  })
  it('cancels navigation without teleporting and keeps private taps out of other views', () => {
    const { tick, command, d, p } = flight()
    tick(steerAt)
    command('aim:100:-140')
    const own = dive.view!(d, 0)
    const theirs = dive.view!(d, 1)
    expect(own.crew[0].aim).toEqual(p.aim)
    expect(theirs.crew[0].aim).toBeUndefined()
    own.crew[0].aim!.x = -1
    own.crew[0].vx = 13
    expect(p.aim!.x).toBe(1)
    expect(p.vx).toBe(0)
    command('stop')
    expect(p.aim).toBeUndefined()
    tick(380)
    expect(p.x).toBe(-2.724)
  })
  it('gives a shorter recharge only for a tight roll past a genuine near miss', () => {
    const pass = (margin: number) => {
      const { m, d, tick, command, p } = flight()
      d.seed = 0
      const w = waveAt(0, 0),
        q = w.zones[0]
      m.elapsed = w.at - 142
      Object.assign(p, {
        jump: 0,
        x: q.x - Math.sin(q.angle) * (q.radius + margin),
        z: q.z + Math.cos(q.angle) * (q.radius + margin),
      })
      command('roll')
      tick(155)
      return p
    }
    const close = pass(-0.08),
      safe = pass(1),
      hit = pass(-0.5)
    expect(close.passed).toBe(1)
    expect(hit.passed).toBe(0)
    expect(readyAt(close, 0)).toBeLessThan(readyAt(safe, 0) - 700)
    expect(readyAt(hit, 0)).toBe(readyAt(safe, 0))
  })
  it('allows a single timed flare after deployment while preserving the competitive winner', () => {
    const { m, d, a, command, tick } = flight(71, 1)
    command('flare')
    tick(steerAt + 70)
    expect(d.winner).toBe(0)
    command('flare')
    expect(d.flare).toBeUndefined()
    tick(d.won + flareTarget - m.elapsed)
    a.locked = true
    command('flare')
    a.locked = false
    command('flare', 1)
    expect(d.flare).toBeUndefined()
    command('flare')
    expect(d.flare).toBe(flareTarget)
    tick(400)
    command('flare')
    expect(d.flare).toBe(flareTarget)
    expect(dive.rank(d, m)[0].detail).toContain('Soft landing')
    expect(landingCall(2350)).toMatch(/early/i)
    expect(landingCall(flareClose - 20)).toMatch(/late/i)
    expect(d.winner).toBe(0)
  })

  it('brakes a radar tap on the server even when a client misses half a second of updates', () => {
    const { p, a, command, tick } = flight()
    tick(steerAt)
    command('aim:109:-170')
    tick(200)
    expect(Math.hypot(p.x + 2.724, p.z - 2.442)).toBeLessThan(1.2)
    tick(1430)
    expect(Math.hypot(p.x - 1.09, p.z + 1.7)).toBeLessThan(0.09)
    command('aim:-420:262')
    tick(240)
    a.pad.steer = 1
    tick(430)
    expect(p.x).toBeGreaterThan(1.09)
    a.pad.steer = 0
    tick(350)
    expect(p.vx).toBeGreaterThan(0)
  })
  it('rejects premature, forged and out-of-bounds radar coordinates', () => {
    const { p, command, tick } = flight()
    command('aim:0:0')
    tick(steerAt)
    for (const bad of ['aim:999:999', 'aim:420:420', 'aim:0', 'aim:0.42:1', 'aim:0:1:2', 'aim:-Infinity:NaN'])
      command(bad)
    tick(640)
    expect([p.x, p.z, p.vx, p.vz]).toEqual([-2.724, 2.442, 0, 0])
  })
  it('accepts a real jump, auto-launches idle seats and rejects early, forged or repeated actions', () => {
    const { m, d, p, tick, command } = flight()
    m.elapsed = -5
    command('jump')
    expect(p.jump).toBe(-1)
    m.elapsed = 0
    command('win')
    command('jump:0')
    command('chute')
    expect(p.jump).toBe(-1)
    tick(215)
    command('jump')
    tick(80)
    command('jump')
    expect(p.jump).toBe(215)
    command('roll')
    expect(p.roll).toBeLessThan(0)
    tick(leapBy)
    expect(d.crew.slice(1).every((q) => q.jump === leapBy)).toBe(true)
    expect(d.winner).toBe(-1)
  })
  it('keeps movement bounded, respects the roll cooldown, and gives each mushroom edge a small effect', () => {
    const { p, a, m, d, command, tick } = flight()
    tick(steerAt)
    a.pad.steer = 1
    a.pad.go = -1
    a.edge = 1
    command('roll')
    expect(p.roll).toBe(m.elapsed)
    expect(readyAt(p, a.edge)).toBeLessThan(m.elapsed + recharge)
    expect(readyAt(p, -1)).toBeGreaterThan(m.elapsed + recharge)
    const start = p.roll
    tick(320)
    expect(Math.hypot(p.vx, p.vz)).toBeGreaterThan(8)
    command('roll')
    expect(p.roll).toBe(start)
    tick(recharge)
    expect(Math.hypot(p.x, p.z)).toBeLessThanOrEqual(airRadius + 0.001)
    command('roll')
    expect(p.roll).toBe(m.elapsed)
    a.locked = true
    tick(420)
    expect(p.locked).toBe(true)
    a.active = false
    const off = JSON.stringify(p)
    tick(870)
    command('roll')
    expect(JSON.stringify(d.crew[0])).toBe(off)
  })
  it('uses match time for every part of the fall, including paused raids and a bot takeover', () => {
    const { m, a, p, d, tick, command } = flight()
    a.locked = true
    command('jump')
    expect(p.jump).toBe(-1)
    a.locked = false
    a.bot = true
    tick(1700)
    expect(p.jump).toBeGreaterThan(0)
    expect(p.jump).toBeLessThan(leapBy)
    tick(3500)
    const record = JSON.stringify(d)
    for (let i = 0; i < 100; i++) dive.tick(d, m, 0)
    expect(JSON.stringify(d)).toBe(record)
    command('roll')
    expect(p.roll).toBeLessThan(0)
    a.bot = false
    command('roll')
    expect(p.roll).toBe(m.elapsed)
    a.bot = true
    tick(12000)
    expect(d.wave).toBeGreaterThan(1)
  })
  it('integrates the same steering arc at 20 ms and 80 ms and reduces steering with impairment', () => {
    function steer(step: number, impairment: number) {
      const { p, a, tick } = flight()
      tick(steerAt)
      Object.assign(a.pad, { go: 1, steer: 1 })
      a.impairment = impairment
      tick(640, step)
      return p
    }
    const small = steer(20, 0),
      large = steer(80, 0)
    expect(small.x).toBeCloseTo(large.x, 1)
    expect(small.z).toBeCloseTo(large.z, 1)
    const unsteady = steer(20, 0.99)
    expect(Math.hypot(unsteady.vx, unsteady.vz)).toBeLessThan(Math.hypot(small.vx, small.vz))
  })
})

describe('Cloud Nine • knockout order', () => {
  it('consumes the first impact, then resolves simultaneous hits once with one survivor', () => {
    const { m, d, tick } = flight()
    d.seed = 0
    for (let j = 0; j < 2; j++) {
      const w = waveAt(d.seed, j)
      m.elapsed = w.at - 41
      for (const p of d.crew) Object.assign(p, { jump: 0, x: w.zones[0].x, z: w.zones[0].z })
      tick(56, 56)
      expect(d.wave).toBe(j + 1)
      if (!j) {
        expect(d.crew.every((p) => p.hit === w.at)).toBe(true)
        expect(d.outs).toBe(0)
      }
    }
    expect(d.outs).toBe(5)
    expect(d.winner).toBeGreaterThanOrEqual(0)
    expect(d.crew.filter((p) => !p.out)).toHaveLength(1)
    const results = dive.rank(d, m)
    expect(results[0].i).toBe(d.winner)
    expect(results.slice(1).map((q) => d.crew[q.i].out)).toEqual([5, 4, 3, 2, 1])
    expect(tick(deployment - 50)).toBe(false)
    expect(tick(60)).toBe(true)
  })
  it('removes the farthest from the eye each round even if all six still have a vest', () => {
    const { m, d, tick } = flight()
    d.wave = finals
    for (let k = 0; k < 5; k++) {
      const w = waveAt(d.seed, d.wave)
      for (let i = 0; i < 6; i++) {
        Object.assign(d.crew[i], { jump: 0, x: w.zones[0].x + (5 - i) * 0.43, z: w.zones[0].z })
      }
      m.elapsed = w.at - 50
      tick(50)
      expect(d.crew[k].out).toBe(k + 1)
    }
    expect(d.winner).toBe(5)
    expect(tick(deployment + 200)).toBe(true)
    expect(m.elapsed).toBeLessThanOrEqual(m.duration)
    expect(dive.rank(d, m).map((x) => x.i)).toEqual([5, 4, 3, 2, 1, 0])
  })
  it('deploys for a solo survivor and promotes the last eligible runner-up if a raid removes the winner', () => {
    const solo = flight(7, 1)
    solo.tick(steerAt + 50)
    expect(solo.d.winner).toBe(0)
    expect(solo.tick(deployment)).toBe(true)
    const { d, m, tick } = flight()
    expect(tick(dive.duration)).toBe(true)
    const [winner, next] = dive.rank(d, m)
    m.people[winner.i].active = false
    tick(50)
    expect(d.winner).toBe(next.i)
    expect(dive.rank(d, m)).toHaveLength(5)
    expect(dive.rank(d, m)[0].i).toBe(next.i)
    m.people.forEach((a) => (a.active = false))
    expect(tick(50)).toBe(true)
    expect(dive.rank(d, m)).toEqual([])
  })
  it('always gives a unique finish, stays compact and separates bot difficulties', () => {
    function run(difficulty: number) {
      let total = 0
      for (let seed = 1; seed <= 8; seed++) {
        const { d, m, tick } = flight(seed * 191)
        m.people.forEach((a) => (a.bot = difficulty >= 0))
        m.difficulty = Math.max(0, difficulty)
        expect(tick(m.duration, 70)).toBe(true)
        expect(d.winner).toBeGreaterThanOrEqual(0)
        expect(d.outs).toBe(5)
        expect(d.won + deployment).toBeLessThanOrEqual(m.duration)
        expect(JSON.stringify(d).length).toBeLessThan(1050)
        const order = dive.rank(d, m)
        expect(new Set(order.map((x) => x.score)).size).toBe(6)
        expect(new Set(order.map((x) => x.detail)).size).toBe(6)
        total += d.won
      }
      return total
    }
    expect(run(-1)).toBeLessThan(run(0))
    expect(run(1)).toBeLessThan(run(2))
  })
})
