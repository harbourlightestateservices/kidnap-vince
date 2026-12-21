import { active, names } from '../shared/data.ts'
import {
  boarder,
  angle,
  dist,
  toward,
  clamp,
  canWalk,
  roadZ,
  separateFleet,
  type Body,
} from '../shared/sim.ts'
import { vehicleIndex, capacity } from '../shared/fleet.ts'
import { huntAim, pickupZone } from '../shared/hunt.ts'
import type { Street } from './street.ts'

// The plaza is at the west end of the same road as the venues. Drivers
// approach it from the east. A short assisted parking turn lines up the ride.
export class Hunt {
  constructor(private t: Street) {}
  private stalled: number[] = []
  private exitAt = 0
  start() {
    const { w, s } = this.t,
      fleet = w.fleet!,
      groom = w.people[5]
    this.t.step('hunt', 115000)
    const bays = fleet.map((v) => ({ ...v }))
    const rendezvous = {
      x: [4.42, 5.2, 3.65, 5.7, 4.45][s.scene],
      z: [-4.94, -8.4, -6.5, -2.2, -10.5][s.scene],
    }
    const h = (w.hunt = {
      parked: fleet.map(() => false),
      pulling: fleet.map(() => 0),
      from: fleet.map((v) => ({ ...v })),
      bays,
      rendezvous,
      arrival: 0,
    })
    const order = [0, 1, 2, 3, 4].sort((a, b) => Number(s.players[b].online) - Number(s.players[a].online))
    const slotOrder = order.map((_, i) => i).sort((a, b) => (a % capacity[s.ride]) - (b % capacity[s.ride]))
    order.forEach((i, n) => Object.assign(w.people[i], { seat: slotOrder[n], yaw: 0, pitch: -0.13 }))
    Object.assign(groom, rendezvous, { yaw: Math.PI * 0.7, pitch: -0.09, seat: -1 })
    fleet.forEach((v, k) => {
      if (boarder(w, k * capacity[s.ride]) < 0) {
        h.parked[k] = true
        return
      }
      const x = 107 + s.scene * 7 + 6.8 * k
      Object.assign(v, { x, z: roadZ(x) - 1.4, yaw: -Math.PI / 2, speed: 0 })
    })
    w.starts = fleet.map((v) => ({ ...v }))
    this.t.syncSeats()
    this.t.say('Vince spotted • follow his live marker')
  }
  reset(k: number) {
    const { w } = this.t
    if (w.hunt!.parked[k] || w.hunt!.pulling[k]) return
    const v = w.fleet![k],
      x = Math.min(w.starts![k].x, Math.max(20, Math.round(v.x / 12) * 12))
    Object.assign(v, { x, z: roadZ(x) - 1.4, yaw: -Math.PI / 2, speed: 0, slide: 0 })
    this.stalled[k] = 0
  }
  // A safe dismount is still required before the struggle starts.
  leave(i: number) {
    const { w } = this.t,
      p = w.people[i]
    if (p.seat < 0 || !w.hunt?.parked[vehicleIndex(w, p.seat)]) return
    const seat = p.seat,
      k = vehicleIndex(w, seat)
    this.t.leave(i)
    // Exit onto the curb. The driver's side would put a solid van
    // between the player and the target of their first forward step.
    const curb = { x: 2.05 + (seat % 2) * 0.88, z: w.fleet![k].z - 1.27 + Math.floor(seat / 2) * 1.08 }
    if (canWalk(curb, w.van, w))
      Object.assign(p, curb, { seat: -1, speed: 0, pitch: -0.12, stamp: this.t.now + 450 })
    p.yaw = toward(p, w.people[5])
  }
  private pull(v: Body, k: number) {
    const { w, now } = this.t,
      h = w.hunt!
    if (!h.pulling[k]) {
      h.pulling[k] = now || 1
      h.from[k] = { ...v }
      if (!h.arrival) h.arrival = now || 1
    }
    const a = h.from[k],
      b = h.bays[k],
      u = clamp((now - h.pulling[k]) / 3600, 0, 1),
      e = u * u * (3 - 2 * u)
    const turn = clamp((u - 0.42) / 0.58, 0, 1)
    v.x = a.x + (b.x - a.x) * e - 2.35 * Math.sin(Math.PI * e)
    v.z = a.z + (b.z - a.z) * e + Math.sin(Math.PI * turn) * 2
    v.yaw = angle(a.yaw + angle(b.yaw - a.yaw) * turn)
    v.speed = Math.max(0, Math.min(10, dist(v, b) * 0.7))
    if (u >= 1) {
      Object.assign(v, b, { speed: 0, slide: 0 })
      h.parked[k] = true
      h.pulling[k] = 0
    }
  }
  tick(dt: number) {
    const t = this.t,
      { w, s, now } = t,
      h = w.hunt!,
      fleet = w.fleet!,
      size = capacity[s.ride]
    const groom = w.people[5],
      prior = { x: groom.x, z: groom.z }
    if (active(s.players[5])) {
      const pad = t.pads[5]
      if (s.players[5].online && now - pad.time < 410) t.walk(groom, pad.go, pad.steer, dt)
      else if (!s.players[5].online) {
        const q = {
          x: h.rendezvous.x + Math.sin(t.wtime / 2200) * 1.5,
          z: h.rendezvous.z + Math.cos(t.wtime / 2800) * 1.4,
        }
        if (dist(groom, q) > 0.35) {
          groom.yaw = toward(groom, q)
          t.walk(groom, 0.28, 0, dt)
        } else groom.speed = 0
      }
      if (groom.x < 2.1 || groom.x > 6.84 || groom.z < -12 || groom.z > 6.8) Object.assign(groom, prior)
    }
    for (let i = 0; i < 5; i++) {
      const p = w.people[i],
        pad = t.pads[i]
      if (p.seat >= 0 || !active(s.players[i]) || !s.players[i].online || p.stamp > now) continue
      const x = p.x,
        z = p.z
      if (now - pad.time < 410) t.walk(p, pad.go, pad.steer, dt)
      else p.speed = 0
      // Early arrivals can move on the pavement while the convoy parks.
      if (p.x < 1.6 || p.x > 7 || p.z < -12 || p.z > 16) Object.assign(p, { x, z, speed: 0 })
    }
    if (w.takeover && now >= w.delay) w.takeover = false
    for (const [k, v] of fleet.entries()) {
      if (h.parked[k]) continue
      const i = boarder(w, k * size)
      const rescue = now >= w.limit || (!!h.arrival && now - h.arrival > 32000)
      if (h.pulling[k] || pickupZone(v) || rescue || i < 0) {
        if (!h.pulling[k] && rescue) t.game.log('Late pickup • crew regrouped', 5)
        this.pull(v, k)
        continue
      }
      if (!k && w.takeover) continue
      const pad = t.pads[i],
        bot = !s.players[i].online
      const u = now - pad.time < 410 ? { ...pad } : { ...pad, go: 0, steer: 0, brake: true }
      if (bot || u.hold) {
        const a = huntAim(v)
        const diff = angle(toward(v, a) - v.yaw)
        if (bot || Math.abs(u.steer) < 0.1) u.steer = clamp(diff * 2.5, -1, 1)
        if (!bot && !u.brake && u.go > 0 && v.x < 21) {
          u.go = Math.min(u.go, 0.46)
          u.brake = v.speed > 6.3
        }
        if (bot) {
          u.go = v.x > 19 ? 0.74 : 0.46
          u.brake = v.x < 19 && Math.abs(v.speed) > 6.3
        }
      }
      if (k === 0) w.wheel = u.steer
      t.roll(v, u, dt, false, i)
      if (w.incident) return
      this.stalled[k] = Math.abs(v.speed) < 0.16 ? (this.stalled[k] || 0) + dt : 0
      if (bot && this.stalled[k] > 3) this.reset(k)
    }
    if (!h.pulling.some(Boolean) && !h.parked.some((on, k) => on && boarder(w, k * size) >= 0))
      separateFleet(w, s.ride, now)
    t.syncSeats()
    if (!h.parked.every(Boolean)) return
    if (!this.exitAt) {
      this.exitAt = now
      t.say('At the curb • get out and catch Vince!')
    }
    for (let i = 0; i < 5; i++) {
      const p = w.people[i]
      if (!active(s.players[i]) || p.seat < 0) continue
      if (now - this.exitAt > (s.players[i].online ? 18000 : 600 + i * 220)) this.leave(i)
    }
    if (w.people.slice(0, 5).some((p, i) => active(s.players[i]) && p.seat >= 0)) return
    w.doors.forEach((_, j) => t.door(j, false))
    delete w.hunt
    t.step('meet', 65000)
    t.party.begin(true)
    t.say('Catch Vince before he gets away!')
  }
}
