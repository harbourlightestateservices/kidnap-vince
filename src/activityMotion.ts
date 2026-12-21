import { reelLength } from '../shared/activities'
import { clamp, type Driver, type World } from '../shared/sim'

function ease(u: number) {
  const x = clamp(u, 0, 1)
  return x * x * (3 - 2 * x)
}

const launch = 390
export const splashMs = launch + 780

// firedAt and the bite deadline move together while an activity is paused.
export function castFrame(p: Driver, now: number) {
  const ms = p.work && p.firedAt !== undefined ? Math.max(0, now - p.firedAt) : Infinity
  const flight = clamp((ms - launch) / 780, 0, 1)
  const splash = clamp((ms - splashMs) / 460, 0, 1)
  const tug = p.work && now > p.until ? Math.sin((now - p.until) * 0.013) : 0
  const reeled = clamp((p.work - 1) / reelLength(p.extra), 0, 1)
  const pull = p.work && now > p.until ? p.energy * 0.17 + tug * 0.035 : 0
  return {
    swing:
      0.61 * (ease(ms / 235) - ease((ms - 235) / 155)) -
      0.17 * (ease((ms - 260) / 180) - ease((ms - 440) / 330)) +
      pull,
    released: ms >= launch,
    flight,
    splash,
    distance: 2 + (p.extra - 2) * flight - (p.extra - 2.55) * reeled,
    height: 0.12 + (1 - flight) * (1.35 + 3.8 * flight) - tug * 0.16,
    crank: 6 * Math.PI * reeled,
  }
}

export function bullFrame(w: World, p: Driver, now: number) {
  if (w.step !== 'activity' || w.stop !== 8 || !w.goal || !p.inside || p.finish || p.arrestedAt)
    return { pitch: 0, roll: 0 }
  const t = Math.max(0, now - w.goal) / 1000
  return { pitch: 0.14 * Math.sin(t * 5), roll: p.angle * 0.29 }
}
