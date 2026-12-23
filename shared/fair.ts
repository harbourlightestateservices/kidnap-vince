import { nearestCross, crossNames, crossRoads } from './blocks.ts'
import { active, type RoomState } from './data.ts'
import { place, shops, venueDistance, type City } from './city.ts'
import type { Errand } from './commerce.ts'

// One parade shares a real café and supplier with the rest of the city.
// Addresses stay stable across saves, reconnects and changes of driver.
export type Fair = {
  season: number
  site: number
  shop: number
  cross: number
  result?: 'quiet' | 'encore' | 'late'
}
export const parades = [
  {
    title: 'Wedding regatta', mark: '⚓', color: 0x068b9c, accent: 0xffb732,
    story: 'The bride hired a string quartet. A boat club in striped shirts showed up.',
    parcel: 'signal flags', action: 'Wave the flags', part: ['Port', 'Starboard', 'Salute'],
    quiet: 'Bring the boats in', loud: 'Lead the sail-past', shop: 2,
  },
  {
    title: 'Lantern walk', mark: '✦', color: 0xb14b31, accent: 0xffc750,
    story: 'A gust took our paper lanterns. The lighthouse keeper swears he saw a proposal in the sky.',
    parcel: 'paper lanterns', action: 'Light a lantern', part: ['Porch', 'Balcony', 'Arch'],
    quiet: 'Guide the guests home', loud: 'Light the wedding arch', shop: 3,
  },
  {
    title: 'Mummers’ march', mark: '❄', color: 0x276bb6, accent: 0x80e9e0,
    story: 'The whole wedding party came disguised as the groom. Even his mum.',
    parcel: 'cocoa tins', action: 'Strike a tin', part: ['Bass', 'Treble', 'Finale'],
    quiet: 'Warm up the marchers', loud: 'Lead a kitchen band', shop: 4,
  },
  {
    title: 'Blossom parade', mark: '✿', color: 0xb94775, accent: 0xffc37e,
    story: 'The flower girl emptied every basket on a very flattered parking attendant.',
    parcel: 'petal baskets', action: 'Scatter petals', part: ['Aisle', 'Balcony', 'Couple'],
    quiet: 'Decorate the aisle', loud: 'Shower the newlyweds', shop: 3,
  },
] as const

export function startFair(seed: number, season: number): Fair {
  const site = [1, 3, 5, 7][((seed >>> 5) ^ season) & 3]
  const host = place(site), cross = nearestCross(host.x)
  const nearby = shops
    .filter((_, i) => i % 6 === parades[season].shop)
    .sort((a, b) => venueDistance(host, place(a), cross) - venueDistance(host, place(b), cross))
  // A short handoff stays practical even for a crew that arrived on foot.
  const shop = (seed & 1) && venueDistance(host, place(nearby[1]), cross) < 610 ? nearby[1] : nearby[0]
  return { site, shop, cross, season }
}

export const paradeStreet = (fair: Fair) => crossNames[crossRoads.indexOf(fair.cross)]
// A substitute can collect the handoff at the café if the whole team has
// disconnected or gone home. A returning player keeps their credit.
export const paradeRunner = (job: Errand, s: RoomState) =>
  (job.members ?? [job.owner]).find(i => s.players[i].online && active(s.players[i]))
export const detour = (c?: City) => c?.fair && !c.fair.result ? c.fair.cross : undefined
export const paradeBlock = { start: -126, end: -61 }
// An advisory slow zone leaves room for anyone who was already driving
// through when the parade began. Brake gently on both approaches.
export function paradePace(c: City | undefined, p: { x: number; z: number }) {
  const cross = detour(c)
  if (cross === undefined || Math.abs(p.x - cross) > 7.3) return Infinity
  const gap = Math.max(0, paradeBlock.start - p.z, p.z - paradeBlock.end)
  return gap < 19 ? 4.1 + gap * 0.54 : Infinity
}
export function paradeGoal(fair: Fair, j: Errand) {
  const story = parades[fair.season]
  if (!j.progress) return 'Collect ' + story.parcel
  if (!j.code) return story.quiet
  return j.progress === 1 ? story.loud : story.action
}

// The sweep runs on remaining job time. A raid or a room pause stops the
// pointer as well as the clock. Each valid attempt starts a fresh sweep.
export function paradeCue(j: Errand) {
  const elapsed = (j.sweep ?? j.ms) - j.ms
  const u = (Math.max(0, elapsed) / 1800) % 2
  const pointer = 1 - Math.abs(u - 1)
  const target = [0.3, 0.8, 0.55][j.progress - 2]
  const margin = 0.17
  return { pointer, target, margin, ready: Math.abs(pointer - target) <= margin }
}
