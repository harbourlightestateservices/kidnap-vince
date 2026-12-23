import { expect, it } from 'vitest'
import { setup } from './city-helper'
import { traffic } from '../server/traffic'
import { yieldAt } from '../server/junction'
import { crossRoads, marketZ, streets } from '../shared/blocks'
import { touchingTraffic } from '../shared/road'
import { setupFleet } from '../shared/fleet'
import type { Motorist } from '../shared/sim'

function street(coast = false) {
  const { game, w, s } = setup(6, 2)
  game.now += 3000
  const x = coast ? 35 : 325,
    z = coast ? -34 + 2.68 : marketZ + 2.82
  const car: Motorist = {
    id: 408,
    dir: 1,
    x,
    z,
    speed: 8,
    yaw: Math.PI / 2,
    street: coast ? undefined : 1,
  }
  w.traffic = [car]
  Object.assign(w.van, { x: x + 34, z: z - 5.5, yaw: -Math.PI / 2, speed: 0 })
  const step = () => {
    game.now += 80
    traffic(w, game.now, 0.08, s.players)
  }
  return { w, s, car, x, z, step }
}

it.each([true, false])('brakes for a friend in the road and resumes after they cross (coast %s)', (coast) => {
  const { w, x, z, car, step } = street(coast)
  const friend = w.people[1]
  Object.assign(friend, { seat: -1, x: x + 16, z, yaw: 0, speed: 0 })
  let braked = false
  for (let j = 0; j < 50; j++) {
    step()
    if (car.braking) braked = true
  }
  expect(car.x).toBeGreaterThan(x + 6)
  expect(car.x).toBeLessThan(friend.x - 2.7)
  expect(car.speed).toBeLessThan(0.2)
  expect(braked).toBe(true)
  friend.z += 4
  for (let j = 0; j < 35; j++) step()
  expect(car.x).toBeGreaterThan(friend.x + 4)
  expect(car.braking).toBeFalsy()
})

it.each([true, false])('waits for an offline crew member until they leave play (coast %s)', (coast) => {
  const { w, s, x, z, car, step } = street(coast)
  s.players[2].online = false
  const person = w.people[2]
  Object.assign(person, { seat: -1, x: x + 14, z, yaw: 0, speed: 0 })
  for (let j = 0; j < 55; j++) step()
  expect(car.speed).toBe(0)
  expect(car.x).toBeLessThan(person.x - 2)
  s.players[2].caught = 'Raid'
  for (let j = 0; j < 38; j++) step()
  expect(car.x).toBeGreaterThan(person.x + 4)
  expect(car.braking).toBeFalsy()
})

it('leaves a blocked junction clear even when its own avenue has priority', () => {
  const { w, car } = street()
  const centre = crossRoads[2]
  car.x = centre - 10
  const queue = { ...car, id: 810, x: centre + 9, speed: 0 }
  expect(yieldAt(w, car, 7, [car, queue])).toBe(0)
  queue.z = marketZ - 2.82
  expect(yieldAt(w, car, 7, [car, queue])).toBe(7)
  queue.z = car.z
  queue.speed = 8
  expect(yieldAt(w, car, 7, [car, queue])).toBe(7)
})

it('does not accelerate into a stopped van when another driver tailgates on the coast', () => {
  const { w, x, z, car, step } = street(true)
  Object.assign(w.van, { x: x + 11, z, yaw: Math.PI / 2 })
  w.fleet!.push({ ...w.van, x: x - 6, speed: 12 })
  for (let j = 0; j < 18; j++) {
    step()
    expect(touchingTraffic(w.van, 0, [car])).toBe(false)
  }
  expect(car.speed).toBeLessThan(1.8)
})

it.each([-1, 1])('yields to the full length of a van parked across both waterfront lanes (%i)', (dir) => {
  const { w, x, car, step } = street(true)
  Object.assign(w.van, { x: x + 20, z: -34, yaw: 0 })
  Object.assign(car, { dir, x: w.van.x - dir * 20, z: -34 + dir * 2.68, yaw: (dir * Math.PI) / 2 })
  for (let j = 0; j < 65; j++) {
    step()
    expect(touchingTraffic(w.van, 0, [car])).toBe(false)
  }
  expect(car.speed).toBeLessThan(0.45)
  w.van.z -= dir * 5
  for (let j = 0; j < 40; j++) step()
  expect((car.x - w.van.x) * dir).toBeGreaterThan(4)
})

