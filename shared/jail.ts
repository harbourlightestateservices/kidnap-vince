import { active, type RoomState } from './data.ts'
import { atWheel, vehicleIndex, vehicleOf } from './fleet.ts'
import { roadZ, stopX } from './road.ts'
import { angle, dist, toward, type Action, type Point, type World } from './sim.ts'

export type Jailer = Point & { yaw: number }
export type JailState = {
  started: number
  deadline: number
  prisoners: number[]
  guards: Jailer[]
  exposure: number[]
  key: Point
  carrier: number
  opened: boolean
  radioUntil: number
  rearm: number
  leader: number
}

// The coastal road is linear. Each district has one marked transfer entrance.
export function jailTurn(w: World) {
  const x = w.trip ? stopX(w.trip) - 48 : 17
  return { x, z: roadZ(x) }
}

// Isolated interior, outside street scenery. Units, facing and eye height match the town.
export const intercom = { x: 8, z: -134.3 },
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
  let length = sight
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
  return d < 1.06 || (Math.abs(angle(yaw - g.yaw)) < halfCone && d < beamLength(g, yaw))
}

export function jailTarget(w: World, i: number): Point {
  const j = w.jail
  if (!j) return jailTurn(w)
  if (j.carrier === -1) return j.radioUntil ? j.key : intercom
  if (j.carrier !== i) return intercom
  return j.opened ? exitDoor : cellDoor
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
    if (w.jailVisited === w.trip || !s.players.some((a) => a.caught && !a.sentHome && !a.passed)) return
    const gate = jailTurn(w)
    if (p.seat < 0) {
      if (Math.abs(p.x - gate.x) <= 5 && p.z >= gate.z - 9 && p.z <= gate.z + 3)
        return use('jailEnter', 'Break into jail')
      return
    }
    const v = vehicleOf(w, p.seat)
    if (w.parkedFleet?.[vehicleIndex(w, p.seat)] || Math.abs(v.x - gate.x) > 8 || Math.abs(v.z - gate.z) > 9)
      return
    // A human passenger can request the stop when their driver is a bot.
    if (!atWheel(w, p.seat)) {
      const driver = w.people.findIndex((q) => atWheel(w, q.seat) && vehicleOf(w, q.seat) === v)
      if (s.players[driver]?.online) return
    } else if (Math.abs(v.speed) > 1.5) return
    return use('jailEnter', 'Break into jail')
  }
  if (!j.rearm && dist(p, intercom) < 1.85) return use('jailRadio', 'Page guards', intercom)
  if (j.radioUntil && j.carrier < 0 && dist(p, j.key) < 1.85) return use('jailKey', 'Take cell key', j.key)
  if (!j.opened && j.carrier === i && dist(p, cellDoor) < 1.85)
    return use('jailOpen', 'Unlock cell', cellDoor)
  if (dist(p, exitDoor) < 1.85) {
    if (j.opened && j.carrier === i && j.prisoners.every((n) => dist(w.people[n], exitDoor) < 3.2))
      return use('jailExit', 'Get everyone out', exitDoor)
    if (!j.opened && j.leader === i && j.rearm) return use('jailAbort', 'Abort rescue', exitDoor)
  }
}
