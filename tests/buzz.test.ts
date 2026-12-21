import { expect, it } from 'vitest'
import { Game } from '../server/game'
import { reply } from '../server/phone'
import { names } from '../shared/data'
import { snackMargin } from '../shared/activities'
import { action, dist, toward } from '../shared/sim'
import { ringInput } from '../shared/struggle'
import { imaginedRaid, perceivedProp, intox } from '../shared/buzz'
import { doorway, enterMs, landmarks } from '../shared/hiding'
import { visibility } from '../shared/loadout'
import { atPlaza } from './plaza'

function start() {
  const g = new Game(77)
  for (const name of names) g.join(name, name)
  g.setup()
  g.open()
  const t = g.street!
  atPlaza(t)
  t.party.end(true)
  const w = t.w,
    p = w.people[0]
  function drink(id: number) {
    p.itemAt = 0
    w.loot.push({ x: p.x, z: p.z, id, who: 0 })
    p.held = id
    t.party.consume(0)
    expect(p.held).toBe(-1)
  }
  function advance(ms: number) {
    for (let k = 0; k < ms; k += 40) g.advance(g.now + Math.min(ms - k, 40))
  }
  function mushroom(outcome: number, vision: number) {
    const random = g.random,
      draws = [(outcome + 0.5) / 6, (vision + 0.5) / 3]
    g.random = () => draws.shift() ?? random()
    try {
      drink(31)
    } finally {
      g.random = random
    }
  }
  return { g, t, w, p, drink, advance, mushroom }
}

it('beer relieves group suspicion while making snacks progressively harder, at two waters per beer', () => {
  const { g, p, drink } = start()
  g.s.sus = 65
  const margin = () => snackMargin(p, g.now)
  const clean = margin()
  drink(30)
  expect(g.s.sus).toBe(61)
  const first = margin()
  expect(first).toBeLessThan(clean)
  drink(30)
  expect(margin()).toBeLessThan(first)
  drink(32)
  expect(margin()).toBeLessThan(first)
  drink(32)
  expect(margin()).toBe(first)
  drink(32)
  expect(margin()).toBeLessThan(clean)
  drink(32)
  expect(margin()).toBe(clean)
})

it('one active human adds one per three seconds, drinks slow the clock and water restores full speed', () => {
  const { g, t, drink } = start()
  for (const id of names.slice(1)) g.drop(id)
  const tick = (seconds: number) => {
    for (let n = 0; n < seconds * 10; n++) {
      g.now += 100
      t.buzz.tick(0.1)
    }
  }
  tick(60)
  expect(g.s.sus).toBe(20)
  drink(30)
  expect(g.s.sus).toBe(16)
  tick(30)
  const slowed = g.s.sus - 16
  expect(slowed).toBeGreaterThan(0)
  expect(slowed).toBeLessThan(10)
  drink(32)
  drink(32)
  tick(60)
  expect(g.s.sus).toBe(36 + slowed)
})

it('a blackout sabotages movement, rejects commands, and repeatedly caps group suspicion', () => {
  const { g, w, p, t, drink, advance } = start()
  for (let j = 0; j < 7; j++) drink(30)
  const from = { ...p }
  expect(g.s.sus).toBe(100)
  t.control(g.s.players[0], {
    type: 'control',
    epoch: g.s.epoch,
    value: { seq: 1, go: 0, steer: 0, brake: true, pitch: 0, yaw: 0, use: 'prone' },
  })
  g.log('quiet', -40)
  advance(400)
  expect(p.stance).not.toBe('prone')
  expect(g.s.sus).toBe(100)
  expect(dist(p, from)).toBeGreaterThan(0.05)
  expect(w.disco).toBeGreaterThan(0)
  g.now += 15000
  t.buzz.tick(0.04)
  expect(intox(p)).toBeLessThan(1)
  for (let j = 0; j < 13; j++) drink(32)
  expect(intox(p)).toBeGreaterThan(0)
  drink(32)
  expect(intox(p)).toBe(0)
})

it('texts take extra presses when buzzed but picking up still takes one press', () => {
  const { g, t, p, drink } = start()
  drink(30)
  for (const [state, act] of [
    ['text', 'text0'],
    ['call', 'answer'],
  ] as const) {
    const due = g.now + 3000
    p.phone = { state, cycle: 70000, due, message: 1 }
    reply(t, 0, act)
    if (state === 'call') {
      expect(p.phone.state).toBe('talking')
      expect(p.phone.talk?.ring?.need).toBeGreaterThan(1)
      continue
    }
    expect(p.phone.state).toBe(state)
    expect(p.phone.due).toBe(due)
    g.now += 200
    reply(t, 0, act)
    expect(p.phone.state).toBe('quiet')
  }
})

it('each mushroom needs six waters, while one pill clears mixed intoxication', () => {
  const { g, p, drink } = start()
  const baseline = snackMargin(p, g.now)
  drink(31)
  for (let n = 1; n < 6; n++) {
    drink(32)
    expect(snackMargin(p, g.now)).toBeLessThan(baseline)
  }
  drink(32)
  expect(snackMargin(p, g.now)).toBe(baseline)
  drink(30)
  drink(31)
  drink(35)
  expect(snackMargin(p, g.now)).toBe(baseline)
  expect(p.sway || 0).toBe(0)
})

