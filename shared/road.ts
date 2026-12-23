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

// The bridge deck meets the approach road at each expansion joint. Both
// the road renderer and wheel contact samples use these positions.
export const deckJoints = spans.flatMap(({ start, end }, i) => i % 3 === 2 ? [start + 8, end - 8] : [])
export function jointHeight(x: number, z: number) {
  if (z < -62 || z > -27) return 0
  for (const joint of deckJoints) {
    const distance = Math.abs(x - joint)
    if (distance < 0.49 && Math.abs(z - roadZ(joint)) < 6)
      return 0.038 * (1 - (distance / 0.49) ** 2) ** 2
  }
  return 0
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
  // The last three values describe rear breakaway, roll in radians at
  // full cornering load (bikes bank inwards), and spring response in s⁻¹.
  // top   accel  turn   halfW halfL brake grip steer   kg   tail  roll  spring
  [11.8,   5.8,   1.48,  1.09, 2.74, 14.8,  9.6,  9.4, 2100, .64,  .059, 13.1], // van
  [12.4,   6.4,   1.54,  1,    2.36, 13.7,  7.2, 10.1, 1820, 1.0,  .054, 14.1], // pickup
  [12.8,   7.3,   1.93,   .35,  .92, 11.5,  7.8, 14.5,  215, .38, -.282, 19.6], // mopeds
  [13.4,   6.8,   1.68,   .92, 2.04, 15.7, 10.4, 11.9, 1470, .74,  .034, 17.8], // sedan
  [10.7,   4.8,   1.31,  1.14, 2.87, 12.4, 10.1,  8.4, 3890, .42,  .077, 10.4], // bus
  [11.6,   5.2,   1.33,  1,    2.84, 16.1, 11.2,  8.1, 2630, .51,  .043, 12.3], // limo
  [11.0,   6.2,   1.84,   .72, 1.4,  15.2,  8.1, 12.6,  540, .89,  .071, 16.6], // golf cart
  [10.1,   5.3,   1.76,   .34, 1.33, 12.7,  8.5, 12.1,  195, .34, -.196, 18.0], // tandem
  [ 9.8,   4.7,   1.43,  1.06, 2.34, 12.1,  9.5, 10.2, 1160, .44,  .064, 13.4], // pedal pub
  [11.3,   5.5,   1.46,  1.05, 2.48, 13.8,  8.4,  9.7, 2750, .69,  .081, 11.9], // ice cream
].map(([speed,acc,turn,halfWidth,halfLength,brake,grip,response,mass,tail,roll,spring]) => ({
  speed,acc,turn,halfWidth,halfLength,brake,grip,response,mass,tail,roll,spring
}))

