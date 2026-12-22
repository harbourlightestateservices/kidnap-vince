import type { Body, Point, World } from './sim.ts'
import { coast as districts, inland, summitZ, nearestRow, west, east, crossWidth, nearestCross, laneHalf, cityEnd } from './blocks.ts'

// The venues keep flat 42 m frontages. Between them the shore meanders.
export const stopX = (trip: number) => districts[trip] ?? inland[trip - districts.length]?.[0]
export const spans = districts.slice(1).map((x, i) => ({
  start: i ? districts[i] + 21 : 88,
  end: x - 21,
  bend: [18, 14, 17, 13, 18, 16, 15, 17, 18][i],
}))
export function roadZ(x: number) {
  for (const span of spans) {
    if (x < span.start) break
    if (x <= span.end) {
      const u = (x - span.start) / (span.end - span.start)
      return -34 - span.bend * Math.sin(Math.PI * u) ** 2
    }
  }
  return -34
}

// Single lane road works. The road surface, markers, AI and collisions all
// use the same positions so a marked gap always represents a real opening.
export const roadBlocks = spans.flatMap(({ start, end }, i) =>
  (i % 3 === 0 ? [0.42, 0.72] : i % 3 === 1 ? [0.56] : [0.27, 0.61]).map((u, j) => {
    const x = start + (end - start) * u
    const side = j ? -1 : 1
    return { x, z: roadZ(x) + side * 3.42, width: 1.15, depth: 4.74, side }
  }),
)
export function laneZ(x: number) {
  let z = roadZ(x) + 2.52
  for (const q of roadBlocks) {
    const dx = Math.abs(x - q.x)
    if (dx < 29) z += (q.side === 1 ? -3.52 : 1.21) * Math.cos((Math.PI * dx) / 58) ** 2
  }
  return z
}

// SI units. Peak yaw rate in radians per second, half dimensions from
// chassis centre, service braking in m/s², tyre recovery and steering
// response in reciprocal seconds. Faster responses settle more quickly.
export const rideHandling = [
  // top   accel  turn   halfW halfL brake grip steering
  [11.8,   5.8,   1.48,  1.09, 2.74, 14.8,  9.6,  9.4], // van
  [12.4,   6.4,   1.54,  1,    2.36, 13.7,  7.2, 10.1], // pickup, light tail
  [12.8,   7.3,   1.93,   .35,  .92, 11.5,  7.8, 14.5], // mopeds
  [13.4,   6.8,   1.68,   .92, 2.04, 15.7, 10.4, 11.9], // sedan
  [10.7,   4.8,   1.31,  1.14, 2.87, 12.4, 10.1,  8.4], // bus
  [11.6,   5.2,   1.33,  1,    2.84, 16.1, 11.2,  8.1], // limo
  [11.0,   6.2,   1.84,   .72, 1.4,  15.2,  8.1, 12.6], // golf cart
  [10.1,   5.3,   1.76,   .34, 1.33, 12.7,  8.5, 12.1], // tandem
  [ 9.8,   4.7,   1.43,  1.06, 2.34, 12.1,  9.5, 10.2], // pedal pub
  [11.3,   5.5,   1.46,  1.05, 2.48, 13.8,  8.4,  9.7], // ice cream
].map(([speed,acc,turn,halfWidth,halfLength,brake,grip,response]) => ({
  speed,acc,turn,halfWidth,halfLength,brake,grip,response
}))

