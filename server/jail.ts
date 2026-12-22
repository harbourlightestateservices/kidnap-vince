import { detectionFactor } from '../shared/loadout.ts'
import { active, names, type RoomState } from '../shared/data.ts'
import { place, precinct } from '../shared/city.ts'
import { impaired } from '../shared/buzz.ts'
import { capacity, rideOf } from '../shared/fleet.ts'
import { speedFactor } from '../shared/party.ts'
import { angle, boarder, clamp, dist, toward, type Point, type World } from '../shared/sim.ts'
import {
  cellDoor,
  contact,
  intercom,
  patrols,
  passTo,
  posts,
  sight,
  exitDoor,
  inBeam,
  jailAction,
  jailFloor,
  keyRacks,
  type JailState,
} from '../shared/jail.ts'
import type { Street } from './street.ts'

export class Jail {
  private outside: (Point & { seat: number; yaw: number; pitch: number })[] = []
  private paths: { points: Point[]; remaining: number }[] = []
  private looking = [0, 0]
  private room?: World
  constructor(private t: Street) {}

  private get world() {
    return this.room ?? this.t.w
  }

  private get suspended() {
    const w = this.t.w
    return w.step !== 'road' || !!w.incident || !!w.raid
  }

  // Only participants and the people already locked up see the private floor.
  // Everyone else keeps their ordinary projection, including other activities.
  view(s: RoomState, i: number): RoomState {
    const w = this.room,
      j = w?.jail
    if (!w || !j || this.suspended || (!j.members?.includes(i) && !j.prisoners.includes(i))) return s
    return { ...s, world: w }
  }

  control(i: number, use?: unknown) {
    const w = this.room,
      j = w?.jail
    if (!w || !j || !j.members?.includes(i) || this.suspended) return false
    const p = w.people[i],
      u = this.t.pads[i]
    // A release packet from the street may still carry the old driver's
    // camera yaw. It should not override the view of the intercom at entry.
    if (this.t.now >= p.stamp + 120 || u.go || u.steer) {
      p.yaw = u.yaw
      p.pitch = u.pitch
    }
    this.input(i, typeof use === 'string' ? use : undefined)
    return true
  }

  drop(i: number) {
    const j = this.room?.jail
    if (!j?.members?.includes(i)) return
    const guests = this.t.w.city?.guests
    if (guests?.[i]?.place === precinct) delete guests[i]
    j.members = j.members.filter((k) => i !== k)
    j.exposure[i] = 0
    this.support(j, 0)
  }

  private announce(message: string) {
    if (!this.room) {
      this.t.say(message)
      return
    }
    this.room.message = message
    this.room.until = this.t.now + 3600
  }

  private pavement(i: number) {
    const { w, now } = this.t
    const door = place(precinct)
    Object.assign(w.people[i], {
      x: door.x + (i - 2.5) * 0.851,
      z: door.road - 8.2,
      seat: -1,
      inside: false,
      stance: undefined,
      lift: 0,
      jumpAt: undefined,
      speed: 0,
      yaw: Math.PI,
      pitch: -0.09,
      stamp: now + 190,
    })
  }

  private admit(i: number) {
    const { w, s, now } = this.t,
      c = w.city,
      p = w.people[i],
      current = this.room?.jail
    if (
      !c ||
      !p ||
      !s.players[i]?.online ||
      impaired(p, now) ||
      p.ring ||
      p.stamp > now ||
      (p.stumble ?? 0) > now ||
      jailAction(w, i, s)?.id !== 'jailEnter' ||
      (current && now >= current.deadline)
    )
      return
    if (p.seat >= 0) this.t.leave(i)
    if (p.seat >= 0) {
      this.t.party.feed(i, 'No room to step out · move a few metres')
      return
    }
    this.pavement(i)
    // The marker keeps road locomotion and other visits away from this seat
    // while the rest of the convoy, traffic and venue clocks continue as usual.
    ;(c.guests ??= {})[i] = {
      place: precinct,
      x: 0,
      z: 0,
      yaw: 0,
      pitch: 0,
      speed: 0,
      since: now,
      session: -1,
    }
    if (!this.room || !current?.members) {
      this.room = {
        ...w,
        people: w.people.map((p) => ({ ...p })),
        van: { ...w.van },
        fleet: w.fleet?.map((v) => ({ ...v })),
      }
      this.enter(i)
      return
    }
    current.members.push(i)
    const actor = this.room.people[i]
    Object.assign(actor, {
      ...p,
      x: 13.625 + ((i - current.leader + 6) % 6) * 0.95,
      z: -135.1,
      seat: -1,
      kart: -1,
      inside: false,
      stamp: now,
      stance: undefined,
      lift: 0,
      jumpAt: undefined,
      yaw: -1.65,
      pitch: -0.12,
      speed: 0,
    })
    current.exposure[i] = 0
    this.resetPads([i])
    this.announce(names[i] + ' joined the rescue')
  }

