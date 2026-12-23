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
  /** One visitor can pose as the doughnut courier. The cap stays in this room. */
  cap?: number
  call?: 'intercom' | 'pipes' | 'bell'
  caller?: number
  bluff?: boolean
  duckUntil?: number
  ducked?: number[]
  /** Index of the player waiting at the east loading bay in the street world. */
  pickup?: number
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

export const pickupBay = { x: 13, z: -4.4, width: 8, depth: 4.8 }

export function rescueUnderway(w: World) {
  return Object.values(w.city?.guests ?? {}).some((v) => v.place === precinct && v.session === -1)
}

/** Only a real, stopped driver can offer a pickup. The rider's public
 * controls stay on the road and no seats or passengers are moved. */
export function pickupDriver(w: World, s: RoomState) {
  if (!w.city || w.step !== 'road' || w.raid || w.incident || w.jail || !rescueUnderway(w)) return
  const gate = jailTurn(w)
  for (const [i, p] of w.people.entries()) {
    if (
      !atWheel(w, p.seat) ||
      w.city.guests?.[i] ||
      p.ring ||
      !s.players[i].online ||
      !active(s.players[i]) ||
      w.parkedFleet?.[vehicleIndex(w, p.seat)]
    )
      continue
    const v = vehicleOf(w, p.seat)
    if (
      Math.abs(v.speed) < 0.5 &&
      Math.abs(v.slide || 0) < 0.5 &&
      Math.abs(v.x - gate.x - pickupBay.x) <= pickupBay.width / 2 &&
      Math.abs(v.z - gate.z - pickupBay.z) <= pickupBay.depth / 2
    )
      return i
  }
}

export function jailAssist(j: JailState, i: number) {
  if (!j.prisoners.includes(i)) return
  if (!j.opened) return !j.knocked && !j.rearm ? 'pipes' : undefined
  if (!j.duckUntil && !j.ducked?.includes(i)) return 'duck'
}

// Isolated interior, outside street scenery. Units, facing and eye height match the town.
export const intercom = { x: 8, z: -134.3 },
  hatch = { x: 21.65, z: -134.4 },
  breaker = { x: 16, z: -147.6 },
  cellDoor = { x: 23, z: -144.5 },
  exitDoor = { x: 16, z: -134.3 },
  bayDoor = { x: 25.7, z: -139.95 },
  keyRacks = [8, 10.25, 12.5].map((x) => ({ x, z: -147.6 }))
export const cabinets = [
  { x: 12, z: -139, w: 2.8, d: 1.15 },
  { x: 16, z: -143, w: 2.35, d: 1.15 },
  { x: 21, z: -138.8, w: 2.55, d: 1.15 },
]
export const visitorLine = -135.96
export const entryLane = -135.67

// Cabinet collision includes shoulder room. The fourth rectangle is the
// holding cell, whose threshold is reachable from the south only.
const obstacles = cabinets
  .map(({ x, z, w, d }) => ({
    left: x - w / 2 - 0.3,
    right: x + w / 2 + 0.3,
    north: z - d / 2 - 0.3,
    south: z + d / 2 + 0.3,
  }))
  .concat({ left: 19.7, right: 26, north: -148, south: -144.1 })

export function jailFloor(x: number, z: number) {
  return (
    x > 6.35 &&
    x < 25.18 &&
    z > -147.2 &&
    z < -135.22 &&
    !obstacles.some((b) => x > b.left && x < b.right && z > b.north && z < b.south)
  )
}

function clearAisle(a: Point, b: Point) {
  const dx = b.x - a.x || 1e-10
  const dz = (b === cellDoor ? -143.7 : b.z) - a.z || 1e-10
  for (const q of obstacles) {
    const x0 = (q.left - a.x) / dx,
      x1 = (q.right - a.x) / dx
    const z0 = (q.north - a.z) / dz,
      z1 = (q.south - a.z) / dz
    if (Math.max(Math.min(x0, x1), Math.min(z0, z1), 0) < Math.min(Math.max(x0, x1), Math.max(z0, z1), 1))
      return false
  }
  return true
}

