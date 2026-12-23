import {
  boardRating,
  choices,
  distance,
  gaps,
  sailing,
  stackPlan,
  touching,
  type Tabletop,
  type Pairs,
} from '../../shared/festival/tabletop-rules'
import type { Spot } from './tabletop-room'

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

export function guideMove(
  d: Tabletop,
  k: number,
): { points?: number; risk?: boolean; tip: string; title: string } | undefined {
  const b = d.board
  if (k < 0 || !b || !choices(d).includes(k)) return
  const me = d.turn
  switch (b.kind) {
    case 'Pearl Cove': {
      const points = b.pearls[k]
      const after = { ...b, pearls: b.pearls.slice() }
      after.pearls[k] = 0
      const routes = sailing(after, k)
      const jump = routes.length > 0 && distance(b.size, k, routes[0]) > 1
      const tip =
        d.plays[me] + 1 >= d.rounds
          ? 'Last stop'
          : !routes.length
            ? 'Last raft'
            : jump
              ? 'The tide moves you next'
              : routes.length + (routes.length === 1 ? ' route onward' : ' routes onward')
      return { points, title: '+' + points + (points === 1 ? ' pearl' : ' pearls'), tip }
    }
    case 'Star Stack': {
      const rival = d.order[(d.order.indexOf(me) + 1) % d.order.length]
      const plan = stackPlan(b, k, me, rival)
      const canReply = d.plays[rival] < d.rounds
      const risk = canReply && plan.feed >= 3
      const tip = risk
        ? 'Rival can score ' + plan.feed + ' above'
        : canReply && plan.block >= 3
          ? 'Blocks a ' + plan.block + '-point move'
          : plan.lines
            ? plan.neighbours + ' linked  ·  ' + plan.lines + (plan.lines === 1 ? ' triple' : ' triples')
            : plan.points
              ? 'Connects ' + plan.neighbours + (plan.neighbours === 1 ? ' chip' : ' chips')
              : 'Start a new line'
      return { points: plan.points, risk, title: 'Column ' + (k + 1) + '  ·  +' + plan.points, tip }
    }
    case 'Lantern Lane': {
      const open = touching(b, k).map((j) => gaps(b, j))
      const points = open.filter((n) => n === 1).length
      const risk = open.includes(2)
      const title = points ? '+' + points + (points === 1 ? ' block' : ' blocks') : 'Build road'
      const tip = risk
        ? 'Leaves a third side for a rival'
        : points === 2
          ? 'Two squares with one road'
          : points
            ? 'Closes the square'
            : 'No easy block left here'
      return { points, risk, title, tip }
    }
    case 'Match Catch': {
      const face = readFace(b, b.first)
      const cols = b.faces.length / 4
      const title = 'Row ' + (1 + Math.floor(k / cols)) + '  ·  Tile ' + ((k % cols) + 1)
      return { title, tip: face ? 'Find the ' + face : 'Remember this spot' }
    }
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
