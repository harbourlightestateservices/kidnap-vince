// Long-running deterministic simulation. Run separately from the small
// invariants in Vitest. Uses the same car and pedestrian incident system
// as live matches, including substeps and swept corners.
import assert from 'node:assert/strict'
import { setup } from './city-helper'
import { place, cityPath } from '../shared/city'
import { cityEnd } from '../shared/blocks'
import { driveable } from '../shared/road'
import { dist } from '../shared/sim'
import { traffic } from '../server/traffic'
import { Navigation } from '../server/navigation'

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
  [11, 9],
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
const rides = (process.env.RIDES || '0,1,2,3,4,5,6,7,8,9').split(',').map(Number)
const offsets = process.env.FULL ? [0, 1, -1] : [0]
let trips = 0
const results: Record<string, number> = {}
for (const d of offsets)
  for (const ride of rides)
    for (const [from, to] of pairs) {
      if ((process.env.FROM && +process.env.FROM !== from) || (process.env.TO && +process.env.TO !== to))
        continue
      const { game, s, w, t } = setup()
      const a = place(from),
        b = place(to),
        v = w.van
      w.traffic = []
      s.ride = w.ride = ride
      w.city!.pin = to
      game.now += 2500 + ride * 21111 + from * 1378 + to * 926
      Object.assign(v, {
        x: a.x,
        z: a.road + d * 2.47,
        yaw: d < 0 ? -Math.PI / 2 : Math.PI / 2,
        speed: 0,
        slide: 0,
      })
      t.syncSeats()
      const nav = new Navigation(t)
      let error = 'timeout',
        last = { x: v.x, z: v.z }
      const max = cityPath(v, b).length * 29 + 1350
      for (let j = 0; j < max; j++) {
        game.now += 40
        if (j % 2 === 0) traffic(w, t.now, 0.08)
        nav.drive(0, 0, 0.04, !process.env.BOT)
        if (!driveable(v, cityEnd, ride, true)) {
          error = 'outside'
          break
        }
        if (w.incident) {
          error = w.incident.phase
          break
        }
        if (v.bumpAt === game.now) {
          error = 'bump'
          break
        }
        if (Math.abs(v.x - b.x) < 10.7 && Math.abs(v.z - b.road) < 6.4 && Math.abs(v.speed) < 0.18) {
          error = ''
          break
        }
        if (j % 400 === 399) {
          if (dist(v, last) < 2) {
            error = 'stall'
            break
          }
          last = { x: v.x, z: v.z }
        }
      }
      trips++
      results[error || 'arrived'] = (results[error || 'arrived'] || 0) + 1
      if (error) {
        const traffic = w
          .traffic!.filter((q) => dist(v, q) < 9)
          .map((q) => [q.x, q.z, q.yaw, q.speed].map((n) => n.toFixed(1)).join('/'))
        console.log(
          d,
          ride,
          from,
          to,
          error,
          [v.x, v.z, v.yaw, v.speed].map((n) => n.toFixed(1)).join('/'),
          traffic.join(','),
        )
      }
    }
console.log('Route checks', trips, results)
assert.equal(results.arrived, trips)
