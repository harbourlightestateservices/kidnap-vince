import type { Competition, Match } from './index.ts'
import {
  boardNames,
  boardRating,
  choices,
  columns,
  deal,
  drop,
  gain,
  gaps,
  sailing,
  seats,
  shuffle,
  stackPlan,
  touching,
  unit,
  type Pairs,
  type Stack,
  type Tabletop,
} from './tabletop-rules.ts'

const fin = 2150
const pick = (a: number[], m: Match) => a[Math.floor(m.random() * a.length)]
const seated = (d: Tabletop, m: Match, i: number) => i === d.house || m.people[i]?.active

function close(d: Tabletop, m: Match) {
  d.phase = 'end'
  d.turn = -1
  d.since = m.elapsed
  d.until = Math.min(m.duration, m.elapsed + fin)
}

function next(d: Tabletop, m: Match) {
  const b = d.board!
  if (b.kind === 'Match Catch') b.first = b.second = -1
  const fewest = Math.min(...d.order.map((i) => d.plays[i]))
  const idle = d.order.every((i) => i === d.house || d.missed[i] >= 2)
  if (idle || (d.rounds && fewest >= d.rounds)) return close(d, m)
  d.turn = d.order.find((i) => d.plays[i] === fewest)!
  d.phase = 'turn'
  d.serial++
  d.since = m.elapsed
  const moves = choices(d)
  if (!moves.length) return close(d, m)
  // Reserve a share of the clock for every remaining piece. Early moves
  // get reading time. Playing quickly leaves more thinking time later on.
  const remaining = d.rounds
    ? d.order.reduce((total, i) => total + d.rounds - d.plays[i], 0)
    : b.kind === 'Lantern Lane'
      ? moves.length
      : 1
  const budget = (m.duration - fin - m.elapsed) / remaining - 720
  const a = m.people[d.turn]
  const limit = 8200 + (a?.edge ?? 0) * 440 - (a?.impairment ?? 0) * 800
  const think = d.missed[d.turn] ? 3150 : Math.max(2700, Math.min(limit, budget + (fewest ? 0 : 1900)))
  d.until = Math.min(m.duration - fin, m.elapsed + Math.round(think))
}

function vote(d: Tabletop, m: Match) {
  d.order = d.order.filter((i) => m.people[i].active)
  const humans = d.order.filter((i) => !m.people[i].bot)
  if (!d.order.length || (m.elapsed < d.until && humans.some((i) => d.votes[i] < 0))) return
  const counts = boardNames.map((_, k) => humans.filter((i) => d.votes[i] === k).length)
  const best = Math.max(...counts)
  const elected = pick(
    counts.flatMap((n, k) => (n === best ? [k] : [])),
    m,
  )
  if (d.order.length === 1) d.order.push((d.house = 6))
  else shuffle(d.order, m.random)
  d.board = deal(d, boardNames[elected], m.random)
  d.started = m.elapsed
  next(d, m)
}

function play(d: Tabletop, m: Match, k: number) {
  const i = d.turn,
    b = d.board!,
    t = m.elapsed
  let points = 0,
    from = -1,
    cells = [k],
    hold = 560
  if (k === -1) {
    d.missed[i]++
    cells = []
    hold = 450
  } else {
    switch (b.kind) {
      case 'Pearl Cove':
        from = b.pawns[i]
        b.pawns[i] = k
        points = b.pearls[k]
        b.pearls[k] = 0
        break
      case 'Star Stack':
        ;({ points, cells } = gain(b, k, i))
        b.slots[drop(b, k)] = i
        break
      case 'Lantern Lane':
        cells = touching(b, k).filter((lot) => gaps(b, lot) === 1)
        cells.forEach((lot) => (b.lots[lot] = i))
        b.edges[k] = i
        points = cells.length
        hold = points ? 780 : 430
        break
      case 'Match Catch': {
        // Remember only positions that have been publicly turned over.
        b.memory = [...b.memory.filter((old) => old !== k), k].slice(-(4 + m.difficulty * 3))
        if (b.first === -1) {
          b.first = k
          d.last = { i, move: k, from, cells, points, at: t }
          d.serial++
          d.since = t
          d.until = Math.min(m.duration - fin, t + 5100)
          return
        }
        from = b.first
        b.second = k
        cells = [from, k]
        if (b.faces[from] === b.faces[k]) {
          b.claimed[from] = b.claimed[k] = i
          b.memory = b.memory.filter((old) => !cells.includes(old))
          points = 1
        }
        hold = points ? 940 : 1360
        break
      }
    }
    d.missed[i] = 0
  }
  d.plays[i]++
  d.last = { i, move: k, from, cells, points, at: t }
  d.points[i] += points
  d.phase = 'show'
  d.since = t
  d.until = t + hold
}

