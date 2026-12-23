import { describe, expect, it } from 'vitest'
import { practice } from '../shared/festival'
import create from '../src/festival/pottery'
import { fireButton, layout } from '../src/festival/pottery-ui'
import { bands, Clay, radius, sculpt } from '../src/festival/pottery-models'
import { horizon } from '../src/festival/pottery-art'
import type { ViewFrame } from '../src/festival/view'
import type { PotteryState } from '../shared/festival/pottery'
import { Mesh } from 'three'
import pottery, {
  currentPiece,
  canFire,
  leaders,
  pieceAt,
  pressTime,
  shapeWindow,
  showTime,
  stampAt,
  stampWindow,
} from '../shared/festival/pottery'

function studio(seed = 7) {
  const m = practice(11, pottery.duration, seed)
  m.people.forEach((a) => (a.bot = false))
  const d = pottery.init(m),
    p = d.crew[0],
    a = m.people[0]
  function tick(ms = 50, step = 50) {
    let done = false
    while (ms > 0) {
      const delta = Math.min(ms, step)
      m.elapsed += delta
      ms -= delta
      done = Boolean(pottery.tick(d, m, delta / 1000))
    }
    return done
  }
  const command = (cmd: string) => pottery.act(d, m, 0, cmd)
  const target = () => pieceAt(d.seed, p.made).shape[p.band]
  const pull = (r = target()) => command('pull:' + p.made + ':' + p.band + ':' + r)
  function shape() {
    for (let k = 0; k < 3; k++) {
      pull()
      tick(1150)
      expect(p.band).toBe(k + 1)
    }
  }
  function onMark() {
    for (let n = 0; n < 35 && Math.abs(stampAt(p, m.elapsed)) > 0.068; n++) tick()
    command('stamp:' + p.made)
  }
  return { m, a, d, p, tick, command, pull, shape, onMark, target }
}

