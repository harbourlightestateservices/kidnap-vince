import { active, type RoomState } from './data.ts'
import { outfitStats, vehicleStats } from './loadout.ts'
import {
  angle,
  clamp,
  dist,
  local,
  toward,
  type Action,
  type Body,
  type Driver,
  type Point,
  type World,
} from './sim.ts'

// One unit is exactly one bottle of water, even after mixing drinks.
export const blackoutUnits = 14
export type BuzzState = {
  units: number
  spores: number
  doses?: number
  heroUntil?: number
  blackout?: number
  frozen?: number
  gameEdge?: number
  phone?: { act: string; taps: number; at: number }
  vision?: 'patrol' | 'rescue' | 'props'
  since?: number
  origin?: Body
  shift?: number
  phantom?: Point & { yaw: number; revived?: number }
  reviving?: boolean
}
export const beers = (p: Driver) => (p.buzz ? (p.buzz.units - p.buzz.spores) / 2 : 0)
export const lostCount = (p: Driver) => beers(p) >= 3
// Waking restores partial control but leaves the water cost intact. A mushroom gives 50% impairment.
export function intox(p: Driver) {
  const b = p.buzz
  if (!b) return 0
  if (b.blackout || b.heroUntil) return 1
  return Math.min(0.95, (b.units - b.spores) / blackoutUnits + b.spores / 12)
}
// Only the personal gauge wanders. The room clock and controls always use real intake.
export function buzzReading(p: Driver, now: number, i: number) {
  const actual = Math.round(100 * intox(p))
  if (!lostCount(p) || p.buzz?.blackout || p.buzz?.heroUntil) return actual
  const amount = Math.min(6, beers(p)) - 3
  const range = 4 + 4 * amount + amount * amount
  const t = now / 1000 + i * 7.13
  const drift = 0.74 * Math.sin(t * 1.12) + 0.26 * Math.sin(t * 2.17 + 0.6)
  // Let the top two levels overlap, without suggesting a blackout already happened.
  return Math.round(Math.min(actual, 97 - range) + drift * range)
}
export const impaired = (p: Driver, now: number) =>
  (p.buzz?.blackout || 0) > now || (p.buzz?.frozen || 0) > now
export const phoneTaps = (p: Driver,now=Infinity) =>
  Math.max(1, 1 + Math.ceil(intox(p) * 4) - ((p.focusUntil??0)>now?1:0))
export function perceivedProp(p: Driver, id: number) {
  const b = p.buzz
  // A found recovery pill is the one dependable item during a prop illusion.
  return id >= 0 && id < 35 && b?.vision === 'props' && b.shift ? (id + b.shift) % 35 : id
}

export function canImagine(w: World, p: Driver) {
  return (
    !w.raid &&
    !w.chase &&
    !w.incident &&
    !w.jail &&
    !p.inside &&
    p.seat < 0 &&
    p.kart < 0 &&
    ['meet', 'park', 'grid', 'activity', 'return', 'house'].includes(w.step) &&
    !w.goal
  )
}
export function phantomAction(w: World, i: number): Action | undefined {
  const p = w.people[i],
    q = p?.buzz?.phantom
  if (
    !q ||
    p.ring ||
    q.revived !== undefined ||
    p.buzz?.reviving ||
    !canImagine(w, p) ||
    dist(p, q) > 2.3 ||
    Math.abs(angle(toward(p, q) - p.yaw)) > 0.84
  )
    return
  return { id: 'phantom', label: 'Resuscitate', x: q.x, y: 0.45, z: q.z, range: 2.3 }
}

// Only the renderer gets this projection. It never replaces the room state
// used for input, real arrests, collisions, pathfinding or network snapshots.
export function imaginedRaid(w: World, i: number, now: number): World {
  const p = w.people[i],
    b = p?.buzz,
    origin = b?.origin
  if (
    !origin ||
    b?.since === undefined ||
    b.vision !== 'patrol' ||
    !canImagine(w, p) ||
    p.arrestedAt !== undefined
  )
    return w
  const started = b.since,
    age = (now - started) / 1000
  if (age < 0 || age > 22) return w
  const landing = local(origin, 0, -8)
  const hidden = !!p.stance || (p.hiddenUntil || 0) > now
  const alert = age > 9 && !hidden
  const officers = [-1, 0, 1].map((side, j) => {
    const start = local(origin, side * 1.14, -8 + j * 0.48)
    const drop = clamp((age - 4.6 - j * 0.25) / 1.85, 0, 1)
    const run = clamp((age - 7 - j * 0.21) / 8, 0, 1)
    const target = hidden
      ? local(origin, side * 4.5, -2)
      : local({ ...origin, x: p.x, z: p.z }, side * 1.6, -1.4)
    const spot = { x: start.x + (target.x - start.x) * run, z: start.z + (target.z - start.z) * run }
    return {
      ...spot,
      y: 5 * (1 - drop),
      deployed: drop >= 1,
      stride: run > 0 && run < 1 ? 0.77 : 0,
      alert,
      yaw: toward(spot, p) + (hidden ? Math.sin(age + j) * 1.6 : 0),
    }
  })
  return {
    ...w,
    zone: age > 9 ? 2 : 1,
    raid: {
      started,
      mode: 'helicopter',
      interrupted: w.step,
      searchAt: started + 9000,
      until: started + 22000,
      landing,
      approach: [local(origin, -13, -38), landing],
      officers,
      cover: [],
      routes: [],
      exposure: w.people.map((_, j) => (i === j && alert ? clamp((age - 9) * 9, 0, 100) : 0)),
      hidden: w.people.map((_, j) => j === i && hidden),
      karts: [],
    },
  }
}

export const beerRelief = 4
export const heroMs = 30000
// Extra fractions of the three-second base interval, indexed by the number of full beers still active.
// Interpolate half steps when a player drinks water.
const beerDelay = [0, 0.2, 0.5, 0.9, 1.4, 2, 2.8]
function delay(p: Driver) {
  const n = Math.min(beerDelay.length - 1, beers(p))
  const beer = (beerDelay[Math.floor(n)] + beerDelay[Math.ceil(n)]) / 2
  return beer + Math.min(18, p.buzz?.spores || 0) * 0.3
}
export function susRate(s: RoomState) {
  const w = s.world
  if (!w || ['places', 'prizes', 'morning'].includes(w.step) || w.zone === 3) return 0
  let extra = 0,
    playing = false
  for (const [i, a] of s.players.entries()) {
    if (!a.online || !active(a)) continue
    playing = true
    const p = w.people[i]
    if (!p.buzz) continue
    const riding = p.seat >= 0 || w.raid?.riders?.includes(i)
    const scale = 1 + (outfitStats[s.outfit].delay + (riding ? vehicleStats[s.ride].delay : 0)) / 100
    extra += delay(p) * scale
  }
  // Stack the first nine bonus seconds in full. Every further drink still helps,
  // but even a whole crew at six beers stays under eighteen seconds per point.
  if (extra > 3) extra = 3 + (2 * (extra - 3)) / (2 + (extra - 3))
  return playing ? 1 / ((s.rules?.clock ?? 3) * (1 + extra)) : 0
}
