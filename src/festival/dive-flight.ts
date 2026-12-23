import * as T from 'three'
import {
  airRadius,
  clearance,
  courseDistance,
  distanceFallen,
  safeInside,
  steerAt,
  tau,
  type Wave,
} from '../../shared/festival/dive-course'
import {
  aimDuration, crossingMargin, flareTarget, projectDiver, type DiveState, type Diver,
} from '../../shared/festival/dive'
import { active } from '../../shared/data'
import type { ViewFrame } from './view'

export type Flight = ViewFrame<DiveState>
export type Pix = { x: number; y: number }
export type Steering = { x: number; z: number; goal?: { x: number; z: number }; braking?: boolean }
const { min, max, cos, sin, hypot } = Math
const { smoothstep, lerp, clamp } = T.MathUtils

// The camera looks forward and down the track. The server's X/Z coordinates
// live in the plane perpendicular to that track. The pilot stays at the eye.
export const pitch = 0.532
export const courseAngle = Math.PI * 0.5 - pitch
const xAxis = new T.Vector3(1, 0, 0)
export function frameSize(w: number, h: number) {
  const wide = w >= 508 && w > 1.135 * h
  const short = wide ? h < 425 : w < 360 || h < 522
  const gap = max(6, min(w * 0.022, h * 0.024, 18))
  const bannerH = clamp(h * 0.092, 38, 63)
  const radar = wide ? clamp(h * 0.222, 80, min(178, w * 0.178)) : clamp(w * 0.292, 86, min(h * 0.267, 143))
  const radius = radar * 0.5
  const px = (radius - 5) / airRadius
  const cx = w - gap - radius,
    cy = gap + radius
  const buttonRadius = wide ? clamp(0.092 * h, 26, 47) : clamp(0.06 * h, 26, 47)
  const rollX = w - gap - buttonRadius - (short ? 4 : 10)
  const rollY = h - gap - buttonRadius - (short ? 4 : 6)
  const bannerW = wide ? min(364, w * 0.386) : w - radar - 3 * gap
  const bannerX = wide ? w * 0.5 : gap + bannerW * 0.5
  return { w, h, wide, short, gap, bannerH, bannerX, bannerW, radar, cx, cy, px, buttonRadius, rollX, rollY }
}
export type Box = ReturnType<typeof frameSize>
export function steerTo(
  camera: T.PerspectiveCamera,
  frame: Box,
  pilot: T.Vector2,
  depth: number,
  x: number,
  y: number,
  ray: T.Vector3,
) {
  const { cx, cy, px, radar, w, h } = frame
  if (Math.hypot(x - cx, y - cy) <= radar * 0.5 + 5) return { x: (x - cx) / px, z: (y - cy) / px }
  ray
    .set((2 * x) / w - 1, 1 - (2 * y) / h, 0.5)
    .unproject(camera)
    .sub(camera.position)
  ray.applyAxisAngle(xAxis, -courseAngle)
  const s = depth / max(0.0001, -ray.y)
  return { x: pilot.x + ray.x * s, z: pilot.y + ray.z * s }
}

export function pilotIndex(f: Flight, prior: number) {
  const d = f.event.data
  if (d.winner >= 0) return d.winner
  const alive = (i: number) => i >= 0 && !!f.s.players[i] && active(f.s.players[i]) && !d.crew[i].out
  if (alive(f.me)) return f.me
  if (f.follow !== undefined && alive(f.follow)) return f.follow
  if (alive(prior)) return prior
  return max(
    0,
    d.crew.findIndex((_, i) => alive(i)),
  )
}

