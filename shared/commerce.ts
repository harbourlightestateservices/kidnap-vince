import { place, places, shops, jobStops, venueDistance, type Place } from './city.ts'
import { vehicleOf } from './fleet.ts'
import { active, props, type RoomState } from './data.ts'
import { type World, type Point, type Action, type Driver } from './sim.ts'
import type { Crossing } from './incident.ts'
import { family, effectText } from './party.ts'
import { visibility } from './loadout.ts'
import { intox } from './buzz.ts'
import { paradeGoal } from './fair.ts'
import { pendingExtra, weddingExtras, type Request } from './weddingExtras.ts'

export const walletStart = 45,
  allowance = 28,
  trustNeeded = 3
export const giftPrice = { flowers: 18, chocolate: 14 }
export type Product = { key: string; name: string; desc: string; price: number; prop?: number }
const stock = (prop: number, price: number): Product => ({
  key: 'p' + prop,
  prop,
  price,
  get name() {
    return props[prop]
  },
  get desc() {
    return effectText(prop)
  },
})
export const products: Product[][] = [
  [
    stock(32, 3),
    stock(33, 8),
    stock(34, 11),
    { key: 'slippers', name: 'Quiet soles', desc: 'Walk more quietly through the house tonight.', price: 25 },
  ],
  [stock(30, 6), stock(32, 3), stock(25, 9), stock(9, 12)],
  [
    stock(28, 16),
    stock(17, 17),
    {
      key: 'shield',
      name: 'Getaway pass',
      desc: 'Auto-escape the next SWAT grab. No jail or home immunity.',
      price: 48,
    },
    {
      key: 'hush',
      name: 'Silent mode',
      desc: 'Mute phone alerts for SWAT for the rest of the night.',
      price: 32,
    },
  ],
  [
    {
      key: 'flowers',
      name: 'Bouquet',
      desc: 'Keep it ready in case your wife comes looking.',
      price: giftPrice.flowers,
    },
    stock(19, 9),
    stock(29, 14),
  ],
  [
    {
      key: 'chocolate',
      name: 'Box of chocolates',
      desc: 'One apology, ready to give when she arrives.',
      price: giftPrice.chocolate,
    },
    stock(25, 9),
    stock(34, 12),
  ],
  [stock(32, 3), stock(25, 9), stock(20, 8), stock(14, 10), stock(30, 6)],
]
export const stockAt = (id: number) => products[shops.indexOf(id) % products.length] ?? []
export const procured = (s: RoomState, i: number, q: Product) => {
  const a = s.players[i],
    p = s.world!.people[i]
  if (q.prop !== undefined) return (a.bag?.length ?? 0) >= 4 ? 'Bag full' : ''
  if (q.key === 'shield') return a.safetyPass ? 'Equipped' : ''
  if (q.key === 'hush') return a.silent ? 'Equipped' : ''
  if (q.key === 'slippers') return a.slippers ? 'Equipped' : ''
  if (!p.phone && !s.players.some((friend,j) => j!==i && friend.online && active(friend))) return 'No partner'
  return p.gift ? 'Gift packed' : ''
}
export function pillHint(s: RoomState, i: number) {
  const p = s.world?.people[i]
  if (p?.buzz?.blackout) return 'Use after blackout'
  return !p?.buzz?.units && s.players[i].status !== 'Brain Freeze' ? 'Already sober · keep for later' : ''
}

export const usableBag = (w: World, i: number) =>
  !w.jail &&
  !w.incident &&
  !w.people[i].ring &&
  !['morning', 'places', 'prizes', 'house'].includes(w.step) &&
  w.zone !== 3
// One round between competitions. Split personal costs and cap the crew benefit.
export const slicePrice = 9
export function pizzaRound(s: RoomState, i: number) {
  const w = s.world, c = w?.city, a = s.players[i]
  if (!c || !w || !a?.online || !active(a) || w.step !== 'road' || w.raid || w.incident ||
      w.jail || c.guests?.[i] || w.people[i].ring || w.people[i].phone?.talk) return
  return {
    id: 'pizza:' + c.done.length,
    bought: !!c.slices?.includes(i),
    count: c.slices?.length || 0,
    relief: c.slices?.length ? 2 : 5
  }
}
export const canSendCash = (s: RoomState, i: number, j: number) => {
  const w = s.world,
    a = s.players[i],
    friend = s.players[j]
  if (
    !w?.city ||
    w.step !== 'road' ||
    w.raid ||
    w.incident ||
    w.jail ||
    i === j ||
    !friend?.online ||
    !a?.online ||
    !active(a) ||
    !active(friend)
  )
    return false
  const p = w.people[i],
    q = w.people[j]
  return Math.hypot(p.x - q.x, p.z - q.z) <= 6.5
}
export const dinerPrice = 17, boxPrice = 24
export function pizzaGuests(s: RoomState, i: number) {
  const city = s.world?.city
  if (!city || city.sharedPizza !== undefined) return []
  return s.players.flatMap((_, j) => canSendCash(s, i, j) && !city.guests?.[j] ? [j] : [])
}
export const limitUse = (w: World, i: number, id: number) =>
  family(id) === 'push' && (w.people[i].seat >= 0 || w.people[i].inside || w.people[i].kart >= 0 || !!w.city?.guests?.[i])