// The civilian's dimensions stay independent of the crew's selected ride.
export const trafficHull = { halfWidth: 0.94, halfLength: 2.13 } as const
export const trafficBuffer = { halfWidth: 0.98, halfLength: 2.18 } as const
export function touchingTraffic(v: Body, ride: number, cars: World['traffic'], buffered = true) {
  const hull = buffered ? trafficBuffer : trafficHull
  return cars?.some((car) => !!overlap(v, car, rideHandling[ride], hull, car.yaw))
}
export function trafficContact(v: Body, ride: number, cars: World['traffic'], now: number) {
  for (const car of cars || []) {
    const hit = overlap(v, car, rideHandling[ride], trafficHull, car.yaw)
    if (!hit) continue
    const approach = -along(v, hit)
    const closing = along(car, hit) + approach
    clearOverlap(v, hit)
    if (closing > 0) {
      // Traffic is constrained to its lane. Only the forward component
      // can push it along the road. The rest is taken by the crew's tyres.
      const forward = hit.x * Math.sin(car.yaw) - hit.z * Math.cos(car.yaw)
      const ratio = rideHandling[ride].mass / 3000
      const kick = closing * (closing > 1 ? 1.34 : 1) / (1 + ratio * forward * forward)
      const change = Math.max(-car.speed, -kick * ratio * forward)
      car.speed += change
      // A motorist can stop but never slide backwards into its queue.
      impulse(v, hit, Math.max(kick, closing + change * forward), now, ride, approach > 0.4)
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

function shoreContact(x: number, side: number, penetration: number): Contact {
  const slope = roadZ(x + 0.5) - roadZ(x - 0.5)
  const k = side / Math.hypot(slope, 1)
  return { x: slope * k, z: -k, depth: penetration * Math.abs(k) }
}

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
  if (coast <= Math.min(dx, dz)) return shoreContact(x, -1, coast)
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
        return shoreContact(x, Math.sign(off), depth)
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
function impulse(v: Body, n: Point, amount: number, now: number, ride?: number, canDamage = true) {
  const s = Math.sin(v.yaw),
    c = Math.cos(v.yaw),
    x = (n.x * c + n.z * s) * amount,
    z = (n.z * c - n.x * s) * amount,
    delta = Math.abs(amount)
  v.speed -= z
  v.slide = (v.slide || 0) + x
  if (delta <= 1.1 || now - (v.bumpAt ?? -1000) <= 180) return
  v.bumpAt = now
  v.bump = Math.min(1, delta / 10)
  // Circuit karts share the solver but have their own rules.
  if (ride === undefined) return
  v.impactX = Math.round(x * 100) / 1000
  v.impactZ = Math.round(z * 100) / 1000
  if (!canDamage || delta <= 3.1) return
  // A scrape loses little energy. A hard stop crumples the panel facing
  // the contact, regardless of the direction the vehicle was travelling.
  const panel = Math.abs(x) > Math.abs(z) ? (x < 0 ? 1 : 3) : (z > 0 ? 0 : 2)
  const loss = Math.round(Math.min(58, (delta - 3.1) ** 1.63 * (1.09 - 0.00008 * rideHandling[ride].mass)))
  if (!loss) return
  // Body snapshots and checkpoints can share an array until the next hit.
  const dents: NonNullable<Body['dents']> = v.dents ? [...v.dents] : [0, 0, 0, 0]
  dents[panel] = Math.min(100, dents[panel] + loss)
  v.dents = dents
  v.damage = Math.min(100, (v.damage || 0) + loss)
  delete v.repair
}

function clearOverlap(v: Body, hit: Contact) {
  v.x += hit.x * (hit.depth + 0.006)
  v.z += hit.z * (hit.depth + 0.006)
}

export function rebound(v: Body, hit: Contact, now: number, ride?: number, canDamage = true) {
  clearOverlap(v, hit)
  const approach = -along(v, hit)
  if (approach <= 0) return 0
  impulse(v, hit, approach * (approach > 1 ? 1.34 : 1), now, ride, canDamage)
  return approach
}

// Re-check the corners after every correction. The first tyre might
// touch a kerb while the opposite bumper is already at the end wall.
export function resolveRoad(v: Body, from: Body, end: number, ride: number, city: boolean, now: number, canDamage = true) {
  let hit = roadContact(v, end, ride, city)
  if (!hit) return false
  for (let pass = 0; pass < 5 && hit; pass++) {
    const speed = v.speed
    const approach = rebound(v, hit, now, ride, canDamage)
    if (approach > 0) {
      // A grazing bumper turns the nose toward the free line. Keep the
      // rebound velocity in world space when rotating the chassis frame.
      const s = Math.sin(v.yaw), c = Math.cos(v.yaw)
      const forward = hit.x * s - hit.z * c
      const right = hit.x * c + hit.z * s
      if (speed * forward < 0 && Math.abs(right) > 0.3) {
        const turn = Math.sign(speed) * right * Math.min(0.28, approach * 0.06, Math.abs(forward) * 0.72)
        const a = Math.sin(turn), b = Math.cos(turn)
        const slide = v.slide || 0
        v.yaw = Math.atan2(Math.sin(v.yaw + turn), Math.cos(v.yaw + turn))
        v.slide = slide * b - v.speed * a
        v.speed = v.speed * b + slide * a
      }
    }
    hit = roadContact(v, end, ride, city)
  }
  if (hit) Object.assign(v, { x: from.x, z: from.z, yaw: from.yaw })
  return true
}

export function separate(a: Body, b: Body, size: Bounds, now: number, allowed?: (v: Body) => boolean, ride?: number) {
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
    impulse(a, n, closing * 0.66, now, ride)
    impulse(b, n, -closing * 0.66, now, ride)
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
        separate(fleet[i], fleet[j], size, now, allowed, ride)
      } else if (!(a && b)) {
        const car = fleet[a ? j : i],
          parked = fleet[a ? i : j]
        const hit = overlap(car, parked, size, size, parked.yaw)
        if (!hit) continue
        const { x, z } = car
        rebound(car, hit, now, ride)
        if (!allowed(car)) Object.assign(car, { x, z })
      }
    }
  }
}
