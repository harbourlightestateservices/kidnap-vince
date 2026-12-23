import { Autosave } from '../server/bookmark'
import { expect, it } from 'vitest'
import { setup } from './city-helper'
import { place, shops } from '../shared/city'
import { atDoor, nearDesk } from '../shared/visits'
import { stockAt, serviceAction } from '../shared/commerce'
import { action } from '../shared/sim'
import { perceivedProp } from '../shared/buzz'
import { doorway, landmarks } from '../shared/hiding'

function nearStore(k = 22) {
  const world = setup(3, 3),
    { w, t, game } = world,
    q = place(k)
  Object.assign(w.van, { x: q.x, z: q.road + 2.5, speed: 0, yaw: Math.PI / 2 })
  t.syncSeats()
  game.now += 1000
  return world
}
it.each(shops)('offers a walk-in visit to shop %i from the vehicle, without moving friends', (k) => {
  const { w, s, use } = nearStore(k)
  const q = place(k),
    item = stockAt(k).find((a) => a.prop !== undefined)!
  expect(serviceAction(w, 1)?.id).toBe('local:shop')
  expect(action(w, 1, s)).toMatchObject({ id: 'visit:enter', label: 'Enter ' + q.name })
  use('visit:enter', 1)
  const room = w.city!.guests![1]
  expect(room.place).toBe(k)
  expect(nearDesk(room)).toBe('counter')
  expect(w.people[1].seat).toBe(-1)
  expect(w.people[0].seat).toBe(0)
  use('visit:counter', 1)
  use('desk:buy:' + item.key, 1)
  expect(s.players[1].bag).toContain(item.prop)
  expect(s.players[1].cash).toBe(45 - item.price)
  use('visit:leave', 1)
  expect(w.city!.guests?.[1]).toBeUndefined()
  expect(atDoor(w, 1)?.id).toBe(k)
  expect(w.people[1].seat).toBe(-1)
})
it('does not let a distant car buy, nor a raided player enter', () => {
  const { w, s, use, t } = nearStore()
  w.van.x += 27
  t.syncSeats()
  use('visit:enter')
  use('shop:22:p32')
  expect(w.city!.guests?.[0]).toBeUndefined()
  expect(s.players[0].cash).toBe(45)
  w.van.x -= 27
  t.syncSeats()
  t.raid.begin()
  use('visit:enter')
  expect(w.city!.guests?.[0]).toBeUndefined()
})
function withPill() {
  const world = nearStore(),
    { game, w, t, use } = world
  const p = w.people[0],
    spot = landmarks().find((a) => a.kind === 'Dumpster')!
  t.leave(0)
  Object.assign(p, doorway(spot), { seat: -1, stamp: 0 })
  game.random = () => 0
  use('search')
  expect(p.held).toBe(35)
  const q = place(22)
  Object.assign(p, { x: q.x, z: q.z - 1.6 })
  return { ...world, p }
}
it('uses a searched pill inside the pharmacy and stays inside', () => {
  const { p, w, use } = withPill()
  p.buzz = { units: 8, spores: 6, doses: 1, vision: 'props', shift: 9 }
  use('visit:enter')
  expect(w.city!.guests?.[0]?.place).toBe(22)
  use('item')
  expect(p.buzz).toBeUndefined()
  expect(p.held).toBe(-1)
  expect(p.flair).toMatch(/sober|clear/i)
  expect(w.city!.guests?.[0]?.place).toBe(22)
  expect(w.loot.some((a) => a.who === 0 && a.id === 35)).toBe(false)
})
it('can identify the pill while other props are hallucinated', () => {
  const { p } = withPill()
  p.buzz = { units: 8, spores: 6, doses: 1, vision: 'props', shift: 9 }
  expect(perceivedProp(p, 30)).not.toBe(30)
  expect(perceivedProp(p, p.held)).toBe(35)
})
it('can use the pill right after a drink and while frozen, from the hand or Pack', () => {
  for (const stow of [true, false]) {
    const { s, game, p, use } = withPill()
    s.players[0].bag = [30]
    if (stow) {
      use('stow:35')
      game.now += 200
    }
    use('bag:0:30')
    expect(p.buzz?.units).toBe(2)
    p.buzz!.frozen = game.now + 1000
    use(stow ? 'bag:0:35' : 'item')
    expect(p.buzz).toBeUndefined()
    expect(p.held).toBe(-1)
    expect(s.players[0].bag).toEqual([])
  }
})
it('prevents wasting a rare pill when sober and explains how to save it', () => {
  const { s, game, p, use } = withPill()
  use('item')
  expect(p.held).toBe(35)
  expect(p.flair).toMatch(/already sober/i)
  use('stow:35')
  game.now += 450
  use('bag:0:35')
  expect(s.players[0].bag).toEqual([35])
})
it('respects the loss of control at blackout and allows recovery when awake', () => {
  const { game, p, use, t } = withPill()
  p.buzz = { units: 14, spores: 0, blackout: game.now + 800 }
  use('item')
  expect(p.held).toBe(35)
  game.now += 850
  t.buzz.tick(0.04)
  use('item')
  expect(p.held).toBe(-1)
  expect(p.buzz).toBeUndefined()
})
it('checkpoints a pill in the hand and its use before the next 12-second autosave', () => {
  const { game, t, w, use } = nearStore()
  const p = w.people[0],
    spot = landmarks().find((a) => a.kind === 'Dumpster')!,
    snapshots = new Autosave()
  t.leave(0)
  Object.assign(p, doorway(spot), { seat: -1, stamp: 0 })
  t.buzz.consume(0, 30)
  game.random = () => 0
  expect(snapshots.take(game)).toBeDefined()
  expect(snapshots.take(game)).toBeUndefined()
  use('search')
  expect(p.held).toBe(35)
  const hand = snapshots.take(game)
  expect(hand?.state.world?.people[0].held).toBe(35)
  expect(hand?.state.world?.people[0].buzz?.units).toBe(2)
  expect(snapshots.take(game)).toBeUndefined()
  game.now += 220
  use('item')
  expect(p.held).toBe(-1)
  const sober = snapshots.take(game)
  expect(sober?.state.world?.people[0].held).toBe(-1)
  expect(sober?.state.world?.people[0].buzz).toBeUndefined()
  expect(hand?.state.world?.people[0].held).toBe(35)
  expect(snapshots.take(game)).toBeUndefined()
})
