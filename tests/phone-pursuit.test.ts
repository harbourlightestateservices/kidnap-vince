import { it, expect } from 'vitest'
import { Game } from '../server/game'
import { names, props } from '../shared/data'
import { atPlaza } from './plaza'
import { activityGear } from '../shared/party'
import { kits } from '../shared/loadout'
import { concern } from '../shared/phone'
import { officerSees } from '../shared/raid'
import { landmarks } from '../shared/hiding'
import { action, dist, stopX } from '../shared/sim'

function setup(plaza = true) {
  const g = new Game(6)
  for (const name of names) {
    g.join(name, name)
    g.input(name, { type: 'ready' })
  }
  g.input(names[0], { type: 'option', value: 'quick' })
  g.input(names[0], { type: 'start' })
  const t = g.street!,
    w = t.w
  if (plaza) atPlaza(t)
  g.s.sus = 0
  let seq = 0
  function step(ms: number) {
    while (ms > 0) {
      const d = Math.min(ms, 40)
      g.advance(g.now + d)
      ms -= d
    }
  }
  function press(i: number, use: string, go = 0, steer = 0) {
    g.input(names[i], {
      type: 'control',
      epoch: g.s.epoch,
      value: { seq: ++seq, go, steer, yaw: 0, pitch: 0, use },
    })
  }
  step(120)
  return { g, t, w, step, press, p: w.people[0] }
}
it('supports proactive updates and tracks individual concern, with Cameron and Grant exempt', () => {
  const { w, p, g, step, press } = setup(false)
  expect(w.people[3].phone).toBeUndefined()
  expect(w.people[4].phone).toBeUndefined()
  const first = p.phone!.due
  step(10000)
  expect(concern(p.phone!, g.now)).toBeGreaterThan(0)
  press(0, 'text1')
  expect(p.phone!.due).toBeGreaterThan(first)
  expect(p.phone!.reply).toBe(1)
  expect(concern(p.phone!, g.now)).toBe(0)
  expect(w.people[1].phone!.last).toBeUndefined()
})
it('allows sixty seconds for a reply and a call answer 1ms before the three-second deadline', () => {
  const { t, w, p, g, step, press } = setup()
  t.step('park', 120000)
  p.phone!.due = g.now + 40
  step(40)
  expect(p.phone!.state).toBe('text')
  expect(p.phone!.due - g.now).toBe(60000)
  expect(p.phoneNoise).toBeGreaterThan(g.now)
  step(59999)
  expect(p.phone!.state).toBe('text')
  step(1)
  expect(p.phone!.state).toBe('call')
  expect(p.phone!.due - g.now).toBe(3000)
  expect(p.phoneNoise).toBe(g.now + 3000)
  press(0, 'text0')
  expect(p.phone!.state).toBe('call')
  step(2999)
  press(0, 'answer')
  expect(p.phone!.state).toBe('quiet')
  expect(p.phoneNoise).toBe(0)
  step(20)
  expect(w.raid).toBeUndefined()
})
it('reports a missed call at 3000ms, wakes SWAT and rejects late answers', () => {
  const { g, w, p, step, press } = setup()
  Object.assign(p.phone!, { state: 'text', due: g.now + 40 })
  step(40)
  step(2999)
  expect(w.raid).toBeUndefined()
  step(1)
  press(0, 'answer')
  expect(p.phone!.state).toBe('reported')
  expect(g.s.sus).toBe(15)
  expect(w.raid!.interrupted).toBe('meet')
  expect(w.raid!.exposure[0]).toBeGreaterThan(0)
})
it('the kit and pocket grenade create real smoke, which breaks line of sight and clears', () => {
  const { g, w, p, step, press } = setup()
  g.s.kit = 1
  expect(kits[1].name).toBe('Smoke grenade')
  expect(props[28]).toBe(kits[1].name)
  Object.assign(p, { x: 2, z: 3, yaw: 0 })
  const o = { x: 2, z: -3, yaw: Math.PI }
  expect(officerSees(w, o, p)).toBe(true)
  press(0, 'kit')
  expect(w.effects?.[0].id).toBe(28)
  expect(officerSees(w, o, p)).toBe(false)
  step(4001)
  expect(w.effects).toEqual([])
  expect(officerSees(w, o, p)).toBe(true)
  w.loot.push({ id: 28, who: 0, x: p.x, z: p.z })
  p.held = 28
  press(0, 'item')
  expect(p.held).toBe(-1)
  expect(w.effects?.[0].end).toBe(g.now + 7000)
})
it.each([2, 4, 6, 8])('does not re-equip old gear after activity %i', (k) => {
  const { p, w } = setup()
  w.stop = k
  p.carry = k
  p.inside = true
  w.step = 'activity'
  expect(activityGear(w, p)).toBe(k)
  for (const step of ['places', 'prizes', 'return', 'road', 'squad'] as const) {
    w.step = step
    expect(activityGear(w, p)).toBe(-1)
  }
})
it('uses only existing shelters and a nearby ringing phone gives away a hiding place', () => {
  const { t, w, p, step, g } = setup()
  const map = landmarks()
  t.raid.begin()
  const r = w.raid!
  expect(r.cover.length).toBeGreaterThan(0)
  expect(r.cover.every((c) => map.includes(c))).toBe(true)
  const c = r.cover.find((q) => q.kind === 'Bush')!
  Object.assign(p, { x: c.x - 1.55, z: c.z, stance: 'crouch' })
  step(r.searchAt - g.now + 100)
  expect(r.hidden[0]).toBe(true)
  Object.assign(r.officers[0], { x: p.x - 2, z: p.z, yaw: Math.PI / 2, deployed: true })
  Object.assign(p.phone!, { state: 'text', due: g.now + 40 })
  step(100)
  expect(r.spotted?.[0]).toBeGreaterThan(0)
  expect(r.hidden[0]).toBe(false)
})
it('drives the selected car away from moving SWAT and preserves the distance travelled', () => {
  const { g, t, w, press, step } = setup(false)
  const start = w.van.x
  t.raid.begin()
  const c = w.raid!.pursuit!
  expect(c.kind).toBe('road')
  const cop = { ...c.police[0] }
  // Use the first available alley, then coast silently until the van passes.
  // Holding the accelerator on the straight is no longer an escape.
  let turned = false
  for (let n = 0; n < 1100 && w.raid; n++) {
    const turn = action(w, 0, g.s)?.id === 'alley'
    turned ||= turn
    press(0, turn ? 'alley' : '', turned ? 0 : 1)
    step(40)
  }
  expect(turned).toBe(true)
  expect(dist(cop, c.police[0])).toBeGreaterThan(4)
  expect(w.van.x).toBeLessThan(start - 12)
  expect(c.progress[0]).toBe(1)
  expect(w.step).toBe('hunt')
})
it('renders every frame of a partial fishing crew and keeps rendering later raids', async () => {
  const { RaidView } = await import('../src/raid')
  const { Group, PerspectiveCamera } = await import('three')
  const view = new RaidView(new Group())
  const camera = new PerspectiveCamera()
  const { t, w, g, press, step } = setup()
  w.trip = w.stop = 6
  t.step('activity', 45000)
  w.goal = g.now - 9000
  w.people.forEach((q, i) =>
    Object.assign(q, { x: stopX(6) + (i - 2.5) * 0.93, z: 68.9, inside: true, carry: 6, seat: -1 }),
  )
  g.s.players[2].caught = 'SWAT'
  w.people[0].inside = false
  t.raid.begin()
  const c = w.raid!.pursuit!
  expect(c.kind).toBe('sea')
  expect(c.police[2].x).toBe(-300)
  function render() {
    view.update(w, g.now, camera, false, false)
  }
  render()
  press(1, 'ski')
  step(80)
  expect(c.boarded[1]).toBe(true)
  render()
  for (const [next, kind] of [[setup(false), 'road'], [setup(), undefined]] as const) {
    next.t.raid.begin()
    expect(next.w.raid).toBeDefined()
    expect(next.w.raid?.pursuit?.kind).toBe(kind)
    view.update(next.w, next.g.now, camera, false, false)
  }
})

