// Generate the same flight path on the client and in the room. Only the seed
// and next wave number travel with a snapshot. Coordinates are metres in a
// horizontal plane, with camera-up pointing down negative Z.
export const airRadius = 5.55
export const leapBy = 1780
export const steerAt = 3960
export const revealTime = 4740
export const rollTime = 540
export const recharge = 3750
export const deployment = 4460
export const finals = 21
export const maxWaves = finals + 5
export const firstStrike = 8150
export const tau = Math.PI * 2
const { sin, cos, min, max, hypot } = Math
export type Position = { x: number; z: number }
export type Hazard = 'plane' | 'gulls' | 'balloon' | 'parcel' | 'storm' | 'eye'
export interface Zone extends Position {
  // A capsule extends l metres either side along the given axis. l = 0 is
  // a circle. For storm clouds and the final eye, the inside is safe.
  angle: number
  radius: number
  half: number
}
export interface Wave {
  index: number
  kind: Hazard
  zones: Zone[]
  at: number
  open: number
  pattern?: 'split' | 'wedge' | 'convoy' | 'diamond'
  /** Peak crosswind in metres per second, in the same axes as steering. */
  wind?: Position
}
export function gust(w: Wave, t: number) {
  if (!w.wind || t <= w.open || t >= w.at) return 0
  const u = (t - w.open) / (w.at - w.open)
  return sin(Math.PI * u) ** 2
}
export const safeInside = (kind: Hazard) => kind === 'storm' || kind === 'eye'
export function sample(seed: number, wave: number, k: number) {
  let n = Math.imul(134775813, seed + 1) ^ Math.imul(1597334677, wave + 3) ^ Math.imul(2246822519, k + 1)
  n = Math.imul(n ^ (n >>> 15), 3266489917)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
const strikes = [firstStrike]
for (let i = 1; i < maxWaves; i++)
  strikes.push(strikes[i - 1] + (i >= finals ? 1850 : max(1610, 3500 - i * 118)))
export const strikeAt = (i: number) => strikes[i]
export const limit = strikes[maxWaves - 1] + deployment + 200
export function waveAt(seed: number, index: number): Wave {
  const at = strikes[index],
    open = index === 0 ? revealTime : strikes[index - 1]
  const rng = (j: number) => sample(seed, index, j)
  const power = min(1, index / finals)
  const spin = rng(0) * tau
  const kind: Hazard =
    index >= finals
      ? 'eye'
      : index % 5 === 4
        ? 'storm'
        : (['plane', 'balloon', 'gulls', 'parcel'] as const)[
            ((index % 5) + ((seed + Math.floor(index / 5)) % 4)) % 4
          ]
  const zones: Zone[] = []
  let pattern: Wave['pattern']
  const second = index >= 5 && (Math.floor(index / 5) + seed) % 2 === 1
  function add(x: number, z: number, radius: number, half = 0, theta = 0) {
    zones.push({
      x: x * cos(spin) - z * sin(spin),
      z: x * sin(spin) + z * cos(spin),
      angle: theta + spin,
      radius,
      half,
    })
  }
  if (kind === 'eye') {
    // Closing eye. The diver farthest from the centre at the bell is out.
    add(1.82 + 0.62 * rng(1), 0, 2.27 - 0.133 * (index - finals))
  } else if (kind === 'storm') {
    add(1.63 + power * 0.94, 0, 3.524 - power * 1.13)
  } else if (second && kind === 'plane') {
    // Two wing tips flank a central slot. A trailing plane closes one end.
    pattern = 'split'
    for (const s of [-1, 1]) add(0, s * 2.53, 1.18 + 0.44 * power, 4.68)
    if (index >= 12) add(rng(1) > 0.5 ? 4.76 : -4.76, 0, 0.92, 2.314, Math.PI / 2)
  } else if (second && kind === 'gulls') {
    pattern = 'wedge'
    for (const s of [-1, 1]) add(2.42 * s, -0.68, 1.19 + 0.34 * power, 2.93, s * 0.59)
    if (index >= 11) add(0, 3.91, 1.27, 2.65)
  } else if (second) {
    // Alternating offset columns or a tight central diamond. Keep an
    // outside route even once the centre fills up in the final third.
    pattern = kind === 'parcel' ? 'diamond' : 'convoy'
    const shift = rng(2) * 0.56 - 0.28
    for (const s of [-1, 1]) {
      if (pattern === 'diamond') {
        add(s * 2.98, shift, 1.52 + power * 0.61)
        add(-shift, s * 2.95, 1.63 + power * 0.55)
      } else {
        for (const dir of [-1, 1]) add(s * 2.67, dir * 2.27 + s * 0.33, 1.81 + power * 0.46)
      }
    }
    if (index >= 12) add(0, 0, 1.323 + 0.26 * power)
  } else if (kind === 'plane') {
    add(0, (rng(1) - 0.5) * 2.11, 1.31 + power * 0.426, 5.673)
    if (index >= 6) add(0.381, (rng(2) > 0.5 ? 1 : -1) * 2.676, 0.89, 3.266, 1.41 + rng(3) * 0.3)
  } else if (kind === 'gulls') {
    const gap = 1.756 + 0.68 * rng(4)
    for (const sign of [-1, 1])
      add(
        (rng(2 + sign) - 0.5) * 1.42,
        gap * sign,
        1.06 + power * 0.45,
        3.77,
        sign * (rng(7 + sign) - 0.5) * 1.05,
      )
    if (index >= 8) add((rng(5) > 0.5 ? 1 : -1) * 4.465, 0, 1.176, 1.8, 1.571)
  } else {
    const count = (kind === 'parcel' ? 3 : 2) + (index >= 6 ? 1 : 0) + (index >= 14 ? 1 : 0)
    for (let k = 0; k < count; k++) {
      const a = (k * tau) / count + 0.25 * rng(k + 2)
      const d = 2.086 + rng(k + 8) * 1.276 + power * 0.56
      add(d * cos(a), d * sin(a), (kind === 'parcel' ? 1.731 : 2.06) + power * 0.565, 0, a)
    }
    if (index >= 8) add(0, 0, 1.56)
  }
  const w: Wave = { index, kind, zones, at, open, pattern }
  if (index < finals && (kind === 'storm' || (index > 8 && index % 3 === 1))) {
    const force = 1.95 + 1.48 * power
    // A crosswind never pushes directly away from a storm entrance.
    const direction = spin + (rng(61) > 0.5 ? 1 : -1) * Math.PI * 0.5
    w.wind = { x: force * cos(direction), z: force * sin(direction) }
  }
  return w
}
export function zoneDistance(zone: Zone, x: number, z: number) {
  const dx = x - zone.x,
    dz = z - zone.z
  if (zone.half === 0) return hypot(dx, dz) - zone.radius
  const ux = cos(zone.angle),
    uz = sin(zone.angle)
  const along = max(-zone.half, min(zone.half, dx * ux + dz * uz))
  return hypot(dx - along * ux, dz - along * uz) - zone.radius
}
export function clearance(w: Wave, x: number, z: number) {
  let nearest = Infinity
  for (const zone of w.zones) nearest = min(nearest, zoneDistance(zone, x, z))
  return safeInside(w.kind) ? -nearest : nearest
}
// Vertical travel from rest, with quadratic drag. This drives both the
// approaching objects and altimeter. Match time freezes during interruptions.
export function distanceFallen(ms: number) {
  const seconds = max(0, ms) * 0.001,
    terminal = 49,
    g = 9.81
  return ((terminal * terminal) / g) * Math.log(Math.cosh((g * seconds) / terminal))
}
// Everyone meets the gates on the same flight clock. Local exit timing
// animates the jump from the cabin without advancing the shared course.
export const courseDistance = (t: number) => distanceFallen(t - 817)