  // The room owns positions, sightlines and guards. Calls and impairment
  // continue to come from the live road actor rather than a snapshot.
  private refresh() {
    const floor = this.room!
    for (const i of floor.jail!.members!) {
      const { phone, buzz, sway, boostUntil, stumble, ring } = this.t.w.people[i]
      Object.assign(floor.people[i], { phone, buzz, sway, boostUntil, stumble, ring })
    }
  }

  private release(j: JailState, success: boolean, message: string) {
    const { w, s } = this.t,
      guests = w.city?.guests
    w.jailVisited = w.city?.outing ?? w.trip
    for (const i of j.members!) {
      if (guests?.[i]?.place === precinct) delete guests[i]
      this.pavement(i)
      this.t.party.feed(i, message)
    }
    if (success)
      for (const i of j.prisoners) {
        if (!active(s.players[i])) continue
        this.pavement(i)
        this.t.party.feed(i, 'Free again · Central lockup')
      }
    this.resetPads(success ? [...j.members!, ...j.prisoners] : j.members)
    this.paths = []
    this.room = undefined
  }

  private divert(j: JailState, by: number, knock = false) {
    const { now } = this.t
    j.radioUntil = now + 7000
    j.rearm = now + 9450
    if (knock) j.knocked = true
    this.announce(names[by] + (knock ? ' rattled the pipes' : ' paged the guards') + ' • 7 seconds')
  }

  // Captives keep spectating. They can trigger one timed distraction as a group,
  // even in a six-human room where there is no NPC to take over.
  knock(i: number) {
    const { s, now } = this.t,
      w = this.world,
      j = w.jail
    if (
      !j ||
      (this.room && this.suspended) ||
      j.opened ||
      j.knocked ||
      j.rearm ||
      now >= j.deadline ||
      !j.prisoners.includes(i) ||
      !s.players[i].caught ||
      !s.players[i].online
    )
      return
    this.divert(j, i, true)
  }

  input(i: number, use?: string) {
    const { s, now } = this.t,
      w = this.world,
      p = w.people[i],
      j = w.jail
    if (this.t.w.city && !j?.members?.includes(i)) {
      if (use === 'jailEnter') this.admit(i)
      return
    }
    if (!use || !active(s.players[i]) || impaired(p, now) || now < p.stamp || now < (p.stumble || 0)) return
    if (j && use === 'crouch') {
      p.stance = p.stance ? undefined : 'crouch'
      return
    }
    if (jailAction(w, i, s)?.id !== use) return
    if (!j) return this.enter(i)
    if (now >= j.deadline) return
    switch (use) {
      case 'jailRadio':
        this.divert(j, i)
        break
      case 'jailCall':
        if (
          j.radioBot >= 0 &&
          !s.players[j.radioBot].online &&
          !s.players[j.radioBot].nick &&
          jailAction(w, j.radioBot, s)?.id === 'jailRadio'
        )
          this.divert(j, j.radioBot)
        break
      case 'jailKey':
        if (!j.dropped && now >= j.radioUntil) return
        j.dropped = false
        j.carrier = i
        this.announce(names[i] + (j.opened ? ' is leading the escape' : ' has the key'))
        break
      case 'jailPass': {
        const to = passTo(w, i, s)
        if (to < 0) return
        j.carrier = to
        this.announce(names[i] + ' passed the key to ' + names[to])
        break
      }
      case 'jailCut':
        j.darkUntil = now + 8000
        this.announce('Backup lights • shorter beams for 8 seconds')
        break
      case 'jailOpen':
        j.opened = true
        j.openedAt = now
        this.paths = j.prisoners.map((n) => {
          const threshold = { x: cellDoor.x, z: cellDoor.z + 0.65 }
          return {
            points: [cellDoor, threshold, { x: p.x, z: p.z }],
            remaining: dist(w.people[n], cellDoor) + 0.65 + dist(threshold, p),
          }
        })
        this.announce('Cell open • follow ' + names[i] + ' out')
        break
      case 'jailExit':
        this.finish(j, true)
        break
      case 'jailReturn':
        this.drop(i)
        this.pavement(i)
        this.resetPads([i])
        this.t.party.feed(i, names[j.leader] + ' is continuing the rescue')
        this.announce(names[i] + ' returned to the street')
        break
      case 'jailAbort':
        this.finish(j, false)
    }
  }

