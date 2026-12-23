import { expect, it } from 'vitest'
import { setup } from './city-helper'
import { cityControls } from './city-controls'
import { roadPursuit } from '../server/roadChase'
import { lane, traffic } from '../server/traffic'
import { alleyPose, cityEntrances, turnMs } from '../shared/getaway'
import { names } from '../shared/data'
import { driveable, touchingTraffic } from '../shared/road'
import { cityEnd } from '../shared/blocks'
import { dist, local } from '../shared/sim'

const route = [0, 12, 10, 2, 4, 11, 9]

function market(x: number, z: number, yaw = Math.PI / 2) {
  const result = setup(6, 6)
  const { game, w, t } = result
  w.city!.done = route.slice(0, -1)
  w.city!.pin = 9
  w.stop = w.trip = 9
  game.now = 761540
  Object.assign(w.van, { x, z, yaw, speed: 0, slide: 0 })
  t.convoy.start()
  t.step('road')
  t.syncSeats()
  return result
}

it.each([
  [557.45, -151, 3.13, 561.22],
  [557.44, -150.71, -3.05, 561.29],
  [557.32, -150.16, -2.84, 561.54],
])('pulls away across the lane at pottery x%s without swinging into the queue', (x, z, yaw, other) => {
  const { game, w, t } = market(x, z, yaw)
  game.now = 427350
  w.city!.pin = w.stop = w.trip = 10
  const queue = [
    { x: other, z: -151.82, yaw: -Math.PI / 2, id: 101101, dir: -1, speed: 0, street: 1 },
    { x: other + 5.84, z: -151.82, yaw: -Math.PI / 2, id: 101100, dir: -1, speed: 0, street: 1 },
  ]
  w.traffic = queue
  for (let tick = 0; tick < 250; tick++) {
    game.now += 40
    if (tick % 2 === 0) traffic(w, t.now, 0.08)
    t.convoy.gps.drive(0, 0, 0.04, true)
    expect(touchingTraffic(w.van, 0, queue, false)).toBe(false)
    expect(w.van.bumpAt).toBeUndefined()
    expect(driveable(w.van, cityEnd, 0, true)).toBe(true)
  }
  expect(w.incident).toBeFalsy()
  expect(w.van.x).toBeLessThan(535)
  expect(queue[0].x).toBeLessThan(551)
})

it.each([
  [557.45, -150.16, -2.84, 567.06, 561.54],
  [552.03, -148.71, -1, 560.09, 552.81],
])('keeps the pedal pub and queue moving through a close merge at x%s', (x, z, yaw, tail, head) => {
  const { game, w, s, t } = market(x, z, yaw)
  s.ride = w.ride = 8
  game.now = 427350
  w.city!.pin = w.stop = w.trip = 10
  const queue = [
    { x: tail, z: -151.82, yaw: -Math.PI / 2, id: 101100, dir: -1, speed: 0, street: 1 },
    { x: head, z: -151.82, yaw: -Math.PI / 2, id: 101101, dir: -1, speed: 0, street: 1 },
  ]
  w.traffic = queue
  for (let tick = 0; tick < 300; tick++) {
    game.now += 40
    if (tick % 2 === 0) traffic(w, t.now, 0.08)
    t.convoy.gps.drive(0, 0, 0.04, true)
    expect(touchingTraffic(w.van, 8, queue, false)).toBe(false)
    expect(w.van.bumpAt).toBeUndefined()
  }
  expect(w.incident).toBeFalsy()
  expect(w.van.x).toBeLessThan(535)
  expect(queue[1].x).toBeLessThan(551)
})

it('gets back out of the fishing pier queue for a westbound U-turn without a reset', () => {
  const { game, w, t } = market(799.67, -32.24, 1.57)
  game.now = 1186400
  w.city!.pin = w.stop = w.trip = 0
  const queue = [
    { x: 795.38, z: -30.72, yaw: 1.93, id: 21, dir: 1, speed: 0 },
    { x: 789.19, z: -31.61, yaw: 1.64, id: 19, dir: 1, speed: 0 },
    { x: 791.87, z: -36.8, yaw: -1.52, id: 16, dir: -1, speed: 8.63 },
  ]
  w.traffic = queue
  for (let tick = 0; tick < 200; tick++) {
    game.now += 40
    if (tick % 2 === 0) traffic(w, t.now, 0.08)
    t.convoy.gps.drive(0, 0, 0.04, true)
    expect(touchingTraffic(w.van, 0, queue, false)).toBe(false)
    expect(w.van.bumpAt).toBeUndefined()
  }
  expect(w.incident).toBeFalsy()
  expect(w.van.x).toBeLessThan(770)
  expect(queue[0].x).toBeGreaterThan(800)
})

