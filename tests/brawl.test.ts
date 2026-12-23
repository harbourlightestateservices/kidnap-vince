import { describe, expect, it } from 'vitest'
import { practice } from '../shared/festival'
import brawl, { arena, buoy, pickup } from '../shared/festival/brawl'
import { placeCallout } from '../src/festival/brawl-fighters'

function match(count = 6, seed = 7) {
  const m = practice(12, brawl.duration, seed)
  m.people.forEach((p) => {
    p.active = p.i < count
    p.bot = false
  })
  const d = brawl.init(m)
  const actors = d.fighters
  function tick(ms: number, step = 50) {
    for (let t = 0; t < ms; t += step) {
      const chunk = Math.min(ms - t, step)
      m.elapsed += chunk
      if (brawl.tick(d, m, chunk / 1000)) return true
    }
    return false
  }
  const act = (command: string, i = 0) => brawl.act(d, m, i, command)
  return { m, d, tick, act, actors }
}

describe('Quarterdeck feet and fists', () => {
  it.each([
    [320, 54, 126],
    [390, 86, 414],
    [568, 51, 130],
    [1360, 91, 462],
  ])('separates simultaneous hit numbers and the player marker at %i pixels', (w, hud, y) => {
    const size = w > 1000 ? 22 : 14
    const spots = [{ x: w / 2, y, size: size * 0.82 }]
    for (let n = 0; n < 6; n++) {
      const p = placeCallout(spots, w, hud, { x: w / 2 + (n % 2) * 4, y: y + 6, size })
      expect(p).toBeDefined()
      // With free vertical space, keep the number over the fighter who took the hit.
      if (n === 0) expect(p!.x).toBeCloseTo(w / 2, 1)
      expect(p!.x).toBeGreaterThanOrEqual(size * 1.35)
      expect(p!.x).toBeLessThanOrEqual(w - size * 1.35)
      expect(p!.y).toBeGreaterThanOrEqual(hud + size * 0.82)
      for (const q of spots) {
        const s = (p!.size + q.size) / 2
        expect(Math.abs(p!.y - q.y) >= s * 1.18 || Math.abs(p!.x - q.x) >= s * 2.75).toBe(true)
      }
      spots.push(p!)
    }
  })
  it.each([10, 40, 75])(
    'rewards a well timed dodge through a swing, then spends that counter once (%ims)',
    (dt) => {
      const {
        actors: [a, b],
        act,
        tick,
        m,
      } = match(2)
      a.x = -32
      b.x = 45
      act('smash')
      tick(190, dt)
      m.people[1].pad.steer = -1
      act('dash', 1)
      tick(100, dt)
      expect(b.damage).toBe(0)
      expect(b.counterUntil).toBeGreaterThan(m.elapsed + 500)
      m.people[1].pad.steer = 1
      tick(195, dt)
      act('jab', 1)
      tick(125, dt)
      expect(a.damage).toBe(14)
      expect(b.counterUntil).toBeUndefined()
      expect(b.counterAt).toBeGreaterThan(500)
      tick(325, dt)
      act('jab', 1)
      tick(125, dt)
      expect(a.damage).toBe(23)
    },
  )

  it('dodge immunity alone does not win a counter and being interrupted drains one', () => {
    const {
      actors: [a, b],
      act,
      tick,
      m,
    } = match(2)
    a.x = -55
    b.x = 54
    act('smash')
    tick(115)
    m.people[1].pad.steer = -1
    act('dash', 1)
    tick(160)
    expect(b.damage).toBe(0)
    expect(b.counterUntil).toBeUndefined()
    b.counterUntil = m.elapsed + 800
    m.people[1].locked = true
    tick(30)
    expect(b.counterUntil).toBeUndefined()
  })

  it('uses a jab as a setup only when the same opponent is caught in the follow-up', () => {
    const {
      actors: [a, b, c],
      act,
      tick,
    } = match(3)
    a.x = -64
    b.x = -14
    c.x = 47
    act('jab')
    tick(345)
    expect(b.damage).toBe(9)
    expect(c.damage).toBe(0)
    act('smash')
    tick(327)
    expect(b.damage).toBe(34)
    expect(c.damage).toBe(20)
    expect(a.dealt).toBe(54)
    expect(a.comboAt).toBeGreaterThan(560)
  })

  it.each([-1, 1])('vaults only with a jump steered back into the dock, once per fall on side %i', (sign) => {
    const {
      actors: [a],
      tick,
      act,
      m,
    } = match(2)
    tick(400)
    const reach = arena(m.elapsed).decks[0].half + 17
    Object.assign(a, { x: sign * reach, y: -32, vy: -173, deck: -1, air: false, airDash: false })
    m.people[0].pad.steer = sign
    act('jump')
    expect(a.vy).toBeLessThan(0)
    m.people[0].pad.steer = -sign
    act('jump')
    expect(a.vy).toBeGreaterThan(350)
    expect(a.vx * sign).toBeLessThan(-180)
    expect(a.air).toBe(false)
    expect(a.airDash).toBe(false)
    expect(a.vaultAt).toBe(m.elapsed)
    tick(640)
    expect(a.deck).toBe(0)
    expect(a.air && a.airDash).toBe(true)
  })

  it('cannot chain vaults without finding footing even if blown back into reach', () => {
    const {
      actors: [p],
      tick,
      act,
      m,
    } = match(2)
    tick(500)
    const falling = { x: arena(m.elapsed).decks[0].half + 19, y: -18, vy: -160, deck: -1, air: false }
    Object.assign(p, falling)
    m.people[0].pad.steer = -1
    act('jump')
    expect(p.vy).toBeGreaterThan(350)
    tick(216)
    Object.assign(p, falling)
    act('jump')
    expect(p.vy).toBe(falling.vy)
  })

  it('does not rescue a far fall and detaches spectator arrays from the running event', () => {
    const {
      d,
      actors: [p],
      tick,
      act,
      m,
    } = match(2)
    tick(480)
    Object.assign(p, { x: arena(m.elapsed).decks[0].half + 87, y: -25, vy: -180, deck: -1, air: false })
    m.people[0].pad.steer = -1
    act('jump')
    expect(p.vy).toBeLessThan(0)
    const v = brawl.view!(d, -1)
    v.springs[0] = 1500
    v.order.push(0)
    expect(d.springs).toEqual([0, 0])
    expect(d.order).toEqual([])
  })

  it('lets a fighter jump, double jump, land on a one-way platform and drop through it', () => {
    const {
      actors: [p],
      m,
      act,
      tick,
    } = match(2)
    p.x = 0
    act('jump')
    tick(340)
    expect(p.y).toBeGreaterThan(100)
    act('jump')
    tick(250)
    expect(p.y).toBeGreaterThan(200)
    expect(p.air).toBe(false)
    const before = p.vy
    act('jump')
    tick(25)
    expect(p.vy).toBeLessThan(before)
    tick(550)
    expect(p.deck).toBe(3)
    expect(p.air).toBe(true)
    m.people[0].pad.go = -1
    tick(450)
    expect(p.deck).toBe(0)
    expect(p.y).toBe(0)
  })

  it('makes one hit per swing, blocks repeated button spam and preserves a short escape window', () => {
    const {
      actors: [a, b],
      act,
      tick,
    } = match(2)
    a.x = -22
    b.x = 33
    a.face = 1
    b.face = -1
    act('jab')
    for (let n = 0; n < 15; n++) act('smash')
    tick(75, 25)
    expect(b.damage).toBeGreaterThan(0)
    const amount = b.damage
    expect(b.vx).toBeGreaterThan(0)
    tick(110, 10)
    expect(b.damage).toBe(amount)
    expect(a.dealt).toBe(amount)
    expect(b.last).toBe(0)
  })

  it('telegraphs a smash, launches harder with accumulated damage and can be dodged', () => {
    function blow(damage: number, dodge = false) {
      const {
        actors: [a, b],
        m,
        act,
        tick,
      } = match(2)
      a.x = -27
      b.x = 28
      a.face = 1
      b.face = -1
      b.damage = damage
      act('smash')
      tick(190)
      expect(b.damage).toBe(damage)
      if (dodge) {
        m.people[1].pad.steer = -1
        act('dash', 1)
      }
      tick(125)
      return b
    }
    const fresh = blow(0),
      hurt = blow(92)
    expect(fresh.damage).toBeGreaterThan(15)
    expect(hurt.vx).toBeGreaterThan(fresh.vx * 1.4)
    expect(blow(20, true).damage).toBe(20)
  })

  it('allows simultaneous swings to trade fairly', () => {
    const {
      actors: [a, b],
      act,
      tick,
    } = match(2)
    a.x = -30
    b.x = 30
    a.face = 1
    b.face = -1
    act('jab', 0)
    act('jab', 1)
    tick(110)
    expect(a.damage).toBeGreaterThan(0)
    expect(a.damage).toBe(b.damage)
    expect(a.vx).toBeLessThan(0)
    expect(b.vx).toBeGreaterThan(0)
  })

  it('has a once-per-airtime dodge recovery with a cooldown', () => {
    const {
      actors: [a],
      m,
      act,
      tick,
    } = match(2)
    Object.assign(a, { x: 389, y: -23, vy: -140, deck: -1, face: -1 })
    m.people[0].pad.steer = -1
    act('dash')
    tick(125)
    expect(a.vy).toBeGreaterThan(0)
    expect(a.x).toBeLessThan(340)
    const cooldown = a.dashAt
    act('dash')
    expect(a.dashAt).toBe(cooldown)
    tick(700)
    expect(a.out).toBe(0)
    expect(a.deck).toBe(0)
  })

  it('rejects inactive, locked, bot and unknown commands and survives paused raid frames', () => {
    const { m, d, tick, act } = match(3)
    m.people[1].bot = true
    m.people[2].locked = true
    const snapshot = JSON.stringify(d)
    act('smash:999')
    act('jump', -1)
    act('jab', 1)
    act('jump', 2)
    act('dash', 3)
    for (let n = 0; n < 40; n++) brawl.tick(d, m, 0)
    expect(JSON.stringify(d)).toBe(snapshot)
    tick(1400)
    expect(d.fighters[1].x).not.toBe(JSON.parse(snapshot).fighters[1].x)
  })

  it('gives an edge a modest effect and slows a very tipsy fighter', () => {
    function run(impairment: number, edge: number) {
      const {
        actors: [a],
        m,
        tick,
      } = match(2)
      const x = a.x
      m.people[0].impairment = impairment
      m.people[0].edge = edge
      m.people[0].pad.steer = x < 0 ? 1 : -1
      tick(500)
      return Math.abs(a.x - x)
    }
    const sober = run(0, 0)
    expect(run(0.9, 0)).toBeLessThan(sober)
    expect(run(0, 1)).toBeGreaterThan(sober)
  })
})

