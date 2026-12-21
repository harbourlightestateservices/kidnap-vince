import { atPlaza } from './plaza'
import { it, expect } from 'vitest'
import { Game } from '../server/game'
import { names } from '../shared/data'
import { dist, toward, stopX, track, type Step } from '../shared/sim'

function setup(step: Step, stop = 0, humans = 2) {
  const g = new Game(9)
  for (const name of names.slice(0, humans)) {
    g.join(name, name)
    g.input(name, { type: 'ready' })
  }
  g.input(names[0], { type: 'option', value: 'quick' })
  g.input(names[0], { type: 'start' })
  atPlaza(g.street!)
  const sim = g.street!,
    w = sim.w
  function tick(ms: number) {
    for (let j = 0; j < ms; j += 50) g.advance(g.now + 50)
  }
  tick(150)
  w.stop = w.trip = stop
  sim.step(step, 55000)
  if (stop) {
    Object.assign(w.van, { x: stopX(stop) - 2, z: -31.4, yaw: Math.PI / 2 })
    w.people.forEach((p, i) => Object.assign(p, { x: stopX(stop) + i - 2.5, z: -19, inside: true }))
  }
  return { g, sim, w, tick, p: w.people[0] }
}

it('dispatches repeatedly from sustained high Sus with a quiet interval between searches', () => {
  const { g, w, tick } = setup('meet', 0, 6)
  for (const p of w.people) p.hiddenUntil = g.now + 150000
  tick(10000)
  expect(w.step).toBe('meet')
  g.s.sus = 100
  tick(9000)
  expect(w.step).toBe('squad')
  expect(w.raid?.interrupted).toBe('meet')
  const start = w.squadAt
  tick(24000)
  expect(w.step).toBe('meet')
  // A clean escape reduces Sus. Restore sustained pressure to test dispatch cooldown
  // independently of the now slower passive clock.
  expect(g.s.sus).toBeLessThan(65)
  g.s.sus = 100
  for (let i = 0; i < 60 && w.squadAt === start; i++) tick(1000)
  expect(w.step).toBe('squad')
  expect(w.squadAt! - start!).toBeGreaterThan(35000)
  expect(g.s.interrupts).toBeGreaterThanOrEqual(2)
})

it('gives actual warning time, sends officers to investigate and distinguishes exposed players from cover', async () => {
  const { g, sim, w, p, tick } = setup('meet')
  sim.raid.begin()
  const raid = w.raid!
  expect(raid.searchAt - g.now).toBeGreaterThanOrEqual(8000)
  const positions = raid.officers.map((o) => ({ ...o }))
  const { raidTarget } = await import('../shared/raid')
  for (let n = 1; n <= 156; n++) {
    const q = w.people[1],
      to = raidTarget(w, 1)
    g.input(names[1], {
      type: 'control',
      epoch: g.s.epoch,
      value: {
        seq: n,
        yaw: toward(q, to),
        pitch: 0,
        go: dist(q, to) > 0.2 ? 1 : 0,
        steer: 0,
        use: dist(q, to) <= 0.2 && !q.stance ? 'crouch' : '',
      },
    })
    tick(50)
  }
  expect(raid.officers.some((o, i) => dist(o, positions[i]) > 2)).toBe(true)
  expect(raid.exposure.every((e) => e === 0)).toBe(true)
  expect(raid.hidden[1]).toBe(true)
  tick(12500)
  expect(g.s.players[0].caught).toBeTruthy()
  expect(p.arrestedAt).toBeGreaterThan(raid.searchAt)
  expect(g.s.players[1].caught).toBeFalsy()
  tick(5200)
  expect(w.step).toBe('meet')
  expect(w.raid).toBeUndefined()
})

it('freezes race clocks and restores progress, steering and finish order', () => {
  const { g, sim, w, p, tick } = setup('race')
  w.trackStart = g.now - 3200
  w.people.forEach((a, i) =>
    Object.assign(a, track(5 + i * 2), {
      kart: i,
      angle: 1.3,
      gate: 2,
      progress: 39 + i,
      speed: 7.7,
      hiddenUntil: g.now + 50000,
    }),
  )
  w.people[1].finish = 3070
  const before = g.now,
    limit = w.limit
  sim.raid.begin()
  expect(w.raid?.mode).toBe('foot')
  expect(w.raid?.karts).toHaveLength(6)
  expect(p.kart).toBe(-1)
  tick(7000)
  expect(p.progress).toBe(39)
  for (let i = 0; i < 400 && w.raid; i++) tick(50)
  expect(w.step).toBe('race')
  expect(w.limit - g.now).toBe(limit - before)
  expect(g.now - w.trackStart).toBe(3200)
  expect(p).toMatchObject({ kart: 0, angle: 1.3, speed: 7.7, gate: 2, progress: 39 })
  expect(w.people[1].finish).toBe(3070)
})

