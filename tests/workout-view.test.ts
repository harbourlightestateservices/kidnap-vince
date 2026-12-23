import { expect, it } from 'vitest'
import { practice } from '../shared/festival'
import workout, { bell, type Workout } from '../shared/festival/workout'
import create from '../src/festival/workout'
import { gymResult } from '../src/festival/workout-hud'
import type { ViewFrame } from '../src/festival/view'
import { menuLayout, wallPoint, wallProjection } from '../src/festival/workout-layout'

it('shows the cap instead of promising full credit for a partial or extra lift, combo or throw', () => {
  expect(gymResult('combo', 5)).toBe('5-point combo')
  expect(gymResult('rep', 15)).toBe('Rep +5')
  expect(gymResult('rim', 23)).toBe('Rim +3')
  expect(gymResult('bullseye', 24)).toBe('Bullseye +5')
  for (const kind of ['combo', 'rep', 'rim', 'bullseye'] as const) {
    expect(gymResult(kind, 25)).toContain('Max set')
    expect(gymResult(kind, 25)).not.toContain('+')
  }
})

it('clears touch pressure when an overlay takes over between a bench press and the next draw', () => {
  const m = practice(52, workout.duration)
  m.people[0].bot = false
  const data = workout.init(m),
    view = create()
  workout.act(data, m, 0, 'pick:bench')
  workout.tick(data, m, 0.04)
  const directions: number[] = []
  const f = {
    w: 390,
    h: 812,
    me: 0,
    time: bell(data) + 35,
    event: { data, elapsed: bell(data) + 35 },
    axis(steer: number) {
      directions.push(steer)
    },
  } as unknown as ViewFrame<Workout>
  view.pointer!(f, { type: 'down', id: 5, x: 70, y: 700 })
  f.interrupted = true
  view.cancelInputs?.(f)
  view.pointer!(f, { type: 'up', id: 5, x: 70, y: 700 })
  expect(directions).toEqual([-1, 0])
})

it.each(['Space', 'touch'])(
  'cancels a %s stroke on blur without awarding metres or consuming an attempt',
  (kind) => {
    const m = practice(52, workout.duration)
    m.people[0].bot = false
    const data = workout.init(m)
    const view = create()
    workout.act(data, m, 0, 'pick:row')
    workout.tick(data, m, 0.04)
    m.elapsed = bell(data) + 120
    const sent: string[] = []
    const f = {
      me: 0,
      time: m.elapsed,
      event: { kind: 'workout', duration: m.duration, elapsed: m.elapsed, data, edges: [] },
      send(cmd: string) {
        sent.push(cmd)
        workout.act(data, m, 0, cmd)
      },
      axis() {},
    } as unknown as ViewFrame<Workout>
    if (kind === 'touch') view.pointer!(f, { type: 'down', id: 4, x: 150, y: 200 })
    else view.key!(f, 'Space', true)
    m.elapsed += 870
    f.time = f.event.elapsed = m.elapsed
    view.cancelInputs?.(f)
    if (kind === 'touch') view.pointer!(f, { type: 'up', id: 4, x: 150, y: 200 })
    else view.key!(f, 'Space', false)
    expect(sent).toEqual(['row:0:pull', 'row:0:cancel'])
    expect(data.players[0].station).toMatchObject({ held: -1, strokes: 0, count: 0 })
    expect(data.players[0].misses).toBe(0)
  },
)

it('does not start a gym action while an overlay owns the controls', () => {
  const m = practice(52, workout.duration)
  m.people[0].bot = false
  const data = workout.init(m)
  const view = create()
  const sent: string[] = []
  const f = {
    me: 0,
    time: 100,
    event: { kind: 'workout', duration: m.duration, elapsed: 100, data, edges: [] },
    interrupted: true,
    send(cmd: string) {
      sent.push(cmd)
    },
    sound() {},
  } as unknown as ViewFrame<Workout>
  view.key!(f, 'Digit1', true)
  expect(sent).toEqual([])
})

it('keeps the menu and the first strike on the room clock even when rendering ahead', () => {
  const m = practice(52, workout.duration)
  m.people.forEach((a) => {
    a.bot = false
    a.active = a.i === 0
  })
  const data = workout.init(m)
  const view = create()
  const sent: string[] = []
  const frame: Pick<ViewFrame<Workout>, 'me' | 'time' | 'event' | 'sound' | 'send'> = {
    me: 0,
    time: 42,
    event: { kind: 'workout', duration: m.duration, elapsed: -15, data, edges: [] },
    sound(cue: string) {
      expect(cue).toBe('tap')
    },
    send(cmd: string) {
      sent.push(cmd)
      workout.act(data, m, 0, cmd)
    },
  }
  const f = frame as ViewFrame<Workout>
  view.key!(f, 'Digit1', true)
  expect(sent).toEqual([])
  m.elapsed = f.event.elapsed = 42
  view.key!(f, 'Digit1', true)
  workout.tick(data, m, 0.04)
  expect(sent).toEqual(['pick:box'])
  f.time = bell(data) + 40
  m.elapsed = f.event.elapsed = bell(data) - 20
  view.key!(f, 'KeyA', true)
  expect(sent).toEqual(['pick:box'])
  m.elapsed = f.event.elapsed = f.time
  view.key!(f, 'KeyA', true)
  expect(sent).toEqual(['pick:box', 'box:0:A'])
  expect(data.players[0].points[0]).toBe(1)
})

it('shows the room cap during the pick then counts only the four playable sets', () => {
  const m = practice(52, workout.duration)
  m.people.forEach((a) => {
    a.bot = false
    a.active = a.i === 0
  })
  const data = workout.init(m),
    view = create(52)
  const until = (time: number) =>
    view.remaining?.({ time, event: { data, duration: m.duration } } as ViewFrame<Workout>)
  expect(until(-3400)).toBe(m.duration)
  expect(until(1000)).toBe(m.duration - 1000)
  m.elapsed = 1440
  workout.act(data, m, 0, 'pick:bench')
  workout.tick(data, m, 0.04)
  expect(until(1440)).toBe(57000)
  expect(until(57700)).toBe(740)
  expect(until(58440)).toBe(0)
})

it.each([
  [320, 520],
  [390, 796],
  [844, 342],
  [568, 272],
  [1366, 720],
])('keeps all five choices reachable at %i×%i and inverts the moving target projection', (w, h) => {
  const { cards } = menuLayout(w, h)
  expect(cards).toHaveLength(5)
  for (const a of cards) {
    expect(a.w).toBeGreaterThanOrEqual(44)
    expect(a.h).toBeGreaterThanOrEqual(44)
    expect(a.x - a.w / 2).toBeGreaterThanOrEqual(0)
    expect(a.y - a.h / 2).toBeGreaterThanOrEqual(0)
    expect(a.x + a.w / 2).toBeLessThanOrEqual(w)
    expect(a.y + a.h / 2).toBeLessThanOrEqual(h)
    for (const b of cards) {
      if (b !== a)
        expect(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2).toBe(true)
    }
  }
  const v = wallProjection(w, h)
  for (const [x, y] of [
    [923, -342],
    [-923, 342],
    [200, 117],
  ]) {
    const a = v.x + (v.scale * x) / 1000,
      b = v.y - (v.scale * y) / 1000
    expect(a).toBeGreaterThan(22)
    expect(a).toBeLessThan(w - 22)
    expect(b).toBeGreaterThan(42)
    expect(b).toBeLessThan(h - 42)
    expect(wallPoint(w, h, a, b)).toEqual({ x, y })
  }
})