// The civilian's dimensions stay independent of the crew's selected ride.
export function touchingTraffic(v:Body,ride:number,cars:World['traffic']){
 return cars?.some(car=>!!overlap(v,car,rideHandling[ride],{halfWidth:.98,halfLength:2.18},car.yaw))
}
export function trafficContact(v: Body, ride: number, cars: World['traffic'], now: number) {
  for (const car of cars || []) {
    const hit = overlap(v, car, rideHandling[ride], { halfWidth: 0.94, halfLength: 2.13 }, car.yaw)
    if (!hit) continue
    const approach = -along(v, hit)
    const closing = along(car, hit) + approach
    rebound(v, hit, now)
    if (closing > 0) {
      const forward = hit.x * Math.sin(car.yaw) - hit.z * Math.cos(car.yaw)
      car.speed = Math.max(0, car.speed - closing * 0.65 * forward)
      if (forward > 0) car.yieldUntil = now + 580
    }
    // Distinguish the crew hitting another car from a stationary vehicle
    // being nudged by passing traffic.
    return closing > 1 && approach > 0.4 ? car : undefined
  }
}

type Bounds = { halfWidth: number; halfLength: number }
type Contact = Point & { depth: number }

// Separating axis test for two oriented rectangles. Choose the shortest
// separating translation, including strikes on the end of a long bumper.
function overlap(a: Body, b: Point, size: Bounds, other: Bounds, yaw = 0): Contact | undefined {
  const dx = a.x - b.x,
    dz = a.z - b.z
  if (Math.abs(dx) > 7 || Math.abs(dz) > 7) return
  const c = Math.cos(a.yaw),
    s = Math.sin(a.yaw),
    C = Math.cos(yaw),
    S = Math.sin(yaw)
  let depth = Infinity,
    x = 0,
    z = 0
  for (const [u, v] of [
    [c, s],
    [-s, c],
    [C, S],
    [-S, C],
  ]) {
    const projection = dx * u + dz * v
    const penetration =
      size.halfWidth * Math.abs(u * c + v * s) +
      size.halfLength * Math.abs(v * c - u * s) +
      other.halfWidth * Math.abs(u * C + v * S) +
      other.halfLength * Math.abs(v * C - u * S) -
      Math.abs(projection)
    if (penetration <= 0) return
    if (penetration < depth) {
      depth = penetration
      x = projection < 0 ? -u : u
      z = projection < 0 ? -v : v
    }
  }
  return { x, z, depth }
}

const parked = [-15, -7, 8, 15].map((z) => ({ x: -6.87, z, halfWidth: 1.08, halfLength: 2.19 }))
const obstacles = [
  ...parked,
  ...roadBlocks.map((q) => ({ ...q, halfWidth: q.width / 2, halfLength: q.depth / 2 })),
]

// Each tyre samples the union of the waterfront, inland streets and ten
// crossings. At a corner, resolve toward the nearest drivable strip so the
// front axle can actually turn the corner before the rear leaves its lane.
function gridContact(x:number,z:number) : Contact|undefined {
  const ax=nearestCross(x)
  const row = nearestRow(z)
  const dx=Math.abs(x-ax)-crossWidth
  const dz=Math.abs(z-row)-laneHalf
  const coast=roadZ(x)-5.98-z
  if(coast<=0 || (dx<=0&&z>=summitZ) || (dz<=0 && x>=west && x<=east)) return
  if (z<summitZ-laneHalf) return {x:0,z:1,depth:summitZ-laneHalf-z}
  if (x<west && dz<=0) return {x:1,z:0,depth:west-x}
  if (x>east && dz<=0) return {x:-1,z:0,depth:x-east}
  if (coast<=Math.min(dx,dz)) return {x:0,z:1,depth:coast}
  if (dz<=dx) return {x:0,z:Math.sign(row-z),depth:dz}
  return {x:Math.sign(ax-x),z:0,depth:dx}
}
export function roadContact(v: Body, end: number, ride: number, city=false): Contact | undefined {
  const size = rideHandling[ride] ?? rideHandling[0]
  for (const obj of obstacles) {
    const hit = overlap(v, obj, size, obj)
    if (hit) return hit
  }
  const s = Math.sin(v.yaw),
    c = Math.cos(v.yaw)
  for (const u of [-size.halfWidth, size.halfWidth]) {
    for (const t of [-size.halfLength, 0, size.halfLength]) {
      const x = v.x + c * u - s * t,
        z = v.z + s * u + c * t
      if (x < -8.26) return { x: 1, z: 0, depth: -8.26 - x }
      if (x > end) return { x: -1, z: 0, depth: x - end }
      if (z > 18) return { x: 0, z: -1, depth: z - 18 }
      const off = z - roadZ(x)
      if (city && off< -5.98) {
        const hit=gridContact(x,z)
        if (hit) return hit
        continue
      }
      if (off < -5.98 || (off > 5.98 && x > 3.4)) {
        const depth = Math.abs(off) - 5.98
        if (x - 3.4 < depth && off > 0) return { x: -1, z: 0, depth: x - 3.4 }
        const slope = roadZ(x + 0.5) - roadZ(x - 0.5)
        const k = Math.sign(off) / Math.hypot(slope, 1)
        return { x: slope * k, z: -k, depth: depth * Math.abs(k) }
      }
    }
  }
}
export const driveable = (v: Body, end = 75, ride = 0, city=false) => !roadContact(v, end, ride,city)

