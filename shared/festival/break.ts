import type { Competition, Match, Entrant } from './index.ts'
import { startSync, markSync, type RefreshSync } from './refresh-sync.ts'

export const signs = [
  ['Amber', 'Stout', 'Fizz'],
  ['Cool', 'Rest', 'Heat'],
  ['Gold', 'Mint', 'Red'],
  ['Anchor', 'Star', 'Crown', 'Heart', 'Moon'],
  ['Low', 'Mid', 'High'],
  ['Flex', 'Cheers', 'Kiss'],
]
export const instructions = [
  ['Work the bar', 'Pick a drink. Swipe up or tap Slide at the marked guest. Watch for seat changes.'],
  ['Keep the steam steady', 'Use Cool, Rest and Heat. Beat the target before each bell. Watch the drafts.'],
  ['Pack the groom’s order', 'Remember the letters. Repeat them after they hide, starting at the arrow.'],
  ['Clear four tables', 'Track the swaps. Turn over two cards at a time. A mismatch costs four points.'],
  [
    'Sing the toast',
    'Match notes in the ring. For a long line, release or tap again when its end reaches the ring.',
  ],
  ['Stay in the shot', 'Copy the final pose before the flash. Double shots need both poses in order.'],
]
const rounds = [12, 10, 22, 16, 32, 14]
export const countFor = (mode: number) => rounds[mode]
const bandStart = [0, 3, 7, 11, 16, 22]
const pairStart = [0, 3, 7, 11, 16]
export function bands(n: number) {
  const group = Math.max(
      0,
      bandStart.slice(1).findIndex((v) => n < v),
    ),
    start = bandStart[group],
    end = bandStart[group + 1],
    open = group * 8800
  return {
    start,
    end,
    open,
    group,
    reverse: group === 2 || group === 4,
    hide: open + Math.round(3300 - group * 120),
    deadline: open + 8800,
  }
}

export function bandSlot(n: number, j: number) {
  const { start, end, reverse } = bands(n)
  return reverse ? end - 1 - j : j - start
}

export function table(n: number) {
  const group = n >= 16 ? 3 : pairStart.slice(1).findIndex((v) => n < v),
    start = pairStart[group],
    end = pairStart[group + 1]
  // The last two tables include a visible swap and a moment to study
  // the new positions before the cards turn over.
  return { group, start, end, size: (end - start) * 2, study: [2700, 2650, 3620, 3670][group] }
}

export function nextBeat(mode: number, n: number) {
  switch (mode) {
    case 0:
      return (n + 1) * (4090 - 40 * n)
    case 1:
      return 4450 * (n + 1)
    case 2:
      return bands(n).hide
    case 4: {
      // An eight-note call and response. Each new verse tightens up.
      const verse = Math.floor(n / 8),
        pos = n % 8
      return (
        2200 +
        [0, 11840, 22880, 33000][Math.min(3, verse)] +
        [0, 2, 4, 5, 8, 10, 12, 13][pos] * [740, 690, 630, 572][Math.min(3, verse)]
      )
    }
    case 5:
      return (n + 1) * (3700 - n * 43)
    default:
      return 0
  }
}

export function ticket(mode: number, n: number, t: number) {
  const start = n === 0 ? 0 : nextBeat(mode, n - 1),
    end = nextBeat(mode, n)
  return { start, end, fraction: Math.max(0, Math.min(1, (t - start) / Math.max(1, end - start))) }
}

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
  inside: number
  reason: string
  picture: number
  noteEnd: number
  captured: boolean
}
export type BreakState = {
  crew: Seat[]
  mode: number
  pattern: number[]
  guests: number[]
  cards: number[][]
  sync?: RefreshSync
}

