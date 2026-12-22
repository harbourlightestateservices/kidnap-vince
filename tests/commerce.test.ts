import { it, expect } from 'vitest'
import { pinFor } from '../shared/city'
import { stateFor } from '../server/festival/index'
import { setup } from './city-helper'
import { jobs, notes, products, risk, serviceAction, stockAt, walletStart } from '../shared/commerce'
import { available, jobStops, nearbyVenue, place, shops } from '../shared/city'
import { checkPhones } from '../server/phone'
import { landmarks } from '../shared/hiding'
import { dist } from '../shared/sim'

function arrive() {
  const { t, w, game, s, use } = setup(6, 2)
  const p = w.people[0],
    a = s.players[0]
  const next = (ms = 240) => (game.now += ms)
  const go = (id: number) => {
    const q = place(id)
    Object.assign(w.van, { x: q.x, z: q.road, speed: 0 })
    t.syncSeats()
    next()
  }
  const input = (value: string) => {
    next()
    use(value)
  }
  return { t, w, s, game, p, a, go, next, input, use }
}

it('validates proximity, stock, funds, pack limits and repeated inputs on the server', () => {
  const { t, w, s, go, a, use, input, p } = arrive()
  expect(s.players.map((a) => a.cash)).toEqual(Array(6).fill(walletStart))
  input('shop:22:p32')
  expect(a.cash).toBe(45)
  go(22)
  expect(serviceAction(w, 0)?.id).toEqual('local:shop')
  input('shop:22:p30')
  input('shop:23:p32')
  expect(a.cash).toBe(45)
  input('local:shop')
  use('shop:22:p32')
  expect(a.cash).toBe(42)
  use('shop:22:p32')
  expect(a.cash).toBe(42)
  for (let j = 0; j < 4; j++) input('shop:22:p32')
  expect(a.bag).toEqual([32, 32, 32, 32])
  expect(a.cash).toBe(33)
  expect(s.players[1].cash).toBe(45)
  input('shop:22:slippers')
  expect(a.slippers).toBe(true)
  expect(a.cash).toBe(8)
  input('shop:22:slippers')
  go(24)
  input('shop:24:hush')
  input('shop:24:shield')
  expect(a.cash).toBe(8)
  expect(a.silent || a.safetyPass).toBeFalsy()
})
it('keeps the actual item held in the hand when using or rejecting a pocket supply', () => {
  const { w, a, p, input } = arrive()
  a.bag = [28, 32, 30]
  p.held = 28
  const n = w.loot.length
  w.loot.push({ id: 28, x: p.x, z: p.z, who: 0 })
  input('bag:1:28')
  expect(a.bag).toHaveLength(3)
  input('bag:0:28')
  expect(p.hiddenUntil).toBeGreaterThan(0)
  expect(a.bag).toEqual([32, 30])
  expect(w.loot).toHaveLength(n + 1)
  expect(w.loot.at(-1)?.who).toBe(0)
  expect(p.held).toBe(28)
  expect(w.effects?.at(-1)?.id).toBe(28)
  input('bag:0:32')
  expect(a.bag).toEqual([32, 30])
})
it('prices real gifts and blocks buying two at once', () => {
  const { p, a, go, input, t } = arrive()
  checkPhones(t, 0.04)
  go(25)
  input('shop:25:flowers')
  expect(a.cash).toBe(27)
  expect(p.gift).toBe('flowers')
  go(26)
  input('shop:26:chocolate')
  expect(a.cash).toBe(27)
  delete p.gift
  input('shop:26:chocolate')
  expect(a.cash).toBe(13)
  expect(p.gift).toBe('chocolate')
})
it('allows a call for money only after caring for the relationship and never pays on connect', () => {
  const { p, a, input, t, next } = arrive()
  checkPhones(t, 0.04)
  input('funds')
  expect(p.phone?.asking).toBeFalsy()
  input('text1')
  next(11000)
  input('text0')
  expect(p.trust).toBeGreaterThanOrEqual(3)
  next(11000)
  input('funds')
  expect(p.phone?.asking).toBe(true)
  expect(p.phone?.state).toBe('talking')
  expect(a.cash).toBe(walletStart)
})
it('allows an insurance pass to cover one ordinary grab only', () => {
  const { w, t, a, input, go } = arrive()
  a.cash = 60
  go(24)
  input('shop:24:shield')
  expect(a.cash).toBe(12)
  t.startSquad()
  t.raid.capture(0, 'Road pursuit')
  expect(w.raid?.escaped?.[0]).toBe(true)
  expect(a.safetyPass).toBeFalsy()
  expect(w.people[0].ring).toBeFalsy()
})
it('offers readable, nonempty stock at all outlets', () => {
  for (const [j, id] of shops.entries()) {
    const list = stockAt(id)
    expect(list).toBe(products[j % 6])
    for (const q of list) {
      expect(q.name).toBeTruthy()
      expect(q.price).toBeGreaterThan(0)
      expect(q.desc).toBeTruthy()
    }
  }
})
it('allows one tip or theft per NPC across the shared room and reacts to an obvious theft', () => {
  const { w, t, s, p, a, game, input } = arrive()
  p.seat = -1
  p.x = 301
  p.z = -157
  const q = { x: 302, z: -157, id: 451, style: 0, yaw: 0 }
  w.crossings = [q]
  game.random = () => 0.99
  expect(serviceAction(w, 0)?.id).toBe('local:chat')
  input('local:chat')
  expect(w.crossings[0].pause).toBeGreaterThan(t.now)
  input('social:dance:451')
  expect(a.cash).toBeGreaterThan(walletStart)
  expect(p.dance).toBeGreaterThan(t.now)
  const before = a.cash
  input('social:pick:451')
  expect(a.cash).toBe(before)
  q.id++
  const base = risk(s, 0, q)
  p.stance = 'crouch'
  expect(risk(s, 0, q)).toBeLessThan(base)
  input('social:pick:452')
  expect(a.cash).toBeGreaterThan(before!)
  game.random = () => 0
  q.id++
  input('social:pick:453')
  expect(w.raid).toBeTruthy()
  expect(s.sus).toBeGreaterThanOrEqual(15)
})
it('gives the first finder cash once, never again from the same container', () => {
  const { game, p, input, a } = arrive()
  const spot = landmarks().find((a) => a.kind === 'Dumpster')!
  Object.assign(p, { x: spot.x, z: spot.z, seat: -1 })
  game.random = () => 0.16
  input('search')
  expect(a.cash).toBeGreaterThan(walletStart)
  const before = a.cash
  input('search')
  expect(a.cash).toBe(before)
})
it.each(jobStops)('accepts job %i locally and credits the correct shares at its actual destination', (id) => {
  const { game, w, t, s, input, go, a, p } = arrive()
  const city = w.city!
  expect(city.offers).toHaveLength(6)
  go(id)
  expect(serviceAction(w, 0)?.id).toBe('local:job')
  input('job:' + id)
  const task = city.job!
  expect(task).toBeTruthy()
  expect(pinFor(city, 0)).toBe(task.to)
  expect(stateFor(s, a.id, t).world!.city!.pin).toBe(task.to)
  expect(pinFor(city, 1)).toBe(0)
  const before = task.ms
  t.commerce.tick(0.04)
  expect(task.ms).toBe(before - 40)
  input('job:finish:0')
  expect(city.job).toBe(task)
  go(task.to)
  if (task.kind === 0) {
    expect(task.target).toBeTruthy()
    expect(landmarks().find((a) => a.kind === 'Dumpster' && dist(a, task.target!) < 0.1)).toBeTruthy()
    Object.assign(p, task.target, { seat: -1 })
    input('search')
  } else {
    expect(serviceAction(w, 0)?.id).toBe('local:finish')
    if (task.kind === 5) {
      input('job:finish:0')
      expect(city.job).toBe(task)
      a.bag = [20]
    }
    if (task.kind === 4) {
      city.visited.push(task.to)
      expect(nearbyVenue(w, w.van, true)).toBeUndefined()
      for (const n of notes(task.code)) input('job:finish:' + n)
    } else input('job:finish:' + (task.code % 3))
  }
  expect(city.job).toBeUndefined()
  expect(available(w, id)).toBe(false)
  expect(a.cash).toBe(walletStart + jobs[task.kind].pay)
  expect(s.players[1].cash).toBe(walletStart + 6)
  expect(city.done).toHaveLength(0)
  input('job:finish:0')
  expect(a.cash).toBe(walletStart + jobs[task.kind].pay)
})
it('respects a failed delivery and three separate cake crashes', () => {
  const { go, input, t, next, s, w, a } = arrive()
  go(41)
  input('job:41')
  const job = w.city!.job!
  go(job.to)
  input('job:finish:' + ((job.code + 1) % 3))
  expect(w.city!.job).toBeUndefined()
  go(42)
  input('job:42')
  for (let i = 0; i < 3; i++) {
    next(1240)
    w.van.bumpAt = t.now
    t.commerce.tick(0.04)
    t.commerce.tick(0.04)
    if (i < 2) expect(w.city?.job?.damage).toBe(i + 1)
  }
  expect(w.city?.job).toBeUndefined()
  expect(a.cash).toBe(walletStart)
  expect(s.sus).toBeGreaterThanOrEqual(6)
})

