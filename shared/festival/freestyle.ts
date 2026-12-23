import type { Rider } from './alpine.ts'
import { clamp, marker, park, railRide, railLength, type Run } from './alpine-course.ts'
import { gestures, type Stroke } from './flick.ts'

type Stunt = {
  name: string
  ms: number
  score: number
  spin: number
  flip: number
  roll: number
  press: number
}
const { min, max, abs, round } = Math
const trick = (name: string, ms: number, score: number, spin = 0, flip = 0, roll = 0, press = 0): Stunt => ({
  name,
  ms,
  score,
  spin,
  flip,
  roll,
  press,
})
// Spins and somersaults are measured in full revolutions. A rail move is
// a stance held relative to the rail, with a short unwinding phase on exit.
type Techniques = Partial<Record<Stroke, Stunt>>
const rail: Techniques = {
  pop: trick('Press', 205, 23, 0, 0, 0, 0.21),
  kick: trick('Back lip', 315, 30, -0.21, 0, 0.05, -0.06),
  heel: trick('Front lip', 315, 30, 0.21, 0, -0.05, -0.06),
  shove: trick('Nose press', 285, 31, -0.05, 0, 0, -0.31),
  front: trick('Tail press', 285, 31, 0.07, 0, 0, 0.31),
  varial: trick('270 on', 396, 38, -0.75, 0, 0, 0.09),
  hard: trick('Switch 270', 396, 38, 0.75, 0, 0, -0.09),
  tre: trick('Blunt slide', 435, 41, 0.26, 0, 0, 0.34),
  laser: trick('Nose blunt', 435, 41, -0.26, 0, 0, -0.34),
}
const ski: Techniques = {
  pop: trick('Spread eagle', 270, 23),
  kick: trick('Mute grab', 348, 26, 0, 0, -0.049, 0.15),
  heel: trick('Safety grab', 340, 24, 0, 0, 0.042, 0.22),
  shove: trick('Left 360', 453, 30, -1),
  front: trick('Right 360', 453, 30, 1),
  varial: trick('Backflip', 600, 34, 0, 1),
  hard: trick('Front flip', 605, 34, 0, -1),
  tre: trick('Cork 720', 790, 47, -2, 0, -0.13),
  laser: trick('Rodeo 540', 798, 48, 1.5, 0.995, 0.081),
}
const board: Techniques = {
  pop: trick('Indy grab', 340, 24, 0, 0, 0.045, 0.17),
  kick: trick('Melon', 393, 27, 0, 0, -0.071, 0.13),
  heel: trick('Method', 411, 28, 0, 0, 0.085, 0.21),
  shove: trick('Backside 360', 568, 33, -1),
  front: trick('Frontside 360', 568, 33, 1),
  varial: trick('Wildcat', 666, 36, 0, 0, 1),
  hard: trick('Tamedog', 670, 36, 0, 0, -1),
  tre: trick('Cork 720', 990, 47, -2, 0, -0.14),
  laser: trick('Rodeo 540', 1000, 48, 1.5, 0.992, 0.074),
}
export const freestyleMove = (r: Run, slide: boolean, key: Stroke): Stunt => {
  const t = (slide ? rail : r.stop === 55 ? ski : board)[key] ?? board.pop!
  if (slide && r.stop === 55)
    return {
      ...t,
      name: key === 'kick' ? 'Ski slide' : key === 'heel' ? 'Switch slide' : t.name,
      ms: round(t.ms * 0.74),
    }
  return t
}
export interface Freestyle {
  boost: number
  entry: number
  end: number
  balance: number
  moves: Stroke[]
  at: number
  duration: number
  value: number
  slide: boolean
  caught: boolean
  slipped: boolean
  pending?: Stroke
  landing?: 'stomp' | 'skid' | 'steady'
  rushed?: boolean
}
// The equipment has to reach the snow beyond the end of the rail.
export const runout = 3.8
export const linkWindow = 142
const linkLimit = (r: Run) => (r.stop === 55 ? 2 : 3)
export const atPeak = (set: Freestyle, jump: number, t: number) =>
  !set.slide && abs(t - jump - (set.end - jump) * 0.41) <= 154
