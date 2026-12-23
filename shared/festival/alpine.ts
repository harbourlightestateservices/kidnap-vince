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
  jumps,
  railRide,
  railLength,
  railWidth,
  parkFeature,
  type ParkFeature,
  marker,
  ramp,
  rating,
  runAt,
  sample,
  type Run,
  type Marker,
  type Sport,
} from './alpine-course.ts'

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
  set?: Freestyle
  load?: number
  queue?: { key: Stroke; power: number; at: number }
  previous?: Stroke
  press?: number
  flow?: number
  pop?: number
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
  (r.stop === 54
    ? 1.76 + (p.pop ?? 0) * 0.87
    : r.stop === 55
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
const fixed = (x: number) => round(x * 1000) / 1000

/** Centre of the action cue relative to now, in milliseconds. For board
 * tricks, wait until airborne. All other actions target the gate itself. */
export function cue(r: Run, seed: number, p: Rider, now: number) {
  if ((jumps(r) || (p.set && !p.set.caught)) && now - p.jump < jumpLength(r, p))
    return p.jump + jumpLength(r, p) * 0.41 - now
  if (p.next >= r.count) return Infinity
  const m = marker(r, seed, p.next)
  const seconds = (m.s - p.s) / max(r.pace * 0.6, p.speed)
  return 1000 * seconds + (jumps(r) || m.feature ? airTime(r) * 0.41 : -280)
}
export function canMove(r: Run, p: Rider, now: number) {
  if (now < r.start || p.finish || now - p.move < coolDown || now - p.hit < 340) return false
  if (p.set && !p.set.caught) return !p.set.moves.length && now < p.set.end - 100
  if (jumps(r)) return p.move < p.jump && now >= p.jump && now - p.jump < jumpLength(r, p) - 100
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
function waterInput(r: Run, p: Rider, seed: number, t: number, cmd: string) {
  if (cmd === 'water:cancel') {
    delete p.press
    return
  }
  if (p.finish || t < r.start) return
  const wake = r.stop === 54
  const airborne = wake && t - p.jump < jumpLength(r, p)
  if (cmd === 'water:down') {
    if (p.press !== undefined) return
    // Starting in the gold zone is a snap. A separate press in the
    // air grabs immediately, even without preloading the kicker.
    if (airborne || (!wake && cue(r, seed, p, t) < 435)) {
      move(r, p, t)
      return
    }
    if (p.next < r.count) p.press = t
    return
  }
  if (cmd === 'water:up' && p.press !== undefined) {
    const power = tension(p, t)
    delete p.press
    if (!wake || airborne) move(r, p, t, power)
  }
}

function move(r: Run, p: Rider, t: number, power = 0) {
  if (!canMove(r, p, t)) return
  p.move = round(t)
  if (r.stop === 53 || r.stop === 54) {
    p.flow = power
    p.line = Math.sign(p.vx) || Math.sign(p.x) || 1
  }
  if (!jumps(r)) return
  const length = jumpLength(r, p)
  const accuracy = clamp(1 - abs(t - p.jump - length * 0.41) / (length * 0.51), 0, 1)
  p.tricks++
  if (r.stop === 54) {
    const fullyLoaded = (p.pop ?? 0) > 0.5 && power > 0.3
    const mistimed = accuracy < 0.54
    p.style = mistimed
      ? t - p.jump < length * 0.41
        ? 'Early grab'
        : 'Late grab'
      : fullyLoaded
        ? p.line === 1
          ? 'Tail grab'
          : 'Nose grab'
        : 'Grab'
    award(p, t, accuracy > 0.8 ? 'perfect' : 'trick', 4 + accuracy * 22 + (fullyLoaded ? 9 : 0))
  } else award(p, t, accuracy > 0.8 ? 'perfect' : 'trick', 13 + accuracy * 13)
}
function cross(r: Run, p: Rider, a: Entrant, m: Marker, t: number) {
  p.next++
  delete p.set
  delete p.park
  delete p.style
  if (r.stop === 54) {
    p.pop = tension(p, t)
    delete p.flow
  }
  if (r.stop === 53) delete p.press
  const dist = hypot(p.x - m.x, flight(r) ? p.y - m.y : 0)
  const quality = 1 - dist / (m.radius + a.edge * 0.08)
  if (quality < 0 || a.locked) {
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
  if (m.feature) {
    // A clean central approach catches the narrow rail. The sides
    // stay playable as ordinary jumps, with no free slide bonus.
    const slide = railRide(m.feature) && dist <= railWidth(m.feature)
    p.park = railRide(m.feature) && !slide ? 'kicker' : m.feature
    // Pay once for the line. A second award depends on a landed trick.
    base += slide ? -9 : -13
  }
  if (jumps(r) || m.feature) {
    p.y = p.lip = ramp(r, m, m.s, p.x, t / 1000)
    p.vy = railRide(p.park) ? 0 : airTime(r) * 0.0044
    p.jump = round(t)
    if (m.feature) startSet(r, p, t, a.impairment)
    award(p, t, 'launch', base)
    return
  }
  // Score a timed snap / push / kick / flare / roll only once per marker.
  const diff = abs(t - p.move - 280)
  const trick = diff < 560
  if (trick) p.tricks++
  let bonus = trick ? 13 + 13 * (1 - diff / 560) : 0
  if (r.stop === 55 && trick) bonus = 5 + 21 * clamp((530 - diff) / 355, 0, 1)
  if (r.stop === 53 && trick) {
    const charged = (p.flow ?? 0) > 0.48
    p.style = charged ? (m.x < 0 ? 'Cutback' : 'Bottom turn') : 'Snap'
    bonus += charged ? 12 : 0
  }
  if (r.stop === 58) p.vy = max(p.vy, 3 + bonus * 0.13)
  p.speed = min(r.pace * 1.35, p.speed + r.pace * (r.stop === 57 ? 0.24 : trick ? 0.11 : 0.036))
  award(p, t, trick ? (diff < 135 ? 'perfect' : 'trick') : 'gate', base + bonus)
}

// AI reads a marker with a seeded error and uses the same limited axes,
// acceleration, bank, action windows and collision penalties as people.
function pilot(r: Run, d: AlpineState, p: Rider, a: Entrant, level: number, m: Marker, t: number) {
  const u = (n: number) => sample(d.seed, 1010 + a.i * 510 + p.next * 10 + n)
  const miss = max(0.28, 1.37 - level * 0.38 + a.impairment * 0.25)
  const last = p.next >= r.count
  const tx = last ? 0 : m.x + m.radius * (u(1) * 2 - 1) * miss
  const ty = last ? 0 : m.y + m.radius * (u(2) * 2 - 1) * miss * 0.75
  const aim = (delta: number, v: number, top: number) => clamp((delta * 3.1 - v * 0.54) / top)
  if (
    u(3) < 0.38 + 0.18 * level &&
    cue(r, d.seed, p, t) < (u(4) - 0.48) * (850 - 190 * level) &&
    cue(r, d.seed, p, t) > -410
  ) {
    if (p.set && !p.set.caught) inputStyle(r, p, d.seed, 'style:pop', t, a.impairment)
    else move(r, p, t)
  }
  return {
    steer: aim(tx - p.x, p.vx, r.steer),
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
  const inAir = (jumps(r) || (r.stop === 55 && !!p.park)) && t - p.jump < airtime && !railRide(p.park)
  const recent = t - p.hit < 310
  const bankAngle = bank(r, p.s, p.x, t * 0.001)
  const control = (1 - a.impairment * 0.14 + a.edge * 0.025) * (recent ? 0.38 : 1)
  let thrust = 0.155 * go - abs(steer) * 0.052
  if (park(r)) {
    // Skis change edges faster than a board. Keep edge pressure separate
    // from lateral speed so the knees lead a change of direction.
    const previous = p.edge ?? 0
    p.edge = previous + (steer - previous) * (1 - exp(-dt * (r.stop === 55 ? 14 : 9)))
    const slope = (altitude(r, p.s - 1) - altitude(r, p.s + 1)) * 0.5
    thrust += inAir ? -0.12 * go : (slope - 0.221) * 0.62
    if (!inAir) thrust -= abs(steer - p.edge) * (r.stop === 55 ? 0.027 : 0.054)
  }
  let pull = 0
  let response = 5.6
  switch (r.stop) {
    case 53:
      // Gravity pulls the surfer off the shoulder. Pump down the face to
      // gain speed and cut back to catch the next section of the wave.
      pull = -bankAngle * 2.75
      thrust -= bankAngle * steer * 0.37
      thrust += t - p.move < 680 ? (p.flow ?? 0) * 0.14 : -tension(p, t) * 0.047
      response = 4.65 + tension(p, t) * 0.43
      break
    case 54:
      // Tension on a 17 m rope pulls the board back towards the boat.
      pull = -p.x * 0.17 - bankAngle * 1.31
      response = 5.17
      thrust += abs(steer) * 0.039 - abs(p.x) * 0.006
      break
    case 55:
      thrust += go * 0.038
      break
    case 56:
      pull = -bankAngle * 2.55
      response = 4.35
      break
    case 57: {
      // On ice the sled drifts towards the outer wall in tight bends.
      const curvature = (bend(r, p.s + 3) + bend(r, p.s - 3) - 2 * bend(r, p.s)) / 9
      pull = -curvature * p.speed * p.speed * 0.24 - bankAngle * 2
      response = 3.5
      break
    }
    case 58:
    case 59:
      thrust = -go * (r.stop === 58 ? 0.115 : 0.193) - abs(steer) * 0.054
      response = r.stop === 58 ? 3.35 : 4.6
      p.vy += (go * r.steer * 0.67 * control - p.vy - p.y * 0.084) * (1 - exp(-response * dt))
      p.y = clamp(p.y + p.vy * dt, -10, 10)
      // Set up a level approach after the last hoop.
      if (p.next === r.count) p.y *= exp(-dt * curve((p.s - m.s) / (r.length - m.s)) * 5)
      break
  }
  const top = r.pace * (1 + thrust + a.edge * 0.012)
  p.speed += (top - p.speed) * (1 - exp(-dt * (r.stop === 57 ? 1.14 : 1.86)))
  const target = (park(r) && !inAir ? (p.edge! + steer) * 0.5 : steer) * r.steer * control + pull
  p.vx += (target - p.vx) * (1 - exp(-response * dt * (inAir ? 0.36 : 1)))
  p.x += p.vx * dt
  if (abs(p.x) > r.edge) {
    const side = Math.sign(p.x)
    p.x = side * (r.edge - 0.05)
    p.vx = -side * max(1.4, abs(p.vx) * 0.42)
    if (t - p.hit > 1030) {
      p.hit = round(t)
      p.chain = 0
      p.speed *= r.stop === 57 ? 0.68 : 0.79
      award(p, t, 'edge')
    }
  }
  p.s = min(r.length, p.s + p.speed * dt)
  if (jumps(r) || r.stop === 55) {
    if (railRide(p.park) && p.set && (!p.set.caught || p.y > 0)) {
      const last = marker(r, d.seed, p.next - 1)
      const distance = p.s - last.s,
        len = railLength(r),
        tail = clamp((distance - len) / runout, 0, 1)
      if (distance <= len && !p.set.slipped) {
        // Keep the trucks / skis on the selected metal surface, but
        // allow a little lean while the rider sets up the next turn.
        const x = last.x + steer * (p.park === 'box' ? 0.25 : 0.095)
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
      p.y = p.next >= r.count ? 0 : ramp(r, m, p.s, p.x, t / 1000)
      p.vy = 0
    }
    if (r.stop === 54 && !inAir && p.jump >= 0 && (p.landed ?? -1) < p.jump) {
      p.landed = round(t)
      delete p.press
      const balanced = !a.locked && abs(p.vx) < r.steer * 0.84 && abs(p.x) < r.edge - 0.45 && t - p.hit > 420
      if (!balanced) {
        p.chain = 0
        p.speed *= 0.895
        p.style = 'Rough landing'
        award(p, t, 'bail')
      } else {
        p.style = p.move >= p.jump ? 'Clean landing' : 'Landed'
        award(p, t, 'gate', p.move >= p.jump ? 10 : 3)
      }
    }
    if (park(r)) landStyle(r, p, t, dt, steer, a.locked, a.impairment)
  }
  if (p.next < r.count && p.s >= m.s) cross(r, p, a, m, t)
  if (p.s >= r.length) {
    p.finish = round(t)
    const accuracy = clamp(1 - abs(p.x) / r.edge, 0, 1)
    const pace = clamp(((r.length / r.pace) * 1190 - t) / ((r.length / r.pace) * 262), 0, 1)
    const bonus = p.hits > 0 ? (flight(r) ? accuracy * 54 + pace * 26 : accuracy * 22 + pace * 58) : 0
    award(p, t, 'finish', bonus)
  }
}

const alpine: Competition<AlpineState> = {
  duration,
  init(m: Match) {
    const r = runAt(m.stop)
    return {
      stop: r.stop,
      seed: Math.floor(m.random() * 0x7fffffff),
      crew: m.people.map((a) =>
        a.active
          ? {
              s: 0,
              x: 0,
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
    if ((r.stop === 53 || r.stop === 54) && cmd.startsWith('water:')) waterInput(r, p, d.seed, m.elapsed, cmd)
    else if (cmd === 'move' && p.set && !p.set.caught)
      inputStyle(r, p, d.seed, 'style:pop', m.elapsed, a.impairment)
    else if (cmd === 'move' && !(p.set && r.stop === 56)) move(r, p, m.elapsed)
    else inputStyle(r, p, d.seed, cmd, m.elapsed, a.impairment)
  },
  tick(d, m, dt) {
    if (m.elapsed < 0 || dt <= 0 || !Number.isFinite(dt)) return
    const r = runAt(d.stop)
    const count = Math.ceil(dt * 60)
    let done = true
    for (const a of m.people) {
      const p = d.crew[a.i]
      if (!p) continue
      if (!a.active) {
        d.crew[a.i] = null
        continue
      }
      for (let j = 1; j <= count && !p.finish; j++)
        step(r, d, p, a, m.difficulty, m.elapsed - ((count - j) * 1000 * dt) / count, dt / count)
      if (!p.finish || m.elapsed - p.finish < 1260) done = false
    }
    return done || m.elapsed >= m.duration
  },
  rank(d, m) {
    const r = runAt(d.stop)
    const live = m.people.filter((a) => a.active && d.crew[a.i]).map((a) => ({ i: a.i, p: d.crew[a.i]! }))
    live.sort(
      (a, b) =>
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
        detail:
          p.points +
          ' pts · ' +
          p.hits +
          '/' +
          r.count +
          ' · ' +
          p.tricks +
          ' ' +
          (park(r) ? 'trick' : r.action.toLowerCase()) +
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
