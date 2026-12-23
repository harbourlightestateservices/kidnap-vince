import type { Competition, Entrant, Match } from './index.ts'
import { crewRoles } from '../crew-roles.ts'
import {
  airRadius,
  clearance,
  deployment,
  gust,
  leapBy,
  limit,
  maxWaves,
  recharge,
  rollTime,
  sample,
  steerAt,
  tau,
  waveAt,
  type Wave,
} from './dive-course.ts'

export interface Diver {
  x: number
  z: number
  vx: number
  vz: number
  jump: number // negative until leaving the aircraft
  roll: number
  hit: number // the first bump uses the safety vest
  out: number // knockout sequence, 0 while flying
  when: number
  passed: number
  locked: boolean
  braking?: boolean
  skim?: number
  aim?: { x: number; z: number; until: number }
}
export interface DiveState {
  seed: number
  crew: Diver[]
  wave: number
  outs: number
  winner: number
  won: number
  /** Match milliseconds since the canopy opened. The flight is already won. */
  flare?: number
}
const { round, min, max, hypot, cos, sin, exp } = Math
const fixed = (v: number) => round(v * 1000) / 1000
const clamp = (v: number) => min(1, max(-1, v))
const formation = [
  [-2.724, 2.442],
  [2.724, 2.442],
  [0, 3.691],
  [-3.481, -1.525],
  [3.481, -1.525],
  [0, -3.643],
]
export const flareOpen = 2110,
  flareTarget = 3260,
  flareTolerance = 235,
  flareClose = 3790
export const landingCall = (at?: number) =>
  at === undefined
    ? 'Chute open'
    : Math.abs(at - flareTarget) <= flareTolerance
      ? 'Soft landing'
      : at < flareTarget
        ? 'Early flare'
        : 'Late flare'
export const skimCredit = 820
export const aimDuration = 2450
export const readyAt = (p: Diver, edge: number) =>
  p.roll + recharge - 280 * edge - (p.skim !== undefined && p.skim > p.roll ? skimCredit : 0)
// Independent tickets still give every seat equal odds when some seats
// are empty. A rotation of six favours the seats beside an empty stretch.
const draw = (seed: number, i: number) => sample(seed, 71, i)

// Each bot looks for a nearby clear pocket, then flies into it under the
// same turn and speed limits as everyone else. They can hesitate, misread
// a flight path, recover after a disconnect, and need their own roll to
// cross the whole formation in one late wave.
function pilot(d: DiveState, p: Diver, a: Entrant, m: Match, w: Wave, t: number) {
  const think = (k: number) => sample(d.seed, w.index, 100 + a.i * 8 + k)
  const level = m.difficulty,
    late = min(1, w.index / 19),
    style = crewRoles[a.i]
  const delay = [0.38, 0.255, 0.167][level] + [0.38, 0.285, 0.218][level] * think(1) +
    a.impairment * 0.079 + (style.react - 1200) * 0.000072
  const reaction = (w.at - w.open) * delay
  const slip = [0.497, 0.292, 0.11][level] + late * 0.111 + a.impairment * 0.101
  if (t - w.open < reaction || (think(2) < slip && w.kind !== 'eye')) return [0, 0]
  if (w.kind !== 'eye' && clearance(w, p.x, p.z) > 0.31 + 0.14 * style.caution - a.impairment * 0.155)
    return [0, 0]
  let destX = 0,
    destZ = 0
  if (w.kind === 'eye' || w.kind === 'storm') {
    const center = w.zones[0],
      miss = think(3) * (1.648 - level * 0.353)
    destX = center.x + cos(tau * think(4)) * miss
    destZ = center.z + sin(tau * think(4)) * miss
  } else {
    let best = -Infinity
    const tilt = think(5) * tau
    for (let j = 0; j < 37; j++) {
      const r = j === 0 ? 0 : j <= 8 ? 1.95 : j <= 20 ? 3.624 : 5.331
      const angle = tilt + (tau * j) / (j < 9 ? 8 : j < 21 ? 12 : 16)
      const x = r * cos(angle),
        z = r * sin(angle)
      const distance = hypot(x - p.x, z - p.z)
      const quality = min(1.13 + 0.31 * style.caution, clearance(w, x, z)) - distance * 0.172
      if (quality > best) {
        best = quality
        destX = x
        destZ = z
      }
    }
  }
  const dist = hypot(destX - p.x, destZ - p.z)
  if (t >= readyAt(p, a.edge) && dist > (w.at - t) * 0.0052 && think(6) < 0.34 + 0.22 * level)
    p.roll = round(t)
  const scale = [1.65, 1.27, 1.12][level]
  return [(destX - p.x) / scale, (destZ - p.z) / scale]
}

