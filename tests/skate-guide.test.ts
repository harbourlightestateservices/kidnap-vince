import { expect, it } from 'vitest'
import { entries, groundAt, surfaces } from '../shared/festival/park-layout'
import { spots } from '../shared/festival/skate-line'
import { landingGuide, startRider } from '../shared/festival/skater'
import { keys } from '../src/bindings'
import { book, buttons } from '../src/festival/skate-book'
import skate, { approach } from '../src/festival/skate'

function guide(w = 390, h = 796) {
  const sent: string[] = []
  const rider = startRider(9)
  const view = skate()
  const frame = {
    w,
    h,
    touch: w < 820,
    me: 0,
    event: { data: { goal: 2500, riders: { 0: rider } } },
    axis() {},
    send: (command: string) => sent.push(command),
    sound() {},
  } as unknown as Parameters<typeof book>[0]
  const tap = (key: string) => {
    view.key!(frame, key, true)
    view.key!(frame, key, false)
  }
  return { sent, rider, view, frame, tap }
}

it('numbers the painted spot signs in the same order as the drop-in selector', () => {
  for (const q of spots) {
    const entry = entries[q.marker - 1]
    expect(entry, q.name).toBeDefined()
    // A marker identifies the feature directly down the selected run-up.
    expect(Math.hypot(q.x - entry.x, q.z - entry.z)).toBeLessThan(25)
    expect(Math.abs(Math.sin(entry.yaw + q.yaw))).toBeLessThan(0.01)
    const along = (q.x - entry.x) * Math.sin(entry.yaw) - (q.z - entry.z) * Math.cos(entry.yaw)
    expect(along, q.name).toBeGreaterThan(5)
    expect(along).toBeCloseTo(Math.hypot(q.x - entry.x, q.z - entry.z), 2)
  }
})

it('shows the assigned pump key in a halfpipe', () => {
  const p = startRider(3)
  p.z = -11
  p.y = groundAt(p.x, p.z).h
  keys.rebind('KeyW', 'KeyJ')
  try {
    expect(approach(p)).toContain('J')
    expect(approach(p)).not.toContain('W')
    expect(approach(p, true)).not.toContain('J')
  } finally {
    keys.reset()
  }
})

it('allows the eleventh spot to be selected without a pointer', () => {
  const { tap, sent, view } = guide(1280, 720)
  tap('KeyQ')
  tap('ArrowDown')
  tap('Enter')
  expect(sent).toEqual(['spot:10'])
  expect(view.readingGuide).toBe(false)
})

it.each([
  [320, 496],
  [390, 796],
  [568, 272],
  [844, 344],
  [1360, 764],
])('separates the new line guide and spot targets on %i × %i', (w, h) => {
  const { frame } = guide(w, h)
  const map = book(frame, 'map', false)
  expect(map.find((b) => b.key === 'lines')).toBeDefined()
  expect(map.filter((b) => b.key.startsWith('spot:'))).toHaveLength(11)
  const hud = buttons(frame)
  for (const group of [map, [...hud.top, ...hud.hold]]) {
    for (const [i, a] of group.entries()) {
      expect(a.x - a.w / 2).toBeGreaterThan(0)
      expect(a.y - a.h / 2).toBeGreaterThan(0)
      expect(a.x + a.w / 2).toBeLessThan(w)
      expect(a.y + a.h / 2).toBeLessThan(h)
      expect(Math.min(a.w, a.h)).toBeGreaterThanOrEqual(36)
      for (const b of group.slice(i + 1)) {
        const gap = Math.max(Math.abs(a.x - b.x) - (a.w + b.w) / 2, Math.abs(a.y - b.y) - (a.h + b.h) / 2)
        expect(gap, a.key + ' vs ' + b.key).toBeGreaterThan(0)
      }
    }
  }
})

it('lets a thumb launch a delayed flip and drops pending flicks when the screen is interrupted', () => {
  const { frame, sent, view } = guide()
  const { pad } = buttons(frame)
  const point = (type: 'up' | 'down' | 'move', x = 0, y = 0) =>
    view.pointer!(frame, { type, x: pad.x + x * pad.r, y: pad.y + y * pad.r, id: 7 })
  point('down')
  point('up')
  point('down')
  point('move', -0.6, -0.6)
  point('up', -0.6, -0.6)
  point('down')
  view.cancelInputs!(frame)
  point('up')
  expect(sent).toEqual(['load', 'pop:pop', 'load', 'pop:kick', 'load'])
})

it('calls out the correction on the opposite side and changes to a pop-out cue near the end', () => {
  const p = startRider(2)
  const rail = surfaces.find((q) => q.name === 'Flat bar' && q.x === -28)!
  Object.assign(p, { x: -28, z: -23.3, grind: rail.id, style: '50-50', dist: 3.2, balance: 0.57 })
  keys.rebind('KeyA', 'KeyJ')
  try {
    expect(approach(p)).toContain('J')
    expect(approach(p, true)).toMatch(/left/i)
    p.balance = -0.71
    expect(approach(p, true)).toMatch(/right/i)
    p.balance = 0.02
    expect(approach(p, true)).toMatch(/pop out/i)
  } finally {
    keys.reset()
  }
})

it('gives a visible release cue when a projected pop would cross the dock gap', () => {
  const p = startRider(4)
  Object.assign(p, { x: 28, z: 28.5, y: 1.2, speed: 6.7, load: 960 })
  const landing = landingGuide(p, 1000)
  expect(landing?.clear).toBe('Dock gap')
  expect(approach(p, true, landing)).toMatch(/release/i)
  expect(approach(p, true, landing)).toContain('Dock gap')
  expect(p.points).toBe(0)
})
