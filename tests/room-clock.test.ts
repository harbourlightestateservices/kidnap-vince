import { it, expect } from 'vitest'
import { RoomClock } from '../src/room-clock'

it('keeps a late packet from rewinding a SWAT ring or giving a second target', () => {
  // Game clock and local timestamps recorded during a six-browser van chase.
  const c = new RoomClock(false)
  c.sync(707134, 1, 701471)
  expect(c.read(702774)).toBeCloseTo(708435, -1)
  const before = c.read(703255)
  c.sync(707932, 1, 703255)
  expect(c.read(703255)).toBeGreaterThanOrEqual(before)
  expect(c.read(703741)).toBeGreaterThan(before + 450)
  c.sync(709217, 1, 703741)
  expect(c.read(703741)).toBeGreaterThan(709370)
})

it('ignores an isolated long ping and adapts to a new sustained route', () => {
  const c = new RoomClock(false)
  c.ping(60)
  c.sync(2000, 1, 1030)
  c.ping(490)
  c.sync(3000, 1, 2030)
  expect(c.read(2030)).toBeCloseTo(3030)
  for (let i = 0; i < 6; i++) c.ping(160)
  c.sync(6000, 1, 5080)
  expect(c.read(5080)).toBeCloseTo(6080)
})

it('corrects an overestimate gradually while an escape pointer keeps moving', () => {
  const c = new RoomClock(false)
  c.ping(250)
  c.sync(1000, 1, 0)
  c.ping(50)
  let prev = c.read(0)
  for (let i = 40; i <= 6500; i += 40) {
    c.sync(1000 + i, 1, i)
    expect(c.read(i) - prev).toBeGreaterThan(38)
    prev = c.read(i)
  }
  expect(c.read(6500)).toBeCloseTo(7525)
})

it('survives a suspended tab with three stale frames followed by a current one', () => {
  const c = new RoomClock(false)
  c.sync(20_000, 1, 1000)
  for (let i = 0; i < 3; i++) c.sync(20_040 + i * 40, 1, 5200 + i)
  expect(c.read(5210)).toBeGreaterThan(24_200)
  c.sync(24_250, 1, 5250)
  expect(c.read(5250)).toBeCloseTo(24_250)
})

it('obeys authoritative pause, fast forward, load and local simulation changes', () => {
  const c = new RoomClock(false)
  c.sync(2000, 1, 1000)
  c.sync(2400, 0, 1500)
  expect(c.read(7000)).toBe(2400)
  c.sync(2420, 8, 7020)
  expect(c.read(7120)).toBe(3220)
  c.sync(3220, 1, 7120)
  expect(c.read(7220)).toBe(3320)
  c.sync(100, 1, 7240)
  expect(c.read(7250)).toBe(110)
  const solo = new RoomClock(true)
  solo.ping(90)
  solo.sync(1000, 1, 10)
  solo.sync(1050, 1, 2010)
  expect(solo.read(2010)).toBe(1050)
})

it('holds the last observed game time during a lost connection and accepts the recovered clock', () => {
  const c = new RoomClock(false)
  c.ping(100)
  c.sync(5000, 1, 1000)
  c.freeze(1800)
  expect(c.read(50_000)).toBe(5850)
  c.sync(5300, 1, 50_000)
  expect(c.read(50_010)).toBe(5310)
})