// Use the same drag and bounded turn in the radar forecast and live flight.
// Short steps preserve a 540 ms roll even across a delayed network tick.
function steer(
  p: Diver,
  dx: number,
  dz: number,
  start: number,
  end: number,
  seat: number,
  edge: number,
  impairment: number,
  brake: boolean,
  wave?: Wave,
) {
  const follow = !dx && !dz && !brake && !!p.aim
  for (let from = start; from < end;) {
    const t = min(from + 20, end),
      dt = (t - from) * 0.001
    from = t
    const phase = (t - p.roll) / rollTime
    const boosting = phase >= 0 && phase <= 1
    const boost = boosting ? 1.56 * sin(Math.PI * phase) : 0
    const braking = brake && !boosting
    if (braking) p.braking = true
    else if (p.braking) delete p.braking
    const strength = wave?.wind ? gust(wave, t) * (braking ? 0.072 : boosting ? 0.25 : 1) : 0
    const wx = (wave?.wind?.x ?? 0) * strength, wz = (wave?.wind?.z ?? 0) * strength
    const top = (5.731 - 0.68 * impairment + 0.253 * edge) * (braking ? 0.41 : 1 + boost)
    if (follow) {
      dx = dz = 0
      if (p.aim) {
        const x = p.aim.x - p.x, z = p.aim.z - p.z
        if (t >= p.aim.until || (!wave?.wind && hypot(x, z) < 0.04 && hypot(p.vx, p.vz) < 0.52)) {
          delete p.aim
        } else {
          // Countersteer only with the movement budget available to a
          // human pilot. A long tap still needs a roll to beat a late gate.
          dx = (x - 0.078 * p.vx) / 0.81 - wx / top
          dz = (z - 0.078 * p.vz) / 0.81 - wz / top
        }
      }
    }
    const speed = top / max(1, hypot(dx, dz))
    const wind = 0.66 * impairment
    const x = speed * dx + wx + sin(0.00227 * t + seat) * wind,
      z = speed * dz + wz + cos(0.00278 * t + seat) * wind
    const drag = (braking ? 21.5 : 12.65) - 2.3 * impairment,
      damp = 1 - exp(-dt * drag)
    p.x += x * dt + ((p.vx - x) * damp) / drag
    p.z += z * dt + ((p.vz - z) * damp) / drag
    p.vx += (x - p.vx) * damp
    p.vz += (z - p.vz) * damp
    const r = hypot(p.x, p.z)
    if (r > airRadius) {
      const ux = p.x / r,
        uz = p.z / r
      const outward = max(0, p.vx * ux + p.vz * uz)
      p.x = ux * airRadius
      p.z = uz * airRadius
      p.vx -= outward * ux
      p.vz -= outward * uz
    }
  }
  p.x = fixed(p.x)
  p.z = fixed(p.z)
  p.vx = fixed(p.vx)
  p.vz = fixed(p.vz)
}

export function projectDiver(
  p: Diver,
  dx: number,
  dz: number,
  t: number,
  ms: number,
  edge = 0,
  impairment = 0,
  brake = false,
  seat = 0,
  wave?: Wave,
) {
  const copy = { ...p }
  steer(copy, dx, dz, t, t + min(ms, wave ? wave.at - t : 1000), seat, edge, impairment, brake, wave)
  return copy
}

