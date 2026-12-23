import { bendAt, kartTime, newCircuit, sectorEnds, turboMs } from '../shared/karts.ts'
import { courseAt, halfStrip, raceWidth, type Course } from '../shared/circuit-course.ts'
import {
  angle,
  clamp,
  dist,
  gates,
  laps,
  loop,
  pi,
  rank,
  roadPoint,
  toward,
  track,
  type Body,
  type Driver,
  type Input,
  type World,
} from '../shared/sim.ts'
import { rebound, separate } from '../shared/road.ts'
import { names } from '../shared/data.ts'
import type { Street } from './street.ts'

const bounds = { halfWidth: 0.66, halfLength: 0.92 }
const lane = (v: Body, course: Course) => {
  const { r, t } = roadPoint(v)
  const { low, high } = raceWidth(course, t)
  return r >= low && r <= high
}
const body = (q: Driver): Body => ({
  x: q.x,
  z: q.z,
  yaw: q.angle,
  speed: q.speed,
  slide: q.slide,
  bump: q.bump,
  bumpAt: q.bumpAt,
})
const apply = (q: Driver, { yaw, ...state }: Body) => Object.assign(q, state, { angle: yaw })
const wrap = (d: number) => ((d + loop * 1.5) % loop) - loop / 2

// A glancing ricochet shouldn't flip the steering back and forth. At low
// speed the pedals choose the direction, so a nose against a rail can turn.
export function kartRate(speed: number, go: number) {
  const reversing = speed < -1.6 || (Math.abs(speed) <= 1.6 && go < 0)
  return (reversing ? -1 : 1) * (1.52 + 0.79 * clamp(Math.abs(speed) / 12, 0, 1))
}

export function resetKart(w: World, p: Driver, now: number) {
  // Give up one kart length, never jump forward to a checkpoint. Pick a
  // free lane first and work backwards if the entire row is occupied.
  const first = p.gate < 0 ? -9 : (p.gate * loop) / gates
  const end = ((p.gate + 1) * loop) / gates
  const t = clamp(p.progress - 2.1, first, end - 0.25)
  const course = courseAt(w)
  let safe = track(t),
    progress = t,
    best = -1
  for (const back of [0, 2.7, 5.4]) {
    const pos = Math.max(first, t - back)
    const { low, high } = raceWidth(course, pos)
    for (const r of [11, 8.35, 13.65]) {
      if (r < low + 0.35 || r > high - 0.35) continue
      const q = track(pos, r)
      let clearance = 3
      for (const other of w.people) {
        if (other !== p && other.kart >= 0 && !other.finish) clearance = Math.min(clearance, dist(other, q))
      }
      if (clearance > best) {
        best = clearance
        safe = q
        progress = pos
      }
    }
    if (best >= 2.45) break
  }
  const circuit = newCircuit()
  circuit.split = p.circuit?.split ?? []
  circuit.sectors = p.circuit?.sectors
  circuit.reset = now - w.trackStart
  Object.assign(p, safe, {
    speed: 0,
    slide: 0,
    boostUntil: 0,
    angle: safe.yaw,
    yaw: 0,
    pitch: -0.12,
    progress,
    stamp: now + 950,
    circuit,
  })
}

