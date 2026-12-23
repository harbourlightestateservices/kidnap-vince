import type { RoomState } from '../shared/data'
import {
  kits,
  outfitStats,
  supplyRelief,
  vehicleStats,
  visibilityDetails,
  normalVisibility,
} from '../shared/loadout'

const signed = (n: number) => (n < 0 ? '−' : '+') + Math.round(Math.abs(n) * 100) / 100
const remaining = (time = 0, now: number) => Math.max(0, Math.ceil((time - now) / 1000))
export function durationText(s: RoomState, i: number, now: number) {
  const p = s.world?.people[i]
  if (!p) return ''
  const powers: [string, number?][] = [
    ['Cover', p.hiddenUntil],
    ['Speed', p.boostUntil],
    ['Focus', p.focusUntil],
    ['Scan', s.world?.scanUntil],
  ]
  return powers
    .filter(([, t]) => remaining(t, now))
    .map(([name, t]) => name + ' ' + remaining(t, now) + 's')
    .join(' · ')
}
export function riskFactors(s: RoomState, i: number, now: number) {
  const w = s.world!,
    p = w.people[i],
    parts = visibilityDetails(s, i)
  const riding = p.seat >= 0 || !!w.raid?.riders?.includes(i)
  const modifier = outfitStats[s.outfit].delay + (riding ? vehicleStats[s.ride].delay : 0)
  const pressure =
    (riding ? 'Outfit & ride' : 'Outfit') +
    ' · ' +
    (modifier ? signed(modifier) + '%' : 'no change') +
    ' to drink slowdown. Sober timing stays the same.'
  const source = [
    w.incident?.carrying || w.raid?.body
      ? 'Body carried · maximum for everyone'
      : p.buzz?.heroUntil
        ? 'Hero Trip · maximum for ' + remaining(p.buzz.heroUntil, now) + 's'
        : '',
    'Base ' + parts.base,
    'Outfit ' + signed(parts.outfit),
    riding ? 'Ride ' + signed(parts.ride) : '',
    parts.prizes ? 'Prizes ' + signed(parts.prizes) : '',
    parts.actions ? 'Actions ' + signed(parts.actions) : '',
    parts.cover ? 'Concealment ' + signed(parts.cover) : '',
  ]
    .filter(Boolean)
    .join(' · ')
  const search = w.raid && !w.raid.pursuit
  const advice = !search
    ? ''
    : (p.hiddenUntil ?? 0) > now
      ? 'Covered for ' + remaining(p.hiddenUntil, now) + 's. Get out of sight.'
      : (p.noisyUntil ?? 0) > now || p.speed > 2.8
        ? 'Noise is helping the officers find you. Slow down and break sight.'
        : p.stance
          ? 'Stay low near cover until they move on.'
          : 'Crouch by cover or lie down to be harder to spot.'
  return { pressure, source, advice }
}
export function roleDescription(s: RoomState, i: number, slot: 'kit' | 'outfit', now: number) {
  const kit = slot === 'kit',
    me = s.players[i],
    p = s.world!.people[i]
  if (kit ? me.kitUsed : me.outfitUsed) return 'Used'
  const code = kit ? (s.kit ?? 0) : s.outfit
  const detail = kit ? kits[code].detail : outfitStats[code].detail
  if (kit ? code === 0 : code === 1) {
    if (!s.sus) return 'Group Sus is clear · save this for later'
    const { amount, max, seconds } = supplyRelief(s, slot, now)
    const immediate = '−' + Math.round(Math.min(amount, s.sus) * 100) / 100 + ' Group Sus now'
    return (
      immediate +
      (seconds ? ' · full −' + max + ' in ' + seconds + 's' : s.sus < max ? ' · up to −' + max : '')
    )
  }
  if (!kit && [2, 5, 7].includes(code) && !s.world?.raid) return 'During a raid · ' + detail
  if (kit ? code === 3 : code === 8) {
    if (p.buzz?.heroUntil || s.world?.incident?.carrying || s.world?.raid?.body)
      return 'Wait for maximum visibility to clear'
    if (!normalVisibility(s, i)) return 'Visibility is clear · save for later'
  }
  return detail
}
