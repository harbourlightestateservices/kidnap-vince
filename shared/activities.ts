import { berth, offshore } from './boat.ts'
import { eye, stopX, visible, type Action, type Driver, type World } from './sim.ts'
import { beamMode, floorWalls, type BlasterMode } from './signal.ts'
import { firstContact, laneRadius, pinPosition, pinRadius, pinValue, releaseHeight } from './timber.ts'
import { active, type RoomState } from './data.ts'
import { intox } from './buzz.ts'

export const axeCount = 9
export const recipeLength = 5
export const recipes: Record<number, string[]> = {
  1: ['Espresso', 'Second shot', 'Steamed milk', 'Foam', 'Caramel'],
  3: ['Blanch', 'Shake basket', 'Turn chips', 'Crisp', 'Drain'],
  5: ['Vanilla', 'Blueberry', 'Vanilla', 'Blueberry', 'Cherry'],
}
export const baskets = ['Jam', 'Plain', 'Butter']
export const snackMargin = (p: Driver, now: number) =>
  ((p.boostUntil || 0) > now ? 0.18 : 0.125) * (1 - 0.63 * intox(p))

export function activityAction(w: World, i: number): Action | undefined {
  const p = w.people[i]
  const direct = (id: string, label: string) => ({ id, label, x: p.x, y: 1, z: p.z, range: 0 })
  switch (w.stop) {
    case 2:
      return direct('fire', 'Tag')
    case 4:
      return p.tries < axeCount ? direct('throw', 'Throw axe') : undefined
    case 6:
      return p.carry === 6 ? direct('cast', p.work ? 'Hold to reel' : 'Cast line') : undefined
    case 8:
      if (p.finish) return
      if (p.saddle?.locked) return direct('brace', p.saddle.recovering ? 'Recovering…' : 'Release grip')
      return direct('brace', p.saddle?.gripping ? 'Gripping' : 'Hold grip')
  }
  if (p.tries < recipeLength)
    return direct('prepare', ['', 'Hold to pour', '', 'Lift', '', 'Drop scoop', '', 'Plain'][w.stop])
}

export const laserCountdown = 3000
export const laserWidth = 36,
  laserBack = 11
export function laserSpawn(origin: number, i: number) {
  const [dx, z] = [
    [-14, -20],
    [14, 7],
    [14, -20],
    [-14, 7],
    [-16, -6.5],
    [16, -6.5],
  ][i]
  // Look down a clear aisle without pre-aiming at another player's vest.
  const inward = dx < 0 ? 1 : -1
  const farEnd = i === 4 || z < -6.5
  const yaw = Math.atan2(inward * (i >= 4 ? 0.035 : 0.095), farEnd ? -1 : 1)
  return { x: origin + dx, z, yaw, pitch: -0.03 }
}

export interface LaserTrace {
  x: number
  y: number
  z: number
  target: number
  kind: 'wall' | 'cover' | 'hit' | 'shield' | 'drone'
  correction?: 'left' | 'right' | 'higher' | 'lower'
  mode?: BlasterMode
}
export const laserCooldown = (p: Driver, mode?: BlasterMode) =>
  (mode === 'rapid' ? 235 : mode === 'focus' ? 510 : 350) + 520 * intox(p)
export function laserSolo(w: World, s: RoomState) {
  let count = 0
  for (let i = 0; i < s.players.length; i++)
    if (active(s.players[i]) && w.people[i].inside && ++count > 1) return false
  return count === 1
}

// A single survivor can still shoot for points. Keep the practice drone in
// the open side aisle where everyone spawns. A tag sends it to a new lane.
export function tagDrone(w: World, i: number, now: number) {
  const p = w.people[i],
    t = (now - w.goal) / 1000
  const lane = stopX(w.trip)
  const side = i === 0 || i === 3 || i === 4 ? -1 : 1
  const k = (p.work + (i === 4 ? 1 : i === 5 ? 2 : 0)) % 4
  // The opening flight stays level enough to practise the controls. Once
  // the player has landed several tags the drone climbs and cuts more often.
  const level = Math.min(3, Math.floor(p.work / 3))
  const flight = t * (1 + level * 0.15)
  return {
    x: lane + side * (14.95 + 1.08 * Math.sin(flight * 1.26 + p.work)),
    y: 1.57 + (0.48 + level * 0.09) * Math.sin(flight * 2.06),
    z: [-9.2, 3.6, -16.1, -2.9][k] + Math.sin(flight * 1.62) * 1.4,
  }
}

