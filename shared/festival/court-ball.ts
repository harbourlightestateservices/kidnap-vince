import {
  bounceHeight,
  charge,
  clamp,
  dribbleFront,
  dribbleSide,
  dribbleStart,
  depth,
  dist,
  face,
  height,
  lastStep,
  mix,
  offset,
  openTo,
  range,
  rim,
  stagger,
  width,
  type Athlete,
  type CourtState,
  type Finish,
  type Loose,
  type Held,
  type Pass,
  type Shot,
  type Vector,
} from './court-rules.ts'

// The room samples these trajectories for interceptions, scoring and boards.
// The camera samples the same paths between snapshots.
const gravity = 9.81
export const glassContact = 0.7
function arc(a: number, b: number, u: number, seconds: number) {
  return mix(a, b, u) + 0.5 * gravity * seconds ** 2 * u * (1 - u)
}

export function gather(p: Athlete, t: number) {
  return p.held < 0 ? 0 : clamp((t - p.held) / charge(p))
}

const top = (p: Athlete, finish: Finish) =>
  finish === 'dunk' ? rim + 0.267 : Math.min(2.98, height(p.i) + 0.705)
const reach = (p: Athlete) => (p.takeoff?.kind === 'dunk' ? 0.925 : 0.451)
const shoulder = (p: Athlete) => p.hand * (p.takeoff?.kind === 'dunk' ? 0.048 : 0.158)
// Before the release the feet rise on the last step. Once the ball leaves
// the hand the same pose falls away, with a longer hang for a two-hand slam.
export function finishRise(p: Athlete, t: number) {
  if (!p.takeoff) return 0
  if (p.held >= 0) return 1 - (1 - clamp((gather(p, t) - lastStep) / 0.42)) ** 2
  if (p.move !== 'shoot' && p.move !== 'pass') return 0
  const fall = p.takeoff.kind === 'dunk' ? 486 : 349
  return (p.takeoff.rise ?? 1) * (1 - clamp((t - p.at) / fall) ** 2)
}
export function finishLift(p: Athlete, t: number) {
  if (!p.takeoff) return 0
  const kind = p.takeoff.kind
  const stretched = height(p.i) * (kind === 'dunk' ? 1.19 : 1.08)
  return (top(p, kind) - stretched) * finishRise(p, t)
}
export function finishLean(p: Athlete, t: number) {
  return p.takeoff?.kind === 'dunk' ? 0.495 * finishRise(p, t) : 0
}
export function pocket(p: Athlete, b: Held, t: number) {
  // Trap the ball at the instant of the gather. Continuing a hidden
  // bounce beneath a shot made the ball fall back through raised hands.
  const sample = p.held >= 0 ? p.held : t
  let bounce = bounceHeight(sample, dribbleStart(b))
  let hand = p.hand
  if (b.cross && sample - b.cross.at < 300) {
    const u = clamp((sample - b.cross.at) / 150, 0, 2)
    hand = u < 1 ? b.cross.hand * (1 - u) : p.hand * (u - 1)
    if (u < 1) bounce = b.cross.bounce * (1 - u * u)
  }
  const lift = gather(p, t)
  const scale = height(p.i) / 1.84
  const pt = {
    bounce,
    x: hand * dribbleSide * scale,
    y: mix(0.122, 1.06 * scale, bounce),
    z: dribbleFront * scale,
  }
  if (b.cross?.fake && sample - b.cross.at < 150) {
    const u = clamp((sample - b.cross.at) / 150)
    pt.x = b.cross.fake.x * (1 - u)
    pt.y = mix(b.cross.fake.y, 0.122, u * u)
    pt.z = mix(b.cross.fake.z, pt.z, u)
  } else if (b.gatherFrom && sample - b.at < 165) {
    const u = clamp((sample - b.at) / 165)
    pt.x = mix(b.gatherFrom.x, pt.x, u)
    pt.y = mix(b.gatherFrom.y, pt.y, u)
    pt.z = mix(b.gatherFrom.z, pt.z, u)
  }
  if (p.held >= 0) {
    pt.x = mix(pt.x, 0, lift)
    pt.y = mix(pt.y, p.takeoff ? 1.72 * scale : height(p.i) + 0.265, Math.sqrt(lift))
    pt.z = mix(pt.z, 0.42, lift)
  }
  if (p.takeoff) {
    const rise = finishRise(p, t)
    pt.x = mix(pt.x, shoulder(p), rise)
    pt.y = mix(pt.y, top(p, p.takeoff.kind), rise)
    pt.z = mix(pt.z, reach(p), rise)
  }
  return pt
}

export function pass(p: Athlete, q: Athlete, t: number, start: Vector): Pass {
  return {
    kind: 'pass',
    at: t,
    from: p.i,
    to: q.i,
    ms: Math.round(224 + dist(p, q) * 32),
    start,
  }
}

