import { expect, it, vi } from 'vitest'
import { unpack } from '../server/supplies'
import { Game } from '../server/game'
import { names } from '../shared/data'
import { visibility, visibilityMax, detectionFactor } from '../shared/loadout'
import { susRate, intox, buzzReading } from '../shared/buzz'
import { atPlaza } from './plaza'

function room(n = 1) {
  const g = new Game(77)
  for (const name of names.slice(0, n)) g.join(name, name)
  g.setup()
  g.open()
  const t = g.street!,
    w = t.w,
    s = g.s
  atPlaza(t)
  t.party.end(true)
  s.sus = 0
  s.ride = s.outfit = 0
  const item = (i: number, id: number) => {
    const p = w.people[i]
    p.itemAt = 0
    p.held = id
    w.loot.push({ who: i, id, x: p.x, z: p.z })
    t.party.consume(i)
  }
  function tick(ms: number, frame = 40) {
    while (ms > 0) {
      const d = Math.min(frame, ms)
      g.now += d
      t.buzz.tick(d / 1000)
      ms -= d
    }
  }
  return { g, s, w, t, tick, item, p: w.people[0] }
}
it.each([1, 2, 6])('adds exactly one every three seconds sober with %i humans and no log spam', (n) => {
  const { g, s, tick } = room(n)
  g.log('Keep me')
  tick(2999, 17)
  expect(s.sus).toBe(0)
  tick(1)
  expect(s.sus).toBe(1)
  tick(47999, 83)
  expect(s.sus).toBe(16)
  expect(s.logs).toContain('Keep me')
  tick(597000, 70)
  expect(s.sus).toBe(100)
  g.log('cool off', -8)
  tick(900)
  expect(s.sus).toBe(92)
})
it.each([1, 2, 6])(
  'one drinker gets progressively larger jumps through six beers in a %i-person lobby',
  (n) => {
    const { s, p, item } = room(n)
    const expected = [3, 3.6, 4.5, 5.7, 7.2, 9, 11.4]
    for (let i = 1; i <= 6; i++) {
      item(0, 30)
      expect(p.buzz?.blackout).toBeUndefined()
      expect(1 / susRate(s)).toBeCloseTo(expected[i], 9)
      expect(intox(p)).toBeCloseTo(i / 7)
    }
    item(0, 30)
    expect(p.buzz?.blackout).toBeDefined()
    expect(s.sus).toBe(100)
    expect(s.world?.message).toContain('blacked out')
  },
)
it('stacks active drinkers without diluting them with sober players or charging bots', () => {
  const { s, w, p, item, tick, g } = room(3)
  tick(2400)
  item(0, 30)
  tick(720)
  expect(s.sus).toBe(1)
  item(1, 30)
  expect(1 / susRate(s)).toBeCloseTo(4.2)
  item(0, 30)
  expect(1 / susRate(s)).toBeCloseTo(5.1)
  g.drop(names[2])
  expect(1 / susRate(s)).toBeCloseTo(5.1)
  s.players[1].caught = 'Jail'
  expect(1 / susRate(s)).toBeCloseTo(4.5)
  s.players[1].caught = ''
  g.drop(names[1])
  expect(1 / susRate(s)).toBeCloseTo(4.5)
  p.buzz = undefined
  w.people[3].buzz = { units: 8, spores: 0 }
  expect(susRate(s)).toBe(1 / 3)
})
it('keeps all six drinkers useful with diminishing team returns near eighteen seconds', () => {
  const { s, item } = room(6)
  let last = 3
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 6; j++) {
      item(i, 30)
      const interval = 1 / susRate(s)
      expect(interval).toBeGreaterThan(last)
      expect(interval).toBeLessThan(18)
      last = interval
    }
  }
  expect(last).toBeGreaterThan(15)
})
it('water removes half a beer of the current bonus without leaking a late beer count', () => {
  const { s, item, p } = room()
  for (let i = 0; i < 6; i++) item(0, 30)
  item(0, 32)
  expect(1 / susRate(s)).toBeCloseTo(10.2)
  expect(p.flair).not.toMatch(/\d/)
  item(0, 32)
  expect(1 / susRate(s)).toBeCloseTo(9)
  item(0, 30)
  expect(p.buzz?.blackout).toBeUndefined()
  item(0, 35)
  expect(susRate(s)).toBe(1 / 3)
})
it('the personal estimate drifts with overlapping ranges while true impairment stays stable', () => {
  const { item, p, s } = room()
  const spreads: number[] = []
  for (let i = 1; i <= 6; i++) {
    item(0, 30)
    const before = susRate(s)
    const readings = Array.from({ length: 120 }, (_, k) => buzzReading(p, k * 250, 0))
    const low = Math.min(...readings),
      high = Math.max(...readings)
    if (i < 3) expect(low).toBe(high)
    else {
      expect(low).toBeLessThan((100 * i) / 7)
      expect(high).toBeGreaterThan((100 * i) / 7)
      if (i >= 5) expect(low).toBeLessThan((100 * (i - 1)) / 7)
      expect(high).toBeLessThan(100)
      expect(high - low).toBeGreaterThan(spreads.at(-1)!)
    }
    spreads.push(high - low)
    expect(susRate(s)).toBe(before)
    expect(intox(p)).toBeCloseTo(i / 7)
  }
  item(0, 30)
  expect(buzzReading(p, 1000, 0)).toBe(100)
  item(0, 35)
  expect(buzzReading(p, 1250, 0)).toBe(0)
})
it('uses outfit all day and ride only while aboard, always positive even just before blackout', () => {
  const { s, p, item } = room()
  for (let i = 0; i < 5; i++) item(0, 30)
  const walking = susRate(s)
  expect(walking).toBeGreaterThan(0)
  expect(walking).toBeLessThan(0.4)
  s.ride = 4
  expect(susRate(s)).toBe(walking)
  p.seat = 0
  expect(susRate(s)).toBeLessThan(walking)
  const riding = susRate(s)
  s.outfit = 7
  expect(susRate(s)).toBeLessThan(riding)
  expect(susRate(s)).toBeGreaterThan(0)
  item(0, 35)
  expect(susRate(s)).toBe(1 / 3)
})
it('does not charge time on results or prize screens', () => {
  const { tick, t, s } = room()
  tick(1500)
  for (const phase of ['places', 'prizes', 'morning'] as const) {
    t.step(phase)
    tick(4900)
    expect(s.sus).toBe(0)
  }
  t.step('road')
  tick(1500)
  expect(s.sus).toBe(1)
})
it('three mushrooms trigger a personal Hero Trip instead of the second dose causing blackout', () => {
  const { s, w, p, item, tick, g } = room(2)
  item(0, 31)
  item(0, 31)
  expect(p.buzz?.blackout).toBeUndefined()
  tick(990)
  s.sus = 88
  const prior = visibility(s, 1)
  item(0, 31)
  expect(s.sus).toBe(0)
  expect(p.buzz?.heroUntil).toBe(g.now + 30000)
  expect(p.buzz?.units).toBe(18)
  expect(p.buzz?.blackout).toBeUndefined()
  expect(p.buzz?.frozen).toBeUndefined()
  expect(visibility(s, 0)).toBe(visibilityMax)
  expect(visibility(s, 1)).toBe(prior)
  expect(w.people[1].buzz).toBeUndefined()
  tick(100)
  expect(s.sus).toBe(0)
  tick(30000)
  expect(s.sus).toBeGreaterThan(0)
  expect(p.buzz?.heroUntil).toBeUndefined()
  expect(visibility(s, 0)).toBeLessThan(visibilityMax)
  s.sus = 90
  item(0, 31)
  expect(p.buzz?.heroUntil).toBeUndefined()
  item(0, 35)
  expect(p.buzz).toBeUndefined()
})
it('water clears a full mushroom from the streak, and a pill clears a Hero Trip', () => {
  const { p, s, item } = room()
  item(0, 31)
  for (let n = 0; n < 6; n++) item(0, 32)
  item(0, 31)
  item(0, 31)
  expect(p.buzz?.heroUntil).toBeUndefined()
  item(0, 31)
  expect(p.buzz?.heroUntil).toBeGreaterThan(0)
  item(0, 35)
  expect(visibility(s, 0)).toBeLessThan(12)
  expect(susRate(s)).toBe(1 / 3)
})
it('keeps confirmed reports and active raids when a Hero Trip resets accumulated risk', () => {
  const { p, w, t, s, item } = room()
  item(0, 31)
  item(0, 31)
  if (!w.raid) t.raid.begin()
  const active = w.raid!
  w.watch!.dispatch = true
  s.sus = 94
  item(0, 31)
  expect(p.buzz?.heroUntil).toBeGreaterThan(0)
  expect(w.raid).toBe(active)
  expect(w.watch!.dispatch).toBe(true)
  expect(s.sus).toBe(0)
})
it('uses a meaningful detection multiplier and lets permanent disguises work at the cap', () => {
  const { s, p, item } = room()
  p.visibility = 14
  const loud = detectionFactor(s, 0)
  item(0, 20)
  expect(visibility(s, 0)).toBe(11)
  expect(detectionFactor(s, 0)).toBeLessThan(loud)
  s.players[0].concealment = 50
  expect(visibility(s, 0)).toBe(0)
  expect(detectionFactor(s, 0)).toBeGreaterThan(0)
  expect(detectionFactor(s, 0)).toBeLessThan(loud * 0.55)
})
it('a decoy works before a raid and a crew rally can rescue a teammate from a stumble', () => {
  const { s, w, g, p, item } = room(2)
  s.sus = 52
  item(0, 14)
  expect(s.sus).toBeLessThan(52)
  expect(p.hiddenUntil).toBeGreaterThan(g.now)
  w.people[1].stumble = g.now + 7100
  item(0, 5)
  expect(w.people[1].stumble || 0).toBeLessThanOrEqual(g.now)
  expect(w.people[1].boostUntil).toBeGreaterThan(g.now)
})

