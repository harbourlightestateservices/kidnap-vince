import { describe, it, expect } from 'vitest'
import { Group, Vector3 } from 'three'
import { showAxes } from '../src/axes'
import { buildCharter, deckHeight } from '../src/charter'
import { Game } from '../server/game'
import { names } from '../shared/data'
import { action, canWalk, dist, station, stopX, type Input } from '../shared/sim'

function visit(stop: number, entrants = 1) {
  const g = new Game(12)
  for (const id of names) {
    g.join(id, id)
    g.input(id, { type: 'ready' })
  }
  g.input(names[0], { type: 'option', value: 'quick' })
  g.input(names[0], { type: 'start' })
  const street = g.street!,
    outing = street.outing,
    w = street.w,
    s = g.s
  g.now = 1000
  s.sus = 20
  w.trip = w.stop = stop
  for (const player of s.players.slice(entrants)) player.caught = 'prior stop'
  outing.arrive()
  for (let i = 0; i < entrants; i++) {
    Object.assign(w.people[i], station(w, i), { yaw: Math.PI, seat: -1 })
    outing.use(i, 'order')
  }
  outing.after()
  const p = w.people[0],
    me = s.players[0]
  let seq = 0
  function input(values: Partial<Input> = {}) {
    street.control(me, {
      type: 'control',
      value: { seq: ++seq, yaw: p.yaw, pitch: p.pitch, go: 0, steer: 0, ...values },
    })
  }
  function run(ms: number, controls?: () => Partial<Input>) {
    for (let n = 0; n < ms && w.step === 'activity'; n += 50) {
      if (controls) input(controls())
      g.advance(g.now + 50)
    }
  }
  return { g, w, s, p, me, run, input, outing }
}