export const within = (p: Point, q: Place, riding: boolean) =>
  riding ? Math.abs(p.x - q.x) < 10.7 && Math.abs(p.z - q.road) < 7.6 : Math.hypot(p.x - q.x, p.z - q.z) < 4.7
export function counter(w: World, i: number) {
  if (!w.city || w.step !== 'road' || w.raid || w.incident || w.jail) return
  const p = w.people[i],
    v = p.seat < 0 ? p : vehicleOf(w, p.seat)
  return places.find((q) => (q.kind === 'shop' || q.kind === 'job') && within(v, q, p.seat >= 0))
}

import { citizen, memory, wary } from './locals.ts'
import { artist } from './streetActs.ts'
import { callerCode } from './sidewalk.ts'
export { citizen, locals } from './locals.ts'
// The callers at each venue and the free-roaming walkers are rendered by
// different systems. Keep the caller's phone index local to its block.
export const witnessId = (w: World, n: number) => callerCode(w.watch?.block ?? -1, n)
export const asLocal = (w: World, q: import('./sidewalk.ts').Witness): Crossing => ({
  id: witnessId(w, q.id), x: q.x, z: q.z, yaw: Math.PI - q.yaw, style: q.style, pause: q.pause,
})
export function streetPerson(w: World, id: number) {
  const walker = w.crossings?.find((n) => n.id === id)
  if (walker) return walker
  const q = w.watch?.crowd.find((n) => witnessId(w, n.id) === id)
  if (q && !q.dropped && !q.call) return asLocal(w, q)
}

export function faceGuest(w: World, target: Crossing, p: Driver, until: number) {
  const q = w.watch?.crowd.find((n) => witnessId(w, n.id) === target.id)
  delete target.routine
  target.pause = until
  target.yaw = Math.atan2(p.x - target.x, target.z - p.z)
  if (q) {
    q.pause = until
    q.yaw = Math.PI - target.yaw
  }
}

export function canChat(w: World, p: Driver) {
  if (!w.city || p.seat >= 0 || p.kart >= 0 || p.inside || w.raid || w.incident || w.jail || p.ring) return false
  const i = w.people.indexOf(p)
  if (i < 0 || w.city.guests?.[i] || p.phone?.state === 'call' || p.phone?.talk) return false
  if (w.chase && w.chase.holder >= 0 && (i === 5 || w.chase.holder === i)) return false
  return ['road', 'hunt', 'meet', 'return', 'park', 'grid'].includes(w.step) ||
    (w.step === 'activity' && !w.goal)
}

export const talkRange = 3.45
export function neighbour(w: World, p: Driver, r = talkRange) {
  if (!canChat(w, p)) return
  const partner = w.city!.acts?.[w.people.indexOf(p)]?.id
  let first: Crossing | undefined, best = Infinity
  const dx = Math.sin(p.yaw), dz = -Math.cos(p.yaw)
  function consider(a: Crossing) {
    const x = a.x - p.x, z = a.z - p.z
    if (Math.abs(x) >= r || Math.abs(z) >= r) return
    const d = Math.hypot(x, z)
    if (d >= r) return
    const facing = (x * dx + z * dz) / Math.max(0.01, d)
    const score = partner === a.id ? -10 : d - facing * 1.28 - (artist(a.id) && d < 2.65 ? 0.36 : 0)
    if (score < best) {
      best = score
      first = a
    }
  }
  for (const a of w.crossings ?? []) consider(a)
  for (const q of w.watch?.crowd ?? [])
    if (!q.call && !q.dropped && Math.abs(q.x - p.x) < r && Math.abs(q.z - p.z) < r) consider(asLocal(w, q))
  return first
}
export function risk(s: RoomState, i: number, q: Crossing) {
  const w = s.world!,
    base = citizen(w, q).risk + (wary(memory(w, i, q.id)) ? 0.18 : 0)
  const hidden = w.people[i].stance === 'crouch'
  return Math.min(
    0.94,
    Math.max(0.08, base + visibility(s, i) * 0.017 + intox(w.people[i]) * 0.23 - (hidden ? 0.12 : 0)),
  )
}
export const services = ['Dance for tips', 'Ask about the area', 'Pick a pocket']
export type Errand = {
  request?: Request
  sweep?: number
  source?: number
  from: number
  to: number
  ms: number
  total: number
  kind: number
  code: number
  owner: number
  damage: number
  target?: Point
  progress: number
  members?: number[]
  lastBump?: number
}
export const assignments = (c: import('./city.ts').City): Errand[] =>
  c.job ? [c.job, ...(c.otherJobs ?? [])] : (c.otherJobs ?? [])