function rival(w: World, i: number, u: Input, skill: number, elapsed: number): Input {
  const p = w.people[i],
    a = roadPoint(p)
  // Alternating entry lines give each driver a different passing opportunity.
  // No catch-up multipliers: they accelerate, drift and hit the same pads.
  const lap = Math.max(0, Math.floor(p.gate / gates))
  const laneBias = ((i * 2 + lap) % 3) - 1
  const look = 4.9 + Math.max(0, p.speed - 10) * 0.18
  const turn = bendAt((a.t + look) % loop)
  const course = courseAt(w)
  const safe = raceWidth(course, (a.t + look) % loop)
  const base = 11.15 + laneBias * (1.65 - skill * 0.21)
  let line = base
  if (p.progress < 2) line = p.kart % 2 ? 9.26 : 12.74
  else {
    if (turn.inTurn) line -= 0.16 * skill
    for (const pad of course.strips) {
      const gap = wrap(pad.t - a.t)
      // Cautious pilots take the wider blue line. The others gamble
      // on the gold cut on alternating laps and have to hit it cleanly.
      if (pad.gold && (!skill || (i + lap) % 3 >= skill)) continue
      if (gap > -1 && gap < 14 && (i + lap + turn.index) % 4 <= skill)
        line += (pad.r - line) * (0.44 + 0.16 * skill)
    }
  }
  let ahead = 10.8,
    radius = 0,
    front: Driver | undefined
  for (const q of w.people) {
    if (q === p || q.kart < 0 || q.finish || dist(p, q) > 11) continue
    const b = roadPoint(q),
      metres = wrap(b.t - a.t)
    if (metres <= 0 || metres >= ahead || Math.abs(b.r - a.r) > 1.7) continue
    ahead = metres
    radius = b.r
    front = q
  }
  let brake = false
  if (front) {
    const closing = Math.max(0, p.speed - front.speed)
    // Better drivers stay in the wake on a straight, pulling out earlier
    // if the leader slows. Check both shoulders all the way to the pass.
    if (
      skill > 0 &&
      !turn.inTurn &&
      p.progress >= 2 &&
      front.speed > 9 &&
      Math.abs(angle(p.angle - front.angle)) < 0.28 &&
      ahead > 5 + (2 - skill) * 0.9 + 0.39 * closing
    )
      line = radius
    else if (ahead < 7 + Math.min(2.5, 0.3 * closing)) {
      const preferred = radius < 9.65 ? 1 : radius > 12.35 ? -1 : a.r >= radius ? 1 : -1
      let clear = false
      for (const side of [preferred, -preferred]) {
        const pass = clamp(radius + side * 2.24, Math.max(8.35, safe.low + 0.6), Math.min(13.68, safe.high - 0.6))
        if (Math.abs(pass - radius) < 1.85) continue
        const occupied = w.people.some((q) => {
          if (q === p || q === front || q.kart < 0 || q.finish || dist(p, q) > 12) return false
          const b = roadPoint(q)
          const gap = wrap(b.t - a.t)
          return gap > -2.2 && gap < ahead + 2.5 && Math.abs(b.r - pass) < 1.85
        })
        if (!occupied) {
          line = pass
          clear = true
          break
        }
      }
      if (!clear) {
        line = a.r
        brake = closing > 0 && ahead < 2.55 + closing * 0.28 + (closing * closing) / 38
      }
    }
  }
  const target = track(a.t + look, clamp(line, Math.max(8.35, safe.low + 0.72), Math.min(13.68, safe.high - 0.72)))
  const diff = angle(toward(p, target) - p.angle)
  // Rotate the quickest lap across the field. Every driver gets each
  // throttle profile exactly once, with challenge set by the selected night.
  const pace = [0.59, 0.69, 0.832][skill] + 0.035 * ((i + 2 * lap) % 3)
  const reaction = 140 + (2 - skill) * 100 + ((i * 139) % 300)
  const go = elapsed < reaction ? 0 : Math.abs(diff) > 1.09 ? 0.29 : pace
  return { ...u, brake, go, steer: clamp(diff * 2.26, -1, 1) }
}

// The wake trails the leader's actual heading. It narrows at the bumper,
// disappears sideways through bends and never stacks across several leaders.
function slipstream(w: World, p: Driver, u: Input, dt: number, heading: number, elapsed: number) {
  if (p.speed < 8 || u.go <= 0 || u.brake || Math.abs(angle(heading - p.angle)) > 0.44) return 0
  let tow = 0
  let leader = -1
  for (const q of w.people) {
    if (q === p || q.kart < 0 || q.finish || q.speed < 8 || Math.abs(angle(q.angle - p.angle)) > 0.36)
      continue
    const dx = p.x - q.x,
      dz = p.z - q.z
    const sin = Math.sin(q.angle),
      cos = Math.cos(q.angle)
    const gap = dz * cos - dx * sin
    if (gap < 2.2 || gap > 11) continue
    const offset = Math.abs(dx * cos + dz * sin) / (0.68 + 0.05 * gap)
    const strength = Math.min(1, (11 - gap) / 5, (gap - 2.2) / 1.4, (q.speed - 8) / 4)
    const pull = strength * (1 - offset * offset)
    if (pull > tow) {
      tow = pull
      leader = q.kart
    }
  }
  const previous = p.circuit?.draft ?? 0
  const response = 1 - Math.exp(-dt * (tow > previous ? 5 : 8))
  const draft = previous + (tow - previous) * response
  if (draft > 0.64 && tow > 0.55 && leader >= 0)
    p.circuit!.tow = { kart: leader, until: elapsed + 820 }
  return draft < 0.01 ? 0 : draft
}

