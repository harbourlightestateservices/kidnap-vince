import { angle, bestLap, clamp, gates, laps, loop, roadPoint, track, type Driver } from './sim.ts'

// This clock is relative to the green light. Raid.restore shifts trackStart,
// keeping the remaining boost, pit recovery, lap splits and feedback in sync.
export interface Circuit {
  turn: number
  drift: number
  charge: number
  split: number[]
  sectors?: number[]
  draft?: number
  tow?: { kart: number; until: number }
  turbo: number
  source?: keyof typeof turboMs
  reset?: number
}

export const turboMs = { pad: 1380, drift: 870, gold: 2020, pass: 1020 }
export const kartTime = (ms: number) => (ms / 1000).toFixed(3) + ' s'
export function photoFinish(first: Driver, next: Driver) {
  if (!first.finish || !next.finish || next.finish - first.finish > 250) return ''
  if (next.finish !== first.finish) return 'Photo finish · ' + (next.finish - first.finish) + ' ms'
  if (first.progress !== next.progress) return 'Photo finish · nose ahead'
  return bestLap(first) !== bestLap(next) ? 'Best lap breaks tie' : 'Grid position breaks tie'
}
export const newCircuit = (): Circuit => ({ turn: 0, drift: 0, charge: 0, split: [], turbo: 0 })

// Sector clocks are elapsed milliseconds from green, including the launch.
// Compare each section to the driver's own best through those same two gates.
export const sectorEnds = [3, 7, gates]
export function lastSector(s: Circuit) {
  const times = s.sectors
  if (!times?.length) return
  const i = times.length - 1
  const duration = (k: number) => times[k] - (times[k - 1] ?? 0)
  const time = duration(i)
  let best = Infinity
  for (let n = i - sectorEnds.length; n >= 0; n -= sectorEnds.length) best = Math.min(best, duration(n))
  return {
    at: times[i],
    number: 1 + (i % sectorEnds.length),
    time,
    delta: best === Infinity ? undefined : time - best,
  }
}

export const kartColors = [0xed482b, 0x3386ef, 0xffb72b, 0x17bc92, 0x9c69f7, 0xf35c9e]
export const kartLap = (p: Driver) => Math.min(laps, 1 + Math.floor(Math.max(0, p.gate) / gates))
export const padLeft = (p: Driver, elapsed: number) => {
  const s = p.circuit
  return s?.source ? clamp((s.turbo - elapsed) / turboMs[s.source], 0, 1) : 0
}
export const wrongWay = (p: Driver) => {
  if (p.kart < 0 || p.finish) return false
  const q = roadPoint(p)
  return p.speed < -1.6 || Math.abs(angle(track(q.t).yaw - p.angle)) > 1.85
}

// Distance to the start of the next bend. Track metres are along the
// centreline even when a kart is on the shorter inside line.
const arc = (11 * Math.PI) / 2
const turns = [18, 31 + arc, 61 + 2 * arc, 74 + 3 * arc]
export function bendAt(t: number) {
  for (let i = 0; i < turns.length; i++) {
    const start = turns[i]
    if (t < start + arc) return { index: i, to: start - t, inTurn: t >= start }
  }
  return { index: 0, to: turns[0] + loop - t, inTurn: false }
}
