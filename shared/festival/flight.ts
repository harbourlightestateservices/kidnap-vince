import type { Competition, Entrant } from './index.ts'
import {
  airDistance,
  airport,
  approach,
  approachSpeed,
  bagCount,
  balloonRadius,
  bearing,
  blocked,
  bounds,
  cargo,
  ceiling,
  clamp,
  cruise,
  delta,
  distance,
  ease,
  gates,
  guards,
  gusts,
  lit,
  nearestPad,
  padById,
  pickupRadius,
  roof,
  takeoff,
  touchdown,
  type AirPoint,
  type Guard,
} from './flight-map.ts'

export type Mode = 'yard' | 'check' | 'lift' | 'fly' | 'settle' | 'landed' | 'caught'
export interface Pilot extends AirPoint {
  active: boolean
  mode: Mode
  at: number
  yaw: number
  turn: number
  speed: number
  vy: number
  exposure: number
  alarms: number
  stun: number
  callAt: number
  stamps: number
  misses: number
  ready: number
  target: number
  bags: number
  bagAt: number
  ground: number
  precision: number
  align: boolean
}
export interface FlightState {
  crew: Pilot[]
  gate: number
  watch: number
  caller: number
  decoy: number
  shared: boolean
}

const final = (p: Pilot) => p.mode === 'landed' || p.mode === 'caught'
function pilot(a: Entrant): Pilot {
  return {
    active: a.active,
    mode: 'yard',
    at: 0,
    x: airport.x + (a.i - 2.5) * 1.31,
    z: airport.z - 3.6 - (a.i % 2) * 1.19,
    y: 0,
    yaw: 0,
    turn: 0,
    speed: 0,
    vy: 0,
    exposure: 0,
    alarms: 0,
    stun: 0,
    callAt: 0,
    stamps: 0,
    misses: 0,
    ready: 0,
    target: a.bot ? [13, 10, 15, 8, 51, 62][a.i] : 13,
    bags: 0,
    bagAt: -5000,
    ground: -1,
    precision: 0,
    align: false,
  }
}
function phase(p: Pilot, mode: Mode, t: number) {
  p.mode = mode
  p.at = t
}
const dest = (p: Pilot) => padById(p.target)!
const tuned = (a: Entrant) => clamp(1 - 0.136 * a.impairment + 0.061 * a.edge, 0.75, 1.08)
function alarm(p: Pilot, t: number) {
  p.alarms++
  p.stun = t + 1580
  p.exposure = 0
  p.speed = 0
  p.turn = 0
  p.vy = 0
  if (p.alarms >= 3) {
    phase(p, 'caught', t)
    return
  }
  if (p.mode === 'yard') {
    p.z = airport.z - 4
    p.x = airport.x
  } else if (p.mode === 'check') {
    p.ready = p.stun
  }
}

function call(d: FlightState, p: Pilot, i: number, t: number) {
  if (t < p.callAt || d.decoy > t || t < p.stun) return
  d.caller = i
  d.decoy = t + 5090
  p.callAt = t + 14900
}

// A theatrical boarding pass check. The server and the illuminated dial
// derive the needle, the good zone and the cooldown from the same clock.
export function combination(d: FlightState, p: Pilot, now: number) {
  const period = 2460 - p.stamps * 246
  const elapsed = Math.max(0, now - Math.max(p.at, p.ready))
  const value = 1 - Math.abs(1 - (((elapsed * 2) / period) % 2))
  const target = [0.68, 0.37, 0.77][(p.stamps + d.gate) % 3]
  const tolerance = 0.143 - p.stamps * 0.018 + Math.min(0.048, p.misses * 0.016) + (d.shared ? 0.064 : 0)
  return { value, target, tolerance, good: Math.abs(value - target) <= tolerance }
}
function stamp(d: FlightState, p: Pilot, t: number) {
  if (t < p.ready || t < p.stun) return
  if (!combination(d, p, t).good) {
    p.misses++
    p.ready = t + 566
    if (p.misses % 3 === 0) alarm(p, t)
    return
  }
  p.stamps++
  p.ready = t + 283
  if (p.stamps !== 3) return
  d.shared = true
  p.yaw = bearing(p, dest(p))
  phase(p, 'lift', t)
}

