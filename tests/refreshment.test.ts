import { describe, expect, it } from 'vitest'
import { practice, type Match, type Competition } from '../shared/festival/index'
import counter, { batch, type CounterState, orders } from '../shared/festival/counter'
import breaks, {
  countFor,
  nextBeat,
  spaTarget,
  spaBand,
  pose,
  table,
  slide,
  ticket,
  cardFace,
  noteLength,
  bandSlot,
  voiceWindow,
  type BreakState,
} from '../shared/festival/break'
import { earnsGold } from '../shared/activity-perks'
import { setup } from './city-helper'
import { place } from '../shared/city'
import { normalVisibility } from '../shared/loadout'
import { settle } from '../server/awards'
import counterView from '../src/festival/counter'
import type { ViewFrame } from '../src/festival/view'
import { bestSync } from '../shared/festival/refresh-sync'

const venues = [1, 3, 5, 7, 16, 17, 18, 19, 20, 21]
const gameAt = (k: number): Competition<any> => (k < 10 ? counter : breaks)

function play(k: number, choose: (d: any, m: Match) => void, seed = 5, impairment = 0, step = 40) {
  const game = gameAt(k)
  const m = practice(k, game.duration, seed)
  m.people.forEach((a, i) => {
    a.bot = false
    a.active = i === 0
    a.impairment = impairment
  })
  const d = game.init(m)
  for (; m.elapsed <= m.duration; m.elapsed += step) {
    choose(d, m)
    if (game.tick(d, m, step / 1000)) break
  }
  return { d, m, row: game.rank(d, m)[0], end: m.elapsed }
}
describe.each(venues)('optional stop %i', (k) => {
  const game = gameAt(k)
  it('allows enough time for multiple escalating rounds', () => {
    expect(game.duration).toBeGreaterThanOrEqual(40000)
    expect(game.duration).toBeLessThanOrEqual(65000)
    expect(k < 10 ? orders : countFor(k - 16)).toBeGreaterThanOrEqual(9)
  })
  it('does not reward watching, mashing a button or tapping the controls in order', () => {
    for (const kind of ['idle', 'mash', 'cycle']) {
      let sum = 0
      for (let seed = 3; seed < 13; seed++) {
        const r = play(
          k,
          (d, m) => {
            if (kind === 'idle' || m.elapsed % 200 !== 0) return
            if (k === 1) game.act(d, m, 0, m.elapsed % 400 ? 'stop' : 'pour')
            else if (k === 3 || k === 5) game.act(d, m, 0, 'take')
            else game.act(d, m, 0, String(kind === 'mash' ? 1 : (m.elapsed / 200) % (k === 19 ? 6 : 3)))
          },
          seed,
        )
        if (kind === 'idle') expect(r.row.score).toBe(0)
        expect(earnsGold(k, r.row)).toBe(false)
        sum += r.row.score
      }
      expect(sum / 10, kind).toBeLessThan(48)
    }
  })
  it('rejects inactive, locked and premature commands on the game clock', () => {
    const m = practice(k, game.duration)
    const d = game.init(m)
    m.people[0].active = false
    m.people[1].locked = true
    for (const i of [0, 1, 2]) {
      m.elapsed = i === 2 ? -1 : 3000
      const initial = structuredClone(d.crew[i])
      for (const cmd of ['0', '1', '2', '3', '4', '5', 'pour', 'take', 'stop', '9']) game.act(d, m, i, cmd)
      expect(d.crew[i]).toEqual(initial)
    }
  })
})

function playOrder(d: CounterState, m: Match) {
  const p = m.people[0],
    a = d.crew[0]
  if (a.next > m.elapsed || a.n >= orders) return
  const b = batch(d, 0, m.elapsed, p.impairment, p.edge)
  const ready = !b.timed ? b.t >= 0.64 : Math.abs(b.level - b.aim) < b.tolerance * 0.44
  if (b.kind === 'stir' || b.kind === 'season') {
    if (b.t >= 0.4) counter.act(d, m, 0, String(b.recipe))
  } else if (d.mode === 0 && !a.pour && b.t >= 0.18) counter.act(d, m, 0, 'pour')
  else if (ready) counter.act(d, m, 0, d.mode === 0 ? 'stop' : d.mode === 3 ? String(b.recipe) : 'take')
}

