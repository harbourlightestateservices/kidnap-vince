import type { Action, Driver, World } from './sim.ts'
import { intox } from './buzz.ts'

export const axeCount = 9
export const recipeLength = 5
export const recipes: Record<number, string[]> = {
  1: ['Espresso', 'Second shot', 'Steamed milk', 'Foam', 'Caramel'],
  3: ['Blanch', 'Shake basket', 'Turn chips', 'Crisp', 'Drain'],
  5: ['Vanilla', 'Blueberry', 'Vanilla', 'Blueberry', 'Cherry'],
}
export const baskets = ['Jam', 'Plain', 'Butter']
export const snackMargin = (p: Driver, now: number) =>
  ((p.boostUntil || 0) > now ? 0.18 : 0.125) * (1 - 0.63 * intox(p))

export function activityAction(w: World, i: number): Action | undefined {
  const p = w.people[i]
  const direct = (id: string, label: string) => ({ id, label, x: p.x, y: 1, z: p.z, range: 0 })
  switch (w.stop) {
    case 2:
      return direct('fire', 'Tag')
    case 4:
      return p.tries < axeCount ? direct('throw', 'Throw axe') : undefined
    case 6:
      return p.carry === 6 ? direct('cast', p.work ? 'Hold to reel' : 'Cast line') : undefined
    case 8:
      return !p.finish ? direct('brace', 'Hold grip') : undefined
  }
  if (p.tries < recipeLength)
    return direct('prepare', ['', 'Hold to pour', '', 'Lift', '', 'Drop scoop', '', 'Plain'][w.stop])
}

export const laserCountdown = 3000
export const laserWidth = 36,
  laserBack = 11
export function laserSpawn(origin: number, i: number) {
  const [dx, z] = [
    [-14, -20],
    [14, 7],
    [14, -20],
    [-14, 7],
    [-16, -6.5],
    [16, -6.5],
  ][i]
  return { x: origin + dx, z, yaw: Math.atan2(-dx, z + 6.5), pitch: -0.03 }
}

export function targetHeight(tries: number, seconds: number) {
  if (tries < 3) return 1.65 + [0, 0.42, -0.42][tries]
  const final = tries >= 6
  return 1.65 + (final ? 0.68 : 0.46) * Math.sin(seconds * (final ? 2.65 : 1.62) + tries)
}

export const targetZ = -8.11
export type AxeThrow = {
  dx: number
  dy: number
  height: number
  flight: number
  landing: number
  points: number
}

// The reticle and the authoritative throw intersect the same plane. All times
// here are seconds since the round began, so the shot survives a paused clock.
export function axeImpact(p: Pick<Driver, 'x' | 'z' | 'pitch' | 'yaw'>, lane: number) {
  const range = targetZ - p.z,
    cos = -Math.cos(p.yaw),
    speed = 14 * Math.cos(p.pitch)
  const flight = Math.min(1.15, range / (speed * Math.max(0.01, cos)))
  const dx = p.x + Math.sin(p.yaw) * speed * flight - lane
  const height = 1.68 + 14 * Math.sin(p.pitch) * flight - 4.9 * flight ** 2
  return { dx, height, flight, forward: speed * cos * flight >= range - 1e-6 }
}

export function boardHeight(p: Driver, seconds: number) {
  const last = p.throws?.at(-1)
  if (!last) return targetHeight(p.tries, seconds)
  const blend = p.tries === axeCount ? 0 : Math.min(1, Math.max(0, (seconds - last.landing - 0.12) / 0.36))
  const current = targetHeight(p.tries - 1, seconds)
  return current + (targetHeight(p.tries, seconds) - current) * blend
}

export const sailingMs = 8000
export const dockZ = -11.1
export function voyage(w: World, now: number) {
  const remaining = w.limit - now
  const elapsed = now - w.goal
  const underway = w.step === 'activity' && w.stop === 6 && !!w.goal
  const fraction = underway ? Math.max(0, Math.min(1, Math.min(elapsed, remaining) / sailingMs)) : 0
  const distance = 80 * fraction ** 2 * (3 - 2 * fraction)
  return {
    z: w.raid?.pursuit?.kind === 'sea' ? w.raid.pursuit.anchor : dockZ + distance,
    distance,
    returning: underway && remaining < sailingMs,
    fishing: underway && fraction === 1 && remaining > sailingMs,
    wake: 4 * fraction * (1 - fraction),
  }
}

export const castDistance = (pitch: number) => Math.min(15, Math.max(3.6, 11 + 14 * pitch))
export const species = (range: number) => (range < 7 ? 'Mackerel' : range < 12 ? 'Cod' : 'Halibut')
export const reelLength = (range: number) => 1.8 + range * 0.075
export const fallLimit = 1
