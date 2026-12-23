import { expect, it } from 'vitest'
import { setup } from './city-helper'
import { place, places, shops, surf, wake } from '../shared/city'
import { atDoor, publicRoom } from '../shared/visits'
import { itemsFor } from '../shared/services'
import { sceneAnswer } from '../shared/stories'
import { canWalk } from '../shared/sim'
import { stateFor } from '../server/festival'
import { names } from '../shared/data'
import * as T from 'three'
import { Block } from '../src/districts'
import { frontage } from '../src/frontages-new'

it('slides the clinic and bank doors aside without moving the building or adding a draw', () => {
  for (const id of [48, 49]) {
    const b = new Block(new T.Group()), q = place(id)
    b.sign = () => new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial())
    frontage(b, q)
    b.finish()
    const draws = b.root.children.length
    const mesh = b.root.children.find(m => m instanceof T.InstancedMesh) as T.InstancedMesh
    const positions = () => {
      const pose = new T.Matrix4()
      return Array.from({ length: mesh.count }, (_, k) => {
        mesh.getMatrixAt(k, pose)
        return new T.Vector3().setFromMatrixPosition(pose)
      })
    }
    const shut = positions()
    b.approach(q, false)
    const moved = positions().filter((v, i) => !v.equals(shut[i]))
    expect(moved.length).toBeGreaterThan(4)
    expect(moved.every(v => Math.abs(v.x - q.x) > 1 && Math.abs(v.x - q.x) < 2)).toBe(true)
    expect(b.root.children).toHaveLength(draws)
    b.approach({x: q.x + 20, z: q.z}, false)
    expect(positions()).toEqual(shut)
    b.release()
  }
})

it('walks through each public doorway and back without catching passers-by or blocking open piers', () => {
  const { game, w, t } = setup(6, 2)
  const p = w.people[0]
  function walk(yaw: number) {
    game.now += 60
    Object.assign(t.pads[0], { time: game.now, go: 1, yaw, steer: 0 })
    t.side.tick(0.06)
  }
  for (const q of places.filter(publicRoom)) {
    const dir = Math.sign(q.z - q.road)
    Object.assign(w.van, { x: q.x + 21, z: q.road })
    Object.assign(p, { x: q.x, z: q.z, inside: false, stamp: 0, seat: -1 })
    expect(atDoor(w, 0)?.id).toBe(q.id)
    walk(Math.PI / 2)
    expect(w.city!.guests?.[0]).toBeUndefined()
    walk(dir > 0 ? Math.PI : 0)
    if (q.id === surf || q.id === wake) {
      expect(w.city!.guests?.[0]).toBeUndefined()
      continue
    }
    const guest = w.city?.guests?.[0]
    expect(guest?.place, q.name).toBe(q.id)
    expect(guest!.z).toBeGreaterThan(3)
    game.now += 650
    Object.assign(guest!, { x: 0, z: 5.3, yaw: Math.PI })
    walk(Math.PI)
    expect(w.city!.guests?.[0], q.name).toBeUndefined()
    expect(canWalk(p, w.van, w), q.name).toBe(true)
    expect(w.people[1].seat).toBe(1)
  }
})

it('keeps a delivery available at the threshold and rejects held movement from a stale packet', () => {
  const { w, t, game, use } = setup()
  const job = place(41)
  Object.assign(w.van, { x: job.x, z: job.road })
  t.syncSeats()
  use('job:41')
  const delivery = place(w.city!.job!.to)
  const p = w.people[0]
  Object.assign(p, { x: delivery.x, z: delivery.z, seat: -1, stamp: 0 })
  Object.assign(t.pads[0], { time: game.now, go: 1, yaw: Math.PI })
  t.side.tick(0.04)
  expect(w.city!.guests?.[0]).toBeUndefined()
  game.now += 1000
  delete w.city!.job
  t.side.tick(0.04)
  expect(w.city!.guests?.[0]).toBeUndefined()
  Object.assign(t.pads[0], { time: game.now })
  t.side.tick(0.04)
  expect(w.city!.guests?.[0]?.place).toBe(delivery.id)
})

it('can actually walk from the pavement into each marked entrance at normal and coarse ticks', () => {
  const { game, w, t } = setup(6, 1)
  const p = w.people[0]
  const blocked: string[] = []
  for (const dt of [0.04, 0.085]) for (const q of places.filter(publicRoom)) {
    if (q.id === surf || q.id === wake) continue
    const d = Math.sign(q.z - q.road), yaw = d === 1 ? Math.PI : 0
    Object.assign(w.van, { x: q.x + 21, z: q.road })
    Object.assign(p, { x: q.x, z: q.z - d * 2.8, inside: false, stamp: 0, seat: -1, yaw, speed: 0 })
    for (let n = 0; n < 36 && !w.city!.guests?.[0]; n++) {
      game.now += Math.round(dt * 1000)
      Object.assign(t.pads[0], { time: game.now, go: 1, yaw, steer: 0 })
      t.walk(p, 1, 0, dt)
      t.side.tick(dt)
    }
    if (w.city!.guests?.[0]?.place !== q.id) blocked.push(q.id + ' at ' + dt + ' gap ' + (q.z - p.z))
    t.side.leave(0, true)
  }
  expect(blocked).toEqual([])
})

it('thanks a returning customer at the matching counter, applies one personal discount and preserves it on failed purchases', () => {
  const { w, t, game, s, use } = setup(6, 2)
  const p = w.people[0], a = s.players[0], c = w.city!
  w.voiceSeed = 0
  w.crossings = [{ id: 448, x: 328, z: -157, style: 6, yaw: 0 }]
  Object.assign(p, { x: 328, z: -155, seat: -1 })
  use('social:story:448')
  const j = c.job!, q = place(j.to)
  expect(shops.indexOf(j.to) % 6).toBe(2)
  Object.assign(p, { x: q.x, z: q.z })
  game.now += 250
  use('job:finish:' + sceneAnswer(j.code))
  expect(c.contacts?.[0]?.[0]).toBe(1)
  use('visit:enter')
  use('visit:counter')
  const v = c.guests![0]
  expect(itemsFor(v, c, 0)[0].price).toBe(13)
  expect(itemsFor(v, c, 1)[0].price).toBe(16)
  expect(itemsFor({ ...v, place: 22 }, c, 0)[0].price).toBe(3)
  a.bag = [30, 30, 30, 30]
  use('desk:buy:p28')
  expect(itemsFor(v, c, 0)[0].price).toBe(13)
  a.bag = []
  const before = a.cash!
  use('desk:buy:p28')
  expect(a.cash).toBe(before - 13)
  expect(a.bag).toEqual([28])
  expect(itemsFor(v, c, 0)[0].price).toBe(16)
  expect(stateFor(s, names[1], t).world!.city!.contacts?.[0]).toBeUndefined()
  use('desk:buy:p28')
  expect(a.cash).toBe(before - 29)
})
