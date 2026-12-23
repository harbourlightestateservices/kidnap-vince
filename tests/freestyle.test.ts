import { expect, it, describe } from 'vitest'
import { practice } from '../shared/festival/index'
import alpine, { duration } from '../shared/festival/alpine'
import { runAt, parkFeature, marker, type ParkFeature } from '../shared/festival/alpine-course'
import { freestyleMove, jumpLength, linkOffer } from '../shared/festival/freestyle'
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

it.each([55, 56] as const)('rewards the first move at the top of the jump only once in %i', (k) => {
  const tap = (phase: number) => {
    const { m, p, run, act, land } = start(k, 'big air')
    run(p.jump + (p.set!.end - p.jump) * phase - m.elapsed)
    act('style:pop')
    act('style:pop')
    land()
    expect(p.tricks).toBe(1)
    expect(p.set!.landing).toBe('stomp')
    return p.gain
  }
  expect(tap(0.41)).toBeGreaterThan(tap(0.06))
})

it('opens the link cue during the buffer, then hides it for a queued, full or short set', () => {
  const { r, p, m, act, run } = start(55, 'big air', 'kick')
  const set = p.set!
  expect(linkOffer(r, set, m.elapsed)).toBe(false)
  run(set.at + set.duration - m.elapsed - 103)
  expect(linkOffer(r, set, m.elapsed)).toBe(true)
  act('style:heel')
  expect(linkOffer(r, set, m.elapsed)).toBe(false)
  run(456)
  expect(linkOffer(r, set, m.elapsed)).toBe(false)
  const other = start(56, 'kicker')
  expect(linkOffer(other.r, other.p.set!, other.p.set!.end - 121)).toBe(false)
})

it.each([55, 56] as const)(
  'buffers one near-finish link without cutting the first trick short in %i',
  (k) => {
    const { p, m, run, act, land } = start(k, 'big air', 'kick')
    const set = p.set!
    act('style:hard')
    run(set.at + set.duration - m.elapsed - 98)
    act('style:front')
    act('style:heel')
    run(72)
    expect(set.moves).toEqual(['kick'])
    run(72)
    expect(set.moves).toEqual(['kick', 'front'])
    land()
    expect(p.tricks).toBe(2)
    expect(set.slipped).toBe(false)
  },
)

it('transfers the held lip angle into the next rail trick instead of snapping to straight', () => {
  const { p, r, m, run, act } = start(56, 'rail', 'kick')
  run(341)
  const before = snowPose(r, p, m.elapsed, false, false)
  expect(before.yaw).toBeLessThan(-1)
  act('style:heel')
  const after = snowPose(r, p, m.elapsed, false, false)
  expect(after.yaw).toBeCloseTo(before.yaw, 2)
  expect(after.bank).toBeCloseTo(before.bank, 2)
  expect(snowPose(r, p, m.elapsed + 256, false, false).yaw).toBeGreaterThan(0.78)
})

it.each([55, 56] as const)(
  'banks rail tricks once the equipment touches snow, even under braking in %i',
  (k) => {
    const { p, r, m, a, run } = start(k, 'rail', 'kick')
    a.pad.go = -1
    const initial = p.points
    run(p.set!.end - m.elapsed + 1)
    expect(p.y).toBeGreaterThan(0)
    expect(p.points).toBe(initial)
    run(271)
    expect(p.y).toBe(0)
    expect(p.tricks).toBe(1)
    expect(p.points).toBeGreaterThan(initial)
    const landed = snowPose(r, p, p.at + 85, false, false)
    expect(landed.crouch).toBeGreaterThan(0.23)
    expect(snowPose(r, p, p.at + 520, false, false).crouch).toBeLessThan(0.05)
  },
)

it.each([55, 56] as const)('rewards a square landing over skidding sideways into the snow in %i', (k) => {
  const straight = start(k, 'big air', 'kick')
  const skid = start(k, 'big air', 'kick')
  const wait = skid.p.set!.end - skid.m.elapsed - 440
  straight.run(wait)
  skid.run(wait)
  skid.a.pad.steer = -Math.sign(skid.p.x)
  straight.land()
  skid.land()
  expect(skid.p.tricks).toBe(1)
  expect(straight.p.gain).toBeGreaterThan(skid.p.gain)
  expect(straight.p.speed).toBeGreaterThan(skid.p.speed * 1.045)
})

it('lets the skier extend at takeoff before tucking, then open for a catch', () => {
  const { p, r } = start(55, 'big air', 'kick')
  const startPose = snowPose(r, p, p.jump, false, false)
  const flex = (dt: number) => snowPose(r, p, p.jump + dt, false, false).crouch
  expect(startPose.crouch).toBeGreaterThan(0.5)
  expect(flex(80)).toBeLessThan(flex(182))
  expect(flex(182)).toBeGreaterThan(0.75)
  expect(snowPose(r, p, p.set!.end - 50, false, false).crouch).toBeLessThan(0.25)
})

it('distinguishes a tucked spread eagle from a hand grab and keeps the camera level on a 270', () => {
  const skier = start(55, 'big air', 'pop')
  const star = snowPose(skier.r, skier.p, skier.p.set!.at + 145, false, false)
  expect(star.splay).toBeGreaterThan(0.85)
  expect(star.grip).toBe(0)
  const rider = start(56, 'rail', 'varial')
  const now = rider.p.set!.at + 404
  expect(Math.abs(snowPose(rider.r, rider.p, now, true, false).yaw)).toBeLessThan(0.75)
  expect(Math.abs(snowPose(rider.r, rider.p, now, false, false).yaw)).toBeGreaterThan(4.5)
})

it('clears a pending link when the move is cancelled before the catch', () => {
  const { p, act, run, land } = start(56, 'big air', 'kick')
  run(267)
  act('style:front')
  expect(p.set?.pending).toBe('front')
  act('reset')
  land()
  expect(p.tricks).toBe(1)
  expect(p.previous).toBe('kick')
})

it('keeps reduced motion level on a linked rodeo and its switch landing', () => {
  const { r, p, m, act, run, land } = start(56, 'big air', 'laser')
  run(1040)
  act('style:heel')
  expect(p.set!.moves).toEqual(['laser', 'heel'])
  expect(Math.abs(snowPose(r, p, m.elapsed, false, true).yaw)).toBeLessThan(0.31)
  expect(Math.abs(snowPose(r, p, m.elapsed, false, false).yaw)).toBeGreaterThan(3)
  land()
  expect(p.switch).toBe(true)
  expect(Math.abs(snowPose(r, p, m.elapsed, false, true).yaw)).toBeLessThan(0.31)
})

it.each([55, 56] as const)(
  'carries speed up the kicker and commits to the takeoff velocity in %i',
  (stop) => {
    const attempt = (speed: number) => {
      const match = practice(stop, duration)
      const data = alpine.init(match)
      const run = runAt(stop)
      const p = data.crew[0]!
      const q = marker(run, data.seed, 0)
      match.people[0].bot = false
      match.elapsed = 5400
      Object.assign(p, { x: q.x, s: q.s - 0.04, speed: run.pace * speed })
      alpine.tick(data, match, 0.01)
      expect(p.park).toBe('kicker')
      const length = jumpLength(run, p)
      p.speed = run.pace
      match.elapsed += length * 0.4
      alpine.tick(data, match, length * 0.0004)
      return { length, y: p.y }
    }
    const tuck = attempt(1.156)
    const brake = attempt(0.812)
    expect(tuck.length - brake.length).toBeGreaterThan(69)
    expect(tuck.y - brake.y).toBeGreaterThan(0.19)
  },
)
