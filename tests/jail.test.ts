import { expect, it } from 'vitest'
import { Game } from '../server/game'
import { names } from '../shared/data'
import { action, dist, toward, type Point } from '../shared/sim'
import { atPlaza } from './plaza'

function road(humans = 1, prisoners = [4, 5], ride = 0) {
  const g = new Game(57)
  for (const name of names.slice(0, humans)) {
    g.join(name, name)
    g.input(name, { type: 'ready' })
  }
  g.input(names[0], { type: 'option', value: 'quick' })
  g.input(names[0], { type: 'option', value: { ride } })
  g.input(names[0], { type: 'start' })
  const sim = g.street!,
    w = sim.w
  atPlaza(sim)
  delete w.chase
  sim.step('road')
  w.people.forEach((p, i) => {
    if (prisoners.includes(i)) {
      sim.outing.lose(i, 'Road pursuit')
      p.arrestedAt = g.now - 5000
      p.seat = -1
    } else p.seat = i
  })
  Object.assign(w.van, { x: 17, z: -31.4, yaw: Math.PI / 2, speed: 0 })
  sim.convoy.start()
  sim.syncSeats()
  let seq = 0
  function send(use: string, i = 0, yaw = 0, go = 0) {
    g.input(names[i], {
      type: 'control',
      epoch: g.s.epoch,
      value: { seq: ++seq, steer: 0, go, pitch: 0, yaw, use },
    })
  }
  function tick(ms: number) {
    for (let n = 0; n < ms; n += 50) g.advance(g.now + 50)
  }
  function walk(to: Point, i = 0) {
    const p = w.people[i]
    for (let n = 0; n < 110 && w.jail && dist(p, to) > 0.4; n++) {
      send('', i, toward(p, to), 1)
      tick(50)
    }
    send('', i)
    expect(dist(p, to)).toBeLessThan(0.7)
  }
  return { g, w, sim, send, tick, walk, p: w.people[0] }
}

it('only admits a crew with prisoners and a stopped ride at the active jail turnoff', () => {
  const empty = road(1, [])
  empty.send('jailEnter')
  expect(empty.w.jail).toBeUndefined()
  const { g, w, send } = road()
  w.van.x = 0
  send('jailEnter')
  expect(w.jail).toBeUndefined()
  w.van.x = 17
  w.van.speed = 9
  send('jailEnter')
  expect(w.jail).toBeUndefined()
  w.van.speed = 0
  expect(action(w, 0, g.s)?.id).toBe('jailEnter')
  send('jailEnter')
  expect(w.jail?.prisoners).toEqual([4, 5])
  expect(w.people[0].seat).toBe(-1)
  expect(g.s.players[5].caught).toBeTruthy()
})

it('accepts an accomplice diversion, rejects key theft out of range and keeps the key with its carrier', () => {
  const { g, w, send, tick, p } = road(2)
  send('jailEnter')
  expect(w.jail).toBeDefined()
  Object.assign(p, w.jail!.key)
  send('jailKey')
  expect(w.jail!.carrier).toBe(-1)
  Object.assign(w.people[1], { x: 8, z: -135 })
  send('jailRadio', 1)
  send('jailKey', 1)
  expect(w.jail!.carrier).toBe(-1)
  send('jailKey')
  expect(w.jail!.carrier).toBe(0)
  Object.assign(w.people[1], { x: 23, z: -144 })
  send('jailOpen', 1)
  expect(w.jail!.opened).toBeFalsy()
  send('jailExit')
  send('reset')
  tick(100)
  expect(g.s.players[5].caught).toBeTruthy()
  expect(w.van.x).toBe(17)
})

it('lets a solo runner physically escort two prisoners past the patrol and return them to unique seats', () => {
  const { g, w, send, tick, walk } = road()
  send('jailEnter')
  expect(w.jail).toBeDefined()
  walk({ x: 8, z: -135 })
  send('jailRadio')
  walk({ x: 8, z: -146.5 })
  walk({ x: w.jail!.key.x, z: -146.5 })
  send('jailKey')
  walk({ x: 19, z: -146.5 })
  walk({ x: 19, z: -143.5 })
  walk({ x: 23, z: -143.5 })
  send('jailOpen')
  expect(w.jail!.opened).toBeTruthy()
  expect(g.s.players[4].caught).toBeTruthy()
  walk({ x: 24, z: -136 })
  walk({ x: 16, z: -135 })
  tick(2200)
  send('jailExit')
  expect(w.jail).toBeUndefined()
  expect(w.step).toBe('road')
  expect(w.van.x).toBe(17)
  expect(g.live).toHaveLength(6)
  expect(w.people[4].arrestedAt).toBeUndefined()
  expect(w.people.map((p) => p.seat).sort()).toEqual([0, 1, 2, 3, 4, 5])
  expect(g.s.players[5].caught).toBe('')
})

it('immediately books exposed rescuers without a struggle and promotes a surviving passenger', () => {
  const { g, w, p, send, tick } = road(3)
  send('jailEnter')
  expect(w.jail).toBeDefined()
  for (let n = 0; n < 60 && w.jail; n++) {
    Object.assign(p, w.jail.guards[0])
    Object.assign(w.people[1], w.jail.guards[0])
    tick(50)
  }
  expect(w.jail).toBeUndefined()
  expect(g.s.players[0].caught).toBeTruthy()
  expect(g.s.players[1].caught).toBeTruthy()
  expect(g.s.players[2].caught).toBe('')
  expect(w.people[2].seat).toBe(0)
  expect(w.chase).toBeUndefined()
  send('jailEnter', 2)
  expect(w.jail).toBeUndefined()
})

it('ends an abandoned attempt at lockdown without releasing prisoners or charging the road clock', () => {
  const { g, w, p, send, tick } = road()
  send('jailEnter')
  expect(w.jail).toBeDefined()
  const elapsed = g.now - w.since
  g.advance(w.jail!.deadline + 1)
  expect(w.jail).toBeUndefined()
  expect(g.now - w.since).toBe(elapsed)
  expect(p.seat).toBe(0)
  expect(g.s.players[5].caught).toBeTruthy()
  tick(100)
  expect(w.step).toBe('road')
})

it('returns a crew member who got out before a jailbreak to their actual roadside position', () => {
  const { w, send, tick } = road(2)
  send('exit', 1)
  tick(600)
  const where = { ...w.people[1] }
  expect(where.seat).toBe(-1)
  send('jailEnter')
  expect(w.jail).toBeDefined()
  Object.assign(w.people[0], { x: 8, z: -135 })
  send('jailRadio')
  Object.assign(w.people[0], { x: 16, z: -135 })
  send('jailAbort')
  expect(w.jail).toBeUndefined()
  expect(w.people[1].seat).toBe(-1)
  expect(dist(w.people[1], where)).toBeLessThan(0.01)
})

it('lets a rescuer on foot enter at the jail door and return to their own wheel', () => {
  const { p, send, w, g, tick } = road()
  send('exit')
  tick(600)
  Object.assign(p, { x: 5, z: -39 })
  send('jailEnter')
  expect(w.jail).toBeUndefined()
  Object.assign(p, { x: 17, z: -40 })
  expect(action(w, 0, g.s)?.id).toBe('jailEnter')
  send('jailEnter')
  expect(w.jail?.leader).toBe(0)
  Object.assign(p, { x: 8, z: -135 })
  send('jailRadio')
  Object.assign(p, { x: 16, z: -135 })
  send('jailAbort')
  expect(w.jail).toBeUndefined()
  expect(p.seat).toBe(-1)
  expect(w.people.some((q) => q.seat === 0)).toBe(false)
})
