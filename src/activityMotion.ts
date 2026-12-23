import { clearCast } from '../shared/boat'
import { remountMs } from '../shared/activities'
import { rodeo } from '../shared/rodeo'
import { fishRun, landingMs, lineLength } from '../shared/charter'
import { clamp, type Driver, type World } from '../shared/sim'

function ease(u: number) {
  const x = clamp(u, 0, 1)
  return x * x * (3 - 2 * x)
}

export const castLaunchMs = 390
export const splashMs = castLaunchMs + 780

// Lateral speed builds with time in the air. A cast records the gust on
// release, so weather or camera changes cannot move the float mid-flight.
export function castPath(yaw: number, range: number, drift: number, flight: number) {
  return {
    flight,
    yaw: yaw - drift * (1 - flight),
    distance: 2 + (range - 2) * flight,
    height: 0.12 + (1 - flight) * (1.35 + 6.03 * flight),
  }
}

// firedAt and the bite deadline move together while an activity is paused.
export function castFrame(p: Driver, now: number) {
  const ms = p.work && p.firedAt !== undefined ? Math.max(0, now - p.firedAt) : Infinity
  const flight = clamp((ms - castLaunchMs) / 780, 0, 1)
  const splash = clamp((ms - splashMs) / 460, 0, 1)
  const arc = castPath(p.angle, p.extra, p.line?.drift ?? 0, flight)
  const fighting = !!p.work && now >= p.until
  const run = fighting ? fishRun(p, now) : undefined
  const tug = run ? Math.sin((now - p.until) * 0.013) * (0.55 + 0.55 * run.surge) : 0
  const reeled = clamp((p.work - 1) / lineLength(p), 0, 1)
  const hoist = run ? ease((reeled - 0.78) / 0.22) : 0
  const drag = run?.running ? Math.min(1, 2.3 * Math.sin(Math.PI * run.dive)) * (1 - hoist) : 0
  const pull = run ? p.energy * 0.17 + tug * 0.035 + run.surge * 0.034 + drag * 0.093 : 0
  return {
    run,
    swing:
      0.61 * (ease(ms / 235) - ease((ms - 235) / 155)) -
      0.17 * (ease((ms - 260) / 180) - ease((ms - 440) / 330)) +
      pull,
    released: ms >= castLaunchMs,
    reeled,
    hoist,
    yaw: run?.yaw ?? arc.yaw,
    bend: pull + 0.043 * reeled,
    flight,
    splash,
    distance: arc.distance - (p.extra - 3.11) * reeled,
    height: arc.height - tug * 0.16 + hoist * 1.69 - drag * 0.31,
    crank: 6 * Math.PI * reeled,
  }
}

// The lure hangs from the final eyelet, keeping its position continuous
// through release. It leaves the rod over the first quarter of the arc.
export function castPoint(
  p: Driver,
  tip: { x: number; y: number; z: number },
  cast: ReturnType<typeof castPath>,
  drop = 0.54,
) {
  const free = ease(cast.flight / 0.31)
  const x = p.x + Math.sin(cast.yaw) * cast.distance,
    z = p.z + clearCast(-Math.cos(cast.yaw) * cast.distance)
  return {
    x: tip.x + (x - tip.x) * free,
    y: cast.height + (tip.y - drop - 1.47) * (1 - free),
    z: tip.z + (z - tip.z) * free,
  }
}

// The control angle determines casting distance. Compress the view angle
// slightly so both a high cast and the return stay above the bow rail.
export function castPitch(p: Driver, pitch: number, now: number, aspect = 1) {
  const base = clamp(pitch, -0.53, 0.3) * 0.56 - 0.192
  const hoist = p.work
    ? ease((p.work - 1) / lineLength(p))
    : p.tag.startsWith('Landed')
      ? ease((p.until - now) / landingMs)
      : 0
  return base + (-0.417 - base) * hoist - 0.091 * clamp((0.92 - aspect) / 0.31, 0, 1)
}

export function bullFrame(w: World, p: Driver, now: number): {
  pitch: number; roll: number; lift?: number; twist?: number
} {
  if (w.step !== 'activity' || w.stop !== 8 || !w.goal || !p.inside || p.finish || p.arrestedAt)
    return { pitch: 0, roll: 0 }
  const t = Math.max(0, now - w.goal) / 1000
  const level = Math.min(2, Math.floor(t / 20))
  const motor = rodeo(w, t, p.saddle?.since)
  const pitch =
    0.104 * Math.sin(t * 5) +
    (0.032 + level * 0.021) * Math.sin(t * 7.4 + 0.73) -
    0.123 * motor.shift + motor.pitch
  return { pitch, roll: clamp(p.angle * 0.29, -0.62, 0.62), lift: motor.lift, twist: motor.twist }
}

export function tossFrame(p: Driver, now: number, reduced = false) {
  if (!p.finish) return { x: 0, lift: 0, tilt: 0, pull: 0, seat: 0, impact: 0, rise: 0, flight: 0 }
  const age = reduced ? 1.35 : clamp(remountMs - (p.until - now), 0, remountMs) / 1000
  const side = p.saddle?.side || 1
  const air = clamp(age / 0.69, 0, 1)
  const flight = Math.sin(air * Math.PI)
  const impact = Math.sin(clamp((age - 0.69) / 0.24, 0, 1) * Math.PI)
  const kneel = ease((age - 1.22) / 0.67)
  const vault = clamp((age - 1.91) / 0.69, 0, 1)
  const rise = kneel * (1 - ease(vault))
  const shift = (1 - (1 - air) ** 1.6) * (1 - ease(vault))
  const pull = reduced ? 0 : ease(age / 0.39) * (1 - ease((age - 1.97) / 0.63))
  return {
    x: side * 1.14 * shift,
    // A ballistic flight from the saddle to the mat, a damped bounce,
    // then a planted knee and a much lower hop up into the stirrup.
    lift: 2.84 * air * (1 - air) - 0.75 * air * (1 - ease(vault))
      + 0.081 * impact + 0.317 * rise + 0.226 * Math.sin(Math.PI * vault),
    tilt: side * (-0.76 * shift - 0.17 * flight + 0.86 * rise + 0.14 * impact),
    pull,
    seat: shift,
    impact,
    rise,
    flight,
  }
}
