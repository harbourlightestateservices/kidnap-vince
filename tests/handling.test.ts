import { expect, it } from 'vitest'
import { setup } from './city-helper'
import { angle, type Body } from '../shared/sim'
import { driveable, rideHandling, roadContact, roadZ, trafficContact } from '../shared/road'
import { marketZ, cityEnd, crossRoads, ridgeZ, passZ, west, laneHalf } from '../shared/blocks'
import { boom } from '../src/mirror'
const gas = { seq: 0, go: 1, steer: 0, yaw: 0, pitch: 0 }
function drive(ride: number) {
  const { w, s, t } = setup(6, 1),
    v = w.van
  s.ride = w.ride = ride
  w.traffic = []
  w.crossings = []
  Object.assign(v, { x: 335, z: marketZ, yaw: Math.PI / 2, slide: 0, speed: 0 })
  function drive(seconds: number, delta: Partial<typeof gas & { brake: boolean }> = {}, hz = 25) {
    for (let step = 0; step < Math.round(hz * seconds); step++) {
      t.game.now += 1000 / hz
      t.roll(v, { ...gas, ...delta }, 1 / hz, false, 0)
      if (!driveable(v, cityEnd, ride, true)) throw new Error('off street ' + JSON.stringify(v))
    }
  }
  return { drive, v, w, s }
}
it.each(rideHandling.map((_, i) => i))(
  'ride %i accelerates, brakes within its rating, reverses and settles after a turn',
  (ride) => {
    const { drive: run, v } = drive(ride),
      spec = rideHandling[ride]
    run(4)
    expect(v.speed).toBeCloseTo(spec.speed, 3)
    const x = v.x
    run(1.4, { brake: true })
    expect(v.speed).toBe(0)
    expect(v.x - x).toBeCloseTo(spec.speed ** 2 / (2 * spec.brake), 0)
    const z = v.z
    run(0.44, { steer: 0.7, go: -1 })
    expect(v.yaw).toBeLessThan(Math.PI / 2)
    expect(v.speed).toBeLessThan(0)
    expect(Math.abs(v.z - z)).toBeGreaterThan(0.01)
    run(0.6, { steer: 0, go: 0, brake: true })
    expect(Math.abs(v.steering ?? 0)).toBeLessThan(0.007)
    expect(v.braking).toBeFalsy()
  },
)
it('keeps keyboard taps progressive, makes tyres recover from side load and keeps frame splits close', () => {
  function pose(hz: number) {
    const { drive: run, v } = drive(1)
    run(2, {}, hz)
    run(0.2, { steer: 1 }, hz)
    expect(v.steering).toBeGreaterThan(0.7)
    expect(v.steering).toBeLessThan(0.97)
    expect(v.slide).toBeLessThan(-0.25)
    const side = v.slide!
    run(0.4, { steer: 0, brake: true }, hz)
    expect(Math.abs(v.slide!)).toBeLessThan(Math.abs(side))
    return v
  }
  const a = pose(25),
    b = pose(100)
  expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.19)
  expect(Math.abs(angle(a.yaw - b.yaw))).toBeLessThan(0.022)
})
it('scrubs speed in a hard turn, with less grip at the tail of a pickup than a sedan', () => {
  const corner = (id: number, steer: number) => {
    const { drive: run, v } = drive(id)
    Object.assign(v, { x: 468, yaw: 0, speed: rideHandling[id].speed, steering: steer })
    run(0.48, { steer })
    expect(v.bumpAt).toBeUndefined()
    return v
  }
  const pickup = corner(1, 1),
    sedan = corner(3, 1)
  expect(pickup.speed).toBeLessThan(corner(1, 0.25).speed - 0.75)
  expect(Math.abs(pickup.slide!)).toBeGreaterThan(Math.abs(sedan.slide!) * 1.2)
  expect(sedan.yaw).toBeGreaterThan(pickup.yaw)
  expect(corner(2, 1).yaw).toBeGreaterThan(corner(4, 1).yaw)
})
it('loads the engine on a climb, coasts downhill, and holds a stopped vehicle on a grade', () => {
  const slope = (yaw: number, go: number, speed = 5) => {
    const { drive: run, v } = drive(4)
    Object.assign(v, { x: 468, z: (ridgeZ + passZ) / 2, yaw, speed })
    run(0.8, { go })
    return v.speed
  }
  expect(slope(0, 1)).toBeLessThan(slope(Math.PI, 1) - 1)
  expect(slope(Math.PI, 0)).toBeGreaterThan(slope(0, 0) + 1)
  expect(slope(Math.PI, 0, 0)).toBe(0)
  expect(slope(0, 0, 0)).toBe(0)
})
it('keeps progressive manual steering when a driver overrides a held assist', () => {
  const { w, t } = setup()
  Object.assign(w.van, { x: 335, z: marketZ, yaw: Math.PI / 2, speed: 6, steering: 0 })
  Object.assign(t.pads[0], { ...gas, steer: 1, hold: true, time: t.now })
  t.convoy.tick(0.04)
  expect(w.van.steering).toBeGreaterThan(0.2)
  expect(w.van.steering).toBeLessThan(0.6)
  expect(w.wheel).toBe(w.van.steering)
})
it('deflects off the sloping north kerb on the same normal in the city and the waterfront', () => {
  const v = { x: 198, z: roadZ(198) - 5.1, yaw: Math.PI / 2, speed: 7 }
  const coast = roadContact(v, cityEnd, 4)
  expect(coast?.x).toBeLessThan(-0.15)
  const city = roadContact(v, cityEnd, 4, true)
  expect(city?.x).toBeCloseTo(coast!.x)
  expect(city?.z).toBeCloseTo(coast!.z)
})
it('keeps the rear lens clear against the edge of every district and opens across a junction', () => {
  const length = 8.5
  for (const x of crossRoads) {
    expect(boom(x, marketZ - 5, Math.PI, length)).toBe(length)
    expect(boom(x - 16, marketZ - 5, Math.PI, length)).toBeLessThan(4.2)
  }
  expect(boom(462, marketZ, Math.PI / 2, length)).toBe(length)
})
it('steers through a full right and left at parking speed without wedging a bus', () => {
  const { drive: run, v } = drive(4)
  Object.assign(v, { x: 465, z: marketZ + 2.4 })
  run(0.72, { go: 0.34 })
  run(1.44, { go: 0.34, steer: -1 })
  expect(Math.abs(v.yaw)).toBeLessThan(0.26)
  run(2.5, { go: 0.34 })
  expect(v.z).toBeLessThan(marketZ - 8)
  expect(Math.abs(v.x - 468)).toBeLessThan(4)
})
it.each([-1, 1])(
  'deflects a grazing bus along the kerb on side %i without grinding away its speed',
  (side) => {
    const { drive: run, v, s } = drive(4)
    Object.assign(v, { yaw: Math.PI / 2 + side * 0.42, z: marketZ + side * 4.69, speed: 10.7 })
    run(0.04)
    expect(v.bump).toBeGreaterThan(0.29)
    const suspicion = s.sus
    run(1.16)
    expect(s.sus).toBe(suspicion)
    expect(Math.abs(v.yaw - Math.PI / 2)).toBeLessThan(0.25)
    expect(v.x).toBeGreaterThan(344)
    expect(v.speed).toBeGreaterThan(7)
  },
)
it.each([0, 2, 4, 5])('resolves both faces of a dead end and lets ride %i reverse immediately', (id) => {
  const { drive: run, v } = drive(id)
  const spec = rideHandling[id],
    x = west + spec.halfLength + 0.04,
    z = marketZ + laneHalf - spec.halfWidth - 0.02
  Object.assign(v, { x, z, yaw: -Math.PI / 2, speed: 6, steering: -1 })
  run(0.08, { steer: -1 })
  expect(v.bumpAt).toBeDefined()
  run(0.36, { go: -1, steer: -1 })
  expect(v.x - x).toBeGreaterThan(0.48)
  expect(v.z).toBeLessThan(z)
})
it('separates co-moving traffic without bouncing or blaming the crew for a nudge from behind', () => {
  const v: Body = { x: 0, z: 0, yaw: 0, speed: 6 }
  const car = { id: 1, x: 0, z: -4.86, yaw: 0, dir: 1, speed: 6 }
  expect(trafficContact(v, 0, [car], 1000)).toBeUndefined()
  expect(v.speed).toBe(6)
  expect(v.bumpAt).toBeUndefined()
  expect(v.z - car.z).toBeGreaterThanOrEqual(4.87)
  v.speed = 0
  car.z = v.z + 4.86
  expect(trafficContact(v, 0, [car], 1500)).toBeUndefined()
  expect(v.speed).toBeGreaterThan(0)
  expect(car.speed).toBeLessThan(v.speed)
  expect(v.bumpAt).toBe(1500)
})
it('does not charge a parked driver when a motorist pins them against the end wall', () => {
  const { t, game, s, w } = setup(6, 6)
  delete w.city
  w.trip = w.stop = 0
  Object.assign(w.van, { x: 57.904, z: -34, speed: 0, yaw: 0, slide: 0 })
  const car = { id: 1, x: 54.69, z: -31.32, yaw: Math.PI / 2, dir: 1, speed: 7.65 }
  w.traffic = [car]
  const suspicion = s.sus
  game.now += 40
  t.roll(w.van, { ...gas, go: 0, brake: true }, 0.04, false, 0)
  expect(car.speed).toBeLessThan(3)
  expect(w.van.bumpAt).toBe(game.now)
  expect(w.incident).toBeFalsy()
  expect(s.sus).toBe(suspicion)
})
it('transfers more momentum from a bus than a moped without accelerating a separating pair', () => {
  const hit = (id: number) => {
    const v: Body = { x: 0, z: 0, yaw: 0, speed: 8 }
    const car = { id: 1, x: 0, z: -rideHandling[id].halfLength - 2.1, yaw: 0, dir: 1, speed: 1 }
    expect(trafficContact(v, id, [car], 2000)).toBe(car)
    const speed = v.speed
    car.z += 0.05
    expect(trafficContact(v, id, [car], 2100)).toBeUndefined()
    expect(v.speed).toBeCloseTo(speed)
    return { v, car }
  }
  const bus = hit(4),
    moped = hit(2)
  expect(bus.v.speed).toBeGreaterThan(moped.v.speed)
  expect(bus.car.speed).toBeGreaterThan(moped.car.speed)
})
