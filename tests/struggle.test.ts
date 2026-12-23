import { it, expect } from 'vitest'
import { Game } from '../server/game'
import { names } from '../shared/data'
import { atPlaza } from './plaza'

function setup(seats = [0, 1, 5]) {
  const g = new Game(123)
  for (const id of seats) g.join(names[id], names[id])
  g.input(names[5], { type: 'claim', value: names[5] })
  g.setup()
  g.open()
  const t = g.street!,
    w = t.w
  atPlaza(t)
  let seq = 0
  function use(i: number, use: string, hold = false, at = g.now) {
    g.input(names[i], {
      type: 'control',
      epoch: g.s.epoch,
      at,
      value: { seq: ++seq, go: 0, steer: 0, yaw: 0, pitch: 0, use, hold },
    })
  }
  function tick(ms: number, held = false) {
    const until = g.now + ms
    while (g.now < until) {
      if (held) use(0, '', true)
      g.advance(Math.min(g.now + 40, until))
    }
  }
  function hit(i: number) {
    const r = w.people[i].ring!
    tick(r.center - g.now, true)
    use(i, 'ring:' + r.id + ':' + r.turn)
    tick(40, true)
  }
  return { g, w, t, use, tick, hit }
}
it('requires a timed tap from Vince, shrinks with helpers, and rejects duplicate or early taps', () => {
  const { t, w, tick, use, hit } = setup()
  const [a, b, , , , v] = w.people
  Object.assign(a, { x: v.x, z: v.z + 1, yaw: 0 })
  Object.assign(b, { x: v.x + 0.4, z: v.z + 1, yaw: 0 })
  t.party.grab(0)
  expect(v.ring?.kind).toBe('vince')
  const width = v.ring!.half
  use(1, 'help', true)
  tick(155, true)
  expect(v.ring!.half).toBeLessThan(width)
  const stale = 'ring:' + v.ring!.id + ':' + v.ring!.turn
  use(5, stale)
  use(5, stale)
  expect(v.ring?.misses).toBe(1)
  hit(5)
  hit(5)
  expect(v.escapes).toBe(1)
  expect(v.ring).toBeUndefined()
  tick(2100)
  t.party.grab(0)
  expect(v.ring!.half).toBeLessThan(width)
})
it('holds SWAT custody pending, rewards an escape with heat and makes a second arrest harder', () => {
  const { t, w, g, tick, hit } = setup()
  t.raid.begin()
  const p = w.people[0]
  t.raid.capture(0, 'road')
  expect(p.ring?.kind).toBe('swat')
  const half = p.ring!.half
  const sus = g.s.sus
  hit(0)
  hit(0)
  hit(0)
  expect(p.ring).toBeUndefined()
  expect(g.s.players[0].caught).toBeFalsy()
  expect(g.s.sus).toBeGreaterThan(sus)
  expect(p.visibility).toBeGreaterThan(0)
  t.raid.capture(0, 'road')
  expect(p.ring!.half).toBeLessThan(half)
  tick(4700)
  expect(g.s.players[0].caught).toBe('road')
})
it.each([-1, 1, 5])('keeps six simultaneous SWAT rings separate when seat %i skips its taps', (skip) => {
  const { t, w, g, tick, use } = setup([0, 1, 2, 3, 4, 5])
  t.raid.begin()
  w.people.forEach((_, i) => t.raid.capture(i, 'road'))
  expect(new Set(w.people.map((p) => p.ring?.id)).size).toBe(6)
  // Each connection has its own delay. A repeated tap arriving after the
  // next sweep is visible must stay attached to the previous sweep.
  const delays = [0, 35, 67, 99, 140, 180]
  const taps = new Set<string>()
  for (let step = 0; step < 140; ++step) {
    tick(40)
    w.people.forEach((p, i) => {
      const r = p.ring
      if (!r || i === skip || g.now < r.center + delays[i]) return
      const cmd = 'ring:' + r.id + ':' + r.turn
      const at = r.center
      use(i, cmd, false, at)
      use(i, cmd, false, at)
      taps.add(cmd)
    })
  }
  expect(taps.size).toBe((skip < 0 ? 6 : 5) * 3)
  for (const [i, p] of w.people.entries()) {
    expect(p.ring).toBeUndefined()
    expect(g.s.players[i].caught === 'road').toBe(i === skip)
    if (i !== skip) expect(p.visibility).toBeGreaterThanOrEqual(2)
  }
})

