import type { Competition } from './index.ts'

export const counterHelp = [
  ['Run the coffee bar', 'Hold to pour. Release in mint. On lattes, make a second pour for milk.'],
  ['Golden fries', 'Lift in mint, then tap again to season the later batches.'],
  ['Build the sundae', 'Drop each scoop in mint. Land the next scoop above the stack.'],
  [
    'Pack the pastries',
    'Match every item from left to right. After the first box, tap as the ticket reaches mint.',
  ],
] as const
export const pastry = ['Ring', 'Roll', 'Tart']
export type Order = {
  n: number
  hits: number
  perfect: number
  last: number
  pour: boolean
  level: number
  stamp: number
  next: number
  result: number
  stack: number[]
  part: number
  precise: boolean
  until: number
  issue: string
  tried: number
  finalLevel: number
  finalPile: number[]
}
export type CounterState = { mode: number; targets: number[]; crew: Order[]; boxes: number[][] }
export const orders = 9
export const drip = 0.04
const ticketTime = 6200
const steps = [
  [1, 1, 2, 2, 2, 1, 2, 2, 2],
  [1, 1, 2, 2, 2, 2, 2, 2, 2],
  [1, 2, 2, 2, 3, 2, 3, 3, 3],
  [1, 2, 2, 3, 3, 3, 3, 4, 4],
]
export const partsFor = (mode: number, n: number) => steps[mode][Math.min(orders - 1, n)]
const speed = [0.33, 0.4, 0.34, 0.46, 0.38, 0.48, 0.41, 0.51, 0.46]

// The strip, physical props and hit validation all use the same cue. A new
// phase starts on the match clock, so a raid never eats into a ticket.
export function batch(d: CounterState, i: number, elapsed: number, impairment: number, edge = 0) {
  const a = d.crew[i],
    n = Math.min(orders - 1, a.n),
    target = d.targets[n],
    extra = a.part > 0
  const t = Math.max(0, elapsed - a.stamp) / 1000,
    difficulty = n / (orders - 1),
    speedUp = 1 + impairment * 0.22,
    parts = partsFor(d.mode, n)
  let level = a.level,
    mark = extra ? 0.875 : target
  if (d.mode === 1) {
    if (extra) {
      level = 0.5 - 0.46 * Math.cos(t * (2.28 + 0.43 * difficulty) * speedUp)
      mark = target
    } else {
      level = Math.min(1, t * (0.255 + 0.11 * difficulty) * speedUp)
      mark = 0.67 + target * 0.088
    }
  } else if (d.mode === 2) {
    const drift = 0.5 - 0.464 * Math.cos(t * (1.51 + difficulty * 0.69) * speedUp)
    level = (n + a.part) % 2 === 1 ? 1 - drift : drift
    mark = a.stack.at(-1) ?? 0.5
  } else if (d.mode === 3) {
    level = Math.min(1, t * (0.61 + 0.24 * difficulty) * speedUp)
    mark = 0.64
  }
  const tolerance =
    [0.118, extra ? 0.174 : 0.113, 0.194, 0.248][d.mode] *
    (1 - 0.27 * impairment - 0.24 * difficulty + 0.065 * edge)
  const aim = d.mode === 0 ? mark - drip : mark
  const recipe = d.boxes[n][a.part] ?? 0
  const timed = d.mode !== 3 || n !== 0
  return { level, mark, aim, tolerance, recipe, t, parts, timed }
}

function closeOrder(a: Order, score: number, now: number, reason = '') {
  if (score > 0) a.hits++
  if (score === 2) a.perfect++
  a.result = score
  a.issue = reason
  a.last = now
  a.n++
  a.pour = false
  a.next = now + 1030
  a.stamp = a.next
  a.until = a.next + ticketTime
  a.level = 0
  a.part = 0
  a.finalLevel = a.level
  a.finalPile = a.stack
  a.stack = []
  a.precise = true
}