function recall(b: Pairs, options: number[], m: Match) {
  const known = b.memory.filter((k) => options.includes(k))
  // Neither unknown faces nor future outcomes influence a guess.
  const first = b.first
  const matches = known.filter((k) =>
    first >= 0 ? b.faces[k] === b.faces[first] : known.some((j) => k !== j && b.faces[k] === b.faces[j]),
  )
  if (matches.length && m.random() < 0.73 + 0.12 * m.difficulty) return pick(matches, m)
  const hidden = options.filter((k) => !known.includes(k))
  return pick(hidden.length ? hidden : options, m)
}

// Look one turn ahead across all six columns, including the opportunity
// to interrupt a tower. Bound the search to at most 36 replies per move.
function stackValue(b: Stack, k: number, i: number, rival: number, reply: boolean, skill: number) {
  const plan = stackPlan(b, k, i, rival)
  const weight = [0.33, 0.41, 0.44][skill]
  const value = plan.points + (plan.block - plan.feed) * weight - Math.abs(k - 2.5) * 0.045
  if (!reply) return value
  // Cap a growing vertical run before the same column pays out again.
  // A diagonal, a higher-value finish or a missed read can still beat it.
  const slot = plan.cells[0]
  const tower = b.slots[slot + columns] === rival && b.slots[slot + columns * 2] === rival
  const danger = tower ? [1.25, 3.25, 3.55][skill] : 0
  let best = 0
  for (let j = 0; j < columns; j++) {
    if (drop(plan.after, j) >= 0) best = Math.max(best, stackValue(plan.after, j, rival, i, false, skill))
  }
  return value + danger - [0.74, 0.84, 0.86][skill] * best
}

function choose(d: Tabletop, m: Match) {
  const i = d.turn,
    b = d.board!,
    options = choices(d)
  if (b.kind === 'Match Catch') return recall(b, options, m)
  const skill = m.difficulty
  const stack = b.kind === 'Star Stack'
  // Even expert Reese can miss a diagonal. Vary close calls so a
  // memorised opening doesn't decide the entire match.
  const miss = (stack ? [0.36, 0.19, 0.12] : [0.43, 0.19, 0.035])[skill]
  const spread = (stack ? [2.2, 1.02, 0.66] : [2.4, 1.15, 0.23])[skill]
  const rival = d.order[(d.order.indexOf(i) + 1) % d.order.length]
  const threat = b.kind === 'Star Stack' && options.some((k) => gain(b, k, rival).lines > 0)
  if (m.random() < miss * (threat ? [0.79, 0.31, 0.16][skill] : 1)) return pick(options, m)
  function evaluate(k: number) {
    switch (b.kind) {
      case 'Pearl Cove': {
        const after = { ...b, pearls: b.pearls.slice() }
        after.pearls[k] = 0
        const future = sailing(after, k)
        const path = Math.max(0, ...future.map((j) => b.pearls[j]))
        const cutoff = sailing(b, b.pawns[rival]).includes(k)
        return b.pearls[k] + path * 0.34 + future.length * 0.1 + Number(cutoff) * 0.29
      }
      case 'Star Stack': {
        if (d.plays[rival] >= d.rounds) return gain(b, k, i).points
        return stackValue(b, k, i, rival, true, skill)
      }
      case 'Lantern Lane':
        return touching(b, k).reduce((score, lot) => {
          const free = gaps(b, lot)
          return score + (free === 1 ? 4 : free === 2 ? -1.2 : 0)
        }, 0)
      default:
        return 0
    }
  }
  let best = -Infinity,
    move = options[0]
  for (const k of options) {
    const value = evaluate(k) + m.random() * spread
    if (value > best) {
      best = value
      move = k
    }
  }
  return move
}