  private enter(leader: number) {
    const { s, now, game } = this.t,
      w = this.world
    this.outside = w.people.map((p, i) => ({
      seat: active(s.players[i]) ? p.seat : -1,
      x: p.x,
      z: p.z,
      yaw: p.yaw,
      pitch: p.pitch,
    }))
    w.jailVisited = w.city?.outing ?? w.trip
    const j: JailState = (w.jail = {
      leader,
      members: this.room ? [leader] : undefined,
      started: now,
      deadline: now + 55000,
      prisoners: s.players.flatMap((a, i) => (a.caught && !a.sentHome && !a.passed ? [i] : [])),
      guards: patrols.map((path, k) => {
        const index = (2 * k + w.trip) % path.length,
          next = (index + 1) % path.length
        return { ...path[index], yaw: toward(path[index], path[next]), next }
      }),
      radioBot: s.players.findIndex((a) => !a.online && !a.nick && active(a)),
      knocked: false,
      darkUntil: 0,
      dropped: false,
      openedAt: 0,
      exposure: w.people.map(() => 0),
      key: keyRacks[game.pick(keyRacks.length)],
      carrier: -1,
      opened: false,
      radioUntil: 0,
      rearm: 0,
    })
    this.looking = [0, 0]
    if (!this.room)
      w.fleet!.forEach((v) => {
        v.speed = v.slide = 0
      })
    w.people.forEach((p, i) => {
      const captive = j.prisoners.indexOf(i)
      Object.assign(p, {
        seat: -1,
        kart: -1,
        inside: false,
        speed: 0,
        stamp: now,
        stance: undefined,
        lift: 0,
        jumpAt: undefined,
        yaw: captive < 0 ? -1.65 : Math.PI,
        pitch: -0.12,
        x: captive < 0 ? 13.625 + ((i - leader + 6) % 6) * 0.95 : 21 + captive,
        z: captive < 0 ? -135.1 : -146.3,
      })
    })
    this.resetPads()
    if (!this.room) s.epoch++
    this.announce('One attempt • stay out of the beams')
  }

  private resetPads(members = this.room?.jail?.members) {
    for (const [i, pad] of this.t.pads.entries()) {
      if (members && !members.includes(i)) continue
      pad.go = pad.steer = 0
      pad.sprint = pad.hold = pad.brake = false
    }
  }

  private walk(i: number, dt: number) {
    const { s, now, pads } = this.t,
      w = this.world,
      p = w.people[i],
      u = pads[i]
    p.speed = 0
    if (!s.players[i].online || impaired(p, now) || now - u.time > 410) return
    const x = p.x,
      z = p.z,
      go = u.go,
      right = u.steer + Math.abs(go) * (p.sway || 0),
      step = (3.85 * dt * speedFactor(p, now, u.sprint && !u.brake)) / Math.max(1, Math.hypot(go, right)),
      dx = step * (Math.sin(p.yaw) * go + Math.cos(p.yaw) * right),
      dz = step * (-Math.cos(p.yaw) * go + Math.sin(p.yaw) * right)
    if (jailFloor(x + dx, z)) p.x += dx
    if (jailFloor(p.x, z + dz)) p.z += dz
    if (dt > 0) p.speed = Math.hypot(p.x - x, p.z - z) / dt
  }