export default {
  duration: 55000,
  init(m) {
    const mode = (m.stop - 1) / 2
    const targets = Array.from({ length: orders }, (_, n) =>
      mode === 0 && partsFor(mode, n) > 1 ? 0.34 + m.random() * 0.18 : 0.36 + m.random() * 0.42,
    )
    return {
      mode,
      targets,
      boxes: targets.map((t, n) =>
        Array.from({ length: partsFor(3, n) }, (_, j) =>
          j === 0 ? Math.max(0, Math.min(2, Math.floor((t - 0.36) * 7))) : Math.floor(m.random() * 3),
        ),
      ),
      crew: m.people.map(() => ({
        n: 0,
        hits: 0,
        perfect: 0,
        last: -1000,
        pour: false,
        level: 0,
        stamp: 0,
        next: 0,
        result: 0,
        stack: [],
        part: 0,
        precise: true,
        until: ticketTime,
        issue: '',
        tried: -500,
        finalLevel: 0,
        finalPile: [],
      })),
    }
  },
  act(d, m, i, cmd) {
    const a = d.crew[i],
      time = m.elapsed,
      p = m.people[i]
    if (!p?.active || p.locked || time < a.next || time >= a.until || a.n >= orders) return
    const { aim, tolerance, recipe, level, timed, parts } = batch(d, i, time, p.impairment, p.edge)
    if (d.mode === 0) {
      if (cmd === 'pour') {
        a.pour = true
        return
      }
      if (cmd !== 'stop' || !a.pour) return
      a.pour = false
    } else if (d.mode === 3) {
      if (!/^[0-2]$/.test(cmd)) return
      if (Number(cmd) !== recipe) {
        closeOrder(a, 0, time, 'Wrong pastry')
        return
      }
    } else if (cmd !== 'take') return
    const gap = timed ? Math.abs(level - aim) : 0
    if (gap > tolerance) {
      const wrong = level < aim
      const issue =
        d.mode === 0
          ? wrong
            ? 'Short pour'
            : 'Overflow'
          : d.mode === 1 && !a.part
            ? wrong
              ? 'Too pale'
              : 'Burnt'
            : d.mode === 2
              ? wrong
                ? 'Fell left'
                : 'Fell right'
              : wrong
                ? 'Too early'
                : 'Too late'
      closeOrder(a, 0, time, issue)
      return
    }
    if (gap > tolerance * 0.52) a.precise = false
    if (d.mode === 2) a.stack.push(level)
    if (++a.part === parts) {
      a.level = d.mode === 1 ? 0.74 : d.mode === 0 ? Math.min(1, level + drip) : level
      closeOrder(a, a.precise ? 2 : 1, time)
      return
    }
    a.level = d.mode === 0 ? Math.min(1, level + drip) : 0
    a.next = time + (d.mode === 3 ? 210 : 415)
    a.stamp = a.next
  },
  tick(d, m, dt) {
    let done = true
    for (const p of m.people) {
      const a = d.crew[p.i]
      if (!p.active || (a.n >= orders && a.next <= m.elapsed)) continue
      done = false
      if (a.next > m.elapsed || a.n >= orders) continue
      const b = batch(d, p.i, m.elapsed, p.impairment, p.edge)
      if (
        m.elapsed >= a.until ||
        (d.mode === 1 && !a.part && b.level >= 1) ||
        (d.mode === 3 && b.timed && b.level > b.aim + b.tolerance)
      ) {
        closeOrder(a, 0, m.elapsed, d.mode === 1 && !a.part ? 'Burnt' : 'Time’s up')
        continue
      }
      if (p.bot && !p.locked) {
        const reverse = d.mode === 2 && (a.part + a.n) % 2 === 1
        const ready = !b.timed
          ? b.t > 0.94
          : (reverse ? b.aim - b.level : b.level - b.aim) >= -b.tolerance * 0.4
        if (d.mode === 0 && !a.pour) this.act(d, m, p.i, 'pour')
        else if (ready && a.tried < a.stamp) {
          a.tried = m.elapsed
          const miss = m.random() > 0.86 + 0.04 * m.difficulty - 0.18 * p.impairment
          if (d.mode === 3) this.act(d, m, p.i, String((b.recipe + Number(miss)) % 3))
          else if (!miss) this.act(d, m, p.i, d.mode === 0 ? 'stop' : 'take')
        }
      }
      if (d.mode === 0 && a.pour) {
        if (p.locked) {
          a.pour = false
          continue
        }
        a.level += dt * (a.part ? 0.32 + a.n * 0.016 : speed[a.n]) * (1 + 0.22 * p.impairment)
        if (a.level > 1) closeOrder(a, 0, m.elapsed, 'Overflow')
      }
    }
    return done
  },
  rank(d, m) {
    return m.people
      .filter((p) => p.active)
      .map(({ i }) => {
        const a = d.crew[i]
        return {
          i,
          score: Math.round((100 * a.hits) / orders),
          perfect: a.hits === orders,
          detail: a.hits + ' / ' + orders + ' served · ' + a.perfect + ' precise',
        }
      })
      .sort(
        (a, b) =>
          b.score - a.score ||
          d.crew[b.i].perfect - d.crew[a.i].perfect ||
          d.crew[a.i].last - d.crew[b.i].last ||
          a.i - b.i,
      )
  },
} satisfies Competition<CounterState>