it('keeps two simultaneous jobs, directions and delivery rights independent', () => {
  const { go, t, s, use, w, next } = arrive()
  const view = (i: number) => stateFor(s, s.players[i].id, t).world!.city!
  go(41)
  use('job:41', 0)
  next()
  go(44)
  use('job:44', 1)
  next()
  const first = view(0).job!,
    second = view(1).job!
  expect(first.from).toBe(41)
  expect(second.from).toBe(44)
  expect(view(0).pin).toBe(first.to)
  expect(view(1).pin).toBe(second.to)
  const before = second.ms
  t.commerce.tick(0.1)
  expect(first.ms).toBe(first.total - 100)
  expect(view(1).job?.ms).toBe(before - 100)
  go(first.to)
  use('job:finish:' + (first.code % 3), 1)
  expect(view(0).job).toBeTruthy()
  next()
  use('job:finish:' + (first.code % 3), 0)
  expect(view(0).job).toBeUndefined()
  expect(view(1).job?.from).toBe(44)
  go(second.to)
  for (const k of notes(second.code)) {
    next()
    use('job:finish:' + k, 1)
  }
  expect(view(1).job).toBeUndefined()
  expect(w.city!.job).toBeUndefined()
  expect(s.players[1].cash).toBe(walletStart + 6 + jobs[4].pay)
})