it('shrooms roll real group outcomes separately from the local prop disguise', () => {
  const { g, p, w, mushroom } = start()
  g.s.sus = 83
  mushroom(0, 2)
  expect(g.s.sus).toBe(58)
  expect(perceivedProp(p, 30)).not.toBe(30)
  expect(perceivedProp(w.people[1], 30)).toBe(30)
  expect(w.loot.some((l) => l.id === 30)).toBe(true)
  expect(w.raid).toBeUndefined()
})
it('visibility can vanish for all players and SWAT can depart early', () => {
  const { g, p, w, t, mushroom, advance } = start()
  p.visibility = 5
  t.raid.begin()
  expect(w.raid).toBeDefined()
  mushroom(1, 0)
  expect(visibility(g.s, 0)).toBe(0)
  expect(w.zone).toBe(3)
  advance(w.limit - g.now + 40)
  expect(w.raid).toBeUndefined()
  expect(p.buzz?.spores).toBe(6)
})
it('panic calls the real squad and a frozen player cannot walk', () => {
  const first = start()
  first.mushroom(3, 0)
  expect(first.w.raid).toBeDefined()
  const { p, t, mushroom, advance } = start()
  mushroom(4, 0)
  const from = { ...p }
  t.walk(p, 1, 0, 0.2)
  expect(dist(p, from)).toBe(0)
  advance(8500)
  t.walk(p, 1, 0, 0.2)
  expect(dist(p, from)).toBeGreaterThan(0.1)
})
it.each([
  [2, 1],
  [5, -1],
])('roll %i banks a meaningful signed advantage for an upcoming contest', (roll, sign) => {
  const { g, w, p, t, mushroom } = start()
  mushroom(roll, 0)
  w.stop = w.trip = 2
  t.outing.arrive()
  w.people.forEach((q) => (q.inside = true))
  t.outing.after()
  expect(g.s.players[0].score * sign).toBeGreaterThanOrEqual(3)
  expect(g.s.players[1].score).toBe(0)
  expect(p.buzz?.gameEdge).toBeFalsy()
})
it('a hallucinated casualty can be revived privately using two real ring hits', () => {
  const { g, w, p, t, mushroom, advance } = start()
  mushroom(0, 1)
  advance(400)
  expect(p.buzz?.phantom).toBeDefined()
  p.yaw = toward(p, p.buzz!.phantom!)
  expect(action(w, 0, g.s)?.id).toBe('phantom')
  expect(action(w, 1, g.s)?.id).not.toBe('phantom')
  t.control(g.s.players[0], {
    type: 'control',
    epoch: g.s.epoch,
    value: { seq: 1, go: 0, steer: 0, pitch: -0.2, yaw: p.yaw, use: 'phantom' },
  })
  for (let j = 0; j < 2; j++) {
    const ring = p.ring!
    expect(ring.kind).toBe('phantom')
    advance(ring.center - g.now)
    t.rings.tap(0, ringInput(ring))
  }
  advance(50)
  expect(p.buzz?.phantom?.revived).toBeGreaterThan(0)
  expect(w.incident).toBeUndefined()
})

it('only the local trip sees the helicopter and deployment, never replacing a real raid', () => {
  const { w, t, mushroom, advance } = start()
  mushroom(0, 0)
  advance(40)
  const entry = imaginedRaid(w, 0, 2000)
  expect(entry.raid?.mode).toBe('helicopter')
  expect(entry.raid!.officers.every((o) => !o.deployed)).toBe(true)
  expect(imaginedRaid(w, 0, 10500).raid!.officers.every((o) => o.deployed)).toBe(true)
  expect(imaginedRaid(w, 1, 9000)).toBe(w)
  expect(w.raid).toBeUndefined()
  t.raid.begin()
  expect(imaginedRaid(w, 0, 10500)).toBe(w)
})

function searching(kind: 'Closet' | 'Dumpster') {
  const game = start()
  const { g, w, t } = game
  const spot = landmarks().find((c) => c.kind === kind)!
  if (kind === 'Closet') {
    w.stop = w.trip = 1
    t.step('activity', 45000)
  }
  const move = (i: number) => Object.assign(w.people[i], doorway(spot), { stamp: 0 })
  move(0)
  move(1)
  g.now = 1200
  g.random = () => 0
  const use = (i: number, use = 'search') =>
    g.input(names[i], {
      type: 'control',
      epoch: g.s.epoch,
      value: { seq: t.pads[i].seq + 1, go: 0, steer: 0, pitch: 0, yaw: toward(w.people[i], spot), use },
    })
  return { ...game, use, spot, move }
}