  private patrol(j: JailState, dt: number) {
    const { now } = this.t
    if (now >= j.radioUntil) j.radioUntil = 0
    if (now >= j.rearm) j.rearm = 0
    j.guards.forEach((g, k) => {
      const path = patrols[k],
        diverted = !!j.radioUntil
      g.range = now < j.darkUntil ? 3.1 : sight
      let to = diverted ? posts[k] : path[g.next!]
      if (!diverted && dist(g, to) < 0.05) {
        this.looking[k] = now + 720
        g.next = (g.next! + 1) % path.length
        to = path[g.next]
      }
      const wait = !diverted && now < this.looking[k]
      const gap = dist(g, to)
      const face =
        diverted && gap < 0.05
          ? toward(g, { x: 16, z: -140.55 })
          : wait
            ? g.z < -142
              ? 0
              : Math.PI
            : toward(g, to)
      g.yaw += clamp(angle(face - g.yaw), -5.4 * dt, 5.4 * dt)
      const step =
        wait || gap < 0.05 || Math.abs(angle(face - g.yaw)) > 0.7
          ? 0
          : Math.min(gap, (diverted ? 2.25 : 1.38 + 0.12 * k) * dt)
      g.moving = step > 0
      if (step) {
        g.x += ((to.x - g.x) * step) / gap
        g.z += ((to.z - g.z) * step) / gap
      }
    })
  }

  private support(j: JailState, dt: number) {
    const { s } = this.t,
      w = this.world
    if (!s.players[j.leader].online || (j.members && !j.members.includes(j.leader))) {
      const next = s.players.findIndex(
        (a, i) => a.online && active(a) && (!j.members || j.members.includes(i)),
      )
      if (next >= 0) j.leader = next
    }
    if (j.carrier >= 0 && (!s.players[j.carrier].online || (j.members && !j.members.includes(j.carrier)))) {
      const p = w.people[j.carrier]
      j.key = { x: p.x, z: p.z }
      j.carrier = -1
      j.dropped = true
      this.announce('Key dropped • pick it up to take over')
    }
    // A stand-in can claim the previous helper during the rescue.
    j.radioBot = s.players.findIndex((a) => !a.online && !a.nick && active(a))
    if (j.radioBot < 0) return
    const p = w.people[j.radioBot],
      to = { x: 8.95, z: -135.2 }
    const gap = dist(p, to)
    p.yaw = toward(p, gap > 0.03 ? to : intercom)
    if (gap <= 0.03 || dt <= 0 || impaired(p, this.t.now)) return
    const d = Math.min(gap, dt * 3.55)
    p.x += d * Math.sin(p.yaw)
    p.z -= d * Math.cos(p.yaw)
    p.speed = d / dt
  }

  // Each captive retraces the carrier's footsteps. Distance along the trail
  // keeps the back of the line moving around corners, even on a tight turn.
  private escort(j: JailState, dt: number) {
    const { now } = this.t,
      w = this.world,
      leader = w.people[j.carrier]
    const gathering = leader && dist(leader, exitDoor) < 1.85
    j.prisoners.forEach((i, k) => {
      const p = w.people[i],
        trail = this.paths[k],
        path = trail.points
      p.speed = 0
      if (!leader) return
      const gap = dist(path.at(-1) ?? p, leader)
      if (gap > 0.01) {
        trail.remaining += gap
        path.push({ x: leader.x, z: leader.z })
      }
      if (now < j.openedAt + 350 + k * 130) return
      const spacing = (gathering ? 0.23 : 0.76) * (k + 1)
      let budget = Math.min(5.1 * dt, trail.remaining - spacing)
      while (budget > 0 && path.length) {
        const to = path[0],
          gap = dist(p, to),
          d = Math.min(gap, budget)
        p.yaw = toward(p, to)
        p.x += Math.sin(p.yaw) * d
        p.z -= Math.cos(p.yaw) * d
        p.speed += d / dt
        trail.remaining -= d
        budget -= d
        if (gap <= d) path.shift()
      }
    })
  }

