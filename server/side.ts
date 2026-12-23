import { active, names, type RoomState } from '../shared/data.ts'
import { credit } from './rewards.ts'
import { finishDetour } from './city.ts'
import { streetFare } from '../shared/services.ts'
import { restrooms, place, available, taxi } from '../shared/city.ts'
import { angle, clamp, dist, type World } from '../shared/sim.ts'
import {
  nearestStall,
  stallBusy,
  reliefTime,
  autoFlush,
  flushTime,
  atDoor,
  canStep,
  hasRound,
  nearDesk,
  sessionFor,
  type Session,
  type Visit,
} from '../shared/visits.ts'
import { speedFactor } from '../shared/party.ts'
import { stageName, type Festival } from '../shared/festival/index.ts'
import { context, games } from './festival/index.ts'
import { settle } from './awards.ts'
import { amenities } from './services.ts'
import type { Street } from './street.ts'

// Each game lives on the authoritative room clock. Its input set and card /
// target data are sent only to the people who checked in. Street activity
// continues in the original World, including raids, driving and phone calls.
export class SideTrips {
  private rounds = new Map<number, Festival>()
  // A reload on a phone closes the socket before the models finish loading.
  // Keep this spot for up to 15s, with neutral controls and the clock running.
  private returningUntil = new Map<number, number>()
  disconnected(i: number) {
    const v = this.t.w.city?.guests?.[i]
    if (v && v.session !== -1) {
      this.returningUntil.set(i, this.now + 15000)
      this.reset(i)
    }
  }
  returning(i: number) {
    return (this.returningUntil.get(i) ?? 0) > this.now
  }
  reconnected(i: number) {
    if (this.returningUntil.has(i) && !this.returning(i)) this.leave(i, true)
    this.returningUntil.delete(i)
  }
  private serial = 0
  constructor(private t: Street) {}
  private get c() {
    return this.t.w.city!
  }
  private get now() {
    return this.t.now
  }
  private message(i: number, note: string) {
    const v = this.c.guests?.[i]
    if (!v) return
    v.note = note
    v.until = this.now + 4400
  }
  private reset(i: number) {
    const pad = this.t.pads[i]
    pad.steer = pad.go = 0
    pad.hold = pad.brake = pad.sprint = false
    this.t.w.people[i].speed = 0
  }
  open(i: number) {
    const { t } = this,
      { w, s } = t,
      q = atDoor(w, i)
    if (!q || !s.players[i].online || !active(s.players[i])) return
    const a = w.people[i]
    if (a.seat >= 0) t.leave(i)
    if (a.seat >= 0) {
      t.party.feed(i, 'No room to step out · move a few metres')
      return
    }
    this.reset(i)
    this.c.guests ??= {}
    const sign = Math.sign(q.z - q.road)
    Object.assign(a, {
      x: q.x + ((i % 3) - 1) * 0.71,
      z: q.road + sign * (8.2 - (i % 2) * 0.5),
      pitch: -0.05,
      yaw: 0,
      stamp: this.now,
      stance: undefined,
    })
    const seats = Object.values(this.c.guests).filter((p) => p.place === q.id)
    const start = restrooms.includes(q.id) ? 4.35 : 0.95
    const x =
      [0, -1.15, 1.15, -2.27, 2.27, 0].find((x) =>
        seats.every((p) => (Math.abs(p.x - x) > 0.67 && p.z > -4) || Math.abs(p.z - start) > 1),
      ) ?? 0
    this.c.guests[i] = {
      place: q.id,
      x,
      z: start + (seats.length >= 5 ? 0.35 : 0),
      yaw: 0,
      pitch: -0.05,
      speed: 0,
      since: this.now,
    }
    this.t.pads[i].yaw = 0
    this.t.pads[i].pitch = -0.05
  }
  private invite(i: number, v: Visit, alone: boolean) {
    if (!hasRound(place(v.place)) || v.session !== undefined || !games[stageName(v.place)]) return
    const a: Session = {
      id: ++this.serial,
      place: v.place,
      members: [i],
      host: i,
      stage: 'waiting',
      remaining: 40000,
    }
    ;(this.c.sessions ??= []).push(a)
    v.menu = undefined
    v.session = a.id
    if (alone) this.start(a)
  }
  private start(a: Session) {
    if (a.stage !== 'waiting' || !a.members.length) return
    const t = this.t,
      kind = stageName(a.place),
      game = games[kind]
    if (!game) return
    a.stage = 'playing'
    const f: Festival = {
      kind,
      data: null,
      elapsed: -4600,
      duration: game.duration,
      edges: names.map(() => 0),
    }
    for (const i of a.members) this.reset(i)
    f.data = game.init(context(t, f, a.place, a.members))
    this.rounds.set(a.id, f)
  }
  private dissolve(a: Session) {
    this.c.sessions = this.c.sessions?.filter((q) => q !== a)
    this.rounds.delete(a.id)
    for (const i of a.members) {
      const v = this.c.guests?.[i]
      if (v?.session === a.id) delete v.session
      this.reset(i)
    }
  }
  private quit(i: number) {
    const c = this.c,
      a = sessionFor(c, i)
    if (!a) return
    const v = c.guests![i]
    delete v.session
    a.members = a.members.filter((j) => j !== i)
    if (!a.members.length) this.dissolve(a)
    else if (a.host === i) a.host = a.members[0]
    this.reset(i)
  }
  leave(i: number, force = false) {
    this.returningUntil.delete(i)
    const v = this.t.w.city?.guests?.[i]
    if (!v || (v.ride && !force)) return
    this.quit(i)
    finishDetour(this.t, i, v.place)
    delete this.c.guests![i]
    this.reset(i)
    const a = this.t.w.people[i],
      q = place(v.place)
    a.yaw = q.z < q.road ? Math.PI : 0
    a.pitch = -0.075
    a.stamp = this.now + 165
  }
  private hail(i: number, target: number) {
    const t = this.t,
      { s, w } = t,
      p = w.people[i],
      a = s.players[i]
    if (
      !active(a) ||
      !a.online ||
      p.seat >= 0 ||
      p.stamp > this.now ||
      p.ring ||
      p.phone?.state === 'visit' ||
      !available(w, target) ||
      this.c.acts?.[i]
    )
      return
    if (dist(p, place(target)) < 25) return t.party.feed(i, 'Already nearby · follow the marker')
    const fare = streetFare(p, target)
    if ((a.cash ?? 0) < fare) return t.party.feed(i, 'Short on cash · search bins or ask a friend')
    credit(a, -fare)
    this.reset(i)
    ;(this.c.guests ??= {})[i] = {
      place: taxi,
      x: 0,
      z: 0,
      yaw: 0,
      pitch: 0,
      speed: 0,
      since: this.now,
      ride: { start: 0, end: 9500, type: 'taxi', target, fare },
    }
  }
  // Called after validating control sequence, active player, phone and ring.
  control(i: number, use: unknown) {
    const { w } = this.t,
      c = w.city
    if (!c || w.step !== 'road' || w.incident || w.raid || w.jail) return false
    const cmd = typeof use === 'string' && use.length <= 96 ? use : '',
      v = c.guests?.[i]
    if (!v) {
      if (/^visit:hail:\d{1,2}$/.test(cmd)) {
        this.hail(i, Number(cmd.slice(11)))
        return true
      }
      if (cmd === 'visit:enter' && this.now >= w.people[i].stamp) {
        this.open(i)
        return true
      }
      return cmd.startsWith('visit:')
    }
    const a = sessionFor(c, i)
    if (v.ride) return true
    if (cmd === 'visit:leave' || cmd === 'visit:door') {
      this.leave(i)
      return true
    }
    if (v.stall) {
      if (cmd === 'visit:flush' && v.stall.elapsed >= reliefTime) v.stall.flush ??= v.stall.elapsed
      if (cmd === 'visit:cancel' && v.stall.flush === undefined) delete v.stall
      return true
    }
    if (cmd === 'visit:toilet' && !a && !v.menu && !v.errand && !v.result) {
      const side = nearestStall(v)
      if (!side) return true
      if (stallBusy(c, v.place, side)) this.message(i, 'Occupied · try the other stall')
      else {
        delete v.note
        v.stall = { side, elapsed: 0 }
        v.speed = 0
        this.reset(i)
      }
      return true
    }
    // Recovery, including a pill kept in hand, remains available during a visit.
    // Other items cannot affect the street from inside a side competition.
    if (cmd === 'item' && (w.people[i].held === 35 || w.people[i].held === 32)) return false
    if (/^bag:[0-3]:(32|35)$/.test(cmd)) return false
    if (a) {
      if (cmd === 'visit:quit') {
        this.quit(i)
        return true
      }
      if (a.stage === 'waiting') {
        if (cmd === 'visit:start' && i === a.host) this.start(a)
        return true
      }
      const f = this.rounds.get(a.id)
      if (f && f.elapsed >= 0 && cmd.startsWith('fest:')) {
        const m = context(this.t, f, a.place, a.members),
          p = m.people[i]
        if (p.active && !p.locked && !p.bot) games[f.kind]!.act(f.data, m, i, cmd.slice(5))
      }
      return true
    }
    if (cmd === 'visit:close') {
      delete v.menu
      delete v.result
      delete v.note
      delete v.errand
      this.reset(i)
      return true
    }
    if (v.result || !cmd) return true
    if (cmd === 'item' || cmd.startsWith('bag:') || cmd.startsWith('share:') || cmd.startsWith('stow:')) return false
    if (cmd.startsWith('visit:join:')) {
      const a = c.sessions?.find(
        (q) => q.id === Number(cmd.slice(11)) && q.place === v.place && q.stage === 'waiting',
      )
      if (!a || a.members.includes(i)) this.message(i, 'They already started · try a fresh round')
      else {
        a.members.push(i)
        v.session = a.id
        delete v.menu
      }
      return true
    }
    const desk = nearDesk(v)
    if (!v.menu) {
      if (desk && cmd === 'visit:' + desk) {
        v.menu = desk
        this.reset(i)
      }
      return true
    }
    if (desk !== v.menu) return true
    if (
      (cmd === 'visit:solo' || cmd === 'visit:invite') &&
      (v.place === 49 ? desk === 'shelf' : desk === 'counter' || (desk === 'back' && v.place === 47))
    ) {
      this.invite(i, v, cmd === 'visit:solo')
    } else if (cmd.startsWith('desk:')) {
      const result = amenities(this.t, i, v, cmd.slice(5))
      if (result) this.message(i, result)
    }
    return true
  }
  private walk(i: number, v: Visit, dt: number) {
    if (v.stall) {
      const st = v.stall
      st.elapsed += dt * 1000
      if (st.elapsed >= autoFlush) st.flush ??= autoFlush
      if (st.flush !== undefined && st.elapsed >= st.flush + flushTime) {
        const p = this.t.w.people[i]
        const waiting = Math.max(0, (p.relievedAt ?? -60000) + 45000 - this.now)
        if (!p.buzz?.units) this.message(i, 'Pit stop complete · already sober')
        else if (waiting) this.message(i, 'No change yet · try again in ' + Math.ceil(waiting / 1000) + 's')
        else {
          const remaining = this.t.buzz.recover(i, 4)
          p.relievedAt = this.now
          this.message(i, remaining ? 'Feeling better · intoxication reduced' : 'All clear · sober again')
        }
        delete v.stall
        this.reset(i)
      }
      return
    }
    const t = this.t,
      p = t.w.people[i],
      u = t.pads[i]
    if (v.ride) {
      v.ride.start -= dt * 1000
      v.ride.end -= dt * 1000
      if (v.ride.end <= 0) {
        const dest = place(v.ride.target)
        const x = dest.x,
          z = dest.road + Math.sign(dest.z - dest.road) * 8.2
        this.leave(i, true)
        if (v.ride.type === 'taxi') finishDetour(this.t, i, dest.id)
        Object.assign(p, { x, z, yaw: dest.road > z ? Math.PI : 0, stamp: this.now + 200 })
        t.party.feed(i, 'Arrived at ' + dest.name)
      }
      return
    }
    if (v.errand) {
      v.errand.lock = Math.max(0, v.errand.lock - dt * 1000)
      v.errand.time -= dt * 1000
      if (v.errand.time <= 0) {
        delete v.errand
        this.message(i, 'Out of time · try again')
      }
    }
    if (
      t.now - v.since < 280 ||
      v.menu ||
      v.session !== undefined ||
      v.result ||
      t.now - u.time > 410 ||
      p.ring ||
      (p.stumble ?? 0) > this.now
    ) {
      v.speed = 0
      return
    }
    v.yaw = angle(u.yaw)
    v.pitch = clamp(u.pitch, -1.25, 1.15)
    p.yaw = v.yaw
    p.pitch = v.pitch
    const { x, z } = v,
      right = u.steer + (p.sway || 0) * Math.abs(u.go),
      scale = (dt * 3.25 * speedFactor(p, t.now, u.sprint && !u.brake)) / Math.max(1, Math.hypot(u.go, right))
    const dx = (Math.sin(v.yaw) * u.go + Math.cos(v.yaw) * right) * scale
    const dz = (-Math.cos(v.yaw) * u.go + Math.sin(v.yaw) * right) * scale
    if (canStep(x + dx, z, v.place)) v.x += dx
    if (canStep(v.x, z + dz, v.place)) v.z += dz
    v.speed = dt > 0 ? Math.hypot(x - v.x, z - v.z) / dt : 0
  }
  tick(dt: number) {
    const t = this.t,
      { w, s } = t,
      c = w.city
    if (!c?.guests || w.step !== 'road' || w.raid || w.incident || w.jail) return
    for (const [i, p] of s.players.entries()) {
      const v = c.guests[i]
      if (!v || v.session === -1) continue
      if (!active(p) || (!p.online && !this.returning(i))) {
        this.leave(i, true)
        continue
      }
      this.walk(i, v, dt)
    }
    for (const a of [...(c.sessions ?? [])]) {
      if (a.stage === 'waiting') {
        a.remaining -= dt * 1000
        if (a.remaining <= 0) {
          this.dissolve(a)
          for (const i of a.members) this.message(i, 'Invite closed · start when you’re ready')
        }
        continue
      }
      const f = this.rounds.get(a.id)
      if (!f) {
        this.dissolve(a)
        continue
      }
      const last = f.elapsed
      f.elapsed = Math.min(f.duration, f.elapsed + dt * 1000)
      if (f.elapsed < 0) continue
      const m = context(t, f, a.place, a.members),
        game = games[f.kind]!
      const done = game.tick(f.data, m, (f.elapsed - Math.max(0, last)) / 1000)
      if (!done && f.elapsed < f.duration) continue
      const results = game.rank(f.data, m).filter((r) => m.people[r.i]?.active)
      this.dissolve(a)
      settle(t, a.place, f, results)
      if (w.raid) break
    }
  }
  view(s: RoomState, i: number): RoomState {
    const w = s.world,
      c = w?.city
    if (!w || !c || w.step !== 'road' || w.raid || w.incident || w.jail) return s
    const a = sessionFor(c, i)
    if (!a || a.stage !== 'playing') return s
    const f = this.rounds.get(a.id)
    if (!f) return s
    const projected: World = {
      ...w,
      sign: place(a.place).name,
      step: 'activity',
      stop: a.place,
      trip: a.place,
      since: this.now - f.elapsed - 4600,
      goal: this.now - f.elapsed,
      limit: this.now + f.duration - f.elapsed,
      festival: f,
    }
    return { ...s, world: projected }
  }
}
