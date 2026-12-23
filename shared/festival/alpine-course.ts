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
    length: 538,
    count: 20,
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
    length: 744,
    count: 15,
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
    length: 888,
    count: 26,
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
    length: 770,
    count: 16,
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
    length: 1040,
    count: 25,
    edge: 4.6,
    steer: 6.9,
    start: 1380,
    radius: 2.12,
    action: 'Kick',
    goal: 'Race over the green strips',
  },
  58: {
    stop: 58,
    name: 'Thermal lift',
    pace: 11.8,
    length: 708,
    count: 18,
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
    length: 1560,
    count: 24,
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
  pro?: boolean
  sled?: SledFeature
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
  const u = (n + 1) / (r.count + 1)
  const s = r.length * (park(r) ? u : u + 0.12 * u * (1 - u))
  const side = direction * (0.44 + spread * 0.31)
  // Keep a clear centre channel for the boat. A longer lead into the
  // first two turns lets the rider learn the controls before the sprint.
  const x =
    r.stop === 54
      ? direction * (4.63 + spread * 1.42)
      : r.stop === 53
        ? direction * (2.92 + spread * 1.58)
        : side * r.edge * (flight(r) ? 0.77 : 1)
  let y = 0
  if (flight(r)) y = (n % 4 === 1 || n % 4 === 2 ? 1 : -1) * (1.4 + rise * (r.stop === 58 ? 3.3 : 3.8))
  const m: Marker = { s, x, y, feature: parkFeature(r, n), radius: r.radius * (1.085 - (0.21 * n) / (r.count - 1)) }
  if (r.stop === 57) m.sled = sledFeature(seed, n)
  return m
}

export type SledFeature = 'jump' | 'chicane' | 'boost'
export function sledFeature(seed: number, n: number): SledFeature {
  if (n < 2 || n % 2) return 'boost'
  const i = (n - 2) / 2
  const swap = sample(seed, 3460 + Math.floor(i / 2)) < 0.5
  return (i % 2 === 0) === swap ? 'jump' : 'chicane'
}
export const barrierAt = (m: Marker) => -Math.sign(m.x) * 2.2
export const barrierWidth = 2.78

// At a fork both lines share the takeoff distance. A narrower tower
// faces each kicker and a round rail faces each box. The same flick
// works on either side, so riders can change their mind on the approach.
export const proBonus = 16
export function fork(r: Run, seed: number, n: number, main?: Marker): Marker | undefined {
  if (!park(r) || n < 2 || n >= r.count) return
  const m = main ?? marker(r, seed, n)
  if (m.feature !== 'kicker' && m.feature !== 'box') return
  return {
    ...m,
    x: -m.x,
    radius: m.radius * 0.56,
    feature: m.feature === 'box' ? 'rail' : 'big air',
    pro: true,
  }
}

