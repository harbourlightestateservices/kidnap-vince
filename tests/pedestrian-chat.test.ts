import { expect, it, vi } from 'vitest'
import { setup } from './city-helper'
import { neighbour } from '../shared/commerce'
import { action, type Step } from '../shared/sim'
import { metLocal } from '../shared/streetActs'

function corner(step: Step = 'road') {
  const r = setup(3, 2)
  const { w, t, game } = r
  t.witnesses.tick(0.02)
  const npc = w.watch!.crowd[0]
  Object.assign(npc, { x: 285, z: -153, call: 0, dropped: 0 })
  w.step = step
  w.crossings = []
  const p = w.people[0]
  Object.assign(p, { x: 285, z: -151, yaw: 0, pitch: -0.15, seat: -1, inside: false })
  const chat = () => neighbour(w, p)
  const send = (v: string) => {
    game.now += 145
    r.use(v)
  }
  return { ...r, npc, chat, send, p }
}

for (const step of ['road', 'hunt', 'return', 'meet', 'park'] as const)
  it('addresses the visible street crowd and allows one pocket attempt in ' + step, () => {
    const { chat, send, w, s, game, npc, p } = corner(step)
    const target = chat()
    expect(target).toBeDefined()
    expect(action(w, 0, s)?.id).toBe('local:chat')
    const before = s.players[0].cash!
    const id = target!.id
    expect(id).not.toBe(npc.id)
    send('local:chat:' + id)
    w.crossings = [{ id: 12, x: p.x, z: p.z - 0.9, yaw: 0, style: 2 }]
    vi.spyOn(game, 'random').mockReturnValue(0.95)
    send('social:pick:' + id)
    expect(s.players[0].cash!).toBeGreaterThan(before)
    const after = s.players[0].cash!
    expect(p.punchAt).toBeUndefined()
    expect(p.swipeAt).toBe(game.now)
    expect(metLocal(w.city!, 0, id)).toBe(true)
    expect(metLocal(w.city!, 0, 12)).toBe(false)
    send('social:pick:' + id)
    expect(s.players[0].cash).toBe(after)
  })

it('holds the person addressed for the dialogue without stopping unrelated walkers', () => {
  const { npc, t, chat, send, w, game } = corner()
  const person = chat()!
  expect(person).toBeDefined()
  const other = w.watch!.crowd[1]
  const start = other.walk
  send('local:chat:' + person.id)
  for (let i = 0; i < 60; ++i) {
    game.now += 40
    t.witnesses.tick(0.04)
  }
  expect(npc.x).toBe(285)
  expect(npc.z).toBe(-153)
  expect(other.walk).toBeGreaterThan(start)
  send('local:bye:' + person.id)
  game.now += 650
  t.witnesses.tick(0.04)
  expect(npc.pause).toBeUndefined()
  expect(npc.x !== 285 || !!npc.call).toBe(true)
})

it('rejects remote and interrupted attempts and preserves the phone intervention', () => {
  const { npc, p, chat, send, s, w } = corner()
  const id = chat()?.id
  expect(id).toBeDefined()
  const before = s.players[0].cash
  send('local:chat:' + id)
  p.z += 5
  send('social:pick:' + id)
  expect(s.players[0].cash).toBe(before)
  p.z -= 5.4
  npc.call = 1
  expect(chat()).toBeUndefined()
  expect(action(w, 0, s)?.id).toBe('phone' + npc.id)
  send('social:pick:' + id)
  expect(s.players[0].cash).toBe(before)
  npc.call = 0
  p.inside = true
  expect(chat()).toBeUndefined()
  p.inside = false
  w.step = 'squad'
  expect(chat()).toBeUndefined()
})

it('favours the person directly ahead when two strangers are in range', () => {
  const { p, chat, w } = corner()
  w.crossings = [{ id: 14, x: p.x, z: p.z + 1, style: 1, yaw: 0 }]
  expect(chat()?.id).not.toBe(14)
  p.yaw = Math.PI
  expect(chat()?.id).toBe(14)
})

it('makes a failed pickpocket attempt reportable just like any other passer-by', () => {
  const { chat, send, w, s, game } = corner()
  const id = chat()?.id
  const before = s.players[0].cash
  vi.spyOn(game, 'random').mockReturnValue(0.02)
  send('local:chat:' + id)
  send('social:pick:' + id)
  expect(s.players[0].cash).toBe(before)
  expect(w.raid).toBeDefined()
  expect(w.people[0].punchAt).toBeUndefined()
  expect(w.people[0].swipeAt).toBeUndefined()
  expect(w.people[0].flair).toContain('called SWAT')
  expect(w.people[0].flairUntil).toBeGreaterThan(game.now)
})
