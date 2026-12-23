import { angle, clamp, type Driver } from './sim.ts'
import { castDistance, reelLength, sailingMs } from './activities.ts'

export interface FishingLine {
  school: boolean
  rod: number
}

// Disturbances move relative to the casting rail. Every angler gets the
// same range and bearing, regardless of which end of the boat they occupy.
export function school(seconds: number) {
  const t = Math.max(0, seconds - sailingMs / 1000)
  return {
    yaw: angle(Math.PI + 0.225 * Math.sin(0.47 * t + 0.35)),
    range: 9.8 + 3.81 * Math.sin(0.38 * t),
  }
}

export function onSchool(aim: Pick<Driver, 'yaw' | 'pitch'>, seconds: number) {
  const q = school(seconds)
  const range = castDistance(aim.pitch)
  const forward = range * Math.cos(aim.yaw - q.yaw)
  const side = range * Math.sin(aim.yaw - q.yaw)
  return Math.hypot(forward - q.range, side) <= 1.36
}

export const rodBearing = (p: Pick<Driver, 'yaw' | 'line'>) => angle(p.yaw + (p.line?.rod ?? 0))

// Mackerel dart, cod weave and halibut make longer, stronger runs.
// The bite deadline pauses with the round, as do the float and rod.
export function fishRun(p: Driver, now: number) {
  const age = p.work ? Math.max(0, (now - p.until) / 1000) : 0
  const kind = p.extra < 7 ? 0 : p.extra < 12 ? 1 : 2
  const phase = age * [3.2, 1.93, 1.32][kind]
  const direction = p.tries % 2 ? 1 : -1
  const left = 1 - clamp((p.work - 1) / reelLength(p.extra), 0, 1)
  const offset = (0.82 * Math.sin(phase) + 0.18 * Math.sin(phase * 1.73)) * direction
  const side = clamp(age * 2, 0, 1) * offset * [0.19, 0.205, 0.214][kind] * (0.66 + 0.34 * left)
  const yaw = angle(p.angle + side)
  const surge = 0.5 + 0.5 * Math.sin(phase * 1.68 + p.tries * 1.4 + p.progress * 0.48)
  const error = angle(yaw - rodBearing(p))
  const alignment = clamp(1 - Math.abs(error) / 0.21, 0, 1)
  return { yaw, surge, error, alignment }
}
