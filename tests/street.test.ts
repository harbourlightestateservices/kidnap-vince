import { atPlaza } from './plaza'
import { it, expect } from 'vitest'
import { Game } from '../server/game'
import { names } from '../shared/data'
function setup(humans = 2, full = false) {
  const g = new Game(12)
  for (let i = 0; i < humans; i++) {
    g.join(names[i], names[i])
    g.input(names[i], { type: 'ready' })
  }
  if (full) g.input('Brandon', { type: 'option', value: 'full' })
  g.input('Brandon', { type: 'option', value: 'quick' })
  g.input('Brandon', { type: 'start' })
  return g
}
it('on foot after parking with no timing cue and solid, authoritative doors', () => {
  const g = setup()
  atPlaza(g.street!)
  expect(g.s.phase).toBe('WORLD')
  expect(g.s.cue).toBeNull()
  const w = g.s.world!
  expect(w.people.every((x) => x.seat === -1)).toBe(true)
  const send = (seq: number, use: string) =>
    g.input('Brandon', {
      type: 'control',
      epoch: g.s.epoch,
      value: { seq, yaw: w.people[0].yaw, pitch: -0.18, go: 0, steer: 0, use },
    })
  // Isolate the original door sequence after the newly required chase.
  g.street!.party.end(true)
  Object.assign(w.people[0], { x: -3.17, z: 0.51, yaw: Math.atan2(2.08, 1.52), stamp: 0 })
  send(1, 'seat0')
  expect(w.people[0].seat).toBe(-1)
  send(2, 'open0')
  expect(w.doors[0]).toBe(true)
  send(2, 'close0')
  expect(w.doors[0]).toBe(true)
  for (let i = 0; i < 18; i++) g.advance(g.now + 40)
  send(3, 'seat0')
  expect(w.people[0].seat).toBe(0)
  expect(g.join('watch', 'Watch')).toBe('')
  g.drop('Brandon')
  expect(w.van.speed).toBe(0)
  g.join('Brandon', 'Back')
  expect(g.seat('Brandon')?.id).toBe('Brandon')
})

import { play } from './route'
import { loop, roadPoint, track } from '../shared/sim'
it('validates circuit geometry and ordered crossing distances', () => {
  for (let n = 0.1; n < loop; n += 0.34) {
    const q = roadPoint(track(n))
    expect(q.t).toBeCloseTo(n, 4)
  }
})
for (const n of [1, 2])
  it('continuous street to checkered flag with ' + n + ' human controls', () => {
    const g = setup(n),
      w = g.s.world!,
      steps = new Set<string>()
    for (let seq = 1; seq < 4200 && w.step !== 'return'; seq++) {
      for (let i = 0; i < n; i++) {
        g.input(names[i], { type: 'control', epoch: g.s.epoch, value: play(g.s, i, seq) })
        if (g.s.phase === 'DRAFT' && g.s.turn === names[i])
          g.input(names[i], { type: 'draft', epoch: g.s.epoch, value: g.s.hand[0] })
      }
      g.advance(g.now + 50)
      steps.add(w.step)
    }
    if (w.step !== 'return')
      console.log(
        w.step,
        w.van,
        w.people.map((p) => [p.x, p.z, p.seat, p.kart, p.gate, p.finish]),
      )
    expect([...steps].filter((step) => step !== 'squad')).toEqual([
      'hunt',
      'meet',
      'road',
      'park',
      'grid',
      'race',
      'places',
      'prizes',
      'return',
    ])
    for (let j = 0; j < 6; j++) {
      // A pedestrian can now call SWAT before check-in. Captured bots
      // cannot enter a kart or take a prize from the finishers.
      if (j >= n && g.s.players[j].caught && w.people[j].gate === -1) {
        expect(g.s.players[j].gear).toHaveLength(0)
        expect(g.s.players[j].history).toHaveLength(0)
        continue
      }
      expect(w.people[j].gate).toBe(30)
      expect(g.s.players[j].gear).toHaveLength(1)
    }
  })
