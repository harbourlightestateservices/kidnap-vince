import { expect, it } from 'vitest'
import { setup } from './city-helper'
import { names } from '../shared/data'
import { acts, streetCorner, streetTarget, matchesArtist } from '../shared/streetActs'
import { place, pinFor, isEvent } from '../shared/city'
import { conversation } from '../shared/locals'
import { stateFor } from '../server/festival'
import { cityTraffic } from '../server/cityTraffic'
import { neighbour } from '../shared/commerce'
import { photoStops } from '../shared/album'

it('lists people by name, profession and activity without returning false grocery matches', () => {
  for (let k = 0; k < acts.length; k++) {
    expect(matchesArtist(k, 'People')).toBe(true)
    expect(matchesArtist(k, acts[k].name)).toBe(true)
    expect(matchesArtist(k, 'water')).toBe(false)
    expect(matchesArtist(k, '')).toBe(false)
  }
  expect(matchesArtist(1, 'musician')).toBe(true)
  expect(matchesArtist(3, 'Biscuit')).toBe(true)
})

it('pins the real corner without changing a crew vote, including next to a completed event', () => {
  for (const seed of [0, 31]) for (const count of [1, 3]) {
    const { s, t, use, game, w } = setup(6, count)
    w.voiceSeed = seed
    const c = w.city!, original = c.pin, votes = structuredClone(c.votes)
    for (let k = 0; k < acts.length; k++) {
      const spot = streetCorner(w, k)
      if (isEvent(spot.venue)) c.done.push(spot.venue)
      game.now += 200
      use('route:local:' + k)
      expect(pinFor(c, 0)).toBe(spot.venue)
      expect(streetTarget(w, 0)).toMatchObject(spot)
      expect(c.pin).toBe(original)
      expect(c.votes).toEqual(votes)
      expect(stateFor(s, names[0], t).world!.city!.pin).toBe(spot.venue)
      const friend = stateFor(s, count > 1 ? names[1] : '', t).world!
      expect(friend.city!.pin).toBe(original)
      expect(friend.city!.streetPins).toBeUndefined()
      game.now += 200
      use('route:crew')
      expect(streetTarget(w, 0)).toBeUndefined()
      expect(pinFor(c, 0)).toBe(original)
    }
    use('route:local:12')
    expect(pinFor(c, 0)).toBe(original)
    t.startSquad()
    game.now += 200
    use('route:local:1')
    expect(pinFor(c, 0)).toBe(original)
  }
})

it('remembers a tip in the next encounter and points back to the live crew route after the visit', () => {
  const { game, t, w, s, use } = setup(6, 2)
  w.voiceSeed = 0
  const spot = streetCorner(w, 0)
  const q = place(spot.venue), p = w.people[0]
  use('route:local:0')
  Object.assign(p, { seat: -1, x: spot.x, z: spot.z - Math.sign(spot.z - q.road) * 1.5 })
  w.crossings = []
  cityTraffic(w, game.now, 0.04, [], [])
  const local = neighbour(w, p)!
  const intro = conversation(s, 0, local)
  expect(intro).toContain('parking meter')
  game.now += 200
  use('social:give:' + spot.id)
  expect(streetTarget(w, 0)).toBeUndefined()
  expect(pinFor(w.city!, 0)).toBe(w.city!.pin)
  expect(conversation(s, 0, local)).toContain('soup')
  expect(conversation(s, 1, local)).toBe(intro)
  expect(stateFor(s, names[1], t).world!.city!.memories?.[0]).toBeUndefined()
})

it('keeps a crew vote while browsing private shop, photography and street routes', () => {
  const { t, w, s, use, game } = setup(6, 3), c = w.city!
  use('route:10')
  expect(c.votes[0]).toBe(10)
  for (const destination of ['51', 'photo:' + photoStops(w)[0], 'local:3']) {
    game.now += 180
    use('route:' + destination)
    const view = stateFor(s, names[1], t).world!.city!
    expect(view.votes[0]).toBe(10)
    expect(view.personalPins).toBeUndefined()
    expect(view.photoPins).toBeUndefined()
    expect(view.streetPins).toBeUndefined()
    game.now += 180
    use('route:crew')
    expect(c.votes[0]).toBe(10)
    expect(pinFor(c, 0)).toBe(10)
  }
})

it('restores a driver’s active delivery after a quick visit to a street musician', () => {
  const { game, t, w, use } = setup(6, 3), c = w.city!, p = w.people[0]
  const kiosk = place(41)
  Object.assign(p, { seat: -1, x: kiosk.x, z: kiosk.z, stamp: 0 })
  use('job:41:extra')
  const destination = c.job!.to
  game.now += 180
  use('route:local:1')
  const spot = streetCorner(w, 1)
  Object.assign(p, { x: spot.x, z: spot.z + 1.5 })
  w.crossings = []
  cityTraffic(w, game.now, 0.04, [], [])
  game.now += 180
  use('social:give:' + spot.id)
  expect(streetTarget(w, 0)).toBeUndefined()
  expect(pinFor(c, 0)).toBe(destination)
  expect(pinFor(c, 1)).toBe(0)
  expect(t.w.city!.job!.to).toBe(destination)
})
