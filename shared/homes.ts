import type { Bedroom } from './bedrooms.ts'
import { type Point, type Driver } from './sim.ts'

// Coordinates are relative to each house. The same openings drive movement,
// the 3D walls and the overhead map. Addresses stay put across new nights.
export const homes = [
  { address: '14 Gull Lane', x: 118, z: 360, front: -2.2, arch: -0.9, door: 1.45, side: 1 },
  { address: '8 Birch Hill', x: 267, z: 409, front: 1.8, arch: 1.85, door: -0.9, side: -1 },
  { address: '26 Anchor Row', x: 442, z: 365, front: 0, arch: -1.7, door: 2.05, side: 1 },
  { address: '3 Beacon Road', x: 624, z: 432, front: -1.5, arch: 1.6, door: -1.6, side: -1 },
  { address: '17 Spruce Way', x: 783, z: 373, front: 2.35, arch: -0.3, door: 0.35, side: 1 },
  { address: '9 Tidal Court', x: 966, z: 445, front: 0.75, arch: 0.25, door: -2.15, side: -1 },
] as const
export type Home = (typeof homes)[number]
// Optional additions keep saved nights from before the remodel playable.
export type HousePet = {
  ears: number
  stay: number
  called?: boolean
  settled?: boolean
}
export const pets = [
  { name: 'Biscuit', dog: true, coat: 0xab693e },
  { name: 'Earl', dog: false, coat: 0x879098 },
  { name: 'Moose', dog: true, coat: 0x574039 },
  { name: 'Nacho', dog: false, coat: 0xd9803e },
  { name: 'Fig', dog: true, coat: 0xcda568 },
  { name: 'Toast', dog: false, coat: 0x464151 },
] as const
export const sofa = { x: 4.61, z: -20.02 }
export const petPause = 1.35
export function nearPet(p: Point, h: Home) {
  return (
    p.z > h.z + archZ &&
    p.z < h.z + doorZ &&
    Math.hypot(p.x - h.x - h.side * sofa.x, p.z - h.z - sofa.z) < 3.1
  )
}
export type HomeState = {
  screen?: -1 | 1
  pet?: HousePet
  impairment?: number
  movingFor?: number
  hushTime?: number
  frontOpen: number
  bedroomOpen: number
  train: number
  steps: number
  tuck: number
  listenAt: 2 | 4
  hush: number
}
export const frontZ = -28.3,
  archZ = -22.5,
  doorZ = -17.65
export const doorWidth = 2.04,
  archWidth = 3.4,
  wall = 5.6
export const screenWidth = 1.12
export function archPassage(h: Home, s?: HomeState) {
  return s?.screen
    ? { x: h.arch - (s.screen * screenWidth) / 2, width: archWidth - screenWidth }
    : { x: h.arch, width: archWidth }
}
export const runner = { x: 0, z: -12.7, width: 5.6, depth: 2.72 }
export const frontRunner = { z: -25.5, width: 2.38, depth: 4.2 }
export const doorTask = (i: number) => i === 0 || i === 3
export function homePoint(h: Home, x: number, z: number) {
  return { x: h.x + x, z: h.z + z }
}
export function onRug(p: Point, h: Home) {
  const x = p.x - h.x,
    z = p.z - h.z
  return (
    (Math.abs(z - frontRunner.z) < frontRunner.depth / 2 && Math.abs(x - h.front) < frontRunner.width / 2) ||
    (Math.abs(z - runner.z) < runner.depth / 2 && Math.abs(x) < runner.width / 2)
  )
}

