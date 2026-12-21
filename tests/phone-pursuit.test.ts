import { it, expect } from 'vitest'
import { Game } from '../server/game'
import { names, props } from '../shared/data'
import { atPlaza } from './plaza'
import { activityGear } from '../shared/party'
import { kits } from '../shared/loadout'
import { ringInput } from '../shared/struggle'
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
  expect(p.phone!.state).toBe('talking')
  expect(p.phoneNoise).toBe(0)
  step(20)
  expect(w.raid).toBeUndefined()
})
it('starts a two minute visit at 3000ms without calling SWAT and rejects late answers', () => {
  const { g, w, p, step, press } = setup()
  Object.assign(p.phone!, { state: 'text', due: g.now + 40 })
  step(40)
  step(2999)
  expect(w.raid).toBeUndefined()
  step(1)
  press(0, 'answer')
  expect(p.phone!.state).toBe('seeking')
  expect(p.phone!.due - g.now).toBe(120000)
  expect(g.s.sus).toBe(1) // only the three seconds of passive growth
  expect(w.raid).toBeUndefined()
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
  for (const [next, kind] of [
    [setup(false), 'road'],
    [setup(), undefined],
  ] as const) {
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
  expect(p.phone!.state).toBe('talking')
  expect(p.phone!.talk?.ring?.kind).toBe('talk')
})

it('uses the supplied spellings and draws exactly one recipient per warning', async () => {
  const { messages, wifeOf } = await import('../shared/phone')
  expect(names.map((_, i) => wifeOf(i))).toEqual(['Alee', 'Karinna', 'Emma', undefined, undefined, 'Sarah'])
  const { w, p, g, step, press } = setup()
  const rolls = [0.49999, 0.5]
  for (const which of [0, 1]) {
    g.random = () => rolls[which]
    p.phone = { state: 'text', due: g.now + 15000, cycle: 68000, message: 0 }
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

function callGame() {
  const a = setup()
  a.t.party.end(true)
  a.t.step('return', 240000)
  Object.assign(a.p, { x: 50, z: -33, seat: -1, stamp: 0 })
  const turn = (good = true) => {
    const r = a.p.phone!.talk!.ring!
    const id = ringInput(r)
    a.step((good ? r.center : r.start + 245) - a.g.now)
    a.press(1, id)
    expect(a.p.phone?.talk?.ring).toBeDefined()
    a.press(0, id)
    expect(a.p.phone?.talk?.ring).toBeUndefined()
    a.step(a.p.phone!.due - a.g.now + 40)
    a.press(0, id)
  }
  return { ...a, turn }
}
it('listens, slips, hears rising concern and can redeem the call with a timed answer', () => {
  const { p, press, turn, step, g } = callGame()
  press(0, 'callback')
  const r = p.phone?.talk?.ring!
  expect(r.need).toBe(1)
  press(0, ringInput(r))
  expect(p.phone?.talk?.misses).toBe(0)
  turn(false)
  expect(p.phone?.talk?.line).toBe('worried')
  expect(concern(p.phone!, g.now)).toBeGreaterThan(50)
  turn()
  expect(p.phone?.talk?.line).toBe('relieved')
  step(2600)
  expect(p.phone?.state).toBe('quiet')
  expect(p.phone?.reply).toBe(3)
})
it('scales timing and length with alcohol, mushrooms, and hiding during a raid', () => {
  const sample = (units: number, spores: number, hide = false) => {
    const { p, t, w, press } = callGame()
    p.buzz = { units, spores }
    if (hide) {
      t.raid.begin()
      w.raid!.hiding = { 0: { inside: true } } as any
    }
    press(0, 'callback')
    return p.phone!.talk!
  }
  const clean = sample(0, 0),
    beer = sample(2, 0),
    drunk = sample(8, 0),
    trip = sample(8, 6),
    secret = sample(0, 0, true)
  for (const harder of [beer, drunk, trip, secret]) {
    expect(harder.ring!.need).toBeGreaterThan(clean.ring!.need)
    expect(harder.ring!.half).toBeLessThan(clean.ring!.half)
  }
  expect(drunk.ring!.need).toBeGreaterThan(beer.ring!.need)
  expect(trip.ring!.half).toBeLessThan(drunk.ring!.half)
  expect(secret.line).toBe('whisper')
})
it('two failed replies cause a visit, not a raid. Timed activities pause shopping', () => {
  const { p, press, turn, step, w, g, t } = callGame()
  press(0, 'callback')
  turn(false)
  turn(false)
  expect(p.phone?.state).toBe('seeking')
  expect(p.phone!.due - g.now).toBeCloseTo(120000, -2)
  expect(w.raid).toBeUndefined()
  t.step('race', 120000)
  const before = p.phone!.due - g.now
  step(40)
  expect(p.phone!.due - g.now).toBe(before)
})
it.each(['flowers', 'chocolate'])('requires proximity to buy %s, then a deliberate handoff', async (gift) => {
  const { shops } = await import('../shared/gifts')
  const { p, press, step, w, g } = callGame()
  const shop = shops.find((q) => q.gift === gift)!
  Object.assign(p.phone!, { state: 'seeking', due: g.now + 5000 })
  Object.assign(p, { x: 1, z: 1 })
  press(0, 'buy:' + gift)
  expect(p.gift).toBeUndefined()
  Object.assign(p, { x: shop.x, z: shop.z })
  expect(action(w, 0, g.s)?.id).toBe('buy:' + gift)
  press(0, 'buy:' + gift)
  expect(p.gift).toBe(gift)
  press(0, 'give')
  expect(p.gift).toBe(gift)
  step(5050)
  expect(p.phone?.state).toBe('visit')
  step(3100)
  expect(action(w, 0, g.s)?.id).toBe('give')
  press(0, 'give')
  expect(p.gift).toBeUndefined()
  expect(p.phone?.state).toBe('thanks')
  step(3700)
  expect(p.phone?.state).toBe('quiet')
  expect(g.s.players[0].caught).toBe('')
})
it('takes only the unprepared driver home and leaves a working car and no prisoner', async () => {
  const { p, w, g, t, step } = callGame()
  t.step('road')
  Object.assign(w.van, { x: 65, z: -34, speed: 0 })
  w.people.forEach((q, i) => (q.seat = i))
  Object.assign(p.phone!, { state: 'seeking', due: g.now + 10 })
  step(15000)
  expect(g.s.players[0].sentHome).toBe(true)
  expect(w.people[1].seat).toBe(0)
  expect(g.s.players.filter((a) => a.caught)).toHaveLength(1)
  expect(w.raid).toBeUndefined()
})

it('finishes the entire handoff window before the home line and never lets a late gift reverse it', () => {
  const { p, step, g, press } = callGame()
  p.gift = 'flowers'
  Object.assign(p.phone!, { state: 'seeking', due: g.now + 10 })
  step(12700)
  expect(p.phone?.state).toBe('home')
  expect(g.s.players[0].sentHome).toBeUndefined()
  press(0, 'give')
  step(2100)
  expect(g.s.players[0].sentHome).toBe(true)
})
it('a second struggle suspends phone timing, then resumes without an automatic slip', () => {
  const { p, press, t, step, g } = callGame()
  press(0, 'callback')
  const start = p.phone!.talk!.ring!.center - g.now
  t.rings.start(0, 'swat', 0.2)
  step(800)
  expect(p.phone?.talk?.paused).toBe(true)
  expect(p.phone!.talk!.ring!.center - g.now).toBe(start)
  t.rings.cancel(0)
  step(40)
  expect(p.phone!.talk!.misses).toBe(0)
  expect(p.phone!.talk!.paused).toBe(false)
})
it('all crew members, including both relays, and all four partners have distinct pitches per game', async () => {
  const { voicePitch } = await import('../shared/dialogue')
  for (const seed of [0, 19, 0xffffffff]) {
    expect(new Set(names.map((_, i) => voicePitch(i, seed, false))).size).toBe(6)
    expect(new Set([0, 1, 2, 5].map((i) => voicePitch(i, seed, true))).size).toBe(4)
  }
})
it('requires a stop on foot for every shop, with clear approach space for all 38 counters', async () => {
  const { shops } = await import('../shared/gifts')
  const { canWalk } = await import('../shared/sim')
  const { p, w, g, press } = callGame()
  expect(shops.length).toBe(38)
  for (const shop of shops) {
    Object.assign(p, { x: shop.x, z: shop.z - 1, seat: 0 })
    press(0, 'buy:' + shop.gift)
    expect(p.gift).toBeUndefined()
    p.seat = -1
    expect(canWalk(p, w.van, w, true)).toBe(true)
    expect(action(w, 0, g.s)?.id).toBe('buy:' + shop.gift)
  }
})

it('never routes a jail interaction to a paused conversation', async () => {
  const { controlRing } = await import('../shared/struggle')
  const { press, p, w } = callGame()
  press(0, 'callback')
  expect(controlRing(w, 0)?.kind).toBe('talk')
  w.jail = { started: 1 } as NonNullable<typeof w.jail>
  expect(controlRing(w, 0)).toBeUndefined()
  expect(p.phone?.talk?.ring).toBeDefined()
})
