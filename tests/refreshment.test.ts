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
  voiceWindow,
  type BreakState,
} from '../shared/festival/break'
import { earnsGold } from '../shared/activity-perks'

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
  if (d.mode === 0 && !a.pour && b.t >= 0.18) counter.act(d, m, 0, 'pour')
  else if (ready) counter.act(d, m, 0, d.mode === 0 ? 'stop' : d.mode === 3 ? String(b.recipe) : 'take')
}

it.each(venues.slice(0, 4))('%i has nine playable orders, including follow-ups, at real input rates', (k) => {
  for (const step of [30, 40, 60, 80])
    for (const seed of [2, 4, 7, 18, 63, 211]) {
      const r = play(k, playOrder, seed, 0, step)
      expect(r.row.score, JSON.stringify([seed, step, r.d.crew[0]])).toBe(100)
      expect(r.row.perfect).toBe(true)
      expect(r.end).toBeGreaterThan(23000)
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
    if (Math.abs(t - nextBeat(4, n)) < 93) hit()
  } else if (d.mode === 5) {
    const visible = pose(d, n, t)
    if (visible.fraction >= 0.71 && visible.shown !== b.selected) hit(visible.shown)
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
        expect(r.end).toBeGreaterThan(25000)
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
