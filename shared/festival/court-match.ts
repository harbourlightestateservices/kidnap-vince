import type { Competition, Match } from './index.ts'
import {
  airborne,
  available,
  anticipated,
  bounceHeight,
  blocking,
  canSteal,
  captain,
  charge,
  holdLimit,
  dribbleStart,
  clamp,
  current,
  dist,
  face,
  height,
  jumping,
  offset,
  paintFinish,
  passReach,
  pressure,
  receiver,
  rim,
  roster,
  shotClock,
  shotMeter,
  stagger,
  swishZone,
  target,
  team,
  width,
  windup,
  type Athlete,
  type CourtState,
  type Move,
  type Play,
  type Side,
  type Vector,
} from './court-rules.ts'
import {
  attempt,
  ballPoint,
  finishRise,
  pocket,
  pass,
  boardDelay,
  leapHeight,
  leapRange,
} from './court-ball.ts'
import { computer, decision, look, move } from './court-movement.ts'

function athlete(i: number): Athlete {
  return {
    i,
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    yaw: 0,
    move: 'idle',
    at: -5000,
    ready: 0,
    hand: 1,
    held: -1,
    call: 0,
    locked: false,
    points: 0,
    shots: 0,
    assists: 0,
    boards: 0,
    blocks: 0,
    steals: 0,
    passes: 0,
    distance: 0,
    contested: false,
  }
}

function signal(d: CourtState, play: Play, i: number, t: number) {
  d.play = play
  d.by = i
  d.at = t
}

function action(p: Athlete, move: Move, t: number, recovery = 0) {
  if (move !== 'shoot' && move !== 'pass') delete p.takeoff
  p.at = t
  p.move = move
  p.ready = Math.max(p.ready, t + recovery)
}

function putDown(p: Athlete) {
  p.held = -1
  delete p.takeoff
}

function letGo(p: Athlete, t: number) {
  if (p.takeoff && airborne(p, t)) p.takeoff.rise = finishRise(p, t)
  else delete p.takeoff
  p.held = -1
}

function receive(d: CourtState, p: Athlete, t: number, assist = -1, contact?: Vector) {
  d.ball = { kind: 'held', from: p.i, at: t }
  if (contact) {
    // Keep the catch in the receiver's local frame as they turn and run.
    const dx = contact.x - p.x,
      dz = contact.z - p.z
    d.ball.gatherFrom = {
      x: dx * Math.cos(p.yaw) + dz * Math.sin(p.yaw),
      y: contact.y,
      z: dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw),
    }
  }
  d.assist = assist
  putDown(p)
  p.call = 0
  if (assist < 0) d.until = t + shotClock
}

function check(d: CourtState, side: Side, t: number) {
  if (!d.crew.length) return
  const crews = [d.crew, d.crew.map((_, j) => j + captain)]
  const offense = crews[side],
    defense = crews[1 - side]
  const n = offense.length
  let k = d.checks[side]++ % n
  for (let j = 0; j < n && d.players[offense[k]]?.locked; j++) k = (k + 1) % n
  const sign = d.checks[side] % 2 ? -1 : 1
  const opening = d.checks[side] === 1
  const spots = [
    [0, 6.93],
    [-4.68, 4.98],
    [4.68, 4.98],
    [-6.1, 1.67],
    [6.1, 1.67],
    [2.23, 8.69],
  ]
  for (const p of roster(d)) {
    p.move = 'idle'
    p.at = t
    p.ready = t
    p.call = p.vx = p.vz = 0
    putDown(p)
  }
  for (let j = 0; j < n; j++) {
    const p = d.players[offense[(j + k) % n]]!
    const q = d.players[defense[j]]!
    const [x, z] = spots[j]
    p.x = x
    p.z = z
    const mark = offset(
      p,
      face(p),
      j ? (j % 2 ? -0.67 : 0.67) : sign * (opening ? 0.723 : 0.65),
      j ? 1.32 : side ? 2.56 : opening ? 2.84 : 2.12,
    )
    q.x = mark.x
    q.z = mark.z
  }
  const starter = d.players[offense[k]]!
  receive(d, starter, t)
  signal(d, 'check', starter.i, t)
  for (const p of roster(d)) p.yaw = look(d, p, starter)
}