function leave(d: Tabletop, m: Match) {
  const stillHere = d.order.filter((i) => seated(d, m, i))
  if (!stillHere.length) return
  // If two friends become one, let Reese inherit the departing chair
  // and its pieces. Larger tables simply skip the empty chairs.
  if (stillHere.length === 1 && d.house < 0) {
    d.house = d.order.find((i) => !stillHere.includes(i))!
    d.missed[d.house] = 0
  }
  d.order = d.order.filter((i) => seated(d, m, i))
  if (d.phase === 'turn' && !d.order.includes(d.turn)) next(d, m)
}

const tabletop: Competition<Tabletop> = {
  duration: 150000,
  init(m) {
    return {
      phase: 'vote',
      votes: seats().fill(-1),
      order: m.people.filter((a) => a.active).map((a) => a.i),
      house: -1,
      started: -1,
      turn: -1,
      serial: 0,
      since: 0,
      until: 16000,
      rounds: 0,
      plays: seats(),
      points: seats(),
      missed: seats(),
      clear: 0,
      gold: 0,
    }
  },
  act(d, m, i, command) {
    const a = m.people[i]
    if (
      !a?.active ||
      a.bot ||
      a.locked ||
      !d.order.includes(i) ||
      i === d.house ||
      m.elapsed < 0 ||
      m.elapsed >= d.until ||
      m.elapsed >= m.duration - fin
    )
      return
    if (d.phase === 'vote') {
      if (!/^vote:[0-3]$/.test(command)) return
      d.votes[i] = Number(command[5])
      vote(d, m)
    } else if (d.phase === 'turn' && d.turn === i) {
      const prefix = d.serial + ':'
      if (!command.startsWith(prefix) || !/^(0|[1-9]\d?)$/.test(command.slice(prefix.length))) return
      const k = Number(command.slice(prefix.length))
      if (choices(d).includes(k)) play(d, m, k)
    }
  },
  tick(d, m, dt) {
    const t = m.elapsed
    if (t < 0 || dt <= 0) return
    if (t >= m.duration || !m.people.some((a) => a.active)) return true
    if (d.phase === 'vote') return vote(d, m)
    if (d.order.some((i) => !seated(d, m, i))) leave(d, m)
    if (d.phase === 'end') return t >= d.until
    if (t >= m.duration - fin) return close(d, m)
    if (d.phase === 'show') {
      if (t >= d.until) next(d, m)
      return
    }
    const a = m.people[d.turn],
      bot = d.turn === d.house || a?.bot
    if (t >= d.until) return play(d, m, -1)
    if (bot && (d.turn === d.house || !a.locked) && t - d.since >= 690 + ((d.serial * 193) % 372))
      play(d, m, choose(d, m))
  },
  rank(d, m) {
    return m.people
      .filter((a) => a.active)
      .map(({ i }) => {
        const n = d.points[i],
          value = boardRating(d, i),
          kind = d.board?.kind
        const label = kind ? unit(kind) : 'points'
        const extra =
          d.house >= 0 ? '–' + d.points[d.house] + ' vs Reese' : ' ' + (n === 1 ? label.slice(0, -1) : label)
        const detail = (kind ?? 'Table for Six') + ' · ' + n + extra
        const goal = d.clear
          ? 'Collect ' + d.clear + ' ' + (d.clear === 1 ? label.slice(0, -1) : label)
          : 'Play your turn'
        return { i, score: value, perfect: value >= 90, detail, goal }
      })
      .sort(
        (a, b) =>
          b.score - a.score || d.points[b.i] - d.points[a.i] || d.order.indexOf(a.i) - d.order.indexOf(b.i),
      )
  },
  view(d) {
    const b = d.board
    if (b?.kind !== 'Match Catch') return d
    return {
      ...d,
      board: { ...b, memory: [], faces: b.faces.map((id, k) => (k === b.first || k === b.second ? id : -1)) },
    }
  },
}
export default tabletop
export type * from './tabletop-rules.ts'