export function cardExchange(d: BreakState, b: Seat, t: number) {
  const { group, size } = table(b.step)
  if (group < 2 || t < b.picture || t >= b.next || b.pair >= 0) return
  const row = d.cards[group]
  const from = (row[0] + group) % size
  let to = (from + Math.floor(size / 2) + 1) % size
  if (row[from] === row[to]) to = (to + 1) % size
  return { from, to, progress: Math.max(0, Math.min(1, (t - b.next + 1720) / 790)) }
}

export function cardFace(d: BreakState, b: Seat, j: number, t: number) {
  const preview = b.pair < 0 && t >= b.picture && t < b.next
  if (!preview && j !== b.selected && j !== b.pair && !(b.cleared & (1 << j))) return -1
  const swap = cardExchange(d, b, t)
  if (swap && swap.progress < 0.5) j = j === swap.from ? swap.to : j === swap.to ? swap.from : j
  return d.cards[table(b.step).group][j]
}

const risk = (impairment: number, edge: number) => 1 - impairment * 0.26 + edge * 0.06
export function slide(d: BreakState, n: number, t: number, impairment = 0, edge = 0) {
  const { fraction } = ticket(0, n, t),
    destination = d.guests[n] ?? 1,
    changing = (n === 4 || n === 7 || n >= 9) && fraction < 0.23,
    guest = changing ? (destination + 1 + (d.pattern[n] % 2)) % 3 : destination,
    span = n % 2 === 0 ? 1 : -1,
    seat = span === 1 ? destination : 2 - destination,
    target = 0.435 + seat * 0.206,
    tolerance = (0.093 - 0.002 * n) * risk(impairment, edge),
    position = destination + (span * (fraction - target)) / 0.206
  return { guest, position, target, tolerance, changing, ready: Math.abs(fraction - target) <= tolerance }
}

export const spaTarget = (p: number, t: number) =>
  0.5 + Math.sin(p * 2.09 + t / 1880) * 0.206 + 0.048 * Math.cos(t / 743)
