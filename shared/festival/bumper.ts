import type { Competition, Entrant, Match } from './index.ts'
import { crewRoles } from '../crew-roles.ts'

// Bumper Basin runs in metres and seconds. x points to the right of the arena
// and z points towards the water. Yaw 0 faces the marquee at negative z.
export type Point = { x: number; z: number }
export const basins = ['Grandstand', 'Carousel', 'Pistons'] as const
type Basin = 0 | 1 | 2
export interface BumperKart extends Point {
  vx: number
  vz: number
  yaw: number
  wheel?: number
  /** Angular velocity left by friction between the rubber skirts. */
  spin?: number
  hp: number
  hits: number
  kos: number
  /** Times are in milliseconds on the pausable event clock. */
  turbo: number
  ready: number
  brace?: number
  slide?: number
  hurt?: number
  scored?: number
  outAt?: number
}
export type BumpEffect = 'ram' | 'out' | 'clash' | 'shield' | 'tide' | 'charge' | 'spring' | 'block'
export interface BumpEvent extends Point {
  id: number
  at: number
  kind: BumpEffect
  perfect?: boolean
  /** Attacker is -1 for the tide and -2 for the arena hardware. */
  from: number
  to: number
}
type Brain = { to: number; rethink: number; x: number; z: number; reverse?: boolean; crowded?: number }
type Engine = {
  /** One bit per unordered pair. Contact stays latched until a visible gap. */
  touch: number
  pair: number[]
  driving: number[]
  bounced: number[]
  brain: Brain[]
}
export interface BumperState {
  cars: BumperKart[]
  layout?: Basin
  /** First out goes first. Results reverse this list. */
  out: number[]
  phase: number
  seed: number
  field: number
  wave: number
  pads: number[]
  events: BumpEvent[]
  serial: number
  winner: number
  finish: number
  engine?: Engine
}
export const hull = 1.065
export const lives = 3
export const shieldMs = 1620
export const boostMs = 540
export const slideMs = 358
export const braceWindow = 440
const perfectWindow = 165
export const pulseMs = 4750
export const victoryMs = 1830
const stun = 275
const TAU = Math.PI * 2
const clamp = (n: number, l = 0, h = 1) => Math.max(l, Math.min(h, n))
const short = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const sq = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2
const speed = (q: BumperKart) => Math.hypot(q.vx, q.vz)
export const protectedAt = (q: BumperKart, t: number) => q.hurt !== undefined && t - q.hurt < shieldMs
export const stunned = (q: BumperKart, t: number) => q.hurt !== undefined && t - q.hurt < stun
export const boosting = (q: BumperKart, t: number) => q.turbo > 0 && t >= 0 && q.turbo > t
export const bracing = (q: BumperKart, t: number) => q.brace !== undefined && q.brace > t && t >= 0
export const sliding = (q: BumperKart, t: number) => q.slide !== undefined && q.slide > t && t >= 0
const alignment = (q: BumperKart, nx: number, nz: number) => Math.sin(q.yaw) * nx - Math.cos(q.yaw) * nz
const canBlock = (q: BumperKart, nx: number, nz: number) => alignment(q, nx, nz) >= 0.48

