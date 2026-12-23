import { describe, expect, it } from 'vitest'
import golf, {
  clock,
  courses,
  courseFor,
  moving,
  preview,
  previewPutt,
  putt,
  type Course,
  type GolfState,
  type Point,
} from '../shared/festival/golf.ts'
import { practice } from '../shared/festival/index.ts'
import createGolf, { golfLayout, routeLabel } from '../src/festival/golf.ts'
import { PuttingEyes } from '../src/festival/golf-stance.ts'
import type { ViewFrame } from '../src/festival/view'

const player = { edge: 0, impairment: 0 }

function match(seed = 919, seats = 1) {
  const m = practice(13, golf.duration, seed)
  for (const p of m.people) {
    p.active = p.i < seats
    p.bot = false
  }
  const d = golf.init(m)
  return { m, d }
}

describe('Mini Golf Quest · the two tides', () => {
  it('takes unused time off the round clock after every hole', () => {
    const { d } = match()
    const frame = { event: { duration: golf.duration, data: d }, time: -30 } as ViewFrame<GolfState>
    const game = createGolf()
    expect(game.remaining?.(frame)).toBe(golf.duration)
    frame.time = 60000
    Object.assign(d, { hole: 7, next: 61200 })
    expect(game.remaining?.(frame)).toBe(golf.duration / courses.length + 1200)
    Object.assign(d, { hole: 8 })
    expect(game.remaining?.(frame)).toBe(1200)
    game.dispose?.()
  })

  it('draws a uniform tiebreak among the entrants who remain at the tee', () => {
    let first = 0
    for (let n = 0; n < 60; n++) {
      const { m } = match(3, 6)
      m.people.forEach((p) => (p.active = p.i === 0 || p.i === 1))
      m.random = () => (n + 0.5) / 60
      const d = golf.init(m)
      first += Number(golf.rank(d, m)[0].i === 0)
    }
    expect(first).toBe(30)
  })

  it('keeps an exact two-way tie fair when four other players have different scores', () => {
    let first = 0
    for (let n = 0; n < 60; n++) {
      const { m, d } = match(3, 6)
      d.draw = n
      d.balls.forEach((b, i) => (b.card = Array(9).fill(Math.max(i, 1))))
      first += Number(golf.rank(d, m)[0].i === 0)
    }
    expect(first).toBe(30)
  })

  it('keeps the whole buoy on the green at both tides, including moving pegs', () => {
    for (const [hole] of courses.entries())
      for (const high of [false, true]) {
        const c = courseFor({ hole, high })
        let margin = Infinity
        for (const [cx, y, r, slide = 0] of c.pegs) {
          for (let step = -8; step <= 8; step++) {
            const x = cx + (slide * step) / 8
            for (const a of c.rails) {
              const u = ((x - a.x) * a.dx + (y - a.y) * a.dy) / a.sq
              const k = Math.max(0, Math.min(1, u))
              margin = Math.min(margin, Math.hypot(x - a.x - k * a.dx, y - a.y - k * a.dy) - r)
            }
          }
        }
        expect(margin, c.name).toBeGreaterThan(0)
      }
  })
  it('makes the ice carry past an ordinary green, keeping the original direction', () => {
    const tee: Point = [0, 2]
    const sheet: Course = { ...courses[0], patches: [['ice', 0, 4.8, 1.25, 3]] }
    const straight = preview(courses[0], tee, 0, 0.19, 0, player)
    const skid = preview(sheet, tee, 0, 0.19, 0, player)
    expect(skid.hit).toBe('ice')
    expect(skid.end[1] - straight.end[1]).toBeGreaterThan(2.9)
    expect(skid.end[0]).toBeCloseTo(0)
  })

  it('skips the canal on the marked lane with pace, and drops short into water without it', () => {
    const origin: Point = [-2.5, 1.13]
    const send = (power: number) => preview(courses[4], origin, 0, power, 0, player)
    const fast = send(0.69)
    expect(fast.result).not.toBe('splash')
    expect(fast.landing?.[1]).toBeGreaterThan(9.8)
    expect(Math.max(...fast.heights)).toBeGreaterThan(0.48)
    expect(fast.heights.length).toBe(fast.path.length)
    expect(fast.heights.at(-1)).toBe(0)
    expect(send(0.31).result).toBe('splash')
  })

  it('clears the first uphill spring on a firm straight tee shot but bounces back on a soft one', () => {
    const c = courses[5]
    const skip = (power: number) => preview(c, [0, 1.13], 0, power, 0, player)
    const [, y, radius] = c.pegs[0]
    const fast = skip(0.72)
    expect(fast.landing?.[1]).toBeGreaterThan(y + radius)
    expect(
      fast.path.some(([x, s], i) => Math.abs(x) < 0.1 && Math.abs(s - y) < radius && fast.heights[i] > 0.75),
    ).toBe(true)
    expect(skip(0.34).landing?.[1]).toBeLessThan(y - radius)
  })

  it('uses the same landing after a frozen raid, serialized restore and uneven updates', () => {
    const { m, d } = match()
    Object.assign(d, { hole: 4, phase: 0 })
    const b = d.balls[0]
    const from: Point = [-2.5, 1.13]
    Object.assign(b, { x: from[0], y: from[1], card: [1, 2, 2, 3] })
    const prediction = preview(courses[4], from, 0, 0.69, clock(d, m.elapsed), player)
    golf.act(d, m, 0, putt(d, 0, 0, 0.69))
    m.elapsed += 550
    golf.tick(d, m, 0.55)
    expect(b.loft ?? 0).toBeGreaterThan(0.24)
    const mid = JSON.stringify(d)
    golf.tick(d, m, 0)
    expect(JSON.stringify(d)).toBe(mid)
    const restored = JSON.parse(mid) as GolfState
    const ball = restored.balls[0]
    for (let i = 0; i < 115 && moving(ball); i++) {
      const step = [36, 73, 49, 61][i % 4]
      m.elapsed += step
      golf.tick(restored, m, step * 0.001)
    }
    expect(moving(ball)).toBe(false)
    expect(ball.loft).toBeUndefined()
    expect(ball.lift).toBeUndefined()
    expect(ball.x).toBeCloseTo(prediction.end[0], 5)
    expect(ball.y).toBeCloseTo(prediction.end[1], 5)
  })

  it('marks the take-off site in the spectator view without letting a viewer move it', () => {
    const { m, d } = match()
    Object.assign(d, { hole: 4, phase: 0 })
    Object.assign(d.balls[0], { x: -2.5, y: 1.13, card: [1, 2, 2, 3] })
    golf.act(d, m, 0, putt(d, 0, 0, 0.69))
    for (let n = 0; n < 13; n++) {
      m.elapsed += 50
      golf.tick(d, m, 0.05)
    }
    const view = golf.view!(d, -1).balls[0]
    expect(view.y).toBeGreaterThan(7.1)
    expect(view.hit).toBe('ramp')
    expect(view.impact?.[1] ?? 0).toBeGreaterThan(5.25)
    expect(view.impact![1]).toBeLessThan(5.45)
    view.impact![0] = 94
    expect(d.balls[0].impact![0]).toBe(-2.5)
  })

  it('plots the quantized shot the room will actually accept from a drag', () => {
    const { m, d } = match()
    Object.assign(d, { hole: 4, high: true, phase: 1.4 })
    Object.assign(d.balls[0], { x: 1.12, y: 1.13, card: [1, 2, 2, 3] })
    const a = 0.314843,
      power = 0.59453
    const forecast = previewPutt(d, 0, a, power, 0, player, -1)
    golf.act(d, m, 0, putt(d, 0, a, power, -1))
    for (let i = 0; i < 90 && moving(d.balls[0]); i++) {
      m.elapsed += 50
      golf.tick(d, m, 0.05)
    }
    const b = d.balls[0]
    expect(forecast.landing).toBeDefined()
    expect(forecast.result).toBe('rest')
    expect(forecast.end).toEqual([b.x, b.y])
  })

  it('offers a second pin and route on each later hole, shared by every screen and still playable', () => {
    const pins = courses.map(() => new Set<number>())
    for (let seed = 1; seed <= 16; seed++) {
      const { m, d } = match(seed, 6)
      for (let i = 0; i < 9; i++) {
        const c = courseFor(d)
        pins[i].add(c.cup[0])
        expect(c).toBe(courseFor(golf.view!(d, -1)))
        expect(c).toBe(courseFor(golf.view!(d, 5)))
        expect(preview(c, [c.cup[0], c.cup[1] - 1], 0, 0.07, 0, player).result, c.name).toBe('cup')
        for (const b of d.balls) {
          expect(b.x).toBeGreaterThan(c.lane[0][1])
          expect(b.x).toBeLessThan(c.lane[0][2])
        }
        d.next = ++m.elapsed
        golf.tick(d, m, 0.001)
      }
    }
    expect(pins[0].size).toBe(1)
    expect(pins.slice(1).every((p) => p.size > 1)).toBe(true)
  })
})

