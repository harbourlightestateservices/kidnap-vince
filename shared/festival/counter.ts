import type { Competition } from './index.ts'
import { startSync, markSync, type RefreshSync } from './refresh-sync.ts'

export const counterHelp = [
  [
    'Run the coffee bar',
    'Hold to pour. Release between the marks. Add milk for lattes and follow the swirl arrows.',
  ],
  ['Golden fries', 'Lift between the marks. Pick the seasonings in order, then swipe up or tap Toss.'],
  [
    'Build the sundae',
    'Drop over the cone. Follow the moving stack and line up each new scoop with the last one.',
  ],
  [
    'Pack the pastries',
    'Follow the ticket arrow. Choose the next pastry as it crosses the box. Some tickets start on the right.',
  ],
] as const
export const pastry = ['Ring', 'Roll', 'Tart']
export const seasoning = ['Salt', 'Pepper', 'Chilli']
export const stir = ['Left', 'Right']
export type Order = {
  n: number
  hits: number
  perfect: number
  last: number
  pour: boolean
  pourSince: number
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
export type CounterState = {
  mode: number
  targets: number[]
  crew: Order[]
  boxes: number[][]
  sync?: RefreshSync
}
export const orders = 9
export const drip = 0.04
export const ticketTime = 6200
const steps = [
  [1, 1, 2, 2, 4, 1, 4, 4, 5],
  [1, 1, 2, 2, 3, 3, 3, 4, 4],
  [1, 2, 2, 2, 3, 2, 3, 3, 3],
  [1, 2, 2, 3, 3, 3, 3, 4, 4],
]
export const partsFor = (mode: number, n: number) => steps[mode][Math.min(orders - 1, n)]
const speed = [0.33, 0.4, 0.34, 0.46, 0.38, 0.48, 0.41, 0.51, 0.46]

// The cone moves as a unit. Keep landed scoops in its local coordinates
// so a near miss really shifts the next target, even after a raid.
export function coneShift(n: number, age: number, seed: number) {
  return n < 3 ? 0 : (0.041 + n * 0.008) * Math.sin(age * 0.00185 + seed * 13)
}

export function orderStep(mode: number, part: number, parts: number) {
  if (mode === 0) return part < 2 ? 'pour' : 'stir'
  if (mode === 1) return part === 0 ? 'lift' : part >= 2 && part === parts - 1 ? 'toss' : 'season'
  return mode === 2 ? 'scoop' : 'pack'
}

// The physical props, hints and server all use the same order. The match
// clock freezes across a raid, including partially finished drinks.
export function batch(d: CounterState, i: number, elapsed: number, impairment: number, edge = 0) {
  const a = d.crew[i],
    n = Math.min(orders - 1, a.n),
    target = d.targets[n],
    extra = a.part > 0
  const t = Math.max(0, elapsed - a.stamp) / 1000,
    difficulty = n / (orders - 1),
    speedUp = 1 + impairment * 0.22,
    parts = partsFor(d.mode, n),
    kind = orderStep(d.mode, a.part, parts),
    reverse = kind === 'pack' && (n === 4 || n === 8 || (n >= 6 && target < 0.55)),
    slot = reverse ? parts - 1 - a.part : a.part
  let level = a.level,
    mark = extra ? 0.875 : target,
    shift = 0,
    rate = 0,
    recipe = d.boxes[n][slot] ?? 0
  if (kind === 'stir') {
    recipe = (Math.floor(target * 17) + a.part) % 2
  } else if (kind === 'lift') {
    rate = (0.24 + 0.092 * difficulty + target * 0.021) * speedUp
    level = Math.min(1, t * rate)
    mark = 0.67 + target * 0.088
  } else if (kind === 'season') {
    recipe = (Math.floor(target * 14) + (a.part - 1) * (target < 0.56 ? 1 : 2)) % 3
  } else if (kind === 'scoop') {
    const sweep = 0.5 - 0.464 * Math.cos(t * (1.29 + target * 0.21 + difficulty * 0.59) * speedUp)
    level = (n + a.part) % 2 === 1 ? 1 - sweep : sweep
    shift = coneShift(n, Math.max(0, elapsed - a.until + ticketTime), target)
    mark = (a.stack.at(-1) ?? 0.5) + shift
  } else if (kind === 'pack') {
    rate = (0.58 + 0.21 * difficulty + target * 0.086) * speedUp
    level = Math.min(1, t * rate)
    mark = 0.64
  }
  const tolerance =
    [0.118, 0.113, 0.163, 0.213][d.mode] * (1 - 0.27 * impairment - 0.24 * difficulty + 0.065 * edge)
  const aim = kind === 'pour' ? mark - drip : mark
  const timed = kind === 'pour' || kind === 'lift' || kind === 'scoop' || (kind === 'pack' && n > 0)
  const deadline = rate && timed ? a.stamp + (1000 * (kind === 'pack' ? aim + tolerance : 1)) / rate : a.until
  return {
    level,
    mark,
    aim,
    tolerance,
    recipe,
    t,
    parts,
    timed,
    kind,
    reverse,
    shift,
    slot,
    deadline: Math.min(deadline, a.until),
  }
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
  a.finalLevel = a.level
  a.finalPile = a.stack
  a.level = 0
  a.part = 0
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
      sync: startSync(m, orders),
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
        pourSince: -1000,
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
    const { aim, tolerance, recipe, level, timed, parts, kind, shift } = batch(
      d,
      i,
      time,
      p.impairment,
      p.edge,
    )
    if (kind === 'pour') {
      if (cmd === 'pour') {
        if (!a.pour) a.pourSince = time
        a.pour = true
        return
      }
      if (cmd === 'cancel') {
        a.pour = false
        return
      }
      if (cmd !== 'stop' || !a.pour) return
      a.pour = false
    } else if (kind === 'pack' || kind === 'season' || kind === 'stir') {
      if (!/^[0-2]$/.test(cmd) || (kind === 'stir' && cmd === '2')) return
      if (Number(cmd) !== recipe) {
        const reason =
          kind === 'stir'
            ? 'Stir the other way'
            : kind === 'season'
              ? 'Needed ' + seasoning[recipe].toLowerCase()
              : 'Needed the ' + pastry[recipe].toLowerCase()
        closeOrder(a, 0, time, reason)
        return
      }
    } else if (cmd !== 'take') return
    a.level = kind === 'pour' ? Math.min(1, level + drip) : level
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
    if (kind === 'scoop') a.stack.push(Math.max(0.24, Math.min(0.76, level - shift)))
    if (kind === 'stir' || kind === 'season' || kind === 'pack') a.stack.push(recipe)
    if (++a.part === parts) {
      markSync(d.sync, i, a.n, time)
      closeOrder(a, a.precise ? 2 : 1, time)
      return
    }
    a.next = time + (kind === 'stir' ? 195 : kind === 'pack' ? 260 : kind === 'season' ? 365 : 415)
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
        a.level = b.level
        closeOrder(
          a,
          0,
          m.elapsed,
          b.kind === 'lift' ? 'Burnt' : b.kind === 'pack' ? 'Box passed' : 'Time’s up',
        )
        continue
      }
      if (p.bot && !p.locked) {
        const reverse = d.mode === 2 && (a.part + a.n) % 2 === 1
        const ready = !b.timed
          ? b.t > 0.54
          : (reverse ? b.aim - b.level : b.level - b.aim) >= -b.tolerance * 0.4
        if (b.kind === 'pour' && !a.pour) this.act(d, m, p.i, 'pour')
        else if (ready && a.tried < a.stamp) {
          a.tried = m.elapsed
          const miss = m.random() > 0.86 + 0.04 * m.difficulty - 0.18 * p.impairment
          if (b.kind === 'pack' || b.kind === 'stir' || b.kind === 'season')
            this.act(d, m, p.i, String((b.recipe + Number(miss)) % (b.kind === 'stir' ? 2 : 3)))
          else if (!miss) this.act(d, m, p.i, b.kind === 'pour' ? 'stop' : 'take')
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
          goal: 'Serve 6 of 9 orders for a 60+ rating',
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
