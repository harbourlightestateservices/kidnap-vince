import { clearCast } from '../shared/boat'
import { bullShift, reelLength, remountMs } from '../shared/activities'
import { fishRun } from '../shared/charter'
import { clamp, type Driver, type World } from '../shared/sim'

function ease(u: number) {
  const x = clamp(u, 0, 1)
  return x * x * (3 - 2 * x)
}

export const castLaunchMs = 390
export const splashMs = castLaunchMs + 780

// firedAt and the bite deadline move together while an activity is paused.
export function castFrame(p: Driver, now: number) {
  const ms = p.work && p.firedAt !== undefined ? Math.max(0, now - p.firedAt) : Infinity
  const flight = clamp((ms - castLaunchMs) / 780, 0, 1)
  const splash = clamp((ms - splashMs) / 460, 0, 1)
  const fighting = !!p.work && now > p.until
  const run = fighting ? fishRun(p, now) : undefined
  const tug = run ? Math.sin((now - p.until) * 0.013) * (0.55 + 0.55 * run.surge) : 0
  const reeled = clamp((p.work - 1) / reelLength(p.extra), 0, 1)
  const pull = run ? p.energy * 0.17 + tug * 0.035 + run.surge * 0.034 : 0
  return {
    swing:
      0.61 * (ease(ms / 235) - ease((ms - 235) / 155)) -
      0.17 * (ease((ms - 260) / 180) - ease((ms - 440) / 330)) +
      pull,
    released: ms >= castLaunchMs,
    reeled,
    yaw: run?.yaw ?? p.angle,
    bend: pull + 0.043 * reeled,
    flight,
    splash,
    distance: 2 + (p.extra - 2) * flight - (p.extra - 3.11) * reeled,
    height: 0.12 + (1 - flight) * (1.35 + 6.03 * flight) - tug * 0.16,
    crank: 6 * Math.PI * reeled,
  }
}

// The lure hangs from the final eyelet, keeping its position continuous
// through release. It leaves the rod over the first quarter of the arc.
export function castPoint(
  p: Driver,
  tip: { x: number; y: number; z: number },
  cast: ReturnType<typeof castFrame>,
) {
  const free = ease(cast.flight / 0.31)
  const x = p.x + Math.sin(cast.yaw) * cast.distance,
    z = p.z + clearCast(-Math.cos(cast.yaw) * cast.distance)
  return {
    x: tip.x + (x - tip.x) * free,
    y: cast.height + (tip.y - 0.54 - 1.47) * (1 - free),
    z: tip.z + (z - tip.z) * free,
  }
}

// The control angle determines casting distance. Compress the view angle
// slightly so both a high cast and the return stay above the bow rail.
export function castPitch(p: Driver, pitch: number, now: number) {
  const base = clamp(pitch, -0.53, 0.3) * 0.56 - 0.192
  const hoist = p.work
    ? ease((p.work - 1) / reelLength(p.extra))
    : p.tag.startsWith('Landed')
      ? ease((p.until - now) / 820)
      : 0
  return base + (-0.417 - base) * hoist
}

export function bullFrame(w: World, p: Driver, now: number) {
  if (w.step !== 'activity' || w.stop !== 8 || !w.goal || !p.inside || p.finish || p.arrestedAt)
    return { pitch: 0, roll: 0 }
  const t = Math.max(0, now - w.goal) / 1000
  const level = Math.min(2, Math.floor(t / 20))
  const pitch =
    0.104 * Math.sin(t * 5) +
    (0.032 + level * 0.021) * Math.sin(t * 7.4 + 0.73) -
    0.123 * bullShift(t, p.saddle?.since)
  return { pitch, roll: clamp(p.angle * 0.29, -0.62, 0.62) }
}

export function tossFrame(p: Driver, now: number, reduced = false) {
  if (!p.finish) return { x: 0, lift: 0, tilt: 0, pull: 0, seat: 0 }
  const age = clamp(1 - (p.until - now) / remountMs, 0, 1)
  const side = p.saddle?.side || 1
  const shift = reduced ? 1 : ease(age / 0.252) * (1 - ease((age - 0.736) / 0.264))
  const jump = reduced ? 0 : Math.sin(clamp(age / 0.252, 0, 1) * Math.PI)
  const pull = reduced ? 0 : ease(age / 0.154) * (1 - ease((age - 0.776) / 0.224))
  return {
    x: side * 1.14 * shift,
    lift: 0.91 * jump - 0.331 * shift,
    tilt: side * (-0.57 * jump + 0.18 * shift),
    pull,
    seat: shift,
  }
}
