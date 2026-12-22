import { it, expect } from 'vitest'
import { setup } from './city-helper'
import { canWalk, dist } from '../shared/sim'
import { place, places, streetLane } from '../shared/city'
import { cityEnd, crossDistance, heightsZ, marketZ, crossRoads, onGrid, serviceYards } from '../shared/blocks'
import { driveable, roadZ } from '../shared/road'
import { cityEntrances, alleyPose, nearbyEntrance, rollout, escapeDoor } from '../shared/getaway'
import { cityTail, dispatch } from '../server/roadChase'

it('keeps both gates accessible on foot and by car without clipping other shops or intersections', () => {
  const { w, t } = setup()
  expect(serviceYards).toHaveLength(53)
  for (const d of cityEntrances.slice(20)) {
    const road = d.z + 6
    expect(crossDistance(d.center)).toBeGreaterThan(30)
    for (const q of places)
      if (q.road === road && q.z < road)
        expect(Math.abs(q.x - d.center), 'yard ' + d.center + ' vs ' + q.name).toBeGreaterThan(32)
    expect(nearbyEntrance({ x: d.x, z: road })).toEqual(d)
    for (let z = d.z; z > d.z - 15; z -= 0.45) expect(canWalk({ x: d.x, z }, w.van, w)).toBe(true)
    expect(canWalk({ x: d.center, z: d.z - 3 }, w.van, w)).toBe(false)
    const v = { x: d.x, z: road - 0.5, yaw: 0, speed: 0 }
    const hide = { door: d, from: v, start: 0, slot: 0 }
    expect(dist(v, alleyPose(hide, 0))).toBe(0)
    expect(alleyPose(hide, 1).z).toBeCloseTo(road - 18.4)
  }
})

it.each([marketZ, heightsZ])(
  'allows a real van to hide in a yard on %i and drive away on the original avenue',
  (road) => {
    const { game, t, w, s, use } = setup()
    const yard = serviceYards.find((c) => c.road === road)!
    Object.assign(w.van, { x: yard.x - 15, z: road, yaw: Math.PI / 2, speed: 0 })
    t.syncSeats()
    t.startSquad()
    const raid = w.raid!
    expect(raid.pursuit?.kind).toBe('road')
    const advance = (ms: number) => {
      for (let j = 0; j < ms; j += 40) game.advance(game.now + 40)
    }
    advance(5600)
    expect(w.zone).toBe(2)
    use('alley')
    expect(raid.pursuit?.roads?.[0]?.hide?.door.z).toBe(road - 6)
    advance(4800)
    expect(w.van.z).toBeCloseTo(road - 18.4)
    advance(19700)
    expect(s.players[0].caught).toBeFalsy()
    expect(w.raid).toBeFalsy()
    expect(Math.abs(w.van.z - road)).toBeLessThan(4)
    expect(driveable(w.van, cityEnd, s.ride, true)).toBe(true)
  },
)

it('keeps incoming patrols on the road, including at all ten north/south junctions', () => {
  for (const x of crossRoads)
    for (const z of [heightsZ, marketZ, -207, -101]) {
      const v = { x, z, yaw: 0, speed: 0 }
      const door = escapeDoor(v)
      const a = dispatch(v, 1, true)
      const q = { ...rollout(a.launch, a.dir, 1), speed: 0 }
      const gap = dist(q, v)
      expect(gap).toBeLessThan(200)
      for (let j = 0; j < 900; j++) {
        const before = { ...q }
        cityTail(q, v, a, 12, j * 40, 0.04, false)
        if (dist(before, q) > 1.25 || (!(Math.abs(q.z - roadZ(q.x)) <= 6) && !onGrid(q.x, q.z)))
          throw Error('Off road ' + JSON.stringify({ v, q, door }))
        if (dist(q, v) < 9) break
      }
      expect(dist(q, v), JSON.stringify({ q, v, launch: a.launch })).toBeLessThan(10)
    }
})

it('routes long vehicles through tight corners with human steering assist in either direction', () => {
  const { w, t, s } = setup()
  t.incidents.contact = () => false
  for (const ride of [4, 5])
    for (const yaw of [Math.PI / 2, -Math.PI / 2, 0]) {
      s.ride = w.ride = ride
      for (const [start, end] of [
        [11, 34],
        [0, 10],
        [5, 12],
        [14, 1],
        [3, 14],
      ]) {
        t.convoy.gps.reset()
        const from = place(start),
          to = place(end)
        Object.assign(w.van, { x: from.x, z: from.road, yaw, speed: 0, slide: 0 })
        w.city!.pin = end
        for (let j = 0; j < 7400; j++) {
          t.convoy.gps.drive(0, 0, 0.04, true)
          if (!driveable(w.van, cityEnd, s.ride, true)) throw Error('off road')
          if (Math.abs(w.van.x - to.x) < 10 && Math.abs(w.van.z - to.road) < 6) break
        }
        expect(Math.abs(w.van.x - to.x)).toBeLessThan(10)
        expect(Math.abs(w.van.z - to.road)).toBeLessThan(6)
      }
    }
}, 20000)
