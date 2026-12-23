import { moveName, moves, type Stroke } from './flick.ts'
import {
  across,
  cap,
  curve,
  direction,
  entries,
  forward,
  grade,
  groundAt,
  hitWall,
  nearby,
  surfaces,
  world,
  wrap,
  type ParkSurface,
  type Ground,
} from './park-layout.ts'
import type { Entrant } from './index.ts'

const { abs, cos, sin, PI, max, min, round, sign } = Math
export const gravity = 15.8,
  comboMs = 3650
export const targets = [1800, 2500, 3400]
export const holdPower = (p: Rider, now: number) => (!p.load ? 0 : cap((now - p.load) / 510))
export const trickLength = (p: Rider) => moves[p.move].ms
// A second stroke can flick the deck while the Ollie is still rising. A
// grabbed board is already caught. Neither action buys extra flight time.
export const canFlick = (p: Rider, now: number) =>
  p.air && !p.catchAt && (p.began < 0 || p.move === 'pop') && (p.vy > -0.55 || now - p.takeoff < 218)
export const lateFlick = (p: Rider) => p.move !== 'pop' && p.began - p.takeoff >= 165
export const spinError = (p: Rider) => p.spin - round(p.spin / PI) * PI
export const closestSpin = (p: Rider) => round(abs(p.spin) / PI) * 180
// The board spins around its own Y axis. The body turns around the
// opposite axis, so matching those turns adds up to a full deck rotation.
const bigspin = (p: Rider) => p.began >= 0 && closestSpin(p) === 180 && moves[p.move].spin === -sign(p.spin)
export function trickName(p: Rider) {
  const name = bigspin(p)
    ? (p.nose ? 'Nollie ' : '') + (moves[p.move].roll ? 'Big flip' : 'Bigspin')
    : moveName(p.move, p.nose)
  return (lateFlick(p) ? 'Late ' : '') + name
}
export const cleanAngle = 0.78
export const pushMs = 595
export const pushPhase = (p: Rider, t: number) => cap((t - p.pushAt) / pushMs)
export const slideEnd = (style: string) => (style === 'Noseslide' ? 1 : style === 'Tailslide' ? -1 : 0)
export function popOutWindow(p: Rider) {
  if (p.grind < 0 || p.dist < 1.2 || abs(p.balance) > 0.33) return false
  const q = surfaces[p.grind]
  const d = forward(q, p.x, p.z)
  const left = cos(direction(q) - p.yaw) < 0 ? d - q.start : q.end - d
  // Leave time to read the cue and finish a full thumb flick before
  // the trucks roll off. A centred approach still matters on release.
  return left <= max(1.2, p.speed * 0.43)
}
export const truckPitch = (p: Rider, t: number) => {
  const tip =
    p.style === 'Nosegrind' || p.style === 'Nose manual'
      ? -0.28
      : p.style === '5-0 grind' || p.style === 'Manual'
        ? 0.28
        : p.style === 'Crooked grind'
          ? -0.19
          : -0.24 * slideEnd(p.style)
  return tip * curve((t - p.railAt) / 126)
}
// Pump on the way through the bottom of a transition. Holding forward
// still rolls a full pipe, but a fresh extension adds energy to the climb.
export function pumpWindow(q: ParkSurface, d: number, yaw: number) {
  const heading = cos(yaw - direction(q))
  if (q.kind === 'quarter') return heading > 0.55 && d > -3.98 && d < -2.28
  if (q.kind !== 'pipe' || abs(heading) < 0.55) return false
  const bottom = (d / q.size + 5) * sign(heading)
  return bottom > -2.23 && bottom < 1.44
}
export const gridScore = (p: Rider, goal: number) => min(100, Math.floor((p.points * 60) / goal))
export function startRider(n = 0) {
  const f = entries[n]
  return {
    x: f.x,
    z: f.z,
    y: groundAt(f.x, f.z).h,
    yaw: f.yaw,
    speed: 6.4,
    vy: 0,
    lean: 0,
    pitch: 0,
    pushAt: -1000,
    pumpAt: -1000,
    driving: false,
    skid: 0,
    exit: 0,
    impact: 0,
    air: false,
    takeoff: -1,
    land: -1000,
    from: '',
    startX: f.x,
    startZ: f.z,
    spin: 0,
    turn: 0,
    stance: 1,
    move: 'pop' as Stroke,
    load: 0,
    power: 0,
    doubleAt: 0,
    buffer: undefined as { key: Stroke; nose: boolean; load: number; at: number } | undefined,
    began: -1,
    nose: false,
    grab: '',
    held: 0,
    released: 0,
    tail: false,
    manual: false,
    catchAt: 0,
    grind: -1,
    style: '',
    railAt: 0,
    side: 0,
    slide: 0,
    balance: 0,
    drift: 0,
    dist: 0,
    vert: 0,
    wall: 0,
    reset: n,
    placed: -1000,
    stun: -1000,
    streak: 0,
    until: 0,
    best: 0,
    points: 0,
    tricks: 0,
    bails: 0,
    bank: 0,
    reason: '',
    noteAt: -10000,
    past: [] as string[],
    visits: [] as number[],
    combo: [] as string[],
    high: 0,
  }
}
export type Rider = ReturnType<typeof startRider>
export function copyRider(p: Rider): Rider {
  return {
    ...p,
    visits: [...p.visits],
    past: [...p.past],
    combo: [...p.combo],
    buffer: p.buffer && { ...p.buffer },
  }
}