function init(m: Match): CourtState {
  const crew = m.people.filter((p) => p.active).map((p) => p.i)
  const d: CourtState = {
    stop: m.stop,
    seed: Math.floor(m.random() * 10000),
    size: Math.max(1, crew.length),
    crew,
    mask: crew.reduce((mask, i) => mask | (1 << i), 0),
    players: Array(12).fill(null),
    score: [0, 0],
    checks: [0, 0],
    ball: { kind: 'held', from: 0, at: 0 },
    until: shotClock,
    assist: -1,
    lastScore: 1,
    play: 'check',
    by: 0,
    at: 0,
    winner: -1,
    finish: -1,
    tie: false,
  }
  crew.forEach((i, j) => {
    const p = (d.players[i] = athlete(i))
    p.locked = m.people[i].locked
    d.players[captain + j] = athlete(captain + j)
  })
  check(d, 0, 0)
  return d
}

function sync(d: CourtState, m: Match, t: number) {
  for (const i of d.crew) {
    const p = d.players[i]!
    p.locked = m.people[i].locked
    if (p.locked) putDown(p)
  }
  if (d.crew.every((i) => m.people[i].active)) return
  for (const i of d.crew)
    if (!m.people[i].active) {
      d.players[i] = null
      d.mask &= ~(1 << i)
    }
  d.crew = d.crew.filter((i) => !!d.players[i])
  for (let i = captain + d.crew.length; i < d.players.length; i++) d.players[i] = null
  // Keep shots already in flight. Recheck an interrupted inbound or pass
  // without erasing points or changing which side had the ball.
  const b = d.ball
  if (
    (b.kind === 'held' && !d.players[b.from]) ||
    (b.kind === 'pass' && (!d.players[b.from] || !d.players[b.to]))
  )
    check(d, team(b.from), t)
}

function release(d: CourtState, m: Match, p: Athlete, t: number) {
  if (p.held < 0) return
  let error: number
  let releaseMs: number | undefined
  if (computer(p, m)) {
    const accuracy =
      0.72 +
      (p.i === captain ? 0.064 : 0) +
      0.08 * (m.difficulty - 1) -
      0.5 * pressure(d, p, t) -
      clamp((dist(p) - 4.2) * 0.074, -0.1, 0.34)
    const roll = m.random()
    error = roll <= accuracy ? roll * 2 - 1 : (m.random() < 0.5 ? -1 : 1) * (1.3 + roll)
  } else {
    const a = m.people[p.i]
    const result = shotMeter(d, p, t, a.edge, a.impairment)
    error = result.error
    releaseMs = Math.round(result.release)
  }
  const start = ballPoint(d, t)
  // A rushed tap still throws from the actual hand. Only a player who
  // left the floor and reached the hoop can put the ball down through it.
  letGo(p, t)
  const shot = attempt(p, t, error, start)
  if (releaseMs !== undefined) shot.release = releaseMs
  p.shots++
  action(p, 'shoot', t, 315)
  const defender = d.players.find((q) => q && blocking(q, p, t))
  if (defender) {
    defender.blocks++
    const side = defender.x < p.x ? 1 : -1
    d.ball = { kind: 'loose', from: p.i, at: t, start: shot.start, vx: 3.02 * side, vz: 1.96, vy: 1.25 }
    d.assist = -1
    signal(d, 'block', defender.i, t)
  } else d.ball = shot
}

