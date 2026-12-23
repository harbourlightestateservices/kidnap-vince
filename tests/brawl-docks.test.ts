import { describe, expect, it } from 'vitest'
import { practice } from '../shared/festival'
import game, { arena, pickup } from '../shared/festival/brawl'
import { camera, framing } from '../src/festival/brawl-stage'
import { markerSpot } from '../src/festival/brawl-fighters'

function bout(count = 2, seed = 7) {
  const m = practice(12, game.duration, seed)
  for (const p of m.people) {
    p.active = p.i < count
    p.bot = false
  }
  const d = game.init(m)
  const tick = (ms: number, step = 50) => {
    while (ms > 0) {
      const dt = Math.min(step, ms)
      ms -= dt
      m.elapsed += dt
      if (game.tick(d, m, dt / 1000)) break
    }
  }
  return { d, m, tick, act: (move: string, i = 0) => game.act(d, m, i, move) }
}

describe('Quarterdeck draws', () => {
  it.each([2, 3, 4, 5, 6])('settles ranked seats in a split crew of %i', (count) => {
    const seats = [5, 0, 3, 4, 2, 1].slice(0, count)
    const m = practice(12, game.duration, 3271 * count)
    for (const p of m.people) p.active = seats.includes(p.i)
    const d = game.init(m)
    while (m.elapsed < m.duration) {
      m.elapsed += 50
      if (game.tick(d, m, 0.05)) break
    }
    const rows = game.rank(d, m)
    expect(rows.map((r) => r.i)).toEqual([d.winner, ...d.order.slice().reverse()])
    expect(new Set(rows.map((r) => r.i))).toEqual(new Set(seats))
    expect(d.fighters.filter((p) => !p.out)).toHaveLength(1)
  })

  it('discards steering from a returning human when a stand-in takes over again', () => {
    const { d, m, tick } = bout()
    m.elapsed = 5000
    const [a, b] = d.fighters
    a.x = -164
    b.x = 104
    d.stage!.drivers[0].next = m.elapsed + 550
    m.people[0].pad.steer = -1
    tick(50)
    m.people[0].bot = true
    tick(350)
    expect(a.x).toBeGreaterThan(-164)
  })

  it.each([
    [320, 510],
    [390, 790],
    [568, 255],
    [1360, 780],
  ])('keeps a high launch clear of the hint on %i x %i', (w, h) => {
    const frame = framing(w, h, w < 800)
    const seen = camera(frame, 1.15, 0, 70, 31000)
    const tag = markerSpot(seen, { x: 0, y: 519 })
    expect(tag.y - tag.size * 0.78).toBeGreaterThan(frame.hud + (frame.short ? 17 : 29))
  })

  it('deals three distinct playable routes, keeping every seat clear of the edge and pickups on a platform', () => {
    const routes = new Set<string>()
    for (let count = 1; count <= 6; count++) {
      for (let seed = 1; seed <= 24; seed++) {
        const { d, m } = bout(count, seed)
        const view = game.view!(d, -1)
        const floor = arena(0, d.layout).decks[0]
        for (const p of d.fighters.filter((p) => !p.out)) expect(Math.abs(p.x) + 90).toBeLessThan(floor.half)
        for (const t of [10500, 13800, 19100]) {
          const scene = arena(t, d.layout)
          const shown = camera(framing(390, 780, true), 1, 0, 0, t, view.layout)
          expect(shown.scene.decks).toEqual(scene.decks)
          const k = scene.decks.find((deck) => deck.id === d.ringDeck)!
          const ring = pickup(view, t)!
          expect(ring.x).toBeCloseTo(k.x)
          expect(ring.y - k.y).toBeGreaterThan(34)
          expect(ring.y - k.y).toBeLessThan(49)
        }
        routes.add(JSON.stringify(arena(6200, d.layout).decks))
        expect(arena(m.duration - 2300, d.layout).decks).toHaveLength(1)
      }
    }
    expect(routes.size).toBe(3)
  })

  it.each([16, 50, 79])(
    'warns both sides before either twin spout hits, leaving a lane between (%i ms)',
    (step) => {
      const { d, m, tick } = bout(3)
      d.layout = 1
      d.jetX = 162
      d.jetAt = 2000
      d.fighters[0].x = -162
      d.fighters[1].x = 0
      d.fighters[2].x = 162
      tick(1930, step)
      const damage = () => d.fighters.slice(0, 3).map((q) => q.damage)
      expect(damage()).toEqual([0, 0, 0])
      const before = JSON.stringify(d)
      game.tick(d, m, 0)
      expect(JSON.stringify(d)).toBe(before)
      tick(520, step)
      expect(damage()).toEqual([17, 0, 17])
    },
  )

  it('lets fighters jump the wide, low breaker instead of running to the edge', () => {
    const { d, tick, act } = bout()
    d.layout = 2
    d.jetX = 0
    d.jetAt = 1000
    d.fighters[0].x = -32
    d.fighters[1].x = 77
    tick(640)
    act('jump')
    tick(470)
    expect(d.fighters.slice(0, 2).map((p) => p.damage)).toEqual([0, 17])
  })
})