it('delays a passive dispatch and rewards an earned getaway once', () => {
  const a = room(),
    b = room()
  b.item(0, 30)
  for (let j = 0; j < 5750; j++) {
    for (const x of [a, b])
      if (!x.w.raid) {
        x.tick(50)
        x.t.raid.tick(0.05)
      }
  }
  expect(a.w.raid).toBeDefined()
  expect(b.w.raid).toBeUndefined()
  const before = a.s.sus
  a.t.raid.finish(false)
  expect(a.s.sus).toBe(before - Math.floor(before * 0.65))
  a.t.raid.finish(false)
  expect(a.s.sus).toBe(before - Math.floor(before * 0.65))
})
it('reveals only real calls during a crew scan', () => {
  const { w, t, p, item, tick } = room()
  const q = w.watch!.crowd[0]
  t.witnesses.tip(q, p)
  t.witnesses.tick(0.04)
  expect(q.reporting).toBeUndefined()
  item(0, 16)
  tick(40)
  t.witnesses.tick(0.04)
  expect(q.reporting).toBe(true)
  expect(w.watch!.crowd.filter((x) => x.reporting)).toHaveLength(1)
  tick(20000)
  t.witnesses.tick(0.04)
  expect(q.reporting).toBeUndefined()
  expect(w.watch!.dispatch).toBe(true)
})