function trigger(d: CourtState, m: Match, p: Athlete, cmd: string, t: number) {
  const b = d.ball
  if (b.kind === 'dead' || stagger(p, t) || p.locked) return
  const side = team(p.i)
  const dribbling = b.kind === 'held' && b.from === p.i
  const attacking = team(b.from) === side
  if (dribbling) {
    if (cmd === 'load' && p.held < 0) {
      const kind = paintFinish(d, p, t)
      if (kind) p.takeoff = { kind, ms: computer(p, m) ? windup(d, p, m.difficulty) : charge(p) }
      p.held = t
    } else if (cmd === 'cancel') putDown(p)
    else if (cmd === 'shoot') release(d, m, p, t)
    else if (cmd === 'pass' || /^pass:[0-9]$/.test(cmd) || /^pass:1[01]$/.test(cmd)) {
      const j = cmd === 'pass' ? receiver(d, p, t) : Number(cmd.slice(5))
      const q = d.players[j]
      if (
        !q ||
        q === p ||
        q.locked ||
        team(j) !== side ||
        t - b.at < 100 ||
        (j < captain && !available(m.people[j]))
      )
        return
      d.ball = pass(p, q, t, ballPoint(d, t))
      letGo(p, t)
      action(p, 'pass', t, 200)
    }
  }
  if (cmd === 'call' && !dribbling && attacking && b.kind === 'held' && p.call <= t) p.call = t + 2150
  if (p.ready > t) return
  if (cmd === 'cross' && dribbling && !airborne(p, t)) {
    const opponents = roster(d).filter((q) => team(q.i) !== side)
    const guard = opponents.sort((a, b) => dist(p, a) - dist(p, b))[0]
    const pad = computer(p, m) ? undefined : m.people[p.i].pad
    const steer = pad?.steer ?? 0
    const go = pad?.go ?? 0
    const stride = go < -0.5 ? 'back' : go > 0.5 ? 'drive' : undefined
    const from = Math.sin(face(p, guard) - p.yaw)
    const fake = p.held >= 0 || b.gatherFrom ? pocket(p, b, t) : undefined
    b.cross = { at: t, hand: p.hand, bounce: p.held >= 0 ? 1 : bounceHeight(t, dribbleStart(b)) }
    if (fake) b.cross.fake = { x: fake.x, y: fake.y, z: fake.z }
    delete b.gatherFrom
    if (stride) b.cross.stride = stride
    if (pad) {
      const move = stride ?? 'cross'
      if (
        anticipated(p, m.difficulty) === move &&
        guard.ready <= t &&
        dist(p, guard) < 3.1 &&
        Math.cos(face(p, guard) - p.yaw) > 0.38
      )
        b.cross.read = guard.i
      p.pattern = { move, count: p.pattern?.move === move ? Math.min(3, p.pattern.count + 1) : 1 }
    }
    p.hand = Math.abs(steer) > 0.25 ? Math.sign(steer) : from > 0 ? -1 : 1
    if (Math.abs(offset(p, p.yaw, p.hand * 1.52, 0).x) > width(d.size)) p.hand *= -1
    p.held = -1
    action(p, 'cross', t, 1880)
    // A successful change of hand buys a shooting window. After regaining
    // balance, a guard still needs time to plant both feet for a block.
    const ahead = Math.cos(face(p, guard) - p.yaw)
    if (stride !== 'back' && b.cross.read === undefined && !jumping(guard, t) && !guard.locked) {
      if (ahead > 0 && from * p.hand < 0.26 && dist(p, guard) < 3.04)
        action(guard, 'stumble', t, guard.i < captain ? 745 : 1880 - 184 * m.difficulty)
      // A trailing defender can pursue immediately after the pivot, but
      // needs a second plant to jump. A late shot can still be contested.
      else if (guard.i >= captain && ahead < -0.48 && dist(p, guard) < 1.95)
        guard.ready = Math.max(guard.ready, t + 1370 - 71 * m.difficulty)
    }
  } else if (cmd === 'cut' && !dribbling && attacking && b.kind === 'held') {
    p.call = Math.max(p.call, t + 1450)
    action(p, 'cut', t, 1840)
  } else if (cmd === 'block' && (!attacking || b.kind === 'loose')) {
    p.contested = true
    action(p, 'block', t, 1150)
  } else if (cmd === 'steal' && !attacking && (b.kind === 'held' || b.kind === 'pass')) {
    p.contested = true
    action(p, 'steal', t, 1060)
  }
}

function act(d: CourtState, m: Match, i: number, cmd: string) {
  const p = d.players[i]
  if (
    !p ||
    !available(m.people[i]) ||
    m.people[i].bot ||
    d.winner >= 0 ||
    m.elapsed < 0 ||
    m.elapsed >= m.duration
  )
    return
  trigger(d, m, p, cmd, m.elapsed)
}

