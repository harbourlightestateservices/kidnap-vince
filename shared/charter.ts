import { angle, clamp, type Driver, type World } from './sim.ts'
import { castDistance, reelLength, sailingMs, species } from './activities.ts'
import { weatherFront } from './weather.ts'

export const lures = ['Spinner', 'Bait', 'Jig'] as const
export const landingMs = 1180
export type Lure = typeof lures[number]
export type Fish = ReturnType<typeof species> | 'Salmon' | 'Bluefin'

export interface Tackle {
  lure: Lure
  step?: number // lock out repeats until the stick is released
  last?: Fish
  best?: number
}

export interface FishingLine {
  school: boolean
  rod: number
  drift?: number
  fish?: Fish
  armed?: boolean
  strike?: boolean
}

interface CastPlan {
  yaw: number
  range: number
  drift: number
  wind: number
  school: boolean
  fish: Fish
}

const current = (w?: World) => (((w?.voiceSeed ?? 0) + (w?.round ?? 0)) >>> 0) % 3

// Disturbances move relative to the casting rail. Every angler gets the
// same range and bearing, regardless of which end of the boat they occupy.
export function school(seconds: number, w?: World) {
  const t = Math.max(0, seconds - sailingMs / 1000)
  const shift = current(w) * clamp((t - 3) / 10, 0, 1)
  return {
    yaw: angle(Math.PI + 0.225 * Math.sin(0.47 * t + 0.35 - shift)),
    range: 9.8 + 3.81 * Math.sin(0.38 * t + shift),
  }
}

export function bluefin(w: World, seconds: number) {
  const phase = current(w) * 2.1 + seconds * 0.32
  return {
    yaw: angle(Math.PI + 0.287 * Math.sin(phase)),
    range: 13.65 + 1.03 * Math.sin(phase * 1.34),
  }
}

function hits(yaw: number, range: number, q: { yaw: number; range: number }) {
  const forward = range * Math.cos(yaw - q.yaw)
  const side = range * Math.sin(yaw - q.yaw)
  return Math.hypot(forward - q.range, side) <= 1.36
}

// Aim, splash and scoring use one solution. Leave the first few seconds
// sheltered, then introduce a crosswind. Only the launch samples the gust.
export function castPlan(w: World, seconds: number, aim: Pick<Driver, 'yaw' | 'pitch'>, lure: Lure): CastPlan {
  const range = castDistance(aim.pitch)
  const wind = (current(w) === 1 ? -1 : 1) * clamp((seconds - 11) / 5, 0, 1) *
    (0.087 + 0.029 * Math.sin(seconds * 0.52) + 0.072 * weatherFront(w.city?.clock))
  const drift = wind * (range / 15) * (lure === 'Jig' ? 0.35 : lure === 'Spinner' ? 1.18 : 0.82)
  const yaw = angle(aim.yaw + drift)
  const gold = lure === 'Jig' && hits(yaw, range, bluefin(w, seconds))
  const silver = hits(yaw, range, school(seconds, w))
  const fish: Fish = gold ? 'Bluefin' : silver && lure === 'Spinner' ? 'Salmon' : species(range)
  return { yaw, range, drift, wind, school: silver || gold, fish }
}

export function lineLength(p: Driver) {
  return p.line?.fish === 'Bluefin' ? 5.05 : p.line?.fish === 'Salmon' ? 2.7 : reelLength(p.extra)
}

export const rodBearing = (p: Pick<Driver, 'yaw' | 'line'>) => angle(p.yaw + (p.line?.rod ?? 0))

// Mackerel dart, cod weave and halibut make longer, stronger runs.
// The bite deadline pauses with the round, as do the float and rod.
export function fishRun(p: Driver, now: number) {
  const age = p.work ? Math.max(0, (now - p.until) / 1000) : 0
  const kind = p.line?.fish === 'Bluefin' ? 4 : p.line?.fish === 'Salmon' ? 3 : p.extra < 7 ? 0 : p.extra < 12 ? 1 : 2
  const phase = age * [3.2, 1.93, 1.32, 2.51, 1.62][kind]
  const direction = p.tries % 2 ? 1 : -1
  const left = 1 - clamp((p.work - 1) / lineLength(p), 0, 1)
  const offset = (0.82 * Math.sin(phase) + 0.18 * Math.sin(phase * 1.73)) * direction
  const side = clamp(age * 2, 0, 1) * offset * [0.19, 0.205, 0.214, 0.258, 0.293][kind] * (0.66 + 0.34 * left)
  const yaw = angle(p.angle + side)
  const surge = 0.5 + 0.5 * Math.sin(phase * 1.68 + p.tries * 1.4 + p.progress * 0.48)
  const error = angle(yaw - rodBearing(p))
  const alignment = clamp(1 - Math.abs(error) / 0.21, 0, 1)
  // Strong fish roll at the surface before diving. Derive the run clock
  // from the bite deadline so a raid also suspends the warning and dive.
  const beat = age % (kind === 4 ? 3.68 : kind === 3 ? 4.37 : 2.47)
  const end = kind === 4 ? 2.78 : 2.49
  const warning = kind >= 3 && beat >= 1.04 && beat < 1.89
  const running = kind >= 3 && beat >= 1.89 && beat < end
  const roll = warning ? (beat - 1.04) / 0.85 : 0
  const dive = running ? (beat - 1.89) / (end - 1.89) : 0
  return { yaw, surge, error, alignment, warning, running, beat, roll, dive }
}

// The reel button and coaching strip must agree, especially at the
// transition from building a buffer to letting a dive take some line.
export function releaseLine(energy: number, fish: ReturnType<typeof fishRun>) {
  return energy >= (fish.running ? 0.26 : fish.warning ? 0.58 : 0.732)
}