describe('floating docks', () => {
  it('slides platforms, raises the water and shrinks the main deck with a hard cap', () => {
    const early = arena(500),
      late = arena(brawl.duration - 2800)
    expect(early.decks.length).toBeGreaterThan(1)
    expect(early.decks[1].x).not.toBe(arena(3500).decks[1].x)
    expect(late.decks[0].half).toBeLessThan(early.decks[0].half * 0.45)
    expect(late.water).toBeGreaterThan(early.water)
    expect(late.decks).toHaveLength(1)
  })

  it('heals only on contact with a live ring and telegraphs a single geyser hit', () => {
    const {
      m,
      d,
      actors: [a],
      tick,
    } = match(2)
    d.ringAt = 10
    d.ringDeck = 1
    const ring = pickup(d, 15)
    Object.assign(a, { x: ring!.x, y: ring!.y - 34, deck: -1, damage: 50 })
    tick(50)
    expect(a.damage).toBeLessThan(50)
    expect(d.ringAt).toBeGreaterThan(m.elapsed + 5000)
    tick(900)
    d.jetAt = m.elapsed + 1300
    d.jetX = 0
    Object.assign(a, { x: 0, y: 0, deck: 0, vx: 0, vy: 0 })
    const amount = a.damage
    tick(1150)
    expect(a.damage).toBe(amount)
    tick(250)
    expect(a.damage).toBeGreaterThan(amount)
    expect(a.vy).toBeGreaterThan(240)
    const after = a.damage
    tick(380)
    expect(a.damage).toBe(after)
  })

  it('ranks by reverse KO order and gives the last hitter credit', () => {
    const { d, m, actors, tick } = match(4)
    for (const i of [2, 0, 3]) {
      Object.assign(actors[i], { x: 0, y: -230, deck: -1, last: 1, hitAt: m.elapsed })
      tick(80)
    }
    expect(d.order).toEqual([2, 0, 3])
    expect(d.winner).toBe(1)
    expect(actors[1].kos).toBe(3)
    expect(brawl.rank(d, m).map((q) => q.i)).toEqual([1, 3, 0, 2])
    expect(tick(3000)).toBe(true)
  })

  it('supports a lone player against the cabinet rival without a phantom award', () => {
    const { d, m, tick } = match(1)
    expect(d.fighters[buoy].out).toBe(0)
    expect(tick(m.duration)).toBe(true)
    expect(brawl.rank(d, m).map((q) => q.i)).toEqual([0])
    expect(d.winner).toBeGreaterThanOrEqual(0)
  })

  it('handles a raid removal, a takeover and spectator-safe compact snapshots', () => {
    const { d, m, tick, actors } = match(4)
    m.people[0].active = false
    m.people[1].bot = true
    const start = actors[1].x
    tick(1100)
    expect(actors[0].out).toBeLessThan(0)
    expect(actors[1].x).not.toBe(start)
    const v = brawl.view!(d, -1)
    expect(JSON.stringify(v).length).toBeLessThan(3400)
    expect(brawl.rank(d, m).map((q) => q.i)).not.toContain(0)
  })

  it.each([false, true])('resolves every place even with bot control %s', (bots) => {
    for (let seed = 1; seed <= 12; seed++) {
      const { d, m, tick } = match(6, seed)
      m.difficulty = seed % 3
      m.people.forEach((p) => (p.bot = bots))
      expect(tick(m.duration, seed % 2 ? 80 : 50)).toBe(true)
      expect(d.winner).toBeGreaterThanOrEqual(0)
      expect(d.order).toHaveLength(5)
      expect(new Set([d.winner, ...d.order]).size).toBe(6)
      const ranks = brawl.rank(d, m)
      expect(ranks.map((q) => q.i)).toEqual([d.winner, ...[...d.order].reverse()])
      expect(new Set(ranks.map((q) => q.score)).size).toBe(6)
      expect(d.fighters.every((q) => Number.isFinite(q.x + q.y + q.vx + q.vy))).toBe(true)
    }
  })
})

