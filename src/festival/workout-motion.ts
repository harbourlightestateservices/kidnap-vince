import { MathUtils } from 'three'
import {
  benchRest,
  flight,
  load,
  rowReturn,
  wallReturn,
  type Bench,
  type Rower,
  type Wall,
} from '../../shared/festival/workout-rules'
import { clamp } from '../../shared/festival/sports-rules'

const { smoothstep: ease, lerp: mix } = MathUtils

export const pressingLoad = (s: Bench, set: number, t: number) =>
  load(s, set) - (!s.slip && s.count && t - s.at < benchRest ? 5 : 0)

export function barPath(s: Bench, t: number) {
  const age = t - s.at
  if (age >= benchRest) return { height: s.height, lean: s.lean }
  const lean = s.endLean ?? 0
  if (!s.slip) return { height: 1 - ease(age, 150, benchRest), lean: lean * (1 - ease(age, 0, 310)) }
  // The rack catches a dropped bar after falling the actual distance
  // pressed. A high slip takes longer to land than a low one.
  const height = s.endHeight ?? 0.295
  const landing = Math.max(65, 1000 * Math.sqrt((2 * 0.308 * height) / 9.81))
  const drop = clamp(age / landing)
  return { height: height * (1 - drop * drop), lean: lean * (1 - ease(drop, 0, 1)) }
}

export function rowPath(s: Rower, t: number) {
  // On release the room already shows the next target. Reconstruct the
  // old one to bring the hands, torso and legs back in reverse order.
  const active = s.held >= 0
  const target = active ? s.target : s.drive - s.error
  const duration = active ? t - s.held : s.drive
  const recover = active ? 1 : 1 - ease(t - s.at, 45, rowReturn(s))
  const pull = clamp((duration / Math.max(1, target)) * (target < 900 ? 0.83 : 1)) * recover
  const drive = ease(pull, 0.17, 0.88)
  const legs = ease(pull, 0, 0.68)
  const finish = ease(pull, 0.5, 1)
  return { drive, legs, finish }
}

export function throwPath(s: Wall, t: number, aim?: { x: number; y: number }) {
  const cycle = wallReturn(s)
  const age = s.at < 0 ? cycle : t - s.at
  const launch = 108,
    forward = flight - launch,
    rebound = cycle - flight - 122
  const out = clamp((age - launch) / forward)
  const back = clamp((age - flight) / rebound)
  const progress = out - back
  const reset = ease(age, cycle - 164, cycle)
  const extension = ease(age, 0, launch) * (1 - reset)
  const u = age >= flight ? back : out
  const seconds = (age >= flight ? rebound : forward) / 1000
  const arc = 4.905 * seconds * seconds * u * (1 - u)
  const cup = mix(1.351 + 0.05 * clamp((aim?.y ?? 0) / 700, -1, 1), 1.562, extension)
  const restZ = -0.63 - 0.272 * extension
  const x = s.x / 1000,
    y = s.y / 1000
  const handX = mix(0.126 * clamp((aim?.x ?? 0) / 1000, -1, 1), x * 0.145, extension)
  const ballX = mix(handX, x, progress)
  const ballY = mix(cup, 1.834 + y, progress) + arc
  const ballZ = mix(restZ, -2.914, progress)
  const spread = ease(out, 0, 0.34) * (1 - ease(back, 0.45, 0.937))
  return { progress, extension, cup, restZ, spread, handX, ballX, ballY, ballZ }
}
