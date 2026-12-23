import { expect, it } from 'vitest'
import { setup } from './city-helper'
import { stateFor } from '../server/festival'
import { bookmark, prepareResume, resumeNight } from '../server/bookmark'
import { Game } from '../server/game'
import { traffic } from '../server/traffic'
import { driveTraffic } from '../server/junction'
import { names } from '../shared/data'
import { cityPath, place, pinFor, competitions, shops, refreshers } from '../shared/city'
import { jobFor, serviceAction } from '../shared/commerce'
import { dist } from '../shared/sim'
import { driveable } from '../shared/road'
import { cityEnd } from '../shared/blocks'

function town(season = 0, seed = 2233, crew = 2) {
  const r = setup(6, crew)
  const { w, s, t, game } = r
  const c = w.city!
  s.season = season
  w.voiceSeed = seed
  s.sus = 22
  t.commerce.tick(0)
  const fair = c.fair!
  const input = (key: string, seat = 0) => {
    game.now += 155
    r.use(key, seat)
  }
  const go = (id: number, seat = 0) => {
    const q = place(id)
    Object.assign(w.people[seat], { x: q.x, z: q.z, seat: -1, stamp: 0, inside: false })
  }
  const sign = (choice: string, seat = 0) => {
    go(fair.site, seat)
    input('visit:enter', seat)
    input('visit:counter', seat)
    input('desk:parade:' + choice, seat)
    input('visit:leave', seat)
  }
  return { ...r, c, fair, input, go, sign }
}

it('stages a seasonal errand at different open counters without consuming normal work or event slots', () => {
  const locations = new Set()
  for (const k of [0, 1, 2, 3]) {
    const { c, fair } = town(k, k * 33204 + 51)
    expect(fair).toBeDefined()
    expect(fair.season).toBe(k)
    expect(refreshers).toContain(fair.site)
    expect(shops).toContain(fair.shop)
    expect(c.offers).toHaveLength(6)
    expect(c.done).toEqual([])
    locations.add(fair.site)
  }
  expect(locations.size).toBeGreaterThan(1)
})

it('routes around the procession, keeps an exit open for drivers already there and slows passing traffic', () => {
  const { w, t, game, fair, s } = town()
  expect(fair).toBeDefined()
  const home = place(fair.site), x = fair.cross
  const from = { x: home.x, z: home.road }
  for (const id of [...competitions, 9, ...shops]) {
    const q = place(id)
    const path = cityPath(from, q, Infinity, x)
    expect(path.every(p => Math.abs(p.x - x) > 6 || p.z < -129 || p.z > -57)).toBe(true)
    expect(Math.abs(path.at(-1)!.x - q.x)).toBeLessThan(0.1)
    expect(Math.abs(path.at(-1)!.z - q.road)).toBeLessThan(8)
  }
  const leaving = cityPath({ x, z: -82 }, home, 30, x)
  expect(leaving.every(p => Math.abs(p.x - x) < 5)).toBe(true)
  expect(leaving.at(-1)!.z).toBeGreaterThan(-58)
  const feeder = cityPath({ x, z: -206 }, home, Infinity, x)
  expect(feeder.every(p => Math.abs(p.x - x) > 6 || p.z < -129 || p.z > -57)).toBe(true)
  Object.assign(w.van, from, { yaw: Math.PI / 2, speed: 0 })
  t.syncSeats()
  traffic(w, game.now, 0.04, s.players)
  expect(w.crossings!.filter(a => a.routine === 'cheer' && dist(a, home) <= 22).length).toBeGreaterThan(1)
  const car = { x: x - 2.7, z: -98, speed: 7.5, dir: 1, yaw: Math.PI, id: 80100, braking: false }
  for (let n = 0; n < 8; n++) driveTraffic(w, car, 7.5, game.now, 0.1, 5, [])
  expect(car.speed).toBeLessThan(5)
  expect(car.speed).toBeGreaterThan(1)
})