// A disconnect or handoff can put the new target on the far side of
// any locker. Only detour if a segment of the preferred route is blocked.
const corners = obstacles.flatMap((q) =>
  [q.left - 0.17, q.right + 0.17].flatMap((x) =>
    [q.north - 0.17, q.south + 0.17].map((z) => ({ x, z })).filter((p) => jailFloor(p.x, p.z)),
  ),
)
const aisles = corners.map((a) => corners.map((b) => clearAisle(a, b)))
function detour(a: Point, b: Point) {
  const points = [...corners, b]
  const cost = points.map((n) => (clearAisle(a, n) ? dist(a, n) : Infinity))
  const parent = points.map(() => -1),
    done = points.map(() => false)
  const end = points.length - 1
  for (;;) {
    let best = -1
    for (let k = 0; k < points.length; k++) {
      if (!done[k] && cost[k] < (best < 0 ? Infinity : cost[best])) best = k
    }
    if (best < 0 || best === end) break
    done[best] = true
    for (let k = 0; k < points.length; k++) {
      if (done[k] || !(k === end ? clearAisle(points[best], b) : aisles[best][k])) continue
      const d = cost[best] + dist(points[best], points[k])
      if (d < cost[k]) {
        cost[k] = d
        parent[k] = best
      }
    }
  }
  const via: Point[] = []
  for (let k = parent[end]; k >= 0; k = parent[k]) via.unshift(points[k])
  return via
}

export const sight = 6.15,
  halfCone = 0.67