export function placeBoard(p: Rider, n: number, now: number, offset = 0) {
  const q = startRider(n)
  Object.assign(p, q, {
    x: q.x + offset * cos(q.yaw),
    z: q.z + offset * sin(q.yaw),
    points: p.points,
    best: p.best,
    tricks: p.tricks,
    bails: p.bails,
    visits: p.visits,
    past: p.past,
    high: p.high,
    placed: now,
  })
  p.y = groundAt(p.x, p.z).h
}
function notify(p: Rider, now: number, reason: string, bank = 0) {
  p.reason = reason
  p.noteAt = now
  p.bank = bank
}
function endCombo(p: Rider) {
  p.streak = 0
  p.combo = []
  p.until = 0
}
function reward(p: Rider, now: number, name: string, base: number, spot = -1) {
  if (p.streak && now > p.until) endCombo(p)
  const old = p.past.filter((n) => n === name).length
  // Cycling through real terrain, grabs and rotations builds a line. Parking
  // on the flat and mashing a single move quickly loses most of its value.
  const fresh = spot >= 0 && !p.visits.includes(spot)
  if (fresh) p.visits.push(spot)
  const stationary = p.speed < 1.4 && !(p.vert || p.grind >= 0)
  const scale = stationary ? 0.035 : p.speed < 3 ? 0.4 : 1
  if (stationary) endCombo(p)
  const pts = round(
    (base * scale * [1, 0.65, 0.065, 0.029, 0.014, 0.009, 0.005][min(6, old)] + (fresh ? 95 : 0)) *
      (1 + min(5, p.streak) * 0.22),
  )
  if (!pts) return
  if (!stationary && old < 2) p.streak++
  else p.streak = 1
  p.best = max(p.best, p.streak)
  p.tricks++
  p.points += pts
  p.high = max(p.high, pts)
  p.until = now + comboMs
  p.past = [name, ...p.past.slice(0, 9)]
  p.combo = p.streak === 1 ? [name] : [...p.combo.slice(-2), name]
  notify(p, now, stationary ? 'Build speed · ' + name : old >= 2 && !fresh ? 'Repeat · ' + name : name, pts)
}
function straighten(p: Rider) {
  p.spin = 0
  p.turn = 0
  p.vert = 0
  p.wall = 0
  p.began = -1
  p.nose = false
  p.grab = ''
  p.held = 0
  p.released = 0
  p.catchAt = 0
}
function releaseRail(p: Rider) {
  p.grind = -1
  p.manual = false
  p.balance = 0
  p.drift = 0
  p.dist = 0
  p.style = ''
  p.side = 0
  p.slide = 0
}
function bail(p: Rider, now: number, why: string) {
  endCombo(p)
  releaseRail(p)
  straighten(p)
  p.bails++
  p.stun = now + 950
  p.load = 0
  p.buffer = undefined
  p.air = false
  p.vy = 0
  p.speed = 0
  p.lean = 0
  p.pitch = 0
  p.skid = p.exit = p.impact = 0
  p.tail = false
  p.y = groundAt(p.x, p.z).h
  notify(p, now, why)
}
function settleSlide(p: Rider, now: number) {
  if (p.manual ? now - p.railAt >= 260 && p.dist >= 1.2 : p.dist > 0.53) {
    const precision = 1.12 - abs(p.balance) * 0.44
    const base = (p.manual ? 17 : 36) * min(p.dist, 13) + (slideEnd(p.style) ? 92 : p.slide ? 65 : 35)
    reward(p, now, p.style, round(base * precision), p.grind)
  }
  // Keep the angle at release. The rider levels the board on the way up.
  p.pitch += truckPitch(p, now)
  p.exit = p.slide * curve((now - p.railAt) / 115)
  releaseRail(p)
}
function beginAir(p: Rider, now: number, vy: number, feature = '') {
  p.exit += p.skid
  p.skid = 0
  p.air = true
  p.takeoff = now
  p.vy = vy
  p.from = feature
  p.startX = p.x
  p.startZ = p.z
  straighten(p)
}
function vertLaunch(p: Rider, q: ParkSurface, d: number, now: number, power: number) {
  // Up the wall, turn over the lip, then back into the transition.
  const heading = direction(q) + (d < -5 * q.size ? PI : 0)
  p.y = max(p.y, q.h(d))
  beginAir(p, now, 4.8 + cap(p.speed / 14) * 3.1 + power * 1.65, q.name)
  p.wall = wrap(heading)
  p.vert = sign(wrap(p.yaw - p.wall)) || 1
  p.turn = cap(p.speed, 5, 10.6)
  p.speed = 0.88
  p.yaw = p.wall
}
function innerWall(q: ParkSurface, d: number, yaw: number) {
  if (q.kind === 'quarter') return cos(yaw - direction(q)) > 0.52 && d <= 0.03
  if (q.kind !== 'pipe' || d < -10 * q.size || d > 0) return false
  return (d < -5 * q.size ? -1 : 1) * cos(yaw - direction(q)) > 0.52
}
function flip(p: Rider, key: Stroke, nose: boolean, now: number) {
  p.began = now
  p.doubleAt = 0
  p.move = key
  p.nose = nose
  p.grab = ''
  p.held = 0
  p.released = 0
  p.catchAt = 0
}
export function pop(p: Rider, key: Stroke, nose: boolean, now: number) {
  const power = holdPower(p, now)
  const load = p.load
  p.load = 0
  if (p.air) {
    if (canFlick(p, now) && (p.began < 0 || key !== 'pop')) {
      flip(p, key, p.began < 0 ? nose : p.nose, now)
      return
    }
    if (p.began >= 0 && now - p.began < 260 && p.move === key && (key === 'kick' || key === 'heel')) {
      p.doubleAt = now
      p.move = key === 'kick' ? 'double' : 'doubleHeel'
    } else if (p.vy < -1 && p.y - groundAt(p.x, p.z).h < -p.vy * 0.132) {
      p.buffer ??= { key, nose, load, at: now }
    }
    return
  }
  p.buffer = undefined
  p.power = power
  const floor = groundAt(p.x, p.z)
  const q = floor.part
  const style = p.style
  const popOut = popOutWindow(p)
  if (p.grind >= 0 || p.manual) settleSlide(p, now)
  if (q && innerWall(q, floor.d, p.yaw) && p.pitch > 0.46 && p.speed > 2.2)
    vertLaunch(p, q, floor.d, now, power)
  else {
    const vault = style ? 0 : max(-1, min(2.6, sin(p.pitch) * p.speed * 0.79))
    beginAir(p, now, 4.98 + power * 1.84 + vault, popOut ? 'Pop out' : q?.name || style)
  }
  flip(p, key, nose, now)
}
// Check the path over both edges. A drop off the side can travel just
// as far, while a clean Dock gap can land at the same height it left.
function clearance(p: Rider) {
  if (!p.from) return
  for (const q of nearby(p.startX, p.startZ)) {
    if (q.name !== p.from || (q.kind !== 'stairs' && q.kind !== 'gap')) continue
    const start = forward(q, p.startX, p.startZ)
    const end = forward(q, p.x, p.z)
    const lip = q.kind === 'stairs' ? q.end : 2.9
    if (start < q.start || start > 0 || end < lip) continue
    const r = across(q, p.startX, p.startZ)
    const drift = (across(q, p.x, p.z) - r) / (end - start)
    if (abs(r - drift * start) <= q.wide && abs(r + drift * (lip - start)) <= q.wide) return q
  }
}
export function onGround(p: Rider, now: number, locking = false) {
  const a = spinError(p)
  const count = closestSpin(p)
  if (abs(a) > cleanAngle) return bail(p, now, 'Sideways · release your turn sooner')
  if (p.began >= 0 && now - p.began < trickLength(p) - 62 && !p.catchAt)
    return bail(p, now, lateFlick(p) ? 'Under-rotated · flick earlier' : 'Under-rotated · hold for more pop')
  // Grab is also the rail modifier. Converting it into a grind earns
  // neither an extra hand grab nor a late-release penalty.
  const held = locking && !p.released ? 0 : p.held
  const release = p.released ? now - p.released : 0
  const caught = held > 110 && release >= 92 && release < 362 && abs(a) < 0.23
  const late = held > 110 && release < 57
  p.impact = cap((abs(p.vy) + abs(a) * 3 + (late ? 2 : 0)) / 10)
  if (p.began >= 0 || count || held > 110 || p.vert) {
    const move = p.began >= 0 ? trickName(p) : p.vert ? 'Air' : ''
    const travel = Math.hypot(p.x - p.startX, p.z - p.startZ)
    const gap = clearance(p)
    const popOut = p.from === 'Pop out'
    const bonus =
      (abs(a) < 0.14 && count ? 60 : 0) + min(130, round(travel * 4)) + (gap ? 110 : 0) + (p.vert ? 95 : 0)
    const pts =
      (move ? moves[p.began >= 0 ? p.move : 'pop'].points : 0) +
      count * 0.49 +
      (bigspin(p) ? 75 : 0) +
      (popOut ? 65 : 0) +
      (p.began >= 0 && p.stance < 0 ? 34 : 0) +
      (p.nose ? 50 : 0) +
      (lateFlick(p) ? 55 : 0) +
      (late ? 12 : held > 110 ? 55 + min(140, held * 0.19) + (caught ? 82 : 0) : 0)
    const label = [count ? (p.spin < 0 ? 'BS ' : 'FS ') + count : '', move, held > 110 ? p.grab : '']
      .filter(Boolean)
      .join(' ')
    reward(p, now, label, (pts + bonus) * (late ? 0.57 : 1), gap?.id)
    if (p.began >= 0 && p.stance < 0 && p.noteAt === now) p.reason = 'Switch ' + p.reason
    if (gap && p.noteAt === now) p.reason = gap.name + ' · ' + p.reason
    if (popOut && p.noteAt === now) p.reason = 'Pop out · ' + p.reason
    if (late && p.noteAt === now) p.reason = 'Late release · ' + p.reason
    if (caught && p.noteAt === now) p.reason = 'Clean catch · ' + p.reason
  }
  p.stance *= count % 360 ? -1 : 1
  if (!p.vert) p.yaw = wrap(p.yaw + a * 0.27)
  p.speed *= (1 - abs(a) * 0.14) * (late ? 0.93 : 1)
  p.land = now
  p.air = false
  p.vy = 0
  straighten(p)
}
function tryRail(p: Rider, a: Entrant, now: number, next: Ground) {
  if (p.speed < 1.3 || p.vert || p.vy > 1.1 || now - p.takeoff < 185) return false
  const grip = !!a.pad.hold && !a.locked
  const reach = grip ? 0.68 : 0.37
  for (const part of nearby(p.x, p.z)) {
    const type = part.kind
    if (type !== 'rail' && type !== 'box') continue
    const d = forward(part, p.x, p.z),
      r = across(part, p.x, p.z)
    if (d < part.start || d > part.end || abs(r) > part.wide + reach) continue
    const h = part.h(d)
    if (h < next.h - 0.07 || p.y < h - 0.17 || p.y > h + 0.14) continue
    const dir = direction(part)
    if (abs(cos(dir - p.yaw)) < (grip ? 0.54 : 0.77)) continue
    if (p.began >= 0 && now - p.began < trickLength(p) - 91) continue
    const steer = a.locked ? 0 : axis(a.pad.steer)
    const go = a.locked ? 0 : axis(a.pad.go)
    const angle = spinError(p)
    const acrossBar = abs(angle) > cleanAngle || abs(steer) > 0.49
    let style = grip ? (go < -0.1 ? '5-0 grind' : 'Nosegrind') : go < -0.32 ? 'Crooked grind' : '50-50'
    if (acrossBar) {
      style = 'Boardslide'
      if (type === 'rail' && grip && abs(go) > 0.33) style = go > 0 ? 'Noseslide' : 'Tailslide'
      p.spin = round(p.spin / PI) * PI
    }
    const side = sign(angle) || sign(steer) || 1
    const travel = cos(dir - p.yaw) < 0 ? -1 : 1
    const yaw = wrap(dir + (travel < 0 ? PI : 0))
    // The trucks lock onto the centre of a bar or roll on the wide top of a box.
    // An angled approach or an assisted catch still carries weight to that side.
    const radius = type === 'rail' ? 0 : part.wide - 0.12
    const line = cap(r, -radius, radius)
    const offset = (travel * (r - line)) / (part.wide + reach - radius)
    const approach = sin(p.yaw - yaw)
    p.y = h
    p.catchAt = now
    onGround(p, now, grip)
    if (p.stun > now) return true
    p.grind = part.id
    p.railAt = now
    p.style = style
    p.balance = cap(offset * 0.65 + approach * 0.36, -0.78, 0.78)
    p.drift = offset * 0.59 + approach * 1.04
    p.dist = 0
    p.slide = acrossBar ? -side * PI * 0.5 : style === 'Crooked grind' ? -0.41 : 0
    p.exit = -angle
    p.side = line - 0.4 * slideEnd(style) * side * travel
    p.yaw = yaw
    Object.assign(p, world(part, d, p.side))
    return true
  }
  return false
}
function balance(p: Rider, now: number, dt: number, steer: number, impair: number) {
  const age = (now - p.railAt) * 0.001
  p.drift += (p.balance * 2.3 + cos(p.railAt * 0.004 + age * 3.5) * 1.8 + steer * 4.8) * dt
  p.drift *= Math.exp(-2.9 * dt)
  p.balance +=
    dt *
    (p.drift + steer * 1.08 + sin(p.railAt + age * 5.4) * 0.42) *
    (1 + impair * 0.53 + min(age * 0.25, 1))
  p.dist += p.speed * dt
  if (abs(p.balance) > 1) {
    bail(p, now, 'Lost balance · lean the other way')
    return false
  }
  return true
}

