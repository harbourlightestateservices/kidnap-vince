import type { Competition, Match, Entrant } from './index.ts'

export const signs = [
  ['Amber', 'Stout', 'Fizz'],
  ['Cool', 'Rest', 'Heat'],
  ['Gold', 'Mint', 'Red'],
  ['Anchor', 'Star', 'Crown', 'Heart', 'Moon'],
  ['Low', 'Mid', 'High'],
  ['Flex', 'Cheers', 'Kiss'],
]
export const instructions = [
  ['Work the bar', 'Pick the drink, then tap again as the tray reaches the highlighted guest.'],
  ['Keep the steam steady', 'Use Cool, Rest and Heat. Spend enough time in mint before each bell.'],
  ['Pack the groom’s order', 'Memorise the bands, then repeat them in order after they disappear.'],
  ['Clear four tables', 'Remember the pairs. Flip two at a time. A mismatch costs four points.'],
  ['Sing the toast', 'Match each note as it enters the ring. Listen for the next phrase.'],
  ['Stay in the shot', 'Copy the final pose before each flash. Watch for last-second changes!'],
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
  return { start, end, open, group, hide: open + Math.round(3300 - group * 120), deadline: open + 8800 }
}

export function table(n: number) {
  const group = n >= 16 ? 3 : pairStart.slice(1).findIndex((v) => n < v),
    start = pairStart[group],
    end = pairStart[group + 1]
  return { group, start, end, size: (end - start) * 2, study: 2700 - group * 140 }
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
}
export type BreakState = {
  crew: Seat[]
  mode: number
  pattern: number[]
  guests: number[]
  cards: number[][]
}
const risk = (impairment: number, edge: number) => 1 - impairment * 0.26 + edge * 0.06
export function slide(d: BreakState, n: number, t: number, impairment = 0, edge = 0) {
  const { fraction } = ticket(0, n, t),
    guest = d.guests[n] ?? 1,
    span = n % 2 === 0 ? 1 : -1,
    seat = span === 1 ? guest : 2 - guest,
    target = 0.435 + seat * 0.206,
    tolerance = (0.093 - 0.002 * n) * risk(impairment, edge),
    position = guest + (span * (fraction - target)) / 0.206
  return { guest, position, target, tolerance, ready: Math.abs(fraction - target) <= tolerance }
}

export const spaTarget = (p: number, t: number) =>
  0.5 + Math.sin(p * 2.09 + t / 1880) * 0.206 + 0.048 * Math.cos(t / 743)
export const spaBand = (n: number, impairment = 0, edge = 0) => (0.151 - 0.0052 * n) * risk(impairment, edge)
export const spaGoal = (n: number) => Math.round(49 + 1.6 * n) / 100
export const spaHeld = (inside: number) => Math.min(1, inside / 3.73)
export const voiceWindow = (n: number, impairment = 0, edge = 0) => (328 - n * 3.6) * risk(impairment, edge)
export function pose(d: BreakState, n: number, t: number) {
  const { fraction, start, end } = ticket(5, n, t),
    final = d.pattern[n] ?? 0,
    changes = n >= 3 && d.guests[n] !== final
  const cue = n < 3 ? 0.18 : 0.26,
    switchAt = 0.53 + (n % 3) * 0.028
  const shown = fraction < cue ? -1 : changes && fraction < switchAt ? d.guests[n] : final
  return { shown, changes, start, end, fraction, switchAt }
}
function judge(b: Seat, t: number, ok: boolean, reason = '') {
  if (ok) b.hits++
  else b.misses++
  b.step++
  b.last = t
  b.blink = ok ? t + 440 : -t - 480
  b.reason = reason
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
      judge(b, t, true)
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
        if (k !== d.pattern[n]) judge(b, t, false, 'Wrong drink')
        else {
          b.selected = k
          b.next = t + 200
        }
      } else if (t >= b.next) {
        const bar = slide(d, n, t, a.impairment, a.edge)
        judge(b, t, bar.ready, ticket(0, n, t).fraction < bar.target ? 'Too early' : 'Too late')
        b.selected = -1
      }
      return
    }
    if (pose(d, n, t).shown < 0) return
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
    judge(b, t, k === d.pattern[n], 'Wrong band')
    return
  }
  if (t < beat - 535 || t > beat + voiceWindow(n, a.impairment, a.edge)) return
  b.at = t
  const onTime = Math.abs(t - beat) <= voiceWindow(n, a.impairment, a.edge)
  judge(b, t, k === d.pattern[n] && onTime, onTime ? 'Wrong note' : 'Too early')
}
function automatic(d: BreakState, m: Match, a: Entrant) {
  const t = m.elapsed,
    b = d.crew[a.i],
    n = b.step,
    mode = d.mode,
    beat = nextBeat(mode, n)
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
    if (mode === 5 && t < beat - 676) return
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
        ? n < 3 || m.random() < (n > 7 ? 0.24 : 0.49)
          ? k
          : (k + 1 + Math.floor(m.random() * 2)) % 3
        : Math.floor(m.random() * 3),
    )
    return {
      mode,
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
      })),
    }
  },
  act(d, m, i, cmd) {
    if (/^[0-9]$/.test(cmd)) tap(d, m, i, Number(cmd))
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
        judge(b, t, false, b.selected < 0 ? 'No drink' : 'Tray passed')
        b.selected = -1
      }
      if (mode === 1) {
        const desired = (b.selected - 1) * 0.335 + 0.074 * Math.sin(t / 1280) + 0.082 * Math.sin(t / 689)
        b.rate += (desired - b.rate) * Math.min(1, dt * 5.8)
        b.level = Math.min(0.985, Math.max(0.015, b.level + b.rate * dt))
        const start = n === 0 ? 0 : nextBeat(1, n - 1)
        if (t - start >= 720) {
          if (
            !a.locked &&
            b.at >= 0 &&
            Math.abs(b.level - spaTarget(d.pattern[n], t)) <= spaBand(n, a.impairment, a.edge)
          )
            b.inside += Math.max(0, Math.min(t, beat) - Math.max(start + 720, t - dt * 1000)) / 1000
        }
        if (t >= beat) {
          const actual = spaHeld(b.inside)
          judge(b, t, actual >= spaGoal(n), Math.floor(100 * actual) + '% held')
          b.inside = 0
        }
      }
      if (mode === 2 && t >= bands(n).deadline) {
        const end = bands(n).end
        while (b.step < end) judge(b, t, false, 'Time’s up')
      }
      if (mode === 4 && t > beat + voiceWindow(n, a.impairment, a.edge)) judge(b, t, false, 'Missed note')
      if (mode === 5 && t >= beat) {
        const late = t - b.at < 145 + a.impairment * 165 - a.edge * 36
        judge(b, t, !a.locked && b.selected === d.pattern[n] && !late, late ? 'Hold it sooner' : 'Wrong pose')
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
