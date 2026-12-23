import { active, names } from '../shared/data.ts'
import { vehicleOf } from '../shared/fleet.ts'
import { disposeMs, incidentAction, snapMs, type Incident } from '../shared/incident.ts'
import { reduceVisibility } from '../shared/loadout.ts'
import { insideCover, officerSees, clearRoute } from '../shared/raid.ts'
import {
  boarder,
  canWalk,
  dist,
  local,
  rel,
  rideHandling,
  toward,
  type Body,
  type Motorist,
  type Point,
} from '../shared/sim.ts'
import type { Street } from './street.ts'

// Pause the driving leg, not the room clock. The original seats are reserved
// until the crew regroups, including when a driver disconnects on foot.
export class Incidents {
  private seats: number[] = []
  private lastHit: number[] = []
  // A motorist keeps the same ID across traffic snapshots. A second bump
  // can still deflect the ride, but can't restart a resolved call.
  private resolvedCalls = new Set<number>()
  private injured = 0
  private ignored = -1
  private until = 0
  constructor(private t: Street) {}

  private free(p: Point, v: Body) {
    const w = this.t.w
    return canWalk(p, v, w) && !insideCover(w, p)
  }
  private nearest(p: Point, v: Body) {
    if (this.free(p, v)) return p
    for (let r = 0.4; r < 6; r += 0.4)
      for (let j = 0; j < 16; j++) {
        const a = (j * Math.PI) / 8,
          q = { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r }
        if (this.free(q, v)) return q
      }
    return p
  }

  contact(v: Body, i: number, car: Motorist | undefined, scenery: boolean) {
    const t = this.t,
      { w, s, now } = t
    if (!s.players[i]?.online || w.incident) return false
    if (scenery && v.bumpAt === now && now >= (this.lastHit[i] || 0)) {
      this.lastHit[i] = now + 750
      t.game.log('Road collision', 4)
      t.say(names[i] + ' hit an obstacle · +4 Sus')
    }
    if (w.raid || w.jail || (w.step !== 'road' && w.step !== 'hunt') || now < this.until) return false
    if (car && this.resolvedCalls.has(car.id)) return false
    const hull = rideHandling[s.ride]
    const walker =
      !car &&
      Math.hypot(v.speed, v.slide || 0) > 0.55 &&
      w.crossings?.find((a) => {
        const q = rel(v, a)
        return Math.abs(q.x) < hull.halfWidth + 0.26 && Math.abs(q.z) < hull.halfLength + 0.26
      })
    if (!car && !walker) return false

    let target: Point, origin: Point, style: number
    if (car) {
      car.speed = 0
      const a = local(car, -1.65, -0.44),
        b = local(car, 1.65, -0.44)
      target = this.nearest(this.free(a, v) ? a : b, v)
      origin = local(car, target === a ? -0.46 : 0.46, -0.42)
      style = Math.abs(car.id) % 6
    } else if (walker) {
      this.injured++
      this.ignored = walker.id
      origin = { x: walker.x, z: walker.z }
      const q = rel(v, walker)
      if (Math.abs(q.z) >= hull.halfLength - 0.25) q.z = Math.sign(q.z) * (hull.halfLength + 0.92)
      else q.x = Math.sign(q.x) * (hull.halfWidth + 0.92)
      target = this.nearest(local(v, q.x, q.z), v)
      style = walker.style
      w.crossings = w.crossings!.filter((a) => a !== walker)
    } else return false

    const ready = now + (car ? 840 : 0)
    w.incident = {
      x: target.x,
      z: target.z,
      origin,
      style,
      car: car?.id,
      start: now,
      ready,
      until: ready + (car ? 5000 : 10000),
      phase: car ? 'wrestle' : 'revive',
      lead: -1,
      helpers: [],
    }
    this.seats = w.people.map((p) => p.seat)
    v.speed = v.slide = 0
    for (const ride of w.fleet!) ride.speed = ride.slide = 0
    t.say(car ? 'The driver is getting out!' : 'Pedestrian down · get out and resuscitate them!')
    return true
  }

