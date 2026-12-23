import type { Match } from './index.ts'
import {
  airborne,
  angle,
  captain,
  clamp,
  current,
  depth,
  dist,
  face,
  fakeThreat,
  height,
  hoop,
  jumping,
  offset,
  openTo,
  paintFinish,
  passLane,
  pressure,
  receiver,
  stagger,
  team,
  width,
  windup,
  canBlock,
  canSteal,
  type Athlete,
  type CourtState,
  type Point,
} from './court-rules.ts'
import { ballPoint } from './court-ball.ts'

const zero = { x: 0, z: 0 }
export const computer = (p: Athlete, m: Match) => p.i >= captain || m.people[p.i].bot
const intent = (p: Athlete, to: Point, speed: number) => {
  const scale = speed / Math.max(0.6, dist(p, to))
  return { x: (to.x - p.x) * scale, z: (to.z - p.z) * scale }
}

function nearest(all: Athlete[], p: Athlete, pt: Point) {
  let best = Infinity,
    who = -1
  for (const q of all) {
    if (q.locked || team(p.i) !== team(q.i)) continue
    const distance = dist(q, pt)
    if (distance < best) {
      best = distance
      who = q.i
    }
  }
  return who
}

function wing(d: CourtState, p: Athlete, t: number) {
  const n = p.i >= captain ? p.i - captain : d.crew.indexOf(p.i)
  const sign = n % 2 === 0 ? 1 : -1
  const beat = t / 1260 + n * 1.31
  const cutting = Math.max(0, Math.sin(beat))
  return {
    x: sign * (Math.min(width(d.size) - 0.62, 4.5 + n * 0.6) - cutting * 2.18),
    z: (n > 2 ? 2.39 : 5.55) + Math.cos(beat) * 0.77 - cutting,
  }
}

export function guardSpot(q: Point, gap = 1.26) {
  return offset(q, face(q), 0, Math.min(gap, Math.max(0, dist(q) - 0.84)))
}

// A straight push on the stick closes out on the basket side. Once beaten,
// circle the ball handler instead of running into his back. Lateral input
// immediately gives the player free movement for switches and interceptions.
function closeOut(p: Athlete, q: Athlete, speed: number) {
  const yaw = face(q),
    relative = angle(face(q, p) - yaw)
  const beaten = Math.cos(relative) < 0.24 && dist(p, q) < 2.7
  const point = beaten ? offset(q, yaw, relative >= 0 ? 1.39 : -1.39, 0.63) : guardSpot(q, 1.35)
  return intent(p, point, speed)
}

// Off-ball defenders keep individual assignments. The closest guard picks up
// the dribbler, with a switch so his previous mark cannot be left uncovered.
function assignment(all: Athlete[], p: Athlete, owner: Athlete) {
  const own = all.filter((a) => team(a.i) === team(p.i))
  const other = all.filter((a) => team(a.i) !== team(p.i))
  const onBall = nearest(all, p, owner)
  if (p.i === onBall) return owner
  const slot = own.indexOf(p)
  const switchWith = own.findIndex((a) => a.i === onBall)
  return (other[slot] === owner ? other[switchWith] : other[slot]) ?? owner
}

