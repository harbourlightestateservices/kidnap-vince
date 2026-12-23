import { errandAction } from './hunt.ts'
import {visitAction,visiting} from './visits.ts'
import {serviceAction} from './commerce.ts'
import { detour } from './fair.ts'
import { jobStops, cityAim, cityPath, nearbyVenue, place, venues, places } from './city.ts'
import { onGrid, crossDistance,streets } from './blocks.ts'
import { footing, footObstacle, jettyAt, onJetty } from './footing.ts'
import { giftAction } from './gifts.ts'
import { jailAction } from './jail.ts'
import { incidentAction } from './incident.ts'
import { perceivedProp, phantomAction } from './buzz.ts'
import { ringInput } from './struggle.ts'
import { cityEntrances, nearbyEntrance } from './getaway.ts'
import { enclosed, guarded, nearbySpot, occupant } from './hiding.ts'
import { distractTarget } from './raid.ts'
import { overlapsRide, emptyWheel, atWheel, rideOf, vehicleIndex, mountPoint, vehicleOf } from './fleet.ts'
import { activityAction, laserBack, laserWidth, type AxeThrow } from './activities.ts'
import { floorWalls, type Blaster } from './signal.ts'
export { covers } from './signal.ts'
import { bedroomAction, type Bedroom } from './bedrooms.ts'
import type { Watch } from './sidewalk.ts'
import { laneZ, roadZ, roadBlocks, rideHandling, stopX } from './road.ts'
export { roadZ, roadBlocks, rideHandling, stopX, driveable, separateFleet } from './road.ts'
import { names, props, type RoomState } from './data.ts'
export type Point = { x: number; z: number }
export type Body = Point & {
  yaw: number
  speed: number
  slide?: number
  steering?:number
  braking?:boolean
  bumpAt?: number
  bump?: number
  /** Vehicle-frame impact, in units of 10 m/s. Positive X is right, Z is back. */
  impactX?: number
  impactZ?: number
  /** Damage and dents (front, right, rear, left) are percentages. Repair is 0–1. */
  damage?: number
  dents?: [number, number, number, number]
  repair?: number
  drift?: number
}
export type Driver = Body & {
  circuit?: import('./karts.ts').Circuit
  beam?: import('./activities.ts').LaserTrace
  blaster?: Blaster
  saddle?: import('./activities.ts').Saddle
  line?: import('./charter.ts').FishingLine
  tackle?: import('./charter.ts').Tackle
  ring?: import('./struggle.ts').Ring
  buzz?: import('./buzz.ts').BuzzState
  arrests?: number
  stance?: 'crouch' | 'prone'
  boostUntil?: number
  hiddenUntil?: number
  focusUntil?:number
  pair?: { id:number, until:number }
  noisyUntil?: number
  phoneNoise?: number
  inboxAt?: number
  gift?: import('./gifts.ts').Gift
  phone?: import('./phone.ts').Phone
  trust?:number
  loans?:number
  moneyAt?:number
  dance?:number
  visibility?: number
  escapes?: number
  charges?: number
  burstAt?: number
  lift?: number
  jumpAt?: number
  vaultAt?: number
  swimming?: boolean
  strokeAt?: number
  punchAt?: number
  swipeAt?: number
  // Short-lived visual cue. The server supplies the validated target, never the client.
  gesture?: Point & {
    at: number
    kind: 'Dumpster' | 'Closet' | 'door' | 'slide' | 'board' | 'exit' | 'pick' | 'radio' | 'knock' | 'key' | 'switch' | 'unlock' | 'deflect'
  }
  stumble?: number
  wobbleUntil?: number
  veilUntil?: number
  sway?: number
  relievedAt?: number
  itemAt?: number
  flair?: string
  flairUntil?: number
  firedAt?: number
  throws?: AxeThrow[]
  axeStep?: Point
  axePattern?: number
  arrestedAt?: number
  pitch: number
  lastSeat?: number
  seat: number
  kart: number
  held: number
  carry: number
  gate: number
  finish: number
  progress: number
  inside: boolean
  stamp: number
  pose: string
  work: number
  angle: number
  energy: number
  tries: number
  until: number
  extra: number
  tag: string
}
export type Action = { id: string; label: string; x: number; y: number; z: number; range: number }
export type Step =
  | 'hunt'
  | 'meet'
  | 'road'
  | 'park'
  | 'grid'
  | 'race'
  | 'places'
  | 'prizes'
  | 'return'
  | 'activity'
  | 'squad'
  | 'house'
  | 'morning'
