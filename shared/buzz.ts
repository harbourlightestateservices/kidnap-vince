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
export const blackoutUnits = 12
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
// Waking restores partial control. It never pays off the water needed to sober up.
export const intox = (p: Driver) =>
  p.buzz?.blackout || p.buzz?.heroUntil ? 1 : Math.min(0.95, (p.buzz?.units || 0) / blackoutUnits)
export const impaired = (p: Driver, now: number) =>
  (p.buzz?.blackout || 0) > now || (p.buzz?.frozen || 0) > now
export const phoneTaps = (p: Driver) => 1 + Math.ceil(intox(p) * 4)
export function perceivedProp(p: Driver, id: number) {
  const b = p.buzz
  return id >= 0 && b?.vision === 'props' && b.shift ? (id + b.shift) % 35 : id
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
// Average contributions, not party size. NPCs cannot choose to drink.
// The units are also the exact water cost (two per beer, six per mushroom).
export function susRate(s: RoomState) {
  const w = s.world
  if (!w || ['places', 'prizes', 'morning'].includes(w.step) || w.zone === 3) return 0
  let sum = 0,
    count = 0
  for (const [i, a] of s.players.entries()) {
    if (!a.online || !active(a)) continue
    const p = w.people[i],
      b = p.buzz
    const riding = p.seat >= 0 || w.raid?.riders?.includes(i)
    const scale = 1 + (outfitStats[s.outfit].delay + (riding ? vehicleStats[s.ride].delay : 0)) / 100
    sum += 1 / (1 + 0.3 * Math.min(18, b?.units || 0) * scale)
    count++
  }
  return count ? sum / count : 0
}