  use(i: number, id: string) {
    const t = this.t,
      { w, now } = t,
      q = w.incident!,
      p = w.people[i]
    if (incidentAction(w, i)?.id !== id) return
    if (id === 'exit') {
      const car = vehicleOf(w, p.seat),
        hull = rideHandling[t.s.ride]
      const side = rel(car, q)
      t.leave(i)
      // Move clear of the swinging door on the incident side. This keeps
      // the player facing the target instead of the side of the van.
      const z = Math.sign(side.z) * Math.min(Math.abs(side.z), hull.halfLength)
      const d = side.x > 0 ? 1 : -1
      const near = local(car, d * (hull.halfWidth + 0.72), z)
      const far = local(car, -d * (hull.halfWidth + 0.72), z)
      Object.assign(p, this.nearest(this.free(near, car) ? near : far, car), { seat: -1, speed: 0 })
      p.yaw = toward(p, q)
      p.pitch = q.phase === 'wrestle' ? -0.16 : -0.55
      p.stamp = now + 430
    } else if (id === 'wrestle' || id === 'revive') {
      if (now < q.ready || now >= q.until) return
      q.lead = i
      p.speed = 0
      t.rings.start(i, id, id === 'revive' ? Math.min(1, 0.23 + 0.08 * (this.injured - 1)) : 0.54)
    } else if (id === 'carry') {
      q.lead = i
      q.carrying = true
      p.stamp = now + 310
      t.say('Crew visibility maxed · find a dumpster')
    } else if (id === 'dispose') {
      const bin = incidentAction(w, i)!
      q.bin = { x: bin.x, z: bin.z, kind: 'Dumpster' }
      q.phase = 'dispose'
      q.until = now + disposeMs
      p.speed = 0
    }
  }

  interrupt() {
    const q = this.t.w.incident
    if (q) this.finish(q, 'SWAT interrupted the stop')
    return !!q?.carrying
  }

  private finish(q: Incident, message: string, swat = false) {
    const t = this.t,
      { w, now } = t
    const elapsed = now - q.start
    if (q.car !== undefined) this.resolvedCalls.add(q.car)
    if (q.lead >= 0) t.rings.cancel(q.lead)
    for (const [i, seat] of this.seats.entries()) {
      if (seat < 0) continue
      const p = w.people[i]
      const available = boarder(w, seat) < 0 ? seat : w.people.findIndex((_, n) => boarder(w, n) < 0)
      if (p.seat < 0 && available >= 0)
        Object.assign(p, { seat: available, yaw: 0, pitch: -0.14, speed: 0, stamp: now + 310 })
    }
    w.doors.forEach((open, j) => {
      if (open) t.door(j, false)
    })
    t.syncSeats()
    t.convoy.pause(elapsed)
    if (w.hunt) {
      if (w.hunt.arrival) w.hunt.arrival += elapsed
      w.hunt.pulling = w.hunt.pulling.map((n) => (n ? n + elapsed : 0))
    }
    this.until = now + 1450
    delete w.incident
    if (swat) {
      t.game.log(message)
      t.raid.begin()
      if (w.raid && q.carrying) w.raid.body = true
    }
    t.say(message)
  }

  private failure(q: Incident) {
    const t = this.t
    t.game.log('Failed resuscitation', 12)
    t.say('Resuscitation failed · +12 Sus')
    q.phase = 'body'
    q.lead = -1
    q.until = t.now + 16000
  }

