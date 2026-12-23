import { Navigation } from './navigation.ts'
import { active, names } from '../shared/data.ts'
import { capacity, arrival, dockable, rideOf, vehicleOf } from '../shared/fleet.ts'
import { angle, boarder, clamp, dist, roadAim, separateFleet, toward, type Input } from '../shared/sim.ts'
import type { Street } from './street.ts'

// Auto-drivers still pull up to the curb. Players can enter from the road or on foot.
export class Convoy {
  private parkedSince = 0
  private waiting: number[] = []
  gps:Navigation
  constructor(public t: Street) { this.gps=new Navigation(t) }
  get w() {
    return this.t.w
  }
  pause(ms: number) {
    if (this.parkedSince) this.parkedSince += ms
    // An interruption can move a ride, change the driver, or leave a
    // temporary alley destination. Rebuild from the actual return pose.
    this.gps.reset()
  }
  start() {
    this.gps.reset()
    const w = this.w
    this.waiting = []
    this.parkedSince = 0
    w.parkedFleet = w.fleet!.map(() => false)
    w.starts = w.fleet!.map((v) => ({ ...v }))
    const size = capacity[rideOf(w)]
    for (let j = 0; j < 6; j += size) {
      if (boarder(w, j) < 0) {
        const passenger = w.people.find(
          (p, i) => p.seat > j && p.seat < j + size && active(this.t.s.players[i]),
        )
        if (passenger) passenger.seat = j
      }
    }
  }
  park(k: number) {
    const w = this.w
    Object.assign(w.fleet![k], arrival(w, k), { speed: 0, yaw: Math.PI / 2, slide: 0 })
    w.parkedFleet![k] = true
    if (!this.parkedSince) this.parkedSince = this.t.now
  }
  reset(k: number) {
    this.gps.reset(k)
    if (this.w.parkedFleet?.[k]) return
    Object.assign(this.w.fleet![k], this.w.starts![k], { slide: 0, speed: 0 })
    this.waiting[k] = 0
  }
  tick(dt: number) {
    const t = this.t,
      w = this.w,
      size = capacity[rideOf(w)],
      fleet = w.fleet!,
      parked = w.parkedFleet!
    if (w.takeover && t.now >= w.delay) w.takeover = false
    for (let k = 0; k < fleet.length; k++) {
      const i = boarder(w, k * size),
        v = fleet[k]
      if (parked[k] || (!k && w.takeover)) continue
      if (i < 0) {
        const waiting = w.people.some((p, j) => {
          const seat = p.seat >= 0 ? p.seat : p.lastSeat
          return seat !== undefined && Math.floor(seat / size) === k && active(t.s.players[j])
        })
        if (!waiting&&!w.city) this.park(k)
        continue
      }
      const pad = t.pads[i],
        bot = !t.s.players[i].online
      if (w.city) {
        if (bot) this.gps.drive(k,i,dt)
        else {
          const u = t.now - pad.time < 410 ? pad : { ...pad, go: 0, steer: 0, brake: true,hold:false }
          if (u.hold&&!u.brake&&u.go>=0&&Math.abs(u.steer)<.22) this.gps.drive(k,i,dt,true)
          else {
            this.gps.reset(k)
            if(!k) w.wheel=u.steer
            t.roll(v,{...u,steer:clamp(u.steer+(w.people[i].sway||0),-1,1)},dt,false,i)
          }
          if(w.incident) return
        }
        continue
      }
      if (bot) {
        const q = arrival(w, k),
          gap = dist(v, q)
        if (gap < 2.25 && v.speed < 2) {
          this.park(k)
          continue
        }
        const point = gap < 7 ? q : roadAim(w, v)
        const other = fleet[k - 1],
          ahead = other && dist(v, other)
        const brake =
          gap < 2.32 ||
          !!(
            other &&
            !parked[k - 1] &&
            ahead < (size === 1 ? 2.6 : 4.85) &&
            Math.abs(angle(toward(v, other) - v.yaw)) < 0.72
          )
        const steer = clamp(angle(toward(v, point) - v.yaw) * 2.2, -1, 1)
        t.roll(v, { ...pad, go: clamp(gap * 0.073, 0.22, 0.61), steer, brake }, dt, false, i)
        this.waiting[k] = v.speed < 0.28 ? (this.waiting[k] || 0) + dt : 0
        if (this.waiting[k] > 6 && !brake) this.reset(k)
      } else {
        const u = t.now - pad.time < 410 ? pad : { ...pad, go: 0, steer: 0, brake: true }
        t.roll(v, { ...u, steer: clamp(u.steer + (w.people[i].sway || 0), -1, 1) }, dt, false, i)
        if (w.incident) return
        if (dockable(w, k) && Math.abs(v.speed) < 0.55 && u.brake) this.park(k)
      }
    }
    separateFleet(w, rideOf(w), t.now)
    if(w.city){t.syncSeats();return}
    // A stranded player has a generous recovery window after the first arrival.
    if (this.parkedSince && this.parkedSince + 45000 < t.now) {
      t.game.log('Roadside rescue', 4)
      fleet.forEach((_, k) => this.park(k))
    }
    for (let j = 0; j < fleet.length; j++) if (parked[j]) this.park(j)
    t.syncSeats()
    if (parked.every(Boolean)) t.park()
  }
}
