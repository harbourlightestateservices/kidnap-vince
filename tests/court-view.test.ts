import { describe, expect, it } from 'vitest'
import { practice } from '../shared/festival'
import court, { type CourtState } from '../shared/festival/court'
import { charge } from '../shared/festival/court-rules'
import create, { courtSeat } from '../src/festival/court'
import { layout, shotPrompt, receiverSlots, pickReceiver } from '../src/festival/court-hud'
import { basketPitch, contestPitch, rimFlex } from '../src/festival/court-scene'
import { lift } from '../src/festival/court-players'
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
  it('keeps a close block in sight below the phone banner and inside desktop framing', () => {
    const { p } = fixture()
    const eye = 1.825
    const point = { x: p.x, y: 2.49, z: p.z - 0.82 }
    const angle = Math.atan2(point.y - eye, 0.82)
    const pitch = contestPitch(p, eye, point, 1, false)
    for (const fov of [66, 78, 91]) {
      const screenY = 0.5 - Math.tan(angle - pitch) / (2 * Math.tan((fov * Math.PI) / 360))
      expect(screenY).toBeGreaterThan(0.34)
      expect(screenY).toBeLessThan(0.52)
    }
    expect(contestPitch(p, eye, point, 0, false)).toBeCloseTo(-0.046)
    expect(contestPitch(p, eye, point, 1, true)).toBeLessThan(pitch)
  })
  it('allows a second thumb to choose a pass target mid-gather and keeps the release silent', () => {
    const { data, p, shoot, tick, f, view, sent } = fixture()
    shoot('down')
    tick(p.held + 402)
    const target = receiverSlots(f, layout(f), [2])[0]
    view.pointer!(f, { type: 'down', id: 9, x: target.x, y: target.y })
    view.pointer!(f, { type: 'up', id: 9, x: target.x, y: target.y })
    shoot('up')
    expect(sent).toEqual(['load', 'pass:2'])
    expect(data.ball).toMatchObject({ kind: 'pass', from: 0, to: 2 })
    expect(p.shots).toBe(0)
  })
  it('shows the same block warning as the contest when a guard leaves the floor', () => {
    const { data, p, shoot } = fixture()
    shoot('down')
    const now = p.held + charge(p)
    const q = data.players[6]!
    Object.assign(q, { x: p.x, z: p.z - 1.32, move: 'block', at: now - 12 })
    expect(shotPrompt(data, p, now, 0, 0, p.held).button).toBe('RELEASE')
    q.at -= 145
    expect(shotPrompt(data, p, now, 0, 0, p.held).button).toBe('HOLD')
  })
  it('lets the rim give on a slam and spring back without shaking on clean jumpers', () => {
    const { data } = fixture()
    data.play = 'score'
    data.at = 1500
    data.ball = { kind: 'dead', at: 1500, from: 0, points: 2 }
    expect(rimFlex(data, 1580, false)).toBe(0)
    data.ball.finish = 'dunk'
    expect(rimFlex(data, 1580, false)).toBeGreaterThan(0.12)
    expect(rimFlex(data, 1740, false)).toBeLessThan(0)
    expect(rimFlex(data, 2250, false)).toBe(0)
    expect(rimFlex(data, 1580, true)).toBe(0)
  })
  it('can dish from a jump without falling through the court at the moment of the pass', () => {
    const { p, f, data, shoot, tick, view } = fixture()
    Object.assign(p, { x: 0, z: 1.55, vz: -4 })
    shoot('down')
    const apex = p.held + charge(p)
    tick(apex)
    const before = lift(p, apex)
    view.key!(f, 'Digit3', true)
    shoot('up')
    expect(data.ball.kind).toBe('pass')
    expect(lift(p, apex + 1)).toBeCloseTo(before, 2)
    expect(lift(p, apex + 550)).toEqual(0)
    expect(p.shots).toBe(0)
  })
  it('keeps the shot button active when a second finger taps Cross after takeoff', () => {
    const { p, f, sent, shoot, tick, view } = fixture()
    Object.assign(p, { x: 0, z: 2.1, vz: -4 })
    shoot('down')
    tick(p.held + charge(p) - 20)
    const { alt } = layout(f)
    view.pointer!(f, { type: 'down', id: 9, x: alt.x, y: alt.y })
    view.pointer!(f, { type: 'up', id: 9, x: alt.x, y: alt.y })
    shoot('up')
    expect(sent).toEqual(['load', 'shoot'])
  })
  it('follows a selected participant without granting control or switching a live player', () => {
    const { f, shoot, view, sent } = fixture()
    f.follow = 2
    expect(courtSeat(f)).toBe(0)
    f.me = -1
    expect(courtSeat(f)).toBe(2)
    shoot('down')
    view.key!(f, 'KeyQ', true)
    expect(sent).toEqual([])
    f.follow = 6
    expect(courtSeat(f)).toBe(0)
    f.follow = 1
    expect(courtSeat(f)).toBe(0)
  })
  it('rises with the ball before a dunk, carries through release and lands', () => {
    const { p, shoot, tick } = fixture()
    Object.assign(p, { x: 0, z: 2.1, vz: -4 })
    shoot('down')
    const apex = p.held + charge(p)
    expect(lift(p, p.held)).toEqual(0)
    const before = lift(p, apex - 1)
    expect(before).toBeGreaterThan(0.8)
    tick(apex)
    shoot('up')
    expect(lift(p, apex + 1)).toBeCloseTo(before, 2)
    expect(lift(p, apex + 295)).toBeLessThan(before)
    expect(lift(p, apex + 600)).toEqual(0)
  })
  it.each([
    [320, 520],
    [360, 592],
    [390, 796],
    [480, 230],
    [480, 232],
    [512, 248],
    [568, 272],
    [667, 327],
    [844, 344],
    [768, 976],
    [1366, 720],
  ])('gives all five pass targets distinct hit areas at %i×%i', (w, h) => {
    const f = { w, h, touch: true }
    const l = layout(f)
    const seats = [1, 2, 3, 4, 5]
    const targets = receiverSlots(f, l, seats)
    expect(targets).toHaveLength(5)
    for (const box of targets) {
      expect(box.w).toBeGreaterThanOrEqual(44)
      expect(box.h).toBeGreaterThanOrEqual(44)
      expect(box.x - box.w / 2).toBeGreaterThanOrEqual(0)
      expect(box.x + box.w / 2).toBeLessThanOrEqual(w)
      expect(box.y - box.h / 2).toBeGreaterThanOrEqual(0)
      for (const sign of [-1, 1]) {
        const touch = { x: box.x + sign * (box.w / 2 - 1), y: box.y }
        expect(pickReceiver(targets, touch)?.i).toBe(box.i)
      }
      const overlays = [
        { x: l.pad + l.scoreW / 2, y: l.pad + l.scoreH / 2, w: l.scoreW, h: l.scoreH },
        { x: w - l.pad - l.mapW / 2, y: l.pad + l.mapH / 2, w: l.mapW, h: l.mapH },
        { x: l.labelX, y: l.labelY, w: l.labelW, h: l.small ? 63 : 76 },
        { ...l.stick, w: 2 * l.stick.r, h: 2 * l.stick.r },
        l.main,
        l.side,
        l.alt,
      ]
      for (const rect of overlays) {
        if (Math.abs(box.x - rect.x) >= (box.w + rect.w) / 2) continue
        expect(Math.abs(box.y - rect.y)).toBeGreaterThanOrEqual((box.h + rect.h) / 2)
      }
    }
  })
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
    [480, 230],
    [512, 248],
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
