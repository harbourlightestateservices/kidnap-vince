import type { Competition, Entrant, Match } from './index.ts'
import { crewRoles } from '../crew-roles.ts'

export type Profile = [number, number, number]
type Piece = { name: string; height: number; shape: Profile; stamp: string }
// All three widths start at 50. Even with the widest assistance band every
// part of the pot needs a deliberate move.
const collection: Piece[] = [
  { name: 'The Codfather', height: 1.98, shape: [27, 88, 25], stamp: 'Top hat' },
  { name: 'Best Manatee', height: 2.15, shape: [72, 90, 31], stamp: 'Monocle' },
  { name: 'I Do, Squid', height: 2.24, shape: [78, 26, 86], stamp: 'Bow tie' },
  { name: 'Ring Bear', height: 2.11, shape: [86, 72, 24], stamp: 'Gold ring' },
  { name: 'Flower Gull', height: 2.22, shape: [25, 74, 68], stamp: 'Flowers' },
  { name: 'Lobster of Honour', height: 1.95, shape: [32, 91, 76], stamp: 'Tiara' },
  { name: 'Page Buoy', height: 2.17, shape: [76, 29, 22], stamp: 'Shades' },
  { name: 'Whale of a Wedding', height: 1.84, shape: [32, 94, 20], stamp: 'Fountain' },
  { name: 'Crab Cake', height: 1.93, shape: [92, 71, 28], stamp: 'Cherry' },
  { name: 'Cold Feet', height: 2.13, shape: [74, 89, 21], stamp: 'Scarf' },
  { name: 'Seal the Deal', height: 2.04, shape: [82, 31, 71], stamp: 'Beach ball' },
  { name: 'First Mate', height: 2.17, shape: [29, 69, 84], stamp: 'Moustache' },
  { name: 'Beacon of Love', height: 2.33, shape: [91, 32, 70], stamp: 'Lantern' },
  { name: 'Matrimoose', height: 1.89, shape: [29, 85, 69], stamp: 'Antlers' },
  { name: 'Something Brewed', height: 1.92, shape: [70, 32, 88], stamp: 'Marshmallows' },
  { name: 'Just Marinated', height: 2.25, shape: [27, 68, 30], stamp: 'Veil' },
  { name: 'Toad the Knot', height: 1.88, shape: [76, 92, 33], stamp: 'Crown' },
]
export interface Potter {
  made: number
  stars: number
  // Foot, belly, lip, stamp, then a brief display on the wheel.
  band: number
  r: Profile
  velocity: number // signed width change, units per second
  exact: number // one bit per centred band of the current pot
  aim: number
  hold: number
  at: number
  miss: number
  misses: number
  star: boolean // most recent firing, powers one faster wheel
  rushed?: boolean
  quality: number
  last: number
  assist: number
  locked: boolean
}
export interface PotteryState {
  seed: number
  crew: Potter[]
}

export const pressTime = 230
export const showTime = 1280
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
const limit = (p: Entrant) => Math.round((p.edge * 0.9 - p.impairment * 1.25) * 10) / 10
const fresh = (): Profile => [50, 50, 50]
export function pieceAt(seed: number, n: number) {
  // A non-zero stride through a prime-sized set visits every shape before
  // repeating. Everyone gets the same order, independent of bot decisions.
  const count = collection.length,
    step = 1 + (Math.floor(seed / count) % (count - 1))
  const id = (seed + step * (n + Math.floor(n / count))) % count
  const item = collection[id]
  const shape = item.shape.map(
    (v, k) => v + (((Math.floor(seed / ((k + 1) * 157)) + n * (k + 2)) % 7) - 3),
  ) as Profile
  const glaze = (Math.floor(seed / count) + n) % 3
  return { ...item, id, shape, glaze }
}

export const shapeWindow = (p: Potter) => Math.max(4.5, 8.5 - Math.min(6, p.made) * 0.5 + p.assist)
export const centres = (p: Potter) => (p.exact & 1) + ((p.exact >> 1) & 1) + ((p.exact >> 2) & 1)
export const onCentre = (p: Potter, error: number) => error <= shapeWindow(p) * 0.31
export const stampWindow = (p: Potter) =>
  Math.min(
    0.86,
    0.54 - 0.026 * Math.min(6, p.made) + p.assist * 0.044 + 0.105 * p.misses + 0.018 * centres(p),
  )
const period = (p: Potter) => 2690 - 100 * Math.min(6, p.made)
export const stampAt = (p: Potter, t: number) => -Math.cos((2 * Math.PI * (t - p.at)) / period(p))
export const currentPiece = (p: Potter) => p.made - Number(p.band === 4)
export const settleTime = (p: Potter) => p.star ? 160 : pressTime
export const canFire = (p: Potter) => p.band === 3 && !p.locked && !p.misses && centres(p) >= 2