function route(d: CourtState, m: Match, all: Athlete[], p: Athlete, t: number, location: Point) {
  const b = d.ball
  const skill = m.difficulty
  const age = t - b.at
  if (b.kind === 'loose' || b.kind === 'shot') {
    const target = b.kind === 'shot' ? { x: 0, z: 1.85 } : location
    if (nearest(all, p, target) !== p.i) return intent(p, wing(d, p, t), 1.25)
    if (age < (b.kind === 'shot' ? 700 : 390) - 62 * skill) return zero
    return intent(p, target, 3.3 + skill * 0.33)
  }
  const owner = d.players[b.kind === 'pass' ? b.to : b.from]!
  if (team(p.i) !== team(owner.i)) {
    // Give the opening shooter time to read the meter on a first visit.
    const reaction = b.kind === 'pass' ? 230 : b.at === 0 ? 2300 : 530
    // On a familiar move the primary defender starts sliding at the plant.
    // He still has to cover the ground and get into the shooting lane.
    const read = b.kind === 'held' && b.cross?.read === p.i && t - b.cross.at < 1410
    if (age < reaction - skill * 67 && !read) return zero
    const mark = assignment(all, p, owner)
    const onBall = mark === owner
    const goal = guardSpot(mark, onBall ? 1.38 : 1.54)
    if (onBall) {
      if (read) {
        goal.x += mark.vx * 0.16
        goal.z += mark.vz * 0.16
        return intent(p, goal, 3.53 + skill * 0.51)
      }
      // Finish the current step before planting to follow a crossover.
      // A guard still in the lane can block, but one chasing from behind
      // cannot cut straight through the handler as the ball changes hands.
      const retreat = b.kind === 'held' && b.cross?.stride === 'back'
      if (current(mark, 'cross', t, retreat ? 344 - skill * 67 : 715 - skill * 106)) return zero
      if (Math.cos(face(mark, p) - face(mark)) < 0.24 && dist(mark, p) < 2.7)
        return closeOut(p, mark, 2.35 + 0.44 * skill)
      goal.x += 0.31 * Math.sin(t / 660 + p.i) + mark.vx * 0.066
      goal.z += mark.vz * 0.066
    } else {
      goal.x += 0.66 * Math.sin(t / 1470 + p.i)
    }
    return intent(p, goal, (onBall ? 2.35 : 1.86) + 0.44 * skill)
  }
  if (owner !== p) return intent(p, wing(d, p, t), 2.4)
  if (p.held >= 0 || b.kind === 'pass' || age < 410) return zero
  // Alternate a pull-up, a drive down the lane and a step across the key.
  const n = d.checks[team(p.i)] + d.seed + p.i + p.shots
  const lane = n % 2 === 0 ? -1 : 1
  const x = n % 3 === 0 ? lane * 2.18 : lane * 0.8
  const z = n % 4 === 3 ? 5.99 : 1.49 + 0.66 * (n % 3)
  return intent(p, { x: x + lane * Math.sin(age / 534), z }, 1.92 + skill * 0.35)
}