// A driver can only block with their nose. The cockpit can also warn
// about a side or rear approach that requires an evasive turn instead.
type Threat = { seat: number; ms: number; bearing: 'front' | 'left' | 'right' | 'rear' }
export function incoming(d: BumperState, i: number, t: number, allSides = false) {
  const q = d.cars[i]
  if (!q?.hp || t < 0 || d.finish || protectedAt(q, t)) return
  let first: Threat | undefined
  for (let seat = 0; seat < d.cars.length; seat++) {
    const other = d.cars[seat]
    if (seat === i || !other.hp || protectedAt(other, t) || bracing(other, t) || sliding(other, t)) continue
    const x = other.x - q.x,
      z = other.z - q.z,
      vx = other.vx - q.vx,
      vz = other.vz - q.vz
    const a = vx * vx + vz * vz,
      b = x * vx + z * vz
    if (b >= 0 || a < 2.72 ** 2) continue
    const disc = b * b - a * (x * x + z * z - (2 * hull) ** 2)
    if (disc < 0) continue
    const seconds = (-b - Math.sqrt(disc)) / a
    if (seconds < 0 || seconds > 0.62 || (first && seconds * 1000 >= first.ms)) continue
    const nx = (x + vx * seconds) / (2 * hull),
      nz = (z + vz * seconds) / (2 * hull)
    if ((!allSides && !canBlock(q, nx, nz)) || -(vx * nx + vz * nz) < 2.72 ||
        alignment(other, -nx, -nz) < 0.64 || -(other.vx * nx + other.vz * nz) < 2.86)
      continue
    const right = nx * Math.cos(q.yaw) + nz * Math.sin(q.yaw)
    const bearing = canBlock(q, nx, nz) ? 'front' : alignment(q, nx, nz) < -0.7 ? 'rear' : right > 0 ? 'right' : 'left'
    first = { seat, ms: seconds * 1000, bearing }
  }
  return first
}
export const waveAt = (n: number) => 43000 + n * pulseMs
export const tideStarts = waveAt(0) - pulseMs
export function radius(d: BumperState, t: number) {
  if (d.finish) t = Math.min(t, d.finish - victoryMs)
  const begin = d.field <= 3 ? 9.25 : 11.35
  return begin - (begin - 6.1) * clamp((t - 19000) / 44500)
}
export function island(d: BumperState) {
  const step = d.layout === 1 ? -2.18 : d.layout === 2 ? 2.88 : 2.398
  const a = d.phase + d.wave * step,
    offset = 1.45 + Math.min(1, d.wave * 0.17)
  return { x: offset * Math.sin(a), z: -offset * Math.cos(a), r: Math.max(0.73, 4.45 - 0.769 * d.wave) }
}
// Start the carousel after the launch, accelerating over one second.
// Charger lanes rotate with it so they always clear both adjacent posts.
const motionAge = (t: number) => Math.max(0, (t - 3500) / 1000)
const orbit = (s: number) => 0.2 * (s < 1 ? 0.5 * s * s : s - 0.5)
export const postsDown = 35500
export function post(d: BumperState, i: number, t: number) {
  if (d.finish) t = Math.min(t, d.finish - victoryMs)
  const s = motionAge(t)
  const a = d.phase + (i * TAU) / 3 + 0.455 + (d.layout === 1 ? orbit(s) : 0)
  const base = d.field <= 3 ? 4.55 : 5.72
  const r = base + (d.layout === 2 ? 0.77 * (Math.cos(s * 0.91) - 1) : 0)
  const radial = d.layout === 2 ? -0.77 * 0.91 * Math.sin(s * 0.91) : 0
  const side = d.layout === 1 ? r * 0.2 * Math.min(1, s) : 0
  const x = Math.sin(a), z = -Math.cos(a)
  return {
    x: r * x, z: r * z, r: 0.783 * clamp((postsDown - t) / 2200),
    vx: radial * x - side * z, vz: radial * z + side * x,
  }
}
export function pad(d: BumperState, i: number, t: number) {
  if (d.finish) t = Math.min(t, d.finish - victoryMs)
  const a = d.phase + ((i + 0.5) * TAU) / 3 + 0.455 + (d.layout === 1 ? orbit(motionAge(t)) : 0),
    r = radius(d, t) * 0.612
  return { x: r * Math.sin(a), z: -r * Math.cos(a) }
}
export function living(d: BumperState, active: number[]) {
  return active.filter((i) => d.cars[i].hp > 0)
}
export function refuge(d: BumperState, alive: number[]) {
  const spot = island(d)
  // The closest survivor is always safe, even when nobody made it inside
  // the painted circle. Sort the farthest first for simultaneous knockouts.
  const far = alive
    .slice()
    .sort(
      (i, j) =>
        sq(d.cars[j], spot) - sq(d.cars[i], spot) ||
        d.cars[i].hits - d.cars[j].hits ||
        ((j + 6 - d.seed) % 6) - ((i + 6 - d.seed) % 6),
    )
  const safe = far.at(-1)
  return { spot, safe, danger: far.filter((i) => i !== safe && sq(d.cars[i], spot) > spot.r ** 2) }
}
export function podium(d: BumperState, active: number[]) {
  const alive = living(d, active).sort((i, j) => {
    const a = d.cars[i],
      b = d.cars[j]
    return b.hp - a.hp || b.hits - a.hits || b.kos - a.kos || ((i + 6 - d.seed) % 6) - ((j + 6 - d.seed) % 6)
  })
  const gone = active.filter((i) => !d.cars[i].hp).sort((i, j) => d.out.indexOf(j) - d.out.indexOf(i))
  return [...alive, ...gone]
}
function engine(m: Match): Engine {
  return {
    touch: 0,
    pair: Array(15).fill(0),
    driving: Array(6).fill(-1e4),
    bounced: Array(6).fill(-1e4),
    brain: m.people.map(() => ({ to: -1, rethink: 0, x: 0, z: 0 })),
  }
}
function event(
  d: BumperState,
  at: number,
  kind: BumpEffect,
  from: number,
  to: number,
  atPos: Point,
  perfect?: boolean,
) {
  d.events.push({
    id: ++d.serial,
    at: Math.round(at),
    kind,
    perfect,
    from,
    to,
    x: Math.round(atPos.x * 100) / 100,
    z: Math.round(atPos.z * 100) / 100,
  })
  if (d.events.length > 8) d.events.shift()
}
function damage(d: BumperState, t: number, to: number, from: number, point: Point) {
  const q = d.cars[to]
  if (!q.hp || protectedAt(q, t)) return
  q.hp--
  q.hurt = t
  q.turbo = 0
  delete q.brace
  delete q.slide
  if (from >= 0) {
    const attacker = d.cars[from]
    attacker.hits++
    attacker.scored = t
    if (!q.hp) attacker.kos++
  }
  if (!q.hp) {
    d.out.push(to)
    q.outAt = t
    q.vx = q.vz = 0
  }
  event(d, t, !q.hp ? 'out' : from < 0 ? 'tide' : 'ram', from, to, point)
}