it('clears a stationary queue before turning south on the last junction home', () => {
  const { game, w, t } = market(1767.94, -266.22, 1.57)
  game.now = 2118350
  const queue = [
    { x: 1766.52, z: -264.18, yaw: Math.PI / 2, id: 102100, dir: 1, speed: 0, street: 2 },
    { x: 1758.33, z: -264.18, yaw: Math.PI / 2, id: 102101, dir: 1, speed: 0, street: 2 },
  ]
  w.traffic = queue
  for (let tick = 0; tick < 250; tick++) {
    game.now += 40
    if (tick % 2 === 0) traffic(w, t.now, 0.08)
    t.convoy.gps.drive(0, 0, 0.04, true)
    expect(touchingTraffic(w.van, 0, queue, false)).toBe(false)
    expect(w.van.bumpAt).toBeUndefined()
  }
  expect(w.incident).toBeFalsy()
  expect(w.van.z).toBeGreaterThan(-230)
  expect(queue[0].x).toBeGreaterThan(1772)
})

it('reconsiders a close waypoint between two stationary queues before trying to rejoin the lane', () => {
  const { game, w, t } = market(937.021, -149.05, 2.42)
  w.city!.pin = w.stop = w.trip = 6
  const v = w.van
  // Keep the waypoint chosen 1.8 m earlier, as in the six-client drive.
  t.convoy.gps.drive(0, 0, 0, true)
  v.x = 938.83
  t.syncSeats()
  const queue = [
    { x: 948.44, z: -151.82, yaw: -Math.PI / 2, id: 101100, dir: -1, speed: 0, street: 1 },
    { x: 941.57, z: -150.43, yaw: -1.2, id: 101101, dir: -1, speed: 0, street: 1 },
    { x: 936.19, z: -146.18, yaw: Math.PI / 2, id: 101000, dir: 1, speed: 0, street: 1 },
  ]
  w.traffic = queue
  for (let tick = 0; tick < 220; tick++) {
    game.now += 40
    if (tick % 2 === 0) traffic(w, t.now, 0.08)
    t.convoy.gps.drive(0, 0, 0.04, true)
    if (!tick) expect(w.wheel).toBeCloseTo(0.0196, 2)
    expect(touchingTraffic(v, 0, queue, false)).toBe(false)
    expect(v.bumpAt).toBeUndefined()
  }
  expect(w.incident).toBeFalsy()
  expect(v.x).toBeGreaterThan(965)
  expect(queue[1].x).toBeLessThan(930)
  expect(queue[2].x).toBeGreaterThan(950)
})

it.each([9, 4])('passes waiting cross-traffic at a steady pace on the way to stop %i', (pin) => {
  const { game, w, t } = market(465.479, -264.52)
  game.now = 659500
  w.city!.pin = w.stop = w.trip = pin
  const queue = [
    { x: 455.87, z: -264.18, yaw: Math.PI / 2, id: 102017, dir: 1, speed: 0, street: 2 },
    { x: 470.71, z: -261.09, yaw: 0, id: 109102, dir: -1, speed: 0, street: 9 },
    { x: 470.71, z: -255.43, yaw: 0, id: 109101, dir: -1, speed: 0, street: 9 },
  ]
  w.traffic = queue
  for (let tick = 0; tick < 180; tick++) {
    game.now += 50
    if (tick % 2 === 0) traffic(w, t.now, 0.1)
    t.convoy.gps.drive(0, 0, 0.05, true)
    if (tick >= 22 && w.van.x < 471) expect(w.van.speed).toBeGreaterThan(0.8)
    expect(touchingTraffic(w.van, 0, queue, false)).toBe(false)
    expect(w.van.bumpAt).toBeUndefined()
  }
  expect(w.incident).toBeFalsy()
  expect(w.van.x).toBeGreaterThan(485)
  expect(queue[1].z).toBeLessThan(-269)
})

