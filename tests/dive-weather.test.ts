import { describe, expect, it } from 'vitest'
import * as T from 'three'
import { practice } from '../shared/festival/index.ts'
import dive, { projectDiver, type DiveState } from '../shared/festival/dive.ts'
import { airRadius, clearance, finals, tau, waveAt } from '../shared/festival/dive-course.ts'
import { flightPose, sightLine } from '../src/festival/dive-flight'
import createDive from '../src/festival/dive'
import type { ViewFrame } from '../src/festival/view'
import { landingSalute } from '../src/festival/dive-landing'
import { Obstacle, speedStreaks } from '../src/festival/dive-hazards'
import { release } from '../src/festival/dive-art'
import { flightMix } from '../src/festival/dive-audio'

function weather(brake = false) {
  const m = practice(14, dive.duration, 21)
  for (const a of m.people) a.bot = false
  const d = dive.init(m)
  d.wave = 4
  const w = waveAt(d.seed, d.wave)
  m.elapsed = w.open
  const p = d.crew[0]
  Object.assign(p, { jump: 0, x: 0, z: 0 })
  m.people[0].pad.hold = brake
  const advance = (ms: number, step = 40, event: DiveState = d) => {
    for (let k = 0; k < ms; k += step) {
      const elapsed = Math.min(ms - k, step)
      m.elapsed += elapsed
      dive.tick(event, m, elapsed * 0.001)
    }
  }
  return { d, m, p, w, advance }
}

