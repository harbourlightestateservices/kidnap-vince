import { active, names, type RoomState } from './data.ts'
import { atWheel, vehicleIndex, vehicleOf } from './fleet.ts'
import { place, precinct } from './city.ts'
import { roadZ, stopX } from './road.ts'
import { angle, dist, toward, type Action, type Point, type World } from './sim.ts'

export type Jailer = Point & { yaw: number; range?: number; next?: number; moving?: boolean }
export type JailState = {
  started: number
  deadline: number
  prisoners: number[]
  /** City sessions only. Legacy rescues always include the whole crew. */
  members?: number[]
  guards: Jailer[]
  exposure: number[]
  key: Point
  carrier: number
  dropped: boolean
  opened: boolean
  openedAt: number
  darkUntil: number
  knocked: boolean
  radioBot: number
  radioUntil: number
  rearm: number
  leader: number
}

// The coastal road is linear. Each district has one marked transfer entrance.
export function jailTurn(w: World) {
  if (w.city) {
    const q = place(precinct)
    return { x: q.x, z: q.road }
  }
  const x = w.trip ? stopX(w.trip) - 48 : 17
  return { x, z: roadZ(x) }
}

// Isolated interior, outside street scenery. Units, facing and eye height match the town.
export const intercom = { x: 8, z: -134.3 },
  breaker = { x: 16, z: -147.6 },
  cellDoor = { x: 23, z: -144.5 },
  exitDoor = { x: 16, z: -134.3 },
  keyRacks = [8, 12.5].map((x) => ({ x, z: -147.6 }))
export const cabinets = [
  { x: 12, z: -139, w: 2.8, d: 1.15 },
  { x: 16, z: -143, w: 2.35, d: 1.15 },
  { x: 21, z: -138.8, w: 2.55, d: 1.15 },
]

export function jailFloor(x: number, z: number) {
  return (
    x > 6.35 &&
    x < 25.65 &&
    z > -147.2 &&
    z < -134.4 &&
    !(x > 19.7 && z < -144.1) &&
    !cabinets.some((c) => Math.abs(x - c.x) < c.w / 2 + 0.3 && Math.abs(z - c.z) < c.d / 2 + 0.3)
  )
}

export const sight = 6.15,
  halfCone = 0.67
// Ray vs cabinet slabs. The floor projection and the server use the same occlusion.
export function beamLength(g: Jailer, yaw: number) {
  const dx = Math.sin(yaw) || 1e-9,
    dz = -Math.cos(yaw) || 1e-9
  let length = g.range ?? sight
  for (const c of cabinets) {
    const x = (c.x - g.x) / dx,
      z = (c.z - g.z) / dz,
      rx = Math.abs(c.w / dx) / 2,
      rz = Math.abs(c.d / dz) / 2
    const near = Math.max(x - rx, z - rz, 0)
    if (near < Math.min(x + rx, z + rz, length)) length = near
  }
  return length
}
export function inBeam(g: Jailer, p: Point) {
  const d = dist(g, p),
    yaw = toward(g, p)
  return d < contact || (Math.abs(angle(yaw - g.yaw)) < halfCone && d < beamLength(g, yaw))
}

// Corners of each guard's route, also drawn on the radar. The two inner posts
// face the speaker between the aisles when someone calls in a diversion.
export const patrols: Point[][] = [
  [
    { x: 9.65, z: -142.65 },
    { x: 12.9, z: -142.65 },
    { x: 12.9, z: -141.05 },
    { x: 9.65, z: -141.05 },
  ],
  [
    { x: 18.8, z: -142.05 },
    { x: 22.25, z: -142.05 },
    { x: 22.25, z: -140.95 },
    { x: 18.8, z: -140.95 },
  ],
]
export const posts = [
  { x: 14.2, z: -141.25 },
  { x: 17.8, z: -141.25 },
]
export const contact = 0.83

export function jailObjective(w: World, i: number): Point {
  const j = w.jail
  if (!j) return jailTurn(w)
  if (j.carrier < 0) {
    if (j.dropped || j.radioUntil || (j.radioBot >= 0 && w.people[i].z < -141)) return j.key
    return intercom
  }
  if (j.carrier !== i) return intercom
  return j.opened ? exitDoor : cellDoor
}

// Follow the outside aisles. Looking straight at the next keypad would guide
// a player holding Aim into a locker, the end of the cell or a patrol.
const west = { x: 8, z: -135.6 },
  north = { x: 8, z: -146.55 },
  corner = { x: 19.1, z: -146.55 },
  bend = { x: 19.1, z: -143.5 },
  east = { x: 23.8, z: -143.5 },
  south = { x: 23.8, z: -135.7 }
