import { atPlaza } from './plaza'
import { it, expect } from 'vitest'
import { Game } from '../server/game'
import { names, props } from '../shared/data'
import { action, toward, dist } from '../shared/sim'
function party(ride = 0) {
  const g = new Game(23)
  for (const n of names) g.join(n, n)
  g.s.ride = ride
  g.s.props = [0, 5, 28]
  g.setup()
  g.open()
  atPlaza(g.street!)
  const w = g.s.world!,
    st = g.street!
  let seq = 0
  function use(i: number, use: string, hold = false, go = 0, steer = 0) {
    g.input(names[i], {
      type: 'control',
      epoch: g.s.epoch,
      value: { use, seq: ++seq, go, steer, yaw: w.people[i].yaw, pitch: -0.13, hold },
    })
  }
  function tick(n: number) {
    for (let t = 0; t < n; t += 40) g.advance(g.now + 40)
  }
  return { g, w, st, use, tick }
}
it('a normal lobby keeps all five activities even after a stale short route command', () => {
  const g = new Game(6)
  g.join('a', 'A')
  expect(g.s.full).toBe(true)
  g.input('a', { type: 'option', value: 'full' })
  expect(g.s.full).toBe(true)
})
it('blocks boarding until a nearby player wins the struggle', () => {
  const { w, g, use, tick } = party()
  use(0, 'open0')
  tick(600)
  use(0, 'seat0')
  expect(w.people[0].seat).toBe(-1)
  use(0, 'grab', true)
  expect(w.chase?.holder).toBe(-1)
  const p = w.people[0],
    v = w.people[5]
  Object.assign(p, { x: v.x, z: v.z + 1, yaw: 0 })
  expect(action(w, 0, g.s)?.id).toBe('grab')
  for (let i = 0; i < 40; i++) {
    use(0, 'grab', true)
    tick(120)
  }
  expect(w.chase).toBeUndefined()
  expect(w.join).toBe(true)
})
it('rewards every successful escape and spends its bonus only once', () => {
  const { w, g, use, tick } = party()
  const p = w.people[0],
    v = w.people[5]
  for (let round = 1; round <= 2; round++) {
    Object.assign(p, { x: v.x, z: v.z + 1, yaw: 0 })
    use(0, 'grab', true)
    for (let k = 0; k < 48 && w.chase?.holder === 0; k++) {
      const r=v.ring!
      if(g.now>=r.center)use(5,'ring:'+r.id+':'+r.turn)
      use(0, '', true)
      tick(80)
    }
    expect(v.escapes).toBe(round)
    expect(v.charges).toBe(round)
    expect(w.people.slice(0, 5).every((q) => q.visibility === round)).toBe(true)
    tick(2400)
  }
  expect(g.s.sus).toBeGreaterThan(0)
  use(5, 'burst')
  use(5, 'burst')
  expect(v.charges).toBe(1)
  expect(v.boostUntil).toBeGreaterThan(g.now)
})
it('a jump lands, prone slows movement, punch has reach and a cooldown', () => {
  const { w, use, tick, g } = party(),
    p = w.people[0],
    q = w.people[1]
  use(0, 'jump')
  tick(240)
  expect(p.lift).toBeGreaterThan(0.2)
  tick(600)
  expect(p.lift).toBe(0)
  use(0, 'prone')
  use(0, '', false, 1)
  const a = { ...p }
  tick(240)
  expect(p.stance).toBe('prone')
  expect(dist(p, a)).toBeLessThan(0.4)
  use(0, 'prone')
  tick(400)
  Object.assign(p, { x: 3, z: 3, yaw: 0 })
  Object.assign(q, { x: 3, z: 2 })
  use(0, 'punch')
  const sus = g.s.sus
  use(0, 'punch')
  expect(g.s.sus).toBe(sus)
  expect(q.z).toBeLessThan(2)
})
it('finds and drinks a beer, then uses a mushroom, with bounded meters', () => {
  const { w, use, tick, g } = party(),
    p = w.people[0]
  for (const item of ['Beer', 'Mushroom']) {
    const k = w.loot.findIndex((l) => props[l.id] === item)
    expect(k).toBeGreaterThanOrEqual(0)
    const l = w.loot[k]
    Object.assign(p, { x: l.x, z: l.z + 1, yaw: 0 })
    p.yaw = toward(p, l)
    use(0, 'pick' + k)
    expect(p.held).toBe(l.id)
    tick(500)
    use(0, 'item')
    expect(p.held).toBe(-1)
    tick(800)
  }
  expect(p.buzz?.units).toBe(8)
  expect(p.buzz?.vision).toBeTruthy()
  expect(Math.abs(p.sway || 0)).toBeGreaterThan(0)
  g.log('cooldown', -300)
  expect(g.s.sus).toBe(0)
})
it.each([1, 1, 6, 2, 1, 1, 3, 3, 1, 1].map((count, i) => [i, count]))(
  'ride %i seats six in %i vehicles',
  (ride, count) => {
    const { w, st, use, tick } = party(ride)
    expect(w.fleet).toHaveLength(count)
    w.chase = undefined
    w.join = true
    for (let i = 0; i < 6; i++) st.sit(i, i)
    expect(new Set(w.people.map((p) => p.x + ',' + p.z)).size).toBe(6)
    st.step('road')
    tick(700)
    const last = w.fleet![count - 1],
      before = last.z
    use(Math.ceil(6 / count) * (count - 1), '', false, 1)
    tick(280)
    expect(last.z).toBeLessThan(before)
    if (count > 1) expect(w.van.z).toBe(0)
  },
)