// Cast a single ray against the rendered barricades, then the player bodies.
// The movement collision hull includes shoulder clearance and is deliberately
// wider than these physical faces. A shield absorbs a shot before it can tag
// another player behind its owner.
export function laserTrace(
  w: World,
  s: RoomState,
  i: number,
  now: number,
  aim: Pick<Driver, 'yaw' | 'pitch'> = w.people[i],
): LaserTrace {
  const p = w.people[i],
    origin = stopX(w.trip)
  const x = p.x - origin,
    y = eye(p, i),
    z = p.z
  const side = Math.sin(aim.yaw),
    forward = -Math.cos(aim.yaw),
    flat = Math.cos(aim.pitch)
  const dx = side * flat || 1e-12,
    dy = Math.sin(aim.pitch) || 1e-12,
    dz = forward * flat || 1e-12
  let length = Math.min(
    52,
    ((dx > 0 ? 17.83 : -17.83) - x) / dx,
    ((dy > 0 ? 5.17 : 0.156) - y) / dy,
    ((dz > 0 ? 10.76 : -24.24) - z) / dz,
  )
  let kind: LaserTrace['kind'] = 'wall',
    target = -1
  let margin = 0.62,
    correction: LaserTrace['correction']
  const mode = beamMode(w, p, now)
  for (const [cx, cz] of floorWalls(w.signal)) {
    const a = (cx - 1.36 - x) / dx,
      b = (cx + 1.36 - x) / dx
    const d = (cz - 0.7 - z) / dz,
      e = (cz + 0.7 - z) / dz
    const foot = (0.15 - y) / dy,
      top = (2.5 - y) / dy
    const enter = Math.max(0, Math.min(a, b), Math.min(d, e), Math.min(foot, top))
    if (enter > Math.min(Math.max(a, b), Math.max(d, e), Math.max(foot, top), length)) continue
    kind = 'cover'
    length = enter
  }
  if (laserSolo(w, s)) {
    const q = tagDrone(w, i, now)
    const t = (q.x - p.x) * dx + (q.y - y) * dy + (q.z - z) * dz
    const radius = mode === 'rapid' ? 0.51 : mode === 'focus' ? 0.91 : 0.62
    const offset = Math.hypot(q.x - p.x - t * dx, q.y - y - t * dy, q.z - z - t * dz)
    if (t > 0 && t < length && offset < radius && (offset < 0.4 || visible(p, q, origin, w.signal))) {
      length = t
      kind = 'drone'
    }
  } else
    for (let j = 0; j < w.people.length; j++) {
      const q = w.people[j]
      if (i === j || !q.inside || !active(s.players[j])) continue
      const along = (q.x - p.x) * side + (q.z - z) * forward
      const distance = along / flat
      if (along <= 0 || distance >= length) continue
      const across = (q.z - z) * side - (q.x - p.x) * forward
      const height = y + distance * dy
      const top = eye(q, j) + 0.23,
        bottom = (q.lift ?? 0) + 0.34,
        extra = mode === 'focus' ? Math.min(0.72, along * 0.042)
          : mode === 'rapid' ? Math.min(0.2, along * 0.008) : Math.min(0.5, along * 0.021),
        wide = Math.abs(across) - (0.46 + extra),
        high = Math.max(bottom - height, height - top)
      if (wide > 0 || high > 0) {
        // Only coach actual near misses against an exposed target. A
        // silhouette behind a wall or a shield must not reveal its position.
        const miss = Math.hypot(Math.max(0, wide), Math.max(0, high))
        if (miss < margin && q.extra <= now && visible(p, q, origin, w.signal)) {
          margin = miss
          correction = wide > high ? (across > 0 ? 'right' : 'left') : height > top ? 'lower' : 'higher'
        }
        continue
      }
      // Aim assistance can catch a runner in the open, never one whose
      // whole vest is behind cover while the ray slips past an edge.
      if (Math.abs(across) > 0.4 && !visible(p, q, origin, w.signal)) continue
      target = j
      length = distance
      kind = q.extra > now ? 'shield' : 'hit'
    }
  const round = (v: number) => Math.round(v * 1000) / 1000
  const trace: LaserTrace = {
    kind,
    target,
    x: round(p.x + dx * length),
    y: round(y + dy * length),
    z: round(z + dz * length),
  }
  if (mode) trace.mode = mode
  if (correction && kind === 'wall') trace.correction = correction
  return trace
}

