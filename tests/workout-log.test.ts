import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { practice } from '../shared/festival'
import workout, { activeTime, bell, station, type Plan } from '../shared/festival/workout'
import create from '../src/festival/workout'
import { menuLayout } from '../src/festival/workout-layout'
import { workoutMenu } from '../src/festival/workout-menu'
import { TrainingLog } from '../src/festival/workout-log'
import type { ViewFrame } from '../src/festival/view'

const memory = new Map<string, string>()
beforeEach(() => {
  memory.clear()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => memory.set(key, value),
  })
})
afterEach(() => vi.unstubAllGlobals())

function finish(plan: Plan, form: number[]) {
  const room = practice(52, workout.duration)
  room.people.forEach((a) => (a.active = a.i === 0))
  const d = workout.init(room)
  d.start = 20
  d.set = 3
  Object.assign(d.players[0], {
    plan,
    station: station(plan === 'all' || plan === 'pro' ? 'wall' : plan, d.seed, 3, 0),
    form,
    points: [20, 24, 25, 21],
  })
  return { d, end: bell(d) + activeTime }
}

describe('Iron Gull training log', () => {
  it('opens a separate sixth choice on small screens without changing the original five', () => {
    for (const [w, h] of [
      [320, 511],
      [568, 265],
      [900, 340],
      [1300, 690],
    ]) {
      expect(menuLayout(w, h).cards).toHaveLength(5)
      const { cards } = menuLayout(w, h, true)
      expect(cards[5]?.plan).toBe('pro')
      for (const a of cards) {
        expect(a.w).toBeGreaterThanOrEqual(44)
        expect(a.h).toBeGreaterThanOrEqual(44)
        expect(a.x - a.w / 2).toBeGreaterThanOrEqual(0)
        expect(a.x + a.w / 2).toBeLessThanOrEqual(w)
        expect(a.y - a.h / 2).toBeGreaterThanOrEqual(0)
        expect(a.y + a.h / 2).toBeLessThanOrEqual(h)
        for (const b of cards) {
          if (a !== b)
            expect(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2).toBe(
              true,
            )
        }
      }
    }
  })

  it('unlocks Pro from four separate workouts while retaining the better attempt and older best', () => {
    memory.set('kvs.workout.best', '96')
    for (const plan of ['wall', 'row', 'box', 'bench'] as const) {
      const log = new TrainingLog(0, false)
      const { d, end } = finish(plan, [0, 2, 3, 1])
      expect(log.unlocked).toBe(false)
      log.finish(d, 0, end)
      expect(log.newPro).toBe(plan === 'bench')
    }
    const retry = new TrainingLog(0, false)
    const { d, end } = finish('box', [0, 0, 0, 0])
    d.players[0].points = [8, 2, 0, 0]
    retry.finish(d, 0, end)
    const again = new TrainingLog(0, false)
    expect(again.unlocked).toBe(true)
    expect(again.form).toEqual({ box: 3, bench: 3, row: 3, wall: 3 })
    expect(again.best.box).toBe(90)
    expect(again.record).toBe(96)
    expect(memory.get('kvs.workout.best')).toBe('96')
    expect(new TrainingLog(1, false).unlocked).toBe(false)
    expect(new TrainingLog(0, true).record).toBe(0)
  })

  it('uses the final server contact, never another player, a spectator, or a premature finish', () => {
    const log = new TrainingLog(1, true)
    const { d, end } = finish('all', [1, 1, 1, 0])
    log.finish(d, 0, end - 1)
    log.finish(d, -1, end)
    log.finish(d, 4, end)
    const s = d.players[0].station!
    if (s.type !== 'wall') throw Error('Expected wall')
    s.last = -1
    log.finish(d, 0, end + 20)
    expect(memory.size).toBe(0)
    s.last = 5
    d.players[0].form![3] = 1
    d.players[0].points[3] = 25
    log.finish(d, 0, end + 480)
    expect(log.unlocked).toBe(true)
    expect(log.newBest).toBe(true)
    expect(new TrainingLog(1, true).best.all).toBe(94)
    expect(new TrainingLog(1, false).record).toBe(0)
    expect(memory.has('kvs.workout.best')).toBe(false)
  })

  it('handles damaged or denied storage without an unearned challenge or interrupted visit', () => {
    const { d, end } = finish('all', [1, 1, 1, 1])
    new TrainingLog(2, false).finish(d, 0, end)
    for (const key of memory.keys()) {
      memory.set(key, '{')
      expect(new TrainingLog(2, false).unlocked).toBe(false)
      memory.set(
        key,
        JSON.stringify({ form: { box: -1, bench: '1', row: 10000, wall: 1 }, best: { box: 140 } }),
      )
      expect(new TrainingLog(2, false).unlocked).toBe(false)
      expect(new TrainingLog(2, false).record).toBe(0)
    }
    vi.stubGlobal('localStorage', undefined)
    new TrainingLog(2, true).finish(d, 0, end)
    expect(new TrainingLog(2, true).unlocked).toBe(true)
    expect(new TrainingLog(2, false).unlocked).toBe(false)
  })

  it('displays the plan record, the trained stations and the remaining unlock requirement', () => {
    const { d, end } = finish('all', [1, 2, 0, 4])
    const log = new TrainingLog(1, false)
    log.finish(d, 0, end)
    const labels: string[] = []
    const ctx = new Proxy(
      {
        createLinearGradient: () => ({ addColorStop() {} }),
        fillText: (msg: string) => labels.push(msg),
      },
      { get: (obj, key) => Reflect.get(obj, key) ?? (() => {}) },
    )
    const f = { event: { data: d, elapsed: 180 }, time: 180, me: 0, ctx, w: 375, h: 680, touch: true }
    workoutMenu(f as unknown as ViewFrame<typeof d>, 0, 96, log)
    expect(labels.join(' ')).toMatch(/3\s*\/\s*4/)
    expect(labels.join(' ')).toMatch(/Pro/)
    expect(labels).toContain('Best 90')
    expect(labels.join(' ')).toContain('Best 96')
    expect(labels).toContain('★4')
    expect(labels).not.toContain('PRO CIRCUIT')

    labels.length = 0
    const observer = { ...f, me: -1 }
    d.players[0].plan = 'pro'
    workoutMenu(observer as unknown as ViewFrame<typeof d>, 0, 0)
    expect(labels).toContain('PRO CIRCUIT')
    expect(labels.join(' ')).toMatch(/watching/i)
    expect(labels.join(' ')).not.toContain('Best 90')
  })

  it('offers a trained player the same Pro option on a phone and the number row', () => {
    const { d, end } = finish('all', [1, 1, 1, 1])
    const sent: string[] = []
    const f = {
      w: 390,
      h: 760,
      me: 0,
      time: 80,
      s: { practicing: true },
      event: { data: workout.init(practice(52, workout.duration)), elapsed: 80 },
      send: (cmd: string) => sent.push(cmd),
      sound() {},
    } as unknown as ViewFrame<typeof d>
    create().key!(f, 'Digit6', true)
    expect(sent).toEqual([])
    new TrainingLog(0, true).finish(d, 0, end)
    const card = menuLayout(390, 760, true).cards[5]
    create().key!(f, 'Digit6', true)
    create().pointer!(f, { type: 'down', x: card.x, y: card.y, id: 2 })
    expect(sent).toEqual(['pick:pro', 'pick:pro'])
  })
})