export const recharge = (p: Pick<Entrant, 'edge' | 'impairment'>) =>
  Math.round(3640 - 315 * p.edge + 190 * p.impairment)
function boost(d: BumperState, t: number, p: Entrant) {
  const q = d.cars[p.i]
  if (!p.active || p.locked || !q.hp || q.ready > t || d.finish || stunned(q, t)) return
  const v = 12.48 + 0.45 * p.edge - 0.42 * p.impairment
  delete q.slide
  q.vx = v * Math.sin(q.yaw)
  q.vz = -v * Math.cos(q.yaw)
  q.turbo = t + boostMs
  q.ready = t + recharge(p)
  d.engine!.driving[p.i] = t
}

// The battery powers either a boost or a short front brace. A perfect
// deflection feeds the charge straight back for an immediate counter.
function brace(d: BumperState, t: number, p: Entrant) {
  const q = d.cars[p.i]
  if (!p.active || p.locked || !q.hp || q.ready > t || d.finish || protectedAt(q, t)) return
  q.brace = t + braceWindow
  delete q.slide
  q.ready = t + 1930
  d.engine!.driving[p.i] = -1e4
}

// One chassis, steering lock, throttle response and boost vector for
// everyone. Bots plan intercepts, but have to steer into them first.
function wheelDrive(d: BumperState, p: Entrant, t: number, dt: number, aim?: Brain) {
  const q = d.cars[p.i],
    burst = boosting(q, t)
  if (q.brace !== undefined && (p.locked || q.brace <= t)) delete q.brace
  if (q.slide !== undefined && (p.locked || q.slide <= t)) delete q.slide
  if (q.spin) {
    q.yaw = short(q.yaw + q.spin * dt)
    q.spin *= Math.exp(-5.6 * dt)
    if (Math.abs(q.spin) < 0.018) delete q.spin
  }
  if (stunned(q, t) || p.locked) {
    q.wheel = 0
    const drag = Math.exp(-(stunned(q, t) ? 1.5 : 3.77) * dt)
    q.vx *= drag
    q.vz *= drag
    q.x += q.vx * dt
    q.z += q.vz * dt
    return
  }
  const power = aim ? Math.hypot(aim.x, aim.z) : 0
  const turn = aim && power ? short(Math.atan2(aim.x, -aim.z) - q.yaw) : 0
  const axis = clamp(aim ? turn * 2.66 : p.pad.steer, -1, 1)
  const to = Math.sign(axis) * clamp((Math.abs(axis) - 0.072) / 0.928)
  const speedNow = speed(q)
  const steering = (q.wheel ?? 0) + (to - (q.wheel ?? 0)) * (1 - Math.exp(-dt * (to === 0 ? 21 : 14)))
  q.wheel = Math.abs(steering) < 0.001 ? 0 : steering
  const throttle = aim ? (aim.reverse ? -power : power * clamp(Math.cos(turn) + 0.16, 0.03, 1)) : p.pad.go
  const gas = bracing(q, t) ? 0 : clamp(throttle, -1, 1)
  // Brake hard into a corner to break the rear wheels loose. The hull
  // keeps drifting down the old line until throttle, brace or boost.
  // A sliding kart can be hit but the free momentum cannot score a ram.
  if (gas > 0.11 && q.slide !== undefined) delete q.slide
  if (!burst && gas < -0.57 && Math.abs(axis) > 0.63 && q.slide === undefined &&
      q.vx * Math.sin(q.yaw) - q.vz * Math.cos(q.yaw) > 4.23) {
    q.slide = Math.round(t + slideMs)
    d.engine!.driving[p.i] = -1e4
  }
  const grip = 1 - 0.088 * p.impairment + 0.035 * p.edge
  if (sliding(q, t)) {
    q.yaw = short(q.yaw + q.wheel * 5.84 * grip * dt)
    const drag = Math.exp(-1.68 * dt)
    q.vx *= drag
    q.vz *= drag
    q.x += q.vx * dt
    q.z += q.vz * dt
    return
  }
  const turnRate =
    (burst ? 1.69 : 3.19 - 0.64 * clamp(speedNow / 8)) * grip
  q.yaw = short(q.yaw + turnRate * q.wheel * dt)
  const x = Math.sin(q.yaw),
    z = -Math.cos(q.yaw)
  const motion = q.vx * x + q.vz * z
  const side = q.vz * x - q.vx * z
  const top = 7.56 + 0.19 * p.edge - 0.34 * p.impairment
  const push = gas > 0.11
  const wanted = burst ? 11.73 : Math.abs(gas) <= 0.11 ? 0 : gas * top * (push ? 1 : 0.62)
  if (burst || push) d.engine!.driving[p.i] = t
  if (gas < -0.11 && !burst) d.engine!.driving[p.i] = -1e4
  const driveForce = burst ? 25 : motion * wanted < 0 ? 25.3 : 18.7
  const along =
    wanted === 0
      ? motion * Math.exp(-4.11 * dt)
      : motion + clamp(wanted - motion, -driveForce * dt, driveForce * dt)
  const cross = side * Math.exp(-(burst ? 7.95 : 12.45) * dt)
  q.vx = along * x - cross * z
  q.vz = along * z + cross * x
  if (Math.abs(q.vx) + Math.abs(q.vz) < 0.024) q.vx = q.vz = 0
  q.x += q.vx * dt
  q.z += q.vz * dt
}