export function targetHeight(tries: number, seconds: number) {
  if (tries < 3) return 1.65 + [0, 0.42, -0.42][tries]
  const final = tries >= 6
  return 1.65 + (final ? 0.68 : 0.46) * Math.sin(seconds * (final ? 2.65 : 1.62) + tries)
}

export const targetZ = -8.11
export const throwZ = -18
// Looking down the row or back at the entrance is a camera move. Restore
// the lane on the first press instead of using up one of the nine axes.
export const facingBoard = (yaw: number) => -Math.cos(yaw) > 0.35
export const axeViewOffset = 0.16
const throwSpeed = 14
export type AxeThrow = {
  startX?: number
  startZ?: number
  endZ?: number
  pin?: number // distance from a struck pin, for the accuracy tiebreak
  dx: number
  dy: number
  height: number
  flight: number
  landing: number
  points: number
}

// The reticle and the authoritative throw intersect the same plane. All times
// here are seconds since the round began, so the shot survives a paused clock.
export function axeImpact(p: Pick<Driver, 'x' | 'z' | 'pitch' | 'yaw' | 'axeStep'>, lane: number) {
  const range = targetZ - p.z,
    speed = throwSpeed * Math.cos(p.pitch),
    vx = Math.sin(p.yaw) * speed + (p.axeStep?.x ?? 0),
    vy = throwSpeed * Math.sin(p.pitch),
    vz = -Math.cos(p.yaw) * speed + (p.axeStep?.z ?? 0)
  const { flight, forward } = firstContact(p.x - lane, range, vx, vy, vz)
  const dx = p.x + vx * flight - lane
  const height = releaseHeight + vy * flight - 4.9 * flight ** 2
  return { dx, height, flight, forward, endZ: forward ? targetZ : p.z + vz * flight }
}

/** Low ballistic arc from a marked throwing line to the target plane. */
export function axePitch(height: number, distance = targetZ - throwZ) {
  const v2 = throwSpeed ** 2
  const discriminant = v2 ** 2 - 9.8 * (9.8 * distance ** 2 + 2 * (height - releaseHeight) * v2)
  return Math.atan2(v2 - Math.sqrt(Math.max(0, discriminant)), 9.8 * distance)
}

/** Preview and score the same contact. The board keeps moving while the axe flies. */
export function axePreview(
  p: Pick<Driver, 'x' | 'z' | 'pitch' | 'yaw' | 'tries' | 'axeStep' | 'axePattern'>,
  lane: number,
  seconds: number,
): AxeThrow {
  const { dx, height, flight, forward, endZ } = axeImpact(p, lane)
  const landing = seconds + flight
  const dy = height - targetHeight(p.tries, landing)
  const radius = Math.hypot(dx, dy)
  const base = forward && radius < 1.04 ? 10 - 2 * Math.floor(radius / 0.208) : 0
  const shot: AxeThrow = {
    startX: p.x - lane,
    startZ: p.z,
    dx,
    dy,
    height,
    flight,
    landing,
    points: base * (p.tries >= 6 ? 2 : 1),
  }
  if (!forward) shot.endZ = endZ
  const pin = pinPosition(p.tries, landing, p.axePattern)
  if (pin && base) {
    const error = Math.hypot(dx - pin.x, dy - pin.y)
    if (error <= pinRadius) {
      shot.pin = error
      shot.points = pinValue * (p.tries >= 6 ? 2 : 1)
    }
  }
  return shot
}