describe('counter service', () => {
  it.each([1, 3, 5, 7])('requires five individual actions and rewards a clean order at stop %i', (stop) => {
    const { w, p, s, me, run, g } = visit(stop)
    expect(w.step).toBe('activity')
    expect(action(w, 0, s)?.id).toBe('prepare')
    run(23950, () => {
      if (p.until > g.now) return {}
      if (stop === 1) return { hold: p.energy < p.extra }
      if (stop === 3) return { use: Math.abs(p.extra - p.energy) < 0.08 ? 'prepare' : '' }
      if (stop === 5)
        return Math.abs(p.extra - p.energy) < 0.08
          ? { use: 'prepare' }
          : { steer: Math.sign(p.extra - p.energy) }
      return p.extra === 0.5 ? { use: 'prepare' } : { steer: 2 * p.extra - 1 }
    })
    expect(p.tries).toBe(5)
    expect(p.work).toBe(5)
    expect(s.sus).toBeLessThan(20)
    expect(me.status).toBe('')
    expect(p.carry).toBe(stop)
    expect(w.step).toBe('return')
    expect(me.history).toEqual([])
    expect(me.total).toBe(0)
  })
  it('spilling coffee on a continuous hold cannot perfect an order', () => {
    const { run, p, s } = visit(1)
    run(25000, () => ({ hold: true }))
    expect(p.work).toBe(0)
    expect(s.sus).toBeGreaterThan(20)
  })
  it('only a botched sundae triggers Brain Freeze and service still ends on timeout', () => {
    const { run, me, w, s } = visit(5)
    expect(me.status).toBe('')
    run(25000)
    expect(me.status).toBe('Brain Freeze')
    expect(w.step).toBe('return')
    expect(s.sus).toBeGreaterThan(20)
  })
  it('cannot spam the same basket input to skip several steps in one frame', () => {
    const { run, p, outing } = visit(7)
    run(1300)
    for (let n = 0; n < 15; n++) outing.use(0, 'prepare')
    expect(p.tries).toBe(1)
  })
})
describe('live games', () => {
  it.each([2, 4, 6, 8])('keeps stop %i playable for a minute and records one result', (stop) => {
    const { w, run, s, me } = visit(stop)
    s.sus = 0 // Time an uninterrupted round, starting with a clean meter.
    run(58000)
    expect(w.step).toBe('activity')
    run(25000)
    expect(w.step).toBe('places')
    expect(s.order).toEqual([names[0]])
    expect(me.history).toHaveLength(1)
  })
  it('holds six separate, playable spawns through a synchronized countdown', () => {
    const { w, p, g, run, input } = visit(2, 6)
    const starts = w.people.map(({ x, z }) => ({ x, z }))
    for (const [i, a] of starts.entries()) {
      expect(canWalk(a, w.van, w)).toBe(true)
      for (const b of starts.slice(i + 1)) expect(dist(a, b)).toBeGreaterThan(11)
    }
    expect(canWalk({ x: stopX(2) + 14, z: 7 }, w.van, w)).toBe(true)
    expect(canWalk({ x: stopX(2), z: -26 }, w.van, w)).toBe(false)
    for (const id of names.slice(1)) g.drop(id)
    run(2950, () => ({ go: 1, use: 'fire' }))
    w.people.forEach((q, j) => expect(q).toMatchObject({ ...starts[j], tries: 0 }))
    run(100)
    input({ use: 'fire' })
    expect(p.tries).toBe(1)
    run(5000)
    expect(w.people.slice(1).some((q) => q.tries > 0)).toBe(true)
  })
  it('scores only hits, with no passive points or overheat lockout', () => {
    const { p, run, me } = visit(2)
    run(3100)
    Object.assign(p, { x: stopX(2) - 6, z: -13 })
    run(5000, () => ({ use: 'fire' }))
    expect(me.score).toBe(0)
    expect(p.tries).toBeGreaterThanOrEqual(10)
  })
  it('a shield blocks repeated laser tags without extending the original stun', () => {
    const { w, p, me, input, run } = visit(2, 2)
    run(3100)
    Object.assign(p, { x: stopX(2), z: -18, yaw: Math.PI })
    Object.assign(w.people[1], { x: p.x, z: -15 })
    input({ use: 'fire', pitch: -0.16 })
    expect(me.score).toBe(1)
    const shield = w.people[1].extra
    run(550)
    input({ use: 'fire' })
    expect(me.score).toBe(1)
    expect(w.people[1].extra).toBe(shield)
    for (let n = 0; n < 3; n++) {
      run(1900)
      input({ use: 'fire' })
    }
    expect(me.score).toBe(4)
  })
  it('registers the blade at contact with the moving board, not at release', () => {
    const { p, input, run, me } = visit(4)
    p.z = -18
    for (let n = 0; n < 3; n++) {
      input({ use: 'throw', pitch: -1 })
      run(n === 2 ? 3000 : 1500)
    }
    // Throw four, 6 s elapsed. Its target rises from 1.72 m to 2.10 m
    // during flight. Check the blade's local coordinates, including a miss.
    input({ use: 'throw', pitch: 0.29, yaw: Math.PI - 0.01 })
    expect(me.score).toBe(0)
    run(850)
    const hit = p.throws?.[3]
    expect(hit?.dx).toBeCloseTo(0.099, 2)
    expect(hit?.dy).toBeCloseTo(-0.13, 2)
    expect(hit?.points).toBe(10)
    expect(me.score).toBe(10)
    expect(p.throws?.[0].points).toBe(0)
    const target = new Group()
    target.position.set(p.x, 1.65, -8.11)
    showAxes(target, p, 6.2)
    expect(target.children[3].position.z).toBeLessThan(-5)
    showAxes(target, p, 6.85)
    const blade = target.children[3]
    expect(blade.visible).toBe(true)
    expect(target.children[0].visible).toBe(false)
    const y = target.position.y
    showAxes(target, p, 8.4)
    const tip = blade.getWorldPosition(new Vector3())
    expect(target.position.y).not.toBeCloseTo(y)
    expect(tip.x - p.x).toBeCloseTo(0.099, 2)
    expect(tip.y - target.position.y).toBeCloseTo(-0.13, 2)
    expect(tip.z).toBeCloseTo(-8.11, 2)
    run(3100)
    expect(me.score).toBe(10)
  })
  it('unlocks moving targets after the first end and caps the lane at nine axes', () => {
    const { w, p, input, s, run } = visit(4)
    p.z = -18
    for (let n = 0; n < 9; n++) {
      expect(action(w, 0, s)?.id).toBe('throw')
      input({ use: 'throw', pitch: 0.25 })
      run(3600)
    }
    expect(p.tries).toBe(9)
    expect(w.step).toBe('places')
  })
  it('carries all anglers offshore before casting and back to the pier before results', () => {
    const { p, w, run, input, g } = visit(6, 6)
    g.s.sus = 0
    const boat = buildCharter(new Group())
    const dock = p.z
    run(3500, () => ({ use: 'cast' }))
    expect(p.z).toBeGreaterThan(dock + 8)
    expect(p.tries).toBe(0)
    expect(w.people.every((q) => q.z === p.z)).toBe(true)
    boat.update(w, g.now, false)
    expect(boat.hull.position.z).toBeCloseTo(p.z)
    expect(boat.hull.position.y).toBeCloseTo(deckHeight(w, g.now, false))
    run(6000)
    expect(p.z).toBeGreaterThan(50)
    input({ use: 'cast' })
    expect(p.tries).toBe(1)
    const offshore = p.z
    run(66500)
    expect(p.z).toBeLessThan(offshore - 8)
    run(4500, () => ({ use: 'cast' }))
    expect(w.step).toBe('places')
    expect(p.tries).toBe(1)
    expect(p.z).toBeCloseTo(dock)
    boat.update(w, g.now, false)
    expect(boat.hull.position.z).toBeCloseTo(dock)
  })
  it('keeps the cast, splash and reel on the same clock through a patrol interruption', async () => {
    const { g, p, input, run, w } = visit(6)
    run(8600)
    input({ use: 'cast', pitch: 0.2 })
    run(200)
    expect(p.firedAt).toBeDefined()
    const { castFrame } = await import('../src/activityMotion')
    const start = p.firedAt!
    expect(castFrame(p, start + 200).swing).toBeGreaterThan(0.4)
    const airborne = castFrame(p, start + 720)
    expect(airborne.height).toBeGreaterThan(1)
    expect(airborne.distance).toBeLessThan(p.extra)
    expect(airborne.flight).toBeGreaterThan(0)
    expect(castFrame(p, start + 1230).splash).toBeGreaterThan(0)
    expect(castFrame(p, p.until).distance).toBeCloseTo(p.extra)
    expect(castFrame(p, p.until).flight).toBe(1)
    const before = castFrame(p, g.now)
    g.street!.raid.begin()
    expect(w.raid?.pursuit?.kind).toBe('sea')
    input({ use: 'ski' })
    expect(w.raid?.pursuit?.boarded[0]).toBe(true)
    for (let j = 0; j < 600 && w.raid; j++) {
      input({ go: 1 })
      g.advance(g.now + 50)
    }
    expect(w.step).toBe('activity')
    expect(castFrame(p, g.now)).toEqual(before)
    run(p.until - g.now + 650, () => ({ hold: true }))
    expect(castFrame(p, g.now).distance).toBeLessThan(p.extra)
    expect(castFrame(p, g.now).crank).toBeGreaterThan(0)
  })
  it('rewards controlled deep-water casts by weight and snaps an overtight line', () => {
    function land(pitch: number, controlled: boolean) {
      const { p, input, me, run } = visit(6)
      run(8500)
      input({ use: 'cast', pitch })
      run(16000, () => ({ hold: !controlled || p.energy < 0.6 }))
      expect(p.work).toBe(0)
      return [me.score, me.secondary]
    }
    const [kg, n] = land(0.23, true)
    expect(n).toBe(1)
    expect(kg).toBeGreaterThan(land(-0.5, true)[0])
    expect(land(0.23, false)).toEqual([0, 0])
  })
  it('makes an early wrong lean matter and leaves enough control for a clean ride', () => {
    const idle = visit(8),
      active = visit(8)
    idle.run(60000)
    active.run(60000, () => ({ steer: Math.min(1, Math.max(-1, -active.p.angle - active.p.energy * 3)) }))
    expect(idle.p.tries).toBeGreaterThanOrEqual(8)
    expect(active.me.score).toBeGreaterThanOrEqual(575)
    expect(active.me.score - idle.me.score).toBeGreaterThan(200)
  })
  it('stops an empty bull and restores the same saddle motion after a raid', async () => {
    const { bullFrame } = await import('../src/activityMotion')
    const { g, p, w, run } = visit(8)
    run(430)
    const before = bullFrame(w, p, g.now)
    expect(Math.abs(before.pitch)).toBeGreaterThan(0.02)
    expect(before.roll).toBeCloseTo(p.angle * 0.29)
    g.street!.raid.begin()
    expect(bullFrame(w, p, g.now)).toEqual({ pitch: 0, roll: 0 })
    w.raid!.until = g.now + 100
    for (let j = 0; j < 90 && w.raid; j++) g.advance(g.now + 50)
    expect(w.step).toBe('activity')
    expect(bullFrame(w, p, g.now)).toEqual(before)
    run(1100, () => ({ steer: 1 }))
    expect(p.finish).toBe(1)
    expect(bullFrame(w, p, g.now)).toEqual({ pitch: 0, roll: 0 })
  })
  it('remounts after a spill and only scores time spent in the saddle', () => {
    const { p, run, me } = visit(8)
    run(4500, () => ({ steer: 1 }))
    expect(p.tries).toBeGreaterThan(0)
    const score = me.score
    run(11000, () => ({ steer: Math.min(1, Math.max(-1, -p.angle - p.energy)) }))
    expect(me.score).toBeGreaterThan(score)
    expect(me.score).toBeLessThan(155)
  })
})
it.each([0, 1, 2])('keeps bot riders fallible at skill %i and rewards active balancing', (skill) => {
  const { g, s, run, me } = visit(8, 6)
  s.skill = skill
  for (const id of names.slice(1)) g.drop(id)
  run(28500)
  const scores = s.players.slice(1).map((q) => q.score)
  expect(new Set(scores).size).toBeGreaterThan(1)
  expect(Math.max(...scores)).toBeGreaterThan(me.score)
})
it('does not give a ninth-axe advantage to someone who skips all the throws', () => {
  const { w, run, p, input, s } = visit(4, 2)
  for (let n = 0; n < 9; n++) {
    input({ use: 'throw', pitch: -1 })
    run(3500)
  }
  expect(p.tries).toBe(9)
  run(31000)
  expect(s.order[0]).toBe(names[0])
})