// Both the outside wall and the spring posts push a kart back onto the
// deck without taking a life. Low-speed pressure settles against the rubber.
function cushion(
  d: BumperState,
  i: number,
  t: number,
  dx: number,
  dz: number,
  push: number,
  spring?: { vx: number; vz: number },
) {
  const q = d.cars[i],
    v = (q.vx - (spring?.vx ?? 0)) * dx + (q.vz - (spring?.vz ?? 0)) * dz
  q.x += dx * push
  q.z += dz * push
  if (v >= 0) return
  const kick = -v * (v > -1.3 ? 1 : spring ? 2.09 : 1.635)
  q.vx += dx * kick
  q.vz += dz * kick
  if (v < -4.47) {
    q.turbo = 0
    delete q.slide
    const e = d.engine!
    if (t - e.bounced[i] > 870) {
      event(d, t, 'spring', -2, i, { x: q.x - dx * hull, z: q.z - dz * hull })
      e.bounced[i] = t
    }
  }
}
function walls(d: BumperState, i: number, t: number, posts: ReturnType<typeof post>[]) {
  const q = d.cars[i],
    max = radius(d, t) - hull
  const distance = Math.hypot(q.x, q.z)
  if (distance > max) cushion(d, i, t, -q.x / distance, -q.z / distance, distance - max)
  for (const p of posts) {
    const x = q.x - p.x,
      z = q.z - p.z,
      r = Math.hypot(x, z)
    if (r < hull + p.r) cushion(d, i, t, r ? x / r : 1, r ? z / r : 0, hull + p.r - r, p)
  }
}
function charge(d: BumperState, i: number, t: number) {
  const q = d.cars[i]
  if (t + 650 >= q.ready || boosting(q, t) || stunned(q, t) || bracing(q, t)) return
  for (let j = 0; j < 3; j++) {
    if (t < d.pads[j]) continue
    const pos = pad(d, j, t)
    if (sq(q, pos) > 1.27 ** 2) continue
    q.ready = t
    d.pads[j] = t + 5350
    event(d, t, 'charge', -2, i, pos)
    return
  }
}

