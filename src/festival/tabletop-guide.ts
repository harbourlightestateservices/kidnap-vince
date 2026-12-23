import { names } from '../../shared/data'
import {
  boardRating,
  choices,
  covePlan,
  distance,
  gain,
  lanePlan,
  replies,
  roads,
  sailing,
  stackPlan,
  type Lane,
  type Tabletop,
  type Pairs,
} from '../../shared/festival/tabletop-rules'
import type { Frame, Spot } from './tabletop-room'

export const seatName = (d: Tabletop, i: number) => i === d.house ? 'Reese' : names[i]

// Only presentation follows another chair. Controls must still use f.me.
export function watchedSeat({ me, follow, event: { data: d } }: Frame) {
  if (me >= 0) return me
  if (follow !== undefined && d.order.includes(follow) && follow !== d.house) return follow
  return d.order.find((i) => i !== d.house) ?? -1
}

export function lastMoveGoal(d: Tabletop) {
  if (!d.rounds || d.plays[d.turn] + 1 !== d.rounds || replies(d).length) return
  const leader = d.order.reduce((a, b) => d.points[a] >= d.points[b] ? a : b)
  const gap = d.points[leader] - d.points[d.turn]
  if (gap > 0) return 'Last move · ' + gap + ' to tie ' + seatName(d, leader)
  if (d.order.some((i) => i !== d.turn && d.points[i] === d.points[leader])) return 'Last move · 1 to win'
  return 'Last move · You’re in the lead'
}

export function goalLine(d: Tabletop, me: number) {
  const n = d.points[me] ?? 0
  if (n >= d.gold && d.gold > 0) return 'Gold  ·  ' + boardRating(d, me) + '/100'
  return (n >= d.clear ? 'Cleared' : d.clear - n + ' to clear') + '  ·  ' + (d.gold - n) + ' for gold'
}

const pictures = [
  'fish',
  'sailboat',
  'lighthouse',
  'starfish',
  'crab',
  'whale',
  'anchor',
  'life ring',
  'gull',
  'seal',
  'shell',
  'holly',
]
// Even a local practice round must never use the identity of a
// face-down tile to drive a preview or its wording.
export function readFace(b: Pairs, k: number): string | undefined {
  if (k < 0 || (k !== b.first && k !== b.second)) return
  return pictures[b.faces[k]]
}

function position(k: number, cols: number) {
  return 'row ' + (1 + Math.floor(k / cols)) + ', column ' + (1 + (k % cols))
}

function roadPosition(b: Lane, k: number) {
  const offset = b.size * (b.size + 1)
  return k < offset
    ? 'Horizontal road, ' + position(k, b.size)
    : 'Vertical road, ' + position(k - offset, b.size + 1)
}

// A rival's hand is a visual cue. Give the same public position to
// screen readers, including both pictures while they are face up.
export function publicMove({ board: b, last, phase }: Tabletop) {
  if (!b || !last || last.move < 0 || phase === 'end') return
  if (b.kind === 'Match Catch') {
    if (b.first < 0) return
    return [b.first, b.second]
      .filter((k) => readFace(b, k))
      .map((k) => readFace(b, k) + ', ' + position(k, b.faces.length / 4))
      .join('. ')
  }
  if (phase !== 'show') return
  if (b.kind === 'Star Stack') return 'Column ' + (last.move + 1)
  if (b.kind === 'Lantern Lane') return roadPosition(b, last.move)
  return position(last.move, b.size)
}

export function guideMove(
  d: Tabletop,
  k: number,
): { points?: number; risk?: boolean; tip: string; title: string; location?: string } | undefined {
  const b = d.board
  if (k < 0 || !b || !choices(d).includes(k)) return
  const me = d.turn
  switch (b.kind) {
    case 'Pearl Cove': {
      const points = b.pearls[k]
      const last = d.plays[me] + 1 >= d.rounds
      const { routes, best, blocked, denied, exposed } = covePlan(b, k, replies(d), last)
      const jump = routes.length > 0 && distance(b.size, k, routes[0]) > 1
      let tip = routes.length + (routes.length === 1 ? ' exit' : ' routes') + ' · Up to ' + best + ' next'
      if (jump) tip = 'Tide lift · Up to ' + best + ' next'
      if (last) tip = 'Last stop'
      if (blocked >= 0) tip = 'Deny ' + seatName(d, blocked) + ' ' + denied + (denied === 1 ? ' pearl' : ' pearls')
      if (exposed >= 0) tip = seatName(d, exposed) + ' can take your only exit'
      const title = '+' + points + (points === 1 ? ' pearl' : ' pearls')
      return { points, risk: exposed >= 0, title, tip, location: position(k, b.size) }
    }
    case 'Star Stack': {
      const plan = stackPlan(b, k, me, replies(d))
      const risk = plan.feed >= 3
      const tip = risk
        ? seatName(d, plan.exposed) + ' can score ' + plan.feed + ' above'
        : plan.block >= 3
          ? 'Blocks ' + seatName(d, plan.blocked) + '’s ' + plan.block + '-point move'
          : plan.lines
            ? plan.neighbours + ' linked  ·  ' + plan.lines + (plan.lines === 1 ? ' triple' : ' triples')
            : plan.points
              ? 'Connects ' + plan.neighbours + (plan.neighbours === 1 ? ' chip' : ' chips')
              : 'Start a new line'
      return { points: plan.points, risk, title: 'Column ' + (k + 1) + '  ·  +' + plan.points, tip }
    }
    case 'Lantern Lane': {
      const { closed, exposed, double } = lanePlan(b, k)
      const points = closed.length
      const risk = exposed.length > 0
      const title = points ? '+' + points + (points === 1 ? ' block' : ' blocks') : 'Build road'
      let tip = points === 2 ? 'Two squares with one road' : points ? 'Closes the square' : 'No third side here'
      if (risk) tip = exposed.length > 1 ? 'Leaves two separate openings' : 'Leaves a third side for a rival'
      if (double) tip = 'Leaves a double block for a rival'
      return { points, risk, title, tip, location: roadPosition(b, k) }
    }
    case 'Match Catch': {
      const face = readFace(b, b.first)
      const cols = b.faces.length / 4
      const title = 'Row ' + (1 + Math.floor(k / cols)) + '  ·  Tile ' + ((k % cols) + 1)
      return { title, tip: face ? 'Find the ' + face : 'Remember this spot' }
    }
  }
}

