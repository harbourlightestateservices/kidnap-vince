import { place, court, skate, climbing, boardGames, airport, bank, type Place } from './city.ts'
import type { ScoreCard } from './visits.ts'
import type { Standing } from './festival/index.ts'
import { syncGoal, syncRelief, syncWindow } from './festival/refresh-sync.ts'

export const clearRating = 60
export const goldRating = 90
export const clearSeconds = 24
export const goldSeconds = 43
export const goldCash = 4
export const extraCash = 14
export const sparePass = 10
export const clearRelief = 3
export const clearCash = (k: number) => (place(k).kind === 'break' ? 3 : 6)
export const optionalRound = (q: Place) => q.kind === 'break' || q.kind === 'sport'
export const goldTarget = (k: number) => (place(k).kind === 'break' ? 'Flawless' : '90 rating')
export const earnsGold = (k: number, row: Standing) =>
  row.score >= clearRating && (place(k).kind === 'break' ? !!row.perfect : row.score >= goldRating)
export function crewRelief(clears: number, gold: number, players: number) {
  if (gold === players && gold >= 3) return 100
  return clears * clearRelief + gold * (5 + gold)
}
export const premium = (k: number) => {
  if ([1, 16, 20, 58].includes(k)) return 'One safe escape'
  if ([5, 17, 21, 53, 55, 61].includes(k)) return 'Clear visibility'
  if ([3, 19, 51, 54, 56, 62].includes(k)) return '$14 bonus'
  if (k === airport) return 'Bonus flight pay'
  if (k === bank) return 'Bigger payout'
  return 'Half visibility'
}
export function bonusText(k: number, held = false) {
  const benefit = premium(k)
  if (benefit === 'One safe escape') return held ? '$10 for spare pass' : 'Escape one arrest'
  if (benefit === '$14 bonus') return '$14 extra'
  if (benefit === 'Half visibility') return 'Halve visibility'
  return benefit
}
export function goalText(k: number) {
  return k === court
    ? 'Win the match'
    : k === skate
      ? 'Beat the park target'
      : k === boardGames
        ? 'Reach the board target'
        : k === climbing
          ? 'Climb 15 m'
          : 'Reach a 60 rating'
}

// Use one description for the lobby, reception desk, map and the in-game guide.
// Each tier is per player and venue. Everyone can still post a better score.
export function rewardsFor(k: number, record?: ScoreCard, held = false) {
  const pass = clearCash(k)
  const boost = record?.awarded
    ? 'Clear claimed'
    : '60+ · $' + pass + ' · ' + clearSeconds + 's speed · −' + clearRelief + ' Group Sus'
  const goal = goldTarget(k),
    perk = bonusText(k, held)
  const add = record?.perfect
    ? 'Gold claimed'
    : goal + ' · +$' + goldCash + ' · ' + perk + ' · ' + goldSeconds + 's speed'
  const maxed = record?.perfect && record.best >= 100
  const brief = record?.perfect
    ? maxed
      ? 'Max rating · All rewards claimed'
      : 'Rewards claimed · Beat ' + record.best
    : record?.awarded
      ? goal + ' · +$' + goldCash + ' · ' + perk
      : '60+ · $' + pass + ' & −3 Group Sus. ' + goal + ' · ' + perk
  const short = record?.perfect ? (maxed ? brief : 'Personal best only') : boost + '\n' + add
  const risk = 'Under 30 risks +3 Group Sus.'
  const team =
    'First clear or gold refunds this round’s clock increase once. Gold cuts more Sus. All first golds together (3+ players) clear Group Sus.' +
    (place(k).kind === 'break'
      ? ' Sync ' + syncGoal + ' hits within ' + syncWindow/1000 + 's of a partner for −' + syncRelief +
        ' more Sus if you both earn a new reward.'
      : '')
  return { boost, add, short, brief, risk, team, goal, perk }
}
