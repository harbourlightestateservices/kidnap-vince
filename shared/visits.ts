import {
  airport,
  bank,
  forest,
  hospital,
  market,
  peak,
  place,
  places,
  restrooms,
  shops,
  taxi,
  type City,
  type Place,
} from './city.ts'
import type { Action, Point, World } from './sim.ts'
import type { Standing } from './festival/index.ts'
import { vehicleOf } from './fleet.ts'

export type Desk = 'counter' | 'shelf' | 'back' | 'door'
export interface Visit extends Point {
  place: number
  yaw: number
  pitch: number
  speed: number
  session?: number
  menu?: Desk
  stall?: { side: -1 | 1; elapsed: number; flush?: number }
  since: number
  note?: string
  until?: number
  errand?: {
    kind: 'stock' | 'wash' | 'mirror'
    step: number
    errors: number
    pattern: number[]
    time: number
    lock: number
  }
  result?: { rows: Standing[]; text: string; benefit: string; best: number }
  ride?: { start: number; end: number; target: number; type: 'taxi' | 'gondola'; fare?: number }
}
export interface Session {
  id: number
  host: number
  members: number[]
  place: number
  stage: 'waiting' | 'playing'
  remaining: number
}
export type ScoreCard = { best: number; awarded: boolean; perfect: boolean }
export const sessionFor = (c: City, i: number) => c.sessions?.find((q) => q.id === c.guests?.[i]?.session)
export const visiting = (w: World, i: number) =>
  w.step === 'road' && !w.raid && !w.incident && !w.jail ? w.city?.guests?.[i] : undefined
export const occupied = (w: World, i: number) => !!visiting(w, i)
export const hasRound = (q: Place) =>
  q.kind === 'sport' || q.kind === 'break' || q.id === bank || q.id === airport
export const publicRoom = (q: Place) =>
  q.kind === 'shop' || q.kind === 'civic' || q.kind === 'break' || q.kind === 'sport'