  tick(dt: number) {
    const { s, now } = this.t,
      w = this.world,
      j = w.jail
    if (!j) return false
    const fullParty = !j.members
    if (j.members) {
      for (const i of [...j.members]) {
        if (!s.players[i].online || !active(s.players[i]) || this.t.w.city?.guests?.[i]?.session !== -1)
          this.drop(i)
      }
      if (!j.members.length) {
        this.finish(j, false)
        return false
      }
      if (this.suspended) {
        // A room-wide emergency may interrupt the rescue. Keep every local
        // timer, including an active diversion, frozen until the road resumes.
        const ms = dt * 1000
        j.started += ms
        j.deadline += ms
        if (j.openedAt) j.openedAt += ms
        if (j.darkUntil) j.darkUntil += ms
        if (j.radioUntil) j.radioUntil += ms
        if (j.rearm) j.rearm += ms
        this.looking = this.looking.map((n) => (n ? n + ms : 0))
        return false
      }
      this.refresh()
    }
    if (now >= j.deadline) {
      this.finish(j, false)
      return fullParty
    }

    this.patrol(j, dt)
    s.players.forEach((a, i) => {
      if (active(a) && (!j.members || j.members.includes(i))) this.walk(i, dt)
    })
    this.support(j, dt)
    if (j.opened) this.escort(j, dt)
    const seen: number[] = []
    w.people.forEach((p, i) => {
      const rescuer = active(s.players[i]) && (!j.members || j.members.includes(i))
      if (!rescuer && !(j.opened && j.prisoners.includes(i) && p.z > cellDoor.z)) return
      const visible = j.guards.some((g) => inBeam(g, p))
      const rate = ((p.stance ? 50 : p.speed > 5.2 ? 115 : 86) + s.sus * 0.14) * detectionFactor(s, i)
      j.exposure[i] = j.guards.some((g) => dist(g, p) < contact)
        ? 100
        : clamp(j.exposure[i] + dt * (visible ? rate : -70), 0, 100)
      if (j.exposure[i] >= 100) seen.push(i)
    })
    if (seen.length) {
      for (const i of seen)
        if (active(s.players[i])) {
          this.t.outing.lose(i, 'Jailbreak')
          const loot = this.t.w.loot.find((l) => l.who === i)
          if (loot) loot.who = -2
          this.t.w.people[i].held = -1
        }
      this.finish(j, false, seen)
    }
    return fullParty
  }

  private finish(j: JailState, success: boolean, seen: number[] = []) {
    const { s, game, now } = this.t,
      w = this.world,
      elapsed = now - j.started
    const caught = seen.filter((i) => !j.prisoners.includes(i))
    delete w.jail
    if (success) {
      for (const i of j.prisoners) {
        const a = s.players[i],
          p = this.t.w.people[i]
        if (a.sentHome || a.passed) continue
        a.caught = ''
        a.last = 'Rescued'
        p.tag = ''
        delete p.arrestedAt
        if (i === 5) this.t.w.join = true
      }
      s.fast = []
      s.fastMode = false
    }
    const message = success
      ? 'Rescued ' + j.prisoners.map((i) => names[i]).join(' & ')
      : caught.length
        ? 'Caught • ' + caught.map((i) => names[i]).join(' & ')
        : seen.length
          ? 'Prisoners spotted • lockdown'
          : now >= j.deadline
            ? 'Lockdown • rescue failed'
            : 'Rescue aborted'
    this.announce(message)
    game.log(message, success ? 4 : seen.length ? 12 : 2)
    if (j.members) {
      this.release(j, success, message)
      if (!game.live.length) game.recap()
      return
    }
    w.since += elapsed
    s.start += elapsed
    if (w.limit) w.limit += elapsed
    if (s.end) s.end += elapsed
    if (w.delay) w.delay += elapsed
    this.t.convoy.pause(elapsed)
    this.resetPads()
    s.epoch++
    if (!game.live.length) {
      game.recap()
      return
    }
    for (const [i, p] of w.people.entries()) {
      const live = active(s.players[i])
      Object.assign(p, {
        ...this.outside[i],
        seat: live ? this.outside[i].seat : -1,
        stance: undefined,
        speed: 0,
        stamp: now,
      })
    }
    // Promote a surviving passenger in each vehicle before seating released captives.
    const reserved = new Set(
      w.people.flatMap((p, i) =>
        active(s.players[i]) && !j.prisoners.includes(i) && p.seat < 0 && p.lastSeat !== undefined
          ? [p.lastSeat]
          : [],
      ),
    )
    const size = capacity[rideOf(w)]
    for (let n = 0; n < 6; n += size) {
      if (boarder(w, n) >= 0 || reserved.has(n)) continue
      const next = w.people.find((p) => p.seat > n && p.seat < n + size)
      if (next) next.seat = n
    }
    if (success)
      for (const i of j.prisoners) {
        w.people[i].seat = names.findIndex((_, n) => boarder(w, n) < 0 && !reserved.has(n))
      }
    w.takeover = false
    this.t.syncSeats()
  }
}
