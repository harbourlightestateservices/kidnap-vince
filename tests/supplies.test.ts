import { it, expect } from 'vitest'
import { setup } from './city-helper'
import { effectMs, lureRange, propsById } from '../shared/propRules'
import { effectText } from '../shared/party'
import { props } from '../shared/data'
import { phoneTaps } from '../shared/buzz'
import { normalVisibility } from '../shared/loadout'
function make() {
  const x = setup(6, 2),
    { w, s, game, t, use } = x
  const [p, q] = w.people,
    a = s.players[0]
  Object.assign(p, { x: 25, z: -34, yaw: 0, seat: -1 })
  Object.assign(q, { x: 25, z: -36, yaw: 0, seat: -1 })
  s.sus = 54
  const wait = (ms = 900) => (game.now += ms)
  function give(id: number) {
    wait()
    w.loot.push({ x: p.x, z: p.z, id, who: 0, ground: true })
    p.held = id
  }
  function spend(id: number) {
    give(id)
    use('item')
  }
  return { ...x, p, q, a, give, wait, spend }
}
it.each(props.map((_, i) => i))(
  'can spend prop %i only once, with a shared description and finite effect',
  (id) => {
    const { p, w, s, game, use, spend } = make()
    expect(propsById).toHaveLength(props.length)
    expect(effectText(id).length).toBeGreaterThan(10)
    // The pill is intentionally saved until the player needs it.
    if (id === 35) p.buzz = { units: 8, spores: 6, doses: 1 }
    spend(id)
    if (id === 35) expect(p.buzz).toBeUndefined()
    expect(p.held).toBe(-1)
    const effect = w.effects?.[0]
    expect(effect).toMatchObject({ id, start: game.now, end: game.now + effectMs(id) })
    expect(w.loot.at(-1)?.who).toBe(-3)
    const cash = s.players[0].cash,
      sus = s.sus
    use('item')
    expect(w.effects?.length).toBe(1)
    expect(s.players[0].cash).toBe(cash)
    expect(s.sus).toBe(sus)
    expect(sus >= 0 && sus <= 100).toBe(true)
  },
)
it('packs only a held pickup, respects the limit, and can consume it later', () => {
  const { give, wait, a, w, p, use, game } = make()
  a.bag = [30, 20, 24, 30]
  give(32)
  use('stow:32')
  expect(p.held).toBe(32)
  a.bag.pop()
  wait()
  use('stow:35')
  expect(a.bag).toHaveLength(3)
  wait()
  use('stow:32')
  expect(p.held).toBe(-1)
  expect(w.loot.at(-1)?.who).toBe(-3)
  expect(a.bag).toEqual([30, 20, 24, 32])
  wait()
  use('stow:32')
  expect(a.bag).toHaveLength(4)
  p.buzz = { units: 2, spores: 0 }
  wait()
  use('bag:3:32')
  expect(a.bag).toEqual([30, 20, 24])
  expect(p.buzz?.units).toBe(1)
  expect(w.effects?.[0].start).toBe(game.now)
})
it('allows a packed cure during a freeze, but no other actions or forged slot', () => {
  const { a, p, use, game, wait } = make()
  p.buzz = { units: 6, spores: 6, doses: 1, frozen: game.now + 8000 }
  a.bag = [30, 35]
  use('bag:0:30')
  wait()
  use('bag:0:35')
  expect(a.bag).toEqual([30, 35])
  wait()
  use('bag:1:35')
  expect(a.bag).toEqual([30])
  expect(p.buzz).toBeUndefined()
})
it('shares only in reach, only with active players, cannot mint cash or spend the last $4', () => {
  const { q, s, wait, use, a } = make()
  a.cash = 9
  for (const target of [0, 2, 6, -1]) {
    wait()
    use('share:' + target)
  }
  q.x = 100
  wait()
  use('share:1')
  expect(a.cash).toBe(9)
  q.x = 25
  wait()
  use('share:1')
  use('share:1')
  expect(a.cash).toBe(4)
  expect(s.players[1].cash).toBe(50)
  wait()
  use('share:1')
  expect(s.players[1].cash).toBe(50)
  s.players[1].caught = 'Raid'
  a.cash = 15
  wait()
  use('share:1')
  expect(a.cash).toBe(15)
})
it('a crew photo includes friends in frame and never extends an active warning', () => {
  const { p, q, w, game, spend } = make()
  const due = game.now + 30000
  p.phone = { state: 'quiet', cycle: 75000, due, message: 1 }
  q.phone = { ...p.phone }
  w.people[2].phone = { ...p.phone, state: 'text' }
  w.people[3].phone = { ...p.phone }
  Object.assign(w.people[2], { x: 25, z: -36 })
  w.people[3].x = 48
  spend(21)
  expect(p.phone.due).toBe(due + 22000)
  expect(q.phone.due).toBe(due + 22000)
  expect(w.people[2].phone?.due).toBe(due)
  expect(w.people[3].phone?.due).toBe(due)
})
it('rewards a group karaoke, thaws a nearby friend with pizza, and expires texting help', () => {
  const { p, q, s, game, spend, wait } = make()
  const a = s.players[1]
  a.status = 'Brain Freeze'
  q.stumble = game.now + 8000
  spend(25)
  expect(a.status).toBe('')
  expect(q.stumble).toBe(0)
  spend(9)
  expect(a.cash).toBe(47)
  expect(p.dance).toBeGreaterThan(game.now)
  p.buzz = { units: 8, spores: 0 }
  const n = phoneTaps(p, game.now)
  const v = normalVisibility(s, 0)
  spend(33)
  expect(phoneTaps(p, game.now)).toBe(n - 1)
  expect(normalVisibility(s, 0)).toBeLessThan(v)
  wait(46000)
  expect(phoneTaps(p, game.now)).toBe(n)
})
it('places actual decoys and never abbreviates the stronger scan', () => {
  const { p, w, t, game, spend } = make()
  spend(17)
  const scan = w.scanUntil
  spend(11)
  expect(w.scanUntil).toBe(scan)
  expect(scan).toBeGreaterThan(game.now)
  expect(lureRange(1)).toBeGreaterThan(lureRange(27))
  expect(lureRange(32)).toBe(0)
  t.raid.begin()
  const r = w.raid!
  r.exposure = [65, 65, 65, 65, 65, 65]
  spend(4)
  expect(r.exposure[0]).toBe(27)
  spend(1)
  expect(r.exposure[0]).toBe(0)
  expect((p.hiddenUntil ?? 0) - game.now).toBe(6000)
})