it.each(venues.slice(0, 4))('%i has nine playable orders, including follow-ups, at real input rates', (k) => {
  for (const step of [30, 40, 60, 80])
    for (const seed of [2, 4, 7, 18, 63, 211]) {
      const r = play(k, playOrder, seed, 0, step)
      expect(r.row.score, JSON.stringify([seed, step, r.d.crew[0]])).toBe(100)
      expect(r.row.perfect).toBe(true)
      expect(r.end).toBeGreaterThan(30000)
      expect(r.end).toBeLessThan(r.m.duration)
    }
})

it.each(venues.slice(0, 4))('%i lets you recover from a missed ticket without a false gold award', (k) => {
  const r = play(k, (d: CounterState, m) => {
    if (d.crew[0].n === 0) return
    playOrder(d, m)
  })
  expect(r.row.score).toBe(89)
  expect(r.row.perfect).toBe(false)
})

function readCues(d: BreakState, m: Match) {
  const b = d.crew[0],
    n = b.step,
    t = m.elapsed
  if (n >= countFor(d.mode)) return
  const hit = (choice = d.pattern[n]) => breaks.act(d, m, 0, String(choice))
  if (d.mode === 0) {
    const { start, fraction } = ticket(0, n, t)
    if (b.selected < 0 && t - start > 650) hit()
    else if (b.selected >= 0 && Math.abs(fraction - slide(d, n, t).target) < 0.025) hit()
  } else if (d.mode === 1) {
    const delta = spaTarget(d.pattern[n], t + 160) - b.level - b.rate * 0.15
    if (t - b.at >= 185) hit(Math.abs(delta) < 0.046 ? 1 : delta < 0 ? 0 : 2)
  } else if (d.mode === 2) {
    if (t - b.at > 430 && t > nextBeat(2, n) + 380) hit()
  } else if (d.mode === 3) {
    if (t < b.next + 120 || t - b.at < 270) return
    const choices = d.cards[table(n).group]
    hit(
      choices.findIndex(
        (v, j) =>
          !(b.cleared & (1 << j)) && j !== b.selected && (b.selected < 0 || v === choices[b.selected]),
      ),
    )
  } else if (d.mode === 4) {
    if (b.noteEnd && t >= b.noteEnd) breaks.act(d, m, 0, 'lift')
    else if (Math.abs(t - nextBeat(4, n)) < 93) hit()
  } else if (d.mode === 5) {
    const visible = pose(d, n, t)
    if (visible.fraction >= (visible.double ? 0.36 : 0.71) && visible.shown !== b.selected) hit(visible.shown)
  }
}

it.each(venues.slice(4))(
  'can actually get gold at %i by following visible cues, without frame-perfect play',
  (k) => {
    for (const step of [33, 40, 80])
      for (const seed of [3, 18, 58, 192, 1077]) {
        const r = play(k, readCues, seed, 0, step)
        expect(r.row.score, JSON.stringify([k, step, seed, r.d.crew[0]])).toBe(100)
        expect(earnsGold(k, r.row)).toBe(true)
        expect(r.end).toBeGreaterThan(30000)
        expect(r.end).toBeLessThan(r.m.duration)
      }
  },
)
it.each(venues)('%i keeps simultaneous scores independent and never pays out a locked player', (k) => {
  const game = gameAt(k)
  const m = practice(k, game.duration, 115)
  m.people[0].bot = false
  m.people[3].locked = true
  m.people[5].active = false
  const d = game.init(m)
  for (; m.elapsed <= m.duration; m.elapsed += 40) {
    if (k < 10) playOrder(d, m)
    else readCues(d, m)
    if (game.tick(d, m, 0.04)) break
  }
  const rows = game.rank(d, m)
  expect(rows).toHaveLength(5)
  expect(rows.find((r) => r.i === 0)?.score).toBe(100)
  expect(rows.find((r) => r.i === 3)?.score).toBe(0)
  expect(rows.every((r) => r.score >= 0 && r.score <= 100)).toBe(true)
})