describe('Aiming from the shoulder', () => {
  it('labels a bunker, a shortcut and a launch by the actual projected path', () => {
    const route = (hole: number, x: number, power: number) => {
      const shot = preview(courses[hole], [x, 1.13], 0, power, 0, player)
      return routeLabel(shot, 0, false)
    }
    expect(route(2, 0.88, 0.5)).toBe('Sand')
    expect(route(6, -2.72, 0.24)).toBe('Tunnel')
    expect(route(4, -2.5, 0.69)).toBe('Jump')
  })

  function controls() {
    const { d } = match()
    const commands: string[] = []
    const game = createGolf()
    const f = {
      w: 390,
      h: 796,
      time: 500,
      touch: true,
      me: 0,
      s: {},
      event: { data: d },
      send: (cmd: string) => commands.push(cmd),
      sound: () => {},
    } as unknown as Parameters<typeof game.draw>[0]
    Object.assign(game, { aimReady: true })
    const key = (code: string, down = true) => game.key!(f, code, down)
    return { d, game, f, key, commands }
  }

  it('lets a keyboard player lock onto the actual second pin, including a reverse lie', () => {
    const { d, key, commands } = controls()
    Object.assign(d, { hole: 1, high: true })
    Object.assign(d.balls[0], { x: 3.48, y: 15.1, card: [2] })
    key('KeyQ')
    key('Space')
    expect(commands).toEqual(['putt 1 0 31416 400'])
  })

  it('fine-tunes bearing and power then clears the modifier on interruption', () => {
    const { key, commands, game, f } = controls()
    key('ShiftLeft')
    key('KeyA')
    key('KeyW')
    key('Space')
    expect(commands).toEqual(['putt 0 0 -30 402'])
    f.time += 600
    key('ShiftLeft')
    game.cancelInputs!(f)
    key('KeyD')
    key('KeyS')
    key('Space')
    expect(commands[1]).toBe('putt 0 0 90 392')
  })

  it('slows the power slider for a lifted finger and keeps that setting when the finger lifts', () => {
    const { d, game, f, key, commands } = controls()
    const eyes = new PuttingEyes(courses[0])
    const b = d.balls[0]
    eyes.place({
      seat: 0,
      ball: b,
      target: [b.x, b.y],
      w: f.w,
      h: f.h,
      deck: golfLayout(f).deck.y,
      angle: 0,
      time: f.time,
      dt: 0.05,
      power: 0.4,
      done: false,
      attempted: -1000,
      reduced: false,
    })
    Object.assign(game, {
      scene: { eyes, project: eyes.project.bind(eyes), c: courses[0], headAt: () => undefined },
    })
    const gauge = golfLayout(f).gauge
    const x = gauge.x + gauge.w * 0.5,
      y = gauge.y + 10
    const drag = (type: 'down' | 'move' | 'up', dx: number, dy: number) =>
      game.pointer!(f, { id: 41, type, x: x + dx, y: y + dy })
    drag('down', 0, 0)
    drag('move', 0, -42)
    drag('move', (gauge.w - 24) * 0.25, -42)
    drag('up', (gauge.w - 24) * 0.25, -42)
    key('Space')
    expect(commands).toEqual(['putt 0 0 0 550'])
    expect(d.balls[0].shots).toBe(0)
  })
})

it('allows experienced caddies to play curved approaches around a blocked direct line', () => {
  const { d, m } = match(713, 6)
  m.people.forEach((p) => (p.bot = true))
  m.difficulty = 2
  let curves = 0
  for (let n = 0; n < 5200; n++) {
    m.elapsed += 50
    if (golf.tick(d, m, 0.05)) break
    for (const b of d.balls) if (b.at === m.elapsed && b.spin) curves++
  }
  expect(curves).toBeGreaterThan(0)
  expect(d.balls.every((b) => b.card.length === 9)).toBe(true)
})
