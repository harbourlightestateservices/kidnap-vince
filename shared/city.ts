import { events, rules } from './data.ts'
import {
  pierXs,
  streets,
  civicZ,
  ridgeZ,
  passZ,
  summitZ,
  coast,
  crossRoads,
  heightsZ,
  inland,
  marketZ,
  nearestCross,
} from './blocks.ts'
import { laneZ, roadBlocks, roadZ } from './road.ts'
import type { Point, World } from './sim.ts'

export const competitions = [0, 2, 4, 6, 8, 10, 11, 12, 13, 14, 15]
export const eventByStop = [3, -1, 1, -1, 0, -1, 2, -1, 4, -1, 5, 6, 7, 8, 9, 10]
export const venues = [
  'Harbour Circuit',
  'The Daily Grind',
  'Signal Laser Club',
  'The Fry Shack',
  'Timber Lanes',
  'Soft Serve',
  'Gull Point Pier',
  'Seabird Bakery',
  'The Bucking Cod',
  'Home',
  'Lucky Lobster Casino',
  'Kiln It',
  'Quarterdeck Arcade',
  'Mini Golf Quest',
  'Cloud Nine Airfield',
  'Bumper Basin',
  'Anchor Arms',
  'Saltwater Spa',
  'The Humidor',
  'Mint Condition',
  'Karaoke Cove',
  'Pop-up Photo Booth',
]
export type Category = 'event' | 'break' | 'shop' | 'home' | 'job' | 'rescue' | 'civic' | 'sport'
export type Place = Point & {
  id: number
  road: number
  name: string
  kind: Category
  game: string
  note: string
  mark: string
  area: string
}
export type City = {
  trades?: import('./exchange.ts').Trade[]
  clock?: import('./weather.ts').StreetClock
  fair?: import('./fair.ts').Fair
  guests?: Record<number, import('./visits.ts').Visit>
  sessions?: import('./visits.ts').Session[]
  scores?: Record<number, Record<number, import('./visits.ts').ScoreCard>>
  searched?: number[]
  grants?: Record<number, number[]>
  target: 3 | 6 | 11
  done: number[]
  /** Cast indices in the server’s original prize order, keyed by venue. */
  placings?: Record<number, number[]>
  // Only the venue and photographer travel over the wire. Each photo remains local.
  album?: Record<number, number>
  photoPins?: Record<number, number>
  streetPins?: Record<number, number>
  visited: number[]
  // A trip is the current physical venue. A pin is the crew's navigator destination.
  pin: number
  votes: Record<number, number>
  last?: number
  outing: number
  roadTalk?: number
  payday?: number[]
  slices?: number[]
  helpers?: Record<number,number>
  sharedPizza?: number
  driving?: Record<number, { metres: number; manual: number; reward: number; relief: number }>
  offers?: import('./commerce.ts').Offer[]
  job?: import('./commerce.ts').Errand
  otherJobs?: import('./commerce.ts').Errand[]
  personalPins?: Record<number, number>
  crewPin?: number
  gather?: { host: number; place: number; until: number }
  met?: number[]
  spentPockets?: number[]
  /** A regular remembers each crew member independently for the rest of this night. */
  contacts?: Record<number, Record<number, 1 | -1>>
  memories?: Record<number, Record<number, import('./locals.ts').Memory>>
  localVisits?: Record<number, number[]>
  acts?: Record<number, import('./streetActs.ts').StreetAct>
  receipt?: { text: string; until: number; rewards: string[] }
}
const extras = [
  ['Brew coffee', 'Pour nine coffees. Top up lattes with milk and swirl the foam.'],
  ['Fries', 'Lift at golden brown, pick the seasonings and toss to coat.'],
  ['Ice cream', 'Drop up to three scoops on each cone. Follow the moving stack.'],
  ['Pastries', 'Follow the ticket arrow. Pack each pastry as it reaches the box.'],
  ['Last orders', 'Load a drink, then slide it to the marked guest. Watch for seat changes.'],
  ['Steam room', 'Counter drafts and steam bursts. Stay in range long enough to earn each bell.'],
  ['Cigar shop', 'Memorise the bands. Pack five wedding boxes in the direction of the arrow.'],
  ['Card shop', 'Track the swaps and find sixteen pairs. A mismatch costs four points.'],
  ['Sing along', 'Follow the ring for four verses. Hold the long notes to the end of the line.'],
  ['Photo booth', 'Match the final pose. In double shots, copy both poses in order.'],
]
export const refreshers = [1, 3, 5, 7, 16, 17, 18, 19, 20, 21]
const shore = [
  'Water Street',
  'Saltbox Quay',
  'Pilot Point',
  'Gull Bridge',
  'The Boatyard',
  'Spruce Cove',
  'North Pier',
  'Beacon Hill',
  'Cod Basin',
  'Sunset Hill',
]
export function neighbourhood(x: number, z: number) {
  if (z < -713) return 'Gull Mountain'
  if (z < -577) return 'Timber Pass'
  if (z < -450) return x > 1450 ? 'North Terminal' : x < 470 ? 'Gondola Village' : 'Pine Ridge'
  if (z < -326) return x < 640 ? 'Hospital Hill' : x < 1240 ? 'Civic Centre' : 'College Green'
  if (z < -211) return x < 640 ? 'Lantern Heights' : x < 1240 ? 'Crown Park' : 'Windward Point'
  if (z < -102) return x < 640 ? 'Old Market' : x < 1240 ? 'Midtown' : 'Eastside'
  return shore[coast.reduce((j, q, k) => (Math.abs(q - x) < Math.abs(coast[j] - x) ? k : j), 0)]
}
const symbols = ['AX', 'LT', 'FI', 'GO', 'BR', 'PK', 'CL', 'KO', '09', 'SK', 'BK']
export const places: Place[] = venues.map((name, id) => {
  const [x, road] = id < 10 ? [coast[id], -34] : inland[id - 10]
  const e = eventByStop[id],
    game = events[e]
  const rest = extras[refreshers.indexOf(id)]
  return {
    id,
    x,
    z: road + (id < 10 ? 11 : -10),
    road,
    name,
    area: neighbourhood(x, road),
    kind: game ? 'event' : id === 9 ? 'home' : 'break',
    game: game ?? rest?.[0] ?? 'Return home',
    note: rules[game] ?? rest?.[1] ?? 'Take the last ride home and sneak into bed.',
    mark: symbols[e] ?? (id === 9 ? 'ZZ' : '+'),
  }
})
function add(
  kind: Category,
  name: string,
  game: string,
  note: string,
  mark: string,
  x: number,
  road: number,
  side = 1,
) {
  const id = places.length
  places.push({
    kind,
    name,
    game,
    note,
    mark,
    id,
    x,
    road,
    z: road + 10 * side,
    area: neighbourhood(x, road),
  })
  return id
}
export const stores = [
  ['Harbour Pharmacy', 'Pharmacy', 'Water, mint gum, energy bars and quiet soles.', 'RX'],
  ['Bottle Stop', 'Liquor store', 'Beer, water and supplies for the night.', 'BE'],
  ['Signal Supply', 'Gadgets', 'Powerful one-use gear for close calls.', 'GE'],
  ['Wild Rose', 'Florist', 'A bouquet for a worried partner.', 'FL'],
  ['Cocoa Club', 'Chocolate', 'Make up with a box of chocolates.', 'CH'],
  ['Corner Grocery', 'Market', 'Snacks, party supplies and pocket gear.', 'FO'],
] as const
export const shops = [
  [208, marketZ],
  [328, marketZ],
  [501, heightsZ],
  [566, heightsZ],
  [623, marketZ],
  [697, marketZ],
  [814, heightsZ],
  [894, marketZ],
  [1012, heightsZ],
  [1102, marketZ],
  [1212, heightsZ],
  [1328, marketZ],
  [1470, heightsZ],
  [1598, heightsZ],
  [1743, marketZ],
  [150, heightsZ],
  [433, marketZ],
  [1010, marketZ],
].map(([x, z], j) => {
  const [a, b, c, d] = stores[j % stores.length]
  return add('shop', a, b, c, d, x, z)
})
export const errands = [
  ['The missing rings', 'Find a lost ring box before the ceremony.'],
  ['Late-night courier', 'Rush a box of boutonnieres across town.'],
  ['The wrong cake', 'Track down a runaway wedding cake.'],
  ['Best man for hire', 'Help a stranded best man out of a jam.'],
  ['Last song', 'Get a request to the wedding DJ.'],
  ['Something borrowed', 'Bring a ridiculous disguise to the tailor.'],
] as const
export const jobStops = [
  [384, marketZ],
  [687, heightsZ],
  [888, heightsZ],
  [1311, heightsZ],
  [1476, marketZ],
  [1669, marketZ],
].map(([x, z], j) => add('job', errands[j][0], 'Side job', errands[j][1], '$', x, z, -1))
export const precinct = add(
  'rescue',
  'Central lockup',
  'Jailbreak',
  'Reach the entrance to stage a rescue.',
  'PD',
  430,
  heightsZ,
  -1,
)
// New addresses are appended so existing venue and errand IDs remain stable.
export const airport = add(
  'civic',
  'Gull Harbour Airport',
  'Helicopter escape',
  'Get past the ground crew, take a helicopter and choose where to land.',
  'AIR',
  1696,
  ridgeZ,
  -1,
)
export const hospital = add(
  'civic',
  'Mercy Memorial',
  'Hospital',
  'Check in for recovery, get a second wind or help the night shift.',
  'ER',
  392,
  civicZ,
  -1,
)
export const bank = add(
  'civic',
  'Harbour Trust',
  'Bank',
  'Move cash in and out of savings, send money or risk the vault.',
  'BK',
  767,
  civicZ,
  -1,
)
export const market = add(
  'civic',
  'Union Market',
  'Market hall',
  'Walk the aisles, compare prices and meet the stallholders.',
  'MK',
  581,
  civicZ,
  -1,
)
export const court = add(
  'sport',
  'Sunset Court',
  'Basketball',
  'Beat Malik and the Breakers in a half-court match. Bring friends for equal teams.',
  '3P',
  951,
  civicZ,
  -1,
)
export const gym = add(
  'sport',
  'Iron Gull Gym',
  'Gym',
  'Choose boxing, bench press, rowing or wall balls. Try all four in the circuit.',
  'KG',
  1154,
  civicZ,
  -1,
)
export const surf = add(
  'sport',
  'Breakwater Beach',
  'Surfing',
  'Carve through the gates. Hold before a turn, release on gold.',
  'SF',
  pierXs[0],
  roadZ(pierXs[0]),
)
export const wake = add(
  'sport',
  'Towline Marina',
  'Wakeboarding',
  'Load the ramp, grab at the apex and centre your steering to land.',
  'WB',
  pierXs[1],
  roadZ(pierXs[1]),
)
export const ski = add(
  'sport',
  'Powder Express',
  'Skiing',
  'Ride the gondola, race the gates and link spins and grabs off the kickers.',
  'SK',
  210,
  ridgeZ,
  -1,
)
export const snowboard = add(
  'sport',
  'Halfpipe Lodge',
  'Snowboarding',
  'Take the gondola to the park. Flick to grab, flip or slide a rail.',
  'SB',
  408,
  ridgeZ,
  -1,
)
export const toboggan = add(
  'sport',
  'Sled Shed',
  'Toboggan',
  'Ride up, lean through the turns and bring the sled home.',
  'SL',
  512,
  ridgeZ,
  -1,
)
export const paraglide = add(
  'sport',
  'Eagle Lookout',
  'Paragliding',
  'Drive up Summit Drive and ride the air.',
  'PG',
  723,
  summitZ,
  -1,
)
export const wingsuit = add(
  'sport',
  'Falcon Leap',
  'Wingsuit',
  'Fly the cliff route and make a clean landing.',
  'WS',
  1309,
  summitZ,
  -1,
)
export const restroom = add(
  'civic',
  'Civic Gardens',
  'Public restrooms',
  'Use a toilet to reduce intoxication, wash up or check the lost and found.',
  'WC',
  808,
  civicZ,
)
export const climbing = add(
  'sport',
  'The Crag',
  'Rock climbing',
  'Plan each hold and race to the top of the wall.',
  'RC',
  1079,
  passZ,
  -1,
)
export const boardGames = add(
  'sport',
  'Table for Six',
  'Board game lounge',
  'Pick a board. Play Reese solo or vote on a game with up to five friends.',
  'BG',
  1299,
  civicZ,
  -1,
)
export const skate = add(
  'sport',
  'The Dry Dock',
  'Skate park',
  'Steer freely. Flick to flip, grab in the air and balance on rails.',
  'SP',
  1491,
  civicZ,
  -1,
)
export const restrooms = [
  restroom,
  add(
    'civic',
    'Ferry Gardens',
    'Public restrooms',
    'Use a toilet to reduce intoxication, wash up or check the lost and found.',
    'WC',
    330,
    heightsZ,
  ),
  add(
    'civic',
    'Pine Meadows',
    'Public restrooms',
    'Use a toilet to reduce intoxication, wash up or check the lost and found.',
    'WC',
    1119,
    ridgeZ,
  ),
  add(
    'civic',
    'Summit shelter',
    'Public restrooms',
    'Use a toilet to reduce intoxication, wash up or check the lost and found.',
    'WC',
    1099,
    summitZ,
  ),
]
export const taxi = add(
  'civic',
  'Cab Co.',
  'Taxi office',
  'Catch a ride to any address or return to your crew.',
  'TX',
  777,
  marketZ,
  -1,
)
export const forest = add(
  'civic',
  'Lookout Station',
  'Mountain gondola',
  'Take the lift between Pine Ridge and Gull Mountain.',
  'UP',
  709,
  ridgeZ,
  -1,
)
export const peak = add(
  'civic',
  'Gull Summit Station',
  'Mountain gondola',
  'Catch the gondola back to Pine Ridge.',
  'DN',
  624,
  summitZ,
  -1,
)
export const place = (id: number) => places[id]
export const isEvent = (id: number) => competitions.includes(id)
export const isExtra = (id: number) => id >= 10 && id <= 15
export function available(w: World, id: number) {
  const c = w.city,
    q = place(id)
  if (!c || !q) return false
  if (q.kind === 'home') return c.done.length >= c.target
  if (q.kind === 'event') return c.done.length < c.target && !c.done.includes(id)
  if (c.job?.to === id) return true
  if (q.kind === 'job')
    return (
      !!c.offers?.some((o) => o.from === id) ||
      c.job?.from === id ||
      !!c.otherJobs?.some((o) => o.from === id)
    )
  if (q.kind === 'break') return true
  return true
}
export const pinFor = (c: City, i: number) => c.personalPins?.[i] ?? c.pin
export function nearbyVenue(w: World, pos: Point, riding: boolean) {
  if (!w.city || w.step !== 'road' || w.raid || w.jail || w.incident) return
  return places.find(
    (q) =>
      (q.kind === 'event' || q.kind === 'home') &&
      available(w, q.id) &&
      !w.city!.visited.includes(q.id) &&
      (riding
        ? Math.abs(q.x - pos.x) <= 14 && Math.abs(q.road - pos.z) <= 8
        : Math.hypot(q.x - pos.x, q.z - pos.z) < 5.5),
  )
}
export function chooseNext(w: World) {
  if (!w.city) return 0
  if (w.city.done.length >= w.city.target) return 9
  return (
    competitions
      .filter((k) => available(w, k))
      .sort((a, b) => distanceTo(w.van, place(a)) - distanceTo(w.van, place(b)))[0] ?? 9
  )
}
export function distanceTo(a: Point, b: Point) {
  return Math.abs(b.x - a.x) + Math.abs(b.z - a.z)
}

