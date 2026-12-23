import type { Stroke } from './flick.ts'
import {
  startSet,
  landStyle,
  inputStyle,
  obstacleTime,
  jumpLength,
  runout,
  type Freestyle,
} from './freestyle.ts'
import type { Competition, Entrant, Match, Standing } from './index.ts'
import {
  altitude,
  bank,
  park,
  bend,
  clamp,
  curve,
  flight,
  fork,
  jumps,
  railRide,
  railLength,
  railWidth,
  parkFeature,
  powder,
  proBonus,
  type ParkFeature,
  marker,
  ramp,
  rating,
  runAt,
  sample,
  snapLead,
  water,
  type Run,
  type Marker,
  type Sport,
} from './alpine-course.ts'
import {
  caughtByWave, loadWake, offWater, recovery, ropeLoad, surfTurn,
  touchWater, wakeTrick, waterArc, wipeOut,
} from './alpine-water.ts'
import { barrier, flySled, landSled, launchSled, sledContacts, sledTime } from './alpine-sled.ts'
import { approach, clipRing, flareLead, flyThrough, landingScore, steerFlight } from './alpine-flight.ts'

export type Moment = 'bail' | '' | 'edge' | 'miss' | 'gate' | 'launch' | 'trick' | 'perfect' | 'finish'
export interface Rider {
  s: number
  x: number
  y: number
  vx: number
  vy: number
  edge?: number
  speed: number
  next: number
  hits: number
  chain: number
  best: number
  points: number
  tricks: number
  lip: number
  jump: number
  hit: number
  move: number
  finish: number
  at: number
  park?: ParkFeature
  pro?: boolean
  set?: Freestyle
  load?: number
  queue?: { key: Stroke; power: number; at: number }
  previous?: Stroke
  press?: number
  flow?: number
  pop?: number
  airPoints?: number
  takeoff?: number
  wipe?: number
  drive?: boolean
  wash?: number
  trim?: number
  flare?: number
  thermal?: number
  rough?: number
  landed?: number
  style?: string
  line?: number
  switch?: boolean
  moment: Moment
  gain: number
}
export interface AlpineState {
  stop: Sport
  seed: number
  crew: (Rider | null)[]
}
const { abs, min, max, round, hypot, exp } = Math
export const duration = 82_000
export const coolDown = 1390
export const airTime = obstacleTime
export const sliding = (r: Run, p: Rider) =>
  railRide(p.park) && p.next > 0 && p.s - (r.length * p.next) / (r.count + 1) < railLength(r)
export const parkArc = (r: Run, p: Rider) =>
  (r.stop === 55
    ? p.park === 'big air'
      ? 1.68
      : 0.96
    : p.park === 'big air'
      ? 3.82
      : 2.95) +
  (p.set?.boost ?? 0) * 0.82 +
  (p.set?.entry ?? 0) * 1.17
export function parkMove(r: Run, p: Rider, t: number) {
  if (r.stop !== 56) return r.action
  if (t - p.jump < jumpLength(r, p)) return railRide(p.park) ? 'Press' : 'Spin'
  const next = parkFeature(r, p.next)
  return railRide(next) ? 'Press' : 'Spin'
}
const safe = (x: number) => (Number.isFinite(x) ? clamp(x) : 0)
// JSON sends negative zero as zero. Keep a local spectator's rounded
// coordinates identical to what a remote client or saved run receives.
const fixed = (x: number) => {
  const mm = round(x * 1000)
  return mm === 0 ? 0 : mm / 1000
}

/** Centre of the action cue relative to now, in milliseconds. For board
 * tricks, wait until airborne. All other actions target the gate itself. */