it('keeps unclaimed voted props accessible to passengers and spends each once', () => {
  const { w, st, use, tick } = party()
  st.party.end(true)
  for (let i = 0; i < 6; i++) st.sit(i, i)
  tick(1200)
  expect(w.step).toBe('road')
  use(1, 'stash')
  expect(w.people[1].held).toBe(0)
  use(2, 'stash')
  expect(w.people[2].held).toBe(5)
  use(3, 'stash')
  expect(w.people[3].held).toBe(28)
  use(4, 'stash')
  expect(w.people[4].held).toBe(-1)
  use(2, 'item')
  expect(w.people.every((q) => q.boostUntil! > st.now)).toBe(true)
})
it('holds the pair at arm’s length while Vince fights back', () => {
  const { w, use, tick } = party()
  const p = w.people[0],
    v = w.people[5]
  Object.assign(p, { x: v.x + 0.77, z: v.z + 1.72, yaw: 0 })
  use(0, 'grab', true)
  tick(320)
  expect(dist(p, v)).toBeLessThan(1.25)
  expect(dist(p, v)).toBeGreaterThan(0.86)
  expect(Math.abs(p.yaw - toward(p, v))).toBeLessThan(0.05)
})
it('does not let the crew hold a player through the side of a parked moped', () => {
  const { w, use, tick } = party(2)
  Object.assign(w.people[0], { x: -0.91, z: 0, yaw: Math.PI / 2 })
  Object.assign(w.people[5], { x: 0.91, z: 0 })
  use(0, 'grab', true)
  tick(240)
  expect(w.chase!.holder).toBe(-1)
})

it('needs a real grab attempt from human crew before the helpers can win it', () => {
  const { g, w, tick } = party()
  for (const id of names.slice(1)) g.drop(id)
  tick(13500)
  expect(w.chase?.holder).toBe(-1)
  expect(w.join).toBe(false)
})
it('hands a dropped prop to another player without duplicating it', () => {
  const { w, use, tick } = party()
  const k = w.loot.findIndex((l) => l.id === 30),
    l = w.loot[k]
  Object.assign(w.people[0], { x: l.x, z: l.z + 1, yaw: 0 })
  use(0, 'pick' + k)
  tick(500)
  use(0, 'drop')
  Object.assign(w.people[1], { x: l.x, z: l.z + 1, yaw: 0 })
  use(1, 'pick' + k)
  tick(500)
  expect(w.people[0].held).toBe(-1)
  expect(w.people[1].held).toBe(30)
  use(1, 'item')
  expect(w.people.filter((p) => p.held === 30)).toHaveLength(0)
})
it('preserves the host’s quick ride across rematches', () => {
  const g = new Game(4)
  g.join('a', 'a')
  g.input('a', { type: 'option', value: 'quick' })
  g.input('a', { type: 'option', value: { ride: 2 } })
  g.recap()
  g.input('a', { type: 'rematch', epoch: g.s.epoch })
  expect(g.s.ride).toBe(2)
})
