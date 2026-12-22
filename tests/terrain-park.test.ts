import { expect, it, describe } from 'vitest'
import { practice } from '../shared/festival/index.ts'
import alpine, { airTime, duration, parkMove, sliding } from '../shared/festival/alpine.ts'
import {
  lipHeight,
  marker,
  railRide,
  runAt,
  railWidth,
  parkFeature,
  railLength,
  ramp,
} from '../shared/festival/alpine-course.ts'
import { sportCamera } from '../src/festival/sport-camera.ts'

describe('Gull Summit terrain parks', () => {
  function attempt(k: 55 | 56, kind: 'box' | 'rail' | 'kicker' | 'big air', dx = 0) {
    const m = practice(k, duration, 443)
    m.people.forEach((p) => {
      p.active = p.i === 0
      p.bot = false
    })
    const d = alpine.init(m),
      r = runAt(k)
    const i = Array.from({ length: r.count }, (_, n) => n).find((n) => parkFeature(r, n) === kind)!
    const q = marker(r, d.seed, i)
    const p = d.crew[0]!
    m.elapsed = 6000
    Object.assign(p, { s: q.s - 0.04, x: q.x + dx, next: i, speed: r.pace })
    function tick(ms: number) {
      m.elapsed += ms
      alpine.tick(d, m, ms / 1000)
    }
    tick(10)
    return { m, p, q, r, d, tick }
  }
  for (const k of [55, 56] as const) {
    it.each(['box', 'rail'] as const)('locks only a centred approach onto the ' + k + ' %s', (kind) => {
      const { m, p, q, r, tick } = attempt(k, kind)
      expect(p.park).toBe(kind)
      expect(sliding(r, p)).toBe(true)
      expect(ramp(r, q, q.s, q.x)).toBeCloseTo(lipHeight(kind))
      tick(201)
      expect(p.y).toBeCloseTo(lipHeight(kind))
      if (k === 56) expect(parkMove(r, p, m.elapsed)).toBe('Press')
      tick(airTime(r))
      expect(p.s - q.s).toBeGreaterThan(railLength(r))
      expect(sliding(r, p)).toBe(false)
      expect(p.y).toBeCloseTo(0)
      const off = attempt(k, kind, railWidth(kind) + 0.12)
      expect(railRide(off.p.park)).toBe(false)
      expect(off.p.hits).toBe(1)
      expect(off.p.points).toBeLessThan(p.points)
      // Miss on the inside of the bend, away from the bank rebound.
      const missed = attempt(k, kind, -Math.sign(q.x) * 3.47)
      expect(missed.p.hits).toBe(0)
      expect(missed.p.park).toBeUndefined()
      expect(missed.p.points).toBe(0)
    })
    it('gives a big air kicker more height and comes down before the next gate on ' + k, () => {
      const a = attempt(k, 'kicker'),
        b = attempt(k, 'big air')
      const next = b.p.next
      for (const q of [a, b]) q.tick(airTime(q.r) * 0.5)
      expect(b.p.y).toBeGreaterThan(a.p.y + 0.5)
      b.tick(airTime(b.r) * 0.5 + 32)
      expect(b.p.y).toBeCloseTo(0)
      expect(b.p.next).toBe(next)
    })
  }
  it('only gives the eight requested sports a camera switch', () => {
    expect(Array.from({ length: 70 }, (_, i) => i).filter(sportCamera)).toEqual([
      53, 54, 55, 56, 57, 58, 59, 63,
    ])
  })
})
