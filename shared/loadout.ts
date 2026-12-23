import { outfitNoise } from './gear.ts'
import { standout, type RoomState } from './data.ts'
import { rideHandling } from './road.ts'
export const visibilityMax = 12
export const vehicleStats = rideHandling.map((spec, i) => ({
  ...spec,
  // % extra time added by a drink while riding. Never changes a sober clock.
  delay: [0, -3, -7, -11, 17, 3, 7, 11, 20, 13][i],
  sus: [0, 1, 3, 5, -3, 4, -1, -3, -4, -2][i],
  visibility: [-1, -1, 2, 1, 0, -2, 0, 1, 2, 1][i],
}))
export const outfitStats = [
  {
    delay: 0,
    sus: 1,
    visibility: 1,
    ability: 'Island time',
    detail: 'Boost everyone within 5 m for 6 seconds.',
  },
  {
    delay: -8,
    sus: 4,
    visibility: -1,
    ability: 'Guest list',
    detail: '−10 Group Sus. Repeats within 20s save 5.',
  },
  { delay: -5, sus: 2, visibility: 0, ability: 'Soft steps', detail: 'Hide from patrols for 6 seconds.' },
  { delay: -9, sus: -1, visibility: 1, ability: 'Track star', detail: 'Boost your speed for 10 seconds.' },
  {
    delay: 7,
    sus: 0,
    visibility: 2,
    ability: 'Second wind',
    detail: 'Shake off a stumble or wobble and get 4 seconds of speed.',
  },
  {
    delay: -9,
    sus: 0,
    visibility: 0,
    ability: 'Time out',
    detail: 'Cut SWAT detection by 28 for everyone within 5 m.',
  },
  {
    delay: 14,
    sus: 3,
    visibility: 2,
    ability: 'Peel away',
    detail: 'Get 5 seconds of speed and 2 seconds of cover.',
  },
  {
    delay: 10,
    sus: 1,
    visibility: 2,
    ability: 'Decoy',
    detail: '3s cover within 5 m. Drop a decoy on foot.',
  },
  {
    delay: 1,
    sus: 4,
    visibility: 0,
    ability: 'Incognito',
    detail: 'Permanently lower your visibility by 2.',
  },
  {
    delay: 4,
    sus: -2,
    visibility: 2,
    ability: 'Warm up',
    detail: 'Thaw nearby friends. Easier texts for 45s and a 5s boost.',
  },
]
export const kits = [
  { name: 'Clean-up kit', icon: '🧽', detail: '−12 Group Sus. Repeats within 20s save 6.' },
  { name: 'Smoke grenade', icon: '💨', detail: 'Hide the crew within 5 m in smoke for 4 seconds.' },
  { name: 'Energy drinks', icon: '⚡', detail: 'Get 6 seconds of speed on foot or at the wheel.' },
  { name: 'Disguise kit', icon: '🎭', detail: 'Permanently lower your visibility by 2.' },
]
// Stagger crew reductions. A second player can still rescue the group immediately.
export const reliefWindow = 20000
export function supplyRelief(s: RoomState, slot: 'kit' | 'outfit', now: number) {
  const max = slot === 'kit' ? 12 : 10
  const left = Math.max(0, (s.world?.reliefReady?.[slot] ?? 0) - now)
  return { amount: left ? max / 2 : max, max, seconds: Math.ceil(left / 1000) }
}

type VisibilityParts = {
  base: number
  prizes: number
  actions: number
  outfit: number
  ride: number
  cover: number
}
export function visibilityDetails(s: RoomState, i: number) {
  const parts: VisibilityParts = { base: 0, prizes: 0, actions: 0, outfit: 0, ride: 0, cover: 0 }
  baseVisibility(s, i, undefined, parts)
  return parts
}

// Apply rewards to the visible meter even if the underlying modifiers exceed its cap.
function baseVisibility(s: RoomState, i: number, additionalGear?: number, parts?: VisibilityParts) {
  const p = s.world?.people[i],
    me = s.players[i]
  if (!me) return 0
  const riding = p && (p.seat >= 0 || !!s.world?.raid?.riders?.includes(i))
  const prizes = (s.world?.city ? outfitNoise : standout)(
    additionalGear === undefined ? me.gear : [...me.gear, additionalGear],
  )
  const actions = p?.visibility || 0,
    outfit = outfitStats[s.outfit].visibility
  const ride = riding ? vehicleStats[s.ride].visibility : 0,
    cover = me.concealment ? -me.concealment : 0
  if (parts) Object.assign(parts, { base: 2, prizes, actions, outfit, ride, cover })
  return 2 + prizes + actions + outfit + ride + cover
}

// A prize comparison should preview lasting changes even during a temporary override.
export function normalVisibility(s: RoomState, i: number, additionalGear?: number) {
  return Math.min(visibilityMax, Math.max(0, baseVisibility(s, i, additionalGear)))
}
export function visibility(s: RoomState, i: number, additionalGear?: number) {
  if (s.world?.people[i]?.buzz?.heroUntil || s.world?.incident?.carrying || s.world?.raid?.body)
    return visibilityMax
  return normalVisibility(s, i, additionalGear)
}

export function reduceVisibility(s: RoomState, i: number, fraction: number) {
  const a = s.players[i],
    raw = baseVisibility(s, i)
  if (raw > 0) a.concealment = (a.concealment || 0) + raw - Math.min(raw, visibilityMax) * fraction
}

// A point adds eight percentage points to the rate of being spotted, never wall vision.
export function detectionFactor(s: RoomState, i: number) {
  return 0.8 + 0.08 * visibility(s, i)
}
export function conceal(s: RoomState, i: number, amount: number) {
  const raw = baseVisibility(s, i)
  if (raw <= 0) return false
  const a = s.players[i]
  a.concealment = (a.concealment || 0) + raw - Math.max(0, Math.min(visibilityMax, raw) - amount)
  return true
}