it('narrows the actual target with intoxication and respects an earned advantage', () => {
  const m = practice(1, counter.duration)
  const d = counter.init(m)
  expect(batch(d, 0, 500, 0).tolerance).toBeGreaterThan(batch(d, 0, 500, 0.8).tolerance)
  expect(voiceWindow(13, 0.9)).toBeLessThan(voiceWindow(13, 0.5))
  expect(voiceWindow(13, 0, 1)).toBeGreaterThan(voiceWindow(13))
  expect(spaBand(6, 0.65)).toBeLessThan(spaBand(6))
})

it('can set the pitcher down on interruption without wasting a drink or judging an accidental release', () => {
  const m = practice(1, counter.duration)
  m.people[0].bot = false
  const d = counter.init(m),
    a = d.crew[0]
  counter.act(d, m, 0, 'pour')
  for (; m.elapsed < 640; m.elapsed += 40) counter.tick(d, m, 0.04)
  const start = a.level
  expect(start).toBeGreaterThan(0.15)
  counter.act(d, m, 0, 'cancel')
  counter.act(d, m, 0, 'stop')
  for (; m.elapsed < 1200; m.elapsed += 40) counter.tick(d, m, 0.04)
  expect(a).toMatchObject({ n: 0, hits: 0, level: start, pour: false })
  for (; !a.n && m.elapsed < 6000; m.elapsed += 40) {
    playOrder(d, m)
    counter.tick(d, m, 0.04)
  }
  expect(a.hits).toBe(1)
  expect(a.finalLevel).toBeCloseTo(d.targets[0], 0)
  expect(a.finalLevel).toBeGreaterThan(start)
})

it('drops captured controls on pause and lets the same player pick the pitcher up again', () => {
  const m = practice(1, counter.duration)
  m.people[0].bot = false
  const d = counter.init(m),
    a = d.crew[0]
  const frame: Partial<ViewFrame<CounterState>> = {
    time: 0,
    me: 0,
    event: { data: d, kind: 'counter', elapsed: 0, duration: m.duration, edges: [] },
    send: (cmd: string) => counter.act(d, m, 0, cmd),
    sound() {},
  }
  const f = frame as ViewFrame<CounterState>
  const view = counterView(1)
  view.key!(f, 'Space', true)
  expect(a.pour).toBe(true)
  view.cancelInputs?.(f)
  expect(a.pour).toBe(false)
  view.key!(f, 'Space', false)
  expect(a.n).toBe(0)
  view.key!(f, 'Space', true)
  expect(a.pour).toBe(true)
  view.key!(f, 'Space', false)
  expect(a.n).toBe(1)
})

it('finishes a latte with opposite stir strokes, never by holding the pitcher', () => {
  const m = practice(1, counter.duration)
  const d = counter.init(m),
    a = d.crew[0]
  Object.assign(a, { n: 8, part: 2, level: 0.89 })
  const cue = () => batch(d, 0, m.elapsed, 0)
  const first = cue().recipe
  expect(cue().kind).toBe('stir')
  counter.act(d, m, 0, 'pour')
  expect(a.pour).toBe(false)
  counter.act(d, m, 0, String(first))
  counter.act(d, m, 0, String(first))
  expect(a.part).toBe(3)
  m.elapsed = a.next + 200
  expect(cue().recipe).not.toBe(first)
  counter.act(d, m, 0, String(first))
  expect(a.hits).toBe(0)
  expect(a.issue).toMatch(/stir|direction|other way/i)
})