it.each(['Closet', 'Dumpster'] as const)(
  'lets a player search a %s before any raid, then use the pill',
  (kind) => {
    const { g, w, p, drink, use } = searching(kind)
    drink(30)
    g.now += 700
    expect(intox(p)).toBeGreaterThan(0)
    expect(w.raid).toBeUndefined()
    expect(w.loot.some((l) => l.id === 35)).toBe(false)
    use(0)
    expect(p.held).toBe(35)
    expect(w.loot.filter((l) => l.id === 35 && l.who === 0)).toHaveLength(1)
    use(0, 'item')
    expect(intox(p)).toBe(0)
    expect(p.held).toBe(-1)
    use(1)
    expect(w.people[1].held).toBe(-1)
    expect(w.loot.filter((l) => l.id === 35)).toHaveLength(1)
  },
)

it('keeps an empty search empty for the crew and lets a different spot contain a pill', () => {
  const { g, w, p, use } = searching('Dumpster')
  g.random = () => 0.125
  use(0)
  expect(p.held).toBe(-1)
  expect(p.flair ?? '').toMatch(/empty/i)
  g.random = () => 0
  use(1)
  expect(w.people[1].held).toBe(-1)
  Object.assign(p, doorway(landmarks().find((c) => c.kind === 'Closet')!))
  use(0)
  expect(p.held).toBe(35)
})

it('leaves the pill for another player when the searcher is carrying an item', () => {
  const { g, w, p, use } = searching('Closet')
  w.loot.push({ x: p.x, z: p.z, who: 0, id: 32 })
  p.held = 32
  use(0)
  expect(p.held).toBe(32)
  expect(p.flair ?? '').toMatch(/pill/i)
  g.random = () => 0.99
  use(1)
  use(0, 'drop')
  use(0)
  expect(p.held).toBe(-1)
  expect(w.people[1].held).toBe(35)
  expect(w.loot.filter((l) => l.id === 35)).toHaveLength(1)
})

it('rejects searches at a distance, in a vehicle and beside a recycling bin without spending the roll', () => {
  const { p, move, use } = searching('Dumpster')
  p.x += 9
  use(0)
  expect(p.held).toBe(-1)
  move(0)
  p.seat = 0
  use(0)
  expect(p.held).toBe(-1)
  p.seat = -1
  Object.assign(p, doorway(landmarks().find((c) => c.kind === 'Recycling bin')!))
  use(0)
  expect(p.held).toBe(-1)
  move(0)
  use(0)
  expect(p.held).toBe(35)
})

it.each(['Closet', 'Dumpster'] as const)(
  'hiding in a %s does not roll loot until the occupant searches',
  (kind) => {
    const { g, t, w, p, use, spot, move } = searching(kind)
    t.raid.begin()
    move(0)
    move(1)
    expect(action(w, 0, g.s)?.id).toBe('shelter')
    use(0, 'shelter')
    expect(w.raid!.hiding?.[0]?.inside).toBe(true)
    use(0)
    expect(p.held).toBe(-1)
    g.now += enterMs + 10
    t.buzz.tick(0.04)
    expect(p.held).toBe(-1)
    use(1)
    expect(w.people[1].held).toBe(-1)
    use(0)
    expect(p.held).toBe(35)
    expect(w.raid!.hiding?.[0]?.spot).toEqual(spot)
    use(0, 'shelter')
    expect(w.raid!.hiding?.[0]?.exit).toBe(g.now)
  },
)

it('impairment scales driving response and walking pace without affecting a sober teammate', () => {
  const { t, w, p, drink } = start()
  const pad = () => ({ seq: 1, go: 1, steer: 1, yaw: 0, pitch: 0 })
  const sober = pad()
  t.buzz.control(1, sober)
  const from = { ...p }
  t.walk(p, 1, 0, 0.2)
  const before = dist(p, from)
  Object.assign(p, from)
  drink(30)
  t.walk(p, 1, 0, 0.2)
  expect(dist(p, from)).toBeLessThan(before)
  p.seat = 0
  const first = pad()
  t.buzz.control(0, first)
  expect(first.steer).toBeLessThan(sober.steer)
  drink(30)
  const second = pad()
  t.buzz.control(0, second)
  expect(second.steer).toBeLessThan(first.steer)
  expect(second.go).toBeLessThan(first.go)
  expect(w.people[1].buzz).toBeUndefined()
})

it('mixed intake does not erase gear bonuses or another active struggle', () => {
  const { g, w, p, t, mushroom, drink, advance } = start()
  t.party.bonus(p, 30)
  t.party.mask(p, 15)
  drink(30)
  mushroom(0, 1)
  advance(400)
  p.yaw = toward(p, p.buzz!.phantom!)
  t.control(g.s.players[0], {
    type: 'control',
    epoch: g.s.epoch,
    value: { seq: 1, go: 0, steer: 0, pitch: -0.2, yaw: p.yaw, use: 'phantom' },
  })
  expect(p.ring?.kind).toBe('phantom')
  t.raid.begin()
  t.raid.capture(0, 'Search')
  advance(40)
  expect(p.ring?.kind).toBe('swat')
  for (let j = 0; j < 6; j++) drink(32)
  expect(intox(p)).toBeCloseTo(1 / 7)
  expect(p.buzz?.vision).toBeUndefined()
  expect(p.ring?.kind).toBe('swat')
  expect(p.boostUntil).toBeGreaterThan(g.now)
  expect(p.hiddenUntil).toBeGreaterThan(g.now)
})
