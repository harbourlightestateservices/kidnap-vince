import {crossDistance,crossRoads,streets,summitZ} from './blocks.ts'
import {places} from './city.ts'
import {atYard} from './blocks.ts'
import { garages } from './getaway.ts'
import { covers, dist, stopX, track, roadZ, type Point, type World } from './sim.ts'

export type Spot = Point & {
  facing?: number
  kind?: 'Bush' | 'Dumpster' | 'Closet' | 'Recycling bin' | 'Bunker' | 'Tires'
}
// Hiding belongs to this search only. Venue admission and the interrupted
// activity are kept separate, including for players rejoining mid-search.
export type Hide = {
  spot: Spot
  start: number
  yaw: number
  path: Point[]
  entry: Point
  inside: boolean
  officer?: number
  checkAt?: number
  signal?: 'phone' | 'noise' | 'sight'
  opened?: number
  exit?: number
}
export const enterMs = 1850,
  exitMs = 1250,
  revealMs = 690,
  searchDoorMs = 1880
export const enclosed = (c: Spot) =>
  c.kind === 'Closet' || c.kind === 'Dumpster' || c.kind === 'Recycling bin'
export function occupant(w: World, c: Spot) {
  return Object.values(w.raid?.hiding || {}).find((h) => h.inside && h.spot.x === c.x && h.spot.z === c.z)
}
// Local negative Z is the front of the furniture.
export function inFront(c: Spot, distance: number, side = 0) {
  const a = c.facing || 0
  return {
    x: c.x + Math.sin(a) * distance + Math.cos(a) * side,
    z: c.z - Math.cos(a) * distance + Math.sin(a) * side,
  }
}
export const doorway = (c: Spot) => inFront(c, 1.26, c.kind === 'Recycling bin' ? 0.49 : 0)
export function guarded(w: World, c: Spot) {
  if (!w.raid || !enclosed(c)) return false
  const door = doorway(c)
  return w.raid.officers.some((o) => o.deployed && dist(o, door) < 1.25)
}
let map: Spot[] | undefined
// Fixed map landmarks. Neither the players' positions nor SWAT dispatch determine their placement.
export function landmarks() {
  if (map) return map
  const out: Spot[] = []
  const add = (x: number, z: number, kind: Spot['kind'], facing = 0) => out.push({ x, z, kind, facing })
  for (const z of [-20, -12, -3, 6, 14, 21]) {
    add(6.04, z, z === -12 ? 'Dumpster' : 'Bush')
    add(-9.25, z + 1, 'Recycling bin')
  }
  for (let x = 0; x < stopX(9) + 14; x += 14) {
    if (crossDistance(x)>9&&!garages.some((center) => Math.abs(x - center) < 22))
      add(x, roadZ(x) - 7.65, x % 28 ? 'Dumpster' : 'Bush', Math.PI)
    if (x > 12 && !Array.from({ length: 10 }, (_, j) => stopX(j)).some((a) => Math.abs(x - a) < 9))
      {
       const along=x===714?x+4:x
       add(along, roadZ(along) + 7.23, 'Bush')
      }
  }
  for (let n = 0; n < 12; n++) {
    const q = track(n * 12.85, 14.77)
    add(q.x, q.z, 'Tires')
  }
  for (let j = 1; j <= 9; j++) {
    const x = stopX(j)
    for (const d of [-1, 1]) {
      add(x + d * 7, -26.66, 'Recycling bin')
      if (j !== 6 && j !== 2) add(x + d * 8, -21.48, 'Closet', (-d * Math.PI) / 2)
      if (j === 8) add(x + d * 8, -7, 'Closet', (-d * Math.PI) / 2)
    }
    if (j === 2) for (const [dx, z] of covers) add(x + dx, z, 'Bunker')
    if (j === 6) add(x + 1.56, -18, 'Recycling bin')
  }
  for(const road of streets){
    for(let x=109;x<1790;x+=13){
      if(crossDistance(x)<10||places.some(q=>q.road===road&&Math.abs(q.x-x)<3.4))continue
      const d=x%2?1:-1
      if(d<0&&atYard(x,road,1))continue
      add(x,road+d*9.1,x%5===1?'Closet':x%3?'Dumpster':'Bush',d>0?0:Math.PI)
    }
  }
  for(const x of crossRoads)for(let z=summitZ+18;z<roadZ(x)-12;z+=17){
    if(streets.some(r=>Math.abs(r-z)<=12))continue
    const d=z%2?1:-1
    add(x+9.3*d,z,z%4?'Bush':'Dumpster',-d*Math.PI/2)
  }
  return (map = out)
}
export const nearbySpot = (w: World, p: Point) => w.raid?.cover.find((c) => dist(c, p) < 1.98)

// Cache each short stretch of the map for walking and line-of-sight checks.
const districts = new Map<number, Spot[]>()
export function localSpots(p: Point) {
  const key = Math.floor(p.x / 24)
  let list = districts.get(key)
  if (!list) {
    list = landmarks().filter((c) => c.x >= key * 24 - 2 && c.x < (key + 1) * 24 + 2)
    districts.set(key, list)
  }
  return list
}

export const spotKey = (c: Point) => c.x + ',' + c.z
const searchable = (c: Spot) => c.kind === 'Closet' || c.kind === 'Dumpster'

// The same physical locations exist between raids. Never accept coordinates
// from a client, or let a player search a teammate's hiding place.
export function searchSpot(w: World, i: number, now: number) {
  const p = w.people[i]
  if (
    !p ||
    p.seat >= 0 ||
    p.kart >= 0 ||
    p.inside ||
    p.ring ||
    p.stamp > now ||
    (p.stumble || 0) > now ||
    w.jail ||
    w.incident ||
    w.zone === 3 ||
    w.raid?.pursuit?.kind === 'sea' ||
    w.chase?.holder === i ||
    (i === 5 && w.chase && w.chase.holder >= 0) ||
    ['places', 'prizes', 'morning'].includes(w.step)
  )
    return
  const h = w.raid?.hiding?.[i]
  if (h) {
    if (
      h.inside &&
      searchable(h.spot) &&
      now >= h.start + enterMs &&
      h.exit === undefined &&
      h.opened === undefined &&
      h.officer === undefined
    )
      return h.spot
    return
  }
  return localSpots(p).find((c) => searchable(c) && dist(p, c) < 1.98 && !occupant(w, c) && !guarded(w, c))
}

// Use the room clock for the actor, door and searcher's hand on every client.
export function hideFrame(h: Hide, now: number) {
  const smooth = (t: number, a: number, b: number) => {
    const x = Math.min(1, Math.max(0, (t - a) / (b - a)))
    return x * x * (3 - 2 * x)
  }
  const search = h.opened !== undefined
  const leaving = search || h.exit !== undefined
  const t = search
    ? (now - h.opened!) / searchDoorMs
    : leaving
      ? (now - h.exit!) / exitMs
      : (now - h.start) / enterMs
  const approach = leaving ? 1 : smooth(t, 0, 0.24)
  const open =
    smooth(t, leaving ? 0.08 : 0.21, leaving ? 0.32 : 0.39) * (1 - smooth(t, search ? 0.86 : 0.79, 1))
  const depth = leaving ? 1 - smooth(t, search ? 0.51 : 0.32, search ? 0.86 : 0.77) : smooth(t, 0.39, 0.79)
  return { approach, depth, open, leaving }
}
