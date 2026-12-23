import { test, expect } from 'vitest'
import { pinPersonal } from '../server/city'
import { setup } from './city-helper'
import { photoStops, photoFrame } from '../shared/album'
import { place, pinFor, shops } from '../shared/city'
import { toward } from '../shared/sim'
import { stateFor } from '../server/festival/index'

function crew(n = 2) {
  const r = setup(6, n),
    { game, s, w, t } = r
  const locations = photoStops(w)
  let seq = 0
  const stand = (id: number, i = 0) => {
    const q = place(id),
      p = w.people[i]
    t.leave(i)
    Object.assign(p, { seat: -1, x: q.x, z: q.road - Math.sign(q.road - q.z) * 0.3, stamp: 0 })
    p.yaw = toward(p, q)
    p.pitch = 0.12
    return p
  }
  const use = (u: string, i = 0) => {
    const p = w.people[i]
    game.now += 150
    game.input(s.players[i].id, {
      type: 'control',
      epoch: s.epoch,
      value: { seq: ++seq, go: 0, steer: 0, yaw: p.yaw, pitch: p.pitch, use: u },
    })
  }
  return { ...r, use, locations, stand }
}
test('each night offers a repeatable set of three different wedding photo requests', () => {
  const { w } = setup()
  const trails = new Set<string>()
  for (let seed = 0; seed < 200; seed++) {
    w.voiceSeed = seed
    const requests = photoStops(w)
    trails.add(requests.join())
    expect(photoStops(JSON.parse(JSON.stringify(w)))).toEqual(requests)
    expect(new Set(requests).size).toBe(3)
    for (const id of requests) expect(['civic', 'shop', 'sport']).toContain(place(id).kind)
  }
  expect(trails.size).toBeGreaterThan(34)
})
test('one player can photograph a request without diverting friends or taking away a regular GPS pin', () => {
  const { s, w, use, locations, stand } = crew()
  const c = w.city!,
    main = c.pin
  use('route:photo:' + locations[0], 1)
  expect(pinFor(c, 1)).toBe(locations[0])
  expect(pinFor(c, 0)).toBe(main)
  const p = stand(locations[0], 1)
  const state = stateFor(s, s.players[1].id)
  expect(photoFrame(state.world!, 1, p.yaw, p.pitch)?.ready).toBe(true)
  use('route:' + locations[0], 0)
  use('snap:' + locations[0], 1)
  expect(s.players[1].cash).toBe(53)
  expect(c.album?.[locations[0]]).toBe(1)
  expect(pinFor(c, 1)).toBe(main)
  expect(pinFor(c, 0)).toBe(locations[0])
})
test('the shutter checks the correct stop, distance, front of the building, camera heading and height', () => {
  const { w, s, use, locations, stand } = crew()
  const id = locations[0],
    q = place(id)
  use('route:photo:' + id)
  use('snap:' + id)
  const p = stand(id)
  const { x, z, yaw, pitch } = p
  for (const changes of [
    { x: x + 45 },
    { z: q.z },
    { z: q.z * 2 - z, yaw: yaw + Math.PI },
    { yaw: yaw + 0.96 },
    { pitch: -1 },
  ]) {
    Object.assign(p, { x, z, yaw, pitch }, changes)
    expect(photoFrame(w, 0, p.yaw, p.pitch)?.ready).toBeFalsy()
    use('snap:' + id)
  }
  Object.assign(p, { x, z, yaw, pitch })
  use('snap:' + locations[1])
  expect(s.players[0].cash).toBe(45)
  use('snap:' + id)
  expect(s.players[0].cash).toBe(53)
  expect(w.city!.album?.[id]).toBe(0)
})
test('two photographers can split the work. A simultaneous shutter never pays twice', () => {
  const { s, w, use, locations, stand } = crew()
  s.sus = 52
  for (const [index, id] of locations.entries()) {
    for (const i of [0, 1]) {
      stand(id, i)
      use('route:photo:' + id, i)
    }
    const lead = index % 2
    use('snap:' + id, lead)
    use('snap:' + id, 1 - lead)
    use('route:photo:' + id, lead)
    use('snap:' + id, lead)
    expect(w.city!.album?.[id]).toBe(lead)
    expect(w.city!.photoPins?.[0]).toBeUndefined()
    expect(w.city!.photoPins?.[1]).toBeUndefined()
    expect(s.sus).toBe(index === 2 ? 43 : 52)
  }
  expect(s.players.map((a) => a.cash)).toEqual([61, 53, 45, 45, 45, 45])
})
test('unrequested shots, raids, strangers and a cancelled route cannot earn cash', () => {
  const { w, s, use, stand, locations, t } = crew()
  const id = locations[0],
    c = w.city!
  const wrong = shops.find((n) => !locations.includes(n))!
  stand(wrong)
  use('route:photo:' + wrong)
  use('snap:' + wrong)
  stand(id)
  use('snap:' + id)
  use('route:photo:' + id)
  use('route:crew')
  use('snap:' + id)
  use('route:photo:' + id)
  t.raid.begin()
  expect(photoFrame(w, 0, 0, 0)).toBeUndefined()
  use('snap:' + id)
  expect(c.album).toBeUndefined()
  expect(s.players[0].cash).toBe(45)
})
test('a new personal errand at the same place clears the old photo challenge', () => {
  const { use, w, locations, t, stand } = crew()
  const id = locations[0]
  use('route:photo:' + id)
  const p = stand(id)
  pinPersonal(t, 0, id)
  expect(photoFrame(w, 0, p.yaw, p.pitch)).toBeUndefined()
  expect(w.city?.photoPins?.[0]).toBeUndefined()
  use('snap:' + id)
  expect(w.city?.album).toBeUndefined()
})
test('solo photo GPS returns to an open event as soon as the shutter closes', () => {
  const { use, stand, w, locations } = crew(1)
  const c = w.city!,
    id = locations[2]
  use('route:photo:' + id)
  expect(c.pin).toBe(id)
  stand(id)
  use('snap:' + id)
  expect(place(c.pin).kind).toBe('event')
  expect(c.album?.[id]).toBe(0)
})
