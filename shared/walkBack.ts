import { angle, canWalk, clamp, dist, toward, type Input, type Point, type World } from './sim.ts'
import { bestSeat, rideOption, vehicleOf } from './fleet.ts'
import { insideCover } from './raid.ts'

export function canWalkBack(w: World, i: number) {
  const p = w.people[i]
  return !!(
    p &&
    w.city &&
    w.step === 'return' &&
    !w.raid &&
    !w.incident &&
    !w.jail &&
    !p.ring &&
    !p.inside &&
    p.seat < 0 &&
    p.kart < 0
  )
}

type Step = Point & { cost: number; score: number; parent?: Step }
const spacing = 0.8

// A local search through the venue. Only called when the player opts in
// or the goal changes. Try the direct way first, and cut corners only when
// the actual walking collider clears the whole segment.
function wayOut(w: World, start: Point, car: Point): Point[] {
  const free = (q: Point) => canWalk(q, w.van, w) && !insideCover(w, q)
  const clear = (a: Point, b: Point) => {
    const steps = Math.ceil(dist(a, b) / 0.25)
    for (let k = 1; k <= steps; k++)
      if (!free({ x: a.x + ((b.x - a.x) * k) / steps, z: a.z + ((b.z - a.z) * k) / steps })) return false
    return true
  }
  const startDist = dist(start, car)
  if (startDist > 2.2) {
    const near = {
      x: car.x + ((start.x - car.x) * 2.2) / startDist,
      z: car.z + ((start.z - car.z) * 2.2) / startDist,
    }
    if (clear(start, near)) return [near]
  }
  const open: Step[] = [{ x: start.x, z: start.z, cost: 0, score: 0 }]
  const best = new Map<number, number>()
  const key = (q: Point) =>
    Math.round((q.x - start.x) / spacing) * 10000 + Math.round((q.z - start.z) / spacing)
  best.set(0, 0)
  for (let attempts = 0; open.length && attempts < 2900; attempts++) {
    let at = 0
    for (let j = 1; j < open.length; j++) if (open[j].score < open[at].score) at = j
    const from = open[at]
    open[at] = open[open.length - 1]
    open.pop()
    if (from.cost > best.get(key(from))!) continue
    if (dist(from, car) < 2.35) {
      const result: Point[] = []
      let next = from
      while (next.parent) {
        result.push({ x: next.x, z: next.z })
        let prev = next.parent
        while (prev.parent && clear(next, prev.parent)) prev = prev.parent
        next = prev
      }
      return result.reverse()
    }
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        if (!i && !j) continue
        const node = { x: from.x + i * spacing, z: from.z + j * spacing }
        const k = key(node),
          cost = from.cost + Math.hypot(i, j) * spacing
        if ((best.get(k) ?? Infinity) <= cost + 0.001 || !free(node)) continue
        if (!free({ x: (from.x + node.x) / 2, z: (from.z + node.z) / 2 })) continue
        best.set(k, cost)
        open.push({ ...node, cost, score: cost + dist(node, car) * 1.13, parent: from })
      }
  }
  return []
}

// The opt-in route sends the same ordinary walking and boarding requests
// as the joystick. Every collision, slowdown, grab and seat check still
// belongs to the server. Any manual movement or interruption cancels it.
export class WalkBack {
  running = false
  private way: Point[] = []
  private target = -1
  private from?: Point
  private moved = 0
  private last = 0
  private retries = 0
  start(w: World, i: number) {
    this.running = canWalkBack(w, i)
    this.way = []
    this.target = -1
    this.last = this.retries = 0
    this.from = undefined
  }
  cancel() {
    this.running = false
  }
  drive(w: World, i: number, u: Input, now: number) {
    if (!this.running) return
    if (!canWalkBack(w, i) || Math.hypot(u.steer, u.go) > 0.08 || u.brake || u.use) return this.cancel()
    const p = w.people[i],
      seat = rideOption(w, i)
    if (seat) {
      u.use = seat.id
      return
    }
    const next = bestSeat(w, p)
    const stuck = !!this.from && now - this.moved > 900
    if (!this.from || dist(this.from, p) > 0.55 || stuck) {
      this.moved = now
      this.from = { x: p.x, z: p.z }
    }
    if (stuck && ++this.retries > 2) return this.cancel()
    if (!this.way.length || this.target !== next || stuck) {
      this.target = next
      this.way = wayOut(w, p, vehicleOf(w, next))
    }
    while (this.way.length > 1 && dist(p, this.way[0]) < 0.38) this.way.shift()
    if (!this.way.length) return this.cancel()
    const goal = this.way[0],
      dir = toward(p, goal),
      turn = clamp((now - this.last) * 0.005, 0.02, 0.48)
    this.last = now
    u.yaw = angle(u.yaw + clamp(angle(dir - u.yaw), -turn, turn))
    u.pitch += clamp(-0.12 - u.pitch, -turn * 0.25, turn * 0.25)
    u.go = Math.cos(dir - u.yaw)
    u.steer = Math.sin(dir - u.yaw)
  }
}
