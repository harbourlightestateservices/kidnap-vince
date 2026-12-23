import { expect, it } from 'vitest'
import { Mesh } from 'three'
import { setup } from './city-helper'
import { traffic } from '../server/traffic'
import { cityTraffic } from '../server/cityTraffic'
import { dist } from '../shared/sim'
import { footObstacle } from '../shared/footing'
import { faceGuest, streetPerson } from '../shared/commerce'
import { acts, streetCorner } from '../shared/streetActs'
import { routine } from '../shared/stories'
import { conversation, profession } from '../shared/locals'
import { StreetPerson } from '../src/street-people'

function market() {
  const r = setup(6, 1)
  const { w, game, s } = r
  w.voiceSeed = 0
  Object.assign(w.van, { x: 730, z: -149, speed: 0 })
  const tick = () => traffic(w, game.now += 60, 0.06, s.players)
  tick()
  const crowd = w.crossings!.filter(a => a.id >= 400 && a.id < 1800)
  const walker = crowd.find(a => profession(w, a.id) !== 5)!
  return { ...r, p: w.people[0], tick, walker, crowd }
}

it('draws a dancing guest’s attention, then lets an actual conversation take over', () => {
  const { game, p, w, tick, walker } = market()
  Object.assign(p, { x: walker.x, z: walker.z + 5, seat: -1, dance: game.now + 2000 })
  tick()
  const response = streetPerson(w, walker.id)!
  expect(response.routine).toBe('cheer')
  expect(response.pause).toBeGreaterThan(game.now)
  tick()
  const current = streetPerson(w, walker.id)!
  expect(dist(response, current)).toBeLessThan(0.001)
  p.z = current.z + 2
  faceGuest(w, current, p, game.now + 26000)
  tick()
  expect(streetPerson(w, current.id)?.routine).toBeUndefined()
  expect(streetPerson(w, current.id)?.pause).toBeGreaterThan(game.now + 25000)
})

it('stops a walker short of a speeding car for a beat instead of sliding through their flinch', () => {
  const { game, w, tick, walker } = market()
  Object.assign(w.van, { x: walker.x, z: walker.z + 4.8, speed: 11 })
  tick()
  const watch = streetPerson(w, walker.id)!
  expect(watch.routine).toBe('flinch')
  expect(watch.pause).toBeGreaterThan(game.now)
  w.van.speed = 0
  tick()
  expect(dist(watch, streetPerson(w, walker.id)!)).toBeLessThan(0.001)
})

it('walks around shop furniture and performers without snapping sideways', () => {
  const { w } = setup(6, 1)
  delete w.traffic
  let fastest = 0, blocked = 0, nearest = Infinity
  for (const seed of [0, 31]) {
    w.voiceSeed = seed
    const corners = acts.map((_, k) => streetCorner(w, k))
    for (const corner of corners) {
      Object.assign(w.van, { x: corner.x, z: corner.z, speed: 0 })
      w.crossings = []
      for (let ms = 0; ms < 30000; ms += 80) {
        const prior = w.crossings
        w.crossings = []
        cityTraffic(w, ms, 0.08, [], prior, [])
        for (const p of w.crossings) {
          if (p.id < 400 || p.id >= 4000) continue
          const prev = prior.find(q => q.id === p.id)
          if (prev) fastest = Math.max(fastest, dist(p, prev) / 0.08)
          if (footObstacle(p)) blocked++
          nearest = Math.min(nearest, dist(p, corner))
        }
      }
    }
  }
  expect(fastest).toBeLessThan(2.1)
  expect(blocked).toBe(0)
  expect(nearest).toBeGreaterThan(1.32)
})

it('turns at the same kerb when a tick falls exactly on a route boundary', () => {
  const { w } = setup(6, 1)
  w.voiceSeed = 31
  const before = routine(w, 1860, 25499)
  const turn = routine(w, 1860, 25500)
  const after = routine(w, 1860, 25501)
  expect(Math.abs(turn.offset - before.offset)).toBeLessThan(0.002)
  expect(Math.abs(turn.offset - after.offset)).toBeLessThan(0.002)
})

it('reacts to showers, keeps the umbrella in the hand, and clears it on the next pooled character', () => {
  const { game, s, t, w } = market()
  s.season = 3
  s.sus = 0
  const local = { id: 448, x: 12, z: -44, yaw: 0, style: 6 }
  t.commerce.tick(0)
  const dry = conversation(s, 0, local)
  game.now += 55000
  t.commerce.tick(0)
  expect(conversation(s, 0, local)).not.toBe(dry)
  const a = new StreetPerson('walker', local.style)
  const b = new StreetPerson('walker', local.style)
  function pose(actor: StreetPerson, phase: number) {
    actor.pose(phase, 0.72, 0, 0, 0, 0, 0, false, 0, -1, 'walk', 0, 'umbrella')
    return actor.root.getObjectByName('rain canopy 0') as Mesh
  }
  const umbrella = pose(a, 1.2)
  expect(umbrella.visible).toBe(true)
  expect(umbrella.position.distanceTo(a.right)).toBeLessThan(0.03)
  expect(pose(b, 3.4).geometry).toBe(umbrella.geometry)
  a.pose(2.3, 0.7)
  expect(umbrella.visible).toBe(false)
  expect(w.city?.clock?.seconds).toBe(55)
})
