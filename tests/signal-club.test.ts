import { describe, expect, it } from 'vitest'
import * as T from 'three'
import { Game } from '../server/game'
import { names } from '../shared/data'
import { dist, eye, stopX, canWalk, visible, toward, type Input } from '../shared/sim'
import { laserTrace, tagDrone } from '../shared/activities'
import { blasterStations } from '../shared/signal'
import { signalFloor } from '../src/signal-floor'
import { resultsMarkup } from '../src/podium'

const x = stopX(2)
const neutral: Input = { seq: 0, go: 0, steer: 0, yaw: 0, pitch: 0 }
function club(seed = 37, players = 6) {
  const g = new Game(seed)
  for (const id of names) {
    g.join(id, id)
    g.input(id, { type: 'ready' })
  }
  g.input(names[0], { type: 'option', value: 'quick' })
  g.input(names[0], { type: 'start' })
  g.now = 1300
  const t = g.street!, w = t.w, s = g.s
  s.sus = 0
  delete w.chase
  delete w.hunt
  w.stop = w.trip = 2
  s.players.slice(players).forEach((a) => (a.caught = 'Earlier stop'))
  t.outing.arrive()
  for (let j = 0; j < players; j++) {
    w.people[j].seat = -1
    t.outing.use(j, 'order')
  }
  t.outing.after()
  const fire = (i = 0) => t.outing.use(i, 'fire')
  const tick = (i: number, dt = 0.04) => t.outing.tick(i, dt, false, neutral)
  return { g, t, w, s, p: w.people[0], fire, tick }
}