describe('Kiln It • the wheel', () => {
  it('earns a quick fire with two centred bands and trades away the star and stamp points', () => {
    const { p, shape, command, tick } = studio()
    expect(canFire(p)).toBe(false)
    shape()
    const pts = p.quality
    expect(canFire(p)).toBe(true)
    command('fire:1')
    expect(p.made).toBe(0)
    for (let i = 0; i < 30; i++) command('fire:0')
    command('stamp:0')
    expect(p).toMatchObject({ made: 1, stars: 0, quality: pts, band: 4, rushed: true })
    tick(showTime + 100)
    expect(p.rushed).toBeUndefined()
    shape()
    command('fire:0')
    expect(p.made).toBe(1)
    command('fire:1')
    expect(p.made).toBe(2)
  })
  it('does not let rough work, a missed stamp or a frozen seat cash in a quick fire', () => {
    const { m, a, p, shape, command, onMark } = studio()
    shape()
    p.exact = 4
    command('fire:0')
    expect(p.made).toBe(0)
    p.exact = 5
    expect(canFire(p)).toBe(true)
    a.locked = true
    command('fire:0')
    expect(p.made).toBe(0)
    a.locked = false
    m.elapsed = p.at
    command('stamp:0')
    expect(p.misses).toBe(1)
    command('fire:0')
    expect(p.made).toBe(0)
    onMark()
    expect(p.made).toBe(1)
    expect(p.stars).toBe(0)
  })
  it('rewards a timed gold stamp with a faster next wheel and drops that pace after rushing', () => {
    const gold = studio(), fast = studio()
    gold.shape()
    fast.shape()
    gold.onMark()
    fast.command('fire:0')
    for (const game of [gold, fast]) {
      game.tick(showTime + 50)
      game.pull()
      game.tick(100)
    }
    expect(Math.abs(gold.p.r[0] - 50)).toBeGreaterThan(Math.abs(fast.p.r[0] - 50))
    for (const game of [gold, fast]) {
      game.shape()
      game.command('fire:1')
      game.tick(showTime + 50)
      game.pull()
      game.tick(100)
    }
    expect(gold.p.r).toEqual(fast.p.r)
    expect(gold.p.stars).toBe(1)
  })
  it('takes pressure off before reversing a hard squeeze and settles to a stop without drifting', () => {
    const { a, p, tick, target } = studio()
    const push = -Math.sign(target() - 50)
    a.pad.steer = push
    tick(175, 25)
    const rim = p.r[0]
    a.pad.steer = -push
    tick(25, 25)
    expect((p.r[0] - rim) * push).toBeGreaterThan(0)
    tick(135, 15)
    expect((p.r[0] - rim) * push).toBeLessThan(0)
    a.pad.steer = 0
    tick(230)
    const rest = p.r[0]
    tick(700)
    expect(p.r[0]).toBe(rest)
  })
  it('carries centred work into the next pull and gives a better stamp window than rough work', () => {
    const smooth = studio(),
      rough = studio()
    for (let k = 0; k < 3; k++) {
      smooth.pull()
      const wide = rough.target()
      rough.pull(wide - Math.sign(wide - 50) * 7)
      if (k === 1) {
        smooth.tick(100)
        rough.tick(100)
        expect(Math.abs(smooth.p.r[1] - 50)).toBeGreaterThan(Math.abs(rough.p.r[1] - 50))
      }
      smooth.tick(990)
      rough.tick(990)
      expect(rough.p.band).toBe(k + 1)
    }
    expect(smooth.p.quality).toBeGreaterThan(rough.p.quality)
    expect(stampWindow(smooth.p)).toBeGreaterThan(stampWindow(rough.p))
    smooth.onMark()
    smooth.tick(showTime + 100)
    expect(stampWindow(smooth.p)).toBeLessThan(0.54)
  })
  it('releases pressure on cancellation, ignores stale releases and detaches the profile in snapshots', () => {
    const { d, p, pull, tick, command } = studio()
    pull()
    tick(50)
    command('lift:0:2')
    expect(p.aim).not.toBe(-1)
    command('lift:0:0')
    expect(p.aim).toBe(-1)
    tick(800)
    expect(p.band).toBe(0)
    const snapshot = pottery.view!(d, 1)
    snapshot.crew[0].r[0] = 100
    expect(p.r[0]).not.toBe(100)
  })
  it('gives everyone the same shuffled set of 17 sculptures and rotates glazes on return visits', () => {
    const starts = new Set<string>()
    const glazes = new Set<number>()
    for (let seed = 40; seed < 440; seed += 7) {
      const { d } = studio(seed)
      const shapes = Array.from({ length: 17 }, (_, i) => pieceAt(d.seed, i))
      for (const q of shapes) glazes.add(q.glaze)
      starts.add(shapes[0].name)
      expect(new Set(shapes.map((s) => s.id)).size).toBe(17)
      for (const p of shapes) {
        expect(p.shape.every((v) => v > 5 && v < 99 && Math.abs(v - 50) > 10)).toBe(true)
      }
      expect(shapes[2]).toEqual(pieceAt(d.seed, 2))
    }
    expect(starts.size).toBeGreaterThan(7)
    expect(glazes.size).toBeGreaterThan(2)
  })
  it('treats pulls as goals, moves over time, then latches only a settled band', () => {
    const { p, a, tick, command, pull, target } = studio()
    const radius = target()
    for (let k = 0; k < 50; k++) pull()
    expect(p.r).toEqual([50, 50, 50])
    tick()
    expect(Math.abs(p.r[0] - 50)).toBeCloseTo(3.8)
    pull(radius < 50 ? 0 : 100)
    tick(1600)
    expect(p.band).toBe(0)
    pull()
    tick(pressTime - 50)
    expect(p.band).toBe(0)
    tick(1000)
    expect(p.band).toBe(1)
    expect(p.r[0]).toBe(radius)
    command('pull:0:0:56')
    tick(500)
    expect(p.r[1]).toBe(50)
    a.pad.steer = -1
    tick(80)
    expect(p.r[1]).toBeLessThan(50)
  })
  it('rejects forged counts, extra segments, wrong stages, stale stamps and out-of-range radii', () => {
    const { d, m, p, command, shape, onMark, tick } = studio()
    for (const c of [
      'stamp:0',
      'pull:0:9:2',
      'pull:0:0:101',
      'pull:0:0:NaN',
      'pull:-1:0:10',
      'pull:0:0:-1',
      'pull:1:0:20',
      'pull:0:0:60:99',
      'score:1000',
      '__proto__',
      'pull:0:0:2.4',
    ])
      command(c)
    pottery.act(d, m, 8, 'pull:0:0:60')
    tick(2500)
    expect(p.aim).toBe(-1)
    expect(p.r).toEqual([50, 50, 50])
    shape()
    onMark()
    expect(p.made).toBe(1)
    expect(p.stars).toBe(1)
    expect(currentPiece(p)).toBe(0)
    expect(p.band).toBe(4)
    tick(showTime + 100)
    expect(currentPiece(p)).toBe(1)
    command('pull:0:0:70')
    expect(p.aim).toBe(-1)
    shape()
    command('stamp:0')
    expect(p.made).toBe(1)
  })
  it('lets the keyboard finish every profile across room tick rates and impairment', () => {
    for (const step of [17, 50, 80]) {
      const { a, p, m, tick, target, onMark } = studio()
      // Exercise a full catalogue even if slower room ticks span two rounds.
      m.duration *= 2
      a.edge = -1
      a.impairment = 1
      for (let n = 0; n < 17; n++) {
        for (let band = 0; band < 3; band++) {
          a.pad.steer = Math.sign(target() - 50)
          for (let ms = 0; ms < 1500 && p.band === band; ms += step) tick(step, step)
          a.pad.steer = 0
          expect(p.band).toBe(band + 1)
        }
        onMark()
        expect(p.made).toBe(n + 1)
        tick(showTime + 50)
      }
    }
  })
  it('widens the timing band after a miss, briefly debounces taps and awards no gold for a retry', () => {
    const { p, m, tick, shape, onMark, command } = studio()
    shape()
    m.elapsed = p.at
    const initial = stampWindow(p)
    for (let i = 0; i < 10; i++) command('stamp:0')
    expect(p.misses).toBe(1)
    expect(stampWindow(p)).toBeGreaterThan(initial)
    tick(100)
    command('stamp:0')
    expect(p.misses).toBe(1)
    onMark()
    expect(p.made).toBe(1)
    expect(p.stars).toBe(0)
    expect(p.star).toBe(false)
  })
  it('uses only match time, clears ongoing touches through lockout, and stops at the deadline', () => {
    const { p, m, a, d, command, pull, tick } = studio()
    m.elapsed = -1
    pull()
    expect(p.aim).toBe(-1)
    m.elapsed = 0
    pull()
    tick(100)
    const paused = JSON.parse(JSON.stringify(d))
    pottery.tick(d, m, 0)
    expect(paused).toEqual(d)
    a.locked = true
    tick(600)
    pull()
    expect(p.aim).toBe(-1)
    expect(p.r).toEqual(paused.crew[0].r)
    a.locked = false
    m.elapsed = m.duration - 50
    expect(tick()).toBe(true)
    const result = JSON.stringify(d)
    command('pull:0:0:7')
    tick(1000)
    expect(JSON.stringify(d)).toBe(result)
  })
  it('applies mushroom bonuses and wobble to both the pull and the stamp', () => {
    const { a, p, d, m, tick, pull } = studio()
    a.impairment = 0.9
    a.edge = -1
    m.people[1].edge = 1
    pull()
    pottery.act(d, m, 1, 'pull:0:0:' + p.aim)
    tick(100)
    const gift = d.crew[1]
    expect(shapeWindow(gift)).toBeGreaterThan(shapeWindow(p))
    expect(stampWindow(gift)).toBeGreaterThan(stampWindow(p))
    expect(Math.abs(gift.r[0] - 50)).toBeGreaterThan(Math.abs(p.r[0] - 50))
  })
})

