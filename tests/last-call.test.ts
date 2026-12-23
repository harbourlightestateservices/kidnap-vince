import { describe, it, expect } from 'vitest'
import { Game } from '../server/game.ts'
import { Street } from '../server/street.ts'
import { names } from '../shared/data.ts'
import {
  field,
  clearShot,
  ground,
  solid,
  spawn,
  deckAt,
  pods,
  buildings,
  boatPoint,
} from '../shared/last-call.ts'
import { startPaint, damage, scenarioDue } from '../server/paintball.ts'
import { COUNTDOWN, ROUND, makeTeams, bodyAt, neutralPad } from '../shared/paint.ts'
function room(n = 1) {
  const g = new Game(721)
  g.s.night = 6
  for (let i = 0; i < n; i++) {
    g.join('' + i, 'P' + i)
    g.input('' + i, { type: 'ready' })
  }
  return g
}
function friends(n = 2, size = 1) {
  const g = room(n)
  g.input('0', { type: 'option', value: { paint: size } })
  for (let i = 0; i < n; i++) if (!g.seat('' + i)?.ready) g.input('' + i, { type: 'ready' })
  g.input('0', { type: 'start' })
  return g
}
function home(n: 3 | 6 | 11 = 6) {
  const g = room()
  g.s.night = n
  g.setup()
  const t = (g.street = new Street(g))
  const w = t.w
  if (!w.city) throw Error('missing city')
  w.city.done = [0, 2, 4, 6, 8, 10, 11, 12, 13, 14, 15].slice(0, n)
  w.stop = w.trip = w.city.pin = 9
  t.step('road')
  return g
}
describe('Last Call playable space', () => {
  it('has eleven entered venues, open deck and protected opposite starts', () => {
    expect(field.length).toBeGreaterThan(165)
    expect(new Set(buildings.map((q) => q.stop)).size).toBe(11)
    const floor = boatPoint(0, 0)
    expect(deckAt(floor.x, floor.z, 4)).toBeCloseTo(3.6, 1)
    for (const b of buildings) {
      expect(solid(b.x, b.z, 0, 1.7)).toBe(false)
      expect(
        [1, -1].some(
          (side) =>
            !solid(
              b.x + (side * Math.cos(b.angle) * b.w) / 2,
              b.z + (side * Math.sin(b.angle) * b.w) / 2,
              0,
              1.7,
            ),
        ),
      ).toBe(true)
    }
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 6; j++) {
        const a = spawn(0, i),
          b = spawn(1, j)
        expect(solid(a.x, a.z, ground(a.x, a.z), 1.8)).toBe(false)
        expect(solid(b.x, b.z, ground(b.x, b.z), 1.8)).toBe(false)
        expect(clearShot({ ...a, y: 1.55 }, { ...b, y: 1.55 })).toBe(false)
      }
    for (const x of pods) expect(solid(x.x, x.z, x.y, 1.7)).toBe(false)
  })
  it('provides two actual openings into each side of the hold', () => {
    for (const u of [-8, 8])
      for (const side of [1, -1]) {
        const p = boatPoint(u, side * 7)
        expect(solid(p.x, p.z, 0, 1.7)).toBe(false)
      }
  })
})
describe('Match authority', () => {
  it('balances live friends first in 1v1, 2v2 and 3v3', () => {
    for (let size = 1; size <= 3; size++)
      for (let humans = 1; humans <= size * 2; humans++) {
        const g = friends(humans, size)
        expect(g.s.phase).toBe('PAINTBALL')
        const list = g.s.paint!.players
        expect(new Set(list.map((a) => a.seat)).size).toBe(size * 2)
        const how = [0, 1].map(
          (team) => list.filter((a) => a.team === team && g.s.players[a.seat].online).length,
        )
        expect(how[0] + how[1]).toBe(humans)
        expect(Math.abs(how[0] - how[1])).toBeLessThan(2)
      }
    const choices = new Set(
      Array.from({ length: 12 }, (_, i) => {
        const g = room(6)
        g.seed = i * 177
        return makeTeams(g.s.players, 3, () => g.random())
          .filter((a) => !a.team)
          .map((a) => a.seat)
          .sort()
          .join()
      }),
    )
    expect(choices.size).toBeGreaterThan(2)
  })
  it('does not bench extra friends or allow unauthorized starts', () => {
    const g = room(3)
    g.input('1', { type: 'option', value: { paint: 2 } })
    g.input('0', { type: 'option', value: { paint: 1 } })
    expect(g.s.paintSize || 0).toBe(0)
  })
  it('counts down for five seconds then exactly ten minutes, rejects early shots and stale controls', () => {
    const g = friends(),
      m = g.s.paint!,
      p = m.players.find((q) => q.seat === names.indexOf(g.seat('0')!.id))!
    expect([COUNTDOWN, ROUND]).toEqual([5000, 600000])
    expect(m.end - m.go).toBe(ROUND)
    g.advance(m.go - COUNTDOWN)
    const fire = (epoch = g.s.epoch) =>
      g.input('0', { type: 'paint', epoch, value: { ...neutralPad(), fire: true, yaw: 0, pitch: 0 } })
    fire()
    g.advance(m.go - 1)
    expect(m.balls.length).toBe(0)
    g.advance(m.go)
    fire(g.s.epoch - 1)
    g.advance(m.go + 40)
    expect(m.balls.length).toBe(0)
    fire()
    g.advance(m.go + 70)
    expect(m.balls.length).toBe(1)
    expect(p.ammo).toBe(23)
  })
  it('distinguishes masks, bodies and misses, never double-awards an out, and respawns', () => {
    const g = friends(),
      m = g.s.paint!,
      p = m.players[0],
      q = m.players[1]
    g.advance(m.go + 5000)
    expect(bodyAt(q, 1.62)).toBe('mask')
    expect(bodyAt(q, 1.3)).toBe('body')
    expect(bodyAt(q, 1.97)).toBe(null)
    damage(m, 0, 1, false, g.now)
    damage(m, 0, 1, false, g.now)
    expect([m.score[p.team], q.hp]).toEqual([0, 1])
    damage(m, 0, 1, false, g.now)
    damage(m, 0, 1, true, g.now)
    expect([m.score[p.team], p.outs, q.hp, q.falls]).toEqual([1, 1, 0, 1])
    g.advance(q.back + 1)
    expect(q.hp).toBe(3)
    damage(m, 0, 1, true, g.now)
    expect(q.hp).toBe(3)
    g.advance(q.safe + 1)
    damage(m, 0, 1, true, g.now)
    expect([p.outs, q.hp, p.masks]).toEqual([2, 0, 1])
  })
  it('settles a tied clock on the next decisive out, and returns friends to their lobby', () => {
    const g = friends(),
      m = g.s.paint!
    g.advance(m.end)
    expect(m.overtime).toBe(true)
    m.score = [0, 1]
    g.advance(g.now + 50)
    expect(m.winner).toBe(1)
    g.advance(m.finish + 1)
    expect(g.s.phase).toBe('LOBBY')
    expect(g.seat('0')?.online).toBe(true)
  })
})
describe('After the last prize', () => {
  it.each([3, 6, 11] as const)(
    'interrupts the ride once on a %i event night and returns winners to a paused city',
    (n) => {
      const g = home(n),
        t = g.street!,
        w = t.w,
        c = w.city!
      expect(scenarioDue(t)).toBe(false)
      w.people[0].seat = 0
      w.van.speed = 12
      g.now = 7200
      c.done.pop()
      expect(scenarioDue(t)).toBe(false)
      c.done.push(15)
      expect(scenarioDue(t)).toBe(true)
      g.advance(7240)
      expect(g.s.phase).toBe('PAINTBALL')
      const m = g.s.paint!
      expect(m.recipient).toBe(5)
      expect(m.players.length).toBe(12)
      expect(m.go - g.now).toBeGreaterThan(42000)
      m.score = [12, 6]
      g.advance(m.end)
      g.advance(m.finish + 1)
      expect(g.s.phase).toBe('WORLD')
      expect(g.s.world).toBe(w)
      expect(g.s.paintWon).toBe(true)
      expect(scenarioDue(t)).toBe(false)
      expect(w.step).toBe('road')
    },
  )
  it('intercepts walking home, replaces a detained Vince and captures the survivors on defeat', () => {
    const g = home()
    g.s.players[5].caught = 'Jail'
    g.street!.outing.arrive()
    expect(g.s.phase).toBe('PAINTBALL')
    const m = g.s.paint!
    expect(m.recipient).not.toBe(5)
    expect(m.players).toHaveLength(10)
    m.score = [2, 4]
    g.advance(m.end)
    g.advance(m.finish + 1)
    expect(g.s.phase).toBe('RECAP')
    expect(g.s.players.every((p) => p.caught)).toBe(true)
    expect(g.s.players[5].caught).toBe('Jail')
  })
})
import { advanceRunner } from '../shared/paint.ts'
import { pathTo } from '../server/paint-bots.ts'
describe('Last Call walkability', () => {
  it('allows a bot route from spawn to every floor and upgrade', () => {
    const a = { ...spawn(0, 0), y: 0 }
    for (const b of [...pods, ...buildings.flatMap((p) => [0, 3.25].map((y) => ({ ...p, y })))]) {
      const t = pathTo(a, b).at(-1)!
      expect(Math.hypot(b.x - t.x, b.y - t.y, b.z - t.z), JSON.stringify(b)).toBeLessThan(1.45)
    }
  })
  it('walks up the gangway, boardwalk and arcade steps without an invisible lip', () => {
    const g = friends(),
      p = g.s.paint!.players[0]
    for (const [x, z, yaw] of [
      [2, -10, 0],
      [-29, 0, -Math.PI / 2],
      [29, 0.3, Math.PI / 2],
    ]) {
      Object.assign(p, { x, z, y: 0, vy: 0 })
      for (let j = 0; j < 120; j++) advanceRunner(p, { ...neutralPad(), go: 1, yaw }, 0.025, 100 * j)
      expect(p.y).toBeCloseTo(3.25, 1)
    }
  })
})

