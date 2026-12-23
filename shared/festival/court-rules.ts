import type { Entrant } from './index.ts'

// Seats 0–5 keep their cast identities, even when the session is, say, seats
// 2 and 5. The Breakers always start at 6, with their captain first.
export const captain = 6
export const breakers = [
  { name: 'Malik', number: 21, height: 2.23 },
  { name: 'Jules', number: 8, height: 1.86 },
  { name: 'Kai', number: 35, height: 2.02 },
  { name: 'Toni', number: 12, height: 1.78 },
  { name: 'Dev', number: 4, height: 1.95 },
  { name: 'Sam', number: 16, height: 2.06 },
]
export const target = 11
export const shotClock = 12000
export const three = 6.25
export const rim = 3.05
export const chargeLimit = 1360
export const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n))
export const mix = (a: number, b: number, u: number) => a + (b - a) * u
export const angle = (n: number) => Math.atan2(Math.sin(n), Math.cos(n))
export const team = (i: number) => (i < captain ? 0 : 1)
export const height = (i: number) => breakers[i - captain]?.height ?? 1.84
export const width = (n: number) => 7.16 + (n - 1) * 0.48
export const depth = (n: number) => 9.45 + (n - 1) * 0.52
export type Point = { x: number; z: number }
export type Vector = Point & { y: number }
export const hoop = { x: 0, z: 0 }
export const dist = (a: Point, b = hoop) => Math.hypot(b.x - a.x, b.z - a.z)
export const face = (a: Point, b = hoop) => Math.atan2(b.x - a.x, a.z - b.z)
// Open the shoulders to a pass without turning the receiver's back to
// the basket. The reception point should not orbit as the camera catches up.
export const openTo = (p: Point, from: Point) =>
  face(p) + clamp(angle(face(p, from) - face(p)), -1.02, 1.02) * 0.79
export const offset = (p: Point, yaw: number, side: number, forward: number): Point => ({
  x: p.x + side * Math.cos(yaw) + forward * Math.sin(yaw),
  z: p.z + side * Math.sin(yaw) - forward * Math.cos(yaw),
})

export type Side = 0 | 1
export type Move = 'idle' | 'cross' | 'cut' | 'steal' | 'block' | 'stumble' | 'shoot' | 'pass'
export type Finish = 'layup' | 'dunk'
export type Footwork = 'cross' | 'drive' | 'back'
export interface Athlete extends Point {
  i: number
  vx: number
  vz: number
  yaw: number
  move: Move
  at: number
  ready: number
  hand: number
  held: number
  takeoff?: { kind: Finish; ms: number; rise?: number }
  pattern?: { move: Footwork; count: number }
  call: number
  locked: boolean
  points: number
  shots: number
  swishes?: number
  assists: number
  boards: number
  steals: number
  blocks: number
  passes: number
  distance: number
  contested: boolean
}

type Flight = { from: number; at: number; start: Vector; ms: number }
export type Shot = Flight & {
  kind: 'shot'
  points: 2 | 3
  error: number
  aim: Point
  release?: number
  finish?: Finish
}
export type Pass = Flight & { kind: 'pass'; to: number; outlet?: boolean }
export type Loose = {
  kind: 'loose'
  from: number
  at: number
  start: Vector
  vx: number
  vz: number
  vy: number
}
export type Held = {
  kind: 'held'
  from: number
  at: number
  gatherFrom?: Vector
  cross?: {
    at: number
    hand: number
    bounce: number
    stride?: 'drive' | 'back'
    read?: number
    fake?: Vector
  }
}
type Dead = { kind: 'dead'; from: number; at: number; points: number; finish?: Finish }
export type Ball = Shot | Pass | Loose | Held | Dead
export type Play = 'check' | 'steal' | 'block' | 'rim' | 'board' | 'pick' | 'clock' | 'score'
export interface CourtState {
  stop: number
  seed: number
  mask: number
  size: number
  crew: number[]
  players: (Athlete | null)[]
  score: [number, number]
  checks: [number, number]
  ball: Ball
  until: number
  assist: number
  lastScore: Side
  play: Play
  by: number
  at: number
  winner: -1 | Side
  finish: number
  tie: boolean
}

export function roster(d: CourtState) {
  return d.players.filter((p): p is Athlete => !!p)
}
export const current = (p: Athlete, move: Move, t: number, ms: number) =>
  p.move === move && t >= p.at && t - p.at < ms