export type Motorist = Body & { id: number; dir: number; street?:number; yieldUntil?: number }
export type World = {
  city?: import('./city.ts').City
  festival?: import('./festival/index.ts').Festival
  scanUntil?: number
  reliefReady?: Partial<Record<'kit'|'outfit',number>>
  susProgress?: number
  jail?: import('./jail.ts').JailState
  jailVisited?: number
  incident?: import('./incident.ts').Incident
  crossings?: import('./incident.ts').Crossing[]
  traffic?: Motorist[]
  effects?: (Point & { id: number; start: number; end: number; owner: number })[]
  hunt?: import('./hunt.ts').Hunt
  voice?: import('./hunt.ts').Speech
  bedrooms?: Bedroom[]
  ride?: number
  fleet?: Body[]
  starts?: Body[]
  parkedFleet?: boolean[]
  raid?: import('./raid.ts').RaidState
  surprise?: Point & { at: number; lead:number; from: Point }
  chase?: {
    start: number
    deadline: number
    immune: number
    holder: number
    grip: number
    attempts?: number
    lastTap: number
    lastTry: number
  }
  watch?: Watch
  squadAt?: number
  openingAlert?: boolean
  wheel?: number
  step: Step
  since: number
  limit: number
  van: Body
  doors: boolean[]
  swung: number[]
  people: Driver[]
  searches?: Record<string, { at: number; state: 'empty' | 'pill' | 'taken';cash?:number }>
  loot: (Point & { id: number; who: number; ground?: boolean })[]
  parked: boolean
  join: boolean
  delay: number
  trackStart: number
  /** The race marshals fit the same barriers and pads for every seat. */
  course?: number
  signal?: number
  warning: string
  message: string
  until: number
  takeover: boolean
  stop: number
  round: number
  trip: number
  sign: string
  disco: number
  checkpoint: Body
  voiceSeed?:number
  zone: number
  pattern: number
  goal: number
}
export type Input = {
  seq: number
  go: number
  steer: number
  yaw: number
  pitch: number
  brake?: boolean
  sprint?: boolean
  hold?: boolean
  use?: string
}
export const pi = Math.PI,
  tau = pi * 2
export const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n))
export const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const toward = (a: Point, b: Point) => Math.atan2(b.x - a.x, a.z - b.z)
export function local(b: Body, x: number, z: number) {
  return {
    x: b.x + x * Math.cos(b.yaw) - z * Math.sin(b.yaw),
    z: b.z + x * Math.sin(b.yaw) + z * Math.cos(b.yaw),
  }
}
export function rel(b: Body, p: Point) {
  const x = p.x - b.x,
    z = p.z - b.z
  return { x: x * Math.cos(b.yaw) + z * Math.sin(b.yaw), z: -x * Math.sin(b.yaw) + z * Math.cos(b.yaw) }
}
export const gate = { x: 36, z: -23 },
  bay = { x: 33, z: -31.4 },
  home = { x: 0, z: 0 }
export const grid = (i: number) => ({
  x: 40.7 - 2.85 * Math.floor(i / 2),
  z: i % 2 ? -14.26 : -17.74,
  yaw: pi / 2,
  speed: 0,
})
export const laps = 3
export const boostPads = [
  { t: 10, r: 11.8 },
  { t: 41, r: 9.6 },
  { t: 78, r: 12.6 },
  { t: 119, r: 10.4 },
]
export const gates = 10,
  loop = 86 + 22 * pi