// Banking the tow alone is never enough. Pull out while still behind the
// same moving kart with the pedal down, and clear its back wheel cleanly.
function passReady(w: World, p: Driver, elapsed: number) {
  const s = p.circuit!
  if (!s.tow) return false
  const q = w.people.find((r) => r.kart === s.tow!.kart)
  if (!q || q.finish || q.speed < 8 || p.speed < 8 || elapsed > s.tow.until || s.turbo > elapsed) {
    delete s.tow
    return false
  }
  const dx = p.x - q.x, dz = p.z - q.z
  const sin = Math.sin(q.angle), cos = Math.cos(q.angle)
  const gap = dz * cos - dx * sin
  const outside = Math.abs(dx * cos + dz * sin)
  if (gap < 1.6 || gap > 9 || Math.abs(angle(p.angle - q.angle)) > 0.68) {
    delete s.tow
    return false
  }
  if (outside < 2 * bounds.halfWidth || Math.abs(s.turn) < 0.08) return false
  delete s.tow
  return true
}

function steering(p: Driver, v: Body, u: Input, dt: number) {
  const s = p.circuit!,
    a = roadPoint(p)
  const { inTurn } = bendAt(a.t)
  const diff = angle(track(a.t).yaw - v.yaw)
  let target = u.steer
  // A held key feathers toward the curve as the kart reaches the apex.
  // No input means a straight wheel, including along the outside barrier.
  if (inTurn && u.steer > 0.6 && v.speed > 7 && Math.abs(diff) < 0.85) {
    const arc = v.speed / (a.r * kartRate(v.speed, u.go))
    const lock = clamp(arc + 1.22 * diff + 0.065, 0.34, 1)
    const blend = (u.steer - 0.6) * 1.82
    target += (lock - target) * blend
  }
  s.turn += (target - s.turn) * (1 - Math.exp(-dt * (Math.abs(target) > Math.abs(s.turn) ? 16 : 26)))
  if (Math.abs(s.turn) < 0.003) s.turn = 0
  const sliding =
    inTurn &&
    u.go > 0 &&
    !u.brake &&
    s.turn > 0.26 &&
    v.speed > 8.8 &&
    Math.abs(diff) < 0.8 &&
    a.r > 7.4 &&
    a.r < 14.65
  s.drift += ((sliding ? 1 : 0) - s.drift) * (1 - Math.exp(-dt * 10))
  if (s.drift < 0.01) s.drift = 0
  // Rear tyres slide out under load. Retain the independent collision impulse.
  if (sliding) v.slide = Math.max(-2.65, (v.slide || 0) - s.drift * dt * 12)
  return { sliding, pad: { ...u, steer: s.turn } }
}

function boost(p: Driver, source: keyof typeof turboMs, now: number, elapsed: number) {
  const s = p.circuit!,
    ms = turboMs[source]
  if (s.turbo >= elapsed + ms) return
  s.turbo = elapsed + ms
  delete s.tow
  s.source = source
  p.boostUntil = Math.max(p.boostUntil ?? 0, now + ms)
  p.speed = Math.min(19, p.speed + (source === 'drift' ? 2.9 : 4.5))
}

function dock(place: number) {
  const lane = (place - 1) % 3
  return { x: (place <= 3 ? 49.35 : 46.4) - (lane ? 0.46 : 0), z: -16 + [0, -2.43, 2.43][lane] }
}

// Once everyone is accounted for, leave timed-out drivers in the same safe
// pit lane as the finishers. No one has to walk a fourth lap to get outside.
export function finishGrid(p: Driver, place: number) {
  Object.assign(p, dock(place), { angle: pi / 2, speed: 0, slide: 0, boostUntil: 0 })
  if (p.circuit) Object.assign(p.circuit, { turn: 0, charge: 0, drift: 0, turbo: 0, draft: 0 })
}

