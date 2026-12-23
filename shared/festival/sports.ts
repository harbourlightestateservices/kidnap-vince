import type { Competition, Entrant, Match } from './index.ts'
import {
  goals,
  catchBand,
  catchPhase,
  climbingRoute,
  clamp,
  perfectTime,
  perfectWidth,
  reachTime,
  summit,
  raw,
  rating,
  fresh,
  sample,
  type Sport,
  type SportsState,
  type Round,
  type Climber,
} from './sports-rules.ts'
export type * from './sports-rules.ts'
const valid = (a: Entrant | undefined, m: Match) =>
  a?.active && !a.locked && m.elapsed >= 0 && m.elapsed < m.duration
const { min, round } = Math
const parse = (cmd: string, n: string) =>
  cmd.startsWith(n + ':') && /^\d{1,2}$/.test(cmd.slice(n.length + 1)) ? Number(cmd.slice(n.length + 1)) : -1

function reach(p: Climber, column: number, t: number, a: Entrant, seed: number) {
  if (t < p.wait || column < 0 || column > 2 || p.height >= summit) return
  const row = climbingRoute(seed, p.height)
  const fast = row.fast === column && catchBand(row, t, a.edge, a.impairment)
  if (!fast && column !== row.steady) {
    p.feedback = column !== row.fast ? 'loose' : catchPhase(row, t) < 0.5 ? 'early' : 'late'
    p.miss = t
    // Misreading a moving hold is recoverable. A loose hold takes a
    // longer reset on the rope, especially on the steeper sections.
    const recovery = p.height < 4 ? 1170 : 1770
    p.wait = t + (p.feedback === 'loose' ? recovery : 1000) + (row.steep ? 320 : 0)
    p.misses++
    return
  }
  const doubled = fast && p.height + 2 <= summit
  const perfect = doubled && Math.abs(catchPhase(row, t) - 0.5) <= perfectWidth
  p.feedback = perfect ? 'perfect' : doubled ? 'double' : 'steady'
  if (doubled) p.doubles = (p.doubles ?? 0) + 1
  p.prevHand = p.hand
  p.hand = column === 1 ? 1 - p.hand : Number(column === 2)
  p.above = p.hand ? p.right : p.left
  if (p.hand) p.right = column
  else p.left = column
  p.held = t
  p.column = column
  p.from = p.height
  p.height = min(summit, p.height + (fast ? 2 : 1))
  p.wait = t + (perfect ? perfectTime : reachTime + (!fast && row.steep ? 363 : 0))
}

function play(p: Round, cmd: string, a: Entrant, m: Match, seed: number) {
  const t = round(m.elapsed)
  reach(p, parse(cmd, 'hold'), t, a, seed)
}
function advance(p: Round, dt: number, a: Entrant, m: Match, seed: number) {
  const t = round(m.elapsed),
    auto = a.bot && !a.locked
  const luck = (n: number, c = 0) => sample(seed, n, 31 + 7 * a.i + c)
  const skill = clamp(0.28 + m.difficulty * 0.245 - a.impairment * 0.15)
  if (auto && p.height < summit && t - p.wait > 361 + 464 * (1 - skill)) {
    const r = climbingRoute(seed, p.height)
    const pickFast = luck(p.height + p.misses, 1) < 0.5 * (1 - skill) || catchBand(r, t, a.edge, a.impairment)
    reach(p, pickFast ? r.fast : r.steady, t, a, seed)
  }
  return p.height >= summit && t - p.held > 1560
}
const detail = (p: Round) => {
  const n = p.doubles ?? 0
  return (
    p.height / 2 +
    ' m · ' +
    (n ? n + (n === 1 ? ' double' : ' doubles') : p.misses + (p.misses === 1 ? ' slip' : ' slips'))
  )
}
const mask = (m: Match) => m.people.reduce((bits, a) => (a.active ? bits | (1 << a.i) : bits), 0)
const sports: Competition<SportsState> = {
  duration: 54000,
  init(m) {
    const stop = m.stop as Sport
    return {
      stop,
      mask: mask(m),
      seed: Math.floor(m.random() * 0xffffff),
      players: m.people.map(() => fresh(stop)),
    }
  },
  act(d, m, i, cmd) {
    const a = m.people[i]
    if (valid(a, m) && !a.bot && cmd.length < 24) play(d.players[i], cmd, a, m, d.seed)
  },
  tick(d, m, dt) {
    if (m.elapsed < 0 || dt <= 0) return
    d.mask = mask(m)
    let done = true
    for (const a of m.people) {
      if (!a.active) continue
      if (!advance(d.players[a.i], dt, a, m, d.seed)) done = false
    }
    return done || m.elapsed >= m.duration
  },
  rank(d, m) {
    return m.people
      .filter((a) => a.active)
      .map(({ i }) => {
        const p = d.players[i],
          score = rating(p)
        return {
          i,
          score,
          perfect: score >= 90,
          detail: detail(p),
          goal: 'Climb ' + goals[p.game] / 2 + ' m',
        }
      })
      .sort((a, b) => {
        const pa = d.players[a.i],
          pb = d.players[b.i]
        return (
          b.score - a.score ||
          raw(pb) - raw(pa) ||
          pa.held - pb.held ||
          pa.misses - pb.misses ||
          sample(d.seed, a.i, 83) - sample(d.seed, b.i, 83)
        )
      })
  },
}
export default sports