// Centreline of the rounded circuit. Arc length is measured clockwise from the chequered line.
export function track(t: number, r = 11) {
  let q = (((t + 12) % loop) + loop) % loop
  const arc = (11 * pi) / 2
  function bend(x: number, z: number, a: number) {
    const th = a + q / 11
    return { x: x + Math.sin(th) * r, z: z - Math.cos(th) * r, yaw: th + pi / 2 }
  }
  if (q < 30) return { x: 32 + q, z: -5 - r, yaw: pi / 2 }
  q -= 30
  if (q < arc) return bend(62, -5, 0)
  q -= arc
  if (q < 13) return { x: 62 + r, z: -5 + q, yaw: pi }
  q -= 13
  if (q < arc) return bend(62, 8, pi / 2)
  q -= arc
  if (q < 30) return { x: 62 - q, z: 8 + r, yaw: -pi / 2 }
  q -= 30
  if (q < arc) return bend(32, 8, pi)
  q -= arc
  if (q < 13) return { x: 32 - r, z: 8 - q, yaw: 0 }
  q -= 13
  return bend(32, -5, 1.5 * pi)
}
export function roadPoint(p: Point) {
  const x = clamp(p.x, 32, 62),
    z = clamp(p.z, -5, 8),
    a = p.x - x,
    b = p.z - z,
    r = Math.hypot(a, b)
  const u = (Math.atan2(a, -b) + tau) % tau,
    A = (11 * pi) / 2
  let t = 0
  if (Math.abs(a) < 1e-6) t = b < 0 ? x - 32 : 43 + 2 * A + (62 - x)
  else if (Math.abs(b) < 1e-6) t = a > 0 ? 30 + A + z + 5 : 73 + 3 * A + 8 - z
  else if (a > 0) t = 30 + 11 * u + (b > 0 ? 13 : 0)
  else t = 73 + 11 * u + (b < 0 ? 13 : 0)
  return { r, t: (t - 12 + loop) % loop, x, z, a: a / (r || 1), b: b / (r || 1) }
}
export const doorAt = (i: number) => (i === 0 ? [-1.09, -1.01] : i === 1 ? [1.09, -1.03] : [1.12, 0.56])
export function seatAt(n: number) {
  return n < 2
    ? { x: n ? 0.505 : -0.505, z: -1.075, yaw: 0 }
    : { x: -0.62, z: 0.015 + (n - 2) * 0.636, yaw: pi / 2 }
}
export const height = [1.775, 1.703, 1.674, 1.69, 1.774, 1.791]
export const pavement = (p: Point) =>
  !(p.z< -36&&(streets.some(z=>Math.abs(p.z-z)<6.94)||crossDistance(p.x)<6.83)) && Math.abs(p.z-roadZ(p.x)) > 6.05 && (p.x > 3.45 || p.x < -8.4) && !(p.z > -23 && p.x > 14 && p.x < 81 && p.z < 27)