// Interaction spots sit just off the edge of the furniture, so visitors
// can stop at an item and turn toward the next door without walking through it.
export function standOffset(h: Home, j: number) {
  return (j === 1 ? Math.sign(h.front) || h.side : h.side) * 0.72
}
function canStep(x: number, z: number, h: Home, r: Bedroom) {
  const state = r.home!
  if (Math.abs(x) > wall - 0.4 || z < -35.15 || z > -11.56) return false
  if (z < frontZ) {
    if (Math.abs(x - h.front) > 2.53) return false
    if (Math.abs(z - frontZ + 0.986) < 0.56 && Math.abs(Math.abs(x - h.front) - 1.46) < 0.49) return false
    if (Math.abs(z + 33.16) < 0.54 && Math.abs(x - h.front - 2.17 * h.side) < 0.44) return false
  }
  if (Math.abs(z - frontZ) < 0.34 && (state.frontOpen < 0.9 || Math.abs(x - h.front) > doorWidth / 2 - 0.3))
    return false
  if (Math.abs(z - doorZ) < 0.34 && (state.bedroomOpen < 0.9 || Math.abs(x - h.door) > doorWidth / 2 - 0.3))
    return false
  if (Math.abs(z - archZ) < 0.35) {
    const gap = archPassage(h, state)
    if (Math.abs(x - gap.x) > gap.width / 2 - 0.3) return false
  }
  // Leave room for the opened leaves and the side furniture.
  if (z > frontZ && z < frontZ + doorWidth && Math.abs(x - (h.front - h.side)) < 0.26) return false
  if (z > doorZ && z < doorZ + doorWidth && Math.abs(x - (h.door - h.side)) < 0.26) return false
  if (z > frontZ && z < doorZ && Math.abs(x) > 4.08) return false
  if (Math.abs(x + h.side * 3) < 1.11 && Math.abs(z + 14.49) < 0.82) return false
  for (const j of [1, 2, 4]) {
    const task = r.tasks[j]
    if (
      task.kind !== 'shoes' &&
      Math.abs(z + h.z - task.z - 0.16) < 0.48 &&
      Math.abs(x + h.x - task.x - standOffset(h, j)) < 0.62
    )
      return false
  }
  return true
}

export function walkHome(
  p: Driver,
  h: Home,
  room: Bedroom,
  go: number,
  right: number,
  tiptoe: boolean,
  dt: number,
) {
  const startX = p.x,
    startZ = p.z
  const f = (dt * (tiptoe ? 1.42 : 3.52)) / Math.max(1, Math.hypot(go, right))
  const dx = f * (Math.sin(p.yaw) * go + Math.cos(p.yaw) * right)
  const dz = f * (-Math.cos(p.yaw) * go + Math.sin(p.yaw) * right)
  // Substeps also keep a delayed tick from stepping through a thin door.
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12))
  for (let k = 0; k < steps; k++) {
    if (canStep(p.x + dx / steps - h.x, p.z - h.z, h, room)) p.x += dx / steps
    if (canStep(p.x - h.x, p.z + dz / steps - h.z, h, room)) p.z += dz / steps
  }
  p.speed = dt > 0 ? Math.hypot(p.x - startX, p.z - startZ) / dt : 0
}

// Normal routes use the next opening. A replacement bot may inherit an
// awkward spot, e.g. behind the door or the cot. In that case search the
// current room and aim for the furthest visible point on a walkable path.
export function homeWaypoint(h: Home, p: Point, target: Point, r: Bedroom) {
  const z = p.z - h.z,
    x = p.x - h.x,
    end = target.z - h.z
  let aim = target
  const portals = [
    [h.front, frontZ],
    [archPassage(h, r.home).x, archZ],
    [h.door, doorZ],
  ]
  if (end < z) portals.reverse()
  for (const [mid, cross] of portals) {
    if (end > cross && z < cross + 0.38) {
      aim = homePoint(h, mid, cross + 1.04)
      break
    }
    if (end < cross - 0.4 && z > cross - 0.38) {
      aim = homePoint(h, mid, cross - 1.04)
      break
    }
  }
  const visible = (u: number, v: number, tx: number, tz: number) => {
    const steps = Math.ceil(Math.hypot(tx - u, tz - v) / 0.145)
    for (let j = 1; j <= steps; j++)
      if (!canStep(u + ((tx - u) * j) / steps, v + ((tz - v) * j) / steps, h, r)) return false
    return true
  }
  const tx = aim.x - h.x,
    tz = Math.min(-11.72, aim.z - h.z)
  if (visible(x, z, tx, tz) || r.cooldown > 0) return aim
  const queue = [{ x, z, dx: 0, dz: 0, from: -1 }],
    seen = new Set([0])
  for (let j = 0; j < queue.length && j < 700; j++) {
    const a = queue[j]
    if (visible(a.x, a.z, tx, tz)) {
      let via = a
      while (via.from > 0 && !visible(x, z, via.x, via.z)) via = queue[via.from]
      return homePoint(h, via.x, via.z)
    }
    for (const [mx, mz] of [
      [0, 1],
      [1, 0],
      [-1, 0],
      [0, -1],
    ]) {
      const dx = a.dx + mx,
        dz = a.dz + mz,
        key = dx + dz * 100
      if (seen.has(key)) continue
      seen.add(key)
      const u = x + dx * 0.42,
        v = z + dz * 0.42
      if (canStep(u, v, h, r)) queue.push({ x: u, z: v, dx, dz, from: j })
    }
  }
  return aim
}