it('lets a friend join a two-leg shore run, take the second leg and wind the parade down for everyone', () => {
  const { fair, c, s, t, sign, input, go, w } = town(1, 22, 3)
  expect(fair).toBeDefined()
  input('desk:parade:quiet')
  expect(c.job).toBeUndefined()
  go(22)
  input('visit:enter')
  input('visit:counter')
  input('desk:parade:quiet')
  expect(c.job).toBeUndefined()
  input('visit:leave')
  sign('quiet')
  const j = jobFor(c, 0)!
  expect(j).toMatchObject({ kind: 7, to: fair.shop, progress: 0 })
  expect(pinFor(c, 0)).toBe(fair.shop)
  expect(pinFor(c, 1)).toBe(0)
  sign('encore', 1)
  expect(jobFor(c, 1)).toBeUndefined()
  sign('join', 1)
  expect(jobFor(c, 1)).toBe(j)
  input('job:parade:0:0')
  expect(j.to).toBe(fair.shop)
  go(fair.shop)
  expect(serviceAction(w, 0)?.id).toBe('local:finish')
  input('job:finish:0')
  expect(j.to).toBe(fair.shop)
  input('job:parade:0:0')
  expect(j.to).toBe(fair.site)
  expect(pinFor(c, 0)).toBe(fair.site)
  expect(pinFor(c, 1)).toBe(fair.site)
  expect(stateFor(s, names[2], t).world!.city!.job).toBeUndefined()
  go(fair.site, 1)
  input('job:parade:0:0', 1)
  expect(j.progress).toBe(1)
  input('job:parade:1:0', 1)
  expect(jobFor(c, 1)).toBeUndefined()
  expect(fair.result).toBe('quiet')
  expect(s.sus).toBe(14)
  expect(s.players[0].cash).toBe(53)
  expect(s.players[1].cash).toBe(65)
  expect(s.players[2].cash).toBe(45)
  expect(pinFor(c, 0)).toBe(0)
  expect(c.done).toHaveLength(0)
  input('job:parade:1:0', 1)
  sign('encore', 1)
  expect(jobFor(c, 1)).toBeUndefined()
  expect(s.players[1].cash).toBe(65)
})

it('saves the return leg in a solo run, ignores double taps and rewards three well-timed cues', () => {
  const { game, t, c, s, fair, sign, go, input } = town(2, 41, 1)
  expect(fair).toBeDefined()
  sign('encore')
  go(fair.shop)
  input('job:parade:0:0')
  const b = bookmark(game)!
  const replay = new Game(81)
  expect(prepareResume(replay, b)).toBe(true)
  replay.join('new', 'Friend')
  resumeNight(replay, b)
  expect(replay.s.world!.city!.job).toMatchObject({ to: fair.site, progress: 1 })
  go(fair.site)
  input('job:parade:1:0')
  const j = jobFor(c, 0)!
  expect(j.progress).toBe(2)
  input('job:parade:2:0')
  expect(j.damage).toBe(1)
  input('job:parade:2:0')
  expect(j.damage).toBe(1)
  // Three sweeps. The safe zones are low, high and centre.
  for (const [step, seconds] of [[2, 0.54], [3, 1.44], [4, 0.99]]) {
    t.commerce.tick(seconds)
    input('job:parade:' + step + ':1')
  }
  expect(c.job).toBeUndefined()
  expect(fair.result).toBe('encore')
  expect(s.players[0].cash).toBe(77)
  expect(s.sus).toBe(24)
})

it('keeps the clock, reply and route frozen during a raid and resumes the same cue afterwards', () => {
  const { game, t, w, c, fair, sign, go, input } = town(2, 42, 1)
  sign('encore')
  go(fair.shop)
  input('job:parade:0:0')
  go(fair.site)
  input('job:parade:1:0')
  t.commerce.tick(0.54)
  const job = jobFor(c, 0)!, before = structuredClone(job)
  t.startSquad()
  expect(w.raid?.interrupted).toBe('road')
  expect(serviceAction(w, 0)).toBeUndefined()
  input('job:parade:2:0')
  t.commerce.tick(4.65)
  expect(job).toEqual(before)
  t.raid.finish()
  game.now = w.limit + 20
  t.raid.tick(.04)
  expect(w.raid).toBeUndefined()
  expect(pinFor(c, 0)).toBe(fair.site)
  expect(serviceAction(w, 0)?.id).toBe('local:finish')
  input('job:parade:2:0')
  expect(job.progress).toBe(3)
  expect(job.damage).toBe(0)
})

