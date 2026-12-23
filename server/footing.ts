import { slope } from '../shared/blocks.ts'
import { jettyAt, onJetty, pool } from '../shared/footing.ts'
import { clamp, dist, type Driver, type Point, type World } from '../shared/sim.ts'
import { clearStep as clear, vaultPath } from '../shared/vault.ts'

const jumpMs = 660,
  vaultMs = 620
const queued = new WeakSet<Driver>()
// Flight plans are local to the simulation. A restored save or client
// cannot provide the destination of a vault.
type Flight = NonNullable<ReturnType<typeof vaultPath>> & { last: Point }
const flights = new WeakMap<Driver, Flight>()

const outdoors = (w: World, p: Driver) =>
  !!w.city && !p.inside && !w.jail && !w.incident && (w.step === 'road' || w.raid?.interrupted === 'road')

export const grounded = (p: Driver, now: number) =>
  !p.swimming && !p.lift && (p.jumpAt === undefined || now - p.jumpAt >= jumpMs)

export function stopFoot(p: Driver) {
  queued.delete(p)
  flights.delete(p)
  delete p.jumpAt
  delete p.vaultAt
  delete p.swimming
  delete p.strokeAt
  p.lift = 0
}

export function jump(w: World, p: Driver, now: number, go: number, right: number) {
  if (p.swimming) {
    if (now - (p.strokeAt ?? -1000) >= 800) p.strokeAt = now
    return
  }
  const street = outdoors(w, p)
  const elapsed = now - (p.jumpAt ?? -1000)
  if (elapsed < (street ? jumpMs : 820)) {
    if (street && elapsed >= jumpMs - 135) queued.add(p)
    return
  }
  const yaw = p.yaw + (Math.hypot(go, right) > 0.15 ? Math.atan2(right, go) : 0)
  const path = street && vaultPath(w, p, yaw)
  if (path) {
    p.vaultAt = now
    flights.set(p, { ...path, last: path.start })
  }
  p.jumpAt = now
  p.stance = undefined
  p.noisyUntil = now + 1200
}

export function airtime(w: World, p: Driver, now: number) {
  if ((p.jumpAt !== undefined || p.swimming) && (p.seat >= 0 || p.kart >= 0)) return stopFoot(p)
  if (p.swimming && (!outdoors(w, p) || !jettyAt(p))) stopFoot(p)
  if (p.jumpAt === undefined) {
    if (p.vaultAt !== undefined || queued.has(p)) stopFoot(p)
    return
  }
  const flight = flights.get(p)
  if (p.vaultAt !== undefined) {
    // A teleport, respawn or interrupted activity supersedes a flight.
    if (!flight || !outdoors(w, p) || dist(p, flight.last) > 0.4) return stopFoot(p)
    const { start, end } = flight
    const t = clamp((now - p.vaultAt) / vaultMs, 0, 1)
    const eased = t * t * (3 - 2 * t)
    const u = flight.wide ? (t + eased) / 2 : eased
    const q = { x: start.x + (end.x - start.x) * u, z: start.z + (end.z - start.z) * u }
    if (!clear(w, p, end) || !clear(w, p, q, true)) {
      if (clear(w, p, start)) Object.assign(p, start)
      return stopFoot(p)
    }
    Object.assign(p, q)
    flight.last = q
    const arc = 4 * t * (1 - t)
    p.lift = 1.14 * (flight.wide ? arc * (2 - arc) : arc)
    if (t < 1) return
    delete p.vaultAt
    flights.delete(p)
  } else {
    const t = clamp((now - p.jumpAt) / jumpMs, 0, 1)
    p.lift = 2.36 * t * (1 - t)
    if (t < 1) return
  }
  if (queued.delete(p) && outdoors(w, p)) {
    p.jumpAt += jumpMs
    p.noisyUntil = now + 1200
  } else if (outdoors(w, p)) delete p.jumpAt
}

function recover(w: World, p: Driver) {
  // A passing car or a restored location can cover a stationary player.
  // Search outwards from their actual feet, without counting this as speed.
  for (let r = 0.12; r <= 3.96; r += 0.12) {
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8
      const q = { x: p.x + Math.sin(a) * r, z: p.z - Math.cos(a) * r }
      if (clear(w, p, q)) {
        Object.assign(p, q)
        return
      }
    }
  }
}

function water(p: Driver) {
  const dock = jettyAt(p)
  if (dock && dock.d > pool.stairs) p.stance = undefined
  if (dock && dock.d >= pool.lane && onJetty(dock)) {
    if (!p.swimming) {
      stopFoot(p)
      p.swimming = true
    }
  } else if (p.swimming) stopFoot(p)
}

export function walkFeet(w: World, p: Driver, dx: number, dz: number, dt: number, now: number) {
  if (p.vaultAt !== undefined) {
    p.speed = 0
    return
  }
  const street = outdoors(w, p)
  if (street && !clear(w, p, p) && !w.raid?.hiding?.[w.people.indexOf(p)]?.inside) recover(w, p)
  const { x, z } = p
  const grade = street && z < -510 ? Math.cos(slope(z)) : 1
  dz *= grade
  if (street && p.swimming) {
    const kick = clamp(1 - (now - (p.strokeAt ?? -1000)) / 500, 0, 1)
    const drag = Math.min(0.53 + 0.33 * kick, (dt * (2.48 + 1.1 * kick)) / (Math.hypot(dx, dz) || 1))
    dx *= drag
    dz *= drag
  }
  const n = street ? Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.14)) : 1
  for (let j = 0; j < n; j++) {
    if (dx && clear(w, p, { x: p.x + dx / n, z: p.z })) p.x += dx / n
    if (dz && clear(w, p, { x: p.x, z: p.z + dz / n })) p.z += dz / n
  }
  if (street) water(p)
  p.speed = dt > 0 ? Math.hypot(p.x - x, (p.z - z) / grade) / dt : 0
}