// Ray vs cabinet slabs. The floor projection and the server use the same occlusion.
export function beamLength(g: Jailer, yaw: number) {
  const dx = Math.sin(yaw) || 1e-9,
    dz = -Math.cos(yaw) || 1e-9
  let length = g.range ?? sight
  // Nobody gets flagged for standing in the painted visitor queue. Clip
  // the displayed cones and the detection check at the same stripe.
  if (dz > 0) length = Math.min(length,Math.max(0,(visitorLine-g.z)/dz))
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
// Sample trays on the back of each locker. Unlike an intercom page, the
// serving bell draws both guards away from the middle aisle.
export const trays = [
  { x: 11.6, z: -140.18 },
  { x: 21, z: -140.02 },
]
export const contact = 0.83

export function escapeDoor(j: JailState, p: Point) {
  return j.pickup !== undefined && p.z < -137.25 && p.x > 19.7 ? bayDoor : exitDoor
}

export function jailObjective(w: World, i: number): Point {
  const j = w.jail
  if (!j) return jailTurn(w)
  const p = w.people[i]
  if (j.carrier < 0) {
    if (j.dropped || j.cap === i) return j.key
    if (p.z > -137.8 && p.x > 10 && (j.cap !== undefined || (p.stance && !j.radioUntil))) return hatch
    if (j.radioUntil || (j.radioBot >= 0 && p.z < -141)) return j.key
    return intercom
  }
  if (j.carrier !== i) return j.cap !== undefined && j.cap !== i && p.x > 15 ? hatch : intercom
  return j.opened ? escapeDoor(j, p) : cellDoor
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
  if (!j || (dist(p, goal) < 1.85 && clearAisle(p, goal))) return [goal]
  const route: Point[] = []
  if (goal === intercom) {
    if (p.z < -138 && p.x > 19.7) route.push(south)
    else if (p.z < -140 && p.x > 9.8) route.push(north)
    else if (p.z > -138 && p.x > 9.05) route.push({x:intercom.x,z:-136.86})
  } else if (goal === hatch && p.x < hatch.x-.85) {
    // Approach the counter face-on. Cutting the corner leaves the camera
    // looking at the side of the boxes when the action prompt appears.
    route.push({x:hatch.x,z:-136.78})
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
  } else if (goal === j.key && j.cap === i && (j.call === 'bell' || !j.radioUntil) && p.x > 10) {
    // Pass between the first two lockers. Leave enough clearance to duck
    // back from a patrol without the turn assist pulling through a wall.
    if (p.x > 14.55 && p.z > -137.9) route.push({ x: 14.15, z: -137.1 })
    if (p.z > -144.2) route.push({ x: 14.15, z: -145.35 })
  } else if (goal === j.key) {
    if (p.z > -138 && p.x > 9.1) route.push(west)
    if (p.z > -144.6 && j.key.x > 10) route.push(north)
  } else if (goal === cellDoor) {
    if (p.z < -144.1) {
      if (p.x < 18.5) route.push(corner)
      route.push(bend)
    }
    if (p.x < 21.46 && p.z < -141.9) route.push({x:22.2,z:-142.95})
  } else if (goal === bayDoor) {
    if (p.x < 23.25 && p.z < -140.2) route.push(east)
  } else if (goal === exitDoor) {
    if (p.z < -137.25 && p.x > 19.7) {
      if (p.x < 23.1 && p.z < -140.2) route.push(east)
      route.push(south)
    }
    if (p.x > 17.15) route.push({x:16,z:-136.58})
  }
  route.push(goal)
  for (let k = route.length - 1; k >= 0; k--) {
    const from = k ? route[k - 1] : p
    if (!clearAisle(from, route[k])) route.splice(k, 0, ...detour(from, route[k]))
  }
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
    if (d < nearest && clearAisle(w.people[i], w.people[k])) {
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
    const underway = rescueUnderway(w)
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
    if (w.city) return Math.hypot(v.speed, v.slide || 0) <= 1.5 ? enter() : undefined
    // A human passenger can request the stop when their driver is a bot.
    if (!atWheel(w, p.seat)) {
      const driver = w.people.findIndex((q) => atWheel(w, q.seat) && vehicleOf(w, q.seat) === v)
      if (s.players[driver]?.online) return
    } else if (Math.abs(v.speed) > 1.5) return
    return enter()
  }
  if (j.members && !j.members.includes(i) && i !== j.radioBot) return
  if (j.carrier < 0 && dist(p, j.key) < 1.85 && clearAisle(p, j.key)) {
    if (j.dropped || j.radioUntil || j.cap === i)
      return use('jailKey', j.dropped ? 'Recover key' : 'Take cell key', j.key)
    if (j.radioBot >= 0 && !j.rearm && dist(w.people[j.radioBot], intercom) < 1.85)
      return use('jailCall', 'Signal ' + names[j.radioBot])
  }
  if (!j.rearm && dist(p, intercom) < 1.85) return use('jailRadio', 'Page guards', intercom)
  if (dist(p, hatch) < 1.85) {
    if (j.cap === undefined && j.carrier < 0 && !j.dropped) return use('jailCap', 'Wear doughnut cap', hatch)
    if (j.cap !== undefined && j.cap !== i && !j.rearm) return use('jailBell', 'Ring pastry bell', hatch)
  }
  if (!j.opened && j.carrier === i && dist(p, cellDoor) < 1.85)
    return use('jailOpen', 'Unlock cell', cellDoor)
  if (!j.darkUntil && dist(p, breaker) < 1.85) return use('jailCut', 'Cut lights · 8s', breaker)
  if (
    j.pickup !== undefined &&
    j.opened &&
    j.carrier === i &&
    dist(p, bayDoor) < 1.85 &&
    j.prisoners.every((n) => dist(w.people[n], bayDoor) < 3.2)
  )
    return use('jailBay', 'Take pickup exit', bayDoor)
  if (dist(p, exitDoor) < 1.85) {
    if (j.opened && j.carrier === i && j.prisoners.every((n) => dist(w.people[n], exitDoor) < 3.2))
      return use('jailExit', 'Get everyone out', exitDoor)
    if (j.members && j.members.length > 1) {
      // Deliberately approach the threshold. A new arrival standing beside
      // it should still be directed down the aisle to the intercom.
      if (j.carrier !== i && p.z > exitDoor.z - 1.21) return use('jailReturn', 'Step back outside', exitDoor)
    } else if (
      !j.opened &&
      j.leader === i &&
      p.z > exitDoor.z - 1.21 &&
      j.carrier < 0 &&
      !j.dropped
    )
      return use('jailAbort', 'Abort rescue', exitDoor)
  }
  if (!j.opened && j.carrier === i) {
    const to = passTo(w, i, s)
    if (to >= 0) return use('jailPass', 'Pass key to ' + names[to], w.people[to])
  }
}
