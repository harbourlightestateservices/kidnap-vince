import { axePitch, targetHeight, targetZ, throwZ } from '../shared/activities.ts'
import { angle, clamp, type Driver } from '../shared/sim.ts'
import { intox } from '../shared/buzz.ts'
import { pinPosition } from '../shared/timber.ts'

// Players face +z. Their right is world -x and the gold foul line is
// z = -16.238. A settled stance returns the original standing throw.
export function plantAxe(p: Driver, lane: number, go: number, steer: number, dt: number) {
  if (!p.axeStep && !go && !steer) return
  const step = (p.axeStep ??= { x: 0, z: 0 })
  const norm = Math.max(1, Math.hypot(go, steer))
  const easing = 1 - Math.exp(-16 * dt)
  step.x += ((-steer * 0.85) / norm - step.x) * easing
  step.z += ((go * 1.55) / norm - step.z) * easing
  const x = p.x + step.x * dt,
    z = p.z + step.z * dt
  p.x = clamp(x, lane - 0.44, lane + 0.44)
  p.z = clamp(z, throwZ - 1.25, -16.3)
  if (p.x !== x) step.x = 0
  if (p.z !== z) step.z = 0
  p.speed = Math.hypot(step.x, step.z)
  if (p.speed < 0.018) {
    p.speed = 0
    p.axeStep = undefined
  }
}

export function rivalThrow(p: Driver, lane: number, i: number, skill: number, seconds: number, dt: number) {
  const end = Math.floor(p.tries / 3)
  const release = 2.7 + p.tries * 4.45 + i * 0.2 + 0.37 * Math.sin(i + p.tries * 1.6)
  const approach = throwZ + skill * (0.17 + end * 0.15) + 0.24 * Math.cos(2 * i + end)
  const offset = Math.sin(i + end * 1.4) * 0.21
  plantAxe(p, lane, clamp((approach - p.z) * 2, -1, 1), clamp((p.x - lane - offset) * 4, -1, 1), dt)
  // Vary risk by thrower. A moving pin must be led through both the
  // reaction time and the flight. The rival still has to turn and plant.
  const ambitious = skill >= 2 ? (i + end) % 3 !== 0 : skill === 1 && end === 0 && i % 2 === 0
  const releaseAt = Math.max(release, seconds)
  const landing = releaseAt + Math.hypot(lane - p.x, targetZ - p.z) / 13.54
  const pin = ambitious ? pinPosition(p.tries, landing, p.axePattern) : undefined
  const dx = lane - p.x + (pin?.x ?? 0)
  const range = Math.hypot(dx, targetZ - p.z)
  const error = (0.094 - skill * 0.023) * (1 + 0.35 * intox(p)) * (pin ? 0.26 : 1)
  const yaw = Math.atan2(dx, p.z - targetZ) + error * Math.cos(i * 3.8 + p.tries * 2.2)
  const y = targetHeight(p.tries, landing) + (pin?.y ?? 0)
  const pitch = axePitch(y, range) + error * Math.sin(i + landing)
  const turn = 1 - Math.exp(-dt * 5.5)
  p.yaw = angle(p.yaw + angle(yaw - p.yaw) * turn)
  p.pitch += (pitch - p.pitch) * turn
  // A disconnected thrower may have been studying a different lane. Avoid
  // using an overdue turn until the stand-in has actually faced the board.
  return seconds >= release && Math.abs(angle(yaw - p.yaw)) < 0.012 && Math.abs(pitch - p.pitch) < 0.05
}