function yard(d: FlightState, p: Pilot, a: Entrant, staff: Guard[], t: number, dt: number) {
  if (t < p.stun) return
  let steer = a.pad.steer,
    go = a.pad.go
  if (a.bot) {
    const delta = gates[d.gate] - p.x
    steer = clamp(delta * 2, -1, 1)
    go = Math.abs(delta) > 0.31 ? 0 : 1
    if (p.z < airport.z - 8 && p.z > approach + 6) call(d, p, a.i, t)
  }
  const stride = (dt * 6.75 * tuned(a)) / Math.max(1, Math.hypot(steer, go))
  const x = clamp(p.x + steer * stride, airport.x - 18.15, airport.x + 18.15)
  const z = clamp(p.z - go * stride, approach, airport.z - 1.73)
  const oldX = p.x,
    oldZ = p.z
  if (!blocked(x, p.z)) p.x = x
  if (!blocked(p.x, z)) p.z = z
  p.speed = distance(p, { x: oldX, z: oldZ }) / Math.max(0.001, dt)
  p.turn = steer
  const seen = t >= d.decoy && staff.some((g) => lit(p, g))
  p.exposure = clamp(p.exposure + (seen ? 1.232 : -1.72) * dt)
  if (p.exposure >= 1) {
    alarm(p, t)
    return
  }
  if (p.z <= approach + 1.66 && Math.abs(p.x - gates[d.gate]) < 3.6) {
    p.x = gates[d.gate] + (a.i - 2.5) * 0.91
    p.z = approach - 0.82
    p.yaw = bearing(p, dest(p))
    p.speed = p.turn = p.exposure = 0
    phase(p, 'check', t)
  }
}

function automatic(p: Pilot, a: Entrant, difficulty: number) {
  const aim = dest(p),
    gap = distance(p, aim),
    turn = delta(bearing(p, aim) - p.yaw)
  const speed = clamp((gap - 8) / 67, 0.16, 0.74 + difficulty * 0.085)
  return {
    steer: clamp(turn * 2.4, -1, 1),
    go: gap < 18 || Math.abs(turn) > 0.51 ? 0 : speed,
    hold: gap > 104 && p.y < 88 + a.i,
    brake: gap < 24,
  }
}

function airborne(p: Pilot, a: Entrant, t: number, dt: number, hazards: AirPoint[], level: number) {
  const controls = a.bot ? automatic(p, a, level) : a.pad
  const stunned = t < p.stun
  const { steer, go, hold, brake } = stunned ? { steer: 0, go: 0, hold: false, brake: false } : controls
  const gain = tuned(a)
  const aim = delta(bearing(p, dest(p)) - p.yaw)
  if (steer || Math.abs(aim) < 0.014 || stunned || a.bot) p.align = false
  const yaw = clamp(p.align ? aim * 2.63 : steer, -1, 1) * 1.34 * gain
  p.turn += (yaw - p.turn) * (1 - Math.exp(-7 * dt))
  p.yaw = delta(p.yaw + p.turn * dt)
  const speed = clamp(go, -1, 1) * (go < 0 ? 20 : cruise) * gain
  p.speed += (speed - p.speed) * (1 - Math.exp(-(go ? 1.67 : 3.12) * dt))
  p.vy += ((brake ? -21 : hold ? 22 : 0) - p.vy) * (1 - Math.exp(-4.12 * dt))
  p.y = clamp(p.y + p.vy * dt, roof, ceiling)
  if ((p.y === roof && p.vy < 0) || (p.y === ceiling && p.vy > 0)) p.vy = 0
  const xx = p.x + Math.sin(p.yaw) * p.speed * dt,
    zz = p.z - Math.cos(p.yaw) * p.speed * dt
  p.x = clamp(xx, bounds.west, bounds.east)
  p.z = clamp(zz, bounds.north, bounds.south)
  if (xx !== p.x || zz !== p.z) p.speed *= Math.exp(-5 * dt)
  if (stunned) return
  for (const hazard of hazards) {
    if (airDistance(p, hazard) > balloonRadius) continue
    p.y = Math.min(ceiling, Math.max(p.y, hazard.y + balloonRadius + 3))
    alarm(p, t)
    return
  }
  for (let i = 0; i < cargo.length; i++) {
    if (p.bags & (1 << i) || airDistance(p, cargo[i]) > pickupRadius) continue
    p.bags |= 1 << i
    p.bagAt = t
  }
  // Releasing the cyclic brakes smoothly to a hover. Final approach belongs
  // to the actual nearby street, regardless of the navigator's earlier pin.
  if (!brake || p.y > 96 || Math.abs(p.speed) > approachSpeed) return
  const pad = nearestPad(p, p.target)
  if (!pad) return
  p.ground = p.target = pad.id
  p.precision = clamp(1 - distance(p, pad) / 62 - Math.abs(p.speed) / 72)
  phase(p, 'settle', t)
}

function settle(p: Pilot, a: Entrant, t: number, dt: number) {
  const age = t - p.at
  if (!a.bot && a.pad.hold && !a.pad.brake && age < touchdown * 0.44) {
    p.ground = -1
    phase(p, 'fly', t)
    return
  }
  const pad = dest(p)
  const u = clamp(age / touchdown),
    before = clamp((age - dt * 1000) / touchdown)
  // Glide over the roofs first. The last part is a vertical descent in
  // clear space over the centreline, even if coming from behind the venue.
  const advance = (a: number, b: number) => (a >= 1 ? 1 : 1 - (1 - ease(a)) / Math.max(0.00001, 1 - ease(b)))
  const glide = advance(u / 0.733, before / 0.733)
  const drop = advance((u - 0.306) / 0.694, (before - 0.306) / 0.694)
  p.x += (pad.x - p.x) * glide
  p.z += (pad.z - p.z) * glide
  // A landing lines up with the venue entrance as the skids touch down.
  const face = pad.exit > pad.z ? Math.PI : 0
  p.yaw = delta(p.yaw + delta(face - p.yaw) * glide)
  p.vy = (-p.y * drop) / Math.max(dt, 0.001)
  p.y *= 1 - drop
  p.speed *= Math.exp(-3.2 * dt)
  p.turn *= Math.exp(-5 * dt)
  if (age >= touchdown) {
    p.y = p.speed = p.vy = p.turn = 0
    phase(p, 'landed', t)
  }
}