// Only a driven front bumper counts. A ricochet, sideways scrape or a car
// pushed from behind cannot score on its own.
function force(d: BumperState, i: number, t: number, nx: number, nz: number) {
  const q = d.cars[i]
  const v = q.vx * nx + q.vz * nz
  const aim = alignment(q, nx, nz)
  if (aim < 0.64 || v < 2.86 || t - d.engine!.driving[i] > 190 || t - (q.scored ?? -1e4) < 380) return 0
  return v * aim + (boosting(q, t) ? 2.2 : 0)
}
function contact(d: BumperState, i: number, j: number, t: number) {
  const a = d.cars[i],
    b = d.cars[j]
  if (!a.hp || !b.hp) return
  const key = (j * (j - 1)) / 2 + i,
    bit = 1 << key,
    e = d.engine!
  const x = b.x - a.x,
    z = b.z - a.z,
    dist = Math.hypot(x, z)
  if (dist > hull * 2 + 0.526) e.touch &= ~bit
  if (dist >= hull * 2) return
  const nx = dist ? x / dist : 1,
    nz = dist ? z / dist : 0,
    gap = (hull * 2 - dist) * 0.501
  a.x -= nx * gap
  a.z -= nz * gap
  b.x += nx * gap
  b.z += nz * gap
  const fresh = !(e.touch & bit)
  e.touch |= bit
  const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz
  if (closing <= 0.0001) return
  const centre = { x: (a.x + b.x) * 0.5, z: (a.z + b.z) * 0.5 }
  let kick = closing * (closing > 1.7 ? 0.894 : 0.52)
  let throwA = 1,
    throwB = 1
  if (fresh && closing > 2.72) {
    const towardA = force(d, j, t, -nx, -nz),
      towardB = force(d, i, t, nx, nz)
    const shield = protectedAt(a, t) || protectedAt(b, t) || e.pair[key] > t
    const deadHeat = towardA && towardB && Math.abs(towardA - towardB) < 1.49
    if (!shield && !deadHeat && (towardA || towardB)) {
      const from = towardA > towardB ? j : i,
        to = from === i ? j : i
      const defender = d.cars[to],
        sign = to === i ? 1 : -1
      if (bracing(defender, t) && canBlock(defender, nx * sign, nz * sign)) {
        const perfect = defender.brace! - t >= braceWindow - perfectWindow
        delete defender.brace
        defender.ready = t + (perfect ? 0 : 540)
        const bounce = perfect ? 1.95 : 1.65
        throwA = to === i ? 0.27 : bounce
        throwB = to === j ? 0.27 : bounce
        event(d, t, 'block', to, from, centre, perfect)
      } else {
        damage(d, t, to, from, centre)
        e.pair[key] = t + 2370
        kick += 2.15
      }
    } else {
      event(d, t, shield ? 'shield' : 'clash', i, j, centre)
      if (deadHeat) kick += 0.881
    }
    a.turbo = b.turbo = 0
    delete a.slide
    delete b.slide
  }
  // Equal and opposite tangential impulses drain the slip. Since the two
  // contact radii also point opposite ways both chassis spin the same way.
  if (fresh && closing > 1.7) {
    const slip = (a.vz - b.vz) * nx - (a.vx - b.vx) * nz
    const friction = clamp(0.18 * slip, -0.21 * closing, 0.21 * closing)
    if (Math.abs(friction) > 0.02) {
      for (const q of [a, b]) {
        if (!q.hp) continue
        const sign = q === a ? 1 : -1
        q.vx += sign * nz * friction
        q.vz -= sign * nx * friction
        q.spin = clamp((q.spin ?? 0) - friction * 1.1, -2.2, 2.2)
      }
    }
  }
  if (a.hp) {
    a.vx -= nx * kick * throwA
    a.vz -= nz * kick * throwA
  }
  if (b.hp) {
    b.vx += nx * kick * throwB
    b.vz += nz * kick * throwB
  }
}