function advance(d: DiveState, m: Match, w: Wave, start: number, t: number) {
  if (t <= start) return
  const dt = (t - max(start, steerAt)) * 0.001
  for (const a of m.people) {
    const p = d.crew[a.i]
    if (!a.active || p.out) continue
    p.locked = a.locked
    if (p.jump < 0) {
      const leave = a.bot ? 264 + sample(d.seed, 0, a.i + 47) * 1180 : leapBy
      if (t >= leave) p.jump = round(leave)
    }
    if (dt <= 0) continue
    let dx = 0,
      dz = 0
    if (p.aim && (a.locked || a.bot || a.pad.hold || a.pad.go || a.pad.steer))
      delete p.aim
    if (!a.locked) {
      if (a.bot) [dx, dz] = pilot(d, p, a, m, w, t)
      else {
        dx = clamp(a.pad.steer)
        dz = -clamp(a.pad.go)
      }
    }
    const brace = a.bot
      ? !!w.wind && !dx && !dz && clearance(w, p.x, p.z) > 0 &&
        sample(d.seed, w.index, 212 + a.i) < 0.16 + 0.25 * m.difficulty + 0.13 * crewRoles[a.i].caution
      : !!a.pad.hold
    steer(p, dx, dz, max(start, steerAt), t, a.i, a.edge, a.impairment, !a.locked && brace, w)
  }
}

function openChute(d: DiveState, i: number, time: number) {
  d.winner = i
  d.won = round(time)
  delete d.flare
  const p = d.crew[i]
  delete p.aim
  delete p.braking
  p.out = p.when = p.vx = p.vz = 0
}
function contenders(d: DiveState, m: Match) {
  return m.people.filter((a) => a.active && !d.crew[a.i].out)
}
function finishIfAlone(d: DiveState, m: Match, t: number) {
  if (t < steerAt) return
  const flying = contenders(d, m)
  if (flying.length === 1) {
    if (d.winner !== flying[0].i) openChute(d, flying[0].i, t)
  } else if (!flying.length) {
    // A raid can remove the provisional winner during deployment. The last
    // remaining runner-up inherits the finish, preserving the elimination log.
    const next = m.people.filter((a) => a.active).sort((a, b) => d.crew[b.i].out - d.crew[a.i].out)[0]
    if (next) openChute(d, next.i, t)
  }
}

export function crossingMargin(w: Wave, p: Diver, edge: number) {
  const roll = w.at >= p.roll && w.at - p.roll < rollTime ? 0.211 : 0
  return clearance(w, p.x, p.z) + (w.kind === 'eye' ? 0 : roll + edge * 0.123)
}

function strike(d: DiveState, m: Match, w: Wave) {
  const flight = contenders(d, m)
    .map((a) => {
      const p = d.crew[a.i]
      return { p, i: a.i, space: crossingMargin(w, p, a.edge) }
    })
    .sort((a, b) => a.space - b.space || a.p.passed - b.p.passed || draw(d.seed, a.i) - draw(d.seed, b.i))
  let remaining = flight.length
  for (const [k, { p, space }] of flight.entries()) {
    const collision = w.kind === 'eye' ? k === 0 : space <= 0
    if (collision && remaining > 1) {
      if (w.kind !== 'eye' && p.hit < 0) p.hit = w.at
      else {
        p.out = ++d.outs
        p.when = w.at
        remaining--
      }
    } else {
      p.passed++
      if (w.kind !== 'eye' && space > 0 && space <= 0.43 && w.at > p.roll && w.at - p.roll <= rollTime)
        p.skim = w.at
    }
    if (p.out) {
      delete p.aim
      delete p.braking
      delete p.skim
    }
  }
  d.wave++
  finishIfAlone(d, m, w.at)
}