it('seasoning and tossing are separate decisions after lifting the last basket', () => {
  const m = practice(3, counter.duration)
  const d = counter.init(m),
    a = d.crew[0]
  Object.assign(a, { n: 8, part: 1, level: 0.74 })
  for (let j = 0; j < 2; j++) {
    const cue = batch(d, 0, m.elapsed, 0)
    expect(cue.kind).toBe('season')
    counter.act(d, m, 0, String(cue.recipe))
    m.elapsed = a.next + 200
  }
  expect(batch(d, 0, m.elapsed, 0).kind).toBe('toss')
  expect(a.hits).toBe(0)
  counter.act(d, m, 0, 'take')
  expect(a.hits).toBe(1)
  expect(a.finalPile).toHaveLength(2)
})

it('tosses fries on an upward swipe and ignores a downward drag', () => {
  const m = practice(3, counter.duration)
  const d = counter.init(m)
  Object.assign(d.crew[0], { n: 8, part: 3 })
  const frame: Partial<ViewFrame<CounterState>> = {
    time: 0,
    me: 0,
    event: { data: d, kind: 'counter', elapsed: 0, duration: m.duration, edges: [] },
    send: (cmd) => counter.act(d, m, 0, cmd),
    sound() {},
  }
  const f = frame as ViewFrame<CounterState>,
    view = counterView(3)
  view.pointer!(f, { type: 'down', id: 9, x: 160, y: 180 })
  view.pointer!(f, { type: 'move', id: 9, x: 161, y: 225 })
  expect(d.crew[0].n).toBe(8)
  view.pointer!(f, { type: 'move', id: 9, x: 160, y: 110 })
  expect(d.crew[0].hits).toBe(1)
})

it('a later sundae sways with the previous scoops and follows a well-aimed drop', () => {
  const m = practice(5, counter.duration)
  const d = counter.init(m),
    a = d.crew[0]
  Object.assign(a, { n: 8, part: 1, stack: [0.53] })
  const positions = [0, 400, 800, 1200, 1600].map((t) => batch(d, 0, t, 0).aim)
  expect(Math.max(...positions) - Math.min(...positions)).toBeGreaterThan(0.06)
  for (; !a.hits && m.elapsed < 6000; m.elapsed += 40) playOrder(d, m)
  expect(a.finalPile).toHaveLength(3)
  expect(a.hits).toBe(1)
})

it('reads takeout tickets from the marked end instead of always accepting the first item', () => {
  const m = practice(7, counter.duration)
  const d = counter.init(m)
  d.crew[0].n = 4
  d.boxes[4] = [1, 0, 2]
  const first = batch(d, 0, m.elapsed, 0)
  expect(first.recipe).toBe(2)
  for (; d.crew[0].n === 4; m.elapsed += 40) {
    if (m.elapsed > 6300) throw new Error('Bakery ticket unreachable')
    playOrder(d, m)
  }
  expect(d.crew[0].finalPile).toEqual([2, 0, 1])
})

it('moves a guest before the tray arrives, never while the player is in the marked window', () => {
  const m = practice(16, breaks.duration),
    d = breaks.init(m)
  const n = 11,
    { start, end } = ticket(0, n, 0)
  const cue = slide(d, n, start)
  expect(cue.guest).not.toBe(d.guests[n])
  for (const dt of [-0.98, 0, 0.98]) {
    const now = start + (end - start) * (cue.target + cue.tolerance * dt)
    expect(slide(d, n, now)).toMatchObject({ guest: d.guests[n], ready: true })
  }
})

it('shows reversed cigar boxes in the order the arrow expects without giving away hidden bands', () => {
  expect([0, 1, 2].map((j) => bandSlot(0, j))).toEqual([0, 1, 2])
  expect([16, 17, 18, 19, 20, 21].map((j) => bandSlot(16, j))).toEqual([5, 4, 3, 2, 1, 0])
})

