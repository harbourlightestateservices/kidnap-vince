import { roadZ } from './road.ts'
import type { Body, Point } from './sim.ts'
export type Hunt = {
  parked: boolean[]
  pulling: number[]
  from: Body[]
  bays: Body[]
  arrival: number
  rendezvous: Point
  site?: number
  collected?: number
  closed?: boolean
}
// Five addresses along the west quay, on the open side of the pavement.
// The approach and vehicle bays stay on the main road, even for a convoy.
export const pickupSites = [
  {
    z: -8,
    item: 'buoy',
    verb: 'Land buoy',
    prompt: 'Bring in the buoys',
    neighbour: 'Deckhand',
    line: 'He’s sorting floats on the boardwalk.',
  },
  {
    z: -16,
    item: 'cup',
    verb: 'Collect coffee',
    prompt: 'Grab the coffees',
    neighbour: 'Barista',
    line: 'Triple espresso, then he’s all yours.',
  },
  {
    z: 0,
    item: 'note',
    verb: 'Catch note',
    prompt: 'Finish the song',
    neighbour: 'Busker',
    line: 'That man owes me a chorus at the gazebo.',
  },
  {
    z: 8,
    item: 'log',
    verb: 'Take firewood',
    prompt: 'Gather firewood',
    neighbour: 'Camper',
    line: 'He’s on firewood duty by the picnic tables.',
  },
  {
    z: 16,
    item: 'puck',
    verb: 'Sweep puck',
    prompt: 'Clear the ice',
    neighbour: 'Coach',
    line: 'He’s out on the rink. Watch your step!',
  },
]
export function pickupAddress(scene: number): Point {
  return { x: 4.44, z: (pickupSites[scene] ?? pickupSites[0]).z }
}
export function errandPoint(scene: number, j: number) {
  const site = pickupSites[scene] ?? pickupSites[0]
  const sign = scene % 2 ? 1 : -1
  return { x: [4.22, 5.65, 4.17][j], z: site.z + [2.18, -1.06, -3.36][j] * sign }
}
export function errandTarget(h?: Hunt) {
  if (!h || h.collected === undefined || h.collected >= 3 || h.closed || h.parked[0] || h.site === undefined)
    return
  return errandPoint(h.site, h.collected)
}
export function errandAction(h: Hunt, p: Point) {
  const q = errandTarget(h)
  if (!q || Math.hypot(p.x - q.x, p.z - q.z) > 1.65) return
  return { ...q, id: 'errand:' + h.collected, label: pickupSites[h.site!].verb, y: 0.77, range: 1.65 }
}

// Each venue has a different rhythm. Change direction and cut back after
// each escape so the fastest plan is to split up and intercept.
export function vinceRoute(scene: number, seconds: number, escapes: number): Point {
  const site = pickupSites[scene] ?? pickupSites[0]
  const phase = (seconds * [0.86, 0.99, 0.72, 0.8, 0.94][scene] + 0.78 * scene) * (escapes % 2 ? -1 : 1)
  const turn = phase + 0.37 * Math.sin(phase * (scene % 2 ? 2 : 3)) + escapes * 2.62
  return { x: 4.36 + 1.94 * Math.sin(turn), z: site.z + 4.15 * Math.cos(turn) }
}
export type Speech = { id: number; name: string; line: string; until: number; alert?: boolean; car?: { speaker: number; listener: number } }
export function huntAim(v: Point): Point {
  if (v.x > 11) {
    const x = Math.max(6, v.x - 10)
    return { x, z: roadZ(x) - 1.4 }
  }
  if (v.z < -33 && v.x > 5) return { x: -0.5, z: -32 }
  if (v.z < -27) return { x: -2, z: -24 }
  return { x: 0, z: -14 }
}
export function pickupZone(v: Point) {
  return v.x >= -6.8 && v.x <= 3.6 && v.z > -21
}