// Only prompt when there's room to complete a different move, including
// the remainder of the current animation and time to catch the equipment.
export function linkOffer(r: Run, set: Freestyle, t: number, impair = 0) {
  if (set.caught || set.slipped || set.pending || set.moves.length >= linkLimit(r)) return false
  const finish = set.at + set.duration
  if (finish - t > linkWindow) return false
  const next = set.moves.at(-1) !== 'pop' ? 'pop' : r.stop === 55 ? 'heel' : 'kick'
  return max(t, finish) + freestyleMove(r, set.slide, next).ms * (1 + impair * 0.14) + 45 < set.end
}
export const loadCharge = (p: Rider, t: number) => (p.load ? clamp((t - p.load) / 530, 0, 1) : 0)
export const trickTime = (r: Run, p: Rider, t: number) => (p.set && !p.set.caught ? max(0, p.set.end - t) : 0)
export const obstacleTime = (r: Run) => (r.stop === 55 ? 905 : r.stop === 54 ? 1260 : 1540)
export const jumpLength = (r: Run, p: Rider) =>
  p.set ? p.set.end - p.jump : obstacleTime(r) + (r.stop === 54 ? Math.round((p.pop ?? 0) * 205) : 0)
export function startSet(r: Run, p: Rider, t: number, a: number) {
  const slide = railRide(p.park)
  const prepared = p.queue && t - p.queue.at <= 890 ? p.queue : undefined
  const boost = Math.max(prepared?.power ?? 0, loadCharge(p, t))
  const entry = clamp(p.speed / r.pace - 1, -0.28, 0.26)
  const duration = slide
    ? round(((railLength(r) + runout) / max(r.pace * 0.64, p.speed)) * 1000)
    : obstacleTime(r) + round(boost * (r.stop === 55 ? 202 : 322) + entry * 306)
  p.set = {
    end: p.jump + duration,
    boost,
    entry,
    slide,
    balance: 0,
    at: 0,
    duration: 0,
    moves: [],
    value: 0,
    caught: false,
    slipped: false,
  }
  delete p.queue
  delete p.load
  if (prepared) {
    // An early flat tap commits the trick but gives little lift. A loaded
    // release, a hit at the lip or a flick at the apex gets full credit.
    p.set.rushed = boost < 0.36 && t - prepared.at > 420
    link(r, p, prepared.key, t, a)
  }
  return p.set.moves.length > 0
}
function link(r: Run, p: Rider, key: Stroke, t: number, impair: number) {
  const set = p.set
  if (!set || set.caught || set.slipped || t + 64 >= set.end || set.moves.length >= linkLimit(r)) return
  if (set.moves.length && set.moves.at(-1) === key) return
  const until = set.at + set.duration - t
  if (until > 0) {
    if (until <= linkWindow) set.pending ??= key
    return
  }
  const stunt = freestyleMove(r, set.slide, key)
  const duration = round(stunt.ms * (1 + impair * 0.14))
  if (
    !set.moves.length &&
    (atPeak(set, p.jump, t) || (set.slide && abs(t - p.jump - (set.end - p.jump) * 0.41) <= 160))
  )
    set.value += 6
  set.moves.push(key)
  set.at = round(t)
  set.duration = duration
  set.value += stunt.score + 5 * (set.moves.length - 1)
  p.move = round(t)
}
export function inputStyle(r: Run, p: Rider, seed: number, cmd: string, t: number, impair: number) {
  if (!park(r) || p.finish || t < r.start || t - p.hit < 325) return
  if (cmd === 'charge') {
    p.load ??= round(t)
    return
  }
  if (cmd === 'reset') {
    delete p.load
    delete p.queue
    if (p.set) delete p.set.pending
    return
  }
  if (!cmd.startsWith('style:')) return
  const key = cmd.slice(6) as Stroke
  if (!gestures.includes(key) || key.startsWith('double')) return
  const power = loadCharge(p, t)
  delete p.load
  if (trickTime(r, p, t) > 0) {
    link(r, p, key, t, impair)
    return
  }
  if (p.next >= r.count) return
  const q = marker(r, seed, p.next)
  const eta = (q.s - p.s) / max(r.pace * 0.56, p.speed)
  if (eta > 0.82 || eta < 0) return
  if (q.feature) {
    if (!p.queue || (t - p.queue.at > 230 && (key !== p.queue.key || power > p.queue.power + 0.28)))
      p.queue = { at: round(t), power, key }
  } else if (t - p.move > 920) {
    // Slalom gates without a ramp still support a timed pole push.
    p.move = round(t)
  }
}
// Settle once, when the board meets snow. A trick in progress is carried
// through the actual landing. Starting a last spin too late costs the chain.
export function landStyle(
  r: Run,
  p: Rider,
  t: number,
  dt: number,
  steer: number,
  locked: boolean,
  impair: number,
) {
  const set = p.set
  if ((p.load && t - p.load > 5400) || locked) {
    delete p.load
    delete p.queue
  }
  if (p.queue && t - p.queue.at > 950) delete p.queue
  if (!set || set.caught) return
  const distance = p.s - (r.length * p.next) / (r.count + 1)
  if (set.slide) {
    const left = railLength(r) + runout - distance
    set.end = left > 0 ? Math.ceil(t + (left * 1000) / max(1, p.speed)) : t
  }
  if (set.pending && t >= set.at + set.duration && !locked) {
    const key = set.pending
    delete set.pending
    link(r, p, key, set.at + set.duration, impair)
  }
  if (set.slide && distance < railLength(r)) {
    const age = (t - p.jump) * 0.001
    const drag = set.moves.length ? 1.74 : 1.13
    set.balance = clamp(
      set.balance + dt * (steer * drag + Math.cos(p.next * 12 + age * 6) * 0.64 + set.balance * 0.78),
    )
    if (abs(set.balance) > 0.994 && set.moves.length) set.slipped = true
  }
  if (p.hit >= p.jump || locked) set.slipped = true
  if (!set.slipped && t < set.end) return
  set.caught = true
  delete set.pending
  if (!set.moves.length) return
  const last = set.moves.at(-1)!
  const missed = set.at + set.duration > set.end + 33 || set.slipped
  if (missed) {
    set.slipped = true
    p.gain = 0
    p.moment = 'bail'
    p.chain = 0
    p.speed *= 0.79
    p.hit = round(t)
  } else {
    const edge = set.slide ? abs(set.balance) : abs(p.vx / r.steer)
    const spare = set.end - (set.at + set.duration)
    set.landing = edge < 0.25 && spare >= 92 ? 'stomp' : edge > 0.44 || spare < 41 ? 'skid' : 'steady'
    const clean = set.landing === 'stomp'
    const skid = set.landing === 'skid'
    const value = round(
      (set.value + set.boost * 7 + (clean ? 9 : skid ? -4 : 0)) *
        (p.previous === last ? 0.86 : 1) *
        (set.rushed && set.moves.length === 1 ? 0.46 : 1),
    )
    if (clean) p.speed = min(r.pace * 1.35, p.speed * 1.036)
    if (skid) p.speed *= 0.91
    p.previous = last
    p.gain = value
    p.points += value
    if (!set.slide && set.moves.filter((m) => m === 'laser').length % 2) p.switch = !p.switch
    p.tricks += set.moves.length
    p.moment = set.moves.length > 1 || value >= 32 ? 'perfect' : 'trick'
  }
  p.at = round(t)
}
