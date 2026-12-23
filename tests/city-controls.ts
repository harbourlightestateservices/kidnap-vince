import { originalControls } from './original-controls.ts'
import { festivalControls } from './festival-controls.ts'
import type { RoomState } from '../shared/data.ts'
import { dist, toward, local, rel, venueHere, type Input } from '../shared/sim.ts'
import { atWheel, rideOption, vehicleOf } from '../shared/fleet.ts'
import { pinFor, available } from '../shared/city.ts'
import { play } from './route.ts'

/** Count only uninterrupted time commanding this car along this route.
 * Visits, calls, blocked inputs and raids can all leave a car in the same spot. */
export type RouteWatch = {
  x: number
  z: number
  seat: number
  pin: number
  at: number
  last: number
  report?: boolean
}
export function routeWatch(
  w: NonNullable<RoomState['world']>,
  i: number,
  u: Input,
  now: number,
  prior?: RouteWatch,
): RouteWatch | undefined {
  const p = w.people[i]
  if (
    !w.city ||
    w.step !== 'road' ||
    w.incident ||
    w.raid ||
    p.seat < 0 ||
    !atWheel(w, p.seat) ||
    p.phone?.talk ||
    p.ring ||
    !u.hold ||
    u.brake ||
    u.use !== 'guide'
  )
    return
  const { x, z } = vehicleOf(w, p.seat),
    pin = pinFor(w.city, i)
  if (
    !prior ||
    prior.seat !== p.seat ||
    prior.pin !== pin ||
    now - prior.last > 320 ||
    now < prior.last ||
    Math.hypot(x - prior.x, z - prior.z) > 3
  )
    return { x, z, pin, seat: p.seat, at: now, last: now }
  prior.last = now
  return prior
}

export function cityControls(g: { s: RoomState; now: number }, i: number, seq: number, route: number[]) {
  const s = g.s,
    w = s.world!,
    p = w.people[i],
    u = play(s, i, seq, g.now)
  if (w.incident || w.raid || p.ring || p.phone?.talk?.ring || u.use === 'text0' || u.use === 'answer')
    return u
  const competition = originalControls(s, i, seq, g.now) ?? festivalControls(s, i, seq, g.now)
  if (competition) return competition
  const c = w.city!,
    next = route[c.done.length] ?? 9
  if ((w.step === 'road' || w.step === 'return') && available(w, next) && pinFor(c, i) !== next)
    return { ...u, use: 'route:' + next }
  if (w.step === 'road') {
    const base: Input = { seq, go: 0, steer: 0, pitch: 0, yaw: p.yaw }
    if (venueHere(w, p)?.id === next) return { ...base, use: 'enterVenue' }
    if (p.seat >= 0) {
      if (w.takeover && p.seat > 0) return { ...base, use: 'takeover' }
      if (atWheel(w, p.seat)) return { ...base, hold: true, use: 'guide' }
      return base
    }
  }
  if (w.step === 'road' || (w.step === 'return' && w.stop >= 10)) {
    const a = rideOption(w, i)
    if (a && p.seat < 0) return { seq, yaw: p.yaw, pitch: 0, go: 0, steer: 0, use: a.id }
    if (p.seat >= 0) return { seq, yaw: p.yaw, pitch: 0, go: 0, steer: 0 }
    const car = vehicleOf(w, p.lastSeat ?? 0),
      q = rel(car, p)
    const dest = local(car, (q.x < 0 ? -1 : 1) * 1.8, -0.8)
    return { seq, yaw: toward(p, dest), pitch: -0.21, go: dist(p, dest) < 0.16 ? 0 : 1, steer: 0 }
  }
  if (w.festival && w.step === 'activity') {
    const a = { seq, go: 0, steer: 0, yaw: p.yaw, pitch: 0 } as Input
    if (w.festival.elapsed < 0) return a
    const k = w.festival.kind
    if (k === 'bumper' || k === 'dive') {
      a.go = 1
      a.steer = Math.sin(seq / 40)
    }
    if (k === 'brawl' && seq % 9 === 0) a.use = 'fest:jab'
    return a
  }
  return u
}