function finish(d: CourtState, t: number) {
  d.finish = t
  if (d.score[0] === d.score[1]) {
    // The last bucket earns a one-point bonus on a tied horn. A scoreless
    // game leaves the home side in possession of the court.
    d.tie = true
    d.score[d.lastScore]++
  }
  d.winner = d.score[0] > d.score[1] ? 0 : 1
}

function resolveShot(d: CourtState, m: Match, t: number) {
  const b = d.ball
  if (b.kind !== 'shot') return
  if (Math.abs(b.error) > 1) {
    const theta = (m.random() - 0.5) * 2.28
    const speed = 2.45 + m.random() * 1.77
    d.ball = {
      kind: 'loose',
      from: b.from,
      at: t,
      start: { ...b.aim, y: rim },
      vx: speed * Math.sin(theta),
      vz: speed * Math.cos(theta),
      vy: 1.43 + m.random() * 0.99,
    }
    d.assist = -1
    signal(d, 'rim', b.from, t)
    return
  }
  const side = team(b.from)
  d.lastScore = side
  d.score[side] += b.points
  const shooter = d.players[b.from],
    helper = d.players[d.assist]
  if (shooter) shooter.points += b.points
  if (shooter && Math.abs(b.error) <= swishZone) shooter.swishes = (shooter.swishes ?? 0) + 1
  if (helper && helper !== shooter && team(helper.i) === side) helper.assists++
  signal(d, 'score', b.from, t)
  d.ball = { kind: 'dead', at: t, from: b.from, points: b.points }
  if (b.finish) d.ball.finish = b.finish
  if (d.score[side] >= target) finish(d, t)
}

function contest(d: CourtState, m: Match, all: Athlete[], t: number) {
  const b = d.ball
  const side = team(b.from)
  const age = t - b.at
  if (b.kind === 'dead') {
    if (age >= 1350) check(d, side ? 0 : 1, t)
    return
  }
  if (b.kind === 'shot') {
    if (age >= b.ms) resolveShot(d, m, t)
    return
  }
  if (b.kind === 'loose') {
    const ball = ballPoint(d, t)
    let best = Infinity,
      caught: Athlete | undefined
    for (const q of all) {
      if (q.locked || age < boardDelay || stagger(q, t)) continue
      const leap = jumping(q, t)
      if (ball.y > (leap ? leapHeight : 1.56)) continue
      const range = dist(q, ball)
      if (range > (leap ? leapRange : 1.04)) continue
      const value = range - (leap ? 0.43 : 0)
      if (value < best) {
        best = value
        caught = q
      }
    }
    if (caught) {
      caught.boards++
      receive(d, caught, t, -1, ball)
      signal(d, 'board', caught.i, t)
    } else if (age > 3600) check(d, side ? 0 : 1, t)
    return
  }
  if (t >= d.until) {
    signal(d, 'clock', b.from, t)
    d.ball = { kind: 'dead', at: t, from: b.from, points: 0 }
    return
  }
  if (b.kind === 'pass') {
    const pt = ballPoint(d, t)
    const defender = all.find(
      (q) =>
        !q.locked &&
        team(q.i) !== side &&
        !stagger(q, t) &&
        dist(q, pt) < passReach(q, t) &&
        pt.y <= height(q.i) + (jumping(q, t) ? 0.72 : 0.15),
    )
    if (defender) {
      defender.steals++
      receive(d, defender, t, -1, pt)
      signal(d, 'pick', defender.i, t)
    } else if (age >= b.ms) {
      if (!b.outlet) d.players[b.from]!.passes++
      receive(d, d.players[b.to]!, t, b.from, pt)
      if (b.outlet) d.assist = -1
    }
    return
  }
  const p = d.players[b.from]!
  if (b.gatherFrom && age >= 165 && p.held < 0) delete b.gatherFrom
  if (p.locked && age > 1450) {
    const j = receiver(d, p, t)
    // Let the crew recover a locked seat's ball through the same live
    // passing lane without earning a pass or assist for an absent player.
    if (j >= 0) {
      d.ball = pass(p, d.players[j]!, t, ballPoint(d, t))
      d.ball.outlet = true
    }
    return
  }
  if (p.held >= 0 && t - p.held >= holdLimit(p)) {
    release(d, m, p, t)
    return
  }
  for (const q of all) {
    if (!current(q, 'steal', t, 225) || !canSteal(d, q, t)) continue
    q.steals++
    action(p, 'stumble', t, p.i < captain ? 695 : 1130)
    receive(d, q, t, -1, ballPoint(d, t))
    signal(d, 'steal', q.i, t)
    break
  }
}