it('gets real exchanges in a solo duel, even when the first route brushes an angled crate', () => {
  const g = new Game(20317)
  startPaint(g, 1)
  const m = g.s.paint!
  g.now = m.go - 40
  for (let i = 0; i < 1200; i++) g.advance(g.now + 40)
  expect(m.serial).toBeGreaterThan(5)
  expect(m.score[0] + m.score[1]).toBeGreaterThan(0)
})

describe('Taking shots at Last Call', () => {
  function faceOff() {
    const g = friends(),
      m = g.s.paint!
    g.advance(m.go + 4000)
    const seat = names.indexOf(g.seat('0')!.id)
    const p = m.players.find((q) => q.seat === seat)!,
      target = m.players.find((q) => q.seat !== seat)!
    Object.assign(p, { x: -4, y: 0, z: 19, yaw: 0 })
    Object.assign(target, { x: -4, y: 0, z: 12, yaw: Math.PI })
    expect(solid(p.x, p.z, 0, 1.8) || solid(target.x, target.z, 0, 1.8)).toBe(false)
    expect(clearShot({ ...p, y: 1.56 }, { ...target, y: 1.56 })).toBe(true)
    const key = (value: Partial<ReturnType<typeof neutralPad>>, id = '0') =>
      g.input(id, { type: 'paint', epoch: g.s.epoch, value: { ...neutralPad(), ...value } })
    const wait = (ms: number) => {
      const end = g.now + ms
      while (g.now < end) g.advance(Math.min(end, g.now + 20))
    }
    const shoot = (pitch = 0) => {
      key({ fire: true, aim: true, pitch })
      key({ aim: true, pitch })
      wait(280)
    }
    return { g, m, p, target, key, wait, shoot }
  }
  it('tracks a single quick tap through space to the mask even between network ticks', () => {
    const { m, p, target, shoot } = faceOff()
    shoot()
    expect([p.ammo, p.outs, p.masks, target.hp, m.score[p.team], m.marks.at(-1)?.mask]).toEqual([
      23,
      1,
      1,
      0,
      1,
      true,
    ])
    shoot()
    expect(p.outs).toBe(1)
  })
  it('tracks chest hits without treating neck-down tags as mask tags', () => {
    const { p, target, shoot } = faceOff()
    shoot(-0.08)
    expect(target.hp).toBe(2)
    shoot(-0.08)
    expect(target.hp).toBe(1)
    shoot(-0.08)
    expect([p.outs, p.masks, target.hp]).toEqual([1, 0, 0])
  })
  it('stops shots at hard cover and lets crouched players duck under a head-level shot', () => {
    const { m, p, target, key, shoot, wait } = faceOff()
    key({ crouch: true }, '1')
    wait(35)
    shoot()
    expect(target.hp).toBe(3)
    Object.assign(p, { x: -12, z: 21 })
    Object.assign(target, { x: -12, z: 15 })
    key({}, '1')
    shoot()
    expect(target.hp).toBe(3)
    expect(m.marks.some((mark) => mark.target === -1 && Math.abs(mark.z - 18) < 1)).toBe(true)
  })
  it('protects a fresh spawn until it fires, clears expired input and ignores nonfinite messages', () => {
    const { g, m, p, key, wait } = faceOff()
    p.safe = g.now + 1000
    key({ fire: true, go: 1, yaw: NaN })
    wait(30)
    expect(m.serial).toBe(0)
    key({ fire: true, go: 1 })
    wait(70)
    expect(p.safe).toBeLessThanOrEqual(g.now)
    wait(420)
    const at = p.z,
      serial = m.serial
    wait(630)
    expect(p.z).toBe(at)
    expect(m.serial).toBe(serial)
  })
  it('accepts upgrades, automatically reloads empty markers and respects supply cooldowns', () => {
    const { g, m, p, key, wait } = faceOff()
    const take = (item: string) => {
      const i = pods.findIndex((a) => a.item === item),
        a = pods[i]
      Object.assign(p, { x: a.x, y: a.y, z: a.z, vy: 0 })
      wait(25)
      expect(m.pickups[i]).toBeGreaterThan(g.now)
      return i
    }
    for (const item of ['lens', 'barrel', 'hopper'] as const) {
      take(item)
      expect(p[item]).toBe(true)
    }
    expect(p.ammo).toBe(36)
    p.ammo = p.stock = 0
    const j = take('paint')
    expect(p.stock).toBe(48)
    expect(p.load).toBeGreaterThan(g.now)
    key({ fire: true })
    wait(1300)
    expect(p.ammo).toBe(0)
    wait(310)
    expect([p.ammo, p.stock]).toEqual([36, 12])
    g.advance(m.pickups[j] + 10)
    expect(p.stock).toBe(60)
  })
  it('vaults a pallet, climbs to the tower and lands clear of the rail', () => {
    const { g, p, key, wait } = faceOff()
    Object.assign(p, { x: 5, z: 16.88, y: 0 })
    key({ jump: true })
    wait(24)
    expect(p.move?.ladder).toBe(false)
    wait(510)
    expect(p.y).toBeCloseTo(1.21)
    Object.assign(p, { x: 18, z: 31.22, y: 0 })
    key({ jump: true })
    wait(32)
    expect(p.move?.ladder).toBe(true)
    wait(1320)
    expect([p.y, !!p.move, solid(p.x, p.z, p.y, 1.78)]).toEqual([4.5, false, false])
    expect(g.s.phase).toBe('PAINTBALL')
  })
  it('needs every active human to skip each segment', () => {
    const g = room(2)
    g.setup()
    g.street = new Street(g)
    const p = g.seat('1')
    if (!p) throw Error('Missing second player')
    startPaint(g)
    const m = g.s.paint!
    const skip = (id: string) => g.input(id, { type: 'skip', epoch: g.s.epoch })
    const first = m.go
    skip('0')
    expect(m.go).toBe(first)
    skip('1')
    expect(m.intro).toBe(g.now)
    expect(m.go - g.now).toBe(COUNTDOWN + 16000)
    skip('0')
    skip('1')
    expect(m.go - g.now).toBe(COUNTDOWN)
    expect(m.end - m.go).toBe(ROUND)
  })
})