it(
  'drives back out of the pits, orders coffee in person, drives home and gets into bed',
  { timeout: 20000 },
  () => {
    const g = setup(1),
      w = g.s.world!,
      seen = new Set<string>()
    for (let seq = 1; seq < 35000 && g.s.phase !== 'RECAP'; seq++) {
      if (g.s.phase === 'WORLD') {
        const u = play(g.s, 0, seq)
        if (u.use) seen.add(u.use)
        g.input(names[0], { type: 'control', epoch: g.s.epoch, value: u })
      }
      if (g.s.phase === 'DRAFT' && g.s.turn === names[0])
        g.input(names[0], { type: 'draft', epoch: g.s.epoch, value: g.s.hand[0] })
      g.advance(g.now + 50)
    }
    if (g.s.phase !== 'RECAP')
      console.log(
        'blocked',
        w.step,
        w.sign,
        w.van,
        w.people.map((p) => [p.x, p.z, p.seat, p.kart, p.inside, p.tag]),
      )
    expect(seen.has('order')).toBe(true)
    expect(seen.has('sleep')).toBe(true)
    expect(g.s.players[0].passed).toBe(true)
    expect(g.s.phase).toBe('RECAP')
  },
)
it('walks into every venue, uses equipment, drafts five times and returns home', { timeout: 20000 }, () => {
  const g = setup(1, true),
    w = g.s.world!,
    seen = new Set<string>(),
    arrivals = new Set<number>(),
    acts = new Set<number>()
  let last = '',
    time = 0
  for (let seq = 1; seq < 35000 && g.s.phase !== 'RECAP'; seq++) {
    if (g.s.phase === 'WORLD') {
      const u = play(g.s, 0, seq)
      if (u.use) seen.add(u.use)
      if (w.people[0].inside) acts.add(w.stop)
      if (w.step === 'road') arrivals.add(w.stop)
      g.input(names[0], { type: 'control', epoch: g.s.epoch, value: u })
    }
    if (g.s.phase === 'DRAFT' && g.s.turn === names[0])
      g.input(names[0], { type: 'draft', epoch: g.s.epoch, value: g.s.hand[0] })
    g.advance(g.now + 50)
    if (w.step !== last) {
      last = w.step
      time = seq
    }
    if (seq - time > 3100) {
      console.log(
        'TIMEOUT',
        last,
        w.stop,
        w.van,
        w.people.map((p) => [p.x, p.z, p.seat, p.inside, p.tag]),
      )
      break
    }
  }
  expect([...arrivals]).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
  expect([...acts]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
  expect([...seen]).toEqual(expect.arrayContaining(['throw', 'cast', 'fire', 'sleep']))
  expect(g.s.players[0].gear).toHaveLength(5)
  expect(g.s.players[0].history[2]).toBeGreaterThan(0)
  expect(g.s.players[0].history[3]).toBeGreaterThan(0)
  expect(g.s.phase).toBe('RECAP')
})
it('stops on driver loss and lets a passenger claim the wheel without duplicating seats', () => {
  const g = setup(2),
    w = g.s.world!
  for (let n = 1; n < 800; n++) {
    for (let i = 0; i < 2; i++)
      g.input(names[i], { type: 'control', epoch: g.s.epoch, value: play(g.s, i, n) })
    g.advance(g.now + 50)
    if (w.van.speed > 3) break
  }
  expect(w.van.speed).toBeGreaterThan(3)
  g.drop(names[0])
  expect(w.takeover).toBe(true)
  expect(w.van.speed).toBe(0)
  g.input(names[1], {
    type: 'control',
    epoch: g.s.epoch,
    value: { seq: 555, go: 0, steer: 0, yaw: 0, pitch: 0, use: 'takeover' },
  })
  expect(w.people[1].seat).toBe(0)
  g.join(names[0], 'Back')
  expect(w.people[0].seat).toBe(1)
})
it('an exposed player is caught while a hidden player survives on foot', () => {
  const g = setup(2),
    w = g.s.world!
  atPlaza(g.street!)
  g.s.sus = 100
  g.street!.raid.begin()
  for (let n = 1; n <= 1400; n++) {
    for (let i = 0; i < 2; i++) {
      const u = play(g.s, i, n)
      if (w.step === 'squad' && i === 0 && w.people[i].seat < 0) {
        u.go = 0
        u.use = '' // leave the exposed player's escape check unanswered
      }
      g.input(names[i], { type: 'control', epoch: g.s.epoch, value: u })
    }
    g.advance(g.now + 50)
    if (g.s.players[0].caught) break
  }
  expect(g.s.players[0].caught).toBeTruthy()
  expect(g.s.players[1].caught).toBeFalsy()
  const old = w.people[0].yaw
  g.input(names[0], {
    type: 'control',
    epoch: g.s.epoch,
    value: { seq: 4000, go: 1, steer: 0, yaw: old + 0.5, pitch: 0 },
  })
  expect(w.people[0].yaw).toBe(old)
})

it('cannot turn a reverse crossing or reset into a completed lap', () => {
  const g = setup(1),
    sim = g.street!,
    p = sim.w.people[0]
  sim.mount(0, 0)
  sim.step('race', 100000)
  for (let n = 1; n < 130; n++) {
    g.input('Brandon', {
      type: 'control',
      epoch: g.s.epoch,
      value: { seq: n, go: -1, steer: 0, yaw: 0, pitch: 0, use: n === 100 ? 'reset' : '' },
    })
    g.advance(g.now + 50)
  }
  expect(p.finish).toBe(0)
  expect(p.gate).toBe(-1)
})
it('Vince cannot skip an ongoing chase by boarding or ringing the old bell', () => {
  const g = setup(6)
  atPlaza(g.street!)
  for (const use of ['gag', 'seat0']) {
    g.input('Vince', {
      type: 'control',
      epoch: g.s.epoch,
      value: { seq: use === 'gag' ? 1 : 2, go: 0, steer: 0, yaw: 0, pitch: 0, use },
    })
    expect(g.s.world!.join).toBe(false)
    expect(g.s.world!.people[5].seat).toBe(-1)
  }
})
it('a passenger can ride the first leg with a bot at the wheel', () => {
  const g = setup(1),
    w = g.s.world!,
    t = g.street!
  atPlaza(t)
  t.party.end(true)
  t.sit(0, 1)
  for (let n = 0; n < 900 && w.step !== 'park'; n++) g.advance(g.now + 50)
  expect(w.step).toBe('park')
  expect(w.people[0].seat).toBe(1)
})
it('leaves the original score and reward intact when a seated driver reconnects', () => {
  const g = setup(1),
    w = g.s.world!
  for (let n = 1; n < 800; n++) {
    g.input('Brandon', { type: 'control', epoch: g.s.epoch, value: play(g.s, 0, n) })
    g.advance(g.now + 50)
    if (w.van.speed > 3) break
  }
  const at = { ...w.van }
  g.drop('Brandon')
  g.advance(g.now + 100)
  g.join('Brandon', 'Back')
  expect(w.takeover).toBe(false)
  expect(w.van.z).toBeCloseTo(at.z)
  expect(w.people[0].seat).toBe(0)
  expect(g.s.players[0].gear).toEqual([])
})

it('keeps the arrest visible across reconnect, then resumes with only survivors', () => {
  const g = setup(6),
    sim = g.street!,
    w = sim.w
  g.s.sus = 100
  for (const p of w.people) Object.assign(p, { x: 36, z: -26.57 })
  sim.park()
  sim.startSquad()
  for (const p of w.people.slice(1)) p.hiddenUntil = g.now + 30000
  const advance = (n: number) => {
    for (let k = 0; k < n; k++) g.advance(g.now + 50)
  }
  for (let j = 0; j < 510 && !g.s.players[0].caught; j++) advance(1)
  expect(g.s.players[0].caught).toBeTruthy()
  const at = w.people[0].arrestedAt
  expect(at).toBeGreaterThan(0)
  g.drop('Brandon')
  g.join('Brandon', 'Returned')
  advance(64)
  expect(w.step).toBe('squad')
  expect(w.people[0].arrestedAt).toBe(at)
  expect(g.s.players[0].caught).toBeTruthy()
  advance(240)
  expect(w.step).toBe('park')
  expect(g.live.length).toBe(5)
})
it('shows the last bedroom arrest before the all-caught recap and does not restart it', () => {
  const g = setup(6),
    sim = g.street!,
    w = sim.w
  w.stop = 9
  sim.step('house', 100)
  for (let k = 0; k < 62; k++) g.advance(g.now + 50)
  expect(g.live.length).toBe(0)
  expect(g.s.phase).toBe('WORLD')
  for (let k = 0; k < 50; k++) g.advance(g.now + 50)
  expect(g.s.phase).toBe('RECAP')
})
it('keeps both street casts adult-sized and moves their limbs on a stride', async () => {
  const { StreetPerson } = await import('../src/street-people')
  const T = await import('three')
  for (const role of ['officer', 'walker'] as const) {
    const npc = new StreetPerson(role, 0)
    npc.pose(0, 0)
    const bounds = new T.Box3().setFromObject(npc.root, true)
    expect(bounds.min.y).toBeCloseTo(0, 1)
    expect(bounds.max.y).toBeGreaterThan(1.6)
    expect(bounds.max.y).toBeLessThan(2.02)
    npc.pose(1.57, 1)
    const foot = npc.feet[0].getWorldPosition(new T.Vector3())
    npc.pose(4.71, 1)
    expect(npc.feet[0].getWorldPosition(new T.Vector3()).distanceTo(foot)).toBeGreaterThan(0.3)
    expect(!!npc.rifle).toBe(role === 'officer')
  }
})
it('approaches the curb from outside the player path and keeps walking routes off the road', async () => {
  const { pedestrianPath, arrival } = await import('../src/street-people')
  for (let j = 0; j < 3; j++) {
    const a = arrival(j, 0),
      b = arrival(j, 3.5)
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(3)
    expect(b.z).toBeLessThan(-24.9)
    expect(b.z).toBeGreaterThan(-26.3)
    expect(b.stride).toBe(0)
  }
  for (const trip of [0, 1, 5, 9])
    for (let i = 0; i < 6; i++)
      for (let t = 0; t <= 60; t += 0.5) {
        const p = pedestrianPath(i, t, trip)
        expect(p.z <= -40.2 || (p.z >= -27.8 && (p.x > 3.5 || p.x < -8.5))).toBe(true)
      }
})

it('keeps the exit heading when touch release repeats the seated look before the next snapshot', () => {
  const g = setup(6),
    t = g.street!,
    w = t.w
  Object.assign(w.van, { x: 33, z: -31.4, yaw: Math.PI / 2 })
  w.people.forEach((p, i) => (p.seat = i))
  g.s.sus = 100
  t.park()
  const p = w.people[1]
  const control = (seq: number, use: string) =>
    g.input('Dominic', {
      type: 'control',
      epoch: g.s.epoch,
      value: { go: 0, steer: 0, seq, yaw: 0, pitch: 0, use },
    })
  control(1, 'exit')
  expect(p.seat).toBe(-1)
  const faceVenue = p.yaw
  expect(Math.abs(faceVenue)).toBeGreaterThan(2)
  control(2, '')
  expect(p.yaw).toBe(faceVenue)
})

it.each([40, 60, 80])('walks clear of the kart tire stack at %i ms per step', (dt) => {
  const g = setup(1),
    t = g.street!,
    w = t.w,
    p = w.people[0]
  atPlaza(t)
  t.party.end(true)
  t.step('return', 95000)
  Object.assign(w.van, { x: 35, z: -31.6, yaw: Math.PI / 2 })
  Object.assign(p, { x: 45.41, z: -20.15, kart: -1, seat: -1, stamp: 0 })
  for (let n = 1; n <= Math.ceil(8500 / dt) && p.z > -24; n++) {
    const u = play(g.s, 0, n, g.now)
    p.yaw = u.yaw
    t.walk(p, u.go, u.steer, dt / 1000)
    g.now += dt
  }
  expect(p.z).toBeLessThan(-23.99)
  expect(Math.abs(p.x - 36)).toBeLessThan(4)
})
