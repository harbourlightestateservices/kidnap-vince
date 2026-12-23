import { active, type RoomState } from '../shared/data.ts'
import { angle, clamp, dist, toward, type Input } from '../shared/sim.ts'
import { options, sizedRaise, type PokerState } from '../shared/festival/poker.ts'
import { pieceAt, stampAt, type PotteryState } from '../shared/festival/pottery.ts'
import { arena, canFinish, canVault, type BrawlState } from '../shared/festival/brawl.ts'
import {
  canPutt,
  clock,
  courses,
  height,
  preview,
  putt,
  range,
  type GolfState,
} from '../shared/festival/golf.ts'
import { flareTarget, readyAt, type DiveState } from '../shared/festival/dive.ts'
import { clearance, leapBy, safeInside, waveAt, type Wave } from '../shared/festival/dive-course.ts'
import {
  incoming,
  island,
  protectedAt,
  stunned,
  tideStarts,
  waveAt as tide,
  type BumperState,
} from '../shared/festival/bumper.ts'
import { intox } from '../shared/buzz.ts'

const events = new Set(['poker', 'pottery', 'brawl', 'golf', 'dive', 'bumper'])
const { abs, sign, sin, cos, hypot } = Math

function flightTarget(w: Wave, x: number, z: number) {
  if (safeInside(w.kind)) return w.zones[0]
  let best = -Infinity,
    point = { x, z }
  // Only search dots on the currently visible radar, favouring a short turn.
  for (const r of [0, 2.4, 4.9])
    for (let n = 0; n < 16; n++) {
      const a = (n * Math.PI) / 8,
        dx = sin(a) * r,
        dz = cos(a) * r
      const space = Math.min(1.2, clearance(w, dx, dz)) - 0.11 * hypot(dx - x, dz - z)
      if (space > best) {
        best = space
        point = { x: dx, z: dz }
      }
    }
  return point
}