// Street coordinates are resolved against the real centreline. Route both ways
// and pick one cross street before a turn. Guests see the same path as the driver.
export function rowAt(p: Point) {
  const coast = roadZ(p.x)
  if (p.z > coast - 12) return 0
  if (Math.abs(p.z - marketZ) < 12) return 1
  for (let j = 1; j < streets.length; j++) if (Math.abs(p.z - streets[j]) <= 12) return j + 1
  if (p.z < summitZ) return streets.length
  return -1
}
const level = (r: number, x: number) => (r > 0 ? streets[r - 1] : roadZ(x))
function junction(a: Point, b: Point, avoid?: number) {
  let best = nearestCross(a.x),
    score = Infinity
  for (const x of crossRoads) {
    if (x === avoid) continue
    const d = Math.abs(a.x - x) + Math.abs(b.x - x) + Math.abs(x - b.x) * 0.018
    if (d < score) {
      score = d
      best = x
    }
  }
  return best
}
export function streetLane(x: number, row: number, dir: number) {
  if (row !== 0) return level(row, x) + dir * 2.48
  if (dir > 0) return laneZ(x)
  let z = roadZ(x) - 2.52
  for (const b of roadBlocks) {
    const dx = Math.abs(x - b.x)
    if (dx < 29) z += (b.side === -1 ? 3.52 : -1.21) * Math.cos((Math.PI * dx) / 58) ** 2
  }
  return z
}
export function cityPath(from: Point, target: Pick<Place, 'x' | 'road'>, limit = Infinity, avoid?: number): Point[] {
  const path: Point[] = []
  let remain = limit,
    x = from.x,
    z = from.z
  function to(xx: number, zz: number) {
    if (remain <= 0) return
    const d = Math.hypot(xx - x, zz - z)
    if (d < 0.01) return
    const u = Math.min(1, remain / d)
    x += (xx - x) * u
    z += (zz - z) * u
    remain -= d
    path.push({ x, z })
  }
  const course = (end: number, row: number) => {
    const dir = Math.sign(end - x) || 1
    while ((end - x) * dir > 4 && remain > 0) to(x + dir * 4, streetLane(x + dir * 4, row, dir))
    to(end, streetLane(end, row, dir))
  }
  if (x < 6 && z > -28) {
    // The GPS follower rejects lost waypoints over 15 metres away.
    // Give it a continuous route all the way out of the pickup courtyard.
    while (z > -20 && remain > 0) to(0, z - 5)
    to(0, -25)
    to(0.6, -28.5)
    to(3.2, -30.8)
    to(7, -31.4)
  }
  let row = rowAt({ x, z })
  const goal = rowAt({ x: target.x, z: target.road })
  if (avoid !== undefined && goal === 0 && row < 0 && z < marketZ && nearestCross(x) === avoid) {
    // A driver joining the GPS farther uphill still has a safe exit at Market.
    while (marketZ - z > 5 && remain > 0) to(avoid - 1.7, z + 5)
    to(avoid, marketZ)
    row = 1
  }
  if (row !== goal) {
    // The parade occupies only the stretch from Market to the waterfront.
    // A vehicle already on that road must finish the turn, never jump lanes.
    const c = row < 0 ? nearestCross(x) : junction({ x, z }, { x: target.x, z: target.road }, row === 0 || goal === 0 ? avoid : undefined)
    if (row >= 0 && Math.abs(c - x) > 5.5) course(c, row)
    const next = level(goal, c)
    const dir = Math.sign(next - z)
    while ((next - z) * dir > 5 && remain > 0) to(c - dir * 1.7, z + 5 * dir)
    to(c, next)
  }
  course(target.x, goal)
  return path.length ? path : [{ x: target.x, z: target.road }]
}
export function cityAim(from: Point, target: Pick<Place, 'x' | 'road'>, lookahead = 7, avoid?: number) {
  return cityPath(from, target, lookahead, avoid).at(-1)!
}

export function venueDistance(p: Point, q: Place, avoid?: number): number {
  const a = rowAt(p),
    b = rowAt({ x: q.x, z: q.road })
  if (a === b) return Math.abs(q.x - p.x) + Math.min(Math.abs(q.z - p.z), 11)
  if (avoid !== undefined && b === 0 && a < 0 && p.z < marketZ && nearestCross(p.x) === avoid) {
    const corner = { x: avoid, z: marketZ }
    return distanceTo(p, corner) + venueDistance(corner, q, avoid)
  }
  const c = a < 0 ? nearestCross(p.x) : junction(p, q, a === 0 || b === 0 ? avoid : undefined)
  return Math.abs(p.x - c) + Math.abs(p.z - q.road) + Math.abs(c - q.x)
}