it('replans a pottery U-turn when a parked car blocks part of the reverse arc', () => {
  const { game, w, t } = market(556.8427, -148.377, -0.3595)
  game.now = 256550
  w.city!.pin = w.stop = w.trip = 10
  // The van has just passed its first waypoint laterally, leaving it on
  // the right while the rest of the route is on the left.
  t.convoy.gps.drive(0, 0, 0, true)
  expect(t.convoy.gps.paths.get(0)?.points[0].x).toBeCloseTo(552.8427)
  w.van.x = 551.7974
  t.syncSeats()
  const queue = [
    { x: 561.4064, z: -151.82, yaw: -Math.PI / 2, id: 101108, dir: -1, speed: 0, street: 1 },
    { x: 554.5923, z: -151.82, yaw: -Math.PI / 2, id: 101109, dir: -1, speed: 0, street: 1 },
    { x: 542.1894, z: -146.18, yaw: Math.PI / 2, id: 101017, dir: 1, speed: 0, street: 1 },
  ]
  w.traffic = queue
  for (let tick = 0; tick < 180; tick++) {
    game.now += 50
    if (tick % 2 === 0) traffic(w, t.now, 0.1)
    t.convoy.gps.drive(0, 0, 0.05, true)
    expect(touchingTraffic(w.van, 0, queue, false)).toBe(false)
    expect(w.van.bumpAt).toBeUndefined()
  }
  expect(w.incident).toBeFalsy()
  expect(w.van.x).toBeLessThan(530)
  expect(queue[1].x).toBeLessThan(550)
})

it('clears the coastal queue after a raid leaves four inactive crew positions in the lane', () => {
  const { game, s, w, t } = setup(11, 2)
  game.now = 1253000
  const tour = [12, 11, 10, 4, 2, 6, 0, 8, 15, 13, 14]
  w.city!.done = tour.slice(0, 7)
  w.city!.pin = w.stop = w.trip = 8
  Object.assign(w.van, { x: 504.6483, z: -47.6274, yaw: 1.4537, speed: 0, slide: 0 })
  w.people[0].seat = 1
  w.people[1].seat = 0
  for (let i = 2; i < 6; i++) {
    s.players[i].caught = 'Raid'
    Object.assign(w.people[i], { seat: -1, x: 526.925 + (i - 2) * 0.628, z: -47.947 + (i - 2) * 0.102 })
  }
  t.convoy.start()
  t.step('road')
  t.syncSeats()
  const queue = [
    { x: 510.499, z: -47.943, id: -211, yaw: 1.553, dir: 1, speed: 0 },
    { x: 516.691, z: -47.899, id: 108000, yaw: 1.593, dir: 1, speed: 0 },
    { x: 522.88, z: -47.65, id: -209, yaw: 1.65, dir: 1, speed: 0 },
    { x: 498.485, z: -46.753, id: 109005, yaw: 1.37, dir: 1, speed: 0 },
  ]
  w.traffic = queue
  for (let tick = 1; tick <= 170; tick++) {
    for (let i = 0; i < 2; i++)
      game.input(names[i], { type: 'control', epoch: s.epoch, value: cityControls(game, i, tick, tour) })
    game.advance(game.now + 50)
    expect(touchingTraffic(w.van, 0, queue, false)).toBe(false)
    expect(w.van.bumpAt).toBeUndefined()
  }
  expect(w.incident).toBeFalsy()
  expect(queue[2].x).toBeGreaterThan(545)
  expect(w.van.x).toBeGreaterThan(535)
})

it('reserves the whole landing space while reversing out of a coastal alley', () => {
  const { game, w, t } = market(575.1711, -33.2379, 1.8076)
  w.city!.pin = w.stop = w.trip = 8
  game.now = 1410000
  t.startSquad()
  const r = w.raid!
  game.now = 1423550
  r.escaped!.fill(true)
  const door = cityEntrances.find((q) => q.x === 591 && q.z === -40)!
  const from = { ...w.van }
  const hide = { door, from, start: game.now - turnMs - 5000, exit: game.now, slot: 0 }
  r.pursuit!.roads![0].hide = hide
  Object.assign(w.van, alleyPose(hide, 1))
  const car = { id: -245, dir: 1, x: 550.62, z: lane(550.62, 1), yaw: 1.89, speed: 7.4 }
  w.traffic = [car]
  while (game.now - hide.exit < turnMs) {
    game.now += 50
    traffic(w, t.now, 0.05)
    roadPursuit(t, r, 0.05)
    expect(touchingTraffic(w.van, 0, [car], false)).toBe(false)
  }
  expect(dist(w.van, from)).toBeLessThan(0.02)
  expect(car.x).toBeLessThan(from.x - 5)
  expect(car.speed).toBeLessThan(1)
})

