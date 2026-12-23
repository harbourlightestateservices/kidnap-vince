import { expect, it } from 'vitest'
import { names } from '../shared/data'
import { climbing, place } from '../shared/city'
import { stateFor } from '../server/festival'
import type { Festival } from '../shared/festival'
import { catchPhase, climbingRoute, type SportsState } from '../shared/festival/sports-rules'
import { setup } from './city-helper'

function visit(count: number) {
  const world = setup(3, 6)
  const { s, t, w, game, use } = world
  const crag = place(climbing)
  Object.assign(w.van, { x: crag.x - 2, z: crag.road + 2.5, yaw: Math.PI / 2, speed: 0 })
  t.syncSeats()
  t.practice = true
  const guest = (i: number) => w.city!.guests![i]
  for (let i = 0; i < count; i++) {
    use('visit:enter', i)
    use('visit:counter', i)
    use(i ? 'visit:join:' + guest(0).session : 'visit:invite', i)
  }
  use('visit:start')
  const view = (i: number) => stateFor(s, names[i], t).world!.festival as Festival<SportsState> | undefined
  const round = view(0)!
  const step = (ms: number) => {
    for (let j = 0; j < ms; j += 40) game.advance(game.now + Math.min(40, ms - j))
  }
  step(4800)
  return { ...world, step, guest, view, round }
}

it('freezes six climbers in mid-slip through a raid, then lets each save their own rope', () => {
  const { t, w, round, view, game, step, use } = visit(6)
  const d = round.data
  expect(d.mask).toBe(63)
  for (let n = 0; n < 5; n++) {
    const row = climbingRoute(d.seed, n)
    for (let i = 0; i < 6; i++) use('fest:hold:' + row.steady, i)
    step(1080)
  }
  const fork = climbingRoute(d.seed, 5)
  use('fest:hold:' + fork.clip, 0)
  for (let i = 1; i < 6; i++) use('fest:hold:' + fork.steady, i)
  step(1550)
  for (let i = 0; i < 6; i++) use('fest:hold:' + climbingRoute(d.seed, 6).steady, i)
  step(1030)
  const row = climbingRoute(d.seed, 7)
  for (let i = 0; i < 6; i++) use('fest:hold:' + (3 - row.steady - row.fast), i)
  step(260)
  expect(d.players[0].fall).toBe('clipped')
  expect(d.players.slice(1).every((p) => p.fall === 'sliding')).toBe(true)
  const before = structuredClone(round)
  t.practice = false
  for (const person of w.people) person.hiddenUntil = game.now + 60000
  t.raid.begin()
  expect(view(2)).toBeUndefined()
  step(1800)
  use('fest:brace', 3)
  t.raid.finish()
  for (let i = 0; i < 110 && w.raid; i++) step(40)
  expect(view(5)).toEqual(before)
  t.practice = true
  use('fest:brace', 4)
  step(1120)
  expect(d.players.map((p) => p.height)).toEqual([7, 6, 6, 6, 7, 6])
  expect(d.players[4].fall).toBe('caught')
  use('visit:quit', 0)
  step(80)
  expect(view(0)).toBeUndefined()
  expect(view(5)?.data.mask).toBe(62)
})

it('pays and records a summit and a steady clear independently while the rest of the crew stays outside', () => {
  const { round, view, step, guest, use, w } = visit(2)
  expect(view(2)).toBeUndefined()
  for (let j = 0; j < 1400 && !guest(0).result; j++) {
    for (const i of [0, 1]) {
      const p = round.data.players[i]
      if (round.elapsed < p.wait + (i ? 320 : 100) || p.height >= 48) continue
      const row = climbingRoute(round.data.seed, p.height)
      const catchable = Math.abs(catchPhase(row, round.elapsed) - 0.5) < 0.12
      let lane = row.steady
      if (!i && row.clip >= 0 && p.stamina! < 60) lane = row.clip
      else if (!i && p.stamina! >= 22 && catchable) lane = row.fast
      use('fest:hold:' + lane, i)
    }
    step(40)
  }
  expect(guest(0).result?.best).toBe(100)
  expect(guest(0).result?.benefit).toContain('+$10')
  expect(guest(1).result?.benefit).toContain('+$6')
  expect(w.city!.scores![climbing][1].perfect).toBe(false)
  expect(w.city!.scores![climbing][2]).toBeUndefined()
  expect(w.city!.sessions).toHaveLength(0)
})