export const jumping = (p: Athlete, t: number) => current(p, 'block', t, 560)
export const stagger = (p: Athlete, t: number) => current(p, 'stumble', t, p.i >= captain ? 915 : 620)
export function anticipated(p: Athlete, skill: number) {
  if (skill > 0 && p.pattern && p.pattern.count >= 3 - skill) return p.pattern.move
}
export const windup = (d: CourtState, p: Athlete, skill: number) =>
  846 - skill * 55 + ((d.seed + p.i + p.shots + d.checks[team(p.i)]) % 3) * 51
// Once a guard has turned away two shots, Malik sometimes tests whether
// they will leave their feet on the first lift. The HUD uses the same read.
export function fakeThreat(d: CourtState, shooter: Athlete, guard: Athlete, skill: number, t: number) {
  return (
    shooter.i === captain &&
    d.crew.length === 1 &&
    d.checks[1] > 1 &&
    (d.seed + d.checks[1]) % 3 < skill &&
    guard.blocks >= 2 &&
    shooter.ready <= t &&
    d.until - t > 1510
  )
}
export const range = (p: Point) => (dist(p) >= three ? 3 : 2)
// Fix the target on the first step of a running gather. Otherwise the
// green band would move left as the shooter carries the ball to the rim.
export const charge = (p: Point & Pick<Athlete, 'takeoff'>) =>
  p.takeoff?.ms ?? Math.round(418 + Math.min(10, dist(p)) * 49)
export const lastStep = 0.39
export const airborne = (p: Athlete, t: number) =>
  !!p.takeoff && p.held >= 0 && t - p.held >= p.takeoff.ms * lastStep
export const holdLimit = (p: Athlete) => (p.takeoff ? p.takeoff.ms + 258 : chargeLimit)
// A crossover plants the ball at mid-stride (150 ms) and starts a fresh
// dribble rhythm. The shot clock and possession time continue uninterrupted.
export const dribbleStart = (b: Held) => (b.cross ? b.cross.at - 140 : b.at)
export const dribble = (t: number, start: number) => ((((t - start) % 580) + 580) % 580) / 580
export const dribbleSide = 0.35,
  dribbleFront = 0.36
export function bounceHeight(t: number, start: number) {
  const f = dribble(t, start)
  return 1 - (2 * Math.min(f, 1 - f)) ** 2
}

// A tall defender earns his extra reach only from the shooting lane. Beating
// him off the dribble or passing behind him takes him out of the contest.
export function guard(p: Athlete, q: Athlete, t: number) {
  if (team(p.i) === team(q.i) || q.locked || stagger(q, t)) return 0
  const along = Math.cos(face(p, q) - face(p))
  const reach = q.i === captain ? 2.65 : 2.42
  return clamp((reach - dist(p, q)) / (reach - 1.03)) * clamp((along + 0.16) / 0.88)
}
export function pressure(d: CourtState, p: Athlete, t: number) {
  let level = 0
  for (const q of d.players) if (q) level = Math.max(level, guard(p, q, t))
  return level
}
export function paintFinish(d: CourtState, p: Athlete, t: number): Finish | undefined {
  if (p.held >= 0) return p.takeoff?.kind
  const gap = dist(p)
  if (gap > 2.8) return
  // The rim has a physical buffer. Pushing into it can leave the stick
  // pressed and the velocity nonzero without a genuine running start.
  const approach = -(p.x * p.vx + p.z * p.vz) / Math.max(1, gap)
  return gap > 1.26 && approach > 2.18 && pressure(d, p, t) < 0.24 ? 'dunk' : 'layup'
}
// Read the catch at the start of a gather so the bonus cannot disappear
// while the shooter is watching the meter.
export function catchAndShoot(d: CourtState, p: Athlete, t: number) {
  const b = d.ball
  return (
    d.assist >= 0 &&
    b.kind === 'held' &&
    b.from === p.i &&
    !b.cross &&
    (p.held >= 0 ? p.held : t) - b.at < 1350
  )
}
export function windowMs(d: CourtState, p: Athlete, t: number, edge: number, impairment: number) {
  const finish = paintFinish(d, p, t)
  const clean = finish === 'dunk' ? 135 : finish === 'layup' ? 201 : 207 - dist(p) * 10.5
  const contest = pressure(d, p, t)
  const rhythm = catchAndShoot(d, p, t) ? 22 * (1 - contest) : 0
  return Math.round(clamp(clean + rhythm - contest * 74 + edge * 18 - impairment * 58, 55, 214))
}
export const swishZone = 0.25
export function shotMeter(
  d: CourtState,
  p: Athlete,
  t: number,
  edge: number,
  impairment: number,
  held = p.held,
) {
  const target = charge(p)
  const window = windowMs(d, p, t, edge, impairment)
  const release = t - held - target
  const error = clamp(release / window, -5, 5)
  return {
    target,
    window,
    release,
    error,
    green: Math.abs(error) <= 1,
    perfect: Math.abs(error) <= swishZone,
  }
}