export function atDoor(w: World, i: number) {
  const p = w.people[i]
  if (!p || !w.city || w.step !== 'road' || w.raid || w.incident || w.jail || p.ring || w.city.guests?.[i])
    return
  const riding = p.seat >= 0,
    b = riding ? vehicleOf(w, p.seat) : p
  return places.find(
    (q) =>
      publicRoom(q) &&
      (!riding || q.kind !== 'shop') &&
      (riding
        ? Math.abs(b.x - q.x) < 12 && Math.abs(b.z - q.road) <= 8.5
        : Math.hypot(b.x - q.x, b.z - q.z) < 4.75),
  )
}
export const staff: Record<number, [string, string, string]> = {
  1: ['Nina', 'Barista', 'The groom ordered a double double. He meant the wedding.'],
  3: ['Gord', 'Fry cook', 'These are wedding chips. Something borrowed, something deep fried.'],
  5: ['Jean', 'Scoop captain', 'Stack it high. The seagulls respect ambition.'],
  7: ['Ruth', 'Baker', 'One of these is an engagement ring. I hope.'],
  16: ['Sandy', 'Bartender', 'I can do six separate tabs. I just choose not to.'],
  17: ['Lin', 'Spa host', 'If you can see your best man, you need more steam.'],
  18: ['Ash', 'Tobacconist', 'The wedding batch needs a steady hand. No pressure.'],
  19: ['Tobi', 'Collector', 'I traded my couch for a holographic cod. Mint condition.'],
  20: ['Mo', 'Karaoke host', 'One mic, three notes and absolutely no talent scouts.'],
  21: ['Paz', 'Photographer', 'Hold the pose. Last group sent me six elbows and a hat.'],
  47: ['Dot', 'Ground crew', 'You want the scenic flight? I just need to check the wind sock…'],
  48: ['Sam', 'Night nurse', 'I’ve seen three bachelor parties this week. You lot are still upright.'],
  49: ['Cliff', 'Bank teller', 'My vault sings. Please don’t encourage it.'],
  50: ['Rae', 'Market manager', 'I sell everything except wedding speeches. Learned that the hard way.'],
  51: ['Coach Liv', 'Court manager', 'Malik ducks to get through the door. Take him off the dribble.'],
  52: ['Milo', 'Trainer', 'Four stations. Only thing we don’t train is your wedding speech.'],
  53: ['Nell', 'Surf instructor', 'The ocean has a rhythm. Mostly it goes splash.'],
  54: ['Tod', 'Tow boat pilot', 'Keep smiling. I promised your mum I’d get a photo.'],
  55: ['Inga', 'Ski patrol', 'The slopes are open. I’ve warned the trees.'],
  56: ['Mac', 'Board tech', 'Keep the shiny side down. Usually.'],
  57: ['Ivy', 'Sled marshal', 'I timed a sandwich down here once. Reckon you can beat it?'],
  58: ['Grey', 'Flying guide', 'Take a deep breath. The birds are the ones who need a licence.'],
  59: ['Kitty', 'Jump marshal', 'Someone asked for the flying squirrel suit. That’s a wingsuit.'],
  61: ['Lee', 'Climbing coach', 'Find your next handhold before thinking about the wedding photo.'],
  62: ['Reese', 'Games librarian', 'Six-hour rule explanation or straight to the board? Thought so.'],
  63: ['Ollie', 'Park attendant', 'My parents named me for this job. No pressure.'],
  67: ['Jo', 'Dispatcher', 'My cab smells like pine trees and someone else’s chips.'],
  68: ['Bert', 'Lift attendant', 'The mountain used to be shorter. I’m sure of it.'],
  69: ['Snow', 'Lift attendant', 'If Bert tells you the mountain grew, please nod.'],
}
const vendors = [
  ['Alex', 'Pharmacist', 'Water’s on the left. Dignity is on back order.'],
  ['Brie', 'Cashier', 'I can see you counting. Six is plenty.'],
  ['Dex', 'Inventor', 'Everything here is tested. Mostly on my brother.'],
  ['Flo', 'Florist', 'For a wedding, an apology or a particularly bad apology?'],
  ['Trish', 'Chocolatier', 'We can write “Sorry” on the lid in six languages.'],
  ['Mae', 'Grocer', 'Take a basket. I know how these nights go.'],
]
export const attendant = (k: number): readonly string[] =>
  staff[k] ??
  vendors[shops.indexOf(k) % 6] ?? ['Pat', 'Caretaker', 'Someone left a tux in the hand dryer. Again.']
export function roomTheme(k: number) {
  const q = place(k)
  if (restrooms.includes(k)) return 'wash'
  if (k === bank) return 'vault'
  if (k === market) return 'market'
  if (k === hospital) return 'clinic'
  if (k === airport) return 'terminal'
  if (k === forest || k === peak || (k >= 55 && k <= 59) || k === 61) return 'lodge'
  if (k === 53 || k === 54) return 'surf'
  if (k === 62 || k === 19) return 'cards'
  if (q.kind === 'sport') return 'club'
  if (q.kind === 'shop')
    return ['clinic', 'bottle', 'tech', 'flower', 'cocoa', 'market'][shops.indexOf(k) % 6]
  return (
    (
      {
        1: 'coffee',
        3: 'diner',
        5: 'sundae',
        7: 'cake',
        16: 'pub',
        17: 'spa',
        18: 'smoke',
        20: 'stage',
        21: 'studio',
        67: 'taxi',
      } as Record<number, string>
    )[k] || 'club'
  )
}
export function deskLabels(k: number) {
  const a = attendant(k)[0]
  if (k === bank) return ['Bank with ' + a, 'Try the vault', 'Transfer money']
  if (k === market) return ['Market specials', 'Fresh food', 'Night stall']
  if (k === hospital) return ['See ' + a, 'Supply shelf', 'Volunteer']
  if (restrooms.includes(k)) return ['Wash hands', 'Lost and found', 'Mirror']
  if (k === taxi) return ['Request a ride', 'Lost and found', 'City guide']
  if (k === airport) return ['Talk to ' + a, 'Baggage claim', 'Take a helicopter']
  if (k === forest || k === peak) return ['Ride the lift', 'Lost and found', 'Trail guide']
  if (shops.includes(k)) return ['Shop with ' + a, 'Browse shelf', 'Stockroom']
  return ['Talk to ' + a, 'Lost and found', 'High scores']
}
// Door is on +Z. The same counter and shelf footprints are used by rendering
// and collision so players can approach every interaction on either input.
export const roomSpots = [
  { key: 'counter', x: 0, z: -2.62, width: 5.6, depth: 1.1 },
  { key: 'shelf', x: -5.9, z: 0, width: 1.42, depth: 3.9 },
  { key: 'back', x: 5.9, z: -0.75, width: 1.42, depth: 3.9 },
  { key: 'door', x: 0, z: 5.73, width: 3, depth: 0.2 },
] as const
export const desks: Desk[] = roomSpots.map((q) => q.key)
export const stallX = 3.54
export const stallZ = -2.26
export const reliefTime = 3200,
  autoFlush = 5600,
  flushTime = 1660