function tick(d: CourtState, m: Match, dt: number) {
  if (m.elapsed < 0 || dt <= 0) return false
  const end = Math.min(m.elapsed, m.duration)
  const start = clamp(m.elapsed - dt * 1000, 0, end)
  sync(d, m, start)
  if (!d.crew.length) return true
  const all = roster(d)
  // A pass or a swipe can cross a player's entire reach in a slow snapshot.
  // Substep both collision tests and movement on the same event clock.
  const steps = Math.max(1, Math.ceil((end - start) / 10))
  const ms = (end - start) / steps
  for (let k = 1; k <= steps && d.winner < 0; k++) {
    const t = start + k * ms
    if (d.ball.kind !== 'dead') {
      for (const p of all)
        if (!p.locked && computer(p, m)) {
          const cmd = decision(d, m, p, t)
          if (cmd) trigger(d, m, p, cmd, t)
        }
      move(d, m, all, t, ms / 1000)
    }
    contest(d, m, all, t)
  }
  if (m.elapsed >= m.duration && d.winner < 0) {
    // Only an attempt already released before the horn counts.
    if (d.ball.kind === 'shot') resolveShot(d, m, m.duration)
    if (d.winner < 0) finish(d, m.duration)
  }
  return m.elapsed >= m.duration || (d.finish >= 0 && m.elapsed - d.finish >= 1760)
}

function rank(d: CourtState, m: Match) {
  return d.crew
    .filter((i) => m.people[i].active)
    .map((i) => {
      const p = d.players[i]!
      const win = d.winner === 0
      const stops = p.blocks + p.steals
      // A loose ball or misdirected pass can land in a stationary player's
      // hands. Require deliberate play before sharing the team's benefit.
      const played =
        p.distance >= 5 || p.shots + p.passes + p.blocks > 0 || (p.contested && p.steals + p.boards > 0)
      const impact =
        p.points * 1.9 + (p.swishes ?? 0) + p.assists * 5 + stops * 4 + p.boards * 2 + Math.min(3, p.passes)
      const margin = d.score[0] - d.score[1]
      // Keep the win worth a clear. Reserve the last seven points for
      // timing, finishing efficiency and work on both sides of the ball.
      const efficiency = p.shots ? clamp(p.points / p.shots - 1) : 0
      const execution =
        2 * Math.min(2, p.swishes ?? 0) + Math.min(3, stops + p.assists + 0.5 * p.boards) + 2 * efficiency
      const grade =
        60 +
        Math.min(10, d.score[0]) +
        Math.min(9, 1.5 * margin) +
        Math.min(14, impact) +
        Math.min(7, execution)
      const score = !played
        ? 0
        : Math.round(win ? clamp(grade, 60, 100) : clamp(d.score[0] * 3 + impact, 0, 59))
      const result = d.winner < 0 ? 'Live' : win ? 'Win' : 'Loss'
      const stat =
        p.assists > stops
          ? p.assists + ' ast'
          : stops
            ? stops + (stops === 1 ? ' stop' : ' stops')
            : p.boards
              ? p.boards + ' reb'
              : p.passes
                ? p.passes + (p.passes === 1 ? ' pass' : ' passes')
                : p.swishes
                  ? p.swishes + (p.swishes === 1 ? ' swish' : ' swishes')
                  : p.shots + ' FGA'
      const line = played ? p.points + ' pts · ' + stat : 'No play'
      const detail = result + ' ' + d.score.join('–') + (d.tie ? ' TB' : '') + ' · ' + line
      const goal = win && !played ? 'Take part to share the win' : 'Win the match'
      return { i, score, perfect: score >= 90, detail, goal }
    })
    .sort((a, b) => b.score - a.score)
}

const court: Competition<CourtState> = { duration: 90000, init, act, tick, rank }
export default court
