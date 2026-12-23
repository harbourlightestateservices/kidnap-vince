import { afterEach, expect, it } from 'vitest'
import { practice } from '../shared/festival'
import workout, { bell, station, type Exercise } from '../shared/festival/workout'
import { keys } from '../src/bindings'
import { gymHud } from '../src/festival/workout-hud'
import type { GymFrame } from '../src/festival/workout-scene'

afterEach(() => keys.reset())

function coach(type: Exercise, pro = false) {
  const m = practice(52, workout.duration)
  const d = workout.init(m)
  const p = d.players[0]
  d.set = 0
  d.mask = 1
  const s = (p.station = station(type, d.seed, 0, 0))
  p.plan = pro ? 'pro' : type
  const labels: { value: string; x: number; y: number }[] = []
  const ctx = new Proxy(
    { fillText: (value: string, x: number, y: number) => labels.push({ value, x, y }) },
    { get: (obj, key) => Reflect.get(obj, key) ?? (() => {}) },
  )
  const f = {
    w: 390,
    h: 760,
    event: { data: d },
    me: 0,
    ctx,
    reduced: true,
    face() {},
  } as unknown as GymFrame
  function draw(t: number) {
    labels.length = 0
    f.time = f.event.elapsed = t + bell(d)
    gymHud(f, 0, p, s, t, 0)
    return labels.map(({ value }) => value).join(' ')
  }
  return { d, p, f, s, labels, draw }
}

it.each([
  ['box', 'KeyA', 'KeyL', 'L'],
  ['bench', 'KeyD', 'KeyB', 'B'],
  ['row', 'Space', 'KeyU', 'U'],
  ['wall', 'Space', 'KeyJ', 'J'],
] as const)('shows remapped %s inputs in the briefing and playable controls', (type, action, key, name) => {
  keys.rebind(action, key)
  const { draw } = coach(type)
  const binding = new RegExp('\\b' + name + '\\b')
  expect(draw(-600)).toMatch(binding)
  expect(draw(250)).toMatch(binding)
})

it('calls the follow-up on the beat and explains an unscored Pro combo', () => {
  const { draw, s } = coach('box', true)
  Object.assign(s, { step: 1, move: 'A', at: 100, ready: 275, ok: true })
  expect(draw(300)).not.toContain('NOW')
  expect(draw(505)).toContain('NOW')
  expect(draw(975)).toContain('LATE')
  Object.assign(s, { step: 0, move: 'S', at: 1200, ready: 1578, timing: 1 })
  const reply = draw(1320)
  expect(reply).toMatch(/late/i)
  expect(reply).not.toMatch(/5-point|\+5/)
})

it('keeps the punch strip clear of the bag on a landscape phone with five friends', () => {
  const { draw, labels, f, d } = coach('box')
  f.touch = true
  f.w = 568
  f.h = 262
  d.mask = 63
  draw(100)
  const call = labels.find(({ value, y }) => value === 'JAB' && y < f.h * 0.6)
  expect(call?.y).toBeLessThan(f.h * 0.5 - 36)
  expect(labels.every(({ y }) => y > 0 && y < f.h)).toBe(true)
})

it('labels the set goal separately from earned points on a phone', () => {
  const { draw, f, p } = coach('box', true)
  f.touch = true
  expect(draw(100)).toMatch(/0 PTS.*GOAL 15/)
  p.points[0] = 15
  expect(draw(500)).toContain('CLEARED')
  expect(draw(500)).not.toContain('GOAL 15')
})

it('keeps the balance gauge between the two lift buttons on a short landscape phone', () => {
  const { draw, labels, f, d } = coach('bench')
  f.touch = true
  d.mask = 63
  for (const w of [480, 568, 632]) {
    f.w = w
    f.h = 262
    draw(500)
    const cue = labels.find(({ value }) => /Lift left|Lift right/.test(value))
    expect(cue?.y).toBeGreaterThan(f.h * 0.71)
    const buttons = labels.filter(({ value }) => value === 'Hold to lift')
    expect(buttons[0].x).toBeLessThan(0.22 * w)
    expect(buttons[1].x).toBeGreaterThan(0.78 * w)
  }
})

it('shows the real recovery time and never advertises points for a Pro rim hit', () => {
  const { draw, s } = coach('wall', true)
  Object.assign(s, { last: 3, clean: false, at: 100, x: 21, y: 85 })
  const text = draw(700)
  expect(text).toMatch(/rim/i)
  expect(text).not.toMatch(/\+3/)
  Object.assign(s, { last: 5, clean: true })
  expect(draw(1260)).toMatch(/★/)
  expect(draw(1320)).toMatch(/click/i)
})

it('explains why two precise strokes shorten the return and marks the next catch', () => {
  const { draw, s } = coach('row')
  Object.assign(s, { last: 15, at: 100, drive: 614, chain: 2 })
  expect(draw(400)).toMatch(/fast|quick/i)
  expect(draw(680)).not.toContain('RETURNING')
})
