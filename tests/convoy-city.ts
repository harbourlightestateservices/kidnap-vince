import { setup } from './city-helper'
import { setupFleet } from '../shared/fleet'
import { place, cityPath, rowAt, streetLane } from '../shared/city'
import { cityEnd } from '../shared/blocks'
import { driveable, rideHandling } from '../shared/road'
import { dist, toward } from '../shared/sim'
import { traffic } from '../server/traffic'
import assert from 'node:assert/strict'

const pairs = [
  [0, 10],
  [10, 13],
  [13, 5],
  [5, 12],
  [12, 7],
  [7, 1],
  [1, 0],
  [8, 11],
  [3, 14],
  [14, 1],
  [15, 10],
  [15, 0],
  [19, 35],
  [14, 20],
  [44, 24],
  [11, 34],
  [10, 0],
  [6, 47],
  [47, 58],
  [58, 53],
  [52, 56],
  [59, 38],
  [54, 48],
  [67, 69],
  [62, 14],
  [60, 63],
  [68, 57],
]
let trips = 0
const results: Record<string, number> = {}
for (const n of (process.env.CREW || '1,6').split(',').map(Number))
  for (const ride of (process.env.RIDES || '2,3,6,7').split(',').map(Number))
    for (const [from, to] of pairs) {
      if (process.env.FROM && +process.env.FROM !== from) continue
      const { game, s, w, t } = setup(11, n)
      const a = place(from),
        b = place(to)
      s.ride = ride
      setupFleet(w, ride)
      w.traffic = []
      w.city!.pin = to
      game.now += 2500 + ride * 21111 + from * 1378 + to * 926
      const cars = w.fleet!,
        dir = from % 2 ? 1 : -1
      // Place every vehicle on the lane at its own position. The coast bends
      // enough at the marina to put the back half of a straight line on the kerb.
      const row = rowAt({ x: a.x, z: a.road })
      const lane = (x: number) => ({ x, z: streetLane(x, row, dir) })
      cars.forEach((c, k) => {
        const start = lane(a.x - k * (2 * rideHandling[ride].halfLength + 2.5) * dir)
        Object.assign(c, { ...start, yaw: toward(start, lane(start.x + dir)), speed: 0, slide: 0 })
        assert(driveable(c, cityEnd, ride, true), 'Blocked starting position ' + [from, ride, k].join('/'))
      })
      t.convoy.start()
      w.takeover = false
      t.syncSeats()
      let error = 'timeout',
        last = { x: cars[0].x, z: cars[0].z },
        near = 0
      const max = cityPath(cars[0], b).length * 27 + 1400
      const positions = () =>
        cars.map((c) => [c.x, c.z, c.yaw, c.speed].map((x) => x.toFixed(1)).join('/')).join(',')
      for (let j = 0; j < max; j++) {
        game.now += 40
        if (j % 2 === 0 && !process.env.EMPTY) traffic(w, t.now, 0.08)
        t.pads.forEach((u) => Object.assign(u, { time: game.now, hold: true, go: 0, steer: 0, brake: false }))
        t.convoy.tick(0.04)
        if (process.env.TRACE && j % 25 === 0) console.log(j, positions())
        if (w.incident) {
          error = w.incident.phase
          break
        }
        if (cars.some((v) => !driveable(v, cityEnd, ride, true))) {
          error = 'outside'
          break
        }
        if (cars.some((v) => v.bumpAt === game.now)) {
          error = 'bump'
          break
        }
        if (
          cars.every(
            (v) => Math.abs(v.x - b.x) < 21 && Math.abs(v.z - b.road) < 6.5 && Math.abs(v.speed) < 0.3,
          )
        ) {
          error = ''
          break
        }
        const v = cars[0]
        if (Math.abs(v.x - b.x) < 12 && Math.abs(v.z - b.road) < 6.5 && Math.abs(v.speed) < 0.25) near++
        if (near > 500) {
          error = 'split'
          break
        }
        if (j % 400 === 399) {
          if (!near && dist(v, last) < 2) {
            error = 'stall'
            break
          }
          last = { x: v.x, z: v.z }
        }
      }
      trips++
      results[error || 'arrived'] = (results[error || 'arrived'] || 0) + 1
      if (error) console.log(n, ride, from, to, error, positions())
    }
console.log('Convoys', trips, results)
assert.equal(results.arrived, trips)