it('lets Second wind get a player out of a real stumble, once', () => {
  const { s, w, game, use } = setup()
  const p = w.people[0]
  p.seat = -1
  s.outfit = 4
  p.stumble = p.wobbleUntil = game.now + 3400
  use('kit')
  expect(s.players[0].kitUsed).toBeFalsy()
  use('outfit')
  expect(s.players[0].outfitUsed).toBe(true)
  expect(p.stumble).toBe(0)
  expect(p.wobbleUntil).toBe(0)
  expect(p.boostUntil).toBe(game.now + 4000)
  p.stumble = game.now + 3500
  use('outfit')
  expect(p.stumble).toBeGreaterThan(game.now)
})
it('protects the nearby crew with smoke, and leaves distant people uncovered', () => {
  const { s, w, game, use } = setup(6, 3)
  const [a, b, c] = w.people
  s.kit = 1
  Object.assign(b, { x: a.x + 4.9, z: a.z })
  Object.assign(c, { x: a.x + 5.2, z: a.z })
  use('kit')
  expect([a.hiddenUntil, b.hiddenUntil]).toEqual([game.now + 4000, game.now + 4000])
  expect(c.hiddenUntil || 0).toBeLessThanOrEqual(game.now)
  expect(w.effects?.at(-1)?.id).toBe(28)
})
it('can warm up a nearby frozen friend and steady texts without clearing unrelated statuses', () => {
  const { s, w, game, use } = setup(6, 3)
  const [a, b, c] = w.people
  s.outfit = 9
  s.players[1].status = 'Brain Freeze'
  s.players[2].status = 'Brain Freeze'
  Object.assign(b, { x: a.x + 4, z: a.z, buzz: { spores: 6, units: 0, frozen: game.now + 8000 } })
  Object.assign(c, { x: a.x + 6, z: a.z })
  use('outfit')
  expect(b.buzz?.frozen).toBeUndefined()
  expect(b.buzz?.spores).toBe(6)
  expect(a.focusUntil).toBe(game.now + 45000)
  expect(s.players[1].status).toBe('')
  expect(s.players[2].status).toBe('Brain Freeze')
})
it('keeps Time out available for an actual threat and rescues a nearby exposed teammate', () => {
  const { s, w, t, use } = setup(6, 3)
  s.outfit = 5
  t.raid.begin()
  const [a, b, c] = w.people
  Object.assign(b, { x: a.x + 4, z: a.z })
  Object.assign(c, { x: a.x + 6, z: a.z })
  const exposure = w.raid!.exposure
  exposure[2] = 67
  use('outfit')
  expect(s.players[0].outfitUsed).toBeFalsy()
  exposure[1] = 36
  use('outfit')
  expect(exposure.slice(0, 3)).toEqual([0, 8, 67])
  expect(s.players[0].outfitUsed).toBe(true)
})
