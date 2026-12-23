import { expect, it } from 'vitest'
import * as T from 'three'
import { place, shops } from '../shared/city'
import { dist } from '../shared/sim'
import { footObstacle } from '../shared/footing'
import { faceGuest, streetPerson } from '../shared/commerce'
import { shoppingRun, shopInterior } from '../shared/shopRoutine'
import { cityTraffic } from '../server/cityTraffic'
import { Block } from '../src/districts'
import { StreetPerson } from '../src/street-people'
import { essentialStore } from '../src/frontages-essential'
import { setup } from './city-helper'

it('stays on the pavement, uses the open doorway, collects a bag and leaves at walking speed', () => {
  for (const id of shops) {
    const q = place(id)
    let visit = false, purchase = false, returned = false, fast = 0, collision = false
    let before = shoppingRun(q, 0)
    for (let ms = 40; ms < 90000; ms += 40) {
      const actor = shoppingRun(q, ms)
      const inside = Math.abs(actor.z - q.road) > 11.5
      if (inside) {
        if (Math.abs(actor.x - q.x) > 0.5) collision = true
        if (!actor.bag) visit = true
        if (visit && actor.bag) purchase = true
      } else if (Math.abs(actor.z - q.road) < 7 || footObstacle(actor)) collision = true
      if (purchase && actor.bag && Math.abs(actor.x - q.x) > 4) returned = true
      fast = Math.max(fast, dist(actor, before))
      before = actor
    }
    expect(returned).toBe(true)
    expect(collision).toBe(false)
    expect(fast / 0.04).toBeLessThan(1.7)
  }
})

it('opens the sliding panels for a shopper and reuses the bag geometry between arrivals', () => {
  const b = new Block(new T.Group())
  const q = place(22), d = Math.sign(q.z - q.road)
  b.sign = () => new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial())
  essentialStore(b, q.x, q.road + d * 11.55, d, 7.1, 0x85beae, 0x338373, 0)
  b.finish()
  const mesh = b.root.children.find(m => m instanceof T.InstancedMesh) as T.InstancedMesh
  const shut = mesh.instanceMatrix.array.slice()
  b.approach({x: 0, z: 0}, false, [q])
  expect(mesh.instanceMatrix.array.some((v, k) => v !== shut[k])).toBe(true)
  b.approach({x: 0, z: 0}, false, [])
  expect(mesh.instanceMatrix.array.every((v, k) => v === shut[k])).toBe(true)
  const a = new StreetPerson('walker', 1), other = new StreetPerson('walker', 3)
  const carry = (m: StreetPerson) => {
    m.pose(2.2, 0.8, 0, 0, 0, 0, 0, false, 0, -1, 'walk', 0, undefined, true)
    return m.root.getObjectByName('shopper tote') as T.Mesh
  }
  const bag = carry(a)
  expect(bag.visible).toBe(true)
  expect(bag.position.distanceTo(a.left)).toBeLessThan(0.04)
  expect(carry(other).geometry).toBe(bag.geometry)
  a.pose(0, 0)
  expect(bag.visible).toBe(false)
  b.release()
})

it('shows the same visitor approaching the interior counter and leaving with the purchase', () => {
  for (const id of shops) {
    const q = place(id)
    let arrived = false, collected = false, left = false
    for (let ms = 0; ms < 80000; ms += 200) {
      const sample = shoppingRun(q, ms)
      const at = shopInterior(q, sample)
      if (!at) continue
      if (at.z < -1.1 && !sample.bag) arrived = true
      if (arrived && at.z < -1.1 && sample.bag) collected = true
      if (collected && at.z > 3 && sample.bag) left = true
    }
    expect(arrived && collected && left).toBe(true)
  }
})

it('keeps store visitors in reach through a long chat and resumes via the door', () => {
  const { game, w } = setup(6, 2)
  const p = w.people[0], q = place(26)
  Object.assign(p, { x: q.x, z: q.z, seat: -1 })
  const tick = () => {
    const old = w.crossings ?? []
    w.crossings = []
    cityTraffic(w, game.now += 50, .05, [], old)
  }
  for (let n = 0; n < 1000; n++) {
    tick()
    const shopper = w.crossings!.find(a => a.order === q.id)!
    if (Math.abs(shopper.z - q.road) <= 12) continue
    faceGuest(w, shopper, p, game.now + 15000)
    game.now += 14965
    tick()
    const current = streetPerson(w, shopper.id)!
    expect(dist(current, shopper)).toBeLessThan(0.1)
    for (let k = 0; k < 24; k++) tick()
    expect(Math.abs(streetPerson(w, shopper.id)!.x - q.x)).toBeLessThan(0.6)
    return
  }
  throw Error('No shopper reached the counter')
})
