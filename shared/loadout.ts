import { standout, type RoomState } from './data.ts'
import { rideHandling } from './road.ts'
export const visibilityMax = 12
export const vehicleStats = rideHandling.map((spec, i) => ({
  ...spec,
  sus: [0, 2, 5, 4, -3, 6, 1, -4, -5, 3][i],
  visibility: [-1, 0, 2, 1, -1, -2, 1, 2, 2, 0][i],
}))
export const outfitStats = [
  { sus: 1, visibility: 1, ability: 'Island time', detail: 'Give nearby friends 4 seconds of speed.' },
  { sus: 3, visibility: -1, ability: 'Guest list', detail: 'Remove 4 group Sus.' },
  { sus: 1, visibility: 0, ability: 'Soft steps', detail: 'Hide from patrols for 4 seconds.' },
  { sus: 2, visibility: 0, ability: 'Sprint', detail: 'Boost your speed for 7 seconds.' },
  {
    sus: 0,
    visibility: 1,
    ability: 'Second wind',
    detail: 'Shake off a stumble or wobble and get 4 seconds of speed.',
  },
  { sus: 2, visibility: 0, ability: 'Time out', detail: 'Lower your SWAT detection by 28 points.' },
  { sus: -2, visibility: 2, ability: 'Peel away', detail: 'Get 5 seconds of speed and 2 seconds of cover.' },
  { sus: -3, visibility: 2, ability: 'Decoy', detail: 'Hide nearby friends for 3 seconds.' },
  { sus: 4, visibility: -1, ability: 'Incognito', detail: 'Permanently lower your visibility by 1.' },
  { sus: 0, visibility: 1, ability: 'Warm up', detail: 'Clear Brain Freeze and get 5 seconds of speed.' },
]
export const kits = [
  { name: 'Clean-up kit', icon: '🧽', detail: 'Remove 3 group Sus.' },
  { name: 'Smoke grenade', icon: '💨', detail: 'Drop a smoke screen for 4 seconds.' },
  { name: 'Energy drinks', icon: '⚡', detail: 'Get 6 seconds of speed on foot or at the wheel.' },
  { name: 'Disguise kit', icon: '🎭', detail: 'Permanently lower your visibility by 1.' },
]
// Apply rewards to the visible meter even if the underlying modifiers exceed its cap.
function baseVisibility(s: RoomState, i: number, additionalGear?: number) {
  const p = s.world?.people[i],
    me = s.players[i]
  if (!me) return 0
  const riding = p && (p.seat >= 0 || !!s.world?.raid?.riders?.includes(i))
  return (
    2 +
    standout(additionalGear === undefined ? me.gear : [...me.gear, additionalGear]) +
    (p?.visibility || 0) +
    outfitStats[s.outfit].visibility +
    (riding ? vehicleStats[s.ride].visibility : 0) -
    (me.concealment || 0)
  )
}

export function visibility(s: RoomState, i: number, additionalGear?: number) {
  if (s.world?.incident?.carrying || s.world?.raid?.body) return visibilityMax
  return Math.min(visibilityMax, Math.max(0, baseVisibility(s, i, additionalGear)))
}

export function reduceVisibility(s: RoomState, i: number, fraction: number) {
  const a = s.players[i],
    raw = baseVisibility(s, i)
  if (raw > 0) a.concealment = (a.concealment || 0) + raw - Math.min(raw, visibilityMax) * fraction
}
