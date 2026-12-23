import { driveTraffic, yieldAt } from './junction.ts'
import { atYard, crossRoads, crossDistance, streets, west, east, summitZ } from '../shared/blocks.ts'
import { rideHandling, roadZ } from '../shared/road.ts'
import {
  angle,
  clamp,
  dist,
  toward,
  type Body,
  type Point,
  type Motorist,
  type World,
} from '../shared/sim.ts'
import { localSpots } from '../shared/hiding.ts'
import { nearestLamp } from '../shared/footing.ts'
import { routine } from '../shared/stories.ts'
import { citizen, memory, profession, wary } from '../shared/locals.ts'
import type { Crossing } from '../shared/incident.ts'
import { callerBlock, callerSlot, pedestrianPath } from '../shared/sidewalk.ts'
import { acts, streetCorner } from '../shared/streetActs.ts'
import { place, shops } from '../shared/city.ts'
import { shoppingRun } from '../shared/shopRoutine.ts'

const streetsNear = (p: Point, q: Point, radius: number) =>
  Math.abs(p.x - q.x) < radius && Math.abs(p.z - q.z) < radius
// A stationary conversation can leave a walker several metres behind the
// block schedule. Catch up along the pavement using the actual tick length.
function resumeWalk(a: Crossing, before: Crossing | undefined, now: number, dt: number) {
  if (before?.pause === undefined) return a
  if (before.pause > now) return before
  const r = dist(before, a), step = dt * 1.86
  if (r > step) {
    a.yaw = toward(before, a)
    a.x = before.x + (a.x - before.x) * step / r
    a.z = before.z + (a.z - before.z) * step / r
    a.routine = 'walk'
    a.pause = now
  }
  return a
}

// Make a shallow arc round the obstacle. Choosing the largest offset keeps
// overlapping obstacles from sending a walker off the pavement into a car.
function skirt(a: Point, q: Point, side: number, turn: boolean, reach: number, gap: number) {
  const x = q.x - a.x, z = q.z - a.z
  const along = (turn ? z : x) / reach
  const across = side * (turn ? x : z)
  if (Math.abs(along) >= 1 || Math.abs(across) > gap) return 0
  return Math.min(gap, gap - across) * (1 - along * along)
}