describe('Kiln It • a race to the last pot', () => {
  it('gives a bot at the bell the same earned shortcut and deadline as a human', () => {
    const { p, a, m, tick, shape, command } = studio()
    shape()
    a.bot = true
    m.elapsed = m.duration - 360
    p.at = m.elapsed - 300
    tick(50)
    expect(p.made).toBe(1)
    expect(p.rushed).toBe(true)
    const late = studio()
    late.shape()
    late.m.elapsed = late.m.duration
    late.command('fire:0')
    expect(late.p.made).toBe(0)
    command('fire:1')
    expect(p.made).toBe(1)
  })
  it('keeps number made ahead of stars, precision, last completion and the final draw', () => {
    const { m, d } = studio()
    d.crew.forEach((p, i) =>
      Object.assign(p, {
        made: i === 5 ? 2 : 1,
        stars: i === 5 || i === 4 ? 0 : 1,
        quality: i === 1 ? 301 : 300,
        last: i === 2 ? 4300 : 5600,
      }),
    )
    const results = pottery.rank(d, m)
    expect(results.slice(0, 3).map((r) => r.i)).toEqual([5, 1, 2])
    expect(results.at(-1)?.i).toBe(4)
    expect(results[0].detail).toBe('2 pots · 0 stars')
    expect(results[1].perfect).toBe(true)
    expect(results.every((p, i) => !i || p.score < results[i - 1].score)).toBe(true)
  })
  it('guarantees a single winner even if everyone waits, and varies the exact dead-heat draw across seeds', () => {
    const wins = new Set<number>()
    for (let seed = 1; seed < 40; seed++) {
      const { m, d } = studio(seed)
      const results = pottery.rank(d, m)
      expect(new Set(results.map((v) => v.score)).size).toBe(6)
      expect(new Set(results.map((v) => v.detail)).size).toBe(6)
      expect(results.map((p) => p.i)).toEqual(leaders(d, [0, 1, 2, 3, 4, 5]))
      wins.add(results[0].i)
    }
    expect(wins.size).toBe(6)
  })
  it('handles disconnect, takeover, rejoin and removal without controlling an inactive seat', () => {
    const { m, a, p, d, tick, shape, pull } = studio()
    shape()
    a.bot = true
    tick(9500)
    expect(p.made).toBeGreaterThan(0)
    a.bot = false
    const made = p.made
    tick(5000)
    expect(p.made).toBe(made)
    for (const b of m.people) b.active = b.i === 4
    const before = JSON.stringify(p)
    pull()
    tick(3000)
    expect(JSON.stringify(p)).toBe(before)
    expect(pottery.rank(d, m).map((a) => a.i)).toEqual([4])
    m.people[4].active = false
    expect(pottery.rank(d, m)).toEqual([])
  })
  it('keeps bot progress reproducible, distinct across all settings, and small to transmit', () => {
    function run(difficulty: number) {
      const { d, m, tick } = studio(42)
      m.difficulty = difficulty
      m.people.forEach((a) => (a.bot = true))
      tick(31050)
      expect(JSON.stringify(d).length).toBeLessThan(1250)
      expect(tick(m.duration - m.elapsed)).toBe(true)
      const ranks = pottery.rank(d, m)
      expect(ranks.every((s) => s.score > 0)).toBe(true)
      return d.crew.reduce((sum, p) => sum + p.made, 0)
    }
    const normal = run(1)
    expect(run(1)).toBe(normal)
    expect(run(0)).toBeLessThan(normal - 6)
    expect(run(2)).toBeGreaterThan(normal + 6)
  })
})

