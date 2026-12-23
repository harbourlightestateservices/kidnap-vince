import { atYard, crossDistance, east, marketZ, nearestRow, pierXs, west } from './blocks.ts'
import { places } from './city.ts'
import { jointHeight, roadZ } from './road.ts'
import type { Point } from './sim.ts'

// The collision query visits one cell of the same 24 m grid used to
// instance the lamps and pavement furniture in districts.ts.
export function fixtureSeed(x: number, road: number, side: number) {
  if (
    x < west ||
    x >= east ||
    crossDistance(x) < 10 ||
    (side < 0 && atYard(x, road, 0.5)) ||
    places.some((q) => q.road === road && Math.sign(q.z - road) === side && Math.abs(q.x - x) < 3.5)
  )
    return
  return Math.abs((x + road * side) * 19) % 37
}

export function nearestLamp(x: number) {
  const first = west + 10
  return first + Math.round((x - first) / 24) * 24
}

export function footObstacle(p: Point): 'low' | 'high' | undefined {
  if (p.z > marketZ + 12) return
  if ((p.x < west + 0.36 || p.x > east - 0.36) && Math.abs(p.z - nearestRow(p.z)) < 7.03) return 'high'
  const x = nearestLamp(p.x)
  const dx = Math.abs(p.x - x)
  if (dx > 1.58) return
  const road = nearestRow(p.z),
    z = Math.abs(p.z - road)
  if (z < 7.03 || z > 11.61) return
  const seed = fixtureSeed(x, road, Math.sign(p.z - road))
  if (seed === undefined) return
  if (dx * dx + (z - 7.49) ** 2 < 0.46 ** 2) return 'high'
  const dz = Math.abs(z - 10.85)
  switch (seed % 4) {
    case 0:
      return dx * dx + dz * dz < 0.55 ** 2 ? 'low' : undefined // hydrant
    case 1:
      return dx < 1.56 && dz < 0.58 ? 'low' : undefined // bench
    case 2:
      return dx < 0.69 && dz < 0.67 ? 'high' : undefined // newspaper box
    default:
      return dx * dx + dz * dz < 0.74 ** 2 ? 'low' : undefined // planter
  }
}

// Dock coordinates follow the rotated Lot used for both waterfront venues.
// Positive depth points out to sea. The steps descend below the water so
// swimmers can always reach dry ground simply by walking back up.
export const pool = {
  centre: -1.823,
  stairs: 10.44,
  tread: 0.36,
  drop: 0.16,
  steps: 9,
  lane: 13.68,
  width: 10,
  end: 22,
  water: -0.641,
  draft: 1.33,
}
const piers = pierXs.map((x) => {
  const angle = Math.PI - Math.atan((roadZ(x + 2) - roadZ(x - 2)) / 4)
  return { x, z: roadZ(x) + 11.55, sin: Math.sin(angle), cos: Math.cos(angle) }
})

export function jettyAt(p: Point) {
  if (p.z < -46 || p.z > 6) return
  for (const pier of piers) {
    const dx = p.x - pier.x,
      dz = p.z - pier.z
    if (Math.abs(dx) > 17) continue
    const x = dx * pier.cos - dz * pier.sin,
      d = -dx * pier.sin - dz * pier.cos
    if (d >= -3.5 && d <= pool.end + 1 && Math.abs(x) <= 8) return { x, d, pier }
  }
}
type Jetty = NonNullable<ReturnType<typeof jettyAt>>

export function onJetty(q: Jetty) {
  if (q.d < 0.63) return Math.abs(q.x) < 1.6
  if (q.d < 3.52) return q.x > -2.43 && q.x < 1.96
  const offset = Math.abs(q.x - pool.centre)
  if (q.d < pool.lane) return offset < 1.35
  return offset < pool.width / 2 - 0.25 && q.d < pool.end - 0.25
}

export function jettyTarget(q: Jetty, d: number): Point {
  const { x, z, cos, sin } = q.pier
  return { x: x + pool.centre * cos - d * sin, z: z - pool.centre * sin - d * cos }
}

const unit = (x: number) => Math.max(0, Math.min(1, x))

// Render the soles and eye against a single surface. The mountain mesh
// receives its absolute rise in the renderer, so it isn't added here.
export function footing(p: Point) {
  const dock = jettyAt(p)
  if (dock && onJetty(dock)) {
    const steps = Math.min(pool.steps, Math.max(0, (dock.d - pool.stairs) / pool.tread))
    const y = 0.16 - steps * pool.drop
    return y + (pool.water - pool.draft - y) * unit((dock.d - pool.lane + 0.43) / 0.81)
  }
  if ((p.x <= 3.45 && p.x >= -8.4) || (p.z > -23 && p.x > 14 && p.x < 81 && p.z < 27)) return 0
  const coast = Math.abs(p.z - roadZ(p.x)) - 6.05
  const edge =
    p.z < -36 ? Math.min(coast, Math.abs(p.z - nearestRow(p.z)) - 6.94, crossDistance(p.x) - 6.83) : coast
  return unit(0.5 + edge / 0.42) * 0.14 + jointHeight(p.x, p.z)
}
