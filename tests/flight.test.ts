import { describe, expect, it } from 'vitest'
import { practice } from '../shared/festival'
import { place } from '../shared/city'
import flight, { combination, landing } from '../shared/festival/flight'
import {
  airport,
  approach,
  gates,
  guards,
  pads,
  cargo,
  gusts,
  lit,
  nearestPad,
  takeoff,
} from '../shared/festival/flight-map'

function game(count = 1, seed = 19, bot = false) {
  const m = practice(47, flight.duration, seed)
  for (const a of m.people) {
    a.active = a.i < count
    a.bot = bot
  }
  const d = flight.init(m),
    p = d.crew[0],
    pad = m.people[0].pad
  let ended = false
  function act(command: string, i = 0) {
    flight.act(d, m, i, command)
  }
  function step(ms = 50) {
    for (let n = 0; n < ms && !ended; n += 50) {
      m.elapsed += 50
      ended = !!flight.tick(d, m, 0.05)
    }
    return ended
  }
  function gate() {
    p.x = gates[d.gate]
    p.z = approach + 0.3
    step()
    expect(p.mode).toBe('check')
  }
  function pass() {
    for (let n = 0; n < 235 && p.mode === 'check'; n++) {
      if (combination(d, p, m.elapsed).good) act('stamp')
      step()
    }
    expect(p.mode).toBe('lift')
    step(takeoff)
    expect(p.mode).toBe('fly')
  }
  return { d, p, m, pad, act, step, gate, pass }
}

describe('airport apron', () => {
  it('keeps the countdown, inactive, locked and bot controls inert', () => {
    const { p, m, act, d } = game(3)
    m.people[1].bot = true
    m.people[2].locked = true
    m.elapsed = -300
    for (let i = 0; i < 6; i++) act('call', i)
    m.elapsed = 100
    for (let i = 1; i < 8; i++) act('call', i)
    expect(d.decoy).toBe(0)
    for (const s of ['stamp', 'pin:-1', 'pin:47', 'pin:17.5', 'pin:NaN', 'win', 'land', 'go:teleport']) act(s)
    expect(p.mode).toBe('yard')
    expect(p.target).toBe(13)
    expect(landing(d, 4)).toBeUndefined()
  })
  it('shares a brief distraction, locks out spamming and lets crew cross together', () => {
    const { d, act, step, m } = game(3)
    const patrol = guards(d, 50)[0]
    expect(lit(patrol, patrol)).toBe(true)
    act('call', 1)
    const first = d.decoy
    expect(first).toBeGreaterThan(2800)
    step(500)
    act('call', 0)
    expect(d.decoy).toBe(first)
    for (const p of d.crew.slice(0, 2)) {
      p.x = patrol.x
      p.z = patrol.z
    }
    step(800)
    expect(d.crew.every((q) => !q.exposure)).toBe(true)
    step(first)
    act('call', 1)
    expect(d.decoy).toBe(first)
    act('call', 0)
    expect(d.decoy).toBeGreaterThan(m.elapsed)
  })
  it('gives a retry after being spotted and stops repeated attempts at three alarms', () => {
    const { p, d, step, m } = game()
    for (let n = 0; n < 3; n++) {
      for (let k = 0; k < 66 && p.alarms === n; k++) {
        const guard = guards(d, m.elapsed + 50)[0]
        p.x = guard.x
        p.z = guard.z
        step()
      }
      expect(p.alarms).toBe(n + 1)
      if (n < 2) expect(p.mode).toBe('yard')
      step(1800)
    }
    expect(p.mode).toBe('caught')
    expect(landing(d, 0)).toEqual({ x: airport.x, z: airport.z + 3, sus: 21, cash: 0 })
    expect(flight.rank(d, m)[0].score).toBeLessThan(60)
  })
  it('rejects a wrong hangar and server-times the three clearance taps', () => {
    const { d, p, m, step, act, gate, pass } = game()
    p.x = gates[(d.gate + 1) % 3]
    p.z = approach + 0.28
    step()
    expect(p.mode).toBe('yard')
    gate()
    while (combination(d, p, m.elapsed).good) step()
    act('stamp')
    act('stamp')
    act('stamp')
    expect(p.misses).toBe(1)
    expect(p.stamps).toBe(0)
    pass()
    expect(p.stamps).toBe(3)
    expect(p.y).toBeGreaterThan(44)
  })
  it('traverses the yard on foot without assigning player coordinates', () => {
    const { d, p, pad, act, step } = game()
    const x = gates[d.gate]
    for (let n = 0; n < 310 && p.mode === 'yard'; n++) {
      if (p.z < airport.z - 7 && !d.decoy) act('call')
      pad.steer = Math.abs(x - p.x) > 0.18 ? Math.sign(x - p.x) : 0
      pad.go = pad.steer ? 0 : 1
      step()
    }
    expect(p.mode).toBe('check')
    expect(p.alarms).toBeLessThan(3)
  })
})

