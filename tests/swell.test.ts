import { it, expect } from 'vitest'
import { practice } from '../shared/festival/index'
import alpine, { duration, airTime } from '../shared/festival/alpine'
import {
  runAt,
  marker,
  surface,
  bank,
  ramp,
  wakeRidge,
  towDistance,
  deckSurface,
  type Sport,
} from '../shared/festival/alpine-course'

it.each([53, 54, 55, 56, 57, 58, 59] as Sport[])(
  'gives %i a full run with a finish even if you brake',
  (id) => {
    const r = runAt(id)
    expect(r.length / r.pace).toBeGreaterThanOrEqual(56)
    expect(r.length / r.pace).toBeLessThan(70)
    const m = practice(id, duration)
    const d = alpine.init(m)
    m.people.forEach((a, i) => {
      a.active = i === 0
      a.bot = false
      a.pad.go = -1
    })
    for (m.elapsed = 40; m.elapsed <= duration; m.elapsed += 40) {
      if (alpine.tick(d, m, 0.04)) break
    }
    expect(d.crew[0]?.finish).toBeGreaterThan(46000)
    expect(d.crew[0]?.finish).toBeLessThan(duration)
  },
)
it('puts actual chop under each visible arm of the moving wake instead of two fixed rails', () => {
  const r = runAt(54)
  for (const distance of [6, 12, towDistance, 26]) {
    const peak = wakeRidge(distance)
    for (const sign of [1, -1]) {
      const y = (x: number) => surface(r, 0, x * sign, 0, distance)
      expect(y(peak)).toBeGreaterThan(y(peak - 1) + 0.09)
      expect(y(peak)).toBeGreaterThan(y(peak + 1) + 0.09)
    }
  }
  expect(surface(r, 10, 0, 1, -5)).toBeLessThan(0.16)
})
it('keeps all of the floating kickers clear of the towboat and rigid under the board', () => {
  const r = runAt(54)
  for (let n = 0; n < r.count; n++)
    for (let seed = 1; seed <= 10; seed++) {
      const m = marker(r, seed, n)
      expect(Math.abs(m.x) - m.radius).toBeGreaterThan(1.7)
      for (const t of [1, 3, 9]) {
        const s = m.s
        for (const x of [m.x - 0.4, m.x, m.x + 0.4]) {
          const delta = ramp(r, m, s, x, t)
          expect(delta + surface(r, s, x, t)).toBeCloseTo(deckSurface(r, m, s, x, t), 4)
          expect(delta + surface(r, s, x, t)).toBeCloseTo(deckSurface(r, m, s, m.x, t), 4)
        }
      }
    }
})
it('keeps surfers above a continuous, rideable shoulder even in steep sections', () => {
  const r = runAt(53)
  for (let t = 0; t < 60; t += 0.38) {
    for (let x = -6.68; x <= 6.68; x += 0.33) {
      const angle = bank(r, r.pace * t, x, t)
      expect(Math.abs(angle)).toBeLessThan(0.435)
    }
  }
})

function prepare(stop: 53 | 54, t = 2200) {
  const m = practice(stop, duration)
  const r = runAt(stop),
    d = alpine.init(m)
  m.people.forEach((a, i) => {
    a.bot = false
    a.active = i === 0
  })
  const p = d.crew[0]!,
    gate = marker(r, d.seed, 0)
  Object.assign(p, { s: gate.s - 1.02 * r.pace, x: gate.x, speed: r.pace })
  m.elapsed = t
  const cmd = (word: string) => alpine.act(d, m, 0, word)
  const progress = (count: number) => {
    for (let j = 0; j < count; j++) {
      m.elapsed += 20
      alpine.tick(d, m, 0.02)
    }
  }
  return { r, p, m, cmd, progress, d, gate }
}
it('charges a carve then scores a precise snap once, with more points than just riding through', () => {
  const a = prepare(53),
    b = prepare(53)
  a.cmd('water:down')
  expect(a.p.press).toBe(a.m.elapsed)
  a.progress(35)
  a.cmd('water:up')
  a.progress(21)
  b.progress(56)
  expect(a.p.press).toBeUndefined()
  expect(a.p.tricks).toBe(1)
  expect(a.p.flow).toBeGreaterThan(0.5)
  expect(a.p.points).toBeGreaterThan(b.p.points + 15)
  expect(a.p.style).toMatch(/Cutback|Snap|Bottom turn/)
})
it('loads the wakeboard in the approach, releases at the apex and evaluates the touchdown once', () => {
  const { r, p, m, cmd, progress } = prepare(54)
  cmd('water:down')
  progress(56)
  expect(p.pop).toBeGreaterThan(0.6)
  expect(p.y).toBeGreaterThan(1)
  expect(p.tricks).toBe(0)
  progress(21)
  cmd('water:up')
  expect(p.tricks).toBe(1)
  const before = p.points
  cmd('move')
  expect(p.points).toBe(before)
  progress(Math.ceil(airTime(r) / 20))
  expect(p.landed).toBeGreaterThan(p.jump)
  expect(p.points).toBeGreaterThan(before)
  const final = p.points
  progress(15)
  expect(p.points).toBe(final)
})
it.each([53, 54] as const)(
  'a lost pointer, blackout or ignored hold cannot earn a water trick in %i',
  (id) => {
    for (const interruption of ['cancel', 'locked', 'late']) {
      const { p, m, cmd, progress } = prepare(id)
      cmd('water:down')
      if (interruption === 'cancel') cmd('water:cancel')
      if (interruption === 'locked') m.people[0].locked = true
      progress(160)
      expect(p.press).toBeUndefined()
      expect(p.tricks).toBe(0)
    }
  },
)

it.each([53, 54])('keeps the trick finger held when the steering finger lifts in %i', async (id) => {
  const { default: createView } = await import('../src/festival/alpine')
  const v = createView(id)
  const commands: string[] = [],
    axis: number[] = []
  const f = {
    me: 0,
    touch: true,
    w: 390,
    h: 762,
    sound: () => {},
    axis: (x: number) => axis.push(x),
    send: (x: string) => commands.push(x),
    event: { data: alpine.init(practice(id, duration)) },
  } as unknown as Parameters<typeof v.draw>[0]
  v.pointer!(f, { id: 2, x: 325, y: 695, type: 'down' })
  v.pointer!(f, { id: 1, x: 71, y: 695, type: 'down' })
  v.pointer!(f, { id: 1, x: 108, y: 695, type: 'move' })
  v.pointer!(f, { id: 1, x: 108, y: 695, type: 'up' })
  expect(commands).toEqual(['water:down'])
  v.pointer!(f, { id: 2, x: 329, y: 675, type: 'up' })
  expect(commands).toEqual(['water:down', 'water:up'])
  expect(axis.at(-1)).toBe(0)
  v.dispose?.()
})
