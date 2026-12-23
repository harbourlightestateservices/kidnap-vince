import { clamp, sample } from './sports-rules.ts'

export const exercises = ['box', 'bench', 'row', 'wall'] as const
export type Exercise = (typeof exercises)[number]
export type Plan = Exercise | 'all'
export const plans: Plan[] = [...exercises, 'all']
export const planNames: Record<Plan, string> = {
  box: 'Boxing',
  bench: 'Bench press',
  row: 'Rowing',
  wall: 'Wall balls',
  all: 'Full circuit',
}

export interface Boxer {
  type: 'box'
  count: number
  at: number
  cue: string
  step: number
  move: string
  ok: boolean
  ready: number
}
export interface Bench {
  type: 'bench'
  count: number
  at: number
  height: number
  lean: number
  push: number
  slip: boolean
}
export interface Rower {
  type: 'row'
  count: number
  at: number
  held: number
  strokes: number
  target: number
  drive: number
  error: number
  last: number
  window: number
}
export interface Wall {
  type: 'wall'
  count: number
  at: number
  x: number
  y: number
  last: number
  throws: number
}
export type Station = Boxer | Bench | Rower | Wall
export interface Athlete {
  plan?: Plan
  station?: Station
  points: number[]
  total: number
  misses: number
  extra: number
  locked: boolean
}

const { min, max, abs, round, sin, cos } = Math
export const benchRest = 620
export const rowRest = 710
export const fullDrive = 1500
export const flight = 460
export const throwCycle = 1370
export const wallWidth = 1280,
  wallHeight = 710
export const bull = 198,
  rim = 346

function combo(seed: number, set: number, n: number) {
  if (!set && !n) return 'ADS'
  const easy = ['ADA', 'DAD', 'ADS', 'DAS', 'ASD', 'DSA', 'AAD', 'DDA']
  const hard = ['AADS', 'DSDA', 'ASAD', 'DASD', 'ADSA', 'DSAD', 'DADS', 'ASDA']
  const list = n + set >= 3 ? hard : easy
  return list[Math.floor(sample(seed, n, set) * list.length)]
}
// Pair a drive with a sprint in a seeded order. Every visitor sees the
// same target on stroke n. A fixed one-second hold misses the short catch.
function stroke(seed: number, set: number, n: number) {
  const long = sample(seed, Math.floor(n / 2), set + 62) < 0.5 === (n % 2 === 1)
  return (long ? 1040 : 513) + round((long ? 229 : 225) * sample(seed, n, set + 44))
}

export function station(type: Exercise, seed: number, set: number, aid: number): Station {
  const start = { count: 0, at: -3000 }
  switch (type) {
    case 'box':
      return { ...start, type, cue: combo(seed, set, 0), step: 0, move: '', ok: false, ready: 0 }
    case 'bench':
      return { ...start, type, height: 0, lean: 0, push: 0, slip: false }
    case 'row':
      return {
        ...start,
        type,
        held: -1,
        last: 0,
        drive: 0,
        strokes: 0,
        error: 0,
        target: stroke(seed, set, 0),
        window: round(clamp(201 - 11 * set + aid * 20, 147, 218)),
      }
    case 'wall':
      return { ...start, type, x: 0, y: 0, last: 0, throws: 0 }
  }
}

// Commands and animation use the same time origin, the start of this set.
function earn(p: Athlete, set: number, points: number, count: number) {
  const next = p.points[set] + points
  p.points[set] = min(25, next)
  p.extra += max(0, next - 25)
  p.total += count
}

export function strike(p: Athlete, s: Boxer, seed: number, set: number, t: number, move: string) {
  if (t < s.ready || !/^[ADS]$/.test(move)) return
  s.at = t
  s.move = move
  s.ok = move === s.cue[s.step]
  if (!s.ok) {
    p.misses++
    // A bad punch breaks just the unfinished combo. Never take back
    // the points from a completed sequence, including a full set.
    p.points[set] = Math.min(25, 5 * s.count)
    s.step = 0
    s.ready = t + 512
    return
  }
  s.ready = t + (move === 'S' ? 292 : 175)
  if (++s.step === s.cue.length) {
    earn(p, set, 6 - s.step, 1)
    s.cue = combo(seed, set, ++s.count)
    s.step = 0
    s.ready = t + 378
  } else earn(p, set, 1, 0)
}

