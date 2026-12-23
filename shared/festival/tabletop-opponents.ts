import { crewRoles } from '../crew-roles.ts'
import type { Match } from './index.ts'
import {
  choices,
  columns,
  covePlan,
  drop,
  gain,
  lanePlan,
  replies,
  stackPlan,
  type Pairs,
  type Stack,
  type Tabletop,
} from './tabletop-rules.ts'

const pick = (options: number[], m: Match) => options[Math.floor(m.random() * options.length)]

// Unknown tiles are interchangeable. Only the current flip and earlier public
// reveals can be read, even in a solo game with the whole deck in process.
function recall(b: Pairs, options: number[], m: Match, caution: number) {
  const known = b.memory.filter((k) => options.includes(k))
  const matches = known.filter((k) =>
    b.first >= 0 ? b.faces[k] === b.faces[b.first] : known.some((j) => k !== j && b.faces[k] === b.faces[j]),
  )
  if (matches.length && m.random() < 0.73 + 0.12 * m.difficulty + caution * 0.12) {
    // A careful player goes straight back to the most recent reveal.
    return caution > 0 ? matches[matches.length - 1] : pick(matches, m)
  }
  const unseen = options.filter((k) => !known.includes(k))
  return pick(unseen.length ? unseen : options, m)
}

function stackValue(b: Stack, col: number, i: number, rivals: number[], skill: number, caution: number) {
  if (!rivals.length) return gain(b, col, i).points
  const plan = stackPlan(b, col, i, rivals)
  const weight = [0.33, 0.41, 0.44][skill] + caution * 0.16
  const value = plan.points + (plan.block - plan.feed) * weight - Math.abs(col - 2.5) * 0.045
  const slot = plan.cells[0]
  const tower = rivals.some((r) => b.slots[slot + columns] === r && b.slots[slot + columns * 2] === r)
  const danger = tower ? [1.25, 3.25, 3.55][skill] : 0
  // Check every seat for a tower or a feed, then search the next player's
  // six possible drops. The reply search stays bounded at 36 per turn.
  let best = 0
  for (let j = 0; j < columns; j++) {
    if (drop(plan.after, j) < 0) continue
    const reply = stackPlan(plan.after, j, rivals[0], i)
    const score = reply.points + (reply.block - reply.feed) * weight - Math.abs(j - 2.5) * 0.045
    best = Math.max(best, score)
  }
  return value + danger - [0.74, 0.84, 0.86][skill] * best
}

export function choose(d: Tabletop, m: Match) {
  const i = d.turn,
    b = d.board!,
    options = choices(d),
    skill = m.difficulty
  const rivals = replies(d)
  const guard = i === d.house ? 1.25 : crewRoles[i].caution
  const caution = guard - 1.25
  if (b.kind === 'Match Catch') return recall(b, options, m, caution)
  const stack = b.kind === 'Star Stack'
  const miss = (stack ? [0.36, 0.19, 0.12] : [0.43, 0.19, 0.035])[skill]
  const spread = (stack ? [2.2, 1.02, 0.66] : [2.4, 1.15, 0.23])[skill]
  const threat = stack && options.some((k) => rivals.some((r) => gain(b, k, r).lines > 0))
  if (m.random() < miss * (threat ? [0.79, 0.31, 0.16][skill] : 1)) return pick(options, m)
  function evaluate(k: number) {
    switch (b.kind) {
      case 'Pearl Cove': {
        const plan = covePlan(b, k, rivals, d.plays[i] + 1 >= d.rounds)
        const route = plan.best * (plan.exposed >= 0 ? 0.14 : 0.38) + plan.routes.length * 0.055
        const defence = plan.denied * guard * [0.17, 0.28, 0.37][skill]
        return b.pearls[k] + route + defence
      }
      case 'Star Stack':
        return stackValue(b, k, i, rivals, skill, caution)
      case 'Lantern Lane': {
        const plan = lanePlan(b, k)
        // Two different loose roads give the opponent a choice but not
        // two points at once. In a duel the second one can come back to us.
        const fork = plan.exposed.length === 2 && rivals.length === 1
        const cost = plan.double ? 3.8 : fork ? 0.67 : plan.exposed.length
        return 4 * plan.closed.length - guard * cost
      }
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
