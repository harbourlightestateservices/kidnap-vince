import { expect, it } from 'vitest'
import { setup } from './city-helper'
import { angle, type Body } from '../shared/sim'
import { driveable, rideHandling } from '../shared/road'
import { marketZ, cityEnd, crossRoads } from '../shared/blocks'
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
  return { drive, v, w }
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
