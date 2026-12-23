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
  mix,
  offset,
  range,
  releaseSpot,
  rim,
  stagger,
  width,
  type Athlete,
  type CourtState,
  type Loose,
  type Held,
  type Pass,
  type Shot,
  type Vector,
} from './court-rules.ts'

// The room samples these trajectories for interceptions, scoring and boards.
// The camera samples the same paths between snapshots.
const gravity = 9.81
function arc(a: number, b: number, u: number, seconds: number) {
  return mix(a, b, u) + 0.5 * gravity * seconds ** 2 * u * (1 - u)
}

export function gather(p: Athlete, t: number) {
  return p.held < 0 ? 0 : clamp((t - p.held) / charge(p))
}
export function pocket(p: Athlete, b: Held, t: number) {
  let bounce = bounceHeight(t, dribbleStart(b))
  let hand = p.hand
  if (b.cross && t - b.cross.at < 300) {
    const u = clamp((t - b.cross.at) / 150, 0, 2)
    hand = u < 1 ? b.cross.hand * (1 - u) : p.hand * (u - 1)
    if (u < 1) bounce = b.cross.bounce * (1 - u * u)
  }
  const lift = gather(p, t)
  const scale = height(p.i) / 1.84
  return {
    bounce,
    x: hand * mix(dribbleSide, 0.04, lift) * scale,
    y: mix(mix(0.122, 1.06 * scale, bounce), 1.72 * scale, Math.sqrt(lift)),
    z: mix(dribbleFront, 0.44, lift) * scale,
  }
}

export function pass(p: Athlete, q: Athlete, t: number): Pass {
  return {
    kind: 'pass',
    at: t,
    from: p.i,
    to: q.i,
    ms: Math.round(224 + dist(p, q) * 32),
    start: { ...offset(p, face(p, q), 0, 0.33), y: height(p.i) * 0.69 },
  }
}

export function attempt(p: Athlete, t: number, error: number): Shot {
  const yaw = face(p)
  const start = { ...releaseSpot(p), y: height(p.i) + 0.265 }
  // Other releases hit the near or far edge of the iron and become live balls.
  const miss = Math.abs(error) > 1
  const bias = -Math.sign(error) * (miss ? 0.208 : 0.061 * Math.abs(error))
  const aim = offset({ x: 0, z: 0 }, yaw, 0, -bias)
  return {
    kind: 'shot',
    from: p.i,
    at: t,
    start,
    error,
    aim,
    points: range(p),
    ms: Math.round(807 + Math.min(11, dist(p)) * 48),
  }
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
      return {
        x: mix(b.start.x, q.x, u),
        y: arc(b.start.y, height(q.i) * 0.67, u, b.ms / 1000) + 1.27 * u * (1 - u),
        z: mix(b.start.z, q.z, u),
      }
    }
    case 'shot': {
      const u = clamp((t - b.at) / b.ms)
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