export const releaseSpot = (p: Point) => offset(p, face(p), 0, 0.42)
export function canBlock(p: Athlete, shooter: Athlete, t: number) {
  if (p.locked || stagger(p, t) || team(p.i) === team(shooter.i)) return false
  const reach = p.i === captain ? 1.78 : p.i >= captain ? 1.48 : 1.93
  // Reaching the shooter's hip from the side does not imply reaching
  // the ball held forward on the rim side of their shoulder.
  return (
    dist(p, shooter) <= reach &&
    Math.cos(face(shooter, p) - face(shooter)) > -0.23 &&
    dist(p, releaseSpot(shooter)) <= reach - 0.28
  )
}
export const jumpDelay = 48
export const blocking = (p: Athlete, shooter: Athlete, t: number) =>
  jumping(p, t) && t - p.at >= jumpDelay && canBlock(p, shooter, t)
export function canSteal(d: CourtState, p: Athlete, t: number) {
  const b = d.ball,
    q = d.players[b.from]
  if (b.kind !== 'held' || !q || team(p.i) === team(q.i) || q.held >= 0 || p.locked) return false
  // Wait for a complete dribble. Starting partway through the return
  // stroke made the first steal cue appear for as little as one frame.
  if (current(q, 'cross', t, 560) || t - b.at < 580) return false
  if (dist(p, q) > (p.i < captain ? 1.65 : 1.48)) return false
  // The handler shields the far hip with their torso. A reach on the
  // exposed side uses the same ball position as the rendered dribble.
  const scale = height(q.i) / 1.84
  const ball = offset(q, q.yaw, q.hand * dribbleSide * scale, dribbleFront * scale)
  if (dist(p, ball) > (p.i < captain ? 1.4 : 1.32)) return false
  const phase = dribble(t, dribbleStart(b))
  return phase > 0.18 && phase < 0.83
}
export const passReach = (q: Athlete, t: number) =>
  current(q, 'steal', t, 300) || jumping(q, t) ? 1.12 : 0.36
// The pass travels on a straight line in plan view. Rate that lane
// separately from how closely marked the receiver is at the far end.
export function passLane(d: CourtState, p: Athlete, q: Athlete, t: number) {
  const dx = q.x - p.x,
    dz = q.z - p.z
  const span = dx * dx + dz * dz
  if (span < 0.01) return 'blocked'
  let tight = false
  for (const mark of d.players) {
    if (!mark || mark.locked || team(mark.i) === team(p.i) || stagger(mark, t)) continue
    const along = clamp(((mark.x - p.x) * dx + (mark.z - p.z) * dz) / span)
    const gap = Math.hypot(mark.x - p.x - dx * along, mark.z - p.z - dz * along)
    if (gap < passReach(mark, t)) return 'blocked'
    if (gap < 1.12) tight = true
  }
  return tight ? 'tight' : 'open'
}
export function receiver(d: CourtState, p: Athlete, t: number) {
  let best = -1,
    value = -Infinity
  for (const q of d.players) {
    if (!q || q === p || q.locked || team(q.i) !== team(p.i)) continue
    const open = 1 - pressure(d, q, t)
    const lane = passLane(d, p, q, t)
    const risk = lane === 'blocked' ? 12 : lane === 'tight' ? 0.86 : 0
    const rating = open * 2 - dist(q) * 0.09 - dist(p, q) * 0.06 + (q.call > t ? 5 : 0) - risk
    if (rating > value) {
      best = q.i
      value = rating
    }
  }
  return best
}
export const available = (a?: Entrant) => !!a?.active && !a.locked
