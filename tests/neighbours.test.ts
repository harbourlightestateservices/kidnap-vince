import { expect, it } from 'vitest'
import { setup } from './city-helper'
import { stateFor } from '../server/festival'
import { bookmark, prepareResume, resumeNight } from '../server/bookmark'
import { Game } from '../server/game'
import { traffic } from '../server/traffic'
import { dist } from '../shared/sim'
import { neighbour, risk, streetPerson } from '../shared/commerce'
import { metLocal } from '../shared/streetActs'
import { citizen, conversation } from '../shared/locals'
import { names } from '../shared/data'
import { place } from '../shared/city'

function corner(crew = 2) {
  const r = setup(6, crew)
  const { game, w, s } = r
  s.sus = 10
  game.random = () => 0.99
  w.voiceSeed = 0
  const npc = { id: 448, style: 6, x: 328, z: -157, yaw: 0 }
  w.crossings = [npc]
  for (const p of w.people.slice(0, crew)) Object.assign(p, { x: 328, z: -155, seat: -1, inside: false })
  const say = (word: string, i = 0) => {
    game.now += 155
    r.use('social:' + word + ':' + npc.id, i)
  }
  return { ...r, npc, say }
}

it('keeps a second friend’s choices open after a dance but never pays the same wallet twice', () => {
  const { w, s, npc, say } = corner()
  say('dance')
  expect(s.players[0].cash).toBeGreaterThan(45)
  expect(metLocal(w.city!, 1, npc.id)).toBe(false)
  say('pick', 1)
  const paid = s.players[1].cash
  expect(paid).toBeGreaterThan(45)
  say('pick', 1)
  expect(s.players[1].cash).toBe(paid)
  const first = s.players[0].cash
  say('pick')
  expect(s.players[0].cash).toBe(first)
})

it('a spent wallet blocks a second theft without shutting down favours, dances or a shared story', () => {
  const { w, s, t, npc, say } = corner(5)
  say('pick')
  const friend = stateFor(s, names[1], t).world!.city!
  expect(metLocal(friend, 1, npc.id)).toBe(false)
  expect(friend.spentPockets).toEqual([npc.id])
  expect(friend.localVisits).toBeUndefined()
  const after = s.sus
  say('pick', 1)
  expect(s.players[1].cash).toBe(45)
  expect(s.sus).toBe(after)
  say('help', 1)
  expect(s.sus).toBe(after - 5)
  say('dance', 2)
  expect(s.players[2].cash).toBeGreaterThan(45)
  say('story', 3)
  say('story', 4)
  expect(w.city!.job).toMatchObject({ source: npc.id, members: [3, 4] })
  expect(w.city!.spentPockets).toEqual([npc.id])
})

it('preserves a pre-update saved visit with no record of who took the reward', () => {
  const { w, s, npc, say } = corner()
  w.city!.met = [npc.id]
  say('pick')
  say('dance', 1)
  expect(s.players.slice(0, 2).map(p => p.cash)).toEqual([45, 45])
  expect(s.sus).toBe(10)
})

it('sends private dialogue replies and personal GPS only to the right seat, including during a raid', () => {
  const { w, t, s, say } = corner()
  say('dance')
  w.city!.personalPins = { 0: 24, 1: 0 }
  const view = (seat: string) => stateFor(s, seat, t).world!
  for (const raid of [false, true]) {
    if (raid) t.startSquad()
    expect(view(names[0]).people[0].flair).toContain('dance')
    expect(view(names[0]).city!.personalPins).toEqual({ 0: 24 })
    expect(view(names[1]).city!.personalPins).toEqual({ 1: 0 })
    for (const seat of ['', names[1]]) {
      expect(view(seat).people[0].flair).toBeUndefined()
      expect(view(seat).people[0].flairUntil).toBeUndefined()
      expect(view(seat).people[0].dance).toBe(w.people[0].dance)
    }
  }
})

it('shows simultaneous trade offers only to their two participants, including in an indoor view', () => {
  const { s, w, t, game, use } = setup(6, 5)
  s.listed = true
  t.syncSeats()
  s.players[0].bag = [32]
  s.players[2].bag = [28]
  game.now += 300
  use('trade:offer:1:0:32:5')
  use('trade:offer:3:0:28:10', 2)
  expect(w.city!.trades).toHaveLength(2)
  const gym = place(51)
  Object.assign(w.people[4], { x: gym.x, z: gym.z, seat: -1, stamp: 0 })
  use('visit:enter', 4)
  use('visit:counter', 4)
  use('visit:solo', 4)
  game.now += 4000
  t.commerce.tick(.04)
  const view = (id: string) => stateFor(s, id, t).world!
  expect(view(names[4]).step).toBe('activity')
  for (const id of [names[4], names[5], '']) expect(view(id).city!.trades).toBeUndefined()
  expect(stateFor(s, '').world!.city!.trades).toBeUndefined()
  for (const i of [0, 1]) expect(view(names[i]).city!.trades).toEqual([w.city!.trades![0]])
  for (const i of [2, 3]) expect(view(names[i]).city!.trades).toEqual([w.city!.trades![1]])
  expect(w.city!.trades).toHaveLength(2)
})