export function jailRoute(w: World, i: number): Point[] {
  const j = w.jail,
    p = w.people[i],
    goal = jailObjective(w, i)
  if (!j || dist(p, goal) < 1.85) return [goal]
  const route: Point[] = []
  if (goal === intercom) {
    if (p.z < -138 && p.x > 19.7) route.push(south)
    else if (p.z < -140 && p.x > 9.8) route.push(north)
  } else if (goal === j.key && j.dropped) {
    // The carrier can leave the key anywhere, including behind the stacks.
    // Use the quiet outer aisle to approach the correct side of that stack.
    if (goal.z < -143.9 && goal.x < 19.7 && p.z > -144) {
      if (p.x > 19.7 && p.z < -140) route.push(bend, corner)
      else {
        if (p.x > 9.4 && p.z > -138) route.push(west)
        route.push(north)
      }
    } else if (goal.x > 19.7 && goal.z < -139.6 && p.z > -139.6) {
      if (p.x < 23.1) route.push(south)
      route.push(east)
    }
  } else if (goal === j.key) {
    if (p.z > -138 && p.x > 9.1) route.push(west)
    if (p.z > -144.6 && j.key.x > 10) route.push(north)
  } else if (goal === cellDoor && p.z < -144.1) {
    if (p.x < 18.5) route.push(corner)
    route.push(bend, east)
  } else if (goal === exitDoor && p.z < -137.25 && p.x > 19.7) {
    if (p.x < 23.1 && p.z < -140.2) route.push(east)
    route.push(south)
  }
  route.push(goal)
  return route
}

export function jailTarget(w: World, i: number): Point {
  return jailRoute(w, i)[0]
}

export function passTo(w: World, i: number, s: RoomState) {
  let to = -1,
    nearest = 1.65
  s.players.forEach((a, k) => {
    if (i === k || !a.online || !active(a) || (w.jail?.members && !w.jail.members.includes(k))) return
    const d = dist(w.people[i], w.people[k])
    if (d < nearest) {
      to = k
      nearest = d
    }
  })
  return to
}

export function jailAction(w: World, i: number, s: RoomState): Action | undefined {
  if (w.step !== 'road' || w.incident || w.raid || !active(s.players[i])) return
  const p = w.people[i],
    j = w.jail
  const use = (id: string, label: string, pt: Point = p): Action => ({
    id,
    label,
    x: pt.x,
    z: pt.z,
    y: 1.27,
    range: 1.85,
  })
  if (!j) {
    if (
      w.city?.guests?.[i] ||
      w.jailVisited === (w.city?.outing ?? w.trip) ||
      !s.players.some((a) => a.caught && !a.sentHome && !a.passed)
    )
      return
    const gate = jailTurn(w)
    const underway = Object.values(w.city?.guests ?? {}).some((v) => v.place === precinct && v.session === -1)
    const enter = () => use('jailEnter', underway ? 'Join jailbreak' : 'Break into jail')
    if (p.seat < 0) {
      if (Math.abs(p.x - gate.x) <= 5 && p.z >= gate.z - (w.city ? 12 : 9) && p.z <= gate.z + 3)
        return enter()
      return
    }
    const v = vehicleOf(w, p.seat)
    if (w.parkedFleet?.[vehicleIndex(w, p.seat)] || Math.abs(v.x - gate.x) > 8 || Math.abs(v.z - gate.z) > 9)
      return
    // City riders disembark individually. A moving vehicle cannot be
    // used as a remote entry point for its driver or passengers.
    if (w.city) return Math.abs(v.speed) <= 1.5 ? enter() : undefined
    // A human passenger can request the stop when their driver is a bot.
    if (!atWheel(w, p.seat)) {
      const driver = w.people.findIndex((q) => atWheel(w, q.seat) && vehicleOf(w, q.seat) === v)
      if (s.players[driver]?.online) return
    } else if (Math.abs(v.speed) > 1.5) return
    return enter()
  }
  if (j.members && !j.members.includes(i) && i !== j.radioBot) return
  if (j.carrier < 0 && dist(p, j.key) < 1.85) {
    if (j.dropped || j.radioUntil) return use('jailKey', j.dropped ? 'Recover key' : 'Take cell key', j.key)
    if (j.radioBot >= 0 && !j.rearm && dist(w.people[j.radioBot], intercom) < 1.85)
      return use('jailCall', 'Signal ' + names[j.radioBot])
  }
  if (!j.rearm && dist(p, intercom) < 1.85) return use('jailRadio', 'Page guards', intercom)
  if (!j.opened && j.carrier === i && dist(p, cellDoor) < 1.85)
    return use('jailOpen', 'Unlock cell', cellDoor)
  if (!j.darkUntil && dist(p, breaker) < 1.85) return use('jailCut', 'Cut lights · 8s', breaker)
  if (dist(p, exitDoor) < 1.85) {
    if (j.opened && j.carrier === i && j.prisoners.every((n) => dist(w.people[n], exitDoor) < 3.2))
      return use('jailExit', 'Get everyone out', exitDoor)
    if (j.members && j.members.length > 1) {
      // Deliberately approach the threshold. A new arrival standing beside
      // it should still be directed down the aisle to the intercom.
      if (j.carrier !== i && p.z > exitDoor.z - 0.72) return use('jailReturn', 'Step back outside', exitDoor)
    } else if (!j.opened && j.leader === i && j.rearm && j.carrier < 0 && !j.dropped)
      return use('jailAbort', 'Abort rescue', exitDoor)
  }
  if (!j.opened && j.carrier === i) {
    const to = passTo(w, i, s)
    if (to >= 0) return use('jailPass', 'Pass key to ' + names[to], w.people[to])
  }
}
