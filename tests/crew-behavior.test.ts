import { it, expect } from 'vitest'
import { setup } from './city-helper'
import { crewRoles, prizeChoice, roadPace } from '../shared/crew-roles'
import { helpCrew } from '../server/crew-support'
import { search, beginSearch } from '../server/raidSearch'
import { names, wear } from '../shared/data'
function open() {
  const { s, t, w, game } = setup(6, 1)
  game.now += 5000
  w.people.forEach((p, i) => Object.assign(p, { x: 2, z: 1, seat: i }))
  return { s, t, w, game, p: w.people[0] }
}
it('has six distinct specialties and different driving risks while keeping the guided human speed', () => {
  expect(crewRoles).toHaveLength(names.length)
  expect(new Set(crewRoles.map((a) => a.label)).size).toBe(6)
  expect(new Set(names.map((_, i) => roadPace(i, false, 1))).size).toBe(6)
  for (let i = 0; i < 6; i++)
    for (const skill of [0, 1, 2]) {
      expect(roadPace(i, false, skill)).toBeGreaterThanOrEqual(0.77)
      expect(roadPace(i, false, skill)).toBeLessThanOrEqual(0.97)
      expect(roadPace(i, true, skill)).toBe(0.88)
    }
})
it('makes the showman go for a big tip and the planner keep a low profile', () => {
  const { s } = open()
  const choices = [1, 6, 2]
  expect(wear[prizeChoice(s, 0, choices)].rating).toBe(3)
  expect(wear[prizeChoice(s, 1, choices)].rating).toBe(1)
  expect(choices).toEqual([1, 6, 2])
  for (const i of [0, 1, 2, 3, 4, 5]) {
    expect(prizeChoice(s, i, [3])).toBe(3)
    expect(choices).toContain(prizeChoice(s, i, choices))
  }
})
it('Grant chips in for one urgent gift, strictly nearby and without borrowing human or reserved players', () => {
  const { s, p, w, t } = open()
  const donor = s.players[4],
    friend = w.people[4],
    wallet = s.players[0]
  wallet.cash = 5
  p.phone = { state: 'seeking', cycle: 60000, due: t.now + 80000, message: 1 }
  const cash = donor.cash!
  const check = () => {
    helpCrew(t)
    expect(wallet.cash).toBe(5)
  }
  friend.x = 80
  check()
  friend.x = p.x
  donor.nick = 'Reserved'
  check()
  donor.online = true
  check()
  donor.online = false
  donor.nick = ''
  donor.caught = 'Jail'
  check()
  donor.caught = ''
  helpCrew(t)
  expect(wallet.cash).toBe(14)
  expect(donor.cash).toBe(cash - 9)
  wallet.cash = 5
  check()
  expect(w.city?.helpers?.[4]).toBe(0)
})
it('Cameron shares the next patrol waypoint during a high-risk foot search, no path after expiry', () => {
  const { s, t, w, p, game } = open()
  s.sus = 86
  for (const q of w.people) q.seat = -1
  t.step('park')
  t.raid.begin()
  const r = w.raid!
  expect(r.pursuit).toBeUndefined()
  game.now = r.searchAt - 1200
  helpCrew(t)
  expect(w.scanUntil).toBe(game.now + 11000)
  const start = { x: p.x, z: p.z },
    end = { x: p.x + 6, z: p.z }
  Object.assign(r.officers[0], start, { deployed: true })
  const squad = r.officers.map(() => beginSearch(start, end, [end]))
  search(
    t,
    r,
    squad,
    w.people.map(() => false),
    0.04,
  )
  expect(r.officers[0].next).toMatchObject(end)
  w.scanUntil = game.now
  search(
    t,
    r,
    squad,
    w.people.map(() => false),
    0.04,
  )
  expect(r.officers[0].next).toBeUndefined()
  helpCrew(t)
  expect(w.scanUntil).toBe(game.now)
})
it('Brandon creates a diversion when a friend is in danger on foot, never while hidden', () => {
  const { s, t, w, game } = open()
  for (const q of w.people) q.seat = -1
  s.players[0].nick = ''
  s.players[0].online = false
  s.players[2].online = true
  s.players[2].nick = 'Crew'
  t.step('park')
  t.raid.begin()
  const r = w.raid!
  game.now = r.searchAt + 2200
  r.exposure[2] = 64
  r.hidden[2] = true
  helpCrew(t)
  expect(w.city?.helpers?.[0]).toBeUndefined()
  r.hidden[2] = false
  helpCrew(t)
  helpCrew(t)
  expect(w.effects?.filter((e) => e.id === 23 && e.owner === 0)).toHaveLength(1)
  expect(w.city?.helpers?.[0]).toBe(2)
})
it('Brody only adds repair progress when the driver has started working and is in the same car', () => {
  const { w, t } = open()
  const car = w.fleet![0]
  car.damage = 40
  helpCrew(t)
  expect(car.repair).toBeUndefined()
  car.repair = 0.15
  w.people[2].seat = -1
  helpCrew(t)
  expect(car.repair).toBe(0.15)
  w.people[2].seat = 2
  helpCrew(t)
  helpCrew(t)
  expect(car.repair).toBeCloseTo(0.15 + 1 / 3)
})
it('Dominic steadies fumbled texts without sending a message or pausing its clock', () => {
  const { p, t } = open()
  const due = t.now + 20000
  p.phone = { state: 'text', cycle: 68000, due, message: 1 }
  helpCrew(t)
  expect(p.focusUntil ?? 0).toBe(0)
  p.buzz = { units: 5, spores: 0, phone: { act: 'text1', taps: 1, at: t.now } }
  helpCrew(t)
  expect(p.focusUntil).toBe(t.now + 22000)
  expect(p.phone).toMatchObject({ due, state: 'text' })
  expect(p.buzz.units).toBe(5)
})
it('Vince rallies crew on foot near a return deadline only after his own heist', () => {
  const { p, w, t } = open()
  w.people[5].seat = -1
  p.seat = -1
  t.step('hunt', 9000)
  helpCrew(t)
  expect(p.boostUntil ?? 0).toBe(0)
  t.step('return', 9000)
  helpCrew(t)
  expect(p.boostUntil).toBe(t.now + 5000)
})
it('crew members who are jailed, busy, frozen or taking a call never provide instant aid', () => {
  const { p, w, s, t } = open()
  p.phone = { state: 'seeking', cycle: 1, due: t.now + 61000, message: 1 }
  s.players[0].cash = 6
  const helper = w.people[4]
  helper.buzz = { units: 6, spores: 6, frozen: t.now + 12000 }
  helpCrew(t)
  expect(s.players[0].cash).toBe(6)
  delete helper.buzz
  w.city!.guests = { 4: { x: 0, z: 0, yaw: 0, pitch: 0, speed: 0, place: 23, since: t.now } }
  helpCrew(t)
  expect(s.players[0].cash).toBe(6)
})
