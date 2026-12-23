import { describe, expect, it } from 'vitest'
import { practice } from '../shared/festival'
import court, { type CourtState } from '../shared/festival/court'
import { charge } from '../shared/festival/court-rules'
import create from '../src/festival/court'
import { layout, shotPrompt } from '../src/festival/court-hud'
import { basketPitch } from '../src/festival/court-scene'
import type { ViewFrame } from '../src/festival/view'

function fixture() {
  const m = practice(51, court.duration)
  m.people.forEach((a) => {
    a.bot = false
    a.active = a.i === 0 || a.i === 2
  })
  const data = court.init(m),
    p = data.players[0]!
  const sent: string[] = []
  const axes: number[][] = []
  const view = create()
  const frame: Pick<
    ViewFrame<CourtState>,
    'time' | 'event' | 'send' | 'axis' | 'interrupted' | 'w' | 'h' | 'me' | 'touch'
  > = {
    me: 0,
    time: 0,
    w: 390,
    h: 796,
    touch: true,
    event: { kind: 'court', data, duration: m.duration, elapsed: 0, edges: [] },
    send(cmd) {
      sent.push(cmd)
      court.act(data, m, 0, cmd)
    },
    axis(x, y) {
      axes.push([x, y])
    },
  }
  const f = frame as ViewFrame<CourtState>
  const tick = (t: number) => {
    m.elapsed = f.event.elapsed = f.time = t
  }
  tick(500)
  const { main, stick } = layout(f)
  const shoot = (type: 'down' | 'up' | 'cancel') => view.pointer?.(f, { type, id: 3, x: main.x, y: main.y })
  return { p, data, view, f, tick, sent, axes, stick, shoot }
}
describe('Sunset Court newcomer controls', () => {
  it.each([1.2, 3, 6.93, 9])(
    'responds to the ball arc while keeping the rim in frame from %i m away',
    (distance) => {
      const { p } = fixture()
      const eye = 1.62
      p.z = distance
      const high = { x: 0, y: 4.14, z: distance * 0.45 }
      const low = { x: 0, y: 2.9, z: distance * 0.45 }
      const frame = (point: typeof high, reduced = false) => basketPitch(p, eye, point, 0.5, reduced)
      const ring = Math.atan2(3.05 - eye, distance)
      expect(frame(high)).toBeGreaterThan(frame(low))
      expect(Math.abs(frame(high) - ring)).toBeLessThan(0.39)
      expect(frame(high, true)).toBeLessThan(frame(high))
      expect(basketPitch(p, eye, high, 0, false)).toBeCloseTo(basketPitch(p, eye, high, 1, false))
    },
  )
  it('keeps a charged shot alive when the wrong teammate number is pressed', () => {
    const { view, f, tick, shoot, sent, p } = fixture()
    shoot('down')
    tick(860)
    view.key!(f, 'Digit6', true)
    view.key!(f, 'Digit1', true)
    tick(500 + charge(p))
    shoot('up')
    expect(sent).toEqual(['load', 'shoot'])
    expect(p.shots).toBe(1)
  })
  it('clears both hands on a focus loss and ignores a late release', () => {
    const { f, stick, shoot, view, axes, tick, sent, p } = fixture()
    shoot('down')
    view.pointer!(f, { type: 'down', id: 2, x: stick.x, y: stick.y - stick.r / 2 })
    expect(axes.at(-1)![1]).toBeGreaterThan(0)
    tick(950)
    view.cancelInputs?.(f)
    shoot('up')
    expect(axes.at(-1)).toEqual([0, 0])
    expect(sent).toEqual(['load', 'cancel'])
    expect(p.held).toBe(-1)
    expect(p.shots).toBe(0)
  })
  it('does not send a second command for a passed ball on key release', () => {
    const { view, f, tick, sent, data } = fixture()
    view.key!(f, 'Space', true)
    tick(871)
    view.key!(f, 'Digit3', true)
    view.key!(f, 'Space', false)
    expect(sent).toEqual(['load', 'pass:2'])
    expect(data.ball).toMatchObject({ kind: 'pass', to: 2 })
  })
  it('ignores early input, a blocked screen and moves still on cooldown in the room', () => {
    const { view, f, sent, p, shoot } = fixture()
    f.event.elapsed = -25
    shoot('down')
    f.event.elapsed = 458
    f.interrupted = true
    view.key!(f, 'Digit3', true)
    f.interrupted = false
    p.ready = 480
    view.key!(f, 'KeyQ', true)
    expect(sent).toEqual([])
  })
  it('makes the button and meter agree from the initial hold through release, with a fake when blocked', () => {
    const { p, data, shoot } = fixture()
    shoot('down')
    const read = (dt: number) => shotPrompt(data, p, p.held + dt, 0, 0, p.held)
    expect(read(100).button).toBe('HOLD')
    expect(read(charge(p) - 85)).toMatchObject({ button: 'RELEASE', green: true, perfect: false })
    expect(read(charge(p))).toMatchObject({ button: 'RELEASE', green: true, perfect: true })
    expect(read(charge(p) + 240)).toMatchObject({ button: 'LATE', green: false })
    Object.assign(data.players[6]!, { x: 0, z: p.z - 1.2, at: p.held + 427, move: 'block' })
    expect(read(charge(p))).toMatchObject({ button: 'HOLD', fake: true })
  })
  it.each([
    [568, 272],
    [667, 327],
    [320, 520],
    [390, 796],
    [1360, 740],
  ])('keeps the timing strip clear of the score, stick and buttons at %i×%i', (w, h) => {
    const l = layout({ w, h, touch: true })
    const left = l.labelX - l.labelW / 2,
      right = left + l.labelW
    const half = l.small ? 31.5 : 38
    const y = l.labelY
    expect(y - half).toBeGreaterThanOrEqual(l.pad + Math.max(l.scoreH, l.mapH))
    expect(y + half).toBeLessThanOrEqual(h - l.pad)
    for (const target of [l.side, l.main, l.alt, { ...l.stick, w: l.stick.r * 2, h: l.stick.r * 2 }]) {
      if (target.x + target.w / 2 <= left || target.x - target.w / 2 >= right) continue
      expect(y + half).toBeLessThanOrEqual(target.y - target.h / 2)
    }
  })
})