export function flightScore(p: Pilot) {
  if (p.mode !== 'landed')
    return Math.round(clamp(p.stamps * 10 + (p.y > 0 ? 12 : 0) + bagCount(p.bags) * 2 - p.alarms, 0, 54))
  const skill =
    Math.min(16, distance(airport, p) / 63) +
    Math.min(10, bagCount(p.bags) * 5) +
    11 * p.precision +
    (!p.misses ? 5 : 0) +
    (p.at < 61000 ? 3 : 0) -
    4 * p.alarms
  return Math.round(clamp(60 + skill, 60, 100))
}

// Consumed once by city settlement. Bystanders and unfinished pilots
// have no result. A failed escape never moves an actor across town.
export function landing(d: FlightState, i: number) {
  const p = d.crew[i]
  if (!p?.active || !final(p)) return
  if (p.mode === 'caught') return { x: airport.x, z: airport.z + 3, sus: 21, cash: 0 }
  const pad = padById(p.ground)
  if (!pad) return
  return {
    x: pad.x,
    z: pad.exit,
    sus: Math.min(10, 5 + p.alarms * 2 + Number(!!p.misses)),
    cash: 12 + Math.round((flightScore(p) - 60) * 0.6),
  }
}

const flight: Competition<FlightState> = {
  duration: 108000,
  init(m) {
    return {
      gate: Math.floor(m.random() * 3),
      watch: m.random() * 6.28,
      decoy: 0,
      caller: -1,
      shared: false,
      crew: m.people.map(pilot),
    }
  },
  act(d, m, i, cmd) {
    const p = d.crew[i],
      a = m.people[i],
      t = m.elapsed
    if (!a?.active || !p?.active || a.bot || a.locked || t < 0 || t >= m.duration || final(p)) return
    if (cmd === 'call' && p.mode === 'yard') call(d, p, i, t)
    if (cmd === 'stamp' && p.mode === 'check') stamp(d, p, t)
    if (cmd === 'align' && p.mode === 'fly' && t >= p.stun) {
      p.align = true
    }
    if (/^pin:\d{1,3}$/.test(cmd) && p.mode !== 'settle') {
      const pad = padById(Number(cmd.slice(4)))
      if (!pad) return
      p.target = pad.id
      p.align = p.mode === 'fly'
    }
  },
  tick(d, m, dt) {
    const t = m.elapsed
    if (t < 0) return
    const staff = guards(d, t),
      hazards = gusts(t)
    let done = true
    for (const a of m.people) {
      const p = d.crew[a.i]
      if (!p.active) continue
      if (!a.active) {
        p.active = false
        continue
      }
      if (t >= m.duration && !final(p)) phase(p, 'caught', t)
      if (final(p)) {
        if (t - p.at < 2070) done = false
        continue
      }
      done = false
      if (a.locked) continue
      if (p.mode === 'yard') yard(d, p, a, staff, t, dt)
      else if (p.mode === 'check') {
        if (a.bot && t >= p.ready + 144 + a.i * 27 && combination(d, p, t).good) stamp(d, p, t)
      } else if (p.mode === 'lift') {
        const u = clamp((t - p.at - 478) / (takeoff - 478))
        p.yaw += delta(bearing(p, dest(p)) - p.yaw) * (1 - Math.exp(-3.44 * dt))
        p.y = cruise * ease(u)
        p.vy = (cruise * 6 * u * (1 - u) * 1000) / (takeoff - 478)
        if (u >= 1) phase(p, 'fly', t)
      } else if (p.mode === 'fly') airborne(p, a, t, dt, hazards, m.difficulty)
      else if (p.mode === 'settle') settle(p, a, t, dt)
    }
    return done || t >= m.duration
  },
  rank(d, m) {
    return m.people
      .filter((a) => a.active && d.crew[a.i].active)
      .map(({ i }) => {
        const p = d.crew[i],
          value = flightScore(p)
        return {
          i,
          score: value,
          perfect: value === 100,
          detail:
            p.mode === 'landed'
              ? dest(p).name + ' · ' + value + '/100'
              : p.alarms >= 3
                ? 'Caught · 3 alarms'
                : 'Flight timed out',
        }
      })
      .sort((a, b) => b.score - a.score || d.crew[a.i].at - d.crew[b.i].at || a.i - b.i)
  },
}
export default flight