it('a jet ski can pull clear of a patrol boat while abandoned players are caught', () => {
  const { t, w, g, press, step } = setup()
  w.trip = w.stop = 6
  t.step('activity', 45000)
  w.goal = g.now - 9000
  w.people.forEach((q, i) =>
    Object.assign(q, { x: stopX(6) + (i - 2.5) * 0.93, z: 68.9, inside: true, carry: 6, seat: -1 }),
  )
  t.raid.begin()
  const c = w.raid!.pursuit!,
    start = { ...c.police[0] }
  press(0, 'ski')
  for (let n = 0; n < 650 && w.raid; n++) {
    press(0, '', 1)
    step(40)
  }
  expect(c.progress[0]).toBe(1)
  expect(dist(start, c.police[0])).toBeGreaterThan(6)
  expect(g.s.players[0].caught).toBeFalsy()
  expect(g.s.players[1].caught).toBeTruthy()
  expect(w.step).toBe('activity')
  expect(w.people[0].z).toBeCloseTo(68.9)
})

it('sends one named ultimatum and synchronizes the report deadline across the call', async () => {
  const { messages } = await import('../shared/phone')
  const { p, g, w, press, step } = setup()
  const cam = names.indexOf('Cameron')
  g.pick = () => 0
  Object.assign(p.phone!, { state: 'text', due: g.now + 15040 })
  expect(messages(w, cam)).toHaveLength(0)
  step(40)
  const msg = messages(w, cam)[0]
  expect(names[msg.i]).toBe('Brandon')
  expect(msg.deadline - g.now).toBe(18000)
  expect(w.people[cam].inboxAt).toBe(g.now)
  press(2, 'warn0')
  expect(p.phone!.forwarded).toBeUndefined()
  press(cam, 'warn0')
  expect(p.phone!.forwarded).toBe(g.now)
  step(15000)
  expect(p.phone!.state).toBe('call')
  expect(messages(w, cam)[0].deadline).toBe(msg.deadline)
  press(cam, 'answer')
  expect(p.phone!.state).toBe('call')
  press(0, 'answer')
  expect(messages(w, cam)).toHaveLength(0)
})
it('lets a friend call home before the ultimatum expires', () => {
  const { p, g, press, step } = setup()
  Object.assign(p.phone!, { state: 'text', due: g.now + 13000 })
  step(50)
  press(0, 'callback')
  expect(p.phone!.state).toBe('quiet')
  expect(p.phone!.reply).toBe(3)
})

it('uses the supplied spellings and draws exactly one recipient per warning', async () => {
  const { messages, wifeOf } = await import('../shared/phone')
  expect(names.map((_, i) => wifeOf(i))).toEqual(['Alee', 'Karinna', 'Emma', undefined, undefined, 'Sarah'])
  const { w, p, g, step, press } = setup()
  const rolls = [0.49999, 0.5]
  for (const which of [0, 1]) {
    g.random = () => rolls[which]
    Object.assign(p.phone!, { state: 'text', due: g.now + 15000, last: undefined })
    step(40)
    const receiver = 3 + which,
      other = 4 - which
    expect(messages(w, receiver)).toHaveLength(1)
    expect(messages(w, other)).toHaveLength(0)
    expect(w.people[receiver].inboxAt).toBe(g.now)
    press(other, 'warn0')
    expect(p.phone!.forwarded).toBeUndefined()
    press(receiver, 'warn0')
    expect(p.phone!.forwarded).toBe(g.now)
    press(0, 'callback')
    expect(messages(w, receiver)).toHaveLength(0)
  }
})