export function driveCircuit(t: Street, i: number, input: Input, dt: number, bot: boolean) {
  const { w, now } = t,
    p = w.people[i]
  if (p.kart < 0) return
  const s = (p.circuit ??= newCircuit())
  if (p.finish) {
    const { x, z } = dock(rank(w, p))
    p.x += clamp(x - p.x, -dt * 4.6, dt * 4.6)
    p.z += clamp(z - p.z, -dt * 2.64, dt * 2.64)
    p.angle += angle(pi / 2 - p.angle) * dt * 3
    return
  }
  const elapsed = Math.max(0, now - w.trackStart),
    a = roadPoint(p),
    v = body(p)
  if (a.r < 6.15 || a.r > 15.96) return resetKart(w, p, now)
  const u = bot ? rival(w, i, input, t.s.skill, elapsed) : input
  const { sliding, pad } = steering(p, v, u, dt)
  const course = courseAt(w)
  s.draft = slipstream(w, p, u, dt, track(a.t).yaw, elapsed)
  if (s.turbo > elapsed) p.boostUntil = Math.max(p.boostUntil ?? 0, w.trackStart + s.turbo)
  t.roll(v, pad, dt, true, i)
  for (const q of w.people) {
    if (q !== p && q.kart >= 0 && !q.finish && dist(q, v) < 2.4) {
      const other = body(q)
      separate(v, other, bounds, now, (q) => lane(q, course))
      apply(q, other)
    }
  }
  let b = roadPoint(v)
  const edge = raceWidth(course, b.t)
  const hit = b.r < edge.low || b.r > edge.high
  if (hit) {
    const side = b.r < edge.low ? 1 : -1
    const slope = (side > 0 ? edge.low > 6.95 : edge.high < 15.05) ? edge.slope : 0
    const size = Math.hypot(1, slope)
    rebound(v, {
      x: (b.a * side + b.b * slope) / size,
      z: (b.b * side - b.a * slope) / size,
      depth: Math.abs(b.r - clamp(b.r, edge.low + 0.02, edge.high - 0.02)) / size,
    }, now)
    b = roadPoint(v)
  }
  apply(p, v)
  const delta = wrap(b.t - a.t)
  const forward = delta > 0 && p.speed > 0
  const progress = b.t + Math.round((p.progress - b.t) / loop) * loop
  const continuous = Math.abs(progress - p.progress) < 6
  if (continuous) p.progress = progress
  // A pad crossing or a clean turn can trigger a burst. No farming a charge
  // by spinning in the infield, counter-steering in place or scraping a rail.
  if (!forward || hit || u.brake || u.go <= 0 || now - (p.bumpAt ?? -1000) < 120) {
    s.charge = 0
    delete s.tow
  } else {
    if (passReady(w, p, elapsed)) boost(p, 'pass', now, elapsed)
    if (sliding) s.charge = Math.min(1, s.charge + dt / 0.53)
    else if (s.charge >= 1 && (s.turn <= 0.26 || !bendAt(a.t).inTurn)) {
      boost(p, 'drift', now, elapsed)
      s.charge = 0
    } else s.charge = Math.max(0, s.charge - 2.5 * dt)
    for (const stripe of course.strips) {
      const travel = wrap(stripe.t - a.t)
      const r = a.r + ((b.r - a.r) * travel) / delta
      if (travel > 0 && travel <= delta && Math.abs(r - stripe.r) <= halfStrip(stripe))
        boost(p, stripe.gold ? 'gold' : 'pad', now, elapsed)
    }
  }
  // Compare unwrapped positions, including the instant of crossing. A
  // backward crossing, a remote teleport or a stationary shove can't score.
  const next = ((p.gate + 1) * loop) / gates
  if (!continuous || !forward || progress < next || progress - next > 3.5 || p.gate >= gates * laps) return
  p.gate++
  // Use the fraction of this tick before the timing beam, including at
  // the wrap. Two karts can finish in one update with different times.
  const crossed = Math.max(1, Math.round(elapsed - dt * 1000 * clamp((progress - next) / delta, 0, 1)))
  if (p.gate > 0 && sectorEnds.includes(p.gate % gates || gates)) {
    const times = (s.sectors ??= [])
    times.push(crossed)
  }
  if (p.gate > 0 && p.gate % gates === 0) {
    const previous = s.split.reduce((total, ms) => total + ms, 0)
    s.split.push(Math.max(1, crossed - previous))
  }
  if (p.gate < gates * laps) return
  p.finish = crossed
  p.speed = p.slide = p.boostUntil = 0
  s.turn = s.drift = s.charge = s.turbo = s.draft = 0
  t.say(names[i] + ' finished • ' + kartTime(p.finish))
}
