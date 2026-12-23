import { describe, it, expect } from 'vitest'
import { setup } from './city-helper'
import { assignments, jobFor, serviceAction } from '../shared/commerce'
import { pinFor, place } from '../shared/city'
import { citizen, conversation, profession, storyFor } from '../shared/locals'
import { stories, sceneAnswer, routine } from '../shared/stories'
import { names } from '../shared/data'
import { stateFor } from '../server/festival'
import { bookmark, prepareResume, resumeNight } from '../server/bookmark'
import { Game } from '../server/game'

function encounter(role: number, players = 2, seed = 42) {
  const r = setup(11, players)
  const { w, s, t, game } = r
  w.voiceSeed = seed
  const id = Array.from({ length: 8 }, (_, i) => i + 2010).find((i) => profession(w, i) === role)!
  const npc = { id, x: 318, z: -153, style: citizen(w, { id }).style, yaw: 0 }
  w.crossings = [npc]
  w.people
    .slice(0, players)
    .forEach((p, i) => Object.assign(p, { x: 318 + 0.2 * i, z: -154, seat: -1, inside: false }))
  s.sus = 14
  const input = (key: string, i = 0) => {
    game.now += 150
    t.commerce.input(i, key)
  }
  const accept = (i = 0) => input('social:story:' + id, i)
  const arrive = (i = 0) => {
    const job = jobFor(w.city!, i)!
    const pos = place(job.to)
    Object.assign(w.people[i], { x: pos.x, z: pos.z })
    expect(serviceAction(w, i)?.id).toBe('local:finish')
    return job
  }
  return { ...r, npc, input, accept, arrive }
}
describe('personal favours', () => {
  for (let k = 0; k < 8; k++)
    it('has an individual, replay-proof story at corner ' + k, () => {
      const { s, w, game, npc, input, accept, arrive } = encounter(k)
      const c = w.city!
      const q = storyFor(w, npc)
      expect(q?.story).toBe(stories[k])
      const money = s.players[0].cash!,
        crew = s.players[1].cash!,
        route = pinFor(c, 1)
      accept()
      const job = jobFor(c, 0)!
      expect(job).toMatchObject({ source: npc.id, kind: 6, to: q!.to })
      expect(pinFor(c, 0)).toBe(job.to)
      expect(pinFor(c, 1)).toBe(route)
      expect(stateFor(s, names[1], game.street).world?.city?.job).toBeUndefined()
      input('job:finish:' + sceneAnswer(job.code))
      expect(c.job).toBeDefined()
      arrive()
      input('job:finish:' + sceneAnswer(job.code))
      expect(s.players[0].cash).toBe(money + 18)
      expect(s.players[1].cash).toBe(crew)
      expect(s.sus).toBe(8)
      expect(c.contacts?.[0]?.[k]).toBe(1)
      expect(conversation(s, 0, npc)).toBe(stories[k].thanks)
      expect(jobFor(c, 0)).toBeUndefined()
      input('job:finish:' + sceneAnswer(job.code))
      Object.assign(w.people[0], { x: 318, z: -154 })
      accept()
      expect(assignments(c)).toHaveLength(0)
      expect(s.players[0].cash).toBe(money + 18)
    })
  it('lets a second player opt in, keeps other jobs separate and pays the helper once', () => {
    const { w, s, npc, accept, arrive, input } = encounter(3, 3)
    const c = w.city!,
      money = s.players[1].cash!
    accept()
    accept(1)
    accept(1)
    expect(c.job!.members).toEqual([0, 1])
    expect(jobFor(c, 2)).toBeUndefined()
    const j = arrive()
    arrive(1)
    input('job:finish:' + sceneAnswer(j.code), 0)
    expect(s.players[1].cash).toBe(money + 7)
    expect(c.contacts?.[1]?.[3]).toBe(1)
    expect(conversation(s, 1, npc)).toBe(stories[3].thanks)
  })
  it('keeps a clue across a save and remembers a botched handoff', () => {
    const { w, game, accept, arrive, input, s, npc } = encounter(2)
    accept()
    const j = jobFor(w.city!, 0)!
    const b = bookmark(game)!
    const g = new Game(82)
    expect(prepareResume(g, b)).toBe(true)
    g.join('new', 'Friend')
    resumeNight(g, b)
    expect(jobFor(g.s.world!.city!, 0)).toMatchObject({ code: j.code, to: j.to })
    arrive()
    input('job:finish:' + ((sceneAnswer(j.code) + 1) % 3))
    expect(conversation(s, 0, npc)).toBe(stories[2].miss)
    expect(s.sus).toBe(17)
  })
  it('forbids remote acceptance and joining someone else’s distant corner', () => {
    const { w, accept } = encounter(4)
    w.people[0].x = 1078
    accept()
    expect(w.city?.job).toBeUndefined()
    accept(1)
    accept()
    expect(w.city?.job?.members).toEqual([1])
  })
  it('draws distinct tasks and keeps the same clue while the player is listening', () => {
    const codes = new Set()
    for (let seed = 0; seed < 30; seed++) {
      const { w, npc } = encounter(6, 1, seed)
      const q = storyFor(w, npc)!
      expect(storyFor(w, npc)).toEqual(q)
      codes.add(q.code % 3)
    }
    expect(codes.size).toBe(3)
  })
})
it('a pedestrian slows to a stop at a turn and has a different routine as the night advances', () => {
  const { w, npc } = encounter(1)
  const one = Array.from({ length: 750 }, (_, i) => routine(w, npc.id, i * 100))
  expect(new Set(one.map((t) => t.action)).size).toBeGreaterThan(1)
  expect(one.every((t, i) => !i || Math.abs(t.offset - one[i - 1].offset) < 0.24)).toBe(true)
  expect(one.some((t) => t.action === 'check')).toBe(true)
  w.city!.done = [0, 2, 4, 6, 8, 10, 11, 12, 13]
  const late = new Set(Array.from({ length: 750 }, (_, i) => routine(w, npc.id, i * 100).action))
  expect(late.has('check') && late.size === new Set(one.map((t) => t.action)).size).toBe(false)
})
it('keeps a conversation with the person you tapped when someone else walks closer', () => {
  const { w, npc, input, accept } = encounter(0)
  input('local:chat')
  w.crossings!.push({ ...npc, id: npc.id + 91, z: -153.85 })
  accept()
  expect(w.city?.job?.source).toBe(npc.id)
})
it('does not let a paused conversation be accepted from another street', () => {
  const { w, input, accept } = encounter(3)
  input('local:chat')
  w.people[0].x += 7
  accept()
  expect(w.city?.job).toBeUndefined()
})