// Ungroomed shoulders weave beside the corduroy. The same weight colours
// the snow and resists a turn, so a line can be read without a warning UI.
export function powder(r: Run, s: number, x: number) {
  if (!park(r)) return 0
  const start = r.edge - 3.02 + 0.34 * Math.sin(s * 0.095 + (x < 0 ? 2.44 : 0))
  return curve((Math.abs(x) - start) / 1.87)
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

export const towDistance = 17.3
// A cut shortens the boat's lead. Two passes account for the tow eye
// moving sideways through a bend. The handle sits ahead of the rider.
export function towLead(r: Run, s: number, x: number, y = 0) {
  const reach = towDistance - 0.96 - 0.83
  const handX = bend(r, s) + x
  let lead = towDistance
  for (let i = 0; i < 2; i++) {
    const angle = heading(r, s + lead)
    const cross = bend(r, s + lead) - 0.83 * Math.sin(angle) - handX
    lead = 0.96 + 0.83 * Math.cos(angle) +
      Math.sqrt(Math.max(100, reach * reach - cross * cross - (1.74 - y) ** 2))
  }
  return lead
}
export const wakeRidge = (trail: number) => 0.92 + Math.max(0, trail) * 0.176
export const surfCrest = (s: number, t: number) =>
  -5.62 + 0.83 * Math.sin(s * 0.066 - t * 0.51) + 0.26 * Math.cos(s * 0.106 + t * 0.32)
export const waveSize = (s: number, t: number) =>
  2.26 + 0.43 * Math.sin(s * 0.051 - t * 0.225) + 0.21 * Math.cos(s * 0.125 + t * 0.182)
export const curlAt = (s: number, time: number) =>
  curve(0.48 + 0.61 * Math.sin(s * 0.084 - time * 0.68) + 0.19 * Math.sin(s * 0.203 + time * 0.36))
// The face closes at the foot of the curling lip. Allow the last
// 34 cm beyond a clean gate for its breaking edge and spray.
export const foamLine = (s: number, time: number, curl = curlAt(s, time)) =>
  Math.min(-4.84, surfCrest(s, time) + 0.57 * curl)

// The wave closes out earlier on a steep section. Predict the same
// face for the rider's cue that the referee sees when they cross it.
export function snapLead(m: Marker, arrival: number) {
  const curl = curlAt(m.s, arrival * 0.001)
  return m.x < 0 ? 205 + 211 * curl : 180 + 146 * (1 - curl)
}

export function surface(r: Run, s: number, x: number, time: number, trail = r.stop === 54 ? towLead(r, s, x) : towDistance) {
  const a = Math.abs(x)
  if (r.stop === 53) {
    const t = x - surfCrest(s, time)
    const face = waveSize(s, time) * Math.exp(-t * t * (t < 0 ? 0.032 : 0.026))
    // Long swells lift the board. Fine chop is shading, not a second
    // high-frequency pitch input into both the feet and the camera.
    return (
      face +
      0.146 * Math.sin(s * 0.186 - time * 1.42 + x * 0.187) +
      0.074 * Math.cos(s * 0.261 + time * 0.71 - x * 0.31)
    )
  }
  if (r.stop === 54) {
    const distance = a - wakeRidge(trail)
    const wake = curve(trail / 4) * (1 - curve((trail - 21) / 23))
    return (
      0.39 * wake * Math.exp(-distance * distance * 0.94) +
      0.059 * Math.sin(s * 0.246 + time * 1.5 + x * 0.31) +
      0.033 * Math.cos(s * 0.341 - time * 1.13 + x * 0.55)
    )
  }
  if (r.stop === 57) return altitude(r, s) + Math.max(0, a - 2.9) ** 2 * 0.28
  if (r.stop === 56) return altitude(r, s) + Math.max(0, a - 5) ** 2 * 0.15
  if (r.stop === 55) return altitude(r, s) + 0.13 * Math.sin(x * 0.57 + s * 0.26)
  return altitude(r, s)
}
export function bank(r: Run, s: number, x: number, time: number, trail = r.stop === 54 ? towLead(r, s, x) : towDistance) {
  return Math.atan((surface(r, s, x + 0.1, time, trail) - surface(r, s, x - 0.1, time, trail)) * 5)
}
export function grade(r: Run, s: number, x: number, time: number) {
  return Math.atan((surface(r, s + 1, x, time) - surface(r, s - 1, x, time)) * 0.5)
}
// A quadratic kicker has a steeper tangent toward the lip. Invert its
// height curve so replicas and replay cameras can recover the pitch too.
export function wakePitch(height: number) {
  const u = clamp((height - 0.105) / 1.345, 0, 1)
  return Math.atan((1.345 / 6.5) * Math.sqrt(0.27 ** 2 + 4 * 0.73 * u))
}
export function deckSurface(r: Run, m: Marker, s: number, x: number, time: number): number {
  if (r.stop !== 54) return surface(r, s, x, time) + ramp(r, m, s, x)
  const u = clamp(1 - (m.s - s) / 6.5, 0, 1)
  return 0.105 + 1.345 * (0.27 * u + 0.73 * u * u) + 0.023 * Math.sin(m.s * 0.413 + time * 1.07)
}
export function ramp(r: Run, m: Marker, s: number, x: number, time = 0): number {
  if (!jumps(r) && !m.feature && m.sled !== 'jump') return 0
  const dz = m.s - s
  if (dz < 0 || dz > 6.5) return 0
  if (r.stop === 54) {
    const delta = deckSurface(r, m, s, x, time) - surface(r, s, x, time)
    return Math.max(0, delta) * curve((6.5 - dz) / 1.28) * curve((m.radius + 0.26 - Math.abs(x - m.x)) / 0.32)
  }
  const height = m.sled === 'jump' ? 0.92 : lipHeight(m.feature)
  return (1 - dz / 6.5) ** 1.55 * height * curve((m.radius + 0.52 - Math.abs(x - m.x)) / 0.58)
}
// Scale the score against a full route even when the participant times out.
export const maxPoints = (r: Run) => 99 * r.count + 80
export const rating = (r: Run, points: number) => Math.round(clamp(points / maxPoints(r), 0, 1) * 100)
