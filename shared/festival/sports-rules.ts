// Rock-climbing rules. The deterministic sampler is also used by venue art.
export type Sport = 61
export type Climber = {
  game: 61
  height: number
  from: number
  above: number
  hand: number
  column: number
  left: number
  right: number
  held: number
  miss: number
  misses: number
  wait: number
  // Optional for rounds restored from a save made before timed pulls.
  prevHand?: number
  doubles?: number
  feedback?: 'steady' | 'double' | 'perfect' | 'early' | 'late' | 'loose' | 'clip' | 'spent' | 'shake'
  stamina?: number
  clipped?: boolean
  fall?: 'sliding' | 'caught' | 'clipped' | 'dropped'
}
export type Round = Climber
export interface SportsState {
  stop: Sport
  seed: number
  mask: number
  players: Round[]
}
export const goals = { 61: 30 }
export const goldHeight = 46,
  summit = 48,
  bonusDoubles = 6
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const sample = (seed: number, j: number, channel = 0) => {
  let n = seed ^ Math.imul(j + 373, 0x45d9f3b) ^ Math.imul(channel + 113, 0x33d19)
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
export const raw = (p: Round) => p.height
export function rating(p: Round) {
  const target = goals[p.game],
    value = raw(p)
  if (value < target) return Math.floor((value * 60) / target)
  if (value < goldHeight) return 60 + Math.floor(((value - target) * 30) / (goldHeight - target))
  // Anyone can reach gold with steady holds. Only a summit run cashes
  // in the extra points for timed doubles.
  if (value < summit) return 90 + (value - goldHeight) * 2
  return 100 - bonusDoubles + Math.min(p.doubles ?? 0, bonusDoubles)
}

export const reachTime = 970,
  perfectTime = 790,
  perfectWidth = 0.066
// Three steeper panels make a timed reach valuable without making it
// mandatory. Each rung is half a metre; both hands share one route.
export const steepStarts = [12, 25, 38]
export const steep = (n: number) => steepStarts.some((bottom) => n >= bottom && n < bottom + 6)
// Place a pair of clips before each overhang. Even consecutive doubles
// always pass one of the two bolts. The last pair sets up the summit.
const bolts = [5, ...steepStarts.map((n) => n - 2), 44]
export function climbingRoute(seed: number, n: number) {
  const steady = Math.floor(sample(seed, n, 3) * 3)
  const fast = (steady + 1 + Math.floor(sample(seed, n, 4) * 2)) % 3
  const period = 1830 - Math.min(n, 40) * 9
  const next = bolts.find((b) => n <= b + 1)
  const clip = next !== undefined && next <= n ? 3 - steady - fast : -1
  return { steady, fast, period, steep: steep(n), start: Math.floor(sample(seed, n, 5) * period), clip, next }
}
export const shakeTime = 1250,
  shakeGain = 40,
  clipGain = 48,
  braceDelay = 100,
  braceTime = 1050,
  braceRecovery = 640
export const stamina = (p: Climber) => p.stamina ?? 100
export const gripGain = (row: ReturnType<typeof climbingRoute>) => (row.steep ? 2 : 6)
// The last half metre is never a double. Allow the same short reach
// from either lane, even with empty arms.
export const jumpCost = (p: Pick<Climber, 'height' | 'column'>, row: ReturnType<typeof climbingRoute>) =>
  p.height + 2 > summit ? 0 : 11 + 4 * Math.abs(p.column - row.fast) + (row.steep ? 3 : 0)
export function afterGrip(seed: number, p: Climber, row: ReturnType<typeof climbingRoute>) {
  const height = p.height + 1
  if (height + 2 > summit) return
  const next = climbingRoute(seed, height)
  const cost = jumpCost({ height, column: row.steady }, next)
  if (cost < jumpCost(p, row)) return { lane: next.fast, cost }
}
export const dropSize = (height: number) => (steep(height) ? 2 : 1)
export const catchPhase = (row: ReturnType<typeof climbingRoute>, t: number) =>
  ((Math.max(0, t) + row.start) % row.period) / row.period
export const catchWidth = (edge = 0, impairment = 0, hard = false) =>
  clamp(0.202 + 0.026 * edge - 0.03 * impairment - (hard ? 0.045 : 0), 0.088, 0.29)
export const catchBand = (row: ReturnType<typeof climbingRoute>, t: number, edge = 0, impairment = 0) =>
  Math.abs(catchPhase(row, t) - 0.5) < catchWidth(edge, impairment, row.steep)

export function fresh(game: Sport): Round {
  return {
    game,
    height: 0,
    from: 0,
    above: 0,
    hand: 0,
    column: 1,
    left: 0,
    right: 2,
    held: -2000,
    miss: -2000,
    misses: 0,
    doubles: 0,
    stamina: 100,
    clipped: false,
    wait: 0,
  }
}