export const spaBand = (n: number, impairment = 0, edge = 0) => (0.151 - 0.0052 * n) * risk(impairment, edge)
export const spaGoal = (n: number) => Math.round(49 + 1.6 * n) / 100
export const spaHeld = (inside: number) => Math.min(1, inside / 3.73)
export function spaDraft(n: number, pattern: number, t: number) {
  const age = t - n * 4450 - 1260
  if (n < 3 || age < 0 || age > 1700) return 0
  return ((n + pattern) % 2 ? -1 : 1) * (0.09 + n * 0.007) * Math.sin((Math.PI * age) / 1700)
}
export const voiceWindow = (n: number, impairment = 0, edge = 0) => (328 - n * 3.6) * risk(impairment, edge)
export const noteLength = (n: number) => (n >= 8 && [0, 3, 7].includes(n % 8) ? (n % 8 === 0 ? 610 : 840) : 0)
export function pose(d: BreakState, n: number, t: number) {
  const { fraction, start, end } = ticket(5, n, t),
    final = d.pattern[n] ?? 0,
    changes = n >= 3 && d.guests[n] !== final
  const double = n >= 7 && changes
  const cue = double ? 0.12 : n < 3 ? 0.18 : 0.26,
    switchAt = 0.53 + (n % 3) * 0.028
  const shown = fraction < cue ? -1 : changes && fraction < switchAt ? d.guests[n] : final
  return { shown, changes, double, start, end, fraction, switchAt }
}
function judge(d: BreakState, i: number, t: number, ok: boolean, reason = '') {
  const b = d.crew[i]
  if (ok) {
    let task = b.step
    if (d.mode === 3) {
      // Match the same symbol at the same table, even in a different order.
      const pack = table(task)
      task = pack.start + d.cards[pack.group][b.selected]
    }
    markSync(d.sync, i, task, d.mode === 1 || d.mode === 5 ? b.at : t)
    if (d.mode === 2) b.cleared |= 1 << task
    b.hits++
  } else b.misses++
  b.step++
  b.last = t
  b.blink = ok ? t + 440 : -t - 480
  b.reason = ok ? '' : reason
  b.noteEnd = 0
  b.captured = false
}
function tap(d: BreakState, m: Match, i: number, k: number) {
  const { elapsed: t } = m,
    a = m.people[i],
    b = d.crew[i],
    mode = d.mode
  if (
    !a?.active ||
    a.locked ||
    t < 0 ||
    t - b.at < 118 ||
    b.step >= rounds[mode] ||
    k < 0 ||
    (mode !== 3 && k > 2)
  )
    return
  const n = b.step,
    beat = nextBeat(mode, n)
  if (mode === 3) {
    const pack = table(n)
    if (t < b.next || k >= pack.size || b.cleared & (1 << k) || b.selected === k) return
    b.at = t
    if (b.pair >= 0) b.selected = b.pair = -1
    if (b.selected < 0) {
      b.selected = k
      return
    }
    b.pair = k
    const cards = d.cards[pack.group]
    if (cards[k] === cards[b.selected]) {
      b.cleared |= (1 << k) | (1 << b.selected)
      judge(d, i, t, true)
    } else {
      b.misses++
      b.reason = 'No pair · −4'
      b.blink = -t - 590
    }
    const newTable = b.step === pack.end && b.step < rounds[3]
    if (newTable) {
      b.picture = t + 850
      b.next = b.picture + table(b.step).study
      b.selected = b.pair = -1
      b.cleared = 0
    } else b.next = t + 615 + a.impairment * 120
    return
  }
  if (mode === 0 || mode === 5) {
    const { start } = ticket(mode, n, t)
    if (t < start || t >= beat) return
    if (mode === 0) {
      b.at = t
      if (b.selected < 0) {
        if (k !== d.pattern[n]) judge(d, i, t, false, 'Wrong drink')
        else {
          b.selected = k
          b.next = t + 200
        }
      } else if (t >= b.next) {
        const bar = slide(d, n, t, a.impairment, a.edge)
        judge(d, i, t, bar.ready, ticket(0, n, t).fraction < bar.target ? 'Too early' : 'Too late')
        b.selected = -1
      }
      return
    }
    const cue = pose(d, n, t)
    if (cue.shown < 0) return
    if (cue.double && cue.fraction < cue.switchAt) b.captured = k === cue.shown
    b.at = t
    b.selected = k
    return
  }
  if (mode === 1) {
    b.at = t
    b.selected = k
    return
  }
  if (mode === 2) {
    const set = bands(n)
    if (t < set.hide || t >= set.deadline) return
    b.at = t
    judge(d, i, t, k === d.pattern[n], 'Needed ' + signs[2][d.pattern[n]])
    return
  }
  const window = voiceWindow(n, a.impairment, a.edge)
  if (b.noteEnd) {
    // A short tap can start a long note too. A second tap in the same
    // lane is equivalent to lifting a held key or finger at the tail.
    if (t < b.noteEnd - window || t > b.noteEnd + window) return
    b.at = t
    judge(d, i, t, k === d.pattern[n], 'Wrong note')
    return
  }
  if (t < beat - 535 || t > beat + voiceWindow(n, a.impairment, a.edge)) return
  b.at = t
  const onTime = Math.abs(t - beat) <= window
  if (k === d.pattern[n] && onTime && noteLength(n)) b.noteEnd = beat + noteLength(n)
  else judge(d, i, t, k === d.pattern[n] && onTime, onTime ? 'Wrong note' : 'Too early')
}
function automatic(d: BreakState, m: Match, a: Entrant) {
  const t = m.elapsed,
    b = d.crew[a.i],
    n = b.step,
    mode = d.mode,
    beat = b.noteEnd || nextBeat(mode, n)
  if (t < b.stage) return
  const ok = m.random() < 0.78 + 0.045 * m.difficulty - 0.21 * a.impairment
  b.stage = t + (mode === 1 ? 250 : 365) + m.random() * (mode === 1 ? 180 : 380)
  let k = d.pattern[n]
  if (mode === 3) {
    if (t < b.next) return
    const cards = d.cards[table(n).group],
      available = cards.map((_, j) => j).filter((j) => !(b.cleared & (1 << j)) && j !== b.selected)
    k =
      available.find((j) => ok && cards[j] === cards[b.selected]) ??
      available[Math.floor(m.random() * available.length)]
  } else if (mode === 1) {
    const gap = spaTarget(k, t + 220) - (b.level + b.rate * 0.18)
    k = Math.abs(gap) < 0.058 ? 1 : gap > 0 ? 2 : 0
    if (!ok) k = 1
  } else if (mode === 4) {
    if (t < beat - 160) {
      b.stage = beat - 95 + m.random() * 190
      return
    }
    if (!ok) k = (k + 1) % 3
  } else if (mode === 0) {
    const { start, end } = ticket(mode, n, t)
    if (t < start + 355) {
      b.stage = start + 524
      return
    }
    if (b.selected >= 0) {
      const hit = start + (end - start) * slide(d, n, t).target
      if (t < hit - 130) {
        b.stage = hit - 82 + m.random() * 164
        return
      }
    } else if (!ok) k = (k + 1) % 3
  } else {
    if (mode === 5) {
      const cue = pose(d, n, t)
      if (cue.double && cue.fraction < cue.switchAt) {
        if (cue.fraction < 0.25) {
          b.stage = cue.start + (cue.end - cue.start) * 0.32
          return
        }
        k = cue.shown
      } else if (t < beat - 676) {
        b.stage = beat - 540
        return
      }
    }
    if (!ok) k = (k + 1) % 3
  }
  tap(d, m, a.i, k)
}