it('tracks a visible card exchange before covering the table and scores its final location', () => {
  const m = practice(19, breaks.duration)
  const d = breaks.init(m),
    a = d.crew[0]
  Object.assign(a, { step: 11, picture: 0, next: 3400 })
  const row = d.cards[3]
  const first = row.map((_, j) => cardFace(d, a, j, 50))
  expect(first.filter((v, j) => v !== row[j])).toHaveLength(2)
  expect(row.map((_, j) => cardFace(d, a, j, 3270))).toEqual(row)
  m.elapsed = 3550
  expect(cardFace(d, a, 0, m.elapsed)).toBe(-1)
  const moved = first.findIndex((v, j) => v !== row[j])
  breaks.act(d, m, 0, String(moved))
  expect(cardFace(d, a, moved, m.elapsed)).toBe(row[moved])
  m.elapsed += 300
  breaks.act(d, m, 0, String(row.findIndex((v, j) => v === row[moved] && j !== moved)))
  expect(a.hits).toBe(1)
})

it('requires a sustained karaoke note to finish on its tail, with a second tap as an accessible release', () => {
  for (const action of ['lift', 'tap', 'idle']) {
    const m = practice(20, breaks.duration)
    m.people[0].bot = false
    const d = breaks.init(m),
      a = d.crew[0]
    const n = d.pattern.findIndex((_, j) => noteLength(j) > 0)
    expect(n).toBeGreaterThan(7)
    a.step = n
    m.elapsed = nextBeat(4, n)
    const note = String(d.pattern[n])
    breaks.act(d, m, 0, note)
    breaks.act(d, m, 0, 'lift')
    expect(a.hits).toBe(0)
    m.elapsed += noteLength(n)
    if (action !== 'idle') breaks.act(d, m, 0, action === 'lift' ? action : note)
    m.elapsed += 520
    breaks.tick(d, m, 0.04)
    expect(a.step).toBe(n + 1)
    expect(a.hits).toBe(action === 'idle' ? 0 : 1)
  }
})

it('does not award both photo frames when a player only copies the last pose', () => {
  const m = practice(21, breaks.duration)
  m.people[0].bot = false
  const d = breaks.init(m),
    a = d.crew[0]
  const n = (a.step = 13)
  const { start, end } = ticket(5, n, 0)
  expect(pose(d, n, start).double).toBe(true)
  m.elapsed = start + 0.76 * (end - start)
  breaks.act(d, m, 0, String(d.pattern[n]))
  m.elapsed = end
  breaks.tick(d, m, 0.04)
  expect(a.hits).toBe(0)
  expect(a.reason).toMatch(/first/i)
})

it.each(venues)(
  'pays the actual %i perk once and applies the right visibility, pass and speed effects',
  (k) => {
    const { t, s, w } = setup()
    const result = play(k, k < 10 ? playOrder : readCues)
    const festival = t.side
    const q = place(k)
    Object.assign(w.van, { x: q.x - 2, z: q.road + 2.5, yaw: Math.PI / 2, speed: 0 })
    t.syncSeats()
    festival.open(0)
    const v = w.city!.guests![0]
    v.menu = 'counter'
    festival.control(0, 'visit:solo')
    const f = festival.view(s, 0).world!.festival!
    const cash = s.players[0].cash!
    s.sus = 44
    w.people[0].visibility = 4
    const visible = normalVisibility(s, 0)
    expect(visible).toBeGreaterThan(0)
    settle(t, k, f, [result.row])
    expect(s.players[0].cash).toBe(cash + (k === 3 || k === 19 ? 21 : 7))
    expect(w.people[0].boostUntil).toBe(t.now + 43000)
    expect(!!s.players[0].safetyPass).toBe([1, 16, 20].includes(k))
    expect(normalVisibility(s, 0)).toBe(
      [5, 17, 21].includes(k) ? 0 : k === 7 || k === 18 ? visible / 2 : visible,
    )
    expect(v.result?.text).toContain('−9 Group Sus')
    expect(s.sus).toBe(35)
    const paid = s.players[0].cash
    settle(t, k, f, [result.row])
    expect(s.players[0].cash).toBe(paid)
    expect(v.result?.benefit).toMatch(/claimed/i)
    expect(s.sus).toBe(35)
  },
)

