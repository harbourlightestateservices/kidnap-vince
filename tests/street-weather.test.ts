import { expect, it } from 'vitest'
import { setup } from './city-helper'
import { driveTraffic } from '../server/junction'
import { Daylight, daylightProgress } from '../src/sky'
import { stateFor } from '../server/festival'
import { names } from '../shared/data'
import { bookmark, prepareResume, resumeNight } from '../server/bookmark'
import { Game } from '../server/game'

function weather(season: number) {
  const r = setup(3, 2)
  r.w.voiceSeed = 0
  r.s.season = season
  const wait = (sec: number) => {
    r.game.now += sec * 1000
    r.t.commerce.tick(0.04)
  }
  wait(0)
  return { ...r, wait }
}

it('advances the sun while exploring, saves the same hour and leaves the final sunset for the last win', () => {
  const { game, w, s, t, wait } = weather(0)
  const progress = daylightProgress(w)
  wait(90)
  const later = daylightProgress(w)
  expect(later).toBeGreaterThan(progress)
  expect(later).toBeLessThan(1 / 3)
  expect(daylightProgress(stateFor(s, names[1], t).world!)).toBeCloseTo(later)
  const b = bookmark(game)!
  const replay = new Game(94)
  expect(prepareResume(replay, b)).toBe(true)
  replay.join('new', 'Friend')
  resumeNight(replay, b)
  expect(daylightProgress(replay.s.world!)).toBeCloseTo(later)
  w.city!.done.push(0)
  wait(1)
  expect(daylightProgress(w)).toBeCloseTo(1 / 3)
  wait(12000)
  expect(daylightProgress(w)).toBeLessThan(2 / 3)
  w.city!.done.push(2, 4)
  wait(1)
  expect(daylightProgress(w)).toBe(1)
})

it('brings a shower through a parked spring crew, then lets the road dry', () => {
  const { w, wait } = weather(3)
  const sun = new Daylight()
  const sample = () => {
    sun.update(daylightProgress(w), 3, 0, w.city?.clock)
    return [sun.rain, sun.wetness]
  }
  expect(sample()).toEqual([0, 0])
  wait(55)
  expect(sample()[0]).toBeGreaterThan(0.9)
  wait(45)
  const [rain, wet] = sample()
  expect(rain).toBe(0)
  expect(wet).toBeGreaterThan(0.35)
  wait(45)
  expect(sample()).toEqual([0, 0])
})

it('slows motorists in a snow squall and restores their pace when it blows over', () => {
  const { w, game, wait } = weather(2)
  const car = { x: 555, z: -146, speed: 8, dir: 1, yaw: Math.PI / 2, id: 10051, braking: false }
  const tick = () => driveTraffic(w, car, 8, game.now, 0.1, 5, [])
  tick()
  expect(car.speed).toBe(8)
  wait(55)
  tick()
  expect(car.speed).toBeLessThan(8)
  expect(car.braking).toBe(true)
  wait(90)
  for (let i = 0; i < 8; i++) tick()
  expect(car.speed).toBe(8)
})