it('bounces a falling player from a spring buoy once, then floods it during high tide', () => {
  const {
    d,
    m,
    actors: [a, b],
    tick,
  } = match(2)
  Object.assign(a, { x: 403, y: -48, deck: -1, vy: -421 })
  tick(90)
  expect(a.vx).toBeLessThan(-100)
  expect(a.vy).toBeGreaterThan(350)
  expect(a.air).toBe(true)
  expect(d.springs[1]).toBeGreaterThan(m.elapsed + 1000)
  Object.assign(b, { x: 403, y: -48, deck: -1, vy: -421 })
  tick(220)
  expect(b.out).toBeGreaterThan(0)
  expect(arena(m.duration - 2500).fenders.length).toBe(0)
})
describe('brawl controls', () => {
  it('fits 44-pixel actions and a stick without overlap across phone orientations', async () => {
    const { controls } = await import('../src/festival/brawl')
    for (const [w, h] of [
      [320, 512],
      [390, 796],
      [667, 277],
      [844, 342],
      [1024, 720],
    ]) {
      const buttons = controls(w, h)
      for (const b of buttons) {
        expect(b.r).toBeGreaterThanOrEqual(22)
        expect(b.x - b.r).toBeGreaterThan(0)
        expect(b.y + b.r).toBeLessThan(h)
        expect(b.x + b.r).toBeLessThan(w)
        for (const other of buttons)
          if (other !== b) expect(Math.hypot(b.x - other.x, b.y - other.y)).toBeGreaterThan(b.r + other.r)
      }
    }
  })

  it('supports simultaneous move, jump and jab pointers, releases cancellation and maps keyboard actions', async () => {
    const { default: create, controls } = await import('../src/festival/brawl')
    const { d } = match(6)
    const commands: string[] = []
    let held = false,
      x = 0
    const f = {
      me: 0,
      w: 390,
      h: 796,
      touch: true,
      time: 300,
      event: { data: d },
      sound: () => {},
      send: (s: string) => commands.push(s),
      axis: (dx: number, dy: number, hold: boolean) => {
        x = dx
        held = hold
      },
    } as unknown as import('../src/festival/view').ViewFrame<typeof d>
    const view = create()
    const [stick, dash, jump, jab] = controls(f.w, f.h)
    function down(button: typeof stick, id: number, dx = 0) {
      view.pointer!(f, { id, type: 'down', x: button.x + dx, y: button.y })
    }
    down(stick, 5, 34)
    down(jump, 7)
    down(jab, 9)
    expect(x).toBeGreaterThan(0.6)
    expect(held).toBe(true)
    expect(commands).toEqual(['jump', 'jab'])
    for (const id of [9, 5, 7]) view.pointer!(f, { id, type: 'cancel', x: 0, y: 0 })
    expect(x).toBe(0)
    expect(held).toBe(false)
    view.key!(f, 'KeyK', true)
    view.key!(f, 'KeyF', true)
    view.key!(f, 'Space', true)
    expect(commands.slice(2)).toEqual(['smash', 'dash', 'jump'])
    down(jab, 22)
    expect(held).toBe(true)
    f.interrupted = true
    view.cancelInputs?.(f)
    expect(held).toBe(false)
    view.key!(f, 'KeyE', true)
    down(jump, 23)
    expect(commands).toHaveLength(6)
    f.interrupted = false
    view.key!(f, 'KeyK', true)
    expect(commands.at(-1)).toBe('smash')
    d.fighters[0].out = 200
    down(dash, 3)
    expect(commands.length).toBe(7)
  })
})