export function attempt(p: Athlete, t: number, error: number, start: Vector): Shot {
  const yaw = face(p)
  // Contact after takeoff may turn a dunk into a bank shot. Change the
  // flight only, preserving the jump already in progress for the shooter.
  const finish =
    p.takeoff?.kind === 'dunk' && (start.y < rim + 0.1 || dist(start) > 0.57) ? 'layup' : p.takeoff?.kind
  // Other releases hit the near or far edge of the iron and become live balls.
  const miss = Math.abs(error) > 1
  const bias = -Math.sign(error) * (miss ? 0.208 : 0.061 * Math.abs(error))
  const aim = offset({ x: 0, z: 0 }, yaw, 0, -bias)
  const shot: Shot = {
    kind: 'shot',
    from: p.i,
    at: t,
    start,
    error,
    aim,
    points: range(p),
    ms: Math.round(807 + Math.min(11, dist(p)) * 48),
  }
  if (finish) {
    shot.finish = finish
    shot.ms = finish === 'dunk' ? 196 : 670
  }
  return shot
}

export function loosePoint(d: CourtState, b: Loose, t: number): Vector {
  const sec = clamp((t - b.at) / 1000, 0, 5)
  const fall = Math.sqrt(b.vy ** 2 + 2 * gravity * (b.start.y - 0.122))
  const first = (b.vy + fall) / gravity
  let y = b.start.y + b.vy * sec - 0.5 * gravity * sec ** 2
  if (sec >= first) {
    let dt = sec - first,
      v = fall * 0.54
    while (v > 0.36 && dt > (2 * v) / gravity) {
      dt -= (2 * v) / gravity
      v *= 0.54
    }
    y = 0.122 + Math.max(0, dt * (v - 0.5 * gravity * dt))
  }
  const run = Math.min(sec, first) + (1 - Math.exp(-1.26 * Math.max(0, sec - first))) / 1.26
  const wall = (n: number, min: number, max: number) =>
    clamp(n < min ? min + (min - n) * 0.59 : n > max ? max - (n - max) * 0.59 : n, min, max)
  return {
    x: wall(b.start.x + b.vx * run, -width(d.size), width(d.size)),
    z: wall(b.start.z + b.vz * run, -0.34, depth(d.size)),
    y,
  }
}

export const leapHeight = 2.69,
  leapRange = 1.48,
  boardDelay = 176
export function reboundRead(d: CourtState, p: Athlete, t: number) {
  const b = d.ball
  if (b.kind !== 'loose') return
  const earliest = Math.max(b.at + boardDelay, t + 85)
  const point = loosePoint(d, b, earliest)
  let at = earliest
  if (point.y > leapHeight) {
    const fall = Math.sqrt(b.vy * b.vy + 2 * gravity * (b.start.y - leapHeight))
    at = b.at + Math.ceil(((b.vy + fall) * 1000) / gravity)
  }
  const target = at === earliest ? point : loosePoint(d, b, at)
  const jump = at - t <= 435 && dist(p, target) <= leapRange && p.ready <= t && !p.locked && !stagger(p, t)
  return { point: target, jump, at }
}

export function ballPoint(d: CourtState, t: number): Vector {
  const b = d.ball
  switch (b.kind) {
    case 'held': {
      const p = d.players[b.from]!
      const dr = pocket(p, b, t)
      return { ...offset(p, p.yaw, dr.x, dr.z), y: dr.y }
    }
    case 'pass': {
      const u = clamp((t - b.at) / b.ms)
      const q = d.players[b.to]!
      const target = offset(q, openTo(q, b.start), q.hand * 0.093, 0.385)
      return {
        x: mix(b.start.x, target.x, u),
        y: arc(b.start.y, height(q.i) * 0.67, u, b.ms / 1000) + 1.27 * u * (1 - u),
        z: mix(b.start.z, target.z, u),
      }
    }
    case 'shot': {
      const u = clamp((t - b.at) / b.ms)
      if (b.finish === 'layup') {
        // The front of the glass is 0.419 m behind centre. Reverse the
        // ball at one radius from it and keep gravity continuous in Y.
        const bank = glassContact
        const glassX = clamp(b.start.x * 0.204, -0.264, 0.264)
        const path = (start: number, glass: number, end: number) =>
          u < bank ? mix(start, glass, u / bank) : mix(glass, end, (u - bank) / (1 - bank))
        return {
          x: path(b.start.x, glassX, b.aim.x),
          z: path(b.start.z, -0.298, b.aim.z),
          y: arc(b.start.y, rim, u, b.ms / 1000),
        }
      }
      return {
        x: mix(b.start.x, b.aim.x, u),
        y: arc(b.start.y, rim, u, b.ms / 1000),
        z: mix(b.start.z, b.aim.z, u),
      }
    }
    case 'loose':
      return loosePoint(d, b, t)
    case 'dead': {
      // A made basket drops through the net and bounces under the rim
      // while both sides wait to check in.
      return loosePoint(
        d,
        {
          kind: 'loose',
          from: b.from,
          at: b.at,
          start: { x: 0, y: rim, z: 0 },
          vx: 0.19,
          vz: 0.74,
          vy: -3.65,
        },
        t,
      )
    }
  }
}
