import { it, expect } from 'vitest'
import { pop, startRider } from '../shared/festival/skater'
import { skateMotion } from '../src/festival/skate-motion'

it('carries the first flip into the second tap without rewinding the board', () => {
  const p = startRider()
  pop(p, 'kick', false, 500)
  const single = skateMotion(p, 708).roll
  expect(single).toBeLessThan(-2.1)
  pop(p, 'kick', false, 708)
  expect(skateMotion(p, 708).roll).toBeCloseTo(single, 5)
  let last = single
  for (let t = 709; t <= 1288; t += 5) {
    const next = skateMotion(p, t).roll
    expect(next).toBeLessThanOrEqual(last)
    expect(last - next).toBeLessThan(0.26)
    last = next
  }
  expect(last).toBeCloseTo(-4 * Math.PI)
})

it('lifts the flicking boot past the rotating edge, catches with both feet and lets go of the deck', () => {
  const p = startRider()
  pop(p, 'heel', false, 500)
  const flick = skateMotion(p, 657)
  expect(flick.left.y).toBeGreaterThan(0.15)
  expect(flick.left.x).toBeGreaterThan(0.105)
  const landed = skateMotion(p, 915)
  expect(landed.left.y).toBeCloseTo(0.026, 2)
  expect(landed.right.y).toBeCloseTo(0.026, 2)
  Object.assign(p, { grab: 'Indy', held: 210, catchAt: 915 })
  expect(skateMotion(p, 1125).grab).toBeGreaterThan(0.9)
  p.released = 1125
  expect(skateMotion(p, 1265).grab).toBeLessThan(0.02)
})

it('keeps the supporting foot on the front bolts and plants the other beside the board', () => {
  const p = startRider()
  p.pushAt = 1000
  const kick = skateMotion(p, 1210)
  expect(kick.left.y).toBeCloseTo(0.026, 2)
  expect(kick.right.y).toBeLessThan(-0.1)
  expect(kick.right.x).toBeGreaterThan(0.225)
  p.stance = -1
  const switched = skateMotion(p, 1210)
  expect(switched.right.y).toBeCloseTo(0.026, 2)
  expect(switched.left.y).toBeLessThan(-0.1)
  expect(skateMotion(p, 1601).left.y).toBeCloseTo(0.026, 2)
})

it('continues leveling the board through a delayed kickflip instead of snapping the tail again', () => {
  const p = startRider()
  pop(p, 'pop', false, 500)
  const before = skateMotion(p, 683)
  pop(p, 'kick', false, 683)
  const justAfter = skateMotion(p, 684)
  expect(Math.abs(before.pitch - justAfter.pitch)).toBeLessThan(0.012)
  expect(skateMotion(p, 746).snap).toBeLessThan(0.02)
  expect(skateMotion(p, 881).roll).toBeLessThan(-1.2)
})