// AI makes driving decisions at human reaction intervals. It uses the same
// steering, acceleration, bump rules, cooldowns and rescue pads as a player.
function bot(d: BumperState, m: Match, i: number, ids: number[], t: number) {
  const e = d.engine!,
    q = d.cars[i],
    b = e.brain[i],
    level = m.difficulty
  if (t < b.rethink) return b
  const rnd = m.random
  const caution = crewRoles[i].caution
  b.reverse = false
  b.rethink = t + [334, 227, 146][level] + rnd() * 126
  let target: Point = { x: 0, z: 0 }
  const rescue = tideStarts <= t && waveAt(d.wave) - t < [900, 1650, 2410][level] + rnd() * 660 + 325 * caution
  const flank = (i + d.seed) % 2 ? 1 : -1
  // Launch toward the centre before hunting. Give real players time to
  // find the pedals, including when a slow device misses the countdown.
  const launch = [1390, 1090, 820][level] + ((d.seed + i) % 4) * 87
  if (t < launch) {
    b.to = -1
    b.x = Math.sin(q.yaw) * 0.52
    b.z = -Math.cos(q.yaw) * 0.52
    return b
  }
  if (!rescue && level > 0 && t >= Math.max(q.ready, launch + 850)) {
    const threat = incoming(d, i, t)
    if (threat && threat.ms <= braceWindow - 30 && rnd() < 0.185 * level * caution) brace(d, t, m.people[i])
  }
  if (rescue) {
    target = island(d)
    b.to = -1
    b.crowded = undefined
  } else if (protectedAt(q, t) || t - (q.scored ?? -1e4) < 640 + caution * 400) {
    // Neither side can profit from chasing an invulnerable hull.
    // Break into a free lane, prioritizing a live pad when spent.
    let closest = 1e4
    for (let j = 0; j < 3; j++) {
      const pos = pad(d, j, t)
      const dist = sq(q, pos) + (d.pads[j] > t && q.ready > t + 650 ? 90 : 0) +
        ids.reduce((sum, k) => k === i ? sum : sum + Math.max(0, 22 - sq(d.cars[k], pos)) * caution, 0)
      if (dist < closest) {
        closest = dist
        target = pos
      }
    }
    b.to = -1
    b.crowded = undefined
  } else {
    let best = 1e4,
      mark = -1
    for (const j of ids) {
      if (j === i) continue
      const o = d.cars[j],
        distance = Math.sqrt(sq(q, o))
      const crowd = ids.filter((k) => i !== k && m.people[k].bot && e.brain[k].to === j).length
      const score =
        distance + crowd * 1.96 + (protectedAt(o, t) ? 7 : 0) + (j === b.to ? -2.55 : 0) + rnd() * (3 - level)
      if (score < best) {
        best = score
        mark = j
      }
    }
    b.to = mark
    if (mark >= 0) {
      const other = d.cars[mark],
        distance = Math.sqrt(sq(q, other))
      const predict = Math.min(0.52, distance * 0.063) * [0.22, 0.56, 0.854][level]
      const a = Math.atan2(other.x - q.x, q.z - other.z)
      // Two equally matched noses can stay latched, or circle forever
      // just out of reach. Back out under the same steering lock as a
      // player and choose a fresh line. Never reset the contact latch.
      const angle = Math.abs(short(a - q.yaw))
      if (distance < 2.76 || (distance < 4.14 && angle > 0.97)) b.crowded ??= t
      else b.crowded = undefined
      if (b.crowded !== undefined && t - b.crowded > 480 && !boosting(q, t) && !bracing(q, t)) {
        const reverse = a + flank * (0.22 + rnd() * 0.38)
        b.reverse = true
        b.crowded = undefined
        b.rethink = t + 385 + 91 * caution + rnd() * 140
        b.x = Math.sin(reverse) * 0.94
        b.z = -Math.cos(reverse) * 0.94
        return b
      }
      const facing = Math.cos(other.yaw - a) < -0.68 && distance > 5
      const offset = (rnd() - 0.5) * [3.37, 1.93, 0.97][level] + (facing ? flank * (1.03 + 0.39 * level) : 0)
      target = {
        x: other.x + other.vx * predict + Math.cos(a) * offset,
        z: other.z + other.vz * predict + Math.sin(a) * offset,
      }
      if (
        t >= Math.max(q.ready, launch + 850) &&
        !protectedAt(other, t) &&
        !bracing(other, t) &&
        !protectedAt(q, t) &&
        distance > 2.92 &&
        distance < 8.69 &&
        angle < 0.406 &&
        rnd() < [0.132, 0.32, 0.592][level] * (1.42 - 0.32 * caution)
      )
        boost(d, t, m.people[i])
    }
  }
  let dx = target.x - q.x,
    dz = target.z - q.z
  // Steer around a post rather than pushing into it for the whole round.
  if (t < postsDown) {
    for (let j = 0; j < 3; j++) {
      const p = post(d, j, t),
        n = Math.hypot(dx, dz) || 1
      const x = p.x + p.vx * 0.28 - q.x,
        z = p.z + p.vz * 0.28 - q.z
      const ahead = (x * dx + z * dz) / n,
        side = (x * dz - z * dx) / n
      if (ahead > 0.15 && ahead < Math.min(n, 4.6) && Math.abs(side) < hull + p.r + 0.23) {
        const turn = (side >= 0 ? -1 : 1) * (hull + p.r + 0.56)
        dx = x + (turn * dz) / n
        dz = z - (turn * (target.x - q.x)) / n
        break
      }
    }
  }
  const len = Math.hypot(dx, dz)
  const magnitude = rescue ? clamp(len * 1.27) : [0.688, 0.813, 0.968][level]
  b.x = (dx / (len || 1)) * magnitude
  b.z = (dz / (len || 1)) * magnitude
  return b
}
function finish(d: BumperState, i: number, t: number) {
  d.winner = i
  d.finish = t + victoryMs
  const q = d.cars[i]
  if (q) {
    q.vx = q.vz = q.turbo = 0
    delete q.brace
    delete q.slide
    delete q.spin
  }
}
function tick(d: BumperState, m: Match, dt: number) {
  if (!Number.isFinite(dt) || dt <= 0 || !Number.isFinite(m.elapsed) || m.elapsed < 0) return
  const seats = m.people.filter((p) => p.active).map((p) => p.i)
  if (d.out.some((i) => !m.people[i].active)) d.out = d.out.filter((i) => m.people[i].active)
  for (const p of m.people) {
    const q = d.cars[p.i]
    if (p.active || !q.hp) continue
    // A capture is not a scored elimination. Retire the driver's public
    // hull as well, otherwise it can keep triggering a brace forever.
    q.hp = q.vx = q.vz = q.turbo = 0
    delete q.brace
    delete q.slide
  }
  if (d.finish) {
    if (m.people[d.winner]?.active) return m.elapsed >= d.finish
    d.winner = -1
    d.finish = 0
    return true
  }
  if (!seats.length) return true
  d.engine ??= engine(m)
  for (const i of seats) {
    const p = m.people[i]
    const b = d.engine.brain[i]
    if ((!p.bot || p.locked) && b.rethink) {
      b.rethink = 0
      b.to = -1
      b.reverse = false
      b.crowded = undefined
    }
  }
  const n = Math.ceil(dt / 0.0125),
    step = dt / n
  let live = living(d, seats)
  if (!live.length) return true
  if (live.length === 1) {
    finish(d, live[0], m.elapsed)
    return
  }
  for (let k = 1; k <= n; k++) {
    const t = m.elapsed - (n - k) * step * 1000
    const posts = t < postsDown ? [post(d, 0, t), post(d, 1, t), post(d, 2, t)] : []
    for (const i of live) {
      const p = m.people[i]
      if (p.locked) {
        d.cars[i].turbo = 0
        d.engine.driving[i] = -1e4
        wheelDrive(d, p, t, step)
      } else if (p.bot) {
        const steer = bot(d, m, i, live, t)
        wheelDrive(d, p, t, step, steer)
      } else wheelDrive(d, p, t, step)
      walls(d, i, t, posts)
    }
    // Resolve the active circle pairs twice to settle packed groups against
    // the wall. The contact latch prevents a second hit during the same push.
    for (let pass = 0; pass < 2; pass++) {
      for (let a = 0; a < live.length; a++)
        for (let b = a + 1; b < live.length; b++) contact(d, live[a], live[b], t)
      for (const i of live) if (d.cars[i].hp) walls(d, i, t, posts)
    }
    live = living(d, live)
    for (const i of live) charge(d, i, t)
    // High tide never eliminates everyone on a single beat. Once the zone
    // is smaller than a hull only the closest centre can fit. A shield can
    // only have come from losing a life within the preceding two seconds.
    if (t >= waveAt(d.wave) && live.length > 1) {
      const { danger } = refuge(d, live)
      for (const i of danger) damage(d, t, i, -1, d.cars[i])
      d.wave++
      live = living(d, live)
    }
    if (live.length <= 1) {
      finish(d, live[0], t)
      break
    }
  }
  d.events = d.events.filter(
    (f) => m.elapsed - f.at <= 1630 && m.people[f.to].active && (f.from < 0 || m.people[f.from].active),
  )
}
const ordinal = (i: number) => i + (['th', 'st', 'nd', 'rd'][i] ?? 'th')
const rounded = (v: number) => Math.round(v * 1000) / 1000
const bumper: Competition<BumperState> = {
  duration: 92000,
  init(m) {
    const seats = m.people.filter((p) => p.active).map((p) => p.i)
    const d: BumperState = {
      cars: [],
      phase: rounded(m.random() * TAU),
      seed: Math.floor(m.random() * 6),
      layout: Math.floor(m.random() * basins.length) as Basin,
      field: seats.length,
      out: [],
      wave: 0,
      pads: [0, 0, 0],
      events: [],
      serial: 0,
      winner: -1,
      finish: 0,
      engine: engine(m),
    }
    d.cars = m.people.map((p, i) => {
      const a = d.phase + ((seats.indexOf(i) + d.seed) * TAU) / Math.max(1, d.field)
      const r = d.field > 1 ? radius(d, 0) * 0.737 : 0
      return {
        x: Math.sin(a) * r,
        z: -Math.cos(a) * r,
        vx: 0,
        vz: 0,
        yaw: r ? short(a + Math.PI) : Math.PI,
        hp: p.active ? lives : 0,
        hits: 0,
        kos: 0,
        turbo: 0,
        ready: 0,
      }
    })
    return d
  },
  tick,
  act(d, m, i, command) {
    const p = m.people[i]
    if (!p?.active || p.locked || p.bot || m.elapsed < 0 || d.finish) return
    d.engine ??= engine(m)
    if (command === 'boost') boost(d, m.elapsed, p)
    if (command === 'brace') brace(d, m.elapsed, p)
  },
  rank(d, m) {
    const seats = m.people.filter((p) => p.active).map((p) => p.i)
    return podium(d, seats).map((i, j) => {
      const q = d.cars[i],
        out = d.out.filter((k) => seats.includes(k)).indexOf(i)
      const place = i === d.winner && q.hp ? 'Last standing' : out >= 0 ? 'Out ' + ordinal(out + 1) : ordinal(j + 1)
      return {
        i,
        score: seats.length - j,
        detail: q.hits + (q.hits === 1 ? ' hit' : ' hits') + ' · ' + place,
        perfect: j === 0 && q.hp === lives,
      }
    })
  },
  view(d) {
    return {
      ...d,
      engine: undefined,
      events: d.events.map((e) => ({ ...e })),
      out: d.out.slice(),
      pads: d.pads.slice(),
      cars: d.cars.map((q) => ({
        ...q,
        spin: undefined,
        x: rounded(q.x),
        z: rounded(q.z),
        wheel: rounded(q.wheel ?? 0),
        vx: rounded(q.vx),
        vz: rounded(q.vz),
        yaw: rounded(q.yaw),
        turbo: Math.round(q.turbo),
        ready: Math.ceil(q.ready),
      })),
    }
  },
}
export default bumper