function grind(p: Rider, a: Entrant, now: number, dt: number, steer: number) {
  const q = surfaces[p.grind],
    s = cos(direction(q) - p.yaw) < 0 ? -1 : 1
  const d = forward(q, p.x, p.z) + s * p.speed * dt
  p.pitch = Math.atan(grade(q, cap(d, q.start, q.end)) * s)
  p.speed = cap(p.speed - dt * (sin(p.pitch) * 8.9 + 0.74), 2, 16)
  if (!balance(p, now, dt, steer, a.impairment)) return
  if (d < q.start || d > q.end) {
    const style = p.style
    settleSlide(p, now)
    beginAir(p, now, 1.7, style)
  } else {
    Object.assign(p, world(q, d, p.side))
    p.y = q.h(d)
  }
}
function rebound(p: Rider, now: number, sign: number) {
  p.yaw = wrap(p.yaw + (sign < 0 ? -1 : 1) * 2.61)
  p.speed = cap(p.speed * 0.42, 1.8, 4.4)
  endCombo(p)
  notify(p, now, 'Turn back · pop to clear the ledge')
}
function float(p: Rider, a: Entrant, now: number, dt: number, steer: number) {
  const age = (now - p.takeoff) * 0.001
  const held = a.pad.hold && !a.locked
  if (p.vert) {
    const duration = max(0.1, (2 * (p.vy + age * gravity)) / gravity)
    const u = cap(age / duration)
    // The camera turns with the trajectory. The extra body spin remains
    // independent, as on a normal flat-ground 180.
    p.yaw = wrap(p.wall + p.vert * PI * (0.5 - 0.5 * cos(PI * u)))
    p.speed = 1.45 + cap(u * 5 - 3) * max(2, p.turn * 0.69)
  } else {
    const spin = abs(steer) > 0.14 ? steer * 7.65 : 0
    p.turn += (spin - p.turn) * (1 - Math.exp(-(spin ? 12 : 17) * dt))
    p.yaw = wrap(p.yaw + steer * dt * 0.24)
  }
  // Releasing the shoulders bleeds angular momentum before the rider
  // squares up. The tiny correction only helps near a rideable angle.
  if (!p.vert) p.spin += p.turn * dt
  else if (abs(steer) > 0.14) p.spin += steer * 6.2 * dt
  if (abs(steer) <= 0.14) {
    const e = spinError(p)
    if (abs(e) < 0.57) p.spin -= e * (1 - Math.exp(-12 * dt))
  }
  if (!held && p.grab && !p.released) p.released = round(now)
  if (held && !p.released) {
    if (p.began < 0 || now - p.began >= trickLength(p) - 63) {
      p.grab ||= a.pad.go < -0.16 ? 'Tailgrab' : a.pad.go > 0.37 ? 'Nosegrab' : steer < 0 ? 'Melon' : 'Indy'
      p.held += dt * 1000
      if (!p.catchAt) p.catchAt = now
    }
  }
  const nextX = p.x + sin(p.yaw) * p.speed * dt,
    nextZ = p.z - cos(p.yaw) * p.speed * dt
  const next = groundAt(nextX, nextZ)
  const y = p.y + (p.vy - gravity * dt * 0.5) * dt
  p.vy -= gravity * dt
  p.pitch += (cap(p.vy * 0.051, -0.41, 0.41) - p.pitch) * (1 - Math.exp(-8 * dt))
  const blocked = hitWall(nextX, nextZ)
  if (blocked || (next.h > y + 0.165 && next.h - p.y > 0.15)) {
    // A midair collision used to shorten the arc, yet still bank the flip.
    // Recover facing away from the obstruction so the next push is usable.
    p.yaw = wrap(p.yaw + PI)
    bail(p, now, blocked ? 'Hit the barrier · turn before popping' : 'Clipped the ledge · pop higher')
    return
  }
  p.x = nextX
  p.z = nextZ
  p.y = y
  if (tryRail(p, a, now, next)) return
  if (p.y <= next.h) {
    p.y = next.h
    onGround(p, now)
  }
}

