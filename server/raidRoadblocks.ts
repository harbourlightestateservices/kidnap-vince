import { crossDistance, nearestCross, streets, summitZ, west, east } from '../shared/blocks.ts'
import { rowAt } from '../shared/city.ts'
import { blockHalfWidth, nearbyEntrance, type Roadblock, type RoadSearch } from '../shared/getaway.ts'
import { rideHandling, roadBlocks, roadZ, stopX } from '../shared/road.ts'
import { dist, toward, type Body, type World } from '../shared/sim.ts'
import type { RaidState } from '../shared/raid.ts'
import type { Street } from './street.ts'

// Foldable barricades take one lane. Keep junctions, escape entrances,
// adjacent road works and every occupied vehicle clear, including the bus.
function site(w: World, r: RaidState, v: Body, now: number): Roadblock | undefined {
  const city = !!w.city && r.interrupted !== 'hunt'
  const row = city ? rowAt(v) : 0
  const axis = row < 0 ? -Math.cos(v.yaw) : Math.sin(v.yaw)
  if (Math.abs(axis) < 0.75 || v.speed < 3.6 || (!row && v.z > -27)) return
  const dir = Math.sign(axis)
  const end = r.interrupted === 'hunt' ? 230 : city ? east : stopX(w.trip) + 23
  const start = Math.max(44, Math.abs(v.speed) * 3.6)
  for (let d = start; d < start + 32; d += 4) {
    let x: number, z: number, yaw: number
    if (row < 0) {
      x = nearestCross(v.x) - dir * 3.04
      z = v.z + d * dir
      if (z < summitZ + 14 || z > roadZ(x) - 14 || streets.some((a) => Math.abs(a - z) < 14)) continue
      yaw = dir === 1 ? Math.PI : 0
    } else {
      x = v.x + d * dir
      if (x < (row ? west + 10 : 14) || x > end - 11 || crossDistance(x) < 14) continue
      if (!row && roadBlocks.some((q) => Math.abs(q.x - x) < 26)) continue
      const line = (x: number) => (row ? streets[row - 1] : roadZ(x))
      z = line(x) + dir * 3.04
      yaw = toward({ x, z: line(x) }, { x: x + dir, z: line(x + dir) })
      if (nearbyEntrance({ x, z }, 4)) continue
    }
    const b = { x, z, yaw, until: now + 11600 }
    if (w.fleet?.some((q) => dist(q, b) < 31) || w.traffic?.some((q) => dist(q, b) < 7)) continue
    return b
  }
}

function contact(b: Roadblock, v: Body, ride: number) {
  const dx = v.x - b.x,
    dz = v.z - b.z
  if (Math.abs(dx) > 6 || Math.abs(dz) > 6) return false
  const { halfLength, halfWidth } = rideHandling[ride]
  const c = Math.cos(b.yaw),
    s = Math.sin(b.yaw)
  const C = Math.abs(Math.cos(v.yaw - b.yaw)),
    S = Math.abs(Math.sin(v.yaw - b.yaw))
  return (
    Math.abs(dx * c + dz * s) < blockHalfWidth + C * halfWidth + S * halfLength &&
    Math.abs(dz * c - dx * s) < 0.23 + C * halfLength + S * halfWidth
  )
}

// A busy intersection need not be scanned again at simulation frequency.
const retryAt = new WeakMap<RoadSearch, number>()
export function roadblock(t: Street, r: RaidState, k: number, contactKnown: boolean) {
  const { w, now, s } = t,
    c = r.pursuit!,
    v = w.fleet![k],
    road = c.roads![k]
  const blocks = c.blocks
  if (blocks) {
    for (let i = blocks.length - 1; i >= 0; --i) {
      const b = blocks[i]
      if (now >= b.until) blocks.splice(i, 1)
      else if (b.hit === undefined && !road.hide && contact(b, v, s.ride)) {
        // One impact only. Nobody gets trapped at the barrier, and a crew
        // travelling together can follow the first car through the opening.
        b.hit = now
        b.until = now + 1700
        v.speed *= 0.47
        v.bumpAt = now
        v.impactZ = 0.58
        v.impactX = 0
        road.impactUntil = now + 1450
        road.lost = false
      }
    }
  }
  if (
    !r.tier ||
    !contactKnown ||
    road.hide ||
    road.lost ||
    !road.contact ||
    v.speed < 3.6 ||
    now < (c.nextBlock ?? 0) ||
    now < (retryAt.get(road) ?? 0)
  )
    return
  const b = site(w, r, v, now)
  if (!b) {
    retryAt.set(road, now + 700)
    return
  }
  ;(c.blocks ??= []).push(b)
  c.nextBlock = now + (r.tier === 2 ? 12600 : 18500)
}