it('looks around a bend before merging into a returning driver', () => {
  const { game, w, t } = market(1243.5954, -36.7803, 1.5076)
  game.now = 1073350
  const car = { id: 113005, dir: 1, street: 13, x: 1251.29, z: -47.23, yaw: Math.PI, speed: 5.4 }
  w.traffic = [car]
  for (let tick = 0; tick < 230; tick++) {
    game.now += 50
    traffic(w, t.now, 0.05)
    expect(touchingTraffic(w.van, 0, [car], false)).toBe(false)
    if (tick >= 27) t.convoy.gps.drive(0, 0, 0.05, true)
    expect(w.van.bumpAt).toBeUndefined()
  }
  expect(w.incident).toBeFalsy()
  expect(w.van.x).toBeGreaterThan(1260)
  expect(car.x).toBeLessThan(1240)
})

it('uses the available rear gap to free its nose when a stopped car leaves no turning room', () => {
  const { game, w, t } = market(1243.5954, -36.7803, 1.5076)
  game.now = 1077950
  t.convoy.gps.drive(0, 0, 0, true)
  Object.assign(w.van, { x: 1241.4655, z: -37.0683, yaw: 2.0455 })
  const car = { id: 113005, dir: -1, x: 1246.7079, z: -37.2402, yaw: -1.49567, speed: 0 }
  w.traffic = [car]
  let backing = 0
  for (let tick = 0; tick < 215; tick++) {
    game.now += 50
    traffic(w, t.now, 0.05)
    t.convoy.gps.drive(0, 0, 0.05, true)
    backing += Math.max(0, -w.van.speed * 0.05)
    expect(driveable(w.van, cityEnd, 0, true)).toBe(true)
    expect(touchingTraffic(w.van, 0, [car], false)).toBe(false)
    expect(w.van.bumpAt).toBeUndefined()
  }
  expect(w.incident).toBeFalsy()
  expect(w.van.x).toBeGreaterThan(1260)
  expect(backing).toBeGreaterThan(0.2)
  expect(backing).toBeLessThan(1.5)
})

it.each([false, true])('undoes a stalled turn at a kerb, with a pedestrian behind %s', (behind) => {
  const { game, w, t } = market(1032.1262, -37.9056, -0.3449)
  game.now = 1062400
  w.city!.pin = w.stop = w.trip = 0
  const initial = { ...w.van }
  const walker = { ...local(initial, 0, 3.15), id: 441, style: 1, yaw: 0 }
  w.traffic = []
  for (let tick = 0; tick < 280; tick++) {
    game.now += 50
    w.crossings = behind && tick < 65 ? [walker] : []
    t.convoy.gps.drive(0, 0, 0.05, true)
    if (behind && tick < 65) expect(dist(w.van, initial)).toBeLessThan(0.28)
    expect(driveable(w.van, cityEnd, 0, true)).toBe(true)
    expect(w.van.bumpAt).toBeUndefined()
  }
  expect(w.incident).toBeFalsy()
  expect(w.van.x).toBeLessThan(1010)
})

it.each(['intro', 'driver cleared', 'driver gone', 'crew cleared'])(
  'reports a stationary car to following traffic during a pursuit with %s',
  (reason) => {
    const { game, w, t } = market(612, -146.52)
    const v = w.van
    v.speed = 10.38
    v.slide = 0.68
    t.startSquad()
    const r = w.raid!
    if (reason !== 'intro') {
      game.now = r.searchAt + 500
      if (reason === 'driver gone') w.people[0].seat = -1
      else if (reason === 'crew cleared') r.escaped!.fill(true)
      else r.escaped![0] = true
      v.speed = 10.38
      v.slide = 0.68
    }
    const before = { ...v }
    roadPursuit(t, r, 0.04)
    expect(dist(before, v)).toBe(0)
    expect(v.speed).toBe(0)
    expect(v.slide).toBe(0)
  },
)