function openBlock(b: Lane) {
  const open = new Set<number>()
  for (let lot = 0; lot < b.lots.length; ++lot) {
    if (b.lots[lot] !== -1) continue
    const missing = roads(b, lot).filter((k) => b.edges[k] === -1)
    if (missing.length !== 1) continue
    if (open.has(missing[0])) return 'One road can claim two blocks'
    open.add(missing[0])
  }
  if (open.size) return 'A square needs just one road'
}

// Describe public opportunities, never the rival's private choice or memory.
export function rivalOpportunity(d: Tabletop, seat: number) {
  const b = d.board
  if (b?.kind === 'Lantern Lane') return openBlock(b)
  if (b?.kind === 'Star Stack') {
    const legal = choices(d)
    const triple = legal.find((k) => gain(b, k, d.turn).lines > 0)
    if (triple !== undefined) return 'Triple open in column ' + (triple + 1)
    if (replies(d).includes(seat)) {
      const cap = legal.find((k) => gain(b, k, seat).lines > 0)
      if (cap !== undefined) return 'Column ' + (cap + 1) + ' can be blocked'
    }
  }
  if (b?.kind === 'Pearl Cove' && replies(d).includes(seat)) {
    const mine = sailing(b, b.pawns[seat])
    if (choices(d).some((k) => mine.includes(k))) return 'Both boats can reach the same raft'
  }
}

export function moveResult(d: Tabletop, me: number) {
  const { last, board: b } = d
  if (!last || last.move < 0) return
  if (b?.kind === 'Star Stack') {
    const before = { ...b, slots: b.slots.slice() }
    before.slots[last.cells[0]] = -1
    const plan = stackPlan(before, last.move, last.i, replies(d))
    if (plan.block >= 3) {
      const player = plan.blocked === me ? 'your' : seatName(d, plan.blocked) + '’s'
      return 'Blocked ' + player + ' ' + plan.block + '-point move'
    }
    if (plan.lines) return plan.lines === 1 ? 'A new triple' : plan.lines + ' new triples'
  }
  if (b?.kind === 'Lantern Lane') return last.points === 2 ? 'Two blocks with one road' : openBlock(b)
  if (b?.kind === 'Pearl Cove') {
    const before = { ...b, pearls: b.pearls.slice() }
    before.pearls[last.move] = last.points
    const { blocked } = covePlan(before, last.move, replies(d), true)
    if (blocked >= 0) return 'Cut off ' + (blocked === me ? 'your' : seatName(d, blocked) + '’s') + ' best raft'
    const steps = distance(b.size, last.from, last.move)
    if (steps > 1) return 'Tide lift · ' + steps + ' spaces'
  }
}

export function focusAlong(spots: Spot[], current: number, dx: number, dy: number) {
  const origin = spots.find((a) => a.k === current)
  if (!origin) return spots[dx + dy < 0 ? spots.length - 1 : 0]?.k ?? -1
  let best = Infinity,
    k = current
  for (const spot of spots) {
    const x = spot.x - origin.x,
      y = spot.y - origin.y
    const along = dx * x + dy * y,
      across = Math.abs(dy * x - dx * y)
    if (along < 7) continue
    const effort = along + across * 2.55
    if (effort < best) {
      best = effort
      k = spot.k
    }
  }
  if (k !== current) return k
  // At the end of a row (or column), wrap to its opposite edge.
  // Perspective can move distant centres by a few pixels.
  let edge = Infinity
  for (const spot of spots) {
    const x = spot.x - origin.x,
      y = spot.y - origin.y
    const along = dx * x + dy * y,
      across = Math.abs(dy * x - dx * y)
    if (along >= -7) continue
    const effort = along + across * 4
    if (effort < edge) {
      edge = effort
      k = spot.k
    }
  }
  return k
}
