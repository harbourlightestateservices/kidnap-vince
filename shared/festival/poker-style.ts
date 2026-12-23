import { crewRoles } from '../crew-roles.ts'
import type { Match } from './index.ts'
import type { PokerState } from './poker.ts'

// Both the actors and the bots can read a bet, never the other side of a card.
type PublicSeat = Pick<
  PokerState['seats'][number],
  'folded' | 'stack' | 'total' | 'moves' | 'raises' | 'took'
>
type Table = { seats: PublicSeat[]; raiser: number }

export function publicRead(q: PublicSeat) {
  const pace = q.took === undefined ? '' : q.took < 730 ? 'Quick' : q.took >= 1200 ? 'Slow' : 'Steady'
  return { pace, aggression: q.moves ? q.raises / q.moves : 0 }
}

// A shove gives a cautious player pause. Keep this based on the public
// price and stack so the timing of a gesture never gives away a card.
export function decisionTime(i: number, serial: number, call: number, chips: number) {
  const role = crewRoles[i]
  const pause = Math.max(0, call / Math.max(1, chips) - 0.12) * (role?.caution ?? 1.25)
  return Math.round(320 + (role?.react ?? 1100) * 0.17 + ((serial * 137 + i * 79) % 282) + 511 * pause)
}

export function approach(d: Table, m: Match, i: number, lastDeal: boolean) {
  const q = d.seats[i]
  let richest = 0,
    outside = 0,
    middle = 0
  for (const [j, other] of d.seats.entries()) {
    middle += other.total
    if (j === i || (m.people[j] && !m.people[j].active)) continue
    richest = Math.max(richest, other.stack)
    outside += other.stack
  }
  const role = crewRoles[i]
  const nerve = 1.25 - (role?.caution ?? 1.25)
  const urgency = Math.max(0, 1 - (m.duration - m.elapsed) / 32000)
  const behind = Math.min(1, Math.max(-1, (richest - q.stack) / Math.max(200, q.stack)))
  const chase = urgency * behind * (0.5 + m.difficulty * 0.25)
  const bettor = d.seats[d.raiser]
  const pattern =
    bettor && bettor.moves >= 4 && !bettor.folded
      ? (publicRead(bettor).aggression - 0.25) * 0.084 * m.difficulty
      : 0
  return {
    // The final deal cannot be followed by another. A majority can check
    // down safely. A short stack may need a caller to stand any chance.
    protect: lastDeal && m.difficulty > 0 && q.stack > outside + middle,
    needAction: lastDeal && m.difficulty > 0 && q.stack + middle < richest,
    confidence: nerve * 0.045 + pattern + chase * 0.12,
    bluff: Math.max(0.5, 1 + nerve * 0.86 + chase * 0.59),
    pressure: nerve * 0.22 + chase * 0.25,
  }
}