// Quick fire is an earned alternative to attempting the stamp. It banks
// the sculpture now, without a star, stamp points or the next speed boost.
function finish(p: Potter, t: number, star: boolean) {
  p.star = star
  p.stars += Number(star)
  p.made++
  p.band = 4
  p.last = p.at = t
}
function fire(p: Potter, t: number) {
  if (!canFire(p)) return
  p.rushed = true
  finish(p, t, false)
}

function stamp(p: Potter, t: number) {
  if (t - p.miss < 420) return
  const error = Math.abs(stampAt(p, t)),
    margin = stampWindow(p)
  if (error > margin) {
    p.miss = t
    p.misses++
    return
  }
  p.quality += Math.max(0, Math.round(180 * (1 - error / margin)) - 20 * p.misses)
  finish(p, t, !p.misses && error < margin * 0.52)
}

// Fixed seeded variation keeps late bot takeovers reproducible and avoids
// coupling another player's odds to how frequently a client sends input.
function variation(seed: number, n: number, i: number, band: number) {
  const v = Math.imul(seed + 7919 * (n + 1) + 173 * (i + 1), 1103515245) ^ Math.imul(band + 83, 1597334677)
  return (Math.imul(v ^ (v >>> 16), 2246822519) >>> 0) / 4294967296
}
function botStamp(seed: number, p: Potter, a: Entrant, m: Match, dt: number, behind: boolean) {
  const age = m.elapsed - p.at,
    swing = period(p) / 2,
    k = Math.floor(age / swing)
  if (canFire(p) && age >= 175) {
    const nerve = 1 - 0.42 * crewRoles[a.i].caution
    const rush = behind && variation(seed, p.made, a.i, 31) < nerve
    if (rush || m.duration - m.elapsed < swing * 0.53) return fire(p, Math.round(m.elapsed))
  }
  const precision = [0.87, 0.64, 0.445][m.difficulty] + a.impairment * 0.09
  const scatter = variation(seed, p.made, a.i, k + 10) - 0.5
  const when = (k + 0.5 + scatter * precision * 0.62) * swing
  if (age >= when && age - dt * 1000 < when) stamp(p, Math.round(m.elapsed))
}
function shape(d: PotteryState, p: Potter, a: Entrant, m: Match, dt: number) {
  const k = p.band,
    r = p.r[k],
    target = pieceAt(d.seed, p.made).shape[k]
  const age = m.elapsed - p.at
  const band = shapeWindow(p)
  let speed = (76 + p.assist * 4) * dt * (1 + 0.083 * centres(p)) * (p.star ? 1.6 : 1)
  let move = 0
  const steer = Number.isFinite(a.pad.steer) ? clamp(a.pad.steer, -1, 1) : 0
  if (a.bot) {
    const focus = variation(d.seed, p.made, a.i, k)
    const delay = [920, 535, 285][m.difficulty] + focus * [760, 540, 280][m.difficulty]
    if (age < delay) return
    const offset = (variation(d.seed, p.made, a.i, k + 4) - 0.5) * band * [1.72, 1.3, 0.85][m.difficulty]
    speed *= [0.68, 0.83, 0.96][m.difficulty]
    move = clamp(target + offset - r, -speed, speed)
  } else if (Math.abs(steer) > 0.025) {
    // Damp a continuous squeeze as it reaches the guide, so release timing
    // is manageable at room update rates. Each new band starts at rest.
    if (age < 150 && p.band > 0) return
    p.aim = -1
    // Split the step at the edge of the band. At 80 ms a coarse frame
    // otherwise crosses the whole narrow target before damping engages.
    const gap = Math.max(0, Math.abs(r - target) - band)
    if (gap < speed) speed = gap + (p.star ? 0.277 : 0.35) * (speed - gap)
    move = speed * steer
  } else if (p.aim >= 0) move = clamp(p.aim - r, -speed, speed)
  // Wet clay responds quickly to steady hands but takes a short distance
  // to unload. Split at zero velocity so a slow client cannot overshoot on
  // a reversal. A drag aimed at an exact width is stopped by the other rib.
  const old = p.velocity
  if (old && (move * old < 0 || (!move && p.aim < 0))) {
    const remaining = Math.abs(old) / 1410
    const braking = Math.min(dt, remaining)
    const end = old * (1 - braking / remaining)
    const next = move / dt
    move = (old + end) * 0.5 * braking + next * (dt - braking)
    p.velocity = Math.round(dt > braking ? next : end)
  } else p.velocity = Math.round(move / dt)
  p.r[k] = Math.round(clamp(r + move, 0, 100) * 100) / 100
  if (p.r[k] === p.aim || p.r[k] === 0 || p.r[k] === 100) p.velocity = 0
  const error = Math.abs(p.r[k] - target)
  const aimed = p.aim < 0 || Math.abs(p.aim - target) <= band
  const engaged = a.bot || p.aim >= 0 || !!p.hold || !!move || Math.abs(steer) > 0.025
  p.hold = engaged && error <= band && aimed ? p.hold + Math.round(dt * 1000) : 0
  if (p.hold < settleTime(p)) return
  p.quality += Math.round(100 * (1 - error / band))
  if (onCentre(p, error)) p.exact |= 1 << k
  p.r[k] = target
  p.at = Math.round(m.elapsed)
  p.band++
  p.hold = p.velocity = 0
  p.aim = -1
}