it('only changes lanes on the waterfront while the wheels are rolling', () => {
  const { w, car, z, step } = street(true)
  // Use the clear south shoulder between the plaza and the first shop.
  const x = 15
  Object.assign(w.van, { x: x + 12, z, yaw: -Math.PI / 2 })
  Object.assign(car, { x, speed: 0, yieldUntil: 4000 })
  const parked = { ...car }
  for (let j = 0; j < 8; j++) step()
  expect(car.x).toBe(parked.x)
  expect(car.z).toBe(parked.z)
  expect(car.yaw).toBe(parked.yaw)
  for (let j = 0; j < 22; j++) {
    const before = { ...car }
    step()
    expect(Math.hypot(car.x - before.x, car.z - before.z)).toBeLessThanOrEqual(car.speed * 0.08 + 0.001)
  }
  expect(car.z).toBeGreaterThan(z + 0.36)
})

it('keeps the shoulder open for a pedestrian when an oncoming driver blocks the waterfront', () => {
  const { w, car, x, z, step } = street(true)
  Object.assign(w.van, { x: x + 20, z, yaw: -Math.PI / 2 })
  const friend = w.people[1]
  Object.assign(friend, { seat: -1, x: x + 16, z: z + 1.75, speed: 0 })
  for (let j = 0; j < 90; j++) {
    step()
    expect(car.z).toBeCloseTo(z)
  }
  expect(car.speed).toBe(0)
  expect(car.braking).toBe(true)
})

it('signals the direction of a bend before turning and cancels after straightening', () => {
  const { w, car, step } = street()
  Object.assign(w.van, { x: 152, z: marketZ + 2.82 })
  Object.assign(car, { x: 125, z: marketZ - 2.82, dir: -1, yaw: -Math.PI / 2 })
  step()
  expect(car.steering).toBe(1)
  expect(car.yaw).toBeCloseTo(-Math.PI / 2)
  for (let i = 0; i < 42; i++) step()
  expect(car.yaw).toBeCloseTo(0)
  expect(car.steering).toBeFalsy()
})

it('gives an oncoming wrong-way driver space and then recentres without snapping', () => {
  const { w, car, x, z, step } = street()
  Object.assign(w.van, { x: x + 26, z, yaw: -Math.PI / 2, speed: 8 })
  let shifted = 0
  for (let j = 0; j < 65; j++) {
    const before = car.z
    w.van.x -= 0.64
    step()
    expect(touchingTraffic(w.van, 0, [car])).toBe(false)
    expect(Math.abs(car.z - before)).toBeLessThan(0.33)
    expect(car.z - marketZ).toBeLessThan(5.8)
    shifted = Math.max(shifted, car.z - z)
  }
  expect(shifted).toBeGreaterThan(2.2)
  expect(car.z).toBeCloseTo(z, 1)
  expect(car.speed).toBeGreaterThan(5)
})

it('does not strand a northbound queue behind a parked van on a clear avenue', () => {
  const { w, car, step } = street()
  const x = crossRoads[2] + 2.71
  Object.assign(car, { x, z: -190, street: streets.length + 3, yaw: 0, dir: -1 })
  Object.assign(w.van, { x, z: -210, yaw: 0, speed: 0 })
  for (let j = 0; j < 125; j++) {
    const before = car.x
    step()
    expect(touchingTraffic(w.van, 0, [car])).toBe(false)
    expect(Math.abs(car.x - before)).toBeLessThan(0.33)
    expect(Math.abs(car.x - crossRoads[2])).toBeLessThan(5.8)
  }
  expect(car.z).toBeLessThan(-224)
  expect(car.x).toBeCloseTo(x, 1)
})

it('waits for a turning crew car that slows before its back bumper clears the junction', () => {
  const { w, s, t, game } = setup(6, 6)
  s.ride = 3
  setupFleet(w, 3)
  w.city!.pin = 12
  const [rear, front] = w.fleet!
  Object.assign(rear, { x: 288.92, z: -39.31, yaw: -1.803, speed: 0 })
  Object.assign(front, { x: 283.45, z: -40.12, yaw: -0.468, speed: 0.66 })
  w.traffic = [{ x: 279.29, z: -45.46, id: 17, yaw: Math.PI, dir: 1, speed: 0, street: 8 }]
  w.crossings = []
  t.convoy.start()
  t.syncSeats()
  for (let j = 0; j < 160; j++) {
    game.now += 40
    if (j === 30) w.traffic.length = 0
    for (const u of t.pads) Object.assign(u, { time: game.now, hold: true })
    t.convoy.tick(0.04)
    expect(rear.bumpAt).toBeUndefined()
    expect(front.bumpAt).toBeUndefined()
  }
  expect(front.z).toBeLessThan(-54)
  expect(rear.z).toBeLessThan(-49)
})
