import { altitude, clamp, curve, sample, type Marker, type Run } from './alpine-course.ts'
import type { Rider } from './alpine.ts'

const { abs, exp, max, min, round, sin } = Math
const tau = Math.PI * 2

// Use the terrain under the rendered fjord to limit dives. At launch the
// cliff drops away before the glider crosses the top of the first ridge.
export function fjordFloor(r: Run, s: number, x: number) {
  const start = altitude(r, 0)
  if (s < 0) return start - 0.8
  if (s > r.length - 18) return -0.24 + 0.28 * curve((s - r.length + 18) / 9)
  const ridge = (1 - curve(s / 7)) * (start - 0.8)
  const b = abs(x)
  const k = curve((b - 11) / 26) * curve((r.length - s - 8) / 55)
  const rim = (altitude(r, s) + 27 + 16 * sin(s * 0.05 + x * 0.15) + 8 * sin(s * 0.12 + x * 0.09)) * k
  return max(0, ridge, rim) - 0.3
}

// Same moving wind field for every pilot, the ribbons and the HUD.
// Crosswind is measured in m/s. A roll briefly cuts its effect.
export function crossWind(r: Run, seed: number, s: number, t: number) {
  const phase = tau * sample(seed, 8921)
  const speed = r.stop === 58 ? 1.42 : 1.69
  return speed * sin(phase + s * 0.049 - t * 0.00019) + 0.69 * sin(s * 0.118 + t * 0.00157 - phase)
}

export function turbulence(r: Run, seed: number, s: number, t: number) {
  const phase = tau * sample(seed, 8953)
  const lift = sin(s * 0.074 - t * 0.00032 + phase) + 0.53 * sin(s * 0.163 + phase + t * 0.00106)
  return lift * (r.stop === 58 ? 1.09 : 0.714)
}

export function steerFlight(
  r: Run,
  seed: number,
  p: Rider,
  t: number,
  dt: number,
  go: number,
  control: number,
) {
  const glide = r.stop === 58
  const flare = p.flare !== undefined ? 1 - curve((t - p.flare) / 1140) : 0
  const thermal = p.thermal !== undefined ? 1 - curve((t - p.thermal) / 750) : 0
  const approach = p.next === r.count ? 1 - curve((r.length - p.s) / (r.pace * 2.26)) : 0
  const wind = turbulence(r, seed, p.s, t) * (1 - 0.82 * approach)
  const sink = p.y * (0.084 + approach * 0.79)
  const pitch = go * r.steer * 0.67 * control - sink + wind + thermal * 2.94
  const response = glide ? 3.35 : 4.6
  p.vy += (pitch * (1 - 0.79 * flare) - p.vy) * (1 - exp(-response * dt))
  p.y = clamp(p.y + p.vy * dt, -10, 10)
  const roll = glide ? 0 : 1 - curve((t - p.move) / 815)
  return crossWind(r, seed, p.s, t) * (1 - roll * 0.76) * (1 - approach * 0.54)
}

export function flyThrough(r: Run, p: Rider, t: number, timing: number) {
  if (r.stop === 58) {
    // Flaring over the centre of a column keeps the wing in rising air.
    if (timing > 0.53) p.thermal = round(t)
    p.vy = max(p.vy, 2.41 + timing * 4.42)
    p.speed = min(r.pace * 1.26, p.speed + r.pace * (0.089 - timing * 0.077))
    p.style = timing > 0.8 ? 'Thermal lift' : timing ? 'Flare' : 'Thermal'
  } else {
    p.speed = min(r.pace * 1.37, p.speed + r.pace * (0.036 + timing * 0.171))
    p.style = timing > 0.8 ? 'Power roll' : timing ? 'Roll' : 'Through'
  }
}

// The upper half of a thermal is open to make room for the canopy.
// Rings on the wingsuit run have a continuous solid rim.
export function clipRing(r: Run, p: Rider, m: Marker, dist: number, t: number) {
  if (r.stop === 58 && p.y - m.y > 0.38 * m.radius) return false
  if (dist < m.radius || dist - m.radius > 0.53) return false
  p.vx = (3.48 * (p.x - m.x)) / dist
  p.vy = (3.15 * (p.y - m.y)) / dist
  p.hit = round(t)
  p.speed *= 0.69
  p.chain = 0
  p.style = 'Clipped rim'
  return true
}

export const flareLead = 510
export const targetRings = [11, 8, 5, 2.6] as const
export const targetHeight = (radius: number) => 0.235 - radius * 0.013

export function standUp(r: Run, p: Rider) {
  return p.next < r.count ? 0 : 1 - curve((r.length - p.s) / (r.pace * 0.83))
}

export function deployment(r: Run, p: Rider) {
  if (r.stop !== 59 || p.next < r.count) return 0
  return curve((p.s - r.length + r.pace * 1.69) / (r.pace * 0.874))
}

export function approach(r: Run, p: Rider, t: number, go: number, locked: boolean) {
  const finish = p.next === r.count
  const distance = r.length - p.s
  const feet = (r.stop === 58 ? 0.89 : 0.19) * (1 - standUp(r, p))
  let floor = fjordFloor(r, p.s, p.x)
  if (distance <= targetRings[0]) {
    const toCentre = Math.hypot(distance, p.x)
    for (const radius of targetRings) if (toCentre < radius) floor = targetHeight(radius)
  }
  const ground = floor - altitude(r, p.s) + feet
  if (finish && distance < r.pace * 0.72) {
    // Remember a steep approach even after the skids have reached the beach.
    const flaring = p.flare !== undefined && t - p.flare < 860
    const hard = max(abs(go) * 0.88, abs(p.vy) / 7.1, abs(p.y) / 6.1)
    p.rough = max(p.rough ?? 0, locked ? 1 : clamp((hard - 0.44) * (flaring ? 1.23 : 2.1), 0, 1))
    const u = curve(distance / (r.pace * 0.72))
    p.y = min(p.y, ground + 9.9 * u)
  }
  if (p.y < ground) {
    p.y = ground
    p.vy = max(0, p.vy)
  }
}

export function landingScore(r: Run, p: Rider, pace: number) {
  const centre = clamp(1 - abs(p.x) / 11, 0, 1)
  const error = p.flare === undefined ? Infinity : abs(p.finish - p.flare - flareLead)
  const flare = clamp((427 - error) / 267, 0, 1)
  const control = 1 - 0.74 * (p.rough ?? 0)
  p.style = control < 0.61 ? 'Hard landing' : centre > 0.76 && flare > 0.8 ? 'Bullseye' : 'Touchdown'
  return ((44 + 16 * flare) * centre + 20 * pace) * control
}