describe('Cloud Nine · wind and formations', () => {
  it('keeps the first approach in sync with the falling altimeter from reveal to contact', () => {
    const scene = new T.Group()
    const w = waveAt(654, 0)
    const gate = new Obstacle(scene, w)
    const height = (ms: number) => flightPose(ms, 280, -1, false, 1.65).altitude
    for (const now of [w.open, w.at - 1500, w.at - 125, w.at]) {
      gate.move(now, false)
      expect(-gate.root.position.y / 0.184).toBeCloseTo(height(now) - height(w.at), 5)
    }
    gate.dispose()
    expect(scene.children).toHaveLength(0)
  })

  it('counts down to touchdown once there is a winner', () => {
    const { d } = weather()
    const frame = { event: { duration: dive.duration, data: d }, time: 30500 } as ViewFrame<DiveState>
    const game = createDive()
    expect(game.remaining?.(frame)).toBe(dive.duration - frame.time)
    Object.assign(d, { won: 30000, winner: 2 })
    expect(game.remaining?.(frame)).toBe(3960)
    frame.time = 35000
    expect(game.remaining?.(frame)).toBe(0)
    game.dispose?.()
  })

  it('drops the unused final eyes from the clock in a two-pilot finish', () => {
    const { d } = weather()
    d.wave = finals
    for (const p of d.crew.slice(2)) p.out = ++d.outs
    const time = waveAt(d.seed, finals).at - 280
    const frame = {
      s: { players: d.crew.map(() => ({})) },
      event: { duration: dive.duration, data: d },
      time,
    } as ViewFrame<DiveState>
    const game = createDive()
    expect(game.remaining?.(frame)).toBe(4740)
    game.dispose?.()
  })

  it('leans the visible slipstream with the crosswind and hides it for reduced motion', () => {
    const lane = new T.Group()
    const stream = speedStreaks(lane)
    const mesh = lane.children[0] as T.LineSegments
    const pos = mesh.geometry.getAttribute('position')
    stream.update(358, 0.72)
    expect(pos.getX(1)).toBeCloseTo(pos.getX(0))
    stream.update(358, 0.72, 2.3, -1.19)
    expect(pos.getX(1)).toBeGreaterThan(pos.getX(0))
    expect(pos.getZ(1)).toBeLessThan(pos.getZ(0))
    stream.update(358, 0, 2.3, -1.19)
    expect(mesh.visible).toBe(false)
    stream.dispose()
    expect(lane.children).toHaveLength(0)
  })
  it('warns when the current spot looks clear but wind will push the pilot through a cloud', () => {
    const { p, w } = weather()
    const center = w.zones[0]
    Object.assign(p, { x: center.x, z: center.z })
    const a = sightLine(w, p, w.open, 0, 0, 0, { x: 0, z: 0 })
    const b = sightLine(w, p, w.open, 0, 0, 0, { x: 0, z: 0, braking: true })
    expect(a.inside).toBe(true)
    expect(a.clear).toBe(false)
    expect(b.clear).toBe(true)
    expect(b.crossing.x).toBeCloseTo(center.x, 0)
    expect(b.crossing.z).toBeCloseTo(center.z, 0)
  })

  it('warns the farthest finalist inside the ring and updates as the other pilot drifts away', () => {
    const { d, p } = weather()
    const w = waveAt(d.seed, finals)
    const [{ x, z }] = w.zones
    Object.assign(p, { x: x + 1.2, z })
    const other = { ...p, x: x + 0.32 }
    const line = () => sightLine(w, p, w.open + 600, 1, 0, 0, { x: 0, z: 0 }, [other])
    expect(clearance(w, p.x, p.z)).toBeGreaterThan(0)
    expect(line().clear).toBe(false)
    expect(line().margin).toBeCloseTo(-0.88)
    expect(line().targetRadius).toBeCloseTo(0.32)
    other.x = x - 1.8
    expect(line().clear).toBe(true)
    expect(line().margin).toBeCloseTo(0.6)
  })

  it('only raises the rush of air during a gust, easing it while braced', () => {
    const v = flightPose(22000, 450, -1, false, 1.55)
    const base = flightMix(22000, v, -10000)
    const wind = flightMix(22000, v, -10000, 1)
    const brake = flightMix(22000, v, -10000, 1, true)
    expect(wind.cutoff).toBeGreaterThan(base.cutoff)
    expect(brake.wind).toBeLessThan(wind.wind)
    expect(brake.engine).toBe(0)
    const landed = flightPose(26420, 450, 22000, false, 1.55)
    expect(flightMix(26420, landed, -10000, 1).wind).toBe(0)
  })

  it('anchors the finish to the island, freezes during raids and honours reduced effects', () => {
    const island = new T.Group()
    const effects = landingSalute(island)
    const pieces = island.children[0] as T.Mesh
    effects(1100, false)
    expect(pieces.visible).toBe(false)
    effects(3220, false)
    expect(pieces.visible).toBe(true)
    const vertices = pieces.geometry.getAttribute('position')
    const snap = [...vertices.array]
    expect(snap.every(Number.isFinite)).toBe(true)
    expect(snap.some((n) => n > 2)).toBe(true)
    effects(3220, false)
    expect([...vertices.array]).toEqual(snap)
    effects(3650, false)
    expect([...vertices.array]).not.toEqual(snap)
    effects(3650, true)
    expect(pieces.visible).toBe(false)
    release(island)
    expect(island.children).toHaveLength(0)
  })
  it('lets a pilot hold the brake against a gust without moving the arena', () => {
    const open = weather(),
      held = weather(true)
    open.advance(2360)
    held.advance(2360)
    expect(Math.hypot(open.p.x, open.p.z)).toBeGreaterThan(1.8)
    expect(Math.hypot(held.p.x, held.p.z)).toBeLessThan(0.38)
    expect(open.w).toEqual(held.w)
    expect(waveAt(open.d.seed, 0).wind).toBeUndefined()
  })

  it.each([20, 50, 80])('predicts a crosswind through a paused and reloaded %i ms connection', (step) => {
    const { m, d, p, advance, w } = weather()
    advance(770, step)
    const copy = JSON.stringify(d)
    const estimate = projectDiver(p, 0.42, 0, m.elapsed, 1220, 0, 0, false, 0, w)
    dive.tick(d, m, 0)
    expect(JSON.stringify(d)).toBe(copy)
    const saved: DiveState = JSON.parse(copy)
    m.people[0].pad.steer = 0.42
    advance(1220, step, saved)
    expect(Math.hypot(estimate.x - saved.crew[0].x, estimate.z - saved.crew[0].z)).toBeLessThan(0.04)
  })

  it('predicts an active radar tap including its braking distance without disclosing it to others', () => {
    const { d, m, p, advance, w } = weather()
    advance(400)
    dive.act(d, m, 0, 'aim:205:-116')
    const forecast = projectDiver(p, 0, 0, m.elapsed, 865, 0, 0, false, 0, w)
    expect(dive.view!(d, -1).crew[0].aim).toBeUndefined()
    advance(865)
    expect(Math.hypot(forecast.x - p.x, forecast.z - p.z)).toBeLessThan(0.04)
    expect(Math.hypot(forecast.x - 2.05, forecast.z + 1.16)).toBeLessThan(0.33)
  })

  it('varies the formations while preserving a broad escape on every regular approach', () => {
    const families = new Map<string, Set<string>>()
    let smallest = Infinity
    for (let seed = 0; seed < 96; seed++) {
      for (let wave = 0; wave < finals; wave++) {
        const w = waveAt(seed, wave)
        const shapes = families.get(w.kind) ?? new Set<string>()
        shapes.add(w.pattern ?? 'standard')
        families.set(w.kind, shapes)
        let best = clearance(w, 0, 0)
        for (let n = 0; n < 48; n++) {
          const a = (n * tau) / 48
          for (const r of [2.5, 4, airRadius - 0.21])
            best = Math.max(best, clearance(w, r * Math.sin(a), r * Math.cos(a)))
        }
        smallest = Math.min(smallest, best)
      }
    }
    expect(smallest).toBeGreaterThan(0.55)
    for (const kind of ['plane', 'gulls', 'parcel', 'balloon'])
      expect(families.get(kind)?.size, kind).toBeGreaterThan(1)
  })

  it('does not favour the outer seats in a three-way dead heat after other seats leave', () => {
    let first = 0
    for (let seed = 0; seed < 600; seed++) {
      const { m, d } = weather()
      m.people.forEach((a) => (a.active = [0, 1, 5].includes(a.i)))
      Object.assign(d, { seed, wave: finals })
      const w = waveAt(seed, finals)
      for (const p of d.crew) Object.assign(p, { jump: 0, x: 0, z: 0 })
      m.elapsed = w.at
      dive.tick(d, m, 0.04)
      m.elapsed = waveAt(seed, finals + 1).at
      dive.tick(d, m, 0.04)
      first += Number(d.winner === 0)
    }
    expect(first).toBeGreaterThan(164)
    expect(first).toBeLessThan(236)
  })
})
