import type { Rider } from './alpine.ts'
import { clamp, curve, curlAt, foamLine, snapLead, surface, type Marker, type Run } from './alpine-course.ts'
import { jumpLength } from './freestyle.ts'

const { abs, max, min, round, sign } = Math

export const waterTime = (r: Run, p: Rider) =>
  r.stop === 53 ? 810 + round((p.pop ?? 0) * 203) : jumpLength(r, p)
export const offWater = (r: Run, p: Rider, t: number) =>
  p.jump >= 0 && (p.landed ?? -1) < p.jump && t >= p.jump && t - p.jump < waterTime(r, p)
export const recovery = (p: Rider, t: number) =>
  p.wipe === undefined ? 0 : 1 - curve((t - p.wipe - 220) / 530)

// The captain turns on the course centreline. Cutting out against the
// rope loads the edge, even with the same approach speed and crouch.
export function ropeLoad(r: Run, p: Rider) {
  const outward = clamp((p.vx * sign(p.x)) / (0.79 * r.steer), 0, 1)
  const angle = clamp(abs(p.x) / r.edge, 0, 1)
  return outward * (0.52 + 0.48 * angle)
}

export function loadWake(r: Run, p: Rider, crouch: number) {
  const runIn = clamp(p.speed / r.pace - 1, -0.2, 0.2)
  p.pop = clamp(crouch * 0.745 + ropeLoad(r, p) * 0.39 + runIn * 0.31, 0, 1)
  delete p.flow
}

export function wakeTrick(p: Rider, t: number, length: number, drive: number) {
  const lead = t - p.jump - length * 0.41
  const accuracy = clamp(1 - abs(lead) / (0.435 * length), 0, 1)
  const loaded = (p.pop ?? 0) > 0.47 && (p.flow ?? 0) > 0.31
  const shifty = loaded && drive > 0.56 && accuracy >= 0.62
  p.style =
    accuracy < 0.54
      ? lead < 0
        ? 'Early grab'
        : 'Late grab'
      : shifty
        ? 'Shifty'
        : loaded
          ? p.line === 1
            ? 'Tail grab'
            : 'Nose grab'
          : 'Grab'
  p.airPoints = round(3 + 23 * accuracy + (loaded ? 6 : 0) + (shifty ? 9 : 0))
  return accuracy
}

// Use the charge and forward input at the instant of release. By the
// time the board reaches the lip the player may already be levelling out.
export function surfTurn(p: Rider, m: Marker, quality: number, t: number) {
  const error = abs(t - p.move - snapLead(m, t))
  if (error >= 490 || p.move < p.hit) return { bonus: 0, perfect: false, air: false }
  const pressure = p.flow ?? 0
  const loaded = pressure > 0.48
  const lip = m.x < 0
  const air = !!p.drive && lip && loaded && error < 205 && quality > 0.14
  const perfect = error < 135
  const bonus = 7 + 20 * (1 - error / 490) + pressure * 5
  p.tricks++
  p.style = air ? 'Air reverse' : loaded ? (lip ? 'Cutback' : 'Bottom turn') : 'Snap'
  if (air) {
    p.pop = pressure
    p.airPoints = round(bonus + 7)
    p.jump = round(t)
    p.y = p.lip = 0
  }
  return { bonus, perfect, air }
}

export function waterArc(r: Run, p: Rider, t: number) {
  const length = waterTime(r, p)
  const u = clamp((t - p.jump) / length, 0, 1)
  const arc = r.stop === 53 ? 0.91 + (p.pop ?? 0) * 0.39 : 1.73 + (p.pop ?? 0) * 1.02
  const floor = surface(r, p.s, p.x, t * 0.001)
  if (t === p.jump) p.takeoff = floor + p.lip
  // Keep the lip in world space so the board is no longer riding small
  // waves while airborne. Rejoin the moving water at the end of the arc.
  const lip = p.takeoff === undefined ? p.lip : p.takeoff - floor
  p.y = max(0, (1 - u) * lip + 4 * arc * u * (1 - u))
  p.vy = ((4 * (1 - 2 * u) * arc - lip) * 1000) / length
}

// A foaming lip will carry a board back down the face. Briefly dipping
// behind the crest is safe. Staying on the wrong side gets you washed out.
export function caughtByWave(p: Rider, t: number, dt: number) {
  const time = t * 0.001
  const curl = curlAt(p.s, time)
  const foam = foamLine(p.s, time, curl)
  const risk = curve((foam - p.x) / 0.42) * curl
  if (risk || p.wash) p.wash = clamp((p.wash ?? 0) + dt * (risk * 5 - 2.35), 0, 1)
  return p.wash === 1
}

export function wipeOut(p: Rider, t: number) {
  if (p.airPoints) p.tricks = max(0, p.tricks - 1)
  delete p.airPoints
  delete p.press
  delete p.wash
  delete p.drive
  delete p.flow
  p.wipe = p.hit = round(t)
  p.speed *= 0.57
  p.vx = -(sign(p.x) || 1) * 4.85
  p.chain = 0
  p.style = 'Wipeout'
}

// Pay once, after contact. Legacy snapshots may already contain a scored
// grab and no airPoints. Those can still finish without a second trick fee.
export function touchWater(r: Run, p: Rider, t: number) {
  p.landed = round(t)
  delete p.press
  delete p.takeoff
  const risk = p.style === 'Shifty' || r.stop === 53
  const drift = abs(p.vx) / r.steer
  if (p.hit >= p.jump || drift > (risk ? 0.59 : 0.79) || abs(p.x) > r.edge - 0.45) {
    wipeOut(p, t)
    return 0
  }
  const trick = p.airPoints ?? 0
  const flat = drift < 0.39
  const landing = flat ? 10 : 6
  p.style = trick ? (flat ? 'Clean landing' : 'Skid landing') : 'Landed'
  if (trick && flat) p.speed = min(r.pace * 1.35, p.speed * 1.047)
  if (!flat) p.speed *= 0.94
  delete p.airPoints
  return trick ? trick + landing : p.move >= p.jump ? landing : 3
}