export const axeCorrection = ({ dx, dy }: AxeThrow) =>
  Math.abs(dx) >= laneRadius - 1e-6 || Math.abs(dx) > Math.abs(dy)
    ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'lower' : 'higher'

export function boardHeight(p: Driver, seconds: number) {
  const last = p.throws?.at(-1)
  if (!last) return targetHeight(p.tries, seconds)
  const blend = p.tries === axeCount ? 0 : Math.min(1, Math.max(0, (seconds - last.landing - 0.12) / 0.36))
  const current = targetHeight(p.tries - 1, seconds)
  return current + (targetHeight(p.tries, seconds) - current) * blend
}

export const sailingMs = 8000
// Even the quickest shoal bite (1.34 s) and shortest reel (over 1.7 s)
// need more than three seconds. Hooked fish still count until lines-in.
export const stowMs = 3000
export const dockZ = berth
export function voyage(w: World, now: number) {
  const remaining = w.limit - now
  const elapsed = now - w.goal
  const underway = w.step === 'activity' && w.stop === 6 && !!w.goal
  const fraction = underway ? Math.max(0, Math.min(1, Math.min(elapsed, remaining) / sailingMs)) : 0
  const distance = (offshore - dockZ) * fraction ** 2 * (3 - 2 * fraction)
  const lineMs = Math.max(0, remaining - sailingMs)
  const fishing = underway && elapsed >= sailingMs && lineMs > 0
  return {
    z: w.raid?.pursuit?.kind === 'sea' ? w.raid.pursuit.anchor : dockZ + distance,
    distance,
    returning: underway && remaining <= sailingMs,
    fishing,
    lineMs,
    casting: fishing && lineMs > stowMs,
    wake: 4 * fraction * (1 - fraction),
  }
}

export const castDistance = (pitch: number) => Math.min(15, Math.max(3.6, 11 + 14 * pitch))
export const species = (range: number) => (range < 7 ? 'Mackerel' : range < 12 ? 'Cod' : 'Halibut')
export const reelLength = (range: number) => 1.8 + range * 0.075
export const fallLimit = 1
export const remountMs = 2600
export type Saddle = {
  gripping: boolean
  locked: boolean
  recovering?: boolean
  side: number
  since: number
  longest: number
  posture?: number
  intent?: number
  centred?: number
  beat?: number
  chain?: number
  clean?: number
  caught?: boolean
}

// A positive pitch calls for weight towards the horns. Each lunge eases
// into the next, getting closer together as the motor winds up.
export function bullShift(seconds: number, since = 0) {
  const t = Math.max(0, seconds - 4.08)
  const beat = t * 0.22 + t * t * 0.0017
  const strength = Math.sin(Math.PI * beat) ** 2
  const remount = Math.min(1, Math.max(0, (seconds - since - 0.64) / 1.1))
  return (Math.floor(beat) % 2 ? -1 : 1) * strength * remount
}

// Time and the start of the current streak are both relative to the round.
// The first tilt demonstrates the controls before the regular kicks begin.
export function bullPush(seconds: number, since = 0) {
  if (seconds < 4.08) return 0.425 * Math.sin((seconds * Math.PI) / 4.08)
  const level = Math.min(2, Math.floor(seconds / 20))
  const remount = since > 0 ? Math.min(1, 0.36 + Math.max(0, seconds - since) / 0.9) : 1
  const t = seconds - 4.08
  const sway = Math.sin(t * 1.76) + 0.58 * Math.sin(t * 3.27)
  const twist = level >= 1 ? 0.14 * Math.cos(t * 5.3) : 0
  const kick = level === 2 ? 0.245 * Math.sin(t * 2.155) * Math.cos(seconds * 6.49) : 0
  return (sway + twist + kick) * (0.96 + level * 0.29 + seconds * 0.008) * remount
}
