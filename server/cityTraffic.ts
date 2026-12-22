import { yieldAt } from './junction.ts'
import { atYard, crossRoads, crossDistance, streets, west, east, summitZ } from '../shared/blocks.ts'
import { roadZ } from '../shared/road.ts'
import { clamp, dist, toward, type Point, type Motorist, type World } from '../shared/sim.ts'
import { localSpots } from '../shared/hiding.ts'
import { citizen, profession, walkPaces } from '../shared/locals.ts'
import type { Crossing } from '../shared/incident.ts'

const streetsNear = (p: Point, q: Point, radius: number) =>
  Math.abs(p.x - q.x) < radius && Math.abs(p.z - q.z) < radius
import { acts, streetCorner } from '../shared/streetActs.ts'
function sidewalk(w: World, now: number, old: Crossing[]) {
  const walkers = w.crossings!
  const crew = [...(w.fleet ?? []), ...w.people.filter((p) => p.seat < 0)]
  const seen = new Set<number>()
  const corners = acts.map((role, k) => {
    const a = streetCorner(w, k)
    if (!crew.some((p) => streetsNear(p, a, 67))) return a
    const before = old.find((b) => b.id === a.id)
    const guest = w.people.find((p) => p.seat < 0 && dist(p, a) < 4.8)
    const pause = guest ? now + 1750 : before?.pause
    const yaw = guest ? toward(a, guest) : pause && pause > now ? before!.yaw : a.z % 1 < -0.5 ? 0 : Math.PI
    walkers.push({ id: a.id, x: a.x, z: a.z, yaw, style: role.style, pause })
    return a
  })
  const watch = (id: number, x: number, z: number, turn: boolean, side: number) => {
    if (seen.has(id)) return
    seen.add(id)
    const before = old.find((q) => q.id === id)
    if (before?.pause && before.pause > now) {
      walkers.push(before)
      return
    }
    const a = { id, x, z, yaw: 0, style: citizen(w, { id }).style }
    const step = walkPaces[profession(w, id)]
    const t = (now * 0.001 * step + id * 4.3) % 22
    const delta = (t < 11 ? t : 22 - t) - 5.5
    if (turn) a.z += delta
    else a.x += delta
    if (localSpots(a).some((n) => dist(a, n) < 1.31)) {
      if (turn) a.x -= side * 0.98
      else a.z -= side * 0.98
    }
    a.yaw = turn ? (t < 11 ? Math.PI : 0) : t < 11 ? Math.PI / 2 : -Math.PI / 2
    if (corners.some((c) => dist(a, c) < 1.86)) {
      if (turn) a.x -= side * 1.9
      else a.z -= side * 1.9
    }
    const p = w.people.find((p) => p.seat < 0 && dist(p, a) < 2.5)
    if (p) {
      a.yaw = toward(a, p)
      walkers.push({ ...a, pause: now + 1600 })
      return
    }
    if (before && before.pause && dist(before, a) > 1) {
      // Return to the sidewalk at a walk, including after a conversation.
      const r = dist(before, a),
        u = Math.min(1, 0.07 / r)
      a.x = before.x + (a.x - before.x) * u
      a.z = before.z + (a.z - before.z) * u
      a.yaw = toward(before, a)
      walkers.push({ ...a, pause: now })
      return
    }
    walkers.push(a)
  }
  for (const p of crew) {
    for (const [k, road] of streets.entries()) {
      if (Math.abs(p.z - road) > 63) continue
      const first = Math.floor((p.x - 66) / 17),
        last = Math.ceil((p.x + 66) / 17)
      for (let n = first; n <= last; n++) {
        const x = n * 17 + k * 5,
          side = n % 2 ? 1 : -1
        if (x < west + 6 || x > east - 6 || crossDistance(x) < 13 || (side < 0 && atYard(x, road, 6)))
          continue
        watch(400 + k * 128 + n, x, road + side * (n % 6 ? 8.24 : 5.96), false, side)
      }
    }
    for (const [k, x] of crossRoads.entries()) {
      if (Math.abs(x - p.x) > 52) continue
      for (let j = 0; j < 41; j++) {
        const z = summitZ + 16 + j * 19,
          side = j % 2 ? 1 : -1
        if (z > roadZ(x) - 13 || Math.abs(z - p.z) > 60 || streets.some((row) => Math.abs(row - z) < 13))
          continue
        watch(1800 + k * 48 + j, x + side * 8.43, z, true, side)
      }
    }
  }
}