it('remembers a missing purse across streets, lets the culprit make amends once and keeps the memory private', () => {
  const { w, s, npc, say, t, game } = corner()
  const calm = risk(s, 0, npc)
  expect(citizen(w, npc).name).toBe('Aunt June')
  say('pick')
  const after = s.players[0].cash!
  npc.id += 8
  expect(citizen(w, npc).name).toBe('Aunt June')
  expect(risk(s, 0, npc)).toBeGreaterThan(calm)
  expect(conversation(s, 0, npc)).not.toEqual(conversation(s, 1, npc))
  const friend = stateFor(s, names[1], t)
  expect(friend.world!.city?.memories?.[0]).toBeUndefined()
  const b = bookmark(game)!
  const replay = new Game(81)
  expect(prepareResume(replay, b)).toBe(true)
  replay.join('new', 'Friend')
  resumeNight(replay, b)
  expect(conversation(replay.s, 0, npc)).toBe(conversation(s, 0, npc))
  say('return', 1)
  expect(s.players[0].cash).toBe(after)
  say('return')
  expect(s.players[0].cash).toBe(45)
  expect(s.sus).toBe(10)
  expect(risk(s, 0, npc)).toBe(calm)
  say('return')
  expect(s.players[0].cash).toBe(45)
  expect(s.sus).toBe(10)
})

it('remembers a favour on the next block after its receipt has expired', () => {
  const { w, s, t, game, npc, say } = corner()
  const original = conversation(s, 0, npc)
  say('help')
  expect(w.people[0].flair).toContain('with me')
  w.crossings = []
  game.now += 3550
  t.commerce.tick(.04)
  expect(w.people[0].flair).toBeUndefined()
  expect(w.people[0].flairUntil).toBeUndefined()
  npc.id += 8
  expect(conversation(s, 0, npc)).not.toEqual(original)
  expect(conversation(s, 1, npc)).toEqual(original)
})

it('keeps a conversation in place when the driver switches districts', () => {
  const { w, s, t, game, use } = corner()
  t.witnesses.tick(0.04)
  const witness = w.watch!.crowd[0]
  const p = w.people[0]
  Object.assign(p, { x: witness.x, z: witness.z + 1.55, yaw: 0 })
  const who = neighbour(w, p)!
  expect(who.id).toBeGreaterThanOrEqual(8200)
  use('local:chat:' + who.id)
  const district = w.watch!.block
  Object.assign(w.van, { x: 1400, z: -34 })
  w.parked = true
  for (let i = 0; i < 8; i++) {
    game.now += 80
    t.witnesses.tick(0.08)
    traffic(w, game.now, 0.08, s.players)
    t.commerce.tick(0.08)
  }
  expect(w.watch!.block).not.toBe(district)
  expect(streetPerson(w, who.id)).toMatchObject({ x: who.x, z: who.z })
  use('social:pick:' + who.id)
  expect(s.players[0].cash).toBeGreaterThan(45)
})

it('matches a witness to the same face on return, without a duplicate on the pavement', () => {
  const { w, s, t, game, use } = corner()
  w.parked = true
  Object.assign(w.van, { x: 169, z: -149 })
  const advance = () => {
    game.now += 80
    t.witnesses.tick(0.08)
    traffic(w, game.now, 0.08, s.players)
  }
  advance()
  const q = w.watch!.crowd[0]
  const p = w.people[0]
  Object.assign(p, { x: q.x, z: q.z + 1.2, yaw: 0 })
  const who = neighbour(w, p)!
  expect(who.id).toBeGreaterThanOrEqual(8200)
  expect(who.style).toBe(citizen(w, who).style)
  use('local:chat:' + who.id)
  Object.assign(w.van, { x: 1400, z: -34 })
  advance()
  Object.assign(w.van, { x: 169, z: -149 })
  advance()
  expect(w.crossings!.some(a => a.id === who.id)).toBe(false)
  expect(streetPerson(w, who.id)).toMatchObject({ x: who.x, z: who.z, style: who.style })
})

it('lets a waterfront walker resume at walking speed after a long conversation', () => {
  const { w, s, game, use } = corner()
  Object.assign(w.van, { x: 207, z: -34 })
  traffic(w, game.now, 0.04, s.players)
  const walker = w.crossings!.find(a => a.id > 0 && a.id < 100)!
  Object.assign(w.people[0], { x: walker.x, z: walker.z + 1.5 })
  use('local:chat:' + walker.id)
  expect(walker.pause).toBeGreaterThan(game.now)
  game.now += 10100
  use('local:bye:' + walker.id)
  game.now += 480
  traffic(w, game.now, 0.04, s.players)
  const next = streetPerson(w, walker.id)!
  expect(dist(walker, next)).toBeLessThan(0.12)
  expect(dist(walker, next)).toBeGreaterThan(0)
})