export function decision(d: CourtState, m: Match, p: Athlete, t: number) {
  const b = d.ball
  const age = t - b.at
  const skill = m.difficulty
  if (b.kind === 'loose') {
    if (age > 530 && p.ready <= t && dist(p, ballPoint(d, t)) < 1.12) return 'block'
    return
  }
  if (
    b.kind === 'pass' &&
    skill > 0 &&
    team(b.from) !== team(p.i) &&
    d.checks[team(b.from)] > 1 &&
    age >= 210 - skill * 55 &&
    p.ready <= t
  ) {
    const point = ballPoint(d, Math.min(b.at + b.ms, t + 90))
    if (dist(p, point) <= 1.11) return point.y > height(p.i) + 0.1 ? 'block' : 'steal'
  }
  if (b.kind !== 'held') return
  const q = d.players[b.from]!
  if (p === q) {
    const n = d.seed + p.i + p.shots + d.checks[team(p.i)]
    if (p.held >= 0) {
      const remaining = p.held + windup(d, p, skill) - t
      if (remaining <= 0 || d.until - t < 90) return 'shoot'
      const guard = d.players[d.crew[0]]
      // He needs 210 ms to react to a jump. After the wrists turn over
      // the release is committed and a late, well-timed block will stick.
      if (
        guard &&
        remaining > 135 &&
        current(guard, 'block', t, 470) &&
        t - guard.at >= 210 &&
        fakeThreat(d, p, guard, skill, t) &&
        canBlock(guard, p, t)
      )
        return 'cross'
      return
    }
    if (current(p, 'cross', t, 336)) return
    if (age > 750 && paintFinish(d, p, t) === 'dunk') return 'load'
    const mate = receiver(d, p, t)
    const target = d.players[mate]
    if (
      target &&
      target.call > t &&
      age > 520 &&
      d.until - t > 1540 &&
      passLane(d, p, target, t) !== 'blocked'
    )
      return 'pass:' + mate
    // Let the opening check teach a closeout. On later possessions a
    // defender camping on the dribble must also read the shooting shoulder.
    // A change of hand takes a real plant and the usual shot windup, so a
    // well-positioned defender can still time the block.
    if (p.i === captain && d.checks[1] > 1 && mate < 0) {
      const play = (d.seed + d.checks[1] + Math.floor(p.shots / 3)) % 6
      const ready = 615 - 98 * skill
      if (d.play === 'board' && dist(p) < 3.25 && age > ready) return 'load'
      if (play < (skill === 0 ? 1 : 2) && age > ready) return 'load'
      if (play >= 2 && play < 3 + skill) {
        if (current(p, 'cross', t, 1380)) {
          if (t - p.at >= 336) return 'load'
          return
        }
        if (age > ready && age < 1320 && p.ready <= t && pressure(d, p, t) > 0.29) return 'cross'
      }
    }
    if (
      target &&
      d.assist < 0 &&
      age > 1280 &&
      d.until - t > 2780 &&
      (n % 2 === 0 || pressure(d, p, t) > 0.65) &&
      passLane(d, p, target, t) !== 'blocked'
    )
      return 'pass:' + mate
    if (age > (d.assist >= 0 ? 1350 : 2360) + (n % 4) * 290 || d.until - t < 1080) return 'load'
    const shift = d.checks[team(p.i)] % 3 === 2
    if (
      skill > 0 &&
      (shift || n % 3 === 1) &&
      age > (shift ? 580 : 1150) &&
      age < 1340 &&
      pressure(d, p, t) > 0.52
    )
      return 'cross'
    if (p.shots > 0 && n % 3 === 0 && age > 1760 && age < 2010 && pressure(d, p, t) > 0.38) return 'cross'
    return
  }
  if (team(p.i) === team(q.i) || p.ready > t) return
  const delay = q.takeoff
    ? (p.i === captain ? 330 : 410) - 25 * skill
    : p.i === captain
      ? 510 - 54 * skill
      : 610 - 64 * skill
  // Mix a jump with staying down to defend the drive. Do not replay the
  // same reaction after every offensive rebound.
  const read = d.seed + p.i + q.shots + p.steals
  const stayDown =
    b.cross?.read !== p.i && q.shots > 0 && read % 5 < (p.i === captain ? 2 : 3) - Math.max(0, skill - 1)
  if (!stayDown && q.held >= 0 && t - q.held >= delay && canBlock(p, q, t)) return 'block'
  if (age > 3760 - skill * 520 + (read % 4) * 438 && canSteal(d, p, t)) return 'steal'
}

export function look(d: CourtState, p: Athlete, location: Point) {
  const b = d.ball
  if (b.kind === 'held') {
    const q = d.players[b.from]!
    if (q === p) return face(p)
    if (team(q.i) !== team(p.i)) return face(p, q)
    // Keep a cutter's target visible while turning slightly towards the pass.
    return openTo(p, q)
  }
  if (b.kind === 'pass') return b.to === p.i ? openTo(p, b.start) : face(p, d.players[b.to]!)
  if (b.kind === 'loose' && dist(p, location) < 0.87) return p.yaw
  return face(p, b.kind === 'shot' || b.kind === 'dead' ? hoop : location)
}

function contain(d: CourtState, p: Athlete) {
  const half = width(d.size)
  p.x = clamp(p.x, -half, half)
  p.z = clamp(p.z, 0.48, depth(d.size))
  // Keep a step under the rim for layups without walking through the post.
  if (dist(p) < 1.17) p.z = Math.sqrt(1.17 ** 2 - p.x ** 2)
}