describe('free flight and landing', () => {
  it('uses real downtown road coordinates and a safe exit next to each door', () => {
    expect(pads.length).toBeGreaterThan(15)
    for (const a of pads) {
      const q = place(a.id)
      expect(a.x).toBe(q.x)
      expect(a.z).toBe(q.road)
      expect(Math.abs(a.exit - q.road)).toBeLessThanOrEqual(8)
      expect(Math.abs(a.exit - q.z)).toBeLessThanOrEqual(4)
      expect(a.id).not.toBe(47)
    }
  })
  it('flies from the runway, collects a bag, brakes to a hover and lands by a door', () => {
    const { d, p, m, pad, gate, pass, step } = game()
    gate()
    pass()
    const goal = pads.find((a) => a.id === 13)!
    const dist = () => Math.hypot(goal.x - p.x, goal.z - p.z)
    expect(dist()).toBeGreaterThan(500)
    pad.go = 1
    for (let k = 0; k < 550 && dist() > 52; k++) step()
    pad.go = 0
    step(1800)
    expect(Math.abs(p.speed)).toBeLessThan(4)
    expect(p.bags).toBeGreaterThan(0)
    expect(nearestPad(p)?.id).toBe(goal.id)
    pad.brake = true
    step(6000)
    expect(p.mode).toBe('landed')
    expect(Math.cos(p.yaw)).toBeCloseTo(Math.sign(goal.z - goal.exit))
    expect(landing(d, 0)).toMatchObject({ x: goal.x, z: goal.exit })
    const reward = landing(d, 0)!
    expect(reward.cash).toBeGreaterThanOrEqual(12)
    expect(reward.cash).toBeLessThanOrEqual(36)
    expect(reward.sus).toBeLessThanOrEqual(10)
    expect(flight.rank(d, m)[0].score).toBeGreaterThanOrEqual(60)
  })
  it('handles altitude, yaw, inertia, a changed destination and an aborted approach', () => {
    const { d, p, pad, gate, pass, step, act } = game()
    act('pin:10')
    expect(p.target).toBe(10)
    gate()
    pass()
    const { y, yaw } = p
    pad.steer = 1
    pad.go = 1
    pad.hold = true
    step(950)
    expect(p.y).toBeGreaterThan(y)
    expect(Math.abs(p.yaw - yaw)).toBeGreaterThan(0.46)
    expect(p.speed).toBeGreaterThan(22)
    pad.steer = 0
    pad.go = 0
    pad.hold = false
    step(2000)
    const to = pads.find((a) => a.id === 10)!
    Object.assign(p, { x: to.x + 8, z: to.z, y: 46 })
    pad.brake = true
    step(220)
    expect(p.mode).toBe('settle')
    pad.brake = false
    pad.hold = true
    step(350)
    expect(p.mode).toBe('fly')
    expect(landing(d, 0)).toBeUndefined()
    pad.hold = false
    pad.brake = true
    step(5200)
    expect(landing(d, 0)?.x).toBe(to.x)
  })
  it('clears rooftops before settling at an entrance, even on a low approach from behind', () => {
    const { p, pad, gate, pass, step } = game()
    gate()
    pass()
    const spot = pads.find((q) => q.id === p.target)!
    Object.assign(p, { x: spot.x, z: spot.z - 48.8, y: 34 })
    pad.brake = true
    step()
    expect(p.mode).toBe('settle')
    while (p.mode === 'settle') {
      step()
      if (spot.z - p.z > 13) expect(p.y).toBeGreaterThan(27)
    }
    expect(p.mode).toBe('landed')
  })
  it('cannot claim one bag twice or land in a random city block', () => {
    const { p, pad, gate, pass, step } = game()
    gate()
    pass()
    Object.assign(p, cargo[0])
    step()
    const bags = p.bags
    step(3000)
    expect(p.bags).toBe(bags)
    expect(bags).toBeGreaterThan(0)
    Object.assign(p, { x: 805, z: -104, y: 40 })
    pad.brake = true
    step(4700)
    expect(p.mode).toBe('fly')
    expect(p.y).toBeGreaterThan(10)
  })
  it('warns on balloon contact, enforces recovery and never pays out a timed-out pilot', () => {
    const { p, pad, gate, pass, step, m, d } = game()
    gate()
    pass()
    Object.assign(p, gusts(m.elapsed)[0])
    step(150)
    expect(p.alarms).toBe(1)
    pad.go = 0
    m.elapsed = m.duration - 50
    step()
    expect(landing(d, 0)?.cash).toBe(0)
    expect(flight.rank(d, m)[0].score).toBeLessThan(60)
  })
  it('does not advance idle pilots and removes inactive seats from the results', () => {
    const { m, d, p, step } = game(6)
    m.people[1].active = false
    expect(step(m.duration)).toBe(true)
    expect(p.mode).toBe('caught')
    expect(flight.rank(d, m)).toHaveLength(5)
    expect(flight.rank(d, m).some((r) => r.i === 1)).toBe(false)
  })
  it.each([1, 6])(
    'finishes before the timer with %i active bots, including a mid-flight takeover',
    (count) => {
      for (let seed = 1; seed <= 9; seed++) {
        const { m, d, step } = game(count, seed * 76543, true)
        m.difficulty = seed % 3
        step(4500)
        m.people[0].bot = false
        step(800)
        m.people[0].bot = true
        expect(step(m.duration)).toBe(true)
        expect(m.elapsed).toBeLessThan(m.duration)
        const board = flight.rank(d, m)
        expect(board).toHaveLength(count)
        expect(board.filter((row) => row.score >= 60).length).toBeGreaterThanOrEqual(Math.ceil(count * 0.67))
        expect(board.every((row) => Number.isInteger(row.score) && row.score <= 100)).toBe(true)
      }
    },
  )
})

it('offers assisted turns without snapping the camera or automatically flying the route', () => {
  const { p, act, gate, pass, step } = game()
  gate()
  pass()
  const { x, z, yaw } = p
  act('pin:9')
  act('align')
  expect(p.yaw).toBe(yaw)
  step(680)
  expect(Math.abs(p.turn)).toBeGreaterThan(0.1)
  expect(p.x).toBeCloseTo(x)
  expect(p.z).toBeCloseTo(z)
})

it('gives a full crew independent default destinations and records a separate landing for each pilot', () => {
  const { d, m, step } = game(6, 944, true)
  expect(new Set(d.crew.map((a) => a.target)).size).toBeGreaterThanOrEqual(4)
  step(m.duration)
  const exits = d.crew.flatMap((p, i) => (p.mode === 'landed' ? [landing(d, i)!.x] : []))
  expect(new Set(exits).size).toBeGreaterThanOrEqual(4)
})