const refreshment: Competition<BreakState> = {
  duration: 49000,
  init(m) {
    const mode = m.stop - 16,
      count = countFor(mode)
    const cards =
      mode === 3
        ? [3, 4, 4, 5].map((pairs) => {
            const values = Array.from({ length: 2 * pairs }, (_, j) => j % pairs)
            for (let j = values.length - 1; j > 0; j--) {
              const k = Math.floor(m.random() * (j + 1))
              ;[values[j], values[k]] = [values[k], values[j]]
            }
            return values
          })
        : []
    const pattern: number[] = []
    for (let i = 0; i < count; i++) {
      let k = Math.floor(m.random() * 3)
      if (k === pattern[i - 1] && (mode === 1 || mode === 5 || pattern[i - 2] === k))
        k = (k + 1 + Math.floor(m.random() * 2)) % 3
      pattern.push(k)
    }
    const guests = pattern.map((k, n) =>
      mode === 5
        ? n < 3 || (n !== 7 && n !== 13 && m.random() < (n > 7 ? 0.24 : 0.49))
          ? k
          : (k + 1 + Math.floor(m.random() * 2)) % 3
        : Math.floor(m.random() * 3),
    )
    return {
      mode,
      sync: startSync(m, count),
      cards,
      pattern,
      guests,
      crew: m.people.map(() => ({
        hits: 0,
        misses: 0,
        at: -1000,
        next: mode === 3 ? table(0).study : 0,
        blink: 0,
        stage: 0,
        selected: mode === 1 ? 1 : -1,
        pair: -1,
        cleared: 0,
        level: 0.52,
        rate: 0.14,
        step: 0,
        last: -700,
        inside: 0,
        reason: '',
        picture: 0,
        noteEnd: 0,
        captured: false,
      })),
    }
  },
  act(d, m, i, cmd) {
    if (/^[0-9]$/.test(cmd)) tap(d, m, i, Number(cmd))
    else if (cmd === 'lift' && d.mode === 4 && d.crew[i]?.noteEnd) tap(d, m, i, d.pattern[d.crew[i].step])
  },
  tick(d, m, dt) {
    const t = m.elapsed,
      mode = d.mode
    if (t < 0) return false
    for (const a of m.people) {
      const b = d.crew[a.i]
      if (!a.active || b.step >= rounds[mode]) continue
      if (mode === 3 && b.pair >= 0 && t >= b.next) b.selected = b.pair = -1
      if (a.bot && !a.locked) automatic(d, m, a)
      const n = b.step
      if (n >= rounds[mode]) continue
      const beat = nextBeat(mode, n)
      if (mode === 0 && t >= beat) {
        judge(d, a.i, t, false, b.selected < 0 ? 'No drink' : 'Tray passed')
        b.selected = -1
      }
      if (mode === 1) {
        const desired =
          (b.selected - 1) * 0.335 +
          0.074 * Math.sin(t / 1280) +
          0.082 * Math.sin(t / 689) +
          spaDraft(n, d.pattern[n], t)
        b.rate += (desired - b.rate) * Math.min(1, dt * 5.8)
        b.level = Math.min(0.985, Math.max(0.015, b.level + b.rate * dt))
        const start = n === 0 ? 0 : nextBeat(1, n - 1)
        if (t - start >= 720) {
          if (
            !a.locked &&
            b.at >= start &&
            Math.abs(b.level - spaTarget(d.pattern[n], t)) <= spaBand(n, a.impairment, a.edge)
          )
            b.inside += Math.max(0, Math.min(t, beat) - Math.max(start + 720, t - dt * 1000)) / 1000
        }
        if (t >= beat) {
          const actual = spaHeld(b.inside)
          judge(d, a.i, t, !a.locked && actual >= spaGoal(n), Math.floor(100 * actual) + '% held')
          b.inside = 0
        }
      }
      if (mode === 2 && t >= bands(n).deadline) {
        const end = bands(n).end
        while (b.step < end) judge(d, a.i, t, false, 'Time’s up')
      }
      if (mode === 4 && t > (b.noteEnd || beat) + voiceWindow(n, a.impairment, a.edge))
        judge(d, a.i, t, false, b.noteEnd ? 'Missed release' : 'Missed note')
      if (mode === 5 && t >= beat) {
        const late = t - b.at < 145 + a.impairment * 165 - a.edge * 36
        const missedFirst = pose(d, n, t).double && !b.captured
        judge(
          d,
          a.i,
          t,
          !a.locked && !missedFirst && b.selected === d.pattern[n] && !late,
          missedFirst ? 'Missed first pose' : late ? 'Hold it sooner' : 'Wrong pose',
        )
        b.selected = -1
      }
    }
    return m.people.every(
      (a) => !a.active || (d.crew[a.i].step === rounds[mode] && t - d.crew[a.i].last >= 925),
    )
  },
  rank(d, m) {
    return m.people
      .filter((a) => a.active)
      .map((a) => {
        const b = d.crew[a.i],
          n = rounds[d.mode]
        return {
          i: a.i,
          score: breakScore(d, a.i),
          perfect: b.hits === n && b.misses === 0,
          goal:
            d.mode === 3
              ? 'Find pairs for a 60 rating · −4 per mismatch'
              : 'Reach 60 · ' + Math.ceil(n * 0.6) + ' of ' + n + ' needed',
          detail:
            b.hits +
            ' / ' +
            n +
            ' ' +
            ['served', 'bells', 'bands', 'pairs', 'notes', 'photos'][d.mode] +
            (d.mode === 3 && b.misses ? ' · ' + b.misses + ' misses' : ''),
        }
      })
      .sort((a, b) => b.score - a.score || d.crew[a.i].last - d.crew[b.i].last || a.i - b.i)
  },
}
export function breakScore(d: BreakState, i: number) {
  const b = d.crew[i]
  return Math.max(
    0,
    Math.round((100 * b.hits) / countFor(d.mode)) - (d.mode === 3 ? Math.min(65, b.misses * 4) : 0),
  )
}
export default refreshment