describe('Signal Laser Club', () => {
  it('explains a win on shot count and identifies an exact draw at the podium', () => {
    for (const shots of [4, 7]) {
      const { s, w, t, g } = club(18, 2)
      for (let i = 0; i < 2; i++) {
        const tries = i ? shots : 4
        w.people[i].tries = tries
        s.players[i].score = 3
        s.players[i].secondary = -tries
      }
      g.now = w.limit
      t.outing.after()
      expect(w.step).toBe('places')
      if (shots === 7) expect(s.order[0]).toBe(names[0])
      expect(resultsMarkup(s, names[0])).toContain(shots === 4 ? 'Draw for first pick' : 'Fewer shots')
    }
  })
  it('moves the rendered wall to the server ray and clears that sightline on the next visit', () => {
    const parent = new T.Group()
    const layout = signalFloor(parent)
    const ray = new T.Raycaster(new T.Vector3(-8, 1.68, -16.7), new T.Vector3(0, 0, 1), 0, 5)
    layout(1, true)
    parent.updateMatrixWorld()
    expect(ray.intersectObjects(parent.children, true)[0].distance).toBeCloseTo(3.2, 1)
    layout(0, true)
    parent.updateMatrixWorld()
    expect(ray.intersectObjects(parent.children, true)).toHaveLength(0)
    layout(undefined, false)
    expect(parent.children[0].visible).toBe(false)
  })

  it('a searching rival takes the nearest clear rapid station without tracking enemies through cover', () => {
    const { g, t, w, p } = club(56, 2)
    w.signal = 0
    g.now = w.goal + 4600
    Object.assign(p, { x: x - 8, z: -11.85, yaw: Math.PI, pitch: -0.08 })
    Object.assign(w.people[1], { x: x + 9, z: -11.85 })
    for (let n = 0; n < 15; n++) {
      t.outing.tick(0, 0.05, true, neutral)
      g.now += 50
    }
    expect(p.blaster?.mode).toBe('rapid')
    expect(p.tries).toBe(0)
  })

  it('rivals at each difficulty can find each other and score on every floor', () => {
    const scores = []
    for (let plan = 0; plan < 3; plan++) {
      for (let skill = 0; skill < 3; skill++) {
        const { s, w, g } = club(55)
        s.skill = skill
        s.players.forEach((a) => a.online = false)
        w.signal = plan
        for (let ms = 0; w.step === 'activity' && ms < 82000; ms += 80) g.advance(g.now + 80)
        expect(w.step).toBe('places')
        const sum = s.players.reduce((n,a) => n + a.score, 0)
        expect(sum).toBeGreaterThan(25)
        scores.push(sum)
        expect(s.players.every((a,i) => a.score === w.people[i].work && a.score <= w.people[i].tries)).toBe(true)
      }
    }
    for (let i = 0; i < scores.length; i += 3) {
      expect(scores[i + 1]).toBeGreaterThan(scores[i])
      expect(scores[i + 2]).toBeGreaterThan(scores[i + 1])
    }
  }, 14000)

  it('swaps cadence for a forgiving sight line, while keeping every tag worth one', () => {
    for (const [mode, expected] of [['standard', [true, false]], ['rapid', [false, false]], ['focus', [true, true]]] as const) {
      for (let n = 0; n < 2; n++) {
        const { g, w, p, tick, fire, s } = club(25, 2)
        g.now = w.goal + 500
        if (mode !== 'standard') {
          Object.assign(p, { x: x + (mode === 'rapid' ? -8 : 8), z: -9.5 })
          tick(0)
        }
        Object.assign(p, { x: x - 15, z: -20, yaw: Math.PI, pitch: -0.08 })
        Object.assign(w.people[1], { x: p.x + [0.59, 0.8][n], z: -10 })
        fire()
        expect(s.players[0].score).toBe(Number(expected[n]))
        expect(p.beam?.mode ?? 'standard').toBe(mode)
      }
    }
  })

  it('applies the same Rapid and Focus tradeoff when the last player is shooting the drone', () => {
    for (const [mode, expected] of [['standard', [true, false]], ['rapid', [false, false]], ['focus', [true, true]]] as const) {
      const { w, s, g, p } = club(18, 1)
      g.now = w.goal
      if (mode !== 'standard') p.blaster = { mode, end: 9000, onPad: false }
      const drone = tagDrone(w, 0, g.now)
      for (const [i, gap] of [0.55, 0.84].entries()) {
        p.x = drone.x + gap
        p.z = drone.z - 8
        const trace = laserTrace(w, s, 0, g.now, { yaw: Math.PI, pitch: Math.atan2(drone.y - eye(p, 0), 8) })
        expect(trace.kind === 'drone').toBe(expected[i])
      }
    }
  })

  it('keeps the same equipment time and layout after a real interruption', () => {
    const { g, t, p, tick, w } = club(23)
    g.now = w.goal + 1400
    Object.assign(p, { x: x - 8, z: -9.5 })
    tick(0)
    const before = { time: g.now - w.goal, gear: structuredClone(p.blaster), floor: w.signal }
    w.people.forEach((q) => q.hiddenUntil = g.now + 60000)
    t.raid.begin()
    expect(w.raid).toBeDefined()
    w.raid!.until = g.now + 100
    for (let n = 0; w.raid && n < 500; n++) g.advance(g.now + 50)
    expect(w.step).toBe('activity')
    expect({ time: g.now - w.goal, gear: p.blaster, floor: w.signal }).toEqual(before)
  })

  it.each([0, 1, 2])('two rivals can search for each other on plan %i without a fixed target', (plan) => {
    const { s, w, g } = club(29, 2)
    s.skill = 1
    s.players.forEach((a) => a.online = false)
    w.signal = plan
    for (let ms = 0; w.step === 'activity' && ms < 85000; ms += 50) g.advance(g.now + 50)
    expect(w.step).toBe('places')
    expect(s.order).toHaveLength(2)
    expect(s.players[0].score + s.players[1].score).toBeGreaterThan(3)
    for (const a of s.players.slice(0, 2)) expect(a.secondary).toBeLessThan(0)
  })
  it('draws three symmetric obstacle sets and leaves every opening lane safe for the countdown', () => {
    const floors = new Set<number>()
    for (let seed = 15; seed < 36; seed++) {
      const { g, t, w, s, fire } = club(seed)
      floors.add(w.signal!)
      for (const [i, p] of w.people.entries()) {
        const start = { x: p.x, z: p.z }
        fire(i)
        t.outing.tick(i, 0.05, false, { ...neutral, go: 1, hold: true })
        expect(p).toMatchObject({ ...start, tries: 0 })
        expect(canWalk(p, w.van, w)).toBe(true)
        const opening = laserTrace(w, s, i, g.now)
        expect(opening.kind).not.toBe('hit')
        expect(dist(opening, p)).toBeGreaterThan(9)
        for (const q of w.people) if (p !== q) expect(dist(p, q)).toBeGreaterThan(12)
      }
    }
    expect(floors.size).toBe(3)
  })

  it.each([0, 1, 2])('every spawn and station connects on foot on floor %i', (plan) => {
    const { w, p } = club()
    w.signal = plan
    const walk = [{ x: p.x, z: p.z }]
    const reachable = new Set([p.x + '/' + p.z])
    const deltas = [[0, 0.5], [0, -0.5], [0.5, 0], [-0.5, 0]]
    for (const q of walk) {
      for (const [dx, dz] of deltas) {
        const next = { x: q.x + dx, z: q.z + dz }
        const id = next.x + '/' + next.z
        if (reachable.has(id) || !canWalk(next, w.van, w)) continue
        reachable.add(id)
        walk.push(next)
      }
    }
    for (const q of w.people) expect(reachable.has(q.x + '/' + q.z)).toBe(true)
    for (const pad of blasterStations) expect(reachable.has(x + pad.x + '/' + pad.z)).toBe(true)
  })

  it('a round-specific barrier blocks feet, shots, hints and enemy nameplates together', () => {
    const { g, w, s, p, fire } = club(21, 2)
    g.now = w.goal + 1000
    w.signal = 1
    Object.assign(p, { x: x - 8, z: -16.7, yaw: Math.PI, pitch: -0.08 })
    const q = w.people[1]
    Object.assign(q, { x: x - 8, z: -10.6 })
    expect(canWalk({ x: x - 8, z: -12.8 }, w.van, w)).toBe(false)
    expect(visible(p, q, x, w.signal)).toBe(false)
    fire()
    expect(p.beam?.kind).toBe('cover')
    expect(p.beam?.z).toBeCloseTo(-13.5)
    expect(s.players[0].score).toBe(0)
    expect(p.beam?.correction).toBeUndefined()
    w.signal = 0
    expect(visible(p, q, x, w.signal)).toBe(true)
    expect(laserTrace(w, s, 0, g.now).target).toBe(1)
  })

  it('never bends a distant assisted shot around a solid wall', () => {
    const { g, w, s, p } = club(21, 2)
    g.now = w.goal + 1000
    w.signal = 0
    // The ray misses the right edge of the -10 bunker by 4 cm. The
    // runner's vest is still behind it, just within the assisted width.
    Object.assign(p, { x: x - 8.60, z: -22, yaw: Math.PI, pitch: -0.045 })
    Object.assign(w.people[1], { x: x - 9.18, z: -12 })
    const beam = laserTrace(w, s, 0, g.now)
    expect(beam.target).toBe(-1)
    expect(beam.correction).toBeUndefined()
  })

  it.each(['rapid', 'focus'] as const)('a %s station changes the shot, wears off and needs a fresh crossing', (mode) => {
    const { g, w, p, tick, fire } = club(29, 2)
    g.now = w.goal + 800
    Object.assign(p, { x: x + (mode === 'rapid' ? -8 : 8), z: -9.5 })
    tick(0)
    expect(p.blaster?.mode).toBe(mode)
    const expires = p.blaster!.end
    fire()
    if (mode === 'rapid') expect(p.until - g.now).toBeLessThan(300)
    else expect(p.until - g.now).toBeGreaterThan(450)
    g.now = w.goal + expires + 1
    tick(0)
    fire()
    expect(p.until - g.now).toBe(350)
    p.z += 2
    tick(0)
    p.z -= 2
    tick(0)
    expect(p.blaster!.end).toBeGreaterThan(expires)
  })

  it('keeps every solo drone reachable in each floor plan', () => {
    const { w, s } = club()
    for (let floor = 0; floor < 3; floor++) {
      w.signal = floor
      for (const [i, p] of w.people.entries()) {
        s.players.forEach((a, j) => a.caught = j === i ? '' : 'Earlier stop')
        for (const n of [0, 1, 3, 5, 8]) {
          p.work = n
          const now = w.goal + n * 500
          const q = tagDrone(w, i, now)
          const aim = { yaw: toward(p, q), pitch: Math.atan2(q.y - eye(p, i), dist(p, q)) }
          expect(laserTrace(w, s, i, now, aim).kind).toBe('drone')
        }
      }
    }
  })
})