const dive: Competition<DiveState> = {
  duration: limit,
  init(m) {
    return {
      seed: Math.floor(m.random() * 1000000),
      wave: 0,
      outs: 0,
      winner: -1,
      won: -1,
      crew: m.people.map(({ i, locked }) => ({
        x: formation[i][0],
        z: formation[i][1],
        vx: 0,
        vz: 0,
        jump: -1,
        roll: -10000,
        hit: -1,
        out: 0,
        when: 0,
        passed: 0,
        locked,
      })),
    }
  },
  act(d, m, i, cmd) {
    const a = m.people[i],
      p = d.crew[i]
    if (
      !p ||
      !a?.active ||
      a.locked ||
      a.bot ||
      p.out ||
      !Number.isFinite(m.elapsed) ||
      m.elapsed < 0 ||
      m.elapsed >= m.duration
    )
      return
    if (d.winner >= 0) {
      const age = m.elapsed - d.won
      if (d.winner === i && cmd === 'flare' && age >= flareOpen && age <= flareClose && d.flare === undefined)
        d.flare = round(age)
      return
    }
    if (cmd === 'stop') delete p.aim
    else if (cmd === 'jump' && p.jump < 0 && m.elapsed <= leapBy) p.jump = round(m.elapsed)
    else if (cmd === 'roll' && p.jump >= 0 && m.elapsed >= steerAt && m.elapsed >= readyAt(p, a.edge))
      p.roll = round(m.elapsed)
    else if (m.elapsed >= steerAt && p.jump >= 0) {
      const point = /^aim:(-?\d{1,3}):(-?\d{1,3})$/.exec(cmd)
      if (!point) return
      const x = Number(point[1]) * 0.01,
        z = Number(point[2]) * 0.01
      if (hypot(x, z) <= airRadius + 0.008) p.aim = { x, z, until: round(m.elapsed) + aimDuration }
    }
  },
  tick(d, m, dt) {
    const t = m.elapsed
    if (!Number.isFinite(t) || !Number.isFinite(dt) || t < 0 || dt <= 0) return
    if (!m.people.some((a) => a.active)) return true
    let start = t - dt * 1000
    if (d.winner < 0) {
      while (d.wave < maxWaves) {
        const w = waveAt(d.seed, d.wave)
        advance(d, m, w, start, min(t, w.at))
        if (t < w.at) break
        strike(d, m, w)
        start = w.at
        if (d.winner >= 0) break
      }
    }
    finishIfAlone(d, m, t)
    if (d.winner >= 0 && d.flare === undefined) {
      const a = m.people[d.winner],
        age = t - d.won
      const goal = round(flareTarget + (sample(d.seed, d.winner, 190) * 2 - 1) * (525 - 160 * m.difficulty))
      if (a.bot && !a.locked && age >= goal && age <= flareClose) d.flare = goal
    }
    return t >= m.duration || (d.winner >= 0 && t >= d.won + deployment)
  },
  rank(d, m) {
    const order = m.people
      .filter((a) => a.active)
      .map((a) => a.i)
      .sort((i, j) => {
        if (i === d.winner || j === d.winner) return i === d.winner ? -1 : 1
        const a = d.crew[i],
          b = d.crew[j]
        return (
          Number(!!a.out) - Number(!!b.out) ||
          b.out - a.out ||
          b.passed - a.passed ||
          draw(d.seed, i) - draw(d.seed, j)
        )
      })
    return order.map((i, k) => {
      const p = d.crew[i]
      return {
        i,
        score: order.length - k,
        perfect: i === d.winner && p.hit < 0,
        detail:
          i === d.winner
            ? landingCall(d.flare) + ' · ' + p.passed + ' clear'
            : p.out
              ? 'Out #' + p.out + ' · ' + (p.when / 1000).toFixed(1) + ' s'
              : p.passed + ' clear',
      }
    })
  },
  view(d, me) {
    return { ...d, crew: d.crew.map((p, i) => ({ ...p, aim: i === me && p.aim ? { ...p.aim } : undefined })) }
  },
}
export default dive