export function cue(r: Run, seed: number, p: Rider, now: number) {
  if ((jumps(r) || (p.set && !p.set.caught)) && now - p.jump < jumpLength(r, p))
    return p.jump + jumpLength(r, p) * 0.41 - now
  if (p.next >= r.count) {
    if (flight(r) && p.flare === undefined && !p.finish)
      return (1000 * (r.length - p.s)) / max(r.pace * 0.55, p.speed) - flareLead
    return Infinity
  }
  const m = marker(r, seed, p.next)
  const seconds = (m.s - p.s) / max(r.pace * 0.6, p.speed)
  if (r.stop === 53) return 1000 * seconds - snapLead(m, now + 1000 * seconds)
  return 1000 * seconds + (jumps(r) || m.feature ? airTime(r) * 0.41 : -280)
}
export function canMove(r: Run, p: Rider, now: number) {
  if (now < r.start || p.finish || now - p.move < coolDown || now - p.hit < 340) return false
  if (water(r) && (recovery(p, now) > 0.1 || (r.stop === 53 && offWater(r, p, now)))) return false
  if (p.set && !p.set.caught) return !p.set.moves.length && now < p.set.end - 100
  if (jumps(r)) return p.move < p.jump && now >= p.jump && now - p.jump < jumpLength(r, p) - 100
  if (flight(r) && p.next >= r.count)
    return p.flare === undefined && r.length - p.s < 1.37 * max(r.pace * 0.55, p.speed)
  return p.next < r.count
}
function award(p: Rider, t: number, moment: Moment, points = 0) {
  p.gain = round(points)
  p.points += p.gain
  p.moment = moment
  p.at = round(t)
}
// A tap is the accessible route. Holding before the gate builds
// pressure, and releasing at the cue turns it into a stronger manoeuvre.
export function tension(p: Rider, now: number) {
  if (p.press === undefined) return 0
  const age = now - p.press
  return clamp((age - 100) / 760, 0, 1) * (1 - curve((age - 1640) / 870))
}
function waterInput(r: Run, p: Rider, seed: number, t: number, cmd: string, drive: number) {
  if (cmd === 'water:cancel') {
    delete p.press
    return
  }
  if (p.finish || t < r.start || recovery(p, t) > 0.1) return
  const wake = r.stop === 54
  const airborne = offWater(r, p, t)
  if (!wake && airborne) return
  if (cmd === 'water:down') {
    if (p.press !== undefined) return
    // Starting in the gold zone is a snap. A separate press in the
    // air grabs immediately, even without preloading the kicker.
    if (airborne || (!wake && cue(r, seed, p, t) < 345)) {
      move(r, p, t, 0, drive)
      return
    }
    if (p.next < r.count) p.press = t
    return
  }
  if (cmd === 'water:up' && p.press !== undefined) {
    const power = tension(p, t)
    delete p.press
    if (!wake || airborne) move(r, p, t, power, drive)
  }
}

