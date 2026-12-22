// Coordinates are metres, +s is downhill / forward, x is relative to the
// centreline. The renderer, bots and referee use the very same terrain.
export type Sport = 53 | 54 | 55 | 56 | 57 | 58 | 59
export interface Run {
  stop: Sport
  name: string
  pace: number
  length: number
  count: number
  edge: number
  steer: number
  start: number
  radius: number
  action: string
  goal: string
}
export const runs: Record<Sport, Run> = {
  53: {
    stop: 53,
    name: 'Breakwater',
    pace: 8.7,
    length: 342,
    count: 13,
    edge: 6.7,
    steer: 7.5,
    start: 470,
    radius: 2.15,
    action: 'Snap',
    goal: 'Carve through the spray',
  },
  54: {
    stop: 54,
    name: 'Tow line',
    pace: 12.2,
    length: 476,
    count: 10,
    edge: 8.1,
    steer: 8.4,
    start: 560,
    radius: 2.55,
    action: 'Grab',
    goal: 'Ride the kickers',
  },
  55: {
    stop: 55,
    name: 'Summit slalom',
    pace: 14.8,
    length: 565,
    count: 17,
    edge: 9.4,
    steer: 10.4,
    start: 1380,
    radius: 2.85,
    action: 'Push',
    goal: 'Split the flags and hit the jumps',
  },
  56: {
    stop: 56,
    name: 'Highside park',
    pace: 12.6,
    length: 488,
    count: 10,
    edge: 8.8,
    steer: 8.5,
    start: 1380,
    radius: 2.7,
    action: 'Spin',
    goal: 'Spin off jumps and slide the rails',
  },
  57: {
    stop: 57,
    name: 'Ice chute',
    pace: 17.3,
    length: 659,
    count: 16,
    edge: 4.6,
    steer: 6.9,
    start: 1380,
    radius: 2.12,
    action: 'Kick',
    goal: 'Hit the boost strips',
  },
  58: {
    stop: 58,
    name: 'Thermal lift',
    pace: 11.8,
    length: 466,
    count: 12,
    edge: 17,
    steer: 10.8,
    start: 630,
    radius: 4.65,
    action: 'Flare',
    goal: 'Climb through thermals',
  },
  59: {
    stop: 59,
    name: 'Needle run',
    pace: 26,
    length: 1010,
    count: 16,
    edge: 18,
    steer: 13.5,
    start: 450,
    radius: 5.25,
    action: 'Roll',
    goal: 'Thread the canyon',
  },
}
export function runAt(stop: number): Run {
  return runs[stop as Sport] ?? runs[53]
}
export const water = (r: Run) => r.stop < 55
export const snow = (r: Run) => r.stop >= 55 && r.stop < 58
export const flight = (r: Run) => r.stop >= 58
export const jumps = (r: Run) => r.stop === 54 || r.stop === 56
export const clamp = (x: number, min = -1, max = 1) => Math.max(min, Math.min(max, x))
export function curve(x: number) {
  const y = clamp(x, 0, 1)
  return y * y * (3 - 2 * y)
}
// Stable decoration and routes across snapshots, independent of frame rate.
export function sample(seed: number, n: number) {
  let x = (seed ^ Math.imul(n + 5893, 0x9e3779b1)) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d)
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b)
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}
export type ParkFeature = 'box' | 'rail' | 'kicker' | 'big air'
export const park = (r: Run) => r.stop === 55 || r.stop === 56
export const railRide = (feature?: ParkFeature) => feature === 'rail' || feature === 'box'
export const railWidth = (feature?: ParkFeature) => (feature === 'box' ? 1.19 : 0.89)
export const railLength = (r: Run) => (r.stop === 55 ? 5.7 : 10.45)
const skiLine: (ParkFeature | undefined)[] = [
  'kicker',
  undefined,
  'box',
  undefined,
  'rail',
  undefined,
  'big air',
  undefined,
]
const boardLine: ParkFeature[] = [
  'kicker',
  'box',
  'rail',
  'big air',
  'kicker',
  'rail',
  'box',
  'big air',
  'rail',
  'big air',
]
export function parkFeature(r: Run, n: number): ParkFeature | undefined {
  if (!park(r) || n < 0 || n >= r.count) return
  if (r.stop === 56) return boardLine[n % boardLine.length]
  return n === r.count - 1 ? 'big air' : skiLine[n % skiLine.length]
}
export function lipHeight(kind?: ParkFeature) {
  return kind === 'rail' ? 0.81 : kind === 'box' ? 0.99 : kind === 'big air' ? 2.12 : 1.38
}
export interface Marker {
  feature?: ParkFeature
  s: number
  x: number
  y: number
  radius: number
}
export function marker(r: Run, seed: number, n: number): Marker {
  const flip = sample(seed, -1) > 0.5 ? -1 : 1
  // A double on the same side occasionally breaks up a regular slalom.
  const direction =
    flip * (n % 2 === 0 ? 1 : -1) * (n > 1 && n < r.count - 1 && sample(seed, 3 * n) < 0.19 ? -1 : 1)
  const spread = sample(seed, 3 * n + 1),
    rise = sample(seed, 3 * n + 2)
  const s = ((n + 1) * r.length) / (r.count + 1)
  const side = direction * (0.44 + spread * 0.31)
  const x = side * r.edge * (flight(r) ? 0.77 : 1)
  let y = 0
  if (flight(r)) y = (n % 4 === 1 || n % 4 === 2 ? 1 : -1) * (1.4 + rise * (r.stop === 58 ? 3.3 : 3.8))
  return { s, x, y, feature: parkFeature(r, n), radius: r.radius * (1.1 - (0.16 * n) / (r.count - 1)) }
}