/** Stateless whole-night player. No bot brains, deck, pending plans or other players' private cards. */
export function festivalControls(s: RoomState, i: number, seq: number, now: number): Input | undefined {
  const w = s.world,
    p = w?.people[i],
    f = w?.festival
  if (
    !w ||
    w.step !== 'activity' ||
    w.raid ||
    w.incident ||
    !p ||
    p.ring ||
    p.phone?.talk ||
    p.phone?.state === 'call' ||
    p.phone?.state === 'talking' ||
    !f ||
    f.results ||
    !events.has(f.kind) ||
    !s.players[i] ||
    !active(s.players[i])
  )
    return
  const u: Input = { seq, yaw: p.yaw, pitch: 0, steer: 0, go: 0 }
  const t = f.elapsed
  if (t < 0 || p.buzz?.blackout || (p.buzz?.frozen ?? 0) > now) return u
  const send = (text: string) => {
    u.use = 'fest:' + text
  }
  switch (f.kind) {
    case 'poker': {
      const d = f.data as PokerState,
        o = options(d, i)
      if (!o || t - d.since < 305 + 42 * i) break
      const q = d.seats[i],
        [x, y] = q.hole.map((c) => c % 13)
      const pair = x === y || d.board.some((c) => c % 13 === x || c % 13 === y)
      const raise =
        o.canRaise && d.top <= d.blind && pair && (i + d.handNo + d.board.length) % 3 === 0
          ? sizedRaise(d, i, 0.5)
          : undefined
      const move = raise
        ? 'raise:' + raise
        : !o.call
          ? 'check'
          : o.call > q.stack * 0.24 && !pair
            ? 'fold'
            : 'call'
      send(d.serial + ':' + move)
      break
    }
    case 'pottery': {
      const d = f.data as PotteryState,
        q = d.crew[i]
      if (q.locked || t - q.at < 130 + i * 19) break
      if (q.band < 3 && q.aim < 0) {
        const target = pieceAt(d.seed, q.made).shape[q.band] + ((q.made + q.band + i) % 5) - 2
        send('pull:' + q.made + ':' + q.band + ':' + target)
      } else if (q.band === 3 && abs(stampAt(q, t)) < 0.21 && t - q.miss > 430) send('stamp:' + q.made)
      break
    }
    case 'brawl': {
      const d = f.data as BrawlState,
        q = d.fighters[i]
      if (!q || q.out || d.endAt) break
      const floor = arena(t).decks[0].half
      if (abs(q.x) > floor - 14 || q.y < 0) {
        u.steer = sign(-q.x)
        if (q.vy < 0 && q.y < 20 && q.move === 'idle') {
          if (q.air || canVault(q, t)) send('jump')
          else if (q.airDash && t >= q.dashAt) send('dash')
        }
        break
      }
      const gap = (b: typeof q) => hypot(b.x - q.x, b.y - q.y)
      const other = d.fighters.filter((b, j) => i !== j && !b.out).sort((a, b) => gap(a) - gap(b))[0]
      if (!other) break
      const dx = other.x - q.x,
        dy = other.y - q.y
      u.steer = abs(dx) > 35 ? sign(dx) : 0
      if (q.move !== 'idle' || t < q.stun) break
      if (dy > 75 && q.vy < 100 && q.air) send('jump')
      else if (dy < -75 && q.deck > 0) u.go = -1
      else if (abs(dx) < 117 && abs(dy) < 68) {
        if (other.move === 'smash' && t - other.start > 142 && t - other.start < 235 && q.dashAt <= t)
          send('dash')
        else
          send(
            canFinish(other, i, t) || abs(dx) > 75 || (i + Math.floor(t / 780)) % 4 === 0 ? 'smash' : 'jab',
          )
      }
      break
    }
    case 'golf': {
      const d = f.data as GolfState,
        q = d.balls[i],
        c = courses[d.hole]
      if (!canPutt(d, q, t) || t - q.ready < 650 + i * 93) break
      const dx = c.cup[0] - q.x,
        dy = c.cup[1] - q.y
      const straight = Math.atan2(dx, dy)
      const carry = hypot(dx, dy) + 1.65 * (height(c, c.cup[1]) - height(c, q.y))
      const strength = clamp((carry + 0.9) / range, 0.02, 1)
      let best = Infinity,
        bearing = straight,
        power = strength
      // Try a handful of visible guide lines, including banks if blocked.
      for (const offset of [0, 0.18, -0.18, 0.34, -0.34, 0.57, -0.57, 0.84, -0.84]) {
        const trial = clamp(strength * (offset ? 1.11 : 1), 0.01, 1)
        const line = preview(
          c,
          [q.x, q.y],
          straight + offset,
          trial,
          clock(d, t),
          { edge: f.edges[i] ?? 0, impairment: intox(p) },
          false,
        )
        const cost =
          line.result === 'cup'
            ? -1
            : line.result === 'splash'
              ? 99
              : hypot(line.end[0] - c.cup[0], line.end[1] - c.cup[1])
        if (cost < best) {
          best = cost
          bearing = straight + offset
          power = trial
        }
        if (best < 0) break
      }
      send(putt(d, i, bearing + 0.012 * sin(8 * i + q.shots), power))
      break
    }
    case 'dive': {
      const d = f.data as DiveState,
        q = d.crew[i]
      if (q.out || q.locked) break
      if (d.winner >= 0) {
        if (d.winner === i && d.flare === undefined && abs(t - d.won - flareTarget) < 150) send('flare')
        break
      }
      if (q.jump < 0 && t > 210 + i * 128 && t <= leapBy) {
        send('jump')
        break
      }
      const w = waveAt(d.seed, d.wave)
      if (t < w.open + 220 + i * 37) break
      if (w.at - t < 420 && t >= readyAt(q, f.edges[i] ?? 0)) send('roll')
      else if (!q.aim && (w.kind === 'eye' || clearance(w, q.x, q.z) < 0.35)) {
        const to = flightTarget(w, q.x, q.z)
        if (dist(q, to) > 0.19) send('aim:' + Math.round(100 * to.x) + ':' + Math.round(100 * to.z))
      }
      break
    }
    case 'bumper': {
      const d = f.data as BumperState,
        q = d.cars[i]
      if (!q.hp || stunned(q, t) || d.finish) break
      const cost = (v: typeof q) => dist(v, q) + (protectedAt(v, t) ? 6 : 0)
      const next = d.cars
        .filter((v, j) => j !== i && v.hp && active(s.players[j]))
        .sort((a, b) => cost(a) - cost(b))[0]
      if (!next) break
      const tideSoon = t >= tideStarts && tide(d.wave) - t < 2200
      const target = tideSoon ? island(d) : { x: next.x + next.vx * 0.21, z: next.z + next.vz * 0.21 }
      const turn = angle(toward(q, target) - q.yaw),
        gap = dist(q, target)
      u.steer = clamp(turn * 2.32, -1, 1)
      u.go = clamp(cos(turn) + 0.15, 0.08, 1) * (tideSoon ? Math.min(gap, 1) : 0.94)
      if (!tideSoon && t >= q.ready) {
        const threat = incoming(d, i, t)
        if (threat && threat.ms <= 190 + i * 27) send('brace')
        else if (abs(turn) < 0.34 && gap > 2.85 && gap < 7.3 && !protectedAt(next, t)) send('boost')
      }
    }
  }
  return u
}
