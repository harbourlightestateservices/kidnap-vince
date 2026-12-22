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
export const offset = (p: Point, yaw: number, side: number, forward: number): Point => ({
  x: p.x + side * Math.cos(yaw) + forward * Math.sin(yaw),
  z: p.z + side * Math.sin(yaw) - forward * Math.cos(yaw),
})

export type Side = 0 | 1
export type Move = 'idle' | 'cross' | 'cut' | 'steal' | 'block' | 'stumble' | 'shoot' | 'pass'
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
  call: number
  locked: boolean
  points: number
  shots: number
  assists: number
  boards: number
  steals: number
  blocks: number
  passes: number
  distance: number
  contested: boolean
}

type Flight = { from: number; at: number; start: Vector; ms: number }
export type Shot = Flight & { kind: 'shot'; points: 2 | 3; error: number; aim: Point }
export type Pass = Flight & { kind: 'pass'; to: number }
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
  cross?: { at: number; hand: number; bounce: number }
}
type Dead = { kind: 'dead'; from: number; at: number; points: number }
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
export const windup = (d: CourtState, p: Athlete, skill: number) =>
  846 - skill * 55 + ((d.seed + p.i + p.shots + d.checks[team(p.i)]) % 3) * 51
export const range = (p: Point) => (dist(p) >= three ? 3 : 2)
export const charge = (p: Point) => Math.round(418 + Math.min(10, dist(p)) * 49)
// A crossover plants the ball at mid-stride (150 ms) and starts a fresh
// dribble rhythm. The shot clock and possession time continue uninterrupted.
export const dribbleStart = (b: Held) => (b.cross ? b.cross.at - 140 : b.at)
export const dribble = (t: number, start: number) => ((((t - start) % 580) + 580) % 580) / 580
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
export function windowMs(d: CourtState, p: Athlete, t: number, edge: number, impairment: number) {
  return Math.round(
    clamp(207 - dist(p) * 10.5 - pressure(d, p, t) * 74 + edge * 18 - impairment * 58, 55, 214),
  )
}

export function canBlock(p: Athlete, shooter: Athlete, t: number) {
  if (p.locked || stagger(p, t) || team(p.i) === team(shooter.i)) return false
  const reach = p.i === captain ? 1.78 : p.i >= captain ? 1.48 : 1.93
  return dist(p, shooter) <= reach && Math.cos(face(shooter, p) - face(shooter)) > -0.23
}
export function canSteal(d: CourtState, p: Athlete, t: number) {
  const b = d.ball,
    q = d.players[b.from]
  if (b.kind !== 'held' || !q || team(p.i) === team(q.i) || q.held >= 0 || p.locked) return false
  const protectedStart = q.i >= captain && d.checks[1] % 3 === 2 ? 795 : 465
  if (current(q, 'cross', t, 560) || t - b.at < protectedStart) return false
  const close = dist(p, q) <= (p.i < captain ? 1.65 : 1.48)
  const phase = dribble(t, dribbleStart(b))
  return close && phase > 0.13 && phase < 0.89
}
export function receiver(d: CourtState, p: Athlete, t: number) {
  let best = -1,
    value = -Infinity
  for (const q of d.players) {
    if (!q || q === p || q.locked || team(q.i) !== team(p.i)) continue
    const open = 1 - pressure(d, q, t)
    const rating = open * 2 - dist(q) * 0.09 - dist(p, q) * 0.06 + (q.call > t ? 5 : 0)
    if (rating > value) {
      best = q.i
      value = rating
    }
  }
  return best
}
export const available = (a?: Entrant) => !!a?.active && !a.locked