// A moving frame of reference keeps the aircraft, the player's hands and the
// next gate stable through a late join. All distances depend on match time.
export function flightPose(
  t: number,
  jump: number,
  won: number,
  reduced: boolean,
  aspect: number,
  trigger?: number,
) {
  const exit = jump < 0 ? 0 : max(0, t - jump)
  const step = smoothstep(exit, 0, 564)
  const age = won < 0 ? 0 : max(0, t - won)
  const drop = distanceFallen(exit - 498)
  const fly = smoothstep(exit, 450, min(2170, steerAt - max(0, jump)))
  const pull = smoothstep(age, 66, 763)
  const open = smoothstep(age, 483, 1150)
  const glide = smoothstep(age, 1560, 2450)
  const flare = max(
    smoothstep(age, 3270, 3970),
    trigger === undefined ? 0 : smoothstep(age, trigger, trigger + 426),
  )
  const soft = trigger === undefined ? 0 : 1 - smoothstep(Math.abs(trigger - flareTarget), 0, 590)
  const delay = soft * 142
  const feet = smoothstep(age, 3690 + delay, 4080 + delay)
  const settle = smoothstep(age, 3980 + delay, 4280 + delay)
  const intro = smoothstep(t, -4180, -340)
  const dist = clamp(1.43 / aspect, 2.62, 2.79) + 0.623 * (1 - intro)
  const lean = reduced ? 0 : sin(Math.PI * step)
  const hop = reduced ? 0 : sin(Math.PI * clamp((exit - 389) / 705, 0, 1))
  const cabinY = -1.611 + 0.19 * lean - 0.31 * hop + 0.81 * drop
  const cabinZ = lerp(-dist, 2.416, step) + max(0, exit - 564) * 0.00832
  const bob = reduced ? 0 : (0.205 - soft * 0.139) * sin(Math.PI * feet)
  // Pull both toggles to bleed speed in the final metres. Join the original
  // approach at the exact pull height, then ease onto the same landing mark.
  let toLand = clamp((age - 1540) / 2480, 0, 1)
  if (trigger !== undefined && age > trigger) {
    const start = clamp((trigger - 1540) / 2480, 0, 1)
    const u = clamp((age - trigger) / (4020 + delay - trigger), 0, 1)
    toLand = 1 - (1 - start) * (1 - u) * (1 - soft * 0.67 * u * u)
  }
  const altitude = lerp(3400 - courseDistance(t), lerp(13.8, 0, toLand), smoothstep(age, 1020, 1620))
  const forward = 1 - Math.pow(1 - toLand, 1.27)
  const landY = 1.61 + 13.8 * (1 - toLand) - bob
  const landZ = 29.4 * (1 - forward) - 0.46 * settle
  let look = lerp(0.136 + 0.044 * intro, pitch, fly) + 0.117 * hop
  look = lerp(look, reduced ? -1.091 : -1.261, pull)
  look = lerp(look, 0.373 - 0.178 * flare + 0.137 * feet - 0.175 * settle, glide)
  return { exit, age, fly, open, flare, cabinY, cabinZ, landY, landZ, look, altitude: max(0, altitude) }
}
export type FlightPose = ReturnType<typeof flightPose>

// Predict the crossing with the same steering, brake, roll and private
// radar target as the live room.
export function sightLine(
  w: Wave,
  p: Diver,
  now: number,
  edge: number,
  impairment: number,
  seat: number,
  input: Steering,
  rivals?: readonly Diver[],
) {
  const goal = input.braking ? undefined : input.goal
  const pilot = goal && goal !== p.aim
    ? { ...p, aim: { ...goal, until: Math.round(now) + aimDuration } }
    : p
  const crossing = projectDiver(
    pilot,
    goal ? 0 : input.x,
    goal ? 0 : input.z,
    now,
    w.at - now,
    edge,
    impairment,
    input.braking,
    seat,
    w,
  )
  // The final eye knocks out the farthest pilot, even inside the cloud
  // opening. Show the mark to beat using only the latest public positions.
  const final = w.kind === 'eye' && rivals?.length
  const cutoff = final ? min(...rivals.map((other) => clearance(w, other.x, other.z))) : 0
  const targetRadius = final ? max(0, w.zones[0].radius - cutoff) : undefined
  const margin = crossingMargin(w, crossing, edge) - cutoff
  return { crossing, margin, targetRadius, clear: margin > 0, inside: crossingMargin(w, p, edge) > cutoff }
}

// A recommendation only. It never changes player input or the server result.
// Search in expanding rings to prefer a short escape over crossing the arena.
export function escapeRoute(wave: Wave, x: number, z: number) {
  if (safeInside(wave.kind)) return { x: wave.zones[0].x, z: wave.zones[0].z }
  let best = -Infinity
  let to = { x, z }
  for (let i = 1; i <= 18; i++) {
    const distance = i * 0.47
    for (let j = 0; j < 24; j++) {
      const a = (j * tau) / 24
      const u = x + cos(a) * distance,
        v = z + sin(a) * distance
      if (hypot(u, v) > airRadius - 0.079) continue
      const margin = clearance(wave, u, v)
      if (margin > best) {
        best = margin
        to = { x: u, z: v }
      }
    }
    if (best > 0.713) break
  }
  return to
}
