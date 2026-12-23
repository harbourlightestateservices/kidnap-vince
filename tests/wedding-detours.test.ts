import { expect, it } from 'vitest'
import { setup } from './city-helper'
import { jobFor, serviceAction } from '../shared/commerce'
import { jobStops, place, pinFor, shops } from '../shared/city'
import { weddingExtras, requestFor, choiceFor } from '../shared/weddingExtras'

function wedding() {
  const { game, t, w, s, use } = setup(6, 3)
  const c = w.city!
  s.sus = 25
  const go = (id: number, i = 0) => Object.assign(w.people[i], { x: place(id).x, z: place(id).z, seat: -1, stamp: 0 })
  const input = (act: string, i = 0) => {
    game.now += 240
    use(act, i)
  }
  return { game, t, w, s, c, go, input }
}

it('varies each optional request with the wedding and always offers a different, reachable pickup', () => {
  const { c } = wedding()
  expect(weddingExtras.length).toBeGreaterThanOrEqual(5)
  for (const offer of c.offers!) {
    const seen = new Set<number>()
    for (let code = 0; code < 27; code++) {
      const request = requestFor({ ...offer, code })
      expect(shops).toContain(request.stop)
      expect(request.stop).not.toBe(offer.to)
      expect(request.destination).toBe(offer.to)
      expect([0, 1]).toContain(choiceFor(code, request))
      seen.add(request.kind)
    }
    expect(seen.size).toBeGreaterThanOrEqual(4)
  }
})

it('hands the extra stop off to a friend, repins both routes and pays only on completing the original job', () => {
  const { s, c, w, go, input } = wedding()
  go(41)
  input('job:41:extra:1')
  expect(c.job).toBeUndefined()
  const offer = c.offers!.find(o => o.from === 41)!
  input('job:41:extra')
  const j = jobFor(c, 0)!, r = j.request!
  expect(j.to).toBe(r.stop)
  go(41, 1)
  input('job:41', 1)
  go(r.destination)
  input('job:finish:' + offer.code % 3)
  input('job:extra:0')
  expect(j.to).toBe(r.stop)
  go(r.stop, 1)
  expect(serviceAction(w, 1)?.id).toBe('local:finish')
  input('job:finish:' + offer.code % 3, 1)
  expect(j.to).toBe(r.stop)
  const choose = 'job:extra:' + choiceFor(j.code, r)
  input(choose, 1)
  input(choose, 1)
  expect(pinFor(c, 0)).toBe(offer.to)
  expect(pinFor(c, 1)).toBe(offer.to)
  expect(pinFor(c, 2)).toBe(0)
  expect(s.players[0].cash).toBe(45)
  expect(s.players[1].cash).toBe(45)
  go(offer.to, 1)
  input('job:finish:' + j.code % 3 + ':extra', 1)
  expect(jobFor(c, 1)).toBe(j)
  input('job:finish:' + j.code % 3, 1)
  expect(c.job).toBeUndefined()
  expect(s.players[1].cash).toBe(45 + 25 + 10)
  expect(s.players[0].cash).toBe(45 + 12)
  expect(s.players[2].cash).toBe(45 + 6)
  expect(s.sus).toBe(18)
})

it('rejects forged pickups and preserves the base reward after a wrong extra order', () => {
  const { s, c, go, input, t, game } = wedding()
  go(jobStops[0])
  input('job:40:extra')
  const j = c.job!, r = j.request!
  expect(t.commerce.search(0, j.target!)).toBe(false)
  go(r.stop)
  const q = place(r.stop)
  Object.assign(t.pads[0], { time: game.now, go: 1, yaw: q.z > q.road ? Math.PI : 0, steer: 0 })
  t.side.tick(0.04)
  expect(c.guests?.[0]).toBeUndefined()
  input('job:extra:2')
  expect(j.to).toBe(r.stop)
  input('job:extra:' + (1 - choiceFor(j.code, r)))
  expect(j.to).toBe(r.destination)
  expect(t.commerce.search(0, j.target!)).toBe(true)
  expect(s.players[0].cash).toBe(45 + 31)
  expect(c.job).toBeUndefined()
})