export function move(d: CourtState, m: Match, all: Athlete[], t: number, dt: number) {
  const ball = ballPoint(d, t)
  for (const p of all) {
    const heading = look(d, p, ball)
    const turn = clamp(angle(heading - p.yaw) * (1 - Math.exp(-dt * 15)), -dt * 5.7, dt * 5.7)
    p.yaw = angle(p.yaw + turn)
    let v = zero
    if (!p.locked && !stagger(p, t)) {
      if (computer(p, m)) v = route(d, m, all, p, t, ball)
      else {
        const a = m.people[p.i]
        const { steer, go } = a.pad
        const own = d.ball.kind === 'held' && d.ball.from === p.i
        const speed = (own ? 4.42 : 4.85) * (1 - a.impairment * 0.23 + a.edge * 0.038)
        const scale = speed / Math.max(1, Math.hypot(steer, go))
        const b = d.ball
        v =
          b.kind === 'held' && b.from >= captain && go > 0 && Math.abs(steer) < 0.28
            ? closeOut(p, d.players[b.from]!, speed * go)
            : offset(zero, p.yaw, steer * scale, go * scale)
      }
      if (current(p, 'cross', t, 315)) {
        // Read the stick once at the plant. Releasing a thumb to start the
        // shot must not turn the second half of a drive into a sideways hop.
        const stride = d.ball.kind === 'held' && d.ball.from === p.i ? d.ball.cross?.stride : undefined
        const side = stride === 'back' ? 1.25 : stride === 'drive' ? 5.6 : p.i === captain ? 6.9 : 8.17
        const forward = stride === 'back' ? -6.46 : stride === 'drive' ? 5.84 : 0.47
        v = offset(zero, p.yaw, p.hand * side, forward)
      }
      if (current(p, 'cut', t, 365)) v = offset(zero, face(p), 0, 7.5)
    }
    let pace =
      p.held >= 0 && !current(p, 'cross', t, 315)
        ? 0.14
        : jumping(p, t) || current(p, 'steal', t, 345)
          ? 0.44
          : 1
    if (p.takeoff?.kind === 'dunk' && p.held >= 0 && !p.locked) {
      // Carry the last two steps through the same contact and boundary
      // checks as a dribble. A help defender can still stop the approach.
      if (!airborne(p, t) && pressure(d, p, t) > 0.36) p.takeoff.kind = 'layup'
      const remaining = Math.max(0.08, (p.held + p.takeoff.ms * 0.72 - t) / 1000)
      const speed = p.takeoff.kind === 'dunk' ? clamp((dist(p) - 1.17) / remaining, 0, 4.28) : 0
      v = intent(p, hoop, speed)
      pace = 1
    }
    const response = 1 - Math.exp(-dt * 18)
    p.vx += (v.x * pace - p.vx) * response
    p.vz += (v.z * pace - p.vz) * response
    const x = p.x,
      z = p.z
    p.x += p.vx * dt
    p.z += p.vz * dt
    contain(d, p)
    // Count footwork, excluding both motion into the boundary and a
    // displacement caused by another player in the contact pass below.
    p.distance += Math.hypot(p.x - x, p.z - z)
  }
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++) {
      const p = all[i],
        q = all[j]
      const distance = dist(p, q)
      const room = team(p.i) === team(q.i) ? 0.74 : 1.08
      if (distance >= room) continue
      const dx = distance > 1e-6 ? (p.x - q.x) / distance : 1
      const dz = distance > 1e-6 ? (p.z - q.z) / distance : 0
      const carrier = d.ball.kind === 'held' ? d.ball.from : -1
      const push = carrier === p.i ? 0.72 : carrier === q.i ? 0.28 : 0.5
      p.x += dx * (room - distance) * push
      p.z += dz * (room - distance) * push
      q.x -= dx * (room - distance) * (1 - push)
      q.z -= dz * (room - distance) * (1 - push)
      contain(d, p)
      contain(d, q)
    }
}
