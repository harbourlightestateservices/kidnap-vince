import { expect, it } from 'vitest'
import { setup } from './city-helper'
import { gym, place } from '../shared/city'
import { names } from '../shared/data'
import { stateFor } from '../server/festival'
import {
  activeTime,
  bell,
  flight,
  liftSide,
  target,
  throwCycle,
  type Workout,
} from '../shared/festival/workout'
import type { Festival } from '../shared/festival'

// Use genuine invitations, pad packets, the side-trip clock and city rewards.
function visit(n: number) {
  const world = setup(3, 6),
    { game, s, w, t, use } = world
  const q = place(gym)
  Object.assign(w.van, { x: q.x - 2, z: q.road + 2.5, yaw: Math.PI / 2, speed: 0 })
  t.syncSeats()
  t.practice = true
  const member = (i: number) => w.city!.guests![i]
  for (let i = 0; i < n; i++) {
    use('visit:enter', i)
    expect(member(i).place).toBe(gym)
    use('visit:counter', i)
    use(i ? 'visit:join:' + member(0).session : 'visit:invite', i)
  }
  use('visit:start')
  const view = (i: number) => stateFor(s, names[i], t).world!.festival as Festival<Workout> | undefined
  const round = view(0)!
  const step = (ms: number) => {
    for (let j = 0; j < ms; j += 40) game.advance(game.now + Math.min(40, ms - j))
  }
  return { ...world, member, view, round, step }
}

it('isolates six workouts, freezes a ball in flight during a raid and keeps playing if the host leaves', () => {
  const { t, w, member, view, round, step, use, game } = visit(6)
  const d = round.data,
    plans = ['box', 'row', 'wall', 'all', 'bench', 'box']
  expect(view(0)?.kind).toBe('workout')
  expect(w.festival).toBeUndefined()
  use('fest:pick:bench')
  expect(d.players[0].plan).toBeUndefined()
  step(4800)
  plans.forEach((plan, i) => use('fest:pick:' + plan, i))
  step(2200)
  expect(d.mask).toBe(63)
  expect(d.players.map((p) => p.station?.type)).toEqual(['box', 'row', 'wall', 'box', 'bench', 'box'])
  use('fest:box:0:A', 5)
  use('fest:row:0:pull', 1)
  expect(d.players[0].points[0]).toBe(0)
  expect(d.players[5].points[0]).toBe(1)
  const at = round.elapsed - bell(d)
  const to = target(d.seed, d.set, at + flight)
  use('fest:wall:0:' + to.x + ':' + to.y, 2)
  step(164)
  const freeze = structuredClone(round)
  t.practice = false
  t.raid.begin()
  expect(w.raid).toBeDefined()
  expect(view(3)).toBeUndefined()
  w.raid!.until = game.now + 240
  for (let k = 0; k < 100 && w.raid; k++) step(40)
  expect(w.raid).toBeUndefined()
  expect(round).toEqual(freeze)
  t.practice = true
  step(450)
  expect(d.players[2].points[0]).toBe(5)
  use('visit:quit', 0)
  step(80)
  expect(view(0)).toBeUndefined()
  expect(member(0).session).toBeUndefined()
  expect(view(4)?.data.mask).toBe(62)
  expect(w.city!.sessions![0].host).toBe(1)
})

it('awards the city buff and best score independently to a focused athlete and a circuit visitor', () => {
  const { round, step, member, w, use, game, s } = visit(2)
  const d = round.data
  step(4760)
  use('fest:pick:wall', 0)
  use('fest:pick:all', 1)
  for (let j = 0; j < 1800 && !member(0).result; j++) {
    const t = round.elapsed - bell(d)
    if (d.set >= 0 && t >= 210 && t < activeTime) {
      const a = d.players[0].station,
        b = d.players[1].station
      if (a?.type === 'wall' && t > a.at + throwCycle + 130) {
        const point = target(d.seed, d.set, t + flight)
        use('fest:wall:' + d.set + ':' + point.x + ':' + point.y, 0)
      }
      if (b?.type === 'box' && t >= b.ready + 220) use('fest:box:0:' + b.cue[b.step], 1)
      if (b?.type === 'bench' && j % 6 === 0)
        game.input(names[1], {
          type: 'control',
          epoch: s.epoch,
          value: { seq: 1000 + j, go: 0, steer: liftSide(b, d.set, t), pitch: 0, yaw: 0 },
        })
      if (b?.type === 'row') {
        const cmd = b.held < 0 ? (t > b.at + 810 ? 'pull' : '') : t >= b.held + b.target ? 'release' : ''
        if (cmd)
          game.input(names[1], {
            type: 'control',
            epoch: s.epoch,
            value: { seq: 1000 + j, go: 0, steer: 0, pitch: 0, yaw: 0, use: 'fest:row:2:' + cmd },
          })
      }
    }
    step(40)
  }
  const winner = member(0).result!,
    runner = member(1).result!
  expect(winner.rows.map((r) => r.i)).toEqual([0, 1])
  expect(winner.best).toBe(100)
  expect(runner.best).toBeGreaterThanOrEqual(60)
  expect(runner.best).toBeLessThan(90)
  expect(winner.benefit).toContain('Half visibility')
  expect(runner.benefit).toContain('Speed boost')
  expect(w.city!.scores![gym][0].perfect).toBe(true)
  expect(w.city!.scores![gym][1].perfect).toBe(false)
  expect(w.people[1].boostUntil).toBeGreaterThan(game.now)
  expect(w.city!.sessions).toHaveLength(0)
})