  private body(q: Incident, dt: number) {
    const t = this.t,
      { w, now } = t
    if (q.carrying && !t.s.players[q.lead].online) {
      q.carrying = false
      q.lead = -1
    }
    if (q.carrying) {
      const p = w.people[q.lead]
      q.x = p.x
      q.z = p.z
    }
    const seen = [...w.watch!.crowd, ...(w.crossings || [])].some(
      (a) =>
        dist(a, q) < 9 && officerSees(w, a, { x: q.x, z: q.z, stance: q.carrying ? undefined : 'prone' }),
    )
    if (seen) {
      this.finish(q, 'Pedestrian spotted the body · SWAT called', true)
      return
    }
    // An unattended scene attracts another walker even between districts.
    // Start down a clear path so a building cannot conceal the body forever.
    const walkers = w.crossings!
    if (now >= q.until) {
      for (let j = 0; j < 16; j++) {
        const a = (Math.PI * j) / 8
        const p = { x: q.x + 12 * Math.cos(a), z: q.z + 12 * Math.sin(a) }
        if (!clearRoute(w, q, p)) continue
        walkers.push({ ...p, id: -1, style: 5, yaw: toward(p, q) })
        break
      }
      q.until = now + 12500
    }
    for (const a of walkers) {
      if (a.id >= 0) continue
      const yaw = toward(a, q),
        step = { x: a.x + Math.sin(yaw) * 1.5 * dt, z: a.z - Math.cos(yaw) * 1.5 * dt }
      if (this.free(step, w.van)) Object.assign(a, step, { yaw })
    }
  }

  tick(dt: number) {
    const t = this.t,
      { w, now, s } = t,
      q = w.incident
    if (!q) {
      if (w.crossings && this.ignored >= 0) {
        const a = w.crossings.find((p) => p.id === this.ignored)
        if (!a || w.fleet!.every((v) => dist(v, a) > 30)) this.ignored = -1
        else w.crossings = w.crossings.filter((p) => p !== a)
      }
      return false
    }
    if (w.limit) w.limit = s.end = w.limit + dt * 1000
    if (q.phase === 'snap' || q.phase === 'dispose' || q.phase === 'recover') {
      if (now >= q.until)
        this.finish(
          q,
          q.phase === 'dispose'
            ? 'Body hidden · visibility restored'
            : q.phase === 'snap'
              ? 'Phone broken · no call'
              : 'Resuscitated · Sus and rescuer visibility halved',
        )
      return true
    }
    q.helpers = []
    for (const [i, p] of w.people.entries()) {
      if (
        (w.hunt && i === 5) ||
        p.seat >= 0 ||
        !active(s.players[i]) ||
        !s.players[i].online ||
        p.stamp > now
      )
        continue
      if (q.lead === i && !q.carrying) continue
      const pad = t.pads[i]
      if (now - pad.time < 410) {
        t.walk(p, pad.go, pad.steer, dt)
        if (pad.hold && incidentAction(w, i)?.id === 'assist') q.helpers.push(i)
      } else p.speed = 0
    }
    if (q.phase === 'body') this.body(q, dt)
    else if (q.lead < 0) {
      if (now >= q.until)
        this.finish(q, q.phase === 'revive' ? 'Too late to start · SWAT called' : 'Driver called SWAT', true)
    } else {
      const i = q.lead
      if (q.phase === 'wrestle') t.rings.assist(i, q.helpers.length)
      const success = s.players[i].online && active(s.players[i]) ? t.rings.result(i, q.phase) : false
      if (success !== undefined) {
        t.rings.cancel(i)
        if (q.phase === 'wrestle') {
          if (!success) this.finish(q, 'Driver got through to SWAT', true)
          else {
            t.game.creditMoment(i, 'wrestle')
            q.phase = 'snap'
            q.until = now + snapMs
          }
        } else if (!success) this.failure(q)
        else {
          t.game.creditMoment(i, 'revive')
          t.game.log('Pedestrian resuscitated', -s.sus / 2)
          reduceVisibility(s, i, 0.5)
          q.phase = 'recover'
          q.until = now + 1320
        }
      }
    }
    return true
  }
}