function drawOrder(seed: number, i: number) {
  // A seeded permutation only breaks exact dead heats, including six idle
  // players. No advantage for the host or for a particular character.
  return ((seed % 6) + i * (seed % 11 < 5 ? 5 : 1)) % 6
}
export function leaders(d: PotteryState, indices: number[]) {
  return [...indices].sort((i, j) => {
    const a = d.crew[i],
      b = d.crew[j]
    return (
      b.made - a.made ||
      b.stars - a.stars ||
      b.quality - a.quality ||
      a.last - b.last ||
      drawOrder(d.seed, i) - drawOrder(d.seed, j)
    )
  })
}

const pottery: Competition<PotteryState> = {
  duration: 70000,
  init(m) {
    return {
      seed: Math.floor(m.random() * 1_000_000),
      crew: m.people.map((a) => ({
        made: 0,
        stars: 0,
        band: 0,
        r: fresh(),
        velocity: 0,
        exact: 0,
        aim: -1,
        hold: 0,
        at: 0,
        miss: -1000,
        misses: 0,
        star: false,
        quality: 0,
        last: 0,
        assist: limit(a),
        locked: a.locked,
      })),
    }
  },
  act(d, m, i, command) {
    const p = d.crew[i],
      a = m.people[i]
    if (!p || !a?.active || a.bot || a.locked || m.elapsed < 0 || m.elapsed >= m.duration) return
    // Include the piece AND band, so a delayed drag cannot move the new pot.
    if (p.band === 3) {
      if (command === 'stamp:' + p.made) stamp(p, Math.round(m.elapsed))
      else if (command === 'fire:' + p.made) fire(p, Math.round(m.elapsed))
      return
    }
    if (p.band > 2) return
    if (command === 'lift:' + p.made + ':' + p.band) {
      p.aim = -1
      p.hold = p.velocity = 0
      return
    }
    const match = /^pull:(\d{1,3}):([012]):(100|[0-9]{1,2})$/.exec(command)
    if (match && Number(match[1]) === p.made && Number(match[2]) === p.band) p.aim = Number(match[3])
  },
  tick(d, m, dt) {
    if (m.elapsed < 0 || dt <= 0 || !Number.isFinite(dt)) return
    if (m.elapsed >= m.duration) return true
    const lead = m.people.reduce((n, a) => a.active ? Math.max(n, d.crew[a.i].made) : n, 0)
    for (const a of m.people) {
      if (!a.active) continue
      const p = d.crew[a.i]
      p.locked = a.locked
      p.assist = limit(a)
      if (a.locked || a.bot) p.aim = -1
      if (a.locked) {
        p.hold = p.velocity = 0
        continue
      }
      if (p.band === 4) {
        if (m.elapsed - p.at >= showTime) {
          p.band = p.misses = p.exact = 0
          p.r = fresh()
          p.at = Math.round(m.elapsed)
          delete p.rushed
        }
      } else if (p.band === 3) {
        if (a.bot) botStamp(d.seed, p, a, m, dt, p.made < lead)
      } else shape(d, p, a, m, dt)
    }
  },
  view(d) {
    return { seed: d.seed, crew: d.crew.map((p) => ({ ...p, r: [...p.r] as Profile })) }
  },
  rank(d, m) {
    const order = leaders(
      d,
      m.people.filter((a) => a.active).map((a) => a.i),
    )
    return order.map((i, k) => {
      const p = d.crew[i]
      const count = p.made + (p.made === 1 ? ' pot' : ' pots')
      const tied = order
        .filter((j) => i !== j)
        .map((j) => d.crew[j])
        .filter((q) => p.made === q.made && p.stars === q.stars)
      let detail = count + ' · ' + p.stars + (p.stars === 1 ? ' star' : ' stars')
      if (tied.length) {
        const level = tied.filter((q) => q.quality === p.quality)
        const reason = !level.length
          ? p.quality + ' pts'
          : level.some((q) => q.last === p.last)
            ? 'Lot ' + (1 + drawOrder(d.seed, i))
            : (p.last / 1000).toFixed(3) + 's'
        detail = count + (p.stars ? ' · ' + p.stars + '★' : '') + ' · ' + reason
      }
      return {
        i,
        score: 10 * p.made + order.length - 1 - k,
        perfect: p.made > 0 && p.stars === p.made,
        detail,
      }
    })
  },
}
export default pottery
