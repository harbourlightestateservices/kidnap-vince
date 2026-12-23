import { describe, expect, it } from 'vitest'
import { Game } from '../server/game'
import { resetKart } from '../server/karts'
import { names } from '../shared/data'
import {
  action,
  angle,
  boostPads,
  dist,
  gates,
  grid,
  laps,
  loop,
  rank,
  roadPoint,
  track,
  type Input,
} from '../shared/sim'
import { bendAt, kartLap, kartTime, lastSector, padLeft, turboMs, wrongWay } from '../shared/karts'
import { atPlaza } from './plaza'

const gas: Input = { go: 1, steer: 0, pitch: 0, yaw: 0, seq: 1 }

function lineUp(size = 1) {
  const g = new Game(654)
  for (const name of names) {
    g.join(name, name)
    g.input(name, { type: 'ready' })
  }
  g.input(names[0], { type: 'option', value: 'quick' })
  g.input(names[0], { type: 'start' })
  const t = g.street!,
    w = t.w
  atPlaza(t)
  w.chase = undefined
  g.advance(g.now + 200)
  w.stop = w.trip = 0
  t.step('race', 145000)
  w.trackStart = g.now
  for (let i = 0; i < size; i++) t.mount(i, i)
  const p = w.people[0]
  function placeAt(pos: number, r = 11, speed = 14) {
    const pt = track(pos, r)
    Object.assign(p, pt, { angle: pt.yaw, progress: pos, gate: Math.floor((pos / loop) * gates), speed })
  }
  function pulse(u: Input = gas, ms = 40) {
    g.now += ms
    t.race(0, u, ms / 1000, false)
  }
  return { g, t, w, p, placeAt, pulse }
}