function move(r: Run, p: Rider, t: number, power = 0, drive = 0) {
  if (!canMove(r, p, t)) return
  if (flight(r) && p.next === r.count) {
    p.flare = round(t)
    return
  }
  p.move = round(t)
  if (water(r)) {
    p.flow = power
    p.drive = drive > 0.56
    p.line = Math.sign(p.vx) || Math.sign(p.x) || 1
  }
  if (!jumps(r)) return
  const length = jumpLength(r, p)
  p.tricks++
  if (r.stop === 54) {
    const accuracy = wakeTrick(p, t, length, drive)
    award(p, t, accuracy > 0.8 ? 'perfect' : 'trick')
  } else {
    const accuracy = clamp(1 - abs(t - p.jump - length * 0.41) / (length * 0.51), 0, 1)
    award(p, t, accuracy > 0.8 ? 'perfect' : 'trick', 13 + accuracy * 13)
  }
}
function cross(r: Run, p: Rider, a: Entrant, m: Marker, t: number) {
  p.next++
  delete p.set
  delete p.park
  delete p.pro
  delete p.style
  if (r.stop === 57 && barrier(r, p, m, t)) {
    award(p, t, 'edge')
    return
  }
  if (r.stop === 54) loadWake(r, p, tension(p, t))
  if (r.stop === 53) delete p.press
  const dist = hypot(p.x - m.x, flight(r) ? p.y - m.y : 0)
  const quality = 1 - dist / (m.radius + a.edge * 0.08)
  if (quality < 0 && flight(r) && clipRing(r, p, m, dist, t)) {
    award(p, t, 'edge')
    return
  }
  if (quality < 0 || a.locked || (water(r) && recovery(p, t) > 0.1)) {
    delete p.queue
    delete p.press
    if (r.stop === 54) p.pop = 0
    p.chain = 0
    p.speed *= 0.93
    award(p, t, 'miss')
    return
  }
  p.hits++
  p.chain++
  p.best = max(p.best, p.chain)
  let base = (r.stop <= 54 ? 39 + quality * 24 : 47 + quality * 23) + min(8, p.chain * 2)
  if (flight(r)) {
    const timing = clamp((367 - abs(t - p.move - 280)) / 247, 0, 1)
    if (timing) p.tricks++
    flyThrough(r, p, t, timing)
    award(p, t, timing > 0.94 ? 'perfect' : timing ? 'trick' : 'gate', base - 6 + (timing ? 5 + timing * 21 : 0))
    return
  }
  if (r.stop === 57) {
    const error = abs(t - p.move - 280)
    const kick = clamp((370 - error) / 242, 0, 1)
    if (kick) p.tricks++
    p.speed = min(r.pace * 1.35, p.speed + r.pace * (0.102 + 0.153 * kick))
    const gain = base - 5 + (kick ? 7 + 18 * kick : 0)
    if (m.sled === 'jump') {
      launchSled(r, p, m, t, kick)
      award(p, t, 'launch', gain)
    } else {
      p.style = kick > 0.92 ? 'Power kick' : kick ? 'Kick' : 'Boost'
      award(p, t, kick > 0.92 ? 'perfect' : kick ? 'trick' : 'gate', gain)
    }
    return
  }
  if (r.stop === 54) base -= 6
  if (r.stop === 53) {
    const turn = surfTurn(p, m, quality, t)
    if (turn.air) {
      waterArc(r, p, p.jump)
      award(p, t, 'launch', base)
    } else {
      const push = turn.bonus ? 0.068 + (p.flow ?? 0) * 0.094 : 0.036
      p.speed = min(r.pace * 1.35, p.speed + r.pace * push)
      award(p, t, turn.perfect ? 'perfect' : turn.bonus ? 'trick' : 'gate', base + turn.bonus)
    }
    return
  }
  if (m.feature) {
    // A clean central approach catches the narrow rail. The sides
    // stay playable as ordinary jumps, with no free slide bonus.
    const slide = railRide(m.feature) && dist <= railWidth(m.feature)
    p.park = railRide(m.feature) && !slide ? 'kicker' : m.feature
    if (m.pro && p.park === m.feature) p.pro = true
    // Pay once for the line. A second award depends on a landed trick.
    base += slide ? -9 : -13
  }
  if (jumps(r) || m.feature) {
    p.y = p.lip = ramp(r, m, m.s, p.x, t / 1000)
    p.vy = railRide(p.park) ? 0 : airTime(r) * 0.0044
    p.jump = round(t)
    if (r.stop === 54) waterArc(r, p, p.jump)
    if (m.feature) startSet(r, p, t, a.impairment)
    award(p, t, 'launch', base)
    return
  }
  // Slalom gates without a ramp accept a timed pole push.
  const diff = abs(t - p.move - 280)
  const trick = diff < 560
  if (trick) p.tricks++
  const bonus = trick ? 5 + 21 * clamp((530 - diff) / 355, 0, 1) : 0
  p.speed = min(r.pace * 1.35, p.speed + r.pace * (trick ? 0.11 : 0.036))
  award(p, t, trick ? (diff < 135 ? 'perfect' : 'trick') : 'gate', base + bonus)
}

