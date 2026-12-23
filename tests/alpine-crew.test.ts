import { expect, it } from 'vitest'
import { names } from '../shared/data'
import { place } from '../shared/city'
import { practice } from '../shared/festival'
import alpine, { canMove, cue, duration, type AlpineState } from '../shared/festival/alpine'
import { clamp, marker, runAt } from '../shared/festival/alpine-course'
import { stateFor } from '../server/festival'
import { setup } from './city-helper'

it.each([53, 54, 55, 56, 57, 58, 59])(
  'finishes all six independent runs at %i without corrupting a spectator view',
  (stop) => {
    const match = practice(stop, duration, 164)
    const r = runAt(stop)
    const data = alpine.init(match)
    // Vary the host frame time while keeping the physical integration steps bounded.
    for (let n = 0; match.elapsed < duration; n++) {
      const ms = [30, 70, 50][n % 3]
      match.elapsed += ms
      if (alpine.tick(data, match, ms / 1000)) break
    }
    const view = alpine.view!(data, -1)
    expect(JSON.parse(JSON.stringify(view))).toEqual(view)
    expect(alpine.rank(view, match)).toEqual(alpine.rank(data, match))
    const table = alpine.rank(data, match)
    expect(new Set(table.map((row) => row.i)).size).toBe(6)
    for (const p of view.crew) {
      expect(p?.finish).toBeGreaterThan(45000)
      expect(p?.finish).toBeLessThan(duration)
      expect(p?.next).toBe(r.count)
      expect(p?.airPoints).toBeUndefined()
      expect(p?.press).toBeUndefined()
    }
  },
)

it('freezes a live six-player tow during a raid, then banks the original grab just once', () => {
  const { game, t, w, use, s } = setup(6, 6)
  const destination = place(54),
    r = runAt(54)
  Object.assign(w.van, { x: destination.x - 2, z: destination.road + 2.5, yaw: Math.PI / 2, speed: 0 })
  t.syncSeats()
  const advance = (ms: number) => {
    for (let j = 0; j < ms; j += 40) game.advance(game.now + 40)
  }
  for (let i = 0; i < 6; i++) {
    use('visit:enter', i)
    use('visit:counter', i)
    use(i ? 'visit:join:' + w.city!.guests![0].session : 'visit:invite', i)
  }
  use('visit:start', 0)
  const view = (i: number) => stateFor(s, names[i], t).world!.festival!
  const data = () => view(0).data as AlpineState
  expect(data().crew.filter(Boolean)).toHaveLength(6)
  advance(5600)
  for (let i = 0; i < 166; i++) {
    const d = data(),
      p = d.crew[0]!
    if (p.airPoints) break
    const now = view(0).elapsed
    const delta = cue(r, d.seed, p, now)
    if (!p.press && delta > 1150 && delta < 1280) use('fest:water:down')
    if (p.press && delta < 88 && canMove(r, p, now)) use('fest:water:up')
    const goal = marker(r, d.seed, 0)
    t.pads[0].steer = p.jump > 0 ? 0 : clamp((goal.x - p.x - p.vx * 0.21) / 2.4)
    t.pads[0].time = t.now
    advance(40)
  }
  const grab = data().crew[0]!
  expect(grab.airPoints).toBeGreaterThan(20)
  expect(grab.y).toBeGreaterThan(0.3)
  const before = structuredClone(view(0))
  for (const p of w.people) p.hiddenUntil = game.now + 60000
  t.raid.begin()
  expect(w.raid?.interrupted).toBe('road')
  advance(2600)
  use('fest:water:down', 0)
  t.raid.finish()
  for (let j = 0; j < 110 && w.raid; j++) advance(40)
  expect(w.raid).toBeUndefined()
  expect(view(0)).toEqual(before)
  expect(view(5).data).toEqual(before.data)
  advance(1170)
  const landed = data().crew[0]!
  expect(landed.airPoints).toBeUndefined()
  expect(landed.points).toBeGreaterThanOrEqual(grab.points + grab.airPoints!)
  expect(landed.tricks).toBe(1)
  advance(440)
  expect(data().crew[0]!.points).toBe(landed.points)
})