it('reads queued presses for the interrupted sweep before counting misses after a host stall', () => {
  const { t, w, g, tick, use } = setup([0, 1, 2, 3, 4, 5])
  t.raid.begin()
  w.people.forEach((_, i) => t.raid.capture(i, 'road'))
  const assigned = w.people.map(p => ({ ...p.ring! }))
  tick(Math.min(...assigned.map(a => a.center)) - 200)
  t.rings.beforeFrame(g.now + 1512)
  tick(1512)
  for (const [i, r] of assigned.entries()) {
    expect(w.people[i].ring?.turn).toBe(0)
    if (i === 4) continue
    const cmd = 'ring:' + r.id + ':0'
    use(i, cmd, false, i === 3 ? r.center + r.half + 1 : r.center)
    use(i, cmd, false, r.center)
    expect(w.people[i].ring?.turn).toBe(1)
    expect(w.people[i].ring?.hits).toBe(i === 3 ? 0 : 1)
  }
  tick(300)
  expect(w.people[4].ring?.misses).toBe(1)
  use(4, 'ring:' + assigned[4].id + ':0', false, assigned[4].center)
  expect(w.people[4].ring?.hits).toBe(0)
})
it('protects a spoken reply in transit and never grants an automatic hit', () => {
  const { t, w, g, tick, use } = setup()
  tick(40)
  const p = w.people[0]
  Object.assign(p.phone!, {state: 'call', due: g.now + 3000})
  use(0, 'answer')
  const r = p.phone!.talk!.ring!
  tick(r.center - g.now - 250)
  t.rings.beforeFrame(g.now + 1480)
  tick(1480)
  expect(p.phone?.talk?.hits).toBe(0)
  expect(p.phone?.talk?.misses).toBe(0)
  use(0, 'say:' + r.id + ':' + r.turn, false, r.center + r.half - 1)
  expect(p.phone?.talk?.hits).toBe(1)
})
it('keeps old commands expired without a real host delay', () => {
  const { t, w, g, tick, use } = setup()
  t.raid.begin()
  t.raid.capture(0, 'road')
  const r = { ...w.people[0].ring! }
  while (g.now < r.center + r.half + 220) {
    t.rings.beforeFrame(g.now + 40)
    tick(40)
  }
  use(0, 'ring:' + r.id + ':0', false, r.center)
  expect(w.people[0].ring?.hits).toBe(0)
  expect(w.people[0].ring?.misses).toBe(1)
})
it('re-presents a target when frame receipts drop out across the entire green zone, at most twice', () => {
  const { t, w, g, tick, use } = setup()
  t.raid.begin()
  t.raid.capture(0, 'road')
  const r = w.people[0].ring!
  const original = { ...r }
  for (let n = 0; n < 2; ++n) {
    t.rings.received(0)
    tick(r.center + r.half + 230 - g.now)
    expect(r.last).toBe('retry')
    expect(r.hits + r.misses).toBe(0)
    expect(r.turn).toBe(n + 1)
    expect(r.half).toBe(original.half)
  }
  use(0, 'ring:' + r.id + ':0', false, original.center)
  expect(r.hits).toBe(0)
  tick(4000)
  expect(g.s.players[0].caught).toBe('road')
})

it('counts misses normally on a healthy link and never replays a mistimed tap', () => {
  const { t, w, g, tick, use } = setup()
  t.raid.begin()
  t.raid.capture(0, 'road')
  const r = w.people[0].ring!
  t.rings.received(0)
  tick(r.center - g.now)
  t.rings.received(0)
  tick(r.half + 230)
  expect(r.misses).toBe(1)
  tick(310)
  use(0, 'ring:' + r.id + ':' + r.turn)
  tick(80)
  expect(g.s.players[0].caught).toBe('road')
})

it('accepts a queued hit after consecutive blocked ticks before they overtake each other', () => {
  const { t, w, g, tick, use } = setup()
  t.raid.begin()
  t.raid.capture(0, 'road')
  const r = w.people[0].ring!
  t.rings.received(0)
  const center = r.center
  tick(center - 120 - g.now)
  for (const delta of [800, 470, 390]) {
    t.rings.beforeFrame(g.now + delta)
    tick(delta)
  }
  use(0, 'ring:' + r.id + ':0', false, center + 16)
  expect(r.hits).toBe(1)
  expect(r.misses).toBe(0)
})