function sidewalk(w: World, now: number, dt: number, old: Crossing[], onFoot: World['people']) {
  const walkers = w.crossings!
  const crew = [...(w.fleet ?? []), ...onFoot]
  const seen = new Set<number>()
  const corners = acts.map((role, k) => {
    const a = streetCorner(w, k)
    if (!crew.some((p) => streetsNear(p, a, 67))) return a
    const before = old.find((b) => b.id === a.id)
    const guest = onFoot.find((p) => dist(p, a) < 4.8)
    const pause = guest ? now + 1750 : before?.pause
    const yaw = guest ? toward(a, guest) : pause && pause > now ? before!.yaw : a.z % 1 < -0.5 ? 0 : Math.PI
    walkers.push({ id: a.id, x: a.x, z: a.z, yaw, style: role.style, pause })
    return a
  })
  for (const id of shops) {
    const q = place(id)
    if (!crew.some(p => streetsNear(p, q, 65))) continue
    const order = shoppingRun(q, now)
    const before = old.find(p => p.id === order.id)
    if (before?.pause && before.pause > now) {
      walkers.push(before)
      continue
    }
    // A conversation may outlast the handoff. Never take a diagonal
    // shortcut through the display window on the way back to the pavement.
    if (before?.pause !== undefined) {
      const inside = (p: Point) => Math.abs(p.z - q.road) > 9.25
      if ((inside(before) && Math.abs(order.x - q.x) > 0.32) ||
          (inside(order) && Math.abs(before.x - q.x) > 0.32)) {
        order.x = q.x
        order.z = q.road + Math.sign(q.z - q.road) * 8.94
      }
    }
    walkers.push(resumeWalk({ ...order, style: citizen(w, order).style }, before, now, dt))
  }
  // Parade regulars stand beside the café, out of the cycle lane and
  // clear of the entrance. A successful encore keeps the audience around.
  const fair = w.city?.fair
  if (fair && (!fair.result || fair.result === 'encore')) {
    const q = place(fair.site)
    const count = fair.result === 'encore' ? 6 : 4
    if (crew.some(p => streetsNear(p, q, 75))) {
      for (let n = 0; n < count; n++) {
        const id = 6100 + fair.site * 8 + n
        const before = old.find(a => a.id === id)
        if (before?.pause && before.pause > now) {
          walkers.push(before)
          continue
        }
        const x = q.x + [-4.6, -2.75, 2.75, 4.6, -6.7, 6.7][n], z = q.road + (n % 2 ? 7.3 : 8.5)
        walkers.push({ id, x, z, style: citizen(w, { id }).style,
          yaw: Math.atan2(q.x - x, z - q.road - 3),
          routine: n === 1 && !fair.result ? 'photo' : 'cheer' })
      }
    }
  }
  const watch = (id: number, x: number, z: number, turn: boolean, side: number) => {
    if (seen.has(id)) return
    seen.add(id)
    const before = old.find((q) => q.id === id)
    if (before?.pause && before.pause > now) {
      walkers.push(before)
      return
    }
    const schedule = routine(w, id, now)
    const a: Crossing = { id, x, z, yaw: 0, style: citizen(w, { id }).style, routine: schedule.action }
    const delta = schedule.offset
    if (turn) a.z += delta
    else a.x += delta
    let offset = 0
    for (const spot of localSpots(a)) offset = Math.max(offset, skirt(a, spot, side, turn, 2, 1.53))
    for (const corner of corners) offset = Math.max(offset, skirt(a, corner, side, turn, 4.6, 1.88))
    if (!turn) {
      // A bin and lamppost can share the same stretch. Pass the pair
      // together instead of veering into the lamp to avoid the bin.
      const lamp = { x: nearestLamp(a.x), z: a.z }
      if (Math.abs(lamp.x - a.x) < 3.9 && (
        localSpots(lamp).some(q => streetsNear(lamp, q, 1.99)) ||
        corners.some(q => Math.abs(q.x - lamp.x) < 4.6 && Math.abs(q.z - lamp.z) < 1.9)
      )) offset = Math.max(offset, skirt(a, lamp, side, false, 3.9, 1.42))
    }
    if (turn) a.x -= side * offset
    else a.z -= side * offset
    a.yaw = turn ? (schedule.forward ? Math.PI : 0) : schedule.forward ? Math.PI / 2 : -Math.PI / 2
    if (a.routine !== 'walk') a.yaw = turn ? (-side * Math.PI) / 2 : side === 1 ? 0 : Math.PI
    else if (offset && before && dist(before, a) > 0.002) a.yaw = toward(before, a)
    resumeWalk(a, before, now, dt)
    if (a.pause === undefined) {
      const speeding = w.fleet?.find(q => Math.abs(q.speed) > 10 && dist(q, a) < 6.4)
      const dancer = onFoot.find(p => (p.dance ?? 0) > now && dist(p, a) < 7.5)
      const guest = dancer ?? onFoot.find(p => dist(p, a) < 2.5)
      if (speeding) {
        a.yaw = toward(a, speeding)
        a.routine = 'flinch'
        a.pause = now + 850
      } else if (guest) {
        const role = profession(w, a.id)
        const nervous = wary(memory(w, w.people.indexOf(guest), a.id))
        a.yaw = toward(a, guest)
        a.routine = nervous ? 'flinch' : dancer ? (role === 5 ? 'photo' : 'cheer') :
          role === 2 ? 'check' : role === 7 ? 'cheer' : 'wave'
        a.pause = dancer ? dancer.dance! + 280 : now + 1600
      }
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

// A brief stop at a light isn't an invitation to overtake. Once a ride
// stays parked, look for room on either side on straight stretches only.
const stopped = new WeakMap<Body, number>()
function passingLine(
  w: World,
  a: Motorist,
  vertical: boolean,
  lane: number,
  offset: number,
  now: number,
  onFoot: World['people'],
) {
  const d = a.dir
  const gap = (p: Point) => (vertical ? p.z - a.z : p.x - a.x) * d
  const side = (p: Point) => (vertical ? lane - p.x : p.z - lane) * d
  const hull = rideHandling[w.ride ?? 0]
  const fleet = w.fleet ?? [w.van]
  for (const b of fleet) {
    const ahead = gap(b)
    if (ahead < -7 || ahead > 26 || Math.abs(side(b)) > 2.28) continue
    const align = vertical ? -Math.cos(b.yaw) * d : Math.sin(b.yaw) * d
    const alongside = Math.abs(offset) > 1.2 && ahead < 8
    if (!alongside) {
      if (Math.abs(align) < 0.96 || (align * b.speed >= 0 && now - (stopped.get(b) ?? now) < 880)) continue
      if (vertical ? streets.some((z) => Math.abs(z - b.z) < 13) : crossDistance(b.x) < 13) continue
    }
    const width = hull.halfWidth * Math.abs(align) + hull.halfLength * Math.sqrt(1 - align * align)
    for (const line of offset < -0.3 ? [-2.58, 2.58] : [2.58, -2.58]) {
      if (Math.abs(side(b) - line) < width + 1.24) continue
      // Stay on the chosen side until the rear bumper has cleared. The
      // regular following and pedestrian checks still apply on that line.
      if (alongside && offset * line < 0) continue
      const blocks = (q: Point, room: number) =>
        gap(q) > -5 && gap(q) < ahead + 8 && Math.abs(side(q) - line) < room
      if (
        !alongside &&
        (fleet.some((q) => q !== b && blocks(q, hull.halfWidth + 1.54)) ||
          w.traffic?.some((q) => q !== a && blocks(q, 2.4)) ||
          onFoot.some((q) => blocks(q, 1.68)) ||
          w.crossings?.some((q) => blocks(q, 1.68)))
      )
        continue
      return { obstacle: b, line, width }
    }
  }
}

/** Motorists follow inland avenues. Cross-town shuttles give way
 * to through traffic before entering the market junction. */
export function cityTraffic(
  w: World,
  now: number,
  dt: number,
  prev: Motorist[],
  old: Crossing[],
  onFoot = w.people.filter((p) => p.seat < 0 && !p.inside),
  fleet = w.fleet ?? [w.van],
) {
  const near = [...fleet, ...onFoot]
  if (w.crossings && (w.step === 'road' || w.step === 'hunt')) {
    for (let i = 0; i < w.crossings.length; i++) {
      w.crossings[i].style = citizen(w, w.crossings[i]).style
      const original = old.find((a) => a.id === w.crossings![i].id)
      w.crossings[i] = resumeWalk(w.crossings[i], original, now, dt)
    }
    for (const a of old) {
      if (a.witnessWalk === undefined || !onFoot.some(p => streetsNear(p, a, 55))) continue
      const block = callerBlock(a.id)
      if (w.watch?.block === block) continue
      if ((a.pause ?? 0) > now) w.crossings.push(a)
      else {
        const witnessWalk = a.witnessWalk + dt
        const pos = pedestrianPath(callerSlot(a.id), witnessWalk, block, block < 0)
        w.crossings.push(resumeWalk({ ...pos, id: a.id, style: a.style, yaw: Math.PI - pos.yaw, witnessWalk }, a, now, dt))
      }
    }
    if (w.step === 'road') sidewalk(w, now, dt, old, onFoot)
  }
  if (!w.traffic || w.step === 'hunt') return
  for (const car of fleet) {
    if (Math.abs(car.speed) > 0.18) stopped.delete(car)
    else if (!stopped.has(car)) stopped.set(car, now)
  }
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
  const obstacles = [...list, ...fleet]
  for (const a of drivers) {
    const vert = a.street! > streets.length,
      d = a.dir
    let speed = 7.4 + Math.sin(a.id * 7) * 1.04
    const turn = bends.get(a) ?? junction(a)
    const toTurn = (turn.x - a.x) * turn.ux + (turn.z - a.z) * turn.uz
    const turning = bends.has(a)
    const centre = vert
      ? crossRoads[a.street! - streets.length - 1] - 2.71 * d
      : streets[a.street! - 1] + 2.82 * d
    const offset = (vert ? centre - a.x : a.z - centre) * d
    const pass = !turning && toTurn > 15 ? passingLine(w, a, vert, centre, offset, now, onFoot) : undefined
    const change = (pass?.line ?? 0) - offset
    if (turning || toTurn < 14) a.steering = turn.ux * turn.vz - turn.uz * turn.vx
    else if (Math.abs(change) > 0.24) a.steering = Math.sign(change)
    else if (a.steering) delete a.steering
    if (turning || toTurn < 12) speed = Math.min(speed, 5.4)
    if (pass) speed = Math.min(speed, 6)
    speed = yieldAt(w, a, speed, list, fleet)
    // The current lane ends on a curve. Before entering, check the lane
    // we are turning into as well as the one we are leaving.
    if (toTurn < 20) {
      for (const v of fleet) {
        const x = v.x - turn.x,
          z = v.z - turn.z
        const ahead = x * turn.vx + z * turn.vz
        if (ahead < 0 || ahead > radius + 8) continue
        const heading = turn.vx * Math.sin(v.yaw) - turn.vz * Math.cos(v.yaw)
        const side = Math.abs(x * turn.vz - z * turn.vx)
        const body = rideHandling[w.ride ?? 0]
        const reach =
          Math.abs(heading) * body.halfWidth + Math.sqrt(Math.max(0, 1 - heading * heading)) * body.halfLength
        if (side < reach + 1.2 && heading * v.speed < 1.4)
          speed = Math.min(speed, Math.max(0, toTurn - radius - 2.8) * 1.35)
      }
    }
    for (const b of obstacles) {
      if (a === b) continue
      const gap = (vert ? b.z - a.z : b.x - a.x) * d
      if (gap <= 0 || gap > 27) continue
      const across = vert ? b.x - a.x : b.z - a.z
      const same = Math.abs(across)
      if (pass?.obstacle === b) {
        if (same < pass.width + 1.19) speed = Math.min(speed, Math.max(0, gap - 5.8) * 1.4)
        continue
      }
      const crew = !('id' in b)
      const waiting = crew && Math.abs(b.speed) < 2
      if (same > (waiting ? 3.65 : 2.48)) {
        if (!crew || same > 5.5) continue
        // A driver leaving a shop can start the merge just as the queue
        // rolls again. Watch their lateral travel as well as the centre
        // of the car so we can brake before it enters our lane.
        const lateral = b.speed * (vert ? Math.sin(b.yaw) : -Math.cos(b.yaw))
        if (across * lateral >= 0 || same - Math.abs(lateral) * 1.25 > 2.48) continue
      }
      const along = vert ? -Math.cos(b.yaw) * d : Math.sin(b.yaw) * d
      if (crew && along * b.speed < -1.2 && Math.abs(along) > 0.78) {
        speed = Math.min(speed, Math.max(0, gap - 8) * 0.72)
        continue
      }
      if (along < 0.6 && (!waiting || gap > 14)) continue
      if (bends.has(a) && along < 0.6) continue
      const buffer = waiting ? 9.5 : 5.55
      speed = Math.min(speed, Math.max(0, (gap - buffer) * 1.22 + Math.max(0, b.speed * along) * 0.69))
    }
    driveTraffic(w, a, speed, now, dt, 5, onFoot)
    const distance = a.speed * dt
    if (!turning && distance > 0) {
      // Spend part of the travel distance on the lane change. Stopped
      // cars never shuffle sideways, and the tyres follow the visible arc.
      const shift = clamp(change * dt * 4.8, -distance * 0.36, distance * 0.36)
      if (vert) a.x -= shift * d
      else a.z += shift * d
      const yaw = (vert ? (d > 0 ? Math.PI : 0) : (d * Math.PI) / 2) + Math.asin(shift / distance)
      a.yaw = angle(a.yaw + clamp(angle(yaw - a.yaw), -1.9 * dt, 1.9 * dt))
      followLane(a, Math.sqrt(distance * distance - shift * shift))
    } else followLane(a, distance)
  }
}