it('rewards only the pair who played together, never a bystander or a replay', () => {
  const { t, s, w } = setup(11, 6)
  const q = place(16)
  Object.assign(w.van, { x: q.x - 2, z: q.road + 2.5, yaw: Math.PI / 2, speed: 0 })
  t.syncSeats()
  for (const i of [0, 1, 2, 3, 4, 5]) {
    t.side.open(i)
    const v = w.city!.guests![i]
    v.menu = 'counter'
    if (i === 0) t.side.control(0, 'visit:invite')
    else if (i < 5) t.side.control(i, 'visit:join:' + w.city!.guests![0].session)
  }
  t.side.control(0, 'visit:start')
  const f = t.side.view(s, 0).world!.festival!
  const d = f.data as BreakState
  expect(t.side.view(s, 5).world?.festival).toBeUndefined()
  s.sus = 50
  for (let frame = 0; frame < 1500 && !w.city!.guests![0].result; frame++) {
    t.side.tick(0.04)
    if (f.elapsed < 0) continue
    for (const i of [0, 1]) {
      const b = d.crew[i],
        n = b.step
      if (n >= 8) continue
      const { start, fraction } = ticket(0, n, f.elapsed)
      const ready =
        b.selected < 0 ? f.elapsed - start >= 600 : fraction >= slide(d, n, f.elapsed).target + i * 0.025
      if (ready) t.side.control(i, 'fest:' + d.pattern[n])
    }
  }
  const out = w.city!.guests![0].result!
  expect(out.rows.map((row) => row.score)).toEqual([67, 67, 0, 0, 0])
  expect(s.sus).toBe(42)
  expect(out.text).toMatch(/sync/i)
  expect(out.text).toContain('−8 Group Sus')
  expect(w.city!.guests![5].result).toBeUndefined()
  settle(t, 16, f, out.rows.slice(0, 2))
  expect(s.sus).toBe(42)
})

it('counts each matching ticket just once, including the boundary, and drops players who leave', () => {
  const m = practice(7, counter.duration)
  for (const seat of m.people) seat.bot = false
  const d = counter.init(m),
    chosen = String(d.boxes[0][0])
  for (const [seat, ms] of [
    [0, 40],
    [1, 840],
    [2, 841],
    [3, 80],
  ]) {
    m.elapsed = ms
    const input = seat === 3 ? String((Number(chosen) + 1) % 3) : chosen
    counter.act(d, m, seat, input)
    counter.act(d, m, seat, input)
  }
  expect(bestSync(d.sync, 0, [0, 1, 2, 3])).toEqual({ other: 1, hits: 1 })
  expect(bestSync(d.sync, 0, [0, 2, 3]).hits).toBe(0)
  expect(bestSync(d.sync, 0, [0]).other).toBe(-1)
})

it('cannot turn two successful tickets or other players’ clears into the sync payout', () => {
  for (const [steps, partner] of [
    [2, 67],
    [3, 44],
    [3, 67],
  ]) {
    const { s, t, w } = setup(11, 2)
    const q = place(7)
    Object.assign(w.van, { x: q.x - 2, z: q.road + 2.5, yaw: Math.PI / 2, speed: 0 })
    t.syncSeats()
    for (const i of [0, 1]) t.side.open(i)
    const f = {
      kind: 'counter' as const,
      elapsed: 48000,
      duration: 55000,
      edges: [],
      data: { sync: { 0: [500, 1600, 2800], 1: [566, 1700, steps === 2 ? -1 : 2880] } },
    }
    s.sus = 44
    settle(t, 7, f, [
      { i: 0, score: 67, detail: 'Coffee' },
      { i: 1, score: partner, detail: 'Coffee' },
    ])
    expect(s.sus).toBe(partner === 44 ? 41 : steps === 2 ? 38 : 36)
  }
})