describe('Quarterdeck air game', () => {
  it('reports a life ring and a hit separately when both land in one update', () => {
    const { d, act, tick } = bout()
    const [a, b] = d.fighters
    a.x = -55
    b.x = 0
    b.damage = 15
    d.ringAt = 59
    d.ringDeck = 0
    act('jab')
    tick(66, 11)
    const shown = game.view!(d, -1).fighters[1]
    expect(shown.healAt).toBe(shown.hitAt)
    expect(shown.damage).toBe(9)
    expect(shown).toMatchObject({ healed: 15, impact: 9 })
  })

  it.each([10, 50, 79])('launches on a rising jab, then links one aerial smash (%i ms)', (step) => {
    const { d, tick, act } = bout()
    const [a, b] = d.fighters
    a.x = -30
    b.x = 24
    act('jump')
    act('jab')
    tick(130, step)
    expect(b.damage).toBe(12)
    expect(b.vy).toBeGreaterThan(430)
    expect(b.deck).toBe(-1)
    tick(270, step)
    act('smash')
    tick(330, step)
    expect(b.damage).toBe(37)
    expect(a.dealt).toBe(37)
    expect(a.comboAt).toBeGreaterThan(600)
  })

  it('lets a rising glove reach above a jab and lets a defender dodge it', () => {
    for (const dodge of [false, true]) {
      const { d, act, tick, m } = bout()
      const [a, b] = d.fighters
      a.x = -34
      Object.assign(b, { x: 19, y: 115, deck: -1 })
      act('jump')
      act('jab')
      if (dodge) {
        m.people[1].pad.steer = -1
        act('dash', 1)
      }
      tick(158)
      expect(b.damage).toBe(dodge ? 0 : 12)
      if (dodge) expect(b.counterUntil).toBeGreaterThan(m.elapsed)
    }
  })

  it('spikes a falling fighter from above and only rebounds on a clean aerial hit', () => {
    for (const mode of ['air', 'ground', 'miss']) {
      const { d, act, tick, m } = bout()
      const [a, b] = d.fighters
      Object.assign(a, { x: -78, y: mode === 'ground' ? 75 : 178, deck: -1 })
      Object.assign(b, {
        x: mode === 'miss' ? 44 : -45,
        y: mode === 'ground' ? 0 : 104,
        deck: mode === 'ground' ? 0 : -1,
      })
      m.people[0].pad.go = -1
      act('smash')
      tick(150)
      expect(b.damage).toBe(mode === 'miss' ? 0 : 20)
      if (mode === 'ground') expect(b.vy).toBeGreaterThan(200)
      if (mode === 'air') {
        expect(b.vy).toBeLessThan(-360)
        expect(a.vy).toBeGreaterThan(250)
        expect(a.spikeAt).toBeGreaterThan(95)
      } else expect(a.vy).toBeLessThan(0)
    }
  })

  it('cancels an interrupted windup', () => {
    const { d, act, tick, m } = bout()
    const [a, b] = d.fighters
    a.x = -34
    b.x = 27
    act('smash')
    tick(100)
    m.people[0].locked = true
    tick(300)
    expect(b.damage).toBe(0)
  })

  it('clears early commands across a handoff', () => {
    const { d, act, tick, m } = bout()
    const [a, b] = d.fighters
    a.x = -34
    b.x = 27
    act('jab')
    tick(245)
    act('smash')
    m.people[0].bot = true
    tick(120)
    m.people[0].bot = false
    tick(250)
    expect(b.damage).toBe(9)
    expect(a.move).not.toBe('smash')
  })

  it.each([0, 1, 2])('lets the crew get their bearings before bots attack on skill %i', (difficulty) => {
    for (let seed = 1; seed <= 8; seed++) {
      const { d, m, tick } = bout(6, seed)
      m.difficulty = difficulty
      m.people.forEach((p) => (p.bot = p.i !== 0))
      tick(1250)
      expect(d.fighters.every((p) => !p.damage)).toBe(true)
      tick(2550)
      expect(d.fighters.some((p) => p.damage)).toBe(true)
    }
  })
})