function ride(p: Rider, a: Entrant, now: number, dt: number, steer: number, go: number) {
  const surface = groundAt(p.x, p.z),
    q = surface.part
  if (!p.manual && p.tail && p.speed > 2.1 && !a.locked) {
    p.manual = true
    p.style = go < -0.3 ? 'Nose manual' : 'Manual'
    p.railAt = now
  }
  if (p.manual) {
    if (!p.tail || p.speed < 1 || a.locked) settleSlide(p, now)
    else if (!balance(p, now, dt, steer, a.impairment)) return
  }
  const load = holdPower(p, now)
  // Carving gets tighter at walking speed, while a brake + steer carves
  // into a power slide. A stationary board can pivot in its own footprint.
  const brake = max(0, -go),
    throttle = max(0, go)
  const transition = q?.kind === 'pipe' || q?.kind === 'quarter'
  if (
    q &&
    throttle > 0.45 &&
    !p.driving &&
    now - p.pumpAt > 850 &&
    !p.manual &&
    !load &&
    p.speed > 2.3 &&
    pumpWindow(q, surface.d, p.yaw)
  ) {
    p.pumpAt = round(now)
    notify(p, now, 'Pump · speed carried up the wall')
  }
  if (throttle > 0.45) p.driving = true
  else if (throttle < 0.19) p.driving = false
  const slide = brake * steer * cap((p.speed - 1.8) / 4.8) * (p.manual ? 0 : 1)
  p.skid += (-slide * 0.86 - p.skid) * (1 - Math.exp(-10 * dt))
  if (abs(p.skid) < 0.0001) p.skid = 0
  const rate = (2.63 - min(p.speed, 13) * 0.105 + brake * 1.06) * (1 - 0.32 * load) * (p.manual ? 0.29 : 1)
  p.yaw = wrap(p.yaw + steer * rate * dt)
  const incline = q ? grade(q, surface.d) * cos(direction(q) - p.yaw) : 0
  const gradeAngle = Math.atan(incline)
  p.pitch += (gradeAngle - p.pitch) * (1 - Math.exp(-16 * dt))
  // A cycle consists of wind-up, a planted kick, and recovery. The scene
  // uses the same phase, including online riders between room snapshots.
  const canKick = !transition || (surface.d < -10 * q.size && p.speed < 5)
  if (
    canKick &&
    throttle > 0.08 &&
    !p.manual &&
    load < 0.19 &&
    p.speed < 11.9 &&
    now - p.pushAt >= pushMs &&
    now - p.land > 98
  )
    p.pushAt = round(now)
  const stroke = pushPhase(p, now)
  const plant = cap((stroke - 0.18) / 0.32)
  const impulse = sin(PI * plant) ** 2 * 6.25
  const leg =
    canKick && !p.manual ? impulse * (7.5 + 3.65 * cap(1 - p.speed / 3.1)) : transition && !p.manual ? 5.9 : 0
  const push = throttle * max(0, 1 - p.speed / 13) * leg
  const pump = sin(PI * cap((now - p.pumpAt) / 260)) ** 2 * 15.8
  const drag = 0.39 + p.speed * 0.043 + abs(steer) * p.speed * 0.055
  p.speed = cap(p.speed + dt * (push + pump - 11 * brake - drag - sin(gradeAngle) * 9.74), 0, 16)
  if (q && innerWall(q, surface.d, p.yaw)) {
    const d = surface.d / q.size,
      edge = d < -5 ? 10 + d : -d
    if (edge < 0.182 && p.speed > 2.2) {
      if (p.manual) settleSlide(p, now)
      vertLaunch(p, q, surface.d, now, load)
      return
    }
    if (p.speed < 0.81 && incline > 0.21 && brake < 0.2) {
      p.yaw = wrap(p.yaw + PI)
      p.speed = 2.2
      return
    }
  }
  if (q && p.speed < 0.27 && incline > 0.16 && brake < 0.08 && throttle < 0.15) {
    p.yaw = wrap(p.yaw + PI)
    p.stance *= -1
    p.speed = 1.27
    p.pitch = -p.pitch
    return
  }
  const distance = p.speed * dt * cos(gradeAngle)
  const x = p.x + sin(p.yaw) * distance,
    z = p.z - cos(p.yaw) * distance,
    next = groundAt(x, z)
  if (hitWall(x, z) || next.h > p.y + 0.168) {
    if (p.manual) releaseRail(p)
    rebound(p, now, steer)
    return
  }
  for (const t of nearby(x, z)) {
    if (t.kind !== 'rail' || t.name === 'Coping' || abs(across(t, x, z)) > 0.149) continue
    const d = forward(t, x, z)
    if (d < t.start || d > t.end || t.h(d) < next.h + 0.21) continue
    rebound(p, now, steer)
    return
  }
  p.x = x
  p.z = z
  const kicker = q?.kind === 'launch' && next.part !== q && cos(direction(q) - p.yaw) > 0.65
  const launch = q?.kind === 'gap' && next.part !== q && cos(direction(q) - p.yaw) > 0.65
  if (next.h < p.y - 0.164 || kicker || launch) {
    if (p.manual) settleSlide(p, now)
    beginAir(p, now, (kicker || launch ? 1.51 : 0) + p.speed * sin(gradeAngle), q?.name)
  } else {
    p.y = next.h
    if (q?.kind === 'stairs' && surface.d > 0) p.speed *= Math.exp(-1.23 * dt)
  }
}
const axis = (n: number) => (Number.isFinite(n) ? cap(n, -1, 1) : 0)
export function progress(p: Rider, a: Entrant, now: number, dt: number) {
  if (p.stun > now) return
  if (p.stun > 0) {
    p.stun = -1
    p.speed = 2.88
    p.land = now
  }
  // The link clock measures free rolling. A committed jump, manual or
  // grind stays live until the rider lands it, steps off or bails.
  if (p.streak) {
    if (p.air || p.manual || p.grind >= 0) p.until += dt * 1000
    else if (now > p.until) endCombo(p)
  }
  if (a.locked || (p.load && now - p.load > 6500)) p.load = 0
  if (a.locked) p.tail = false
  if (p.buffer && (a.locked || now - p.buffer.at > 244)) p.buffer = undefined
  if (p.buffer && !p.air && now - p.land >= 72) {
    const { key, nose, load } = p.buffer
    p.load = load
    pop(p, key, nose, now)
  }
  const steer = a.locked ? 0 : cap(axis(a.pad.steer) + sin(now * 0.0032) * a.impairment * 0.19, -1, 1),
    go = a.locked ? 0 : axis(a.pad.go)
  p.lean += (steer - p.lean) * (1 - Math.exp(-10 * dt))
  if (p.exit && p.grind < 0) p.exit = abs(p.exit) < 0.0001 ? 0 : p.exit * Math.exp(-18 * dt)
  if (p.grind >= 0) grind(p, a, now, dt, steer)
  else if (p.air) float(p, a, now, dt, steer)
  else ride(p, a, now, dt, steer, go)
}

// The preview runs a short copy of the ride with the steering released.
// It has no side effects, uses the real rail catch test and intentionally
// leaves a player free to change the prediction with a turn or late flick.
export function landingGuide(source: Rider, t: number) {
  if (!source.load || source.air || source.stun > t) return
  const copy = copyRider(source)
  const neutral: Entrant = {
    i: 0,
    bot: false,
    active: true,
    edge: 0,
    locked: false,
    impairment: 0,
    pad: { yaw: 0, pitch: 0, steer: 0, go: 0, seq: 0 },
  }
  pop(copy, 'pop', false, t)
  const path: { x: number; y: number; z: number }[] = []
  for (let n = 1; n <= 194; n++) {
    progress(copy, neutral, t + 10 * n, 0.01)
    if (n % 9 === 0) path.push({ x: copy.x, y: copy.y, z: copy.z })
    if (!copy.air) {
      const rail = copy.grind >= 0 ? surfaces[copy.grind] : undefined
      const blocked = copy.stun > t
      const clear = !rail && !blocked ? clearance(copy)?.name : undefined
      return { x: copy.x, y: copy.y, z: copy.z, path, rail: rail?.name, clear, blocked, ms: 10 * n }
    }
  }
}
