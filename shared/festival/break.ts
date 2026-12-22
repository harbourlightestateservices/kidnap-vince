import type { Competition, Match } from './index.ts'
export const signs = [
  ['Amber', 'Stout', 'Fizz'],
  ['Cool', 'Rest', 'Heat'],
  ['Gold', 'Mint', 'Red'],
  ['Anchor', 'Star', 'Crown'],
  ['Low', 'Mid', 'High'],
  ['Flex', 'Cheers', 'Kiss'],
]
export const instructions = [
  ['Slide out the orders', 'Match the drink on the ticket.'],
  ['Keep the steam steady', 'Cool or heat to stay in the mint band at each bell.'],
  ['Remember the best man’s order', 'Watch the three bands, then pack them in order.'],
  ['Find the matching pairs', 'Remember all six cards. Turn over two at a time.'],
  ['Sing the toast', 'Hit the matching note as it reaches the mic.'],
  ['Strike a pose', 'Copy the groom before each flash.'],
]
export const outcome = [
  'One safe escape',
  'Clear visibility',
  'Reduce suspicion',
  'Cash bonus',
  'One safe escape',
  'Clear visibility',
]
type Seat = {
  hits: number
  misses: number
  at: number
  next: number
  blink: number
  stage: number
  selected: number
  pair: number
  cleared: number
  level: number
  rate: number
  step: number
  last: number
}
export type BreakState = { crew: Seat[]; mode: number; pattern: number[]; cards: number[] }
const rounds = [9, 7, 9, 3, 9, 7]
export const countFor = (mode: number) => rounds[mode]
export const spaTarget = (p: number, t: number) => 0.5 + Math.sin(p + t / 2100) * 0.17
export function nextBeat(mode: number, step: number) {
  return mode === 2
    ? Math.floor(step / 3) * 8000 + 2600
    : mode === 4
      ? 2350 + step * 2520
      : mode === 5
        ? 3250 + step * 3310
        : mode === 1
          ? 3300 + 3400 * step
          : 0
}
function judge(b: Seat, now: number, ok: boolean) {
  if (ok) b.hits++
  else b.misses++
  b.step++
  b.blink = ok ? now + 480 : -now - 480
  b.last = now
}
function tap(d: BreakState, m: Match, i: number, k: number) {
  const { elapsed: t } = m,
    a = m.people[i],
    b = d.crew[i],
    mode = d.mode
  if (!a.active || a.locked || t - b.at < 105 || b.step >= rounds[mode] || k < 0 || k > (mode === 3 ? 5 : 2))
    return
  const n = b.step
  b.at = t
  if (mode === 3) {
    if (t < 2400 || t < b.next || b.cleared & (1 << k) || b.selected === k) return
    if (b.selected < 0) {
      b.selected = k
      return
    }
    b.pair = k
    if (d.cards[k] === d.cards[b.selected]) {
      b.cleared |= (1 << k) | (1 << b.selected)
      judge(b, t, true)
    } else {
      b.misses++
      b.blink = -t - 450
    }
    b.next = t + 570
    return
  }
  if (mode === 1) {
    b.selected = k
    return
  }
  if (mode === 5) {
    if (t < nextBeat(mode, n) - 2470) return
    b.selected = k
    return
  }
  if (mode === 2 && t < nextBeat(mode, n)) return
  if (mode === 4 && t < nextBeat(mode, n) - 990) return
  if (mode === 0 && t - b.last < 440) return
  const tolerance = 550 - a.impairment * 215 + a.edge * 64
  judge(b, t, d.pattern[n] === k && (mode !== 4 || Math.abs(nextBeat(mode, n) - t) < tolerance))
}
const refreshment: Competition<BreakState> = {
  duration: 27000,
  init(m) {
    const cards = [0, 1, 2, 0, 1, 2]
    for (let j = 5; j > 0; j--) {
      const k = Math.floor(m.random() * (j + 1))
      ;[cards[k], cards[j]] = [cards[j], cards[k]]
    }
    const mode = m.stop - 16
    const pattern = Array.from({ length: 9 }, () => Math.floor(m.random() * 3))
    return {
      mode,
      cards,
      pattern,
      crew: m.people.map((a) => ({
        hits: 0,
        misses: 0,
        at: -1000,
        next: 0,
        blink: 0,
        stage: 0,
        selected: mode === 1 ? 1 : -1,
        pair: -1,
        cleared: 0,
        level: 0.52,
        rate: 0.14,
        step: 0,
        last: -700,
      })),
    }
  },
  act(d, m, i, command) {
    if (/^[0-5]$/.test(command)) tap(d, m, i, Number(command))
  },
  tick(d, m, dt) {
    const t = m.elapsed,
      mode = d.mode
    for (const a of m.people) {
      const i = a.i,
        b = d.crew[i],
        n = b.step
      if (!a.active || n >= rounds[mode]) continue
      const beat = nextBeat(mode, n)
      if (mode === 3 && b.pair >= 0 && t >= b.next) b.selected = b.pair = -1
      const clever = 0.76 + 0.05 * m.difficulty - 0.23 * a.impairment
      if (a.bot && !a.locked && t >= b.stage) {
        b.stage = t + 530 + m.random() * 720
        let k = d.pattern[n]
        const ok = m.random() < clever
        if (mode === 3) {
          const choices = d.cards.map((_, j) => j).filter((j) => !(b.cleared & (1 << j)) && b.selected !== j)
          k =
            choices.find((j) => ok && d.cards[b.selected] === d.cards[j]) ??
            choices[Math.floor(m.random() * choices.length)]
        } else if (mode === 1) k = b.level > spaTarget(d.pattern[n], t) + 0.02 ? 0 : 2
        else if (mode === 4 && t < beat - 175) {
          b.stage = beat - 125 + m.random() * 245
          continue
        } else if (!ok) k = (k + 1) % 3
        tap(d, m, i, k)
      }
      if (mode === 1) {
        const desired = (b.selected - 1) * 0.235 + Math.sin(t / 1260 + i * 0.4) * 0.09
        b.rate += (desired - b.rate) * Math.min(1, dt * 4.6)
        b.level = Math.min(0.99, Math.max(0.01, b.level + b.rate * dt))
        if (t >= beat)
          judge(
            b,
            t,
            b.at > b.last &&
              Math.abs(b.level - spaTarget(d.pattern[n], t)) < 0.215 - 0.08 * a.impairment + 0.02 * a.edge,
          )
      }
      if (mode === 2 && t >= Math.floor(n / 3) * 8000 + 7999)
        while (b.step < 3 * (1 + Math.floor(n / 3))) judge(b, t, false)
      if (mode === 4 && t > beat + 630) judge(b, t, false)
      if (mode === 5 && t >= beat) {
        judge(b, t, b.selected === d.pattern[n])
        b.selected = -1
      }
    }
    return m.people.every(
      (a) => !a.active || (d.crew[a.i].step === rounds[mode] && t - d.crew[a.i].last >= 890),
    )
  },
  rank(d, m) {
    return m.people
      .filter((a) => a.active)
      .map((a) => {
        const b = d.crew[a.i],
          n = rounds[d.mode]
        const perfect = b.hits === n && b.misses === 0
        return {
          i: a.i,
          score: Math.max(
            0,
            Math.round((100 * b.hits) / n) - (d.mode === 3 ? Math.min(50, b.misses * 8) : 0),
          ),
          perfect,
          detail: perfect
            ? 'Perfect'
            : b.hits + ' / ' + n + (d.mode === 3 ? ' · ' + b.misses + ' misses' : ''),
        }
      })
      .sort((a, b) => b.score - a.score || d.crew[a.i].last - d.crew[b.i].last)
  },
}
export default refreshment
