import { props } from './data.ts'
import { beerRelief, impaired, intox } from './buzz.ts'
import type { Driver } from './sim.ts'
export const itemEffects = [
  'Sprint',
  'Squeak decoy',
  'Disguise',
  'Crew float',
  'Confetti cover',
  'Rally horn',
  'Rally tune',
  'Bubble cover',
  'Disco dash',
  'Singalong',
  'Extend punch',
  'Point the way',
  'Victory boost',
  'Noise decoy',
  'Duck decoy',
  'Crew rally',
  'Scout',
  'Night vision',
  'Hide in plain sight',
  'Gift disguise',
  'Disguise',
  'Crew photo',
  'Team cover',
  'Toy decoy',
  'Bounce back',
  'Share a slice',
  'Air solo',
  'Double Vince',
  'Smoke screen',
  'Blend in',
  'Beer',
  'Mushroom gamble',
  'Clear head',
  'Fresh breath',
  'Second wind',
  'Fully sober',
]
export const family = (n: number) =>
  n >= 30
    ? ['beer', 'shroom', 'water', 'hide', 'boost', 'pill'][n - 30]
    : [1, 13, 14, 23, 27].includes(n)
      ? 'decoy'
      : [4, 7, 22, 28].includes(n)
        ? 'fog'
        : [2, 18, 19, 20, 29].includes(n)
          ? 'hide'
          : [3, 5, 6, 8, 9, 15, 21, 25, 26].includes(n)
            ? 'party'
            : [16, 17, 11].includes(n)
              ? 'scout'
              : [10, 24].includes(n)
                ? 'push'
                : 'boost'
export const effectText = (n: number, doses = 0) =>
  n === 28
    ? 'Smoke · 7s cover · −30 detection'
    : {
        beer: '−' + beerRelief + ' Sus · slows clock · 7 = blackout',
        shroom:
          doses === 2 ? 'Hero Trip · reset Sus · max visibility 30s' : 'Gamble · 3 for Hero Trip · 6 waters',
        water: '½ beer or ⅙ mushroom · thaw',
        pill: 'Clear all intoxication',
        hide: '12s cover · −1 visibility · −3 Sus',
        boost: 'Speed & focus for 18s',
        decoy: 'Clear detection or −6 Sus · 8s cover',
        fog: 'Crew cover 7s · −30 detection',
        party: 'Steady crew · 12s boost · +3 Sus',
        scout: 'Mark reports 20s · −8 Sus',
        push: 'Shove · 6s boost · +2 Sus',
      }[family(n)] || props[n]
export function speedFactor(p: Driver, now: number, sprint = false) {
  if (impaired(p, now) && !p.buzz?.blackout) return 0
  return (
    (sprint && !p.stance && !p.ring && !p.buzz?.blackout ? 1.5 : 1) *
    (1 - intox(p) * 0.32) *
    (p.stance === 'prone' ? 0.28 : p.stance === 'crouch' ? 0.57 : 1) *
    ((p.boostUntil || 0) > now ? 1.38 : 1) *
    (1 + 0.047 * Math.min(6, p.escapes || 0))
  )
}

export function activityGear(w: import('./sim.ts').World, p: Driver) {
  if (p.seat >= 0 || p.kart >= 0 || p.arrestedAt || p.carry !== w.stop) return -1
  if (w.step === 'return' && w.stop % 2) return p.carry
  if (w.step !== 'activity' || !p.inside || (w.stop === 8 && p.finish)) return -1
  return p.carry
}