// Quarter-circle bends connect lane centre-lines. Storing the turn by
// vehicle keeps animation progress out of the snapshots sent to clients.
type Bend = {
  x: number
  z: number
  ux: number
  uz: number
  vx: number
  vz: number
  to: number
  dir: number
  angle: number
}
const radius = 4.38
const bends = new WeakMap<Motorist, Bend>()
function junction(a: Motorist): Bend {
  const vertical = a.street! > streets.length,
    d = a.dir
  const dir = vertical ? (a.x < 920 ? 1 : -1) : a.street === streets.length ? 1 : -1
  const idx = d > 0 ? crossRoads.length - 1 : 0
  const x = vertical ? a.x : crossRoads[idx] - dir * 2.71
  const z = vertical ? (d < 0 ? summitZ : roadZ(x + dir * radius)) + dir * 2.82 : a.z
  const to = vertical ? (d < 0 ? streets.length : 0) : idx + streets.length + 1
  return {
    x,
    z,
    ux: vertical ? 0 : d,
    uz: vertical ? d : 0,
    vx: vertical ? dir : 0,
    vz: vertical ? 0 : dir,
    to,
    dir,
    angle: 0,
  }
}
export function followLane(a: Motorist, delta: number) {
  let b = bends.get(a)
  if (!b) {
    const turn = junction(a)
    const first = (turn.x - a.x) * turn.ux + (turn.z - a.z) * turn.uz - radius
    const n = clamp(first, 0, delta)
    a.x += n * turn.ux
    a.z += n * turn.uz
    if (first >= delta) return
    delta -= n
    b = turn
    bends.set(a, b)
  }
  const angle = (b.angle = Math.min(Math.PI / 2, b.angle + delta / radius))
  const sin = Math.sin(angle),
    cos = Math.cos(angle)
  a.x = b.x + radius * (b.vx * (1 - cos) - b.ux * (1 - sin))
  a.z = b.z + radius * (b.vz * (1 - cos) - b.uz * (1 - sin))
  a.yaw = Math.atan2(b.ux * cos + b.vx * sin, -b.uz * cos - b.vz * sin)
  if (angle >= Math.PI / 2) {
    a.street = b.to || undefined
    a.dir = b.dir
    bends.delete(a)
  }
}

/** Motorists follow inland avenues. Cross-town shuttles give way
 * to through traffic before entering the market junction. */
export function cityTraffic(w: World, now: number, dt: number, prev: Motorist[], old: Crossing[]) {
  const fleet = w.fleet ?? [w.van],
    near = [...fleet, ...w.people.filter((a) => a.seat < 0)]
  if (w.crossings && w.step === 'road') {
    for (let i = 0; i < w.crossings.length; i++) {
      w.crossings[i].style = citizen(w, w.crossings[i]).style
      const original = old.find((a) => a.id === w.crossings![i].id)
      if ((original?.pause ?? -1) > now) w.crossings[i] = original!
    }
    sidewalk(w, now, old)
  }
  if (!w.traffic || w.step === 'hunt') return
  const list = w.traffic
  const lane = (id: number, d: number, t: number): Point =>
    id <= streets.length
      ? { x: t, z: streets[id - 1] + 2.82 * d }
      : { x: crossRoads[id - streets.length - 1] - 2.71 * d, z: t }
  const drivers = prev.filter((a) => a.street && near.some((v) => streetsNear(v, a, 126)))
  for (const car of drivers) list.push(car)
  for (let id = 1; id <= crossRoads.length + streets.length; id++) {
    const vertical = id > streets.length,
      min = vertical ? summitZ + 10 : crossRoads[0] + 12,
      max = vertical ? roadZ(crossRoads[id - streets.length - 1]) - 12 : crossRoads.at(-1)! - 12
    const length = max - min
    const n = vertical ? 7 : Math.ceil(length / 92)
    if (
      !near.some((v) =>
        vertical
          ? Math.abs(v.x - crossRoads[id - streets.length - 1]) < 95
          : Math.abs(v.z - streets[id - 1]) < 103,
      )
    )
      continue
    for (const dir of [-1, 1]) {
      const start = (dir > 0 ? 0 : 100) + 100000 + id * 1000
      for (let j = 0; j < n; j++) {
        const k = start + j,
          ahead = (now * 0.001 * 7.9 + (j * length) / n + id * 83 + dir * 25) % length
        const t = dir > 0 ? min + ahead : max - ahead
        const p = lane(id, dir, t)
        if (
          !near.some((v) => streetsNear(v, p, 116)) ||
          fleet.some((v) => dist(v, p) < (now - w.since < 1800 ? 17 : 59))
        )
          continue
        if (list.some((a) => a.id === k || (a.street === id && a.dir === dir && dist(a, p) < 44))) continue
        const car = {
          ...p,
          id: k,
          yaw: vertical ? (dir > 0 ? Math.PI : 0) : (dir * Math.PI) / 2,
          dir,
          speed: 6.3,
          street: id,
        }
        drivers.push(car)
        list.push(car)
      }
    }
  }
  for (const a of drivers) {
    const vert = a.street! > streets.length,
      d = a.dir
    let speed = 7.4 + Math.sin(a.id * 7) * 1.04
    const turn = bends.get(a) ?? junction(a)
    if (bends.has(a) || (turn.x - a.x) * turn.ux + (turn.z - a.z) * turn.uz < 12) speed = Math.min(speed, 5.4)
    speed = yieldAt(w, a, speed, list)
    for (const b of [...list, ...fleet]) {
      if (a === b) continue
      const gap = (vert ? b.z - a.z : b.x - a.x) * d
      if (gap <= 0 || gap > 27) continue
      const same = vert ? Math.abs(b.x - a.x) : Math.abs(b.z - a.z)
      const waiting = !('id' in b) && Math.abs(b.speed) < 2
      if (same > (waiting ? 3.65 : 2.48)) continue
      const along = vert ? -Math.cos(b.yaw) * d : Math.sin(b.yaw) * d
      if (along < 0.6 && (!waiting || gap > 14)) continue
      if (bends.has(a) && along < 0.6) continue
      const buffer = waiting ? 9.5 : 5.55
      speed = Math.min(speed, Math.max(0, (gap - buffer) * 1.22 + Math.max(0, b.speed * along) * 0.69))
    }
    if ((a.yieldUntil ?? 0) > now) speed = 0
    a.speed += clamp(speed - a.speed, -12 * dt, 5 * dt)
    followLane(a, a.speed * dt)
  }
}