describe('Harbour Circuit', () => {
  it('shows two karts one millisecond apart as separate finishes', () => {
    expect(kartTime(32999)).toBe('32.999 s')
    expect(kartTime(33000)).toBe('33.000 s')
  })

  it('uses the actual line crossing to separate finishers within the same tick', () => {
    const { g, t, w } = lineUp(2)
    g.now += 33000
    for (let i = 0; i < 2; i++) {
      const p = w.people[i]
      const progress = laps * loop - (i ? 0.48 : 0.12)
      const pos = track(progress, i ? 9 : 13)
      Object.assign(p, pos, { angle: pos.yaw, progress, gate: laps * gates - 1, speed: 15 })
      p.circuit!.split = [11000, 11000]
      t.race(i, gas, 0.04, false)
      expect(p.finish).toBe(i ? 32992 : 32968)
      expect(p.circuit!.split.reduce((a, b) => a + b)).toBe(p.finish)
    }
  })

  it.each([20, 50, 80])('gives a slipstream only behind another aligned racing kart at %i ms', (ms) => {
    for (const condition of ['tow', 'wide', 'backwards', 'parked', 'ahead', 'finished']) {
      const { p, pulse, placeAt, w } = lineUp(2)
      placeAt(-2, 8.6, 15)
      const leader = w.people[1]
      for (let age = 0; age < 540; age += ms) {
        const q = track(p.progress + (condition === 'ahead' ? -5 : 5), condition === 'wide' ? 11.5 : 8.6)
        Object.assign(leader, q, {
          angle: q.yaw + (condition === 'backwards' ? Math.PI : 0),
          finish: condition === 'finished' ? 1 : 0,
          speed: condition === 'parked' ? 0 : 15,
        })
        pulse(gas, ms)
      }
      expect(p.circuit!.turbo).toBe(0)
      if (condition === 'tow') {
        expect(p.speed).toBeGreaterThan(16)
        expect(p.circuit!.draft).toBeGreaterThan(0.7)
        pulse({ ...gas, brake: true }, ms)
        expect(p.circuit!.draft).toBe(0)
      } else expect(p.speed).toBe(15)
    }
  })

  it('compares a clean sector to the same stretch of the best previous lap, including after a reset', () => {
    const { g, t, p, w, placeAt, pulse } = lineUp()
    const splits = [4000, 8300, 11400, 15100, 19600, 22800, 26600]
    for (const [n, at] of splits.entries()) {
      const gate = Math.floor(n / 3) * gates + [3, 7, 10][n % 3]
      placeAt((gate * loop) / gates - 0.3, 11, 15)
      g.now = w.trackStart + at - 20
      pulse()
      const sector = lastSector(p.circuit!)
      expect(sector?.number).toBe(1 + (n % 3))
      expect(sector?.time).toBe(at - (splits[n - 1] ?? 0))
      expect(sector?.delta).toBe([undefined, undefined, undefined, -300, 200, 100, 100][n])
      resetKart(w, p, t.now)
      expect(lastSector(p.circuit!)).toEqual(sector)
    }
  })

  it.each(['inside', 'outside', 'boxed'])(
    'a rival checks the %s passing lane before committing',
    (choice) => {
      const { g, t, w, p, placeAt } = lineUp(choice === 'boxed' ? 4 : 3)
      t.s.skill = 2
      g.now += 2000
      placeAt(4, 11, 14)
      w.people.slice(1, choice === 'boxed' ? 4 : 3).forEach((q, i) => {
        const pos = track(8, [11, choice === 'outside' ? 8.8 : 13.2, 8.8][i])
        Object.assign(q, pos, { angle: pos.yaw, speed: 6 })
      })
      t.race(0, gas, 0.05, true)
      if (choice === 'boxed') {
        expect(p.speed).toBeLessThan(13.2)
        expect(p.angle).toBeCloseTo(Math.PI / 2)
      } else {
        expect(Math.sign(p.angle - Math.PI / 2)).toBe(choice === 'inside' ? 1 : -1)
      }
    },
  )

  it('tucks a fast rival into a distant tow, then pulls out before meeting a slower kart', () => {
    const { g, t, w, p, placeAt } = lineUp(2)
    t.s.skill = 2
    g.now += 2000
    placeAt(2, 9, 14)
    const leader = w.people[1]
    for (const gap of [8.5, 4]) {
      const pos = track(p.progress + gap, 9)
      Object.assign(leader, pos, { angle: pos.yaw, speed: 12 })
      t.race(0, gas, 0.05, true)
      if (gap > 6) expect(p.angle).toBeCloseTo(Math.PI / 2, 3)
      else expect(p.angle).toBeLessThan(Math.PI / 2 - 0.02)
    }
  })

  it('locks the seated grid for the final countdown and restores step-out for the return', () => {
    const { p, w, t } = lineUp()
    t.step('grid', 30000)
    w.trackStart = 0
    expect(action(w, 0, t.s)?.id).toBe('leavekart')
    w.trackStart = t.now + 1500
    expect(action(w, 0, t.s)).toBeUndefined()
    expect(p.speed).toBe(0)
    t.step('return', 30000)
    expect(action(w, 0, t.s)?.id).toBe('leavekart')
  })

  it.each([15, 40, 80])('charges under corner load then spends it once on exit at %i ms', (ms) => {
    const { p, pulse, placeAt, w, t } = lineUp()
    placeAt(18.2)
    for (let age = 0; age < 650; age += ms) pulse({ ...gas, steer: 1 }, ms)
    expect(p.circuit!.charge).toBe(1)
    expect(p.circuit!.drift).toBeGreaterThan(0.8)
    expect(p.slide).toBeLessThan(0)
    expect(p.circuit!.turbo).toBe(0)
    for (let age = 0; age < 120; age += ms) pulse(gas, ms)
    const turbo = p.circuit!.turbo
    expect(p.circuit!.source).toBe('drift')
    expect(padLeft(p, t.now - w.trackStart)).toBeGreaterThan(0.75)
    expect(p.speed).toBeGreaterThan(15)
    expect(p.circuit!.charge).toBe(0)
    pulse(gas, ms)
    expect(p.circuit!.turbo).toBe(turbo)
  })

  it.each(['brake', 'wrong way', 'rail', 'no gas'])('cancels a charge for %s', (reason) => {
    const { p, pulse, placeAt } = lineUp()
    placeAt(21, reason === 'rail' ? 15 : 11)
    if (reason === 'wrong way') p.angle += Math.PI
    if (reason === 'rail') p.angle -= Math.PI / 2
    p.circuit!.charge = 1
    pulse({ ...gas, brake: reason === 'brake', go: reason === 'no gas' ? 0 : 1 })
    expect(p.circuit!.charge).toBe(0)
    expect(p.circuit!.source).toBeUndefined()
    if (reason === 'wrong way') expect(wrongWay(p)).toBe(true)
  })

  it('preserves an old split but refuses extra gates from a jump off the track', () => {
    const { t, p, w, pulse, placeAt } = lineUp(2)
    placeAt(loop + 20)
    p.circuit!.split = [13720]
    p.circuit!.charge = 1
    p.circuit!.turbo = 1800
    Object.assign(w.people[1], track(loop + 17.9))
    Object.assign(p, { x: 48, z: 2 })
    pulse()
    expect(p.progress).toBeLessThanOrEqual(loop + 20)
    expect(p.gate).toBe(11)
    expect(p.circuit!.split).toEqual([13720])
    expect(p.circuit!.charge).toBe(0)
    expect(p.circuit!.turbo).toBe(0)
    expect(dist(p, w.people[1])).toBeGreaterThan(2.45)
    expect(wrongWay(p)).toBe(false)
    resetKart(w, p, t.now)
    expect(p.progress).toBeLessThan(loop + 20)
    expect(kartLap(p)).toBe(2)
  })

  it('keeps a pad burst and the lap clock frozen under a real SWAT interruption', () => {
    const { g, t, p, w, placeAt, pulse } = lineUp(6)
    const pad = boostPads[0]
    placeAt(pad.t - 0.21, pad.r)
    pulse()
    expect(p.circuit?.source).toBe('pad')
    const start = g.now - w.trackStart,
      before = structuredClone(p.circuit),
      limit = w.limit - g.now
    w.people.forEach((q) => (q.hiddenUntil = g.now + 60000))
    t.raid.begin()
    expect(w.raid).toBeDefined()
    for (let n = 0; w.raid && n < 640; n++) g.advance(g.now + 40)
    expect(w.step).toBe('race')
    expect(g.now - w.trackStart).toBe(start)
    expect(w.limit - g.now).toBe(limit)
    expect(p.circuit).toEqual(before)
    expect(padLeft(p, g.now - w.trackStart)).toBe(1)
    pulse()
    expect(p.boostUntil! - g.now).toBe(turboMs.pad - 40)
  })

  it.each([0, 1, 2])('all six rivals earn three separate timed laps with skill %i', (skill) => {
    const { g, w, t } = lineUp(6)
    t.s.skill = skill
    for (let n = 0; n < 1450 && w.people.some((q) => !q.finish); n++) {
      g.now += 50
      for (let i = 0; i < 6; i++) t.race(i, gas, 0.05, true)
    }
    for (const q of w.people) {
      expect(q.gate).toBe(laps * gates)
      expect(q.circuit!.split).toHaveLength(laps)
      expect(Math.min(...q.circuit!.split)).toBeGreaterThan(7000)
      expect(q.circuit!.split.reduce((a, b) => a + b)).toBe(q.finish)
      expect(q.finish).toBeLessThan(62500)
      expect(q.finish).toBeGreaterThan(24000)
      expect(q.speed).toBe(0)
    }
    expect(Math.min(...w.people.map((q) => rank(w, q)))).toBe(1)
  })

  it('can be driven with digital presses from every grid slot', () => {
    for (let slot = 0; slot < 6; slot++) {
      const { p, pulse, t } = lineUp(0)
      t.mount(0, slot)
      expect(dist(p, grid(slot))).toBeLessThan(0.01)
      for (let j = 0; !p.finish && j < 1200; j++) {
        const a = roadPoint(p),
          dir = track(a.t + 5.2, 10.2)
        const tip = bendAt((a.t + p.speed * 0.09) % loop)
        const error = angle(Math.atan2(dir.x - p.x, p.z - dir.z) - p.angle)
        const steer = tip.inTurn ? 1 : Math.abs(error) > 0.19 ? Math.sign(error) : 0
        pulse({ ...gas, steer }, 50)
      }
      expect(p.gate).toBe(30)
      expect(p.finish).toBeGreaterThan(0)
      expect(p.finish).toBeLessThan(42000)
    }
  })

  it('parks by finishing order and leaves a timed-out driver within reach of the exit', () => {
    const { t, w } = lineUp(6)
    w.people.forEach((q, i) => {
      q.finish = i === 1 ? 0 : 37000 - i * 120
      q.progress = q.finish ? 3 * loop : 2.5 * loop
      q.speed = i === 1 ? 13 : 0
      q.gate = q.finish ? 30 : 25
    })
    t.finish()
    expect(t.s.order[0]).toBe(names[5])
    expect(t.s.order.at(-1)).toBe(names[1])
    expect(w.people[5].z).toBe(-16)
    for (const q of w.people) {
      expect(q.speed).toBe(0)
      expect(q.x).toBeGreaterThan(44)
      expect(q.z).toBeLessThan(-12)
      for (const other of w.people) if (q !== other) expect(dist(q, other)).toBeGreaterThan(2.22)
    }
  })
})