export function eye(p: Driver, i: number) {
  return p.kart >= 0
    ? 1.038
    : p.seat >= 0
      ? 1.876
      : (p.stance === 'prone' ? 0.36 : p.stance === 'crouch' ? 1.04 : height[i] || 1.72) +
        (p.lift || 0) +
        footing(p)
}
export const crewPosition = (p: Driver, v: Body) => {
  const a = seatAt(p.seat)
  return p.seat < 0 ? p : local(v, a.x, a.z)
}
export const driver = (w: World) => w.people.findIndex((p) => p.seat === 0)
export const boarder = (w: World, n: number) => w.people.findIndex((p) => p.seat === n)
export function seatChoice(w: World, d: number) {
  return d < 2 ? (boarder(w, d) < 0 ? d : -1) : ([2, 3, 4, 5].find((k) => boarder(w, k) < 0) ?? -1)
}
export function action(w: World, i: number, s: RoomState): Action | undefined {
  const p = w.people[i],
    v = w.van
  if (!p || !s.players[i] || s.players[i].caught || s.players[i].passed) return
  if (p.ring) return {id:ringInput(p.ring),label:'Time the hit',x:p.x,y:1,z:p.z,range:0}
  if (w.incident) return incidentAction(w,i)
  const gift=giftAction(w,i)
  if(gift)return gift
  const rescue=jailAction(w,i,s)
  if (w.jail || rescue) return rescue
  const visit=visitAction(w,i)
  if(visiting(w,i))return visit
  const interact=serviceAction(w,i)
  if(interact?.id==='local:finish')return interact
  if(visit)return visit
  // Do not displace time-sensitive commands when a bystander walks into reach.
  const talk = interact?.id === 'local:chat' ? interact : undefined
  if (interact && !talk) return interact
  const illusion=phantomAction(w,i)
  if(illusion) return illusion
  const list: Action[] = []
  function add(id: string, label: string, b: Point, y = 1.2, range = 2.86) {
    list.push({ id, label, x: b.x, z: b.z, y, range })
  }
  const direct = (id: string, label: string) => ({ id, label, x: p.x, y: 1, z: p.z, range: 0 })
  if (w.festival && w.step==='activity') return
  if (w.step === 'places' || w.step === 'prizes' || w.step === 'morning') return
  if (w.city) {
    const q = venueHere(w,p)
    if (q) return direct('enterVenue',w.city.gather?.host===i?'Cancel regroup':'Enter '+q.name)
  } else if (nearVenue(w, p)) return direct('enterVenue', 'Enter ' + w.sign)
  if (emptyWheel(w, p.seat) >= 0) return direct('takeover', 'Take the wheel')
  if (w.step === 'hunt' && w.hunt) {
    if (i === 5 && p.seat < 0) return errandAction(w.hunt,p) ?? talk
    if (p.seat < 0) return talk
    const k = vehicleIndex(w, p.seat)
    if (w.hunt.parked[k]) return direct('dismount', 'Get out')
    if (w.hunt.pulling[k]) return
    if (w.takeover && k === 0 && p.seat > 0) return direct('takeover', 'Take the wheel')
    return atWheel(w, p.seat) ? direct('guide', w.city?'Hold to follow GPS':'Steer assist') : direct('call', 'Call next turn')
  }
  if (w.step === 'squad') {
    const r = w.raid
    if (!r || w.zone === 3) return
    if (r.pursuit?.kind === 'sea') return !r.pursuit.boarded[i] ? direct('ski', 'Board jet ski') : undefined
    if (r.pursuit && p.seat >= 0) {
      if (w.zone !== 2 || r.escaped?.[i]) return
      if (!atWheel(w, p.seat)) return direct('duck', p.stance ? 'Sit up' : 'Duck down')
      const k = vehicleIndex(w, p.seat)
      if (r.pursuit.roads?.[k]?.hide) return
      return nearbyEntrance(w.fleet![k]) ? direct('alley', 'Take alley') : direct('guide', 'Steer assist')
    }
    if (p.seat >= 0) return direct('exit', 'Get out')
    const ally = distractTarget(w, i)
    if (ally >= 0) return direct('distract', 'Help ' + names[ally])
    const hide = r.hiding?.[i]
    if (hide) {
      if (hide.opened !== undefined || hide.exit !== undefined) return
      return direct('shelter', hide.inside ? 'Exit ' + hide.spot.kind : 'Stand up')
    }
    const near = nearbySpot(w, p)
    if (!near) return
    if (enclosed(near))
      return occupant(w, near) || guarded(w, near) ? undefined : direct('shelter', 'Hide in ' + near.kind)
    return direct('shelter', p.stance ? 'Stand up' : 'Hide · ' + (near.kind || 'Cover'))
  }
  if (w.step === 'meet' && w.chase) {
    if (p.seat >= 0) return direct('exit', 'Get out')
    const c = w.chase
    if (c.holder >= 0 && i === 5) return
    if (c.holder === i) return direct('grab', 'Keep holding')
    if (i !== 5 && c.holder < 0) add('grab', 'Hold to grab Vince', w.people[5], 1.42, 2.04)
    if (i !== 5 && c.holder >= 0) add('help', 'Help hold Vince', w.people[5], 1.4, 2.42)
  }
  if (p.kart >= 0) {
    if ((w.step === 'grid' && !w.trackStart) || w.step === 'return') return direct('leavekart', 'Step out')
    if (p.finish) return
    return
  }
  if (p.seat >= 0) {
    if (w.takeover && p.seat > 0 && vehicleIndex(w, p.seat) === 0) return direct('takeover', 'Take the wheel')
    if (
      w.step === 'park' ||
      w.step === 'grid' ||
      w.step === 'return' ||
      w.step === 'activity' ||
      w.step === 'house'
    )
      return direct('exit', w.ride ? 'Step out' : 'Open & step out')
    if (w.city&&w.step==='road'&&atWheel(w,p.seat))return direct('guide','Hold to follow GPS')
    if (w.step === 'road' && w.fleet && w.fleet.length > 1) {
      const k = vehicleIndex(w, p.seat)
      if (w.parkedFleet?.[k]) return
      if (atWheel(w, p.seat)) return
      return direct('call', 'Call next turn')
    }
    if (p.seat === 0) {
      if (w.step === 'meet' && Math.abs(v.speed) < 0.3) return direct('exit', 'Step out')
      return
    }
    if (w.step === 'meet') return direct('exit', 'Step out')
    return direct('call', 'Call next turn')
  }
  if (w.step === 'house' && p.inside) return bedroomAction(w, i)
  if (w.watch && (!p.inside || w.step === 'return') && w.step !== 'race' && !w.goal) {
    for (const q of w.watch.crowd)
      if (q.call && !q.dropped) {
        const b = rel(v, p),
          t = rel(v, q)
        if (!(b.x * t.x < 0 && Math.abs(b.z) < 3.1 && Math.abs(t.z) < 3.1))
          add('phone' + q.id, 'Knock phone away', q, 1.49, 1.94)
      }
  }
  if (p.held < 0 && !p.inside && !w.goal && w.step !== 'race')
    w.loot.forEach((l, k) => {
      if (l.who === -1) add('pick' + k, 'Take ' + props[perceivedProp(p,l.id)], l, l.ground ? 0.65 : 1, 2.45)
    })
  if (w.stop && ['house', 'activity', 'park'].includes(w.step)) {
    const q = station(w, i)
    if (w.stop === 9) return aimAt(p, i, list)
    else if (!p.inside && !w.goal) add('order', operations[w.stop], q, w.stop === 6 ? 0.94 : 1.16, 2.72)
    else if (w.step === 'activity' && p.inside && w.goal) {
      return activityAction(w, i)
    }
    return aimAt(p, i, list)
  }
  if (w.step === 'meet' || w.step === 'return' || w.step === 'park' || w.step === 'grid') {
    if (w.step === 'meet' || w.step === 'return') {
      if (w.step === 'meet' && w.chase) return aimAt(p, i, list)
      if (rideOf(w)) {
        for (let n = 0; n < 6; n++)
          if (boarder(w, n) < 0) {
            const k = vehicleIndex(w, n)
            add(
              'seat' + n,
              (atWheel(w, n) ? 'Drive' : 'Ride') +
                (w.fleet!.length > 1 ? ' #' + (k + 1) : '') +
                (atWheel(w, n) ? '' : ' · seat ' + (n + 1)),
              mountPoint(w, n),
              1.07,
              2.66,
            )
          }
      } else
        for (let j = 0; j < 3; j++) {
          const [x, z] = doorAt(j),
            point = local(v, x, z),
            q = rel(v, p),
            seat = seatChoice(w, j)
          if ((j === 0 ? q.x > -0.76 : q.x < 0.76) || Math.abs(q.z - z) > 1.94) continue
          if (!w.doors[j]) add('open' + j, j === 2 ? 'Slide door open' : 'Open door', point, 1.34)
          else if (p.held >= 0 && j === 2) add('store', 'Stow ' + props[perceivedProp(p,p.held)], point, 1.2)
          else if (seat >= 0)
            add(
              'seat' + seat,
              seat === 0 ? 'Sit · driver' : seat === 1 ? 'Sit · passenger' : 'Sit · bench ' + (seat - 1),
              point,
              1.15,
            )
          else add('close' + j, 'Close door', point, 1.36)
        }
    }
    if (w.stop === 0 && (w.step === 'grid' || w.step === 'park')) {
      for (let j = 0; j < 6; j++)
        if (!w.people.some((x) => x.kart === j)) add('kart' + j, 'Sit in kart ' + (j + 1), grid(j), 0.7, 3.1)
    }
  }
  const aimed = aimAt(p, i, list)
  if (aimed && /^(grab|help|phone)/.test(aimed.id)) return aimed
  return talk ?? aimed
}
export function aimAt(p: Driver, i: number, list: Action[]) {
  let best: Action | undefined,
    score = Infinity
  for (const a of list) {
    const d = dist(p, a),
      az = Math.abs(angle(toward(p, a) - p.yaw)),
      el = Math.abs(Math.atan2(a.y - eye(p, i), d) - p.pitch)
    const rank = az + 0.61 * el + 0.12 * d
    if (d <= a.range && az < 0.65 && el < 0.86 && rank < score) {
      score = rank
      best = a
    }
  }
  return best
}
export const bell = (i: number) => ({ x: 5.9, z: -3.4 + (i % 5) * 0.48 })
export const stops = venues
export const operations = [
  '',
  'Brew coffee',
  'Pick up tagger',
  'Fry chips',
  'Pick up axe',
  'Stack scoops',
  'Board fishing boat',
  'Pack pastries',
  'Mount bull',
  'Get into bed',
  ...places.slice(10,22).map(q=>q.game),
]
export function inBay(w: World) {
  const v = w.van,
    d = destination(w),
    s = Math.sin(v.yaw),
    c = Math.abs(Math.cos(v.yaw)),
    { halfLength, halfWidth } = rideHandling[w.ride ?? 0]
  // A low-speed stop near the centre is close enough for parking assist.
  if (dist(v, d) < 2.1 && Math.abs(v.speed) < 1.3) return true
  return (
    s > 0.8 &&
    Math.abs(v.x - d.x) + halfLength * s + halfWidth * c <= (w.stop ? 4.94 : 5.4) + 0.42 &&
    Math.abs(v.z - d.z) + halfLength * c + halfWidth * s <= (w.stop ? 2.31 : 2.24) + 0.42
  )
}
export const powerChoice = (pool: number[], status: string) =>
  status && pool.includes(0) ? 0 : pool.includes(2) ? 2 : pool.includes(1) ? 1 : undefined
