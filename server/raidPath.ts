import { clearRoute, insideCover } from '../shared/raid.ts'
import { canWalk, dist, pi, type Point, type World } from '../shared/sim.ts'

export const point = (p: Point) => ({ x: p.x, z: p.z })
export const offset = (p: Point, x: number, z: number) => ({ x: p.x + x, z: p.z + z })
export const free = (w: World, p: Point) => canWalk(p, w.van, w) && !insideCover(w, p)
export function nearest(w: World, to: Point) {
  if (free(w, to)) return point(to)
  for (let n = 1; n <= 30; n++)
    for (let j = 0; j < 24; j++) {
      const p = offset(to, n * 0.37 * Math.sin((j * pi) / 12), n * 0.37 * Math.cos((j * pi) / 12))
      if (free(w, p)) return p
    }
  return point(to)
}

// Local, bounded pathfinding runs at deployment or when a searcher changes
// target. Straight paths bypass the grid entirely.
export function route(w: World, from: Point, to: Point): Point[] {
  if (clearRoute(w, from, to)) return [point(to)]
  const queue = [{ ...point(from), dx: 0, dz: 0, prev: -1 }],
    visited = new Set([0])
  for (let i = 0; i < queue.length && i < 1250; i++) {
    const q = queue[i]
    if (dist(q, to) < 5 && clearRoute(w, q, to)) {
      const path = [point(to)]
      for (let k = i; k > 0; k = queue[k].prev) path.unshift(point(queue[k]))
      return path
    }
    for (const [x, z] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const dx = q.dx + x,
        dz = q.dz + z,
        id = dx + dz * 512
      if (visited.has(id)) continue
      visited.add(id)
      const p = offset(from, dx * 0.61, dz * 0.61)
      if (free(w, p)) queue.push({ ...p, dx, dz, prev: i })
    }
  }
  return []
}
