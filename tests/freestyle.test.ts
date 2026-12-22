import { expect, it, describe } from 'vitest'
import { practice } from '../shared/festival/index'
import alpine, { duration } from '../shared/festival/alpine'
import { runAt, parkFeature, marker, type ParkFeature } from '../shared/festival/alpine-course'
import { freestyleMove, jumpLength } from '../shared/festival/freestyle'
import { snowPose } from '../src/festival/freestyle'
import type { Stroke } from '../shared/festival/flick'

function start(stop: 55 | 56, feature: ParkFeature, key?: Stroke, dt = 40) {
  const r = runAt(stop),
    m = practice(stop, duration, 55192)
  m.elapsed = 3800
  for (const a of m.people) {
    a.active = a.i === 2
    a.bot = false
  }
  const a = m.people[2],
    d = alpine.init(m),
    p = d.crew[2]!
  const n = Array.from({ length: r.count }, (_, i) => i).find((i) => parkFeature(r, i) === feature)!
  const q = marker(r, d.seed, n)
  const run = (ms: number) => {
    while (ms > 0) {
      const step = Math.min(ms, dt)
      m.elapsed += step
      ms -= step
      alpine.tick(d, m, step / 1000)
    }
  }
  const act = (code: string) => alpine.act(d, m, 2, code)
  if (key) act('charge')
  run(560)
  Object.assign(p, { s: q.s - 0.21 * r.pace, x: q.x, vx: 0, next: n, speed: r.pace, points: 0 })
  if (key) act('style:' + key)
  run(241)
  expect(p.park).toBe(feature)
  expect(p.set).toBeDefined()
  return { r, m, a, d, p, run, act, land: () => run(Math.max(0, p.set!.end - m.elapsed + 31)) }
}
for (const k of [55, 56] as const) {
  describe('freestyle ' + k, () => {
    it.each([10, 40, 79])('links different moves on the same jump and banks once, %i ms', (dt) => {
      const { m, p, r, run, act, land } = start(k, 'big air', 'kick', dt)
      const naked = start(k, 'big air')
      const initial = p.points
      expect(jumpLength(r, p)).toBeGreaterThan(jumpLength(r, naked.p))
      expect(p.set?.boost).toBeGreaterThan(0.92)
      expect(p.set?.moves).toEqual(['kick'])
      act('style:kick')
      act('style:front')
      expect(p.set?.moves).toHaveLength(1)
      run(412)
      act('style:shove')
      expect(p.set?.moves).toEqual(['kick', 'shove'])
      expect(p.points).toBe(initial)
      expect(p.tricks).toBe(0)
      expect(m.elapsed).toBeLessThan(p.set!.end)
      land()
      expect(p.points).toBeGreaterThan(initial + 50)
      expect(p.tricks).toBe(2)
      expect(p.moment).toBe('perfect')
      const after = p.points
      run(231)
      expect(p.points).toBe(after)
    })
    it('does not pay for a late flip, dropping the combo and speed', () => {
      const { p, run, act, m, land, r } = start(k, 'kicker')
      const earned = p.points
      run(p.set!.end - m.elapsed - 275)
      act('style:tre')
      land()
      expect(p.moment).toBe('bail')
      expect(p.points).toBe(earned)
      expect(p.speed).toBeLessThan(0.9 * r.pace)
      expect(p.chain).toBe(0)
    })
    it('grades a centred rail press independently from a grab', () => {
      const { p, land, r } = start(k, 'rail', 'kick')
      expect(freestyleMove(r, true, 'kick').name).not.toBe(freestyleMove(r, false, 'kick').name)
      expect(p.set?.slide).toBe(true)
      land()
      expect(p.tricks).toBe(1)
      expect(p.moment).not.toBe('bail')
    })
    it('rejects fabricated moves and cancels a frozen rider mid-flip', () => {
      const { p, act, run, a } = start(k, 'kicker')
      for (const cmd of ['style:__proto__', 'style:fake', 'style:constructor', 'style:double', 'bogus'])
        act(cmd)
      expect(p.set?.moves).toEqual([])
      act('style:shove')
      a.locked = true
      run(90)
      expect(p.tricks).toBe(0)
      expect(p.set?.slipped).toBe(true)
    })
    it('keeps the first-person horizon stable during the full third-person flip', () => {
      const { p, r } = start(k, 'big air', 'varial')
      const t = p.set!.at + p.set!.duration * 0.5
      const first = snowPose(r, p, t, true, false),
        third = snowPose(r, p, t, false, false),
        reduced = snowPose(r, p, t, false, true)
      expect(Math.max(Math.abs(first.tilt), Math.abs(first.bank))).toBeLessThan(0.6)
      expect(Math.max(Math.abs(third.tilt), Math.abs(third.bank))).toBeGreaterThan(3)
      expect(Math.max(Math.abs(reduced.tilt), Math.abs(reduced.bank))).toBeLessThan(0.6)
    })
    it('detaches move lists and snapshots without corrupting the real sequence', () => {
      const { d, p } = start(k, 'big air', 'pop')
      const snap = alpine.view!(d, 2)
      snap.crew[2]!.set!.moves.length = 0
      expect(p.set?.moves).toEqual(['pop'])
      expect(JSON.parse(JSON.stringify(snap))).toEqual(snap)
    })
  })
}
it('leaning hard right for a whole rail can throw you off', () => {
  const { p, a, run } = start(56, 'rail', 'heel')
  a.pad.steer = 1
  run(875)
  expect(p.set?.slipped).toBe(true)
  expect(p.moment).toEqual('bail')
})
