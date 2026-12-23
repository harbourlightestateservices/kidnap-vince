import { wear, type RoomState } from './data.ts'
import { prizeTip } from './gear.ts'
import { normalVisibility } from './loadout.ts'

// Behaviour of the six stand-ins. Humans keep full control of their own choices.
export const crewRoles = [
  {
    label: 'Showman',
    speed: 0.925,
    react: 1490,
    caution: 0.68,
    tip: 0.62,
    help: 'Throws a diversion when a friend is about to get caught on foot.',
  },
  {
    label: 'Planner',
    speed: 0.83,
    react: 1080,
    caution: 1.6,
    tip: 0.13,
    help: 'Steadies a struggling friend’s texts for 22s.',
  },
  {
    label: 'Mechanic',
    speed: 0.9,
    react: 1300,
    caution: 1.15,
    tip: 0.35,
    help: 'Helps a driver repair a badly damaged ride.',
  },
  {
    label: 'Scout',
    speed: 0.81,
    react: 920,
    caution: 1.8,
    tip: 0.1,
    help: 'Shows the next SWAT moves during a tough search.',
  },
  {
    label: 'Wingman',
    speed: 0.87,
    react: 1260,
    caution: 1.12,
    tip: 0.5,
    help: 'Chips in up to $10 if a friend needs a gift.',
  },
  {
    label: 'Racer',
    speed: 0.945,
    react: 1120,
    caution: 1.28,
    tip: 0.27,
    help: 'Rallies a late friend with five seconds of speed on the way back.',
  },
] as const
export function roadPace(i: number, human: boolean, skill: number) {
  return human ? 0.88 : crewRoles[i].speed + (skill - 1) * 0.018
}
export function prizeChoice(s: RoomState, i: number, choices: readonly number[]) {
  const role = crewRoles[i]
  const caution = role.caution * (s.sus > 70 ? 1.45 : 1)
  const chance = role.tip + ((s.players[i].cash ?? 0) < 14 ? 0.18 : 0)
  let best = choices[0],
    bestValue = -Infinity
  for (const id of choices) {
    // Compare the actual replacement, so a loud hat can be traded for a quiet one.
    const value = chance * prizeTip(id) - caution * normalVisibility(s, i, id) - wear[id].rating * 0.08
    if (value > bestValue) {
      bestValue = value
      best = id
    }
  }
  return best
}