// AI reads a marker with a seeded error and uses the same limited axes,
// acceleration, bank, action windows and collision penalties as people.
function pilot(r: Run, d: AlpineState, p: Rider, a: Entrant, level: number, m: Marker, t: number) {
  const u = (n: number) => sample(d.seed, 1010 + a.i * 510 + p.next * 10 + n)
  const miss = max(0.28, 1.37 - level * 0.38 + a.impairment * 0.25)
  const last = p.next >= r.count
  const route = level > 1 && m.feature && u(0) < 0.44 ? fork(r, d.seed, p.next, m) ?? m : m
  const tx = last ? 0 : route.x + route.radius * (u(1) * 2 - 1) * miss
  const ty = last ? 0 : m.y + m.radius * (u(2) * 2 - 1) * miss * 0.75
  const aim = (delta: number, v: number, top: number) => clamp((delta * 3.1 - v * 0.54) / top)
  const window = cue(r, d.seed, p, t)
  if (water(r) && level && p.press === undefined && window > 970 && window < 1220 && u(7) < level * 0.38)
    waterInput(r, p, d.seed, t, 'water:down', 0)
  if (u(3) < 0.38 + 0.18 * level && window < (u(4) - 0.48) * (850 - 190 * level) && window > -410) {
    if (p.set && !p.set.caught) {
      const move = level > 1 && u(6) < 0.68 ? (u(7) < 0.5 ? 'kick' : 'heel') : 'pop'
      inputStyle(r, p, d.seed, 'style:' + move, t, a.impairment)
    } else if (water(r) && p.press !== undefined)
      waterInput(r, p, d.seed, t, 'water:up', u(6) * level * 0.57)
    else move(r, p, t)
  }
  const landing = water(r) && offWater(r, p, t) && u(8) < 0.62 + 0.17 * level &&
    t - p.jump > (r.stop === 53 ? 333 : jumpLength(r, p) * 0.52)
  let steer = landing ? 0 : aim(tx - p.x, p.vx, r.steer)
  if (p.set?.slide && !p.set.caught && u(8) < level * 0.48) steer = clamp(-p.set.balance * 1.56)
  return {
    steer,
    go: flight(r) ? aim(ty - p.y, p.vy, r.steer * 0.66) : 0.04 + level * 0.21 + u(5) * 0.19,
  }
}
function step(r: Run, d: AlpineState, p: Rider, a: Entrant, level: number, t: number, dt: number) {
  if (p.finish || t <= r.start) return
  const m = marker(r, d.seed, min(p.next, r.count - 1))
  const pad = a.bot && !a.locked ? pilot(r, d, p, a, level, m, t) : a.pad
  const go = a.locked ? 0 : safe(pad.go),
    steer = a.locked ? 0 : safe(pad.steer)
  if (p.press !== undefined && (t - p.press > 2510 || a.locked)) delete p.press
  const airtime = jumpLength(r, p)
  const inAir = water(r)
    ? offWater(r, p, t)
    : r.stop === 57
      ? p.jump >= 0 && (p.landed ?? -1) < p.jump && t - p.jump < sledTime(p)
      : park(r) && !!p.park && t - p.jump < airtime && !railRide(p.park)
  const recent = t - p.hit < 310
  const washed = water(r) ? recovery(p, t) : 0
  const bankAngle = bank(r, p.s, p.x, t * 0.001)
  const depth = !inAir && p.y < 0.08 ? powder(r, p.s, p.x) : 0
  const control = (1 - a.impairment * 0.14 + a.edge * 0.025) * (recent ? 0.38 : 1) * (1 - washed)
  let thrust = 0.155 * go - abs(steer) * 0.052
  if (park(r)) {
    // Skis change edges faster than a board. Keep edge pressure separate
    // from lateral speed so the knees lead a change of direction.
    const previous = p.edge ?? 0
    p.edge = previous + (steer - previous) * (1 - exp(-dt * (r.stop === 55 ? 14 : 9) * (1 - 0.36 * depth)))
    const slope = (altitude(r, p.s - 1) - altitude(r, p.s + 1)) * 0.5
    thrust += inAir ? -0.12 * go : (slope - 0.221) * 0.62
    thrust -= depth * (r.stop === 55 ? 0.115 : 0.142)
    if (!inAir) thrust -= abs(steer - p.edge) * (r.stop === 55 ? 0.027 : 0.054)
  }
  let pull = 0
  let response = 5.6
  switch (r.stop) {
    case 53:
      // Gravity pulls the surfer off the shoulder. Pump down the face to
      // gain speed and cut back to catch the next section of the wave.
      pull = inAir ? 0 : -bankAngle * 2.75 - max(0, p.x - 2.1) * 0.23
      thrust -= inAir ? 0 : bankAngle * steer * 0.37
      thrust += t - p.move < 680 ? (p.flow ?? 0) * 0.14 : -tension(p, t) * 0.047
      response = 4.65 + tension(p, t) * 0.43
      break
    case 54:
      // Tension on a 17 m rope pulls the board back towards the boat.
      pull = -p.x * 0.17 - (inAir ? 0 : bankAngle * 1.31)
      response = 5.17
      thrust += abs(steer) * 0.039 - abs(p.x) * 0.006 + (inAir ? 0 : ropeLoad(r, p) * 0.054)
      break
    case 55:
      thrust += go * 0.038
      response -= depth * 1.26
      break
    case 56:
      pull = -bankAngle * 2.55
      response = 4.35 - depth * 1.21
      break
    case 57: {
      // On ice the sled drifts towards the outer wall in tight bends.
      const curvature = (bend(r, p.s + 3) + bend(r, p.s - 3) - 2 * bend(r, p.s)) / 9
      pull = -curvature * p.speed * p.speed * 0.24 - (inAir ? 0 : bankAngle * 2)
      response = 3.5
      if (inAir) thrust = 0
      break
    }
    case 58:
    case 59:
      thrust = -go * (r.stop === 58 ? 0.115 : 0.193) - abs(steer) * 0.054
      response = r.stop === 58 ? 3.35 : 4.6
      pull = steerFlight(r, d.seed, p, t, dt, go, control)
      if (p.flare !== undefined) thrust -= 0.245 * (1 - curve((t - p.flare) / 1100))
      break
  }
  if (washed) {
    thrust = thrust * (1 - washed) - 0.29 * washed
    pull = pull * (1 - washed) - Math.sign(p.x) * 4.74 * washed
  }
  const top = r.pace * (1 + thrust + a.edge * 0.012)
  p.speed += (top - p.speed) * (1 - exp(-dt * (r.stop === 57 ? 1.14 : 1.86)))
  const target = (park(r) && !inAir ? (p.edge! + steer) * 0.5 : steer) * r.steer * control + pull
  p.vx += (target - p.vx) * (1 - exp(-response * dt * (inAir ? 0.36 : 1)))
  p.x += p.vx * dt
  const breaking = r.stop === 53 && !inAir && !washed && caughtByWave(p, t, dt)
  if (abs(p.x) > r.edge || breaking) {
    const side = Math.sign(p.x)
    p.x = side * min(abs(p.x), r.edge - 0.05)
    p.vx = -side * max(1.4, abs(p.vx) * 0.42)
    if (t - p.hit > 1030) {
      p.hit = round(t)
      p.chain = 0
      if (water(r) && !inAir) wipeOut(p, t)
      else if (!water(r)) p.speed *= r.stop === 57 ? 0.68 : 0.79
      if (r.stop === 57) p.style = 'Wall hit'
      if (flight(r)) p.style = 'Off line'
      award(p, t, 'edge')
    }
  }
  const progress = p.s + p.speed * dt
  p.s = min(r.length, progress)
  if (flight(r)) approach(r, p, t, go, a.locked)
  const line = m.feature && p.x * m.x < 0 ? fork(r, d.seed, p.next, m) ?? m : m
  if (water(r)) {
    if (inAir) {
      if (a.locked && p.hit < p.jump) p.hit = round(t)
      waterArc(r, p, t)
    } else if (p.jump >= 0 && (p.landed ?? -1) < p.jump) {
      p.y = p.vy = 0
      if (a.locked) p.hit = round(t)
      const gain = touchWater(r, p, t)
      award(p, t, gain ? 'gate' : 'bail', gain)
    } else {
      p.y = r.stop === 54 && p.next < r.count ? ramp(r, m, p.s, p.x, t / 1000) : 0
      p.vy = 0
    }
  } else if (r.stop === 57) {
    if (inAir) {
      if (a.locked && p.hit < p.jump) p.hit = round(t)
      flySled(p, t, dt, go)
    } else if (p.jump >= 0 && (p.landed ?? -1) < p.jump) {
      const gain = landSled(r, p, t, a.locked)
      award(p, t, gain ? 'gate' : 'bail', gain)
    } else {
      p.y = p.next < r.count ? ramp(r, m, p.s, p.x) : 0
    }
  } else if (park(r)) {
    if (railRide(p.park) && p.set && (!p.set.caught || p.y > 0)) {
      const last = marker(r, d.seed, p.next - 1)
      const distance = p.s - last.s,
        len = railLength(r),
        tail = clamp((distance - len) / runout, 0, 1)
      if (distance <= len && !p.set.slipped) {
        // Keep the trucks / skis on the selected metal surface, but
        // allow a little lean while the rider sets up the next turn.
        const x = (p.pro ? -last.x : last.x) + steer * (p.park === 'box' ? 0.25 : 0.095)
        p.x += (x - p.x) * (1 - exp(-dt * 26))
        p.vx *= exp(-dt * 16)
      }
      if (p.set.slipped) {
        p.vy -= 18 * dt
        p.y = max(0, p.y + dt * p.vy)
      } else {
        p.y = tail >= 1 ? 0 : p.lip * (1 - tail * tail) + 0.183 * Math.sin(Math.PI * tail)
        p.vy =
          tail <= 0 || tail >= 1
            ? 0
            : ((0.183 * Math.PI * Math.cos(Math.PI * tail) - 2 * p.lip * tail) * p.speed) / runout
      }
    } else if (inAir) {
      const u = clamp((t - p.jump) / airtime, 0, 1)
      const arc = parkArc(r, p)
      p.y = (1 - u) * p.lip + 4 * u * (1 - u) * arc
      p.vy = ((4 * (1 - 2 * u) * arc - p.lip) * 1000) / airtime
    } else {
      p.y = p.next >= r.count ? 0 : ramp(r, line, p.s, p.x, t / 1000)
      p.vy = 0
    }
    const pending = p.pro && p.set && !p.set.caught
    landStyle(r, p, t, dt, steer, a.locked, a.impairment)
    if (pending && p.set?.caught && p.set.landing) {
      p.gain += proBonus
      p.points += proBonus
    }
  }
  if (p.next < r.count && p.s >= m.s) cross(r, p, a, line, t)
  if (p.s >= r.length) {
    p.finish = round(t - ((progress - r.length) / max(1, p.speed)) * 1000)
    const accuracy = clamp(1 - abs(p.x) / r.edge, 0, 1)
    const pace = clamp(((r.length / r.pace) * 1190 - t) / ((r.length / r.pace) * 262), 0, 1)
    if (!p.hits) delete p.style
    const bonus = p.hits > 0 ? (flight(r) ? landingScore(r, p, pace) : accuracy * 22 + pace * 58) : 0
    award(p, t, 'finish', bonus)
  }
}

