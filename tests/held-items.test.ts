import * as T from 'three'
import { expect, it } from 'vitest'
import { actorFor } from './cast-fixture'
import { Equipment } from '../src/equipment'
import { PartyView, posture } from '../src/party'
import { Game } from '../server/game'
import { names } from '../shared/data'

function party() {
  const game = new Game(142)
  for (const n of names) game.join(n, n)
  game.setup()
  game.open()
  return game.s.world!
}

it('places the remote axe handle and laser grip at the moving palm, including in a rotated lane', async () => {
  const scene = new T.Scene()
  const equipment = new Equipment(scene, new T.PerspectiveCamera(), true)
  const actor = await actorFor('Brandon')
  const body = new T.Group()
  body.add(actor.root)
  scene.add(body)
  body.position.set(20, 0, -31)
  body.rotation.y = 0.497
  const w = party(),
    p = w.people[0]
  w.step = 'activity'
  p.inside = true
  p.seat = p.kart = -1
  p.tries = p.until = 0
  for (const [k, y] of [
    [4, -0.192],
    [2, -0.041],
    [6, -0.037],
  ]) {
    p.carry = w.stop = k
    actor.animate(k + 1, k === 4 ? 'throw' : k === 2 ? 'tag' : 'fish')
    equipment.otherPlayers(w, [actor], [body], 8000)
    const gear = body.children.find((o) => o.userData.id === k)!
    expect(gear.visible).toBe(true)
    const grip = gear.localToWorld(new T.Vector3(0, y, 0))
    const local = actor.j.handL.worldToLocal(grip)
    expect(local.y).toBeLessThan(-0.031)
    expect(local.y).toBeGreaterThan(-0.121)
    expect(Math.abs(local.x)).toBeLessThan(0.056)
    expect(Math.abs(local.z)).toBeLessThan(0.071)
  }
  equipment.release()
})

it('carries a street item in the hand through turns, and stows it during phone calls', async () => {
  const scene = new T.Scene()
  const partyView = new PartyView(scene, new T.PerspectiveCamera())
  const actor = await actorFor('Brody')
  const people = names.map(() => new T.Group())
  const body = people[2]
  body.add(actor.root)
  scene.add(body)
  const w = party(),
    p = w.people[2]
  w.loot = [{ id: 30, who: 2, x: 0, z: 0 }]
  p.inside = false
  p.seat = p.kart = -1
  p.held = 30
  for (const yaw of [0.1, 1.1, -0.8]) {
    body.rotation.y = yaw
    body.position.set(3, 0, -23)
    actor.animate(2, 'idle')
    posture(actor, body, p, 2, w, 4100)
    partyView.update(w, 0, people, 4100, false, false)
    const can = partyView.pool[0]
    expect(can.visible).toBe(true)
    expect(can.position.distanceTo(actor.j.handL.getWorldPosition(new T.Vector3()))).toBeLessThan(0.153)
  }
  p.phone = { state: 'talking', cycle: 1, due: 0, message: 0 }
  partyView.update(w, 0, people, 4200, false, false)
  expect(partyView.pool[0].visible).toBe(false)
})
