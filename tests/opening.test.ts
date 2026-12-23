import { describe, it, expect } from 'vitest'
import { neighbour } from '../shared/commerce'
import { Game } from '../server/game'
import { names, scenes } from '../shared/data'
import { action, canWalk, dist, toward } from '../shared/sim'
import { surpriseShot } from '../src/quay-camera'
import { errandTarget, vinceRoute } from '../shared/hunt'

function open(scene: number, online = true, ride = 0) {
  const game = new Game(602 + scene)
  game.join(names[0], names[0])
  if (online) {
    game.join(names[5], names[5])
    game.input(names[5], { type: 'claim', value: names[5] })
    expect(game.seat(names[5])?.id).toBe('Vince')
  }
  game.input(names[0], { type: 'option', value: { night: 3 } })
  game.setup()
  Object.assign(game.s, { scene, ride })
  game.open()
  const street = game.street!,
    w = street.w,
    h = w.hunt!,
    vince = w.people[5]
  let seq = 0
  const use = (i: number, id: string) => {
    game.input(names[i], {
      type: 'control',
      epoch: game.s.epoch,
      value: {
        seq: ++seq,
        go: 0,
        steer: 0,
        yaw: w.people[i].yaw,
        pitch: -0.16,
        use: id,
      },
    })
  }
  const tick = (n: number) => {
    for (let j = 0; j < n; j += 40) game.advance(game.now + 40)
  }
  return { game, w, h, vince, use, street, tick }
}

describe('West Quay pickup', () => {
  it('uses five different, non-overlapping addresses', () => {
    const sites = scenes.map((_, i) => open(i).h.rendezvous)
    for (const [i, s] of sites.entries())
      for (const t of sites.slice(0, i)) expect(dist(s, t)).toBeGreaterThan(6)
  })
  it.each(scenes.map((s, i) => [i, s] as const))('makes a three-stop errand playable at %i %s', (i) => {
    const { game, w, vince, h, tick, street, use } = open(i)
    const first = errandTarget(h)!
    expect(first).toBeDefined()
    expect(dist(vince, first)).toBeGreaterThan(1.75)
    const act = () => action(w, 5, game.s)
    use(5, 'errand:0')
    expect(h.collected).toBe(0)
    for (let j = 0; j < 3; j++) {
      const q = errandTarget(h)!
      expect(dist(vince, q)).toBeGreaterThan(1.75)
      expect(q.x).toBeGreaterThanOrEqual(4.11)
      expect(q.x).toBeLessThanOrEqual(6.05)
      expect(canWalk(q, w.van, w)).toBe(true)
      vince.yaw = toward(vince, q)
      Object.assign(vince, { x: q.x, z: q.z, stamp: 0 })
      expect(act()?.id).toBe('errand:' + j)
      use(0, 'errand:' + j)
      expect(h.collected).toBe(j)
      use(5, 'errand:' + j)
      expect(h.collected).toBe(j + 1)
      use(5, 'errand:' + j)
      expect(h.collected).toBe(j + 1)
      tick(360)
    }
    expect(errandTarget(h)).toBeUndefined()
    expect(vince.charges || 0).toBe(0)
    for (const [k, b] of h.bays.entries()) {
      Object.assign(w.fleet![k], b)
      h.parked[k] = true
    }
    street.syncSeats()
    use(0, 'dismount')
    tick(2400)
    expect(w.step).toBe('meet')
    expect(vince.charges).toBe(1)
    use(5, 'burst')
    expect(vince.charges).toBe(0)
    expect(vince.boostUntil).toBeGreaterThan(game.now)
  })
  it.each(scenes.map((s, i) => [i, s] as const))('has a nearby local and a camera at %i %s', (i) => {
    const { street, w, vince, h } = open(i)
    expect(w.city?.target).toBe(3)
    expect(neighbour(w, vince)).toBeDefined()
    expect(dist(w.watch!.lens, h.rendezvous)).toBeLessThan(4)
    for (let step = 0; step < 80; step++) {
      street.witnesses.tick(0.2)
      for (const q of w.watch!.crowd) {
        expect(q.z).toBeLessThan(24.7)
        expect(q.z).toBeGreaterThan(-24.7)
      }
    }
  })
  it('does not award a boost after the first ride has parked', () => {
    const { game, w, h, use, vince } = open(2)
    Object.assign(vince, errandTarget(h))
    h.parked[0] = true
    expect(action(w, 5, game.s)?.id).not.toBe('errand:0')
    use(5, 'errand:0')
    expect(h.collected).toBe(0)
  })
  it('varies cutbacks with site and escapes, keeps the routes on the pavement', () => {
    const shapes = new Set<string>()
    for (let i = 0; i < scenes.length; i++) {
      const { w, h } = open(i, false)
      const a = vinceRoute(i, 4, 0),
        b = vinceRoute(i, 4, 1)
      expect(dist(a, b)).toBeGreaterThan(1)
      shapes.add([a.x, a.z - h.rendezvous.z].map((n) => n.toFixed(1)).join('/'))
      for (let j = 0; j < 325; j++) {
        const p = vinceRoute(i, j / 5, j % 5)
        expect(canWalk(p, w.van, w)).toBe(true)
        expect(p.x).toBeGreaterThan(1.9)
        expect(p.x).toBeLessThan(6.9)
      }
    }
    expect(shapes.size).toBe(5)
  })
})

it('shows a surprise only on a real capture and gives control back if someone moves', () => {
  const { game, w, vince, street } = open(3)
  delete w.hunt
  street.step('meet')
  street.party.begin()
  Object.assign(w.people[0], { x: 4.45, z: -3.85, seat: -1 })
  Object.assign(vince, { x: 4.45, z: -4.89 })
  street.party.grab(0)
  expect(w.chase?.holder).toBe(0)
  street.party.end(true)
  const frame = surpriseShot(w, 5, game.now + 410, false)
  expect(frame?.lead).toBe(0)
  expect(surpriseShot(w, 0, game.now + 440, true)).toBeUndefined()
  expect(surpriseShot(w, 0, game.now + 2050, false)).toBeUndefined()
  expect(surpriseShot(w, 2, game.now + 310, false)).toBeUndefined()
  expect(surpriseShot(w, 0, game.now + 470, false)?.lead).toBe(0)
  vince.x += 1.25
  expect(surpriseShot(w, 0, game.now + 550, false)).toBeUndefined()
})
it('skips the reveal on a timeout, or when test flights go directly to the road', () => {
  const { game, w, street } = open(3)
  street.party.end(false)
  expect(surpriseShot(w, 5, game.now + 430, false)).toBeUndefined()
})