it('keeps one-use disguises for after a Hero Trip and clears temporary visibility on expiry', () => {
  const { p, s, t, item, tick } = room()
  s.kit = 3
  for (let j = 0; j < 3; j++) item(0, 31)
  unpack(t, 0, 'kit')
  expect(s.players[0].kitUsed).toBeFalsy()
  s.players[0].caught = 'Jail'
  tick(30100)
  expect(p.buzz?.heroUntil).toBeUndefined()
  s.players[0].caught = ''
  p.visibility = 5
  const before = visibility(s, 0)
  unpack(t, 0, 'kit')
  expect(visibility(s, 0)).toBe(before - 2)
})
it('measures the person who caused the disturbance and keeps severe reports', () => {
  const { t, w, p, s, tick } = room(2)
  s.sus = 64
  const q = w.watch!.crowd[0]
  w.watch!.crowd = [q]
  Object.assign(q, { x: p.x + 14, z: p.z })
  Object.assign(w.people[1], { x: p.x, z: p.z, visibility: 12 })
  t.witnesses.incident(p)
  expect(q.call).toBe(0)
  tick(5000)
  t.witnesses.incident(w.people[1])
  expect(q.call).toBeGreaterThan(0)
  t.witnesses.begin()
  tick(5000)
  s.sus = 0
  s.players[0].concealment = 20
  q.x = p.x + 11.9
  t.witnesses.incident(p, true)
  expect(q.call).toBeGreaterThan(0)
})
it('a fog prop protects nearby friends, and a decoy clears only its owner during a raid', () => {
  const { s, t, w, p, item } = room(3)
  t.raid.begin()
  const r = w.raid!
  r.exposure.fill(80)
  w.people[1].x = p.x + 1
  w.people[1].z = p.z
  w.people[2].x = p.x + 10
  s.sus = 50
  item(0, 28)
  expect(r.exposure.slice(0, 3)).toEqual([50, 50, 80])
  item(1, 14)
  expect(r.exposure.slice(0, 3)).toEqual([50, 0, 80])
  expect(s.sus).toBe(50)
})
it('makes ordinary stacked mushrooms compatible with alcohol but seven beers still cause blackout', () => {
  const { p, s, item } = room()
  item(0, 31)
  for (let i = 0; i < 6; i++) item(0, 30)
  expect(p.buzz?.blackout).toBeUndefined()
  item(0, 30)
  expect(p.buzz?.blackout).toBeGreaterThan(0)
  expect(s.sus).toBe(100)
})

vi.mock('../src/audio', () => ({ prefs: { low: false, motion: false } }))
it.each([30, 32])('keeps pickup %i particles small as the animation runs', async (id) => {
  const T = await import('three')
  const { PropEffects } = await import('../src/propEffects')
  const { w, item, g } = room()
  item(0, id)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera()
  const effects = new PropEffects()
  camera.position.set(0, 1.7, 0)
  for (const frame of [20, 420, 800, 1450]) {
    effects.update(scene, w, g.now + frame, camera)
    const sizes: number[] = []
    scene.traverseVisible((o) => {
      if (
        o instanceof T.Mesh &&
        ['BoxGeometry', 'TorusGeometry'].includes(o.geometry.type) &&
        o.parent !== scene.children[0]
      ) {
        const size = new T.Box3().setFromObject(o).getSize(new T.Vector3()).length()
        sizes.push(size)
      }
    })
    expect(sizes).toHaveLength(16)
    expect(Math.max(...sizes)).toBeLessThan(0.45)
  }
})