it('lets all six riders leave the market after the driver gets the first pursuit save', () => {
  const { game, s, w, t } = market(559.65, -150.94)
  s.paintWon = true // Keep driving through the market after the finale.
  t.startSquad()
  let driverFirst = false
  let contact = false
  let resumed: { x: number; time: number } | undefined
  for (let tick = 1; tick <= 700 && w.van.x < 668; tick++) {
    for (let i = 0; i < 6; i++)
      game.input(names[i], {
        type: 'control',
        epoch: s.epoch,
        value: cityControls(game, i, tick, route),
      })
    game.advance(game.now + 50)
    const done = w.raid?.escaped
    if (done?.[0] && !done[1]) driverFirst = true
    if (w.step === 'road') {
      resumed ??= { x: w.van.x, time: game.now }
      // Never leave an escape-door target or a pending reverse in control
      // once the road is handed back to the player.
      expect(t.convoy.gps.paths.get(0)?.pin ?? 9).toBe(9)
      if (game.now - resumed.time >= 1600) expect(w.van.x - resumed.x).toBeGreaterThan(3)
    }
    if (touchingTraffic(w.van, s.ride, w.traffic)) contact = true
  }
  expect(driverFirst).toBe(true)
  expect(resumed).toBeDefined()
  expect(w.step).toBe('road')
  expect(w.incident).toBeFalsy()
  expect(contact).toBe(false)
  expect(w.van.x).toBeGreaterThan(667)
}, 30000)

it.each([false, true])('clears the rear corner before merging, with a pedestrian ahead %s', (crossing) => {
  const { game, w, t } = market(570.67, -148.08, 2.01)
  game.now = 784000
  const v = w.van
  const start = { ...v }
  const car = { x: 567.77, z: -146.18, yaw: Math.PI / 2, id: 101000, dir: 1, speed: 0, street: 1 }
  w.traffic = [car]
  for (let j = 0; j < 280; j++) {
    game.now += 40
    if (j % 2 === 0) traffic(w, t.now, 0.08)
    if (crossing && j < 70) w.crossings = [{ ...local(start, 0, -3.6), id: 431, style: 1, yaw: 0 }]
    t.convoy.gps.drive(0, 0, 0.04, true)
    expect(driveable(v, cityEnd, 0, true)).toBe(true)
    expect(touchingTraffic(v, 0, [car])).toBe(false)
    if (crossing && j === 69) expect(dist(v, start)).toBeLessThan(0.25)
  }
  expect(w.incident).toBeFalsy()
  expect(v.x).toBeGreaterThan(600)
  expect(car.x).toBeGreaterThan(575)
})

it.each([1.98, 2.04])(
  'can leave a stationary side contact at %s m spacing without scraping or shunting',
  (gap) => {
    const { game, w, t } = market(612, -146.18 - gap)
    game.now = 784000
    const car = { x: 610.31, z: -146.18, yaw: Math.PI / 2, id: 101000, dir: 1, speed: 0, street: 1 }
    w.traffic = [car]
    for (let j = 0; j < 260; j++) {
      game.now += 40
      if (j % 2 === 0) traffic(w, t.now, 0.08)
      t.convoy.gps.drive(0, 0, 0.04, true)
      if (w.van.x < 615) {
        expect(car.x).toBeCloseTo(610.31)
        expect(w.van.yaw).toBeCloseTo(Math.PI / 2)
        expect(car.z - w.van.z).toBeGreaterThan(2.03)
      }
      expect(touchingTraffic(w.van, 0, [car], false)).toBe(false)
    }
    expect(w.incident).toBeFalsy()
    expect(w.van.x).toBeGreaterThan(645)
    expect(car.x).toBeGreaterThan(615)
  },
)

it.each([false, true])(
  'drives past the staggered queue on the curved road to the rodeo, pedestrian %s',
  (crossing) => {
    const { game, w, t } = market(211.38475, -35.920177, 1.811602)
    w.city!.pin = w.stop = w.trip = 8
    w.crossings = []
    game.now = 1253350
    w.traffic = [
      { id: -219, dir: 1, x: 204.87769, z: -34.743206, yaw: 1.835885, speed: 0 },
      { id: 107006, dir: 1, x: 211.0678, z: -33.22037, yaw: 1.788025, speed: 0 },
      { id: 286, dir: -1, x: 217.54415, z: -39.108805, yaw: -1.41816, speed: 0 },
    ]
    const origin = { ...w.van }
    const walker = { ...local(w.van, 0, -3.23), id: 422, style: 1, yaw: 0 }
    for (let j = 0; j < 225; j++) {
      game.now += 50
      w.crossings = crossing && j < 65 ? [walker] : []
      t.convoy.gps.drive(0, 0, 0.05, true)
      if (w.crossings.length) expect(dist(w.van, origin)).toBeLessThan(0.25)
      expect(driveable(w.van, cityEnd, 0, true)).toBe(true)
      expect(touchingTraffic(w.van, 0, w.traffic, false)).toBe(false)
      expect(w.van.bumpAt).toBeUndefined()
    }
    expect(w.van.x).toBeGreaterThan(222)
  },
)