it('shows only the member’s own assignment and GPS preview when regrouping after a venue', () => {
  const { t, s, c, fair, sign } = town(2, 44, 2)
  sign('quiet', 1)
  t.step('return')
  const crew = stateFor(s, names[0], t).world!.city!
  const runner = stateFor(s, names[1], t).world!.city!
  expect(crew.pin).toBe(c.pin)
  expect(crew.job).toBeUndefined()
  expect(runner.job?.kind).toBe(7)
  expect(runner.pin).toBe(fair.shop)
})

it('clears the detour on timeout without trapping the GPS or handing out a reward', () => {
  const { c, fair, s, t, sign } = town(3, 131, 1)
  expect(fair).toBeDefined()
  sign('quiet')
  t.commerce.tick(2000)
  expect(fair.result).toBe('late')
  expect(c.job).toBeUndefined()
  expect(competitions).toContain(c.pin)
  expect(s.players[0].cash).toBe(45)
})

it('lets a substitute finish an abandoned handoff without replacing any active crew member', () => {
  const { c, fair, sign, go, input, s, w, game } = town(2, 33, 3)
  sign('quiet')
  sign('join', 1)
  go(fair.shop)
  input('job:parade:0:0')
  s.players[0].online = false
  sign('join', 2)
  expect(jobFor(c, 2)).toBeUndefined()
  s.players[1].online = false
  sign('join', 2)
  const job = jobFor(c, 2)
  expect(job?.progress).toBe(1)
  expect(job?.members).toEqual([0, 1, 2])
  expect(pinFor(c, 2)).toBe(fair.site)
  game.now = w.people[2].stamp // Clear the brief step-out animation.
  expect(serviceAction(w, 2)?.id).toBe('local:finish')
  input('job:parade:1:0', 2)
  expect(fair.result).toBe('quiet')
  expect(s.players[2].cash).toBe(65)
  expect(c.job).toBeUndefined()
})

it('drives the real assisted route around an active march in live traffic', () => {
  const { c, fair, t, w, game, s } = town(0, 64, 1)
  const q = place(fair.site), end = place(fair.shop)
  c.pin = w.stop = w.trip = end.id
  Object.assign(w.van, { x: q.x, z: q.road - 2.8, speed: 0, yaw: -Math.PI / 2 })
  t.convoy.start()
  t.syncSeats()
  let closest = Infinity, used = 0
  for (; used < 1850; used++) {
    game.now += 40
    if (used % 2 === 0) traffic(w, game.now, 0.08, s.players)
    t.convoy.gps.drive(0, 0, 0.04, true)
    if (w.van.z < -60 && w.van.z > -125) closest = Math.min(closest, Math.abs(w.van.x - fair.cross))
    if (dist(w.van, { x: end.x, z: end.road }) < 6) break
    if (!driveable(w.van, cityEnd, 0, true) || w.incident) break
  }
  expect(Number.isFinite(closest)).toBe(true)
  expect(closest).toBeGreaterThan(15)
  expect(w.incident).toBeFalsy()
  expect(dist(w.van, {x: end.x, z: end.road})).toBeLessThan(6)
})

it('lets a stopped GPS driver use the reopened crossing without selecting a destination again', () => {
  const { c, fair, t, w, game } = town(0, 0, 1)
  const start = place(fair.site)
  c.pin = w.stop = w.trip = 23
  Object.assign(w.van, { x: start.x, z: start.road + 2.4, speed: 0, yaw: Math.PI / 2 })
  t.convoy.start()
  t.syncSeats()
  const drive = () => {
    game.now += 40
    t.convoy.gps.drive(0, 0, .04, true)
  }
  drive()
  expect(w.van.speed).toBeLessThan(0)
  fair.result = 'quiet'
  for (let n = 0; n < 20; n++) drive()
  expect(w.van.speed).toBeGreaterThan(0)
  expect(w.van.x).toBeGreaterThan(start.x)
})