it('takes only an active unnamed NPC, preserves host and reconnect, rejects competing claims', () => {
  const { t, w, g } = setup()
  t.outing.lose(0, 'SWAT')
  t.outing.lose(5, 'SWAT')
  g.drop(names[1])
  function take(i: number, k: number) {
    g.input(names[i], { type: 'standin', value: names[k], epoch: g.s.epoch })
  }
  take(0, 1)
  expect(g.seat(names[0])?.id).toBe(names[0])
  take(0, 2)
  take(5, 2)
  take(0, 3)
  expect(g.seat(names[0])?.id).toBe(names[2])
  expect(g.s.host).toBe(names[2])
  expect(g.s.players[0].caught).toBe('SWAT')
  expect(g.seat(names[5])?.id).toBe(names[5])
  expect(w.people[2].arrestedAt).toBeUndefined()
  g.drop(names[0])
  expect(g.join(names[0], 'back')).toBe(names[2])
})

it('pauses the remaining head start during a raid and accepts a held grab when it expires', () => {
  const { t, w, tick, g } = setup()
  const v = w.people[5]
  Object.assign(w.people[0], { x: v.x, z: v.z + 1, yaw: 0 })
  t.party.grab(0)
  t.party.escape()
  tick(520, true)
  const left = w.chase!.immune - g.now
  expect(left).toBe(1480)
  t.raid.begin()
  tick(2200)
  t.raid.finish()
  tick(w.limit - g.now + 40, true)
  expect(w.step).toBe('meet')
  const remaining = w.chase!.immune - g.now
  expect(remaining).toBeGreaterThanOrEqual(left - 80)
  expect(remaining).toBeLessThanOrEqual(left)
  tick(remaining - 10, true)
  expect(w.chase?.holder).toBe(-1)
  tick(80, true)
  expect(w.chase?.holder).toBe(0)
  expect(w.people[5].ring?.kind).toBe('vince')
})

it('preserves progress and gives Vince a fresh input window when a raid interrupts his second sweep', () => {
  const { t, w, tick, hit, g } = setup()
  const v = w.people[5]
  Object.assign(w.people[0], { x: v.x, z: v.z + 1, yaw: 0 })
  t.party.grab(0)
  hit(5)
  t.raid.begin()
  expect(v.ring).toBeUndefined()
  t.raid.finish()
  tick(w.limit - g.now + 40, true)
  expect(v.ring?.hits).toBe(1)
  expect(v.ring!.center - g.now).toBeGreaterThan(500)
  hit(5)
  expect(v.escapes).toBe(1)
})
it('settles a completed Vince check even if an arrest begins on the same frame', () => {
  const { t, w, tick, hit, g, use } = setup()
  const v = w.people[5]
  Object.assign(w.people[0], { x: v.x, z: v.z + 1, yaw: 0 })
  t.party.grab(0)
  hit(5)
  const r = v.ring!
  tick(r.center - g.now, true)
  use(5, 'ring:' + r.id + ':' + r.turn)
  t.raid.begin()
  t.raid.capture(5, 'SWAT')
  hit(5)
  hit(5)
  hit(5)
  t.raid.finish()
  tick(w.limit - g.now + 40, true)
  expect(v.escapes).toBe(1)
  expect(w.chase?.holder).toBe(-1)
})
it('allows a call to be answered without using a sweep', () => {
  const { t, w, tick, g, use } = setup()
  tick(50)
  const p = w.people[0]
  t.raid.begin()
  t.raid.capture(0, 'SWAT')
  Object.assign(p.phone!, { state: 'call', due: g.now + 300 })
  use(0, 'answer')
  expect(p.phone?.state).toBe('talking')
  expect(p.ring?.misses).toBe(0)
})
it.each(['vince', 'revive', 'swat', 'wrestle', 'phantom'] as const)(
  '%s windows shrink for both beer and mushrooms',
  (kind) => {
    const { t, w } = setup()
    const p = w.people[0]
    t.rings.start(0, kind, 0.6)
    const baseline = p.ring!.half
    p.buzz = { units: 2, spores: 0 }
    t.rings.start(0, kind, 0.6)
    expect(p.ring!.half).toBeLessThan(baseline)
    const beer = p.ring!.half
    p.buzz = { units: 6, spores: 6 }
    t.rings.start(0, kind, 0.6)
    expect(p.ring!.half).toBeLessThan(beer)
  },
)