export const axeOffset = (tries: number) => [0, 0.42, -0.42][Math.min(2, tries)]
export const arrestDuration = 4800
export function arrestAge(p: Driver | undefined, now: number) {
  if (p?.arrestedAt === undefined) return -1
  const ms = Math.max(0, now - p.arrestedAt)
  return ms < arrestDuration ? ms / 1000 : -1
}
export const pads = ['STAR', 'WAVE', 'MOON']
export const safePad = (w: World, i: number) =>
  w.openingAlert
    ? { x: 4.84, z: -8.6 + (((w.pattern + i) % 3) - 1) * 3.37 }
    : {
        x: stopX(w.trip) + (((w.pattern + i) % 3) - 1) * 3.37,
        z: -26.57,
      }
// From the pit lane, a straight line to the gate cuts across the tire stack
// at (44, -19.77) and the outer track wall. Stay on the open side until clear.
export const kartExitAim = (p: Point): Point =>
  p.x > 42.15 && p.z < -12 ? { x: 40.8, z: -17.65 } : { x: gate.x, z: -22.46 }
// Any occupied ride on the destination frontage can bring in the group.
// A pedestrian needs to reach the actual doorway, even if their car is far away.
export function venueHere(w: World, p: Driver) {
  if (p.kart < 0) return nearbyVenue(w,p.seat < 0 ? p : vehicleOf(w,p.seat),p.seat>=0)
}
export function nearVenue(w: World, p: Driver) {
  if (w.city) return !!venueHere(w,p)
  if (w.step !== 'road' || w.raid || w.incident || w.jail || p.kart >= 0) return false
  const door = entrance(w)
  if (p.seat < 0) return dist(p, door) < 5.5
  const v = vehicleOf(w, p.seat)
  return Math.abs(v.x - door.x) <= 14 && Math.abs(v.z + 34) <= 8
}
export const entrance = (w: World) => ({ x: stopX(w.trip), z: w.trip>=10?place(w.trip).z:-23 })
export const station = (w: World, i = 0) => {
  const x = stopX(w.trip)
  switch (w.stop) {
    case 2:
      return { x, z: -18 }
    case 4:
      return { x: x + (i - 2.5) * 2.1, z: -16.2 }
    case 6:
      return { x, z: -13.4 }
    case 8:
      return { x: x + ((i % 3) - 1) * 4, z: -16.6 + Math.floor(i / 3) * 5 }
    case 9:
      return { x, z: -10.7 }
    default:
      return { x, z: -16.4 }
  }
}
export function blocked(x: number, z: number, plan?: number) {
  return floorWalls(plan).some(([dx, dz]) => Math.abs(dx - x) < 1.63 && Math.abs(dz - z) < 0.95)
}
export function visible(a: Point, b: Point, origin: number, plan?: number, walking = false) {
  // A path needs shoulder room. A sight line uses just the physical
  // faces, exactly like the shot. No sample interval can skip a corner.
  const x = a.x - origin, z = a.z
  const dx = b.x - a.x || 1e-12, dz = b.z - a.z || 1e-12
  const wide = walking ? 1.63 : 1.36, deep = walking ? 0.95 : 0.7
  for (const [cx, cz] of floorWalls(plan)) {
    const left = (cx - wide - x) / dx, right = (cx + wide - x) / dx
    const near = (cz - deep - z) / dz, far = (cz + deep - z) / dz
    const entry = Math.max(0, Math.min(left, right), Math.min(near, far))
    if (entry <= Math.min(1, Math.max(left, right), Math.max(near, far))) return false
  }
  return true
}
export const destination = (w: World) => w.trip>=10?{x:stopX(w.trip)-2,z:place(w.trip).road-2.6}:(w.stop ? { x: stopX(w.trip) - 2, z: -31.4 } : bay)
export function route(w: World): Point[] {
  if (w.city && !w.hunt) return [w.van,...cityPath(w.van,place(w.city.pin), Infinity, detour(w.city))]
  if (!w.stop)
    return [home, { x: 0, z: -24 }, { x: 0.6, z: -28.5 }, { x: 3.2, z: -30.8 }, { x: 7, z: -31.4 }, bay]
  const points: Point[] = [w.checkpoint],
    goal = destination(w)
  for (let x = w.checkpoint.x + 4; x < goal.x - 1; x += 4) points.push({ x, z: laneZ(x) })
  points.push(goal)
  return points
}
export function roadAim(w: World, v = w.van, lookahead = 6): Point {
  if(w.city && !w.hunt) return cityAim(v,place(w.city.pin),lookahead,detour(w.city))
  if (!w.stop) {
    return route(w).find((q, j) => j && (j <= 2 ? v.z > q.z + 3 : v.x < q.x - 2.75)) || bay
  }
  const goal = destination(w),
    x = v.x + lookahead
  return x < goal.x ? { x, z: laneZ(x) } : goal
}
// Karts can cross in the same simulation step. Use their distance past the
// line to split equal times, just as we use progress for unfinished racers.
export const bestLap = (p: Driver) => p.circuit?.split.length ? Math.min(...p.circuit.split) : Infinity
export function compareKarts(a: Driver, b: Driver) {
  const gap = (a.finish || Infinity) - (b.finish || Infinity) || b.progress - a.progress
  if (gap || !a.finish) return gap
  // For a dead heat use the quickest lap, then the kart that started
  // farther back. Grid slots are unique, so the live order never flips.
  return bestLap(a) - bestLap(b) || b.kart - a.kart
}
export function rank(w: World, p: Driver) {
  return 1 + w.people.filter((q) => q.kart >= 0 && compareKarts(q, p) < 0).length
}
export const walls: number[][] = [
  [-15, -11, -25, 27],
  [7.25, 14.4, -24, 27],
  [-15, 81, -53, -43],
  [14.45, 30, -25.35, -23.1],
  [42, 81, -25.35, -23.1],
  [15, 30, -23, -22.68],
  [42, 81, -23, -22.68],
  [14.6, 15, -23, 27],
  [80.5, 81, -23, 27],
  [15, 81, 26, 27],
  [29.45, 29.95, -25.3, -22.89],
  [42, 42.45, -25.3, -22.89],
]
export function canWalk(p: Point, v: Body, w?: World, outsideArena = false, vault = false) {
  // Lock each side of the arena entrance when laser tag begins. Late
  // players can still use the pavement and their ride.
  if (w?.stop === 2 && w.step === 'activity' && w.goal && (p.z < -23.52) !== outsideArena) return false
  if (overlapsRide(w, v, p)) return false
  if (w?.city && (w.step === 'road' || w.raid?.interrupted === 'road')) {
    const obstacle = footObstacle(p)
    if (obstacle && (!vault || obstacle !== 'low')) return false
    if (p.x > 88 && p.z > roadZ(p.x) + 8.85) {
      const dock = jettyAt(p)
      if (dock) return onJetty(dock)
    }
  }
  if (w?.city && w.step==='road' && jobStops.some(id=>{
    const q=place(id)
    return Math.abs(p.x-q.x)<4.48&&p.z<q.z-.63&&p.z>q.z-3
  })) return false
  if (w?.city && p.z<roadZ(p.x)-6 && onGrid(p.x,p.z,4.4))
    return !cityEntrances.some(d=>p.z<d.z-.28&&p.z>d.z-7.34&&Math.abs(d.center-p.x)<7.3)
  if (w?.city && w.step==='road' && p.x>80.4 && p.z> -25.3 && p.z< -22.8 &&
    places.slice(1,10).some(q=>Math.abs(q.x-p.x)<2.62)) return true
  if (
    p.z <= -39 && cityEntrances.some((d) => (w?.city||d.z===-40)&&p.z<=d.z+1 && p.z>d.z-18.4 &&
     (Math.abs(d.x - p.x) < 3.4 || (p.z < d.z-9 && Math.abs(d.center - p.x) < 18.4)))
  ) return true
  if (Math.abs(p.x + 6.87) < 1.26 && [-15, -7, 8, 15].some((z) => Math.abs(p.z - z) < 2.39)) return false
  if (p.x < -12 || p.x > stopX(9) + 21 || p.z < roadZ(p.x) - 9 || p.z > 25.5) return false
  if (p.x > 88 && p.z <= -25.3 && p.z > roadZ(p.x) + 8.85) return false
  if (
    roadBlocks.some(
      (b) => Math.abs(p.x - b.x) < b.width / 2 + 0.27 && Math.abs(p.z - b.z) < b.depth / 2 + 0.27,
    )
  )
    return false
  for (const [x, X, z, Z] of walls)
    if (p.x > x - 0.27 && p.x < X + 0.27 && p.z > z - 0.27 && p.z < Z + 0.27) return false
  if (p.x > 80.4 && p.z > -25.3) {
    if (!w || !w.stop) return false
    const x = p.x - stopX(w.trip),
      z = p.z
    const club = w.stop === 2
    if (
      Math.abs(x) > (club ? laserWidth / 2 - 0.6 : 9.4) ||
      z > (club ? laserBack - 0.5 : -4.5) ||
      (z < -23.52 && Math.abs(x) > 2.63)
    )
      return false
    if (w.stop === 6 && (Math.abs(x) > 2.52 || z > -14)) return false
    if (w.stop === 2 && blocked(x, z, w.signal)) return false
    if (w.stop === 4 && z > -15.7) return false
    if (w.stop === 9 && (z > -11.5 || (w.step === 'house' && Math.abs(x) > 5.32))) return false
    if (w.stop % 2 && w.stop !== 9 && z > -17.08) return false
  }
  if (p.x > 15 && p.x < 80.4 && p.z > -22.9) {
    const r = roadPoint(p).r
    if (r < 6.91 || (r > 15.18 && !(p.z < -17 && p.x > 30.15 && p.x < 41.88))) return false
  }
  return true
}