export const jobFor = (c: import('./city.ts').City, i: number) =>
  assignments(c).find((a) => a.owner === i || a.members?.includes(i))
export type Offer = { from: number; to: number; kind: number; code: number; source?: number }
export const jobs = [
  {
    clerk: 'Ada',
    ask: 'The ring box fell off the limo! Search the marked dumpster.',
    goal: 'Search the marked dumpster',
    pay: 31,
  },
  {
    clerk: 'Cleo',
    ask: 'The ribbons got mixed up. Remember the colour and deliver it to the florist.',
    goal: 'Choose the right ribbon',
    pay: 25,
  },
  {
    clerk: 'Nan',
    ask: 'Take this cake to the chocolatier without dropping it. Each crash spoils a tier.',
    goal: 'Deliver with one tier left',
    pay: 34,
  },
  {
    clerk: 'Wes',
    ask: 'Our other best man needs a lift. Beat the meter to his rehearsal!',
    goal: 'Get the best man there in time',
    pay: 23,
  },
  {
    clerk: 'DJ Finn',
    ask: 'The DJ forgot the first dance. Remember the three notes, then play them at the bar.',
    goal: 'Play the three-note request',
    pay: 32,
  },
  {
    clerk: 'Ivy',
    ask: 'The tailor is stuck. Bring him a disguise from the market in your pack or hand.',
    goal: 'Deliver a disguise',
    pay: 42,
  },
  {
    clerk: 'Local',
    ask: 'Remember what they asked for. Choose the right order at the shop.',
    goal: 'Pass on the request',
    pay: 18,
  },
  {
    clerk: 'Parade marshal',
    ask: 'Bring supplies back to the waterfront before the parade ends.',
    goal: 'Collect parade supplies',
    pay: 20,
  },
]
export const ribbon = ['Coral', 'Gold', 'Mint']
export function notes(n: number) {
  return Array.from({ length: 3 }, (_, i) => 1 + (Math.floor(n / 3 ** i) % 3))
}
export const disguise = (id: number) => [2, 18, 19, 20, 29, 33].includes(id)
export function serviceAction(w: World, i: number): Action | undefined {
  const city = w.city,
    p = w.people[i]
  if (!city || w.raid || w.jail || w.incident || p.ring) return
  const v = p.seat < 0 ? p : vehicleOf(w, p.seat)
  const offer = (key: string, label: string, pos: Point): Action => ({
    id: 'local:' + key,
    label,
    x: pos.x,
    z: pos.z,
    y: 1.3,
    range: 0,
  })
  if (w.step !== 'road') {
    const person = neighbour(w, p)
    return person ? offer('chat', 'Talk to ' + citizen(w, person).name, person) : undefined
  }
  const a = jobFor(city, i)
  const extra = a && pendingExtra(a)
  if (extra && within(v, place(extra.stop), p.seat >= 0))
    return offer('finish', weddingExtras[extra.kind].title, place(extra.stop))
  if (a && a.kind !== 0 && within(v, place(a.to), p.seat >= 0))
    return offer('finish', a.kind === 7 && city.fair ? paradeGoal(city.fair, a) : jobs[a.kind].goal, place(a.to))
  const q = counter(w, i)
  if (q?.kind === 'shop') return offer('shop', 'Shop · ' + q.game, q)
  if (
    q &&
    !a &&
    (city.offers?.some((o) => o.from === q.id) || assignments(city).some((a) => a.from === q.id))
  )
    return offer('job', 'Side job · ' + q.name, q)
  const person = neighbour(w, p)
  if (person) return offer('chat', 'Talk to ' + citizen(w, person).name, person)
  return
}