it('lets a second person join at the same job board and earn the team share', () => {
  const { go, t, s, use, w, next } = arrive()
  go(41)
  use('job:41', 0)
  next()
  expect(serviceAction(w, 1)?.id).toBe('local:job')
  use('job:41', 1)
  next()
  const task = w.city!.job!
  expect(task.members).toEqual([0, 1])
  expect(stateFor(s, s.players[1].id, t).world?.city?.job?.from).toBe(41)
  go(task.to)
  use('job:finish:' + (task.code % 3), 1)
  expect(w.city!.job).toBeUndefined()
  expect(s.players[0].cash).toBe(walletStart + 12)
  expect(s.players[1].cash).toBe(walletStart + jobs[1].pay)
  expect(s.players[2].cash).toBe(walletStart + 6)
})

it('keeps a personal pin on a split venue and a shared vote for competitions', () => {
  const { t, s, use, w, next } = arrive()
  use('route:47', 0)
  next()
  use('route:51', 1)
  const view = (i: number) => stateFor(s, s.players[i].id, t).world!.city!
  expect(view(0).pin).toBe(47)
  expect(view(1).pin).toBe(51)
  use('route:10', 1)
  expect(w.city!.pin).toBe(10)
  expect(view(1).pin).toBe(10)
  expect(view(0).pin).toBe(47)
  use('route:11', 0)
  expect(view(0).pin).toBe(11)
  expect(view(1).pin).toBe(11)
})