it('a report can interrupt active fishing and the bite waits with the line, scores and time intact', () => {
  const { g, sim, w, p, tick } = setup('activity', 6, 6)
  w.goal = g.now
  tick(8500)
  const offshore = p.z
  expect(offshore).toBeGreaterThan(50)
  w.people.forEach((q, i) =>
    Object.assign(q, {
      x: stopX(6) + (i - 2.5) * 0.92,
      carry: 6,
      work: 1,
      until: g.now + 12000,
      energy: 0.3,
      hiddenUntil: g.now + 55000,
    }),
  )
  g.s.players[0].score = 3
  tick(50)
  sim.witnesses.tip(w.watch!.crowd[0], p)
  tick(10300)
  expect(w.step).toBe('squad')
  expect(w.raid?.mode).toBe('boat')
  expect(p.inside).toBe(false)
  expect(p.z).toBeCloseTo(offshore)
  expect(w.raid?.pursuit?.kind).toBe('sea')
  expect(w.raid?.pursuit?.boarded[0]).toBe(false)
  for (let j = 0; j < 6; j++)
    g.input(names[j], {
      type: 'control',
      epoch: g.s.epoch,
      value: { seq: 1, go: 1, steer: 0, yaw: 0, pitch: 0, use: 'ski' },
    })
  expect(w.raid?.pursuit?.boarded.every(Boolean)).toBe(true)
  const left = p.until - w.since
  for (let i = 0; i < 500 && w.raid; i++) tick(50)
  expect(w.step).toBe('activity')
  expect(p).toMatchObject({ inside: true, carry: 6, z: offshore, work: 1, energy: 0.3 })
  expect(p.until - g.now).toBe(left)
  expect(g.s.players[0].score).toBe(3)
})

it('restores a stopped convoy and prevents an arrested driver from blocking the road', () => {
  const { g, sim, w, tick } = setup('road', 0, 6)
  w.people.forEach((p, i) => Object.assign(p, { seat: i, hiddenUntil: i ? g.now + 50000 : 0 }))
  sim.syncSeats()
  w.van.speed = 8
  sim.raid.begin()
  expect(w.raid?.pursuit?.kind).toBe('road')
  expect(w.people.every((p, i) => p.seat === i)).toBe(true)
  expect(w.van.speed).toBe(8)
  for (let i = 0; i < 500 && w.raid; i++) tick(50)
  expect(w.step).toBe('road')
  expect(w.people.filter((p) => p.seat === 0)).toHaveLength(1)
  expect(g.s.players[w.people.findIndex((p) => p.seat === 0)].caught).toBeFalsy()
  expect(w.people[2].seat).toBe(2)
  expect(g.s.players[0].caught).toBe('Road pursuit')
})

it('uses cover geometry and stance for line of sight, and allows flanking', async () => {
  const { sim, w, p } = setup('meet')
  sim.raid.begin()
  const { officerSees, beamRange } = await import('../shared/raid')
  const officer = { x: 4, z: -9, yaw: Math.PI }
  w.raid!.cover = [{ x: 4, z: -5 }]
  Object.assign(p, { x: 4, z: -3.8, stance: 'crouch' })
  expect(officerSees(w, officer, p)).toBe(false)
  expect(beamRange(w, officer, Math.PI, true)).toBeLessThan(4)
  expect(beamRange(w, officer, Math.PI, false)).toBeGreaterThan(5)
  p.stance = undefined
  expect(officerSees(w, officer, p)).toBe(true)
  p.stance = 'crouch'
  expect(officerSees(w, { x: 6, z: -3.8, yaw: -Math.PI / 2 }, p)).toBe(true)
  expect(officerSees(w, { x: 6, z: -3.8, yaw: Math.PI / 2 }, p)).toBe(false)
})

it('renders distinct moving transports at the same position as the room clock', async () => {
  const { buildTransport } = await import('../src/raid')
  const T = await import('three')
  for (const mode of ['helicopter', 'boat', 'van'] as const) {
    const craft = buildTransport(mode)
    const size = new T.Box3().setFromObject(craft.root, true).getSize(new T.Vector3())
    expect(size.z).toBeGreaterThan(4)
    expect(size.x).toBeGreaterThan(2)
    const { sim, w } = setup('meet')
    sim.raid.begin()
    const r = w.raid!
    r.mode = mode
    craft.update(r, r.started, false)
    const start = craft.root.position.clone()
    craft.update(r, r.started + 5600, false)
    expect(start.distanceTo(craft.root.position)).toBeGreaterThan(16)
    expect(craft.root.position.x).toBeCloseTo(r.landing.x)
    expect(craft.root.position.z).toBeCloseTo(r.landing.z)
    if (mode === 'helicopter') expect(craft.root.position.y).toBeGreaterThan(4)
  }
})

it('keeps the arrest camera out of the parked vehicle even in portrait framing', async () => {
  const { w, sim } = setup('activity', 1)
  const x = stopX(1)
  Object.assign(w.van, { yaw: Math.PI / 2 })
  const p = { x: x - 1, z: -29.65 }
  sim.raid.begin()
  const { custodyView } = await import('../shared/raid')
  for (const d of [2.84, 3.92]) {
    const camera = custodyView(w, p, d)
    for (let i = 1; i <= 20; i++) {
      const x = p.x + ((camera.x - p.x) * i) / 20,
        z = p.z + ((camera.z - p.z) * i) / 20
      expect(Math.abs(x - w.van.x) > 2.75 || Math.abs(z - w.van.z) > 1.09).toBe(true)
    }
  }
})