function along(v: Body, n: Point) {
  const s = Math.sin(v.yaw),
    c = Math.cos(v.yaw)
  return (n.x * s - n.z * c) * v.speed + (n.x * c + n.z * s) * (v.slide || 0)
}
function impulse(v: Body, n: Point, amount: number, now: number) {
  const s = Math.sin(v.yaw),
    c = Math.cos(v.yaw)
  v.speed += (n.x * s - n.z * c) * amount
  v.slide = (v.slide || 0) + (n.x * c + n.z * s) * amount
  if (Math.abs(amount) > 1.1 && now - (v.bumpAt ?? -1000) > 180) {
    v.bumpAt = now
    v.bump = Math.min(1, Math.abs(amount) / 10)
  }
}

export function rebound(v: Body, hit: Contact, now: number) {
  v.x += hit.x * (hit.depth + 0.006)
  v.z += hit.z * (hit.depth + 0.006)
  const approach = -along(v, hit)
  if (approach <= 0) return
  impulse(v, hit, approach * (approach > 1 ? 1.34 : 1), now)
}

export function separate(a: Body, b: Body, size: Bounds, now: number, allowed?: (v: Body) => boolean) {
  const n = overlap(a, b, size, size, b.yaw)
  if (!n) return
  const closing = along(b, n) - along(a, n)
  const offset = n.depth + 0.002
  const push = (v: Body, d: number) => {
    const x = v.x + n.x * d,
      z = v.z + n.z * d
    if (allowed && !allowed({ ...v, x, z })) return false
    v.x = x
    v.z = z
    return true
  }
  const moved = push(a, offset / 2)
  if (!push(b, moved ? -offset / 2 : -offset) && moved) push(a, offset / 2)
  if (closing > 0) {
    impulse(a, n, closing * 0.66, now)
    impulse(b, n, -closing * 0.66, now)
  }
}
export function separateFleet(w: World, ride: number, now: number) {
  const fleet = w.fleet
  if (!fleet || fleet.length < 2) return
  const city=!!w.city && !w.hunt
  const allowed = (v: Body) => driveable(v, city?cityEnd:w.step === 'hunt' ? 230 : stopX(w.trip) + 23, ride,city)
  const size = rideHandling[ride]
  for (let i = 1; i < fleet.length; i++) {
    for (let j = 0; j < i; j++) {
      const a = w.parkedFleet?.[i],
        b = w.parkedFleet?.[j]
      if (!a && !b) {
        separate(fleet[i], fleet[j], size, now, allowed)
      } else if (!(a && b)) {
        const car = fleet[a ? j : i],
          parked = fleet[a ? i : j]
        const hit = overlap(car, parked, size, size, parked.yaw)
        if (!hit) continue
        const { x, z } = car
        rebound(car, hit, now)
        if (!allowed(car)) Object.assign(car, { x, z })
      }
    }
  }
}