export function bend(r: Run, s: number) {
  switch (r.stop) {
    case 53:
      return 2.6 * Math.sin(s * 0.037)
    case 54:
      return 4 * Math.sin(s * 0.035)
    case 55:
      return 7 * Math.sin(s * 0.037) + 2 * Math.sin(s * 0.076)
    case 56:
      return 5 * Math.sin(s * 0.039)
    case 57:
      return 10 * Math.sin(s * 0.051) + 3.5 * Math.sin(s * 0.093)
    case 58:
      return 14 * Math.sin(s * 0.024)
    case 59:
      return 18 * Math.sin(s * 0.025) + 7 * Math.sin(s * 0.046)
  }
}
export function heading(r: Run, s: number) {
  return Math.atan((bend(r, s + 1) - bend(r, s - 1)) * 0.5)
}

export function altitude(r: Run, s: number) {
  if (water(r)) return 0
  const d = Math.max(0, r.length - s)
  if (flight(r)) {
    // A steep launch transitions to a glide. The last stretch levels out
    // over the water and ends at a bullseye on the beach.
    const drop = r.stop === 58 ? 0.115 : 0.133
    return d * drop + Math.min(d * 0.15, 12) + Math.min(d * 0.26, Math.max(0, 32 - s * 0.7))
  }
  const grade = r.stop === 57 ? 0.175 : 0.221
  return d * grade + 1.15 * Math.sin(d * 0.068) * curve(d / 25)
}

export function surface(r: Run, s: number, x: number, time: number) {
  const a = Math.abs(x)
  if (r.stop === 53) {
    const crest = -4.95 + Math.sin(s * 0.082 - time * 0.8) * 0.53
    const t = x - crest
    return (
      3.75 * Math.exp(-t * t * (t < 0 ? 0.065 : 0.039)) +
      0.27 * Math.sin(s * 0.32 - time * 2 + x * 0.25) +
      0.08 * Math.cos(s * 0.63 + time + x * 0.37)
    )
  }
  if (r.stop === 54) {
    return (
      0.55 * Math.exp(-((a - 2.15) ** 2) * 0.97) +
      0.11 * Math.sin(s * 0.45 + time * 2.4 + x * 0.46) +
      0.042 * Math.cos(s * 0.81 - time * 2 + x)
    )
  }
  if (r.stop === 57) return altitude(r, s) + Math.max(0, a - 2.9) ** 2 * 0.28
  if (r.stop === 56) return altitude(r, s) + Math.max(0, a - 5) ** 2 * 0.15
  if (r.stop === 55) return altitude(r, s) + 0.13 * Math.sin(x * 0.57 + s * 0.26)
  return altitude(r, s)
}
export function bank(r: Run, s: number, x: number, time: number) {
  return Math.atan((surface(r, s, x + 0.1, time) - surface(r, s, x - 0.1, time)) * 5)
}
export function grade(r: Run, s: number, x: number, time: number) {
  return Math.atan((surface(r, s + 1, x, time) - surface(r, s - 1, x, time)) * 0.5)
}
export function ramp(r: Run, m: Marker, s: number, x: number) {
  if (!jumps(r) && !m.feature) return 0
  const dz = m.s - s
  if (dz < 0 || dz > 6.5) return 0
  return (
    (1 - dz / 6.5) ** 1.55 *
    (r.stop === 54 ? 1.18 : lipHeight(m.feature)) *
    curve((m.radius + 0.52 - Math.abs(x - m.x)) / 0.58)
  )
}
// Scale the score against a full route even when the participant times out.
export const maxPoints = (r: Run) => 99 * r.count + 80
export const rating = (r: Run, points: number) => Math.round(clamp(points / maxPoints(r), 0, 1) * 100)
