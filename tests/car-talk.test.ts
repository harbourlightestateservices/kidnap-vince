import { expect, it } from 'vitest'
import { setup } from './city-helper'
import { names } from '../shared/data'
import { streetScripts } from '../shared/voiceClips'
import { pendingChat } from '../shared/car-talk'
import { Banter } from '../server/banter'

function travel(done = [6], crew = 1) {
  const { game, t, s, w } = setup(3, crew)
  Object.assign(w.city!, { done, outing: done.length })
  w.van.speed = 9
  for (const v of w.fleet!) v.speed = 9
  w.until = 0
  w.since = game.now
  const at = (tenth: number) => {
    game.now = w.since + tenth * 100
    t.banter.tick()
    return w.voice
  }
  return { at, t, s, w }
}

it.each([
  [0, 'karts', 2, 1],
  [4, 'axes', 0, 2],
  [6, 'fish', 2, 0],
  [8, 'bull', 4, 5],
  [12, 'brawl', 4, 1],
  [13, 'putt', 1, 5],
  [14, 'dive', 5, 2],
] as const)('gives two different seats the complete exchange after stop %s', (stop, scene, a, b) => {
  const { at } = travel([stop], 6)
  expect(at(18)).toBeUndefined()
  const first = at(60)!
  expect(first?.name).toBe(names[a])
  expect(streetScripts.get(first.line)).toBe('drive-' + scene + '-0')
  expect(first.car).toEqual({ speaker: a, listener: b })
  expect(at(61)).toBe(first)
  const reply = at(92)!
  expect(reply.name).toBe(names[b])
  expect(streetScripts.get(reply.line)).toBe('drive-' + scene + '-1')
  expect(reply.car).toEqual({ speaker: b, listener: a })
  expect(at(129)).toBeUndefined()
  expect(at(220)).toBeUndefined()
})
it('keeps road messages readable, never borrows a person who is absent or on the phone', () => {
  const { at, w, s } = travel()
  w.until = w.since + 7100
  expect(at(50)).toBeUndefined()
  w.people[0].seat = -1
  expect(at(73)).toBeUndefined()
  w.people[0].seat = 0
  s.players[2].caught = 'Busted'
  expect(at(89)).toBeUndefined()
  s.players[2].caught = ''
  w.people[0].phone = { state: 'quiet', due: 0, cycle: 0, message: 0 }
  const phone = w.people[0].phone
  phone.state = 'call'
  expect(at(100)).toBeUndefined()
  phone.state = 'quiet'
  expect(at(109)?.name).toBe(names[2])
  phone.state = 'call'
  expect(at(110)).toBeUndefined()
  phone.state = 'quiet'
  expect(at(141)).toBeUndefined()
})
it('cuts off a conversation for a raid, never delivers a stale comeback afterward', () => {
  const { at, w, t } = travel()
  expect(at(64)?.name).toBe('Brody')
  t.raid.begin()
  w.step = 'squad'
  expect(at(68)).toBeUndefined()
  delete w.raid
  w.until = 0
  w.step = 'road'
  expect(at(94)).toBeUndefined()
  expect(at(280)?.name).toBe('Vince')
  expect(at(312)?.name).toBe('Grant')
})
it('drops the punchline if the speaker left the ride or moved to a separate activity', () => {
  const { at, w } = travel()
  expect(at(63)?.name).toBe('Brody')
  w.people[0].seat = -1
  expect(at(95)).toBeUndefined()
  w.people[0].seat = 0
  expect(at(106)).toBeUndefined()
})
it('leaves a checkpointed exchange finished, and can talk about a damaged car later', () => {
  const { at, t, w } = travel()
  expect(at(61)?.name).toBe('Brody')
  at(93)
  at(124)
  t.banter = new Banter(t)
  expect(at(135)).toBeUndefined()
  w.fleet![0].damage = 40
  expect(at(308)?.name).toBe('Brody')
  expect(streetScripts.get(w.voice!.line)).toBe('drive-ding-0')
})
it('reserves the ring gag for the ride home and skips one-person trips', () => {
  const { at, w, s } = travel([12, 0, 11])
  for (const p of s.players.slice(1)) p.caught = 'Busted'
  expect(at(74)).toBeUndefined()
  for (const p of s.players) p.caught = ''
  expect(streetScripts.get(at(81)!.line)).toBe('drive-rings-0')
  expect(streetScripts.get(at(113)!.line)).toBe('drive-rings-1')
  w.step = 'house'
  expect(at(117)).toBeUndefined()
})

it('can queue the matching two voice recordings on the drive out before the first caption', () => {
  const { at, w } = travel([6])
  expect(at(12)).toBeUndefined()
  const topic = pendingChat(w)
  expect(topic?.id).toBe('fish')
  expect(streetScripts.get(topic!.x)).toBe('drive-fish-0')
  expect(streetScripts.get(topic!.y)).toBe('drive-fish-1')
  expect(at(61)?.line).toBe(topic!.x)
  expect(pendingChat(w)).toBeUndefined()
  w.city!.done = [6, 13, 14]
  expect(pendingChat(w)?.id).toBe('rings')
  w.step = 'house'
  expect(pendingChat(w)).toBeUndefined()
})