describe('Kiln It • client', () => {
  it.each([[320, 513], [390, 796], [568, 272], [1366, 720]])(
    'has distinct stamp and quick fire targets at %i × %i', (w, h) => {
      const { p, d, m, shape } = studio()
      shape()
      const view = create()
      const sent: string[] = []
      const f = {
        w, h, touch: true, time: m.elapsed, me: 0, event: { data: d },
        send: (c: string) => sent.push(c), sound: () => {},
      } as unknown as ViewFrame<PotteryState>
      const bar = layout(w, h).bar
      const b = fireButton(bar)
      expect(Math.min(b.w, b.h)).toBeGreaterThanOrEqual(44)
      view.pointer!(f, { id: 1, type: 'down', x: b.x + b.w / 2, y: b.y + b.h / 2 })
      expect(sent).toEqual(['fire:0'])
      f.time += 250
      view.pointer!(f, { id: 2, type: 'down', x: bar.x + bar.w * 0.87, y: b.y + b.h / 2 })
      expect(sent.at(-1)).toBe('stamp:0')
      f.time += 250
      view.key!(f, 'KeyE', true)
      expect(sent.at(-1)).toBe('fire:0')
      p.misses++
      f.time += 250
      view.key!(f, 'KeyE', true)
      expect(sent).toHaveLength(3)
      view.dispose!()
    },
  )
  it('uses new glaze designs and gilds a star without mutating the matched profile', () => {
    const clay = new Clay(true)
    const item = pieceAt(3, 0)
    function coat(glaze: number, gilded = false) {
      clay.update({ ...item, glaze }, item.shape, 1, 4, 0, gilded)
      return clay.geo.getAttribute('color').array.slice()
    }
    const enamel = coat(0)
    const shape = clay.geo.getAttribute('position').array.slice()
    for (const v of [coat(1), coat(2), coat(0, true)]) {
      expect(v.some((c, i) => c !== enamel[i])).toBe(true)
    }
    expect(clay.geo.getAttribute('position').array).toEqual(shape)
    clay.dispose()
  })
  it('keeps both hand controls and every band of the clay on the playable canvas', () => {
    for (const [w, h] of [
      [320, 480],
      [390, 796],
      [568, 272],
      [844, 342],
      [768, 932],
      [1366, 720],
      [1920, 1032],
    ]) {
      const l = layout(w, h)
      expect(l.bar.h - 12).toBeGreaterThanOrEqual(44)
      expect(l.bar.button - 8).toBeGreaterThanOrEqual(44)
      expect(l.bar.y + l.bar.h).toBeLessThan(h)
      for (let i = 0; i < 17; i++) {
        const piece = pieceAt(i, 0)
        for (const [k, y] of bands.entries()) {
          const x = radius(piece.shape[k]) * l.scale
          const target = l.base - y * piece.height * horizon * l.scale
          expect(l.cx - x).toBeGreaterThan(8)
          expect(l.cx + x).toBeLessThan(w - 8)
          expect(target).toBeGreaterThan(l.top)
          expect(target).toBeLessThan(l.bar.y)
        }
      }
    }
  })
  it.each([[320, 520], [390, 796], [568, 272], [1360, 762]])(
    'keeps the followed sculpture and its score above the gallery at %i × %i',
    (w, h) => {
      const l = layout(w, h, true)
      expect(l.base).toBeLessThan(h - 113)
      if (!l.wide) expect(l.bar.y + l.bar.h).toBeLessThan(h - 116)
    },
  )
  it('bounds rapid drags, releases arrows and treats tap and Space as the same stamp', () => {
    const { d, p } = studio()
    const server: string[] = [],
      steering: number[] = []
    const view = create()
    const input: Pick<
      ViewFrame<PotteryState>,
      'w' | 'h' | 'time' | 'touch' | 'me' | 'event' | 'send' | 'axis' | 'sound'
    > = {
      w: 390,
      h: 796,
      time: 1000,
      touch: true,
      me: 0,
      event: { kind: 'pottery', elapsed: 1000, duration: pottery.duration, edges: [], data: d },
      send: (value: string) => {
        server.push(value)
      },
      axis: (value: number) => {
        steering.push(value)
      },
      sound: () => {},
    }
    const f = input as ViewFrame<PotteryState>
    const l = layout(f.w, f.h)
    const pointer = (type: 'down' | 'move' | 'up' | 'cancel', x: number, y: number) =>
      view.pointer!(f, { type, id: 1, x, y })
    const y = l.base - bands[0] * pieceAt(d.seed, 0).height * l.scale * horizon
    pointer('down', l.cx, y)
    for (let i = 0; i < 100; i++) {
      f.time += 10
      pointer('move', l.cx + i, y)
    }
    pointer('up', l.cx + 100, y)
    expect(server.length).toBeLessThanOrEqual(8)
    expect(server.length).toBeGreaterThanOrEqual(6)
    pointer('down', l.bar.x + 15, l.bar.y + 25)
    pointer('cancel', l.bar.x + 15, l.bar.y + 25)
    expect(steering).toEqual([-1, 0])
    pointer('down', l.bar.x + 15, l.bar.y + 25)
    view.cancelInputs?.(f)
    expect(steering).toEqual([-1, 0, -1, 0])
    pointer('down', l.cx, y)
    pointer('cancel', l.cx, y)
    expect(server.at(-1)).toBe('lift:0:0')
    p.band = 3
    f.time += 500
    view.key!(f, 'Space', true)
    for (let i = 0; i < 100; i++) pointer('down', l.cx, y)
    expect(server.filter((c) => c === 'stamp:0')).toHaveLength(1)
    f.time += 500
    pointer('down', l.cx, y)
    expect(server.filter((c) => c === 'stamp:0')).toHaveLength(2)
    view.dispose!()
  })
  it('reuses the surface across pulls and builds separate final additions for each glazed shape', () => {
    const clay = new Clay(true)
    const positions = clay.geo.getAttribute('position')
    for (let i = 0; i < 17; i++) {
      const q = pieceAt(i, 0)
      clay.update(q, q.shape, 1, 3)
      expect(clay.geo.getAttribute('position')).toBe(positions)
      expect(positions.array.every(Number.isFinite)).toBe(true)
      expect(clay.geo.getAttribute('normal').array.every(Number.isFinite)).toBe(true)
      const model = sculpt(q)
      for (const part of [model.body, model.stamp]) {
        expect(part.children).toHaveLength(1)
        const mesh = part.children[0] as Mesh
        expect(mesh.geometry.getAttribute('position').array.every(Number.isFinite)).toBe(true)
        mesh.geometry.dispose()
        if (!Array.isArray(mesh.material)) mesh.material.dispose()
      }
    }
    clay.dispose()
  })
  it('displaces wet clay either side of a pull without moving the foot or the guide', () => {
    const clay = new Clay(true)
    const q = pieceAt(773, 0)
    const shape: [number, number, number] = [42, 71, 64]
    const sample = (force: number) => {
      clay.update(q, shape, 0, 1, force)
      const a = clay.geo.getAttribute('position')
      return [2, 24, 31, 38].map((row) => a.getZ(row * 48))
    }
    const still = sample(0),
      pinch = sample(-1),
      pull = sample(1)
    expect(pinch[0]).toBeCloseTo(still[0], 4)
    expect(pinch[1]).toBeGreaterThan(still[1] + 0.009)
    expect(pull[3]).toBeLessThan(still[3] - 0.009)
    expect(Math.abs(pull[2] - still[2])).toBeLessThan(0.004)
    expect(sample(0)).toEqual(still)
    clay.dispose()
  })
})