function nextRun(r: Run, p: Rider) {
  if (p.hits < r.count * 0.68) {
    const target = flight(r) ? 'rings' : jumps(r) ? 'ramps' : 'gates'
    return '60 to pass · Hit more ' + target
  }
  const tip = r.stop === 53 ? 'Release on gold' :
    r.stop === 54 ? 'Grab and land level' :
      park(r) ? 'Land more tricks' : r.action + ' on gold'
  return '60 to pass · ' + tip
}

const alpine: Competition<AlpineState> = {
  duration,
  init(m: Match) {
    const r = runAt(m.stop)
    let lane = (1 - m.people.filter((a) => a.active).length) * 0.5
    return {
      stop: r.stop,
      seed: Math.floor(m.random() * 0x7fffffff),
      crew: m.people.map((a) =>
        a.active
          ? {
              s: 0,
              x: r.stop === 57 ? lane++ * 1.105 : 0,
              y: 0,
              vx: 0,
              vy: 0,
              speed: r.pace * 0.82,
              next: 0,
              hits: 0,
              chain: 0,
              best: 0,
              points: 0,
              tricks: 0,
              lip: 0,
              jump: -5000,
              hit: -5000,
              move: -5000,
              finish: 0,
              at: -5000,
              moment: '',
              gain: 0,
            }
          : null,
      ),
    }
  },
  act(d, m, i, cmd) {
    if (!Number.isInteger(i) || m.elapsed < 0 || m.elapsed >= m.duration) return
    const a = m.people[i],
      p = d.crew[i]
    if (!p || !a?.active || a.locked || a.bot) return
    const r = runAt(d.stop)
    if (water(r) && cmd.startsWith('water:')) waterInput(r, p, d.seed, m.elapsed, cmd, safe(a.pad.go))
    else if (cmd === 'move' && p.set && !p.set.caught)
      inputStyle(r, p, d.seed, 'style:pop', m.elapsed, a.impairment)
    else if (cmd === 'move' && !(p.set && r.stop === 56)) move(r, p, m.elapsed)
    else inputStyle(r, p, d.seed, cmd, m.elapsed, a.impairment)
  },
  tick(d, m, dt) {
    if (m.elapsed < 0 || dt <= 0 || !Number.isFinite(dt)) return
    const r = runAt(d.stop)
    const count = Math.ceil(dt * 60)
    for (const a of m.people) {
      if (!a.active) d.crew[a.i] = null
    }
    // All sleds meet at the same instant, even if the host is catching
    // up several simulation steps after a delayed frame.
    for (let j = 1; j <= count; j++) {
      const time = m.elapsed - ((count - j) * 1000 * dt) / count
      for (const a of m.people) {
        const p = d.crew[a.i]
        if (p && !p.finish) step(r, d, p, a, m.difficulty, time, dt / count)
      }
      if (r.stop === 57) sledContacts(r, d.seed, d.crew, time)
    }
    return m.elapsed >= m.duration || d.crew.every((p) => !p || (p.finish && m.elapsed - p.finish >= 1260))
  },
  rank(d, m) {
    const r = runAt(d.stop)
    const live = m.people.filter((a) => a.active && d.crew[a.i]).map((a) => ({ i: a.i, p: d.crew[a.i]! }))
    live.sort(
      (a, b) =>
        (r.stop === 57 ? (a.p.finish || Infinity) - (b.p.finish || Infinity) : 0) ||
        b.p.points - a.p.points ||
        b.p.hits - a.p.hits ||
        (a.p.finish || Infinity) - (b.p.finish || Infinity) ||
        sample(d.seed, 400 + a.i) - sample(d.seed, 400 + b.i),
    )
    return live.map(({ i, p }): Standing => {
      const score = rating(r, p.points)
      return {
        i,
        score,
        perfect: score >= 90,
        ...(score < 60 ? { goal: nextRun(r, p) } : {}),
        detail:
          (r.stop === 57 ? (p.finish ? (p.finish / 1000).toFixed(2) + 's' : 'DNF') + ' · ' : '') +
          p.points +
          ' pts · ' +
          p.hits +
          '/' +
          r.count +
          ' · ' +
          p.tricks +
          ' ' +
          (r.stop === 53 ? 'turn' : park(r) || r.stop === 54 ? 'trick' : r.action.toLowerCase()) +
          (p.tricks === 1 ? '' : 's'),
      }
    })
  },
  view(d) {
    return {
      ...d,
      crew: d.crew.map(
        (p) =>
          p && {
            ...p,
            ...(p.set ? { set: { ...p.set, moves: p.set.moves.slice() } } : {}),
            ...(p.queue ? { queue: { ...p.queue } } : {}),
            s: fixed(p.s),
            x: fixed(p.x),
            y: fixed(p.y),
            vx: fixed(p.vx),
            vy: fixed(p.vy),
            speed: fixed(p.speed),
          },
      ),
    }
  },
}
export default alpine