export function nearestStall(v: Visit): -1 | 1 | undefined {
  if (!restrooms.includes(v.place)) return
  const side = v.x < 0 ? -1 : 1,
    x = side * stallX - v.x,
    z = stallZ - v.z
  if (Math.abs(x) > 1.33 || Math.hypot(x, z) > 2.93) return
  if (v.z > -0.95 && x * Math.sin(v.yaw) - z * Math.cos(v.yaw) < -0.14) return
  return side
}
export const stallBusy = (city: City, place: number, side: number) =>
  Object.values(city.guests ?? {}).some((v) => v.place === place && v.stall?.side === side)
export const canStep = (x: number, z: number, placeId?: number) =>
  !(placeId !== undefined && restrooms.includes(placeId) && z < -1.74) &&
  Math.abs(x) < 6.59 &&
  z < 5.5 &&
  z > -4.9 &&
  !(Math.abs(x) < 3.28 && z < -1.73) &&
  !roomSpots
    .slice(1, 3)
    .some((q) => Math.abs(x - q.x) < q.width * 0.5 + 0.34 && Math.abs(z - q.z) < q.depth * 0.5 + 0.34)
export function nearDesk(p: Visit) {
  let best = Infinity,
    index = -1
  for (const [j, b] of roomSpots.entries()) {
    const x = b.x - p.x,
      z = b.z - p.z
    const dist = Math.hypot(Math.max(0, Math.abs(x) - b.width / 2), Math.max(0, Math.abs(z) - b.depth / 2))
    const dot = (x * Math.sin(p.yaw) - z * Math.cos(p.yaw)) / Math.max(0.1, Math.hypot(x, z))
    if (dot < -0.2 && dist > 0.53) continue
    if (dist > (j === 0 ? 3.5 : 2.16)) continue
    const score = dist - 0.6 * dot
    if (score < best) {
      index = j
      best = score
    }
  }
  return index < 0 ? undefined : desks[index]
}
export function visitAction(w: World, i: number): Action | undefined {
  const v = visiting(w, i)
  if (v) {
    if (v.ride || v.menu || v.result || v.session !== undefined) return
    const side = v.stall?.side ?? nearestStall(v)
    if (side) {
      if (v.stall && (v.stall.flush !== undefined || v.stall.elapsed < reliefTime)) return
      const busy = !v.stall && stallBusy(w.city!, v.place, side)
      return {
        id: v.stall ? 'visit:flush' : 'visit:toilet',
        label: v.stall ? 'Flush' : busy ? 'Occupied · try next stall' : 'Use toilet',
        x: side * stallX,
        y: 1.15,
        z: stallZ,
        range: 0,
      }
    }
    const desk = nearDesk(v)
    if (!desk) return
    const spot = roomSpots[desks.indexOf(desk)]
    const label = desk === 'door' ? 'Leave ' + place(v.place).name : deskLabels(v.place)[desks.indexOf(desk)]
    return { id: 'visit:' + desk, label, x: spot.x, y: 1.3, z: spot.z, range: 0 }
  }
  const q = atDoor(w, i)
  if (q) return { id: 'visit:enter', label: 'Enter ' + q.name, x: q.x, y: 1.3, z: q.z, range: 0 }
}