export const load = (s: Bench, set: number) => 30 + 10 * set + 5 * s.count

// The heavier end changes after a lockout. The wobble grows near the
// top of the press, so the player can read the plates and correct it.
export function rackPull(s: Bench, set: number, t: number) {
  const bias = (s.count + set) % 2 ? -1 : 1
  const sway = sin(t * 0.0042 + 1.21 * set + s.count * 1.91)
  return bias * (0.639 + 0.044 * set) + (0.201 + 0.153 * s.height) * sway
}

export function liftSide(s: Bench, set: number, t: number) {
  return s.lean > 0.135 ? -1 : s.lean < -0.135 ? 1 : rackPull(s, set, t) > 0 ? -1 : 1
}

// Hold a side to press. Both ends rise together while the low end catches
// up. A changing side load pulls the bar out of level, especially at the top.
export function press(p: Athlete, s: Bench, set: number, t: number, dt: number, steer: number, aid: number) {
  if (t < s.at + benchRest) return
  s.push = abs(steer) > 0.3 ? Math.sign(steer) : 0
  if (!s.push && !s.height) return
  const load = rackPull(s, set, t)
  const force = 1.37 + set * 0.06 - aid * 0.085
  const lean = s.lean + dt * (force * s.push + load - (s.push ? 0 : 1.4 * s.lean))
  s.lean = round(lean * 10000) / 10000
  const lift = 0.664 - set * 0.014 - 0.49 * clamp((abs(lean) - 0.47) * 2.4)
  s.height = round(10000 * clamp(s.height + dt * (s.push ? lift : -0.22))) / 10000
  if (!s.height && !s.push) s.lean = 0
  if (abs(lean) < 1 && (s.height < 1 || abs(lean) > 0.56)) return
  s.slip = abs(lean) >= 1
  if (s.slip) p.misses++
  else {
    s.count++
    earn(p, set, 5, 1)
  }
  s.at = t
  s.height = s.lean = s.push = 0
}

export function row(p: Athlete, s: Rower, seed: number, set: number, t: number, cmd: string) {
  if (cmd === 'cancel') s.held = -1
  if (cmd === 'pull' && s.held < 0 && t >= s.at + rowRest) s.held = t
  if (cmd !== 'release' || s.held < 0 || t < s.held) return
  s.at = t
  s.drive = min(fullDrive, t - s.held)
  s.held = -1
  s.error = s.drive - s.target
  const error = abs(s.error)
  s.last = error <= s.window * 0.45 ? 15 : error <= s.window ? 12 : error <= s.window * 1.54 ? 6 : 0
  if (s.drive === fullDrive) s.last = 0
  if (s.last < 12) p.misses++
  s.count += s.last
  earn(p, set, s.last / 3, s.last)
  s.target = stroke(seed, set, ++s.strokes)
}

// Aim and target are in millimetres on the backboard. Predict contact from
// the release stamp on the room clock, independent of the tick that sees it.
export function target(seed: number, set: number, t: number) {
  const phase = (t * (1.11 + set * 0.145)) / 1000 + sample(seed, set, 119) * 6.283
  return { x: round(923 * sin(phase)), y: round(342 * cos(1.79 * phase + set)) }
}
export function toss(s: Wall, t: number, x: number, y: number) {
  if (t < s.at + throwCycle || abs(x) > wallWidth || abs(y) > wallHeight) return
  s.at = t
  s.x = x
  s.y = y
  s.throws++
  s.last = -1
}
// Use the release stamp for both contact and the miss marker. Comparing
// with the live target would misreport the direction of a returning ball.
export function wallResult(s: Wall, seed: number, set: number) {
  const aim = target(seed, set, s.at + flight)
  const dx = s.x - aim.x,
    dy = s.y - aim.y
  const error = Math.hypot(dx, dy)
  const side =
    error === 0 ? 'centre' : abs(dx) > abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'high' : 'low'
  return { aim, side, cm: round(error / 10), points: error <= bull ? 5 : error <= rim ? 3 : 0 }
}
export function impact(p: Athlete, s: Wall, seed: number, set: number, t: number) {
  if (s.last !== -1 || t < s.at + flight) return
  s.last = wallResult(s, seed, set).points
  if (!s.last) p.misses++
  else {
    s.count++
    earn(p, set, s.last, 1)
  }
}
