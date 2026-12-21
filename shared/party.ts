import { props } from './data.ts'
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
  'Toast',
  'Spore rush',
  'Clear head',
  'Fresh breath',
  'Second wind',
]
export const family = (n: number) =>
  n >= 30
    ? ['beer', 'shroom', 'water', 'hide', 'boost'][n - 30]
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
export const effectText = (n: number) =>
  n === 28
    ? 'Smoke screen · 7s'
    : {
        beer: 'Crew speed · wobble · +6 Sus',
        shroom: 'Speed & stealth · colour shift · +4 Sus',
        water: 'Clear freeze & wobble · −4 Sus',
        hide: 'Blend in for 12s · −3 Sus',
        boost: 'Speed & focus for 18s',
        decoy: 'Break detection · +3 Sus',
        fog: 'Nearby crew hidden for 7s',
        party: 'Crew speed for 10s · +4 Sus',
        scout: 'Quiet crew · −8 Sus',
        push: 'Knock rivals back · +2 Sus',
      }[family(n)] || props[n]
export function speedFactor(p: Driver, now: number) {
  return (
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
