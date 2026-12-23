import { detectionFactor } from '../shared/loadout.ts'
import { active, names, type RoomState } from '../shared/data.ts'
import { place, precinct } from '../shared/city.ts'
import { impaired } from '../shared/buzz.ts'
import { capacity, rideOf, vehicleOf } from '../shared/fleet.ts'
import { speedFactor } from '../shared/party.ts'
import { angle, boarder, clamp, dist, toward, type Point, type World } from '../shared/sim.ts'
import {
  breaker,
  cellDoor,
  contact,
  entryLane,
  hatch,
  intercom,
  patrols,
  passTo,
  posts,
  trays,
  sight,
  escapeDoor,
  inBeam,
  jailAction,
  jailAssist,
  jailFloor,
  keyRacks,
  pickupDriver,
  type JailState,
} from '../shared/jail.ts'
import type { Street } from './street.ts'

export class Jail {
  private outside: (Point & { seat: number; yaw: number; pitch: number })[] = []
  private paths: { points: Point[]; remaining: number }[] = []
  private looking = [0, 0]
  private lastTick = 0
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

  private pavement(i: number, pickup?: number) {
    const { w, now } = this.t
    const door = place(precinct)
    const x = pickup === undefined ? door.x : vehicleOf(w, w.people[pickup].seat).x
    Object.assign(w.people[i], {
      x: x + (i - 2.5) * 0.851,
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
      z: entryLane,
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
    floor.jail!.pickup = pickupDriver(this.t.w, this.t.s)
    for (const i of floor.jail!.members!) {
      const { phone, buzz, sway, boostUntil, stumble, ring } = this.t.w.people[i]
      Object.assign(floor.people[i], { phone, buzz, sway, boostUntil, stumble, ring })
    }
  }

  private release(j: JailState, success: boolean, message: string, pickup?: number) {
    const { w, s } = this.t,
      guests = w.city?.guests
    w.jailVisited = w.city?.outing ?? w.trip
    for (const i of j.members!) {
      if (guests?.[i]?.place === precinct) delete guests[i]
      this.pavement(i, pickup)
      this.t.party.feed(i, message)
    }
    if (success)
      for (const i of j.prisoners) {
        if (!active(s.players[i])) continue
        this.pavement(i, pickup)
        this.t.party.feed(i, pickup === undefined ? 'Free again · Central lockup' : 'Free again · Pickup bay')
      }
    if (pickup !== undefined) this.t.party.feed(pickup, message)
    this.resetPads(success ? [...j.members!, ...j.prisoners] : j.members)
    this.paths = []
    this.room = undefined
  }

  private divert(j: JailState, by: number, call: JailState['call'] = 'intercom') {
    const { now } = this.t
    const p = this.world.people[by]
    const target = call === 'pipes' ? cellDoor : call === 'bell' ? hatch : intercom
    p.gesture = { kind: call === 'intercom' ? 'radio' : 'knock', at: now, ...target }
    j.call = call
    j.caller = by
    j.radioUntil = now + 7000
    j.rearm = now + 9450
    if (call === 'pipes') j.knocked = true
    const act =
      call === 'pipes' ? ' rattled the pipes' : call === 'bell' ? ' rang for doughnuts' : ' paged the guards'
    this.announce(names[by] + act + ' • 7 seconds')
  }

  // The cell shares one pipe rattle. During the escape each captive gets
  // one chance to call everyone down low without steering another player.
  knock(i: number) {
    const { s, now } = this.t,
      w = this.world,
      j = w.jail
    if (
      !j ||
      (this.room && this.suspended) ||
      now >= j.deadline ||
      !j.prisoners.includes(i) ||
      !s.players[i].caught ||
      !s.players[i].online
    )
      return
    const assist = jailAssist(j, i)
    if (assist === 'pipes') this.divert(j, i, 'pipes')
    if (assist === 'duck') {
      ;(j.ducked ??= []).push(i)
      j.duckUntil = now + 3500
      this.announce(names[i] + ' called duck • low for 3.5s')
    }
  }

  input(i: number, use?: string) {
    // Stale lockup packets can arrive through the ordinary street handler
    // while a raid owns the controls. The projected world still says road.
    if (this.room && this.suspended) return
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
      case 'jailCap':
        j.cap = i
        p.gesture = { kind: 'pick', at: now, ...hatch }
        this.announce(names[i] + ' is on delivery • walk to fool the guards')
        break
      case 'jailBell':
        this.divert(j, i, 'bell')
        break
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
      case 'jailKey': {
        if (!j.dropped && j.cap !== i && now >= j.radioUntil) return
        const bluff = !j.dropped && j.cap === i && j.caller !== i && now < j.radioUntil
        if (bluff) {
          j.bluff = true
          j.radioUntil += 3000
          j.rearm += 3000
        }
        j.dropped = false
        j.carrier = i
        p.gesture = { kind: 'key', at: now, x: j.key.x, z: j.key.z }
        this.announce(
          names[i] + (j.opened ? ' is leading the escape' : bluff ? ' fooled them • +3s' : ' has the key'),
        )
        break
      }
      case 'jailPass': {
        const to = passTo(w, i, s)
        if (to < 0) return
        j.carrier = to
        p.gesture = { kind: 'key', at: now, x: w.people[to].x, z: w.people[to].z }
        this.announce(names[i] + ' passed the key to ' + names[to])
        break
      }
      case 'jailCut':
        p.gesture = { kind: 'switch', at: now, ...breaker }
        j.darkUntil = now + 8000
        this.announce('Backup lights • shorter beams for 8 seconds')
        break
      case 'jailOpen':
        p.gesture = { kind: 'unlock', at: now, ...cellDoor }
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
      case 'jailBay':
        // The driver can pull away between seeing the prompt and pressing it.
        if (j.pickup !== undefined && pickupDriver(this.t.w, s) === j.pickup)
          this.finish(j, true, [], j.pickup)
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
    // A single seeded draw rotates the watch and places the key. Rejoining
    // never rerolls a floor or consumes another draw from the night.
    const shift = game.pick(keyRacks.length * patrols[0].length)
    const j: JailState = (w.jail = {
      leader,
      members: this.room ? [leader] : undefined,
      pickup: this.room ? pickupDriver(this.t.w, s) : undefined,
      started: now,
      deadline: now + 55000,
      prisoners: s.players.flatMap((a, i) => (a.caught && !a.sentHome && !a.passed ? [i] : [])),
      guards: patrols.map((path, k) => {
        const index = (2 * k + w.trip + (w.city ? Math.floor(shift / keyRacks.length) : 0)) % path.length,
          next = (index + 1) % path.length
        return { ...path[index], yaw: toward(path[index], path[next]), next }
      }),
      radioBot: s.players.findIndex((a) => !a.online && !a.nick && active(a)),
      knocked: false,
      darkUntil: 0,
      dropped: false,
      openedAt: 0,
      exposure: w.people.map(() => 0),
      key: keyRacks[shift % keyRacks.length],
      carrier: -1,
      opened: false,
      radioUntil: 0,
      rearm: 0,
    })
    this.looking = [0, 0]
    this.lastTick = now
    if (!this.room)
      w.fleet!.forEach((v) => {
        v.speed = v.slide = 0
      })
    w.people.forEach((p, i) => {
      const captive = j.prisoners.indexOf(i)
      // Fill from the sightline through the lock. Even with one person
      // inside the first-person approach to the door shows who needs help.
      const x = captive < 0 ? 13.625 + ((i - leader + 6) % 6) * .95 : [24.2,23.2,22.2,25.2,21.2][captive]
      const z = captive < 0 ? entryLane : -146.3
      Object.assign(p, {
        seat: -1,
        kart: -1,
        inside: false,
        speed: 0,
        stamp: now,
        stance: undefined,
        lift: 0,
        jumpAt: undefined,
        yaw: captive < 0 ? -1.65 : toward({x,z},cellDoor),
        pitch: -0.12,
        x,
        z,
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
      const bell = j.call === 'bell'
      let to = diverted ? (bell ? trays[k] : posts[k]) : path[g.next!]
      if (!diverted && dist(g, to) < 0.05) {
        this.looking[k] = now + 720
        g.next = (g.next! + 1) % path.length
        to = path[g.next]
      }
      const wait = !diverted && now < this.looking[k]
      const gap = dist(g, to)
      const face =
        diverted && gap < 0.05
          ? bell
            ? Math.PI
            : toward(g, { x: 16, z: -140.55 })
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
    if (j.cap !== undefined && (!s.players[j.cap].online || (j.members && !j.members.includes(j.cap))))
      delete j.cap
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
      to = { x: 8.95, z: entryLane }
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
    const gathering = leader && dist(leader, escapeDoor(j, leader)) < 1.85
    if (j.duckUntil && now >= j.duckUntil) delete j.duckUntil
    const low = leader?.stance === 'crouch' || !!j.duckUntil
    j.prisoners.forEach((i, k) => {
      const p = w.people[i],
        trail = this.paths[k],
        path = trail.points
      p.speed = 0
      p.stance = low ? 'crouch' : undefined
      if (!leader) return
      const gap = dist(path.at(-1) ?? p, leader)
      if (gap > 0.01) {
        trail.remaining += gap
        path.push({ x: leader.x, z: leader.z })
      }
      if (now < j.openedAt + 350 + k * 130) return
      const spacing = (gathering ? 0.23 : low ? 0.52 : 0.76) * (k + 1)
      let budget = Math.min((low ? 4.05 : 5.1) * dt, trail.remaining - spacing)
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
    const elapsed = now - this.lastTick
    this.lastTick = now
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
        // Wall clocks may advance farther than the capped movement step.
        const ms = elapsed
        j.started += ms
        j.deadline += ms
        if (j.openedAt) j.openedAt += ms
        if (j.duckUntil) j.duckUntil += ms
        if (j.darkUntil) j.darkUntil += ms
        if (j.radioUntil) j.radioUntil += ms
        if (j.rearm) j.rearm += ms
        w.until += ms
        for (const p of w.people) if (p.gesture) p.gesture.at += ms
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
      // The private lockup has its own projected copies of the drivers.
      if (p.gesture && now - p.gesture.at > 1300) delete p.gesture
      const rescuer = active(s.players[i]) && (!j.members || j.members.includes(i))
      if (!rescuer && !(j.opened && j.prisoners.includes(i) && p.z > cellDoor.z)) return
      const visible = j.guards.some((g) => inBeam(g, p))
      const cover = (j.cap === i && p.speed <= 5.2) || (!rescuer && !!j.duckUntil)
      const rate =
        ((p.stance ? 50 : p.speed > 5.2 ? 115 : 86) + s.sus * 0.14) *
        detectionFactor(s, i) *
        (cover ? 0.3 : 1)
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

  private finish(j: JailState, success: boolean, seen: number[] = [], pickup?: number) {
    const { s, game, now } = this.t,
      w = this.world,
      elapsed = now - j.started
    const caught = seen.filter((i) => !j.prisoners.includes(i))
    delete w.jail
    if (success) {
      if (pickup !== undefined) game.creditMoment(pickup, 'rescue')
      for (const [i, player] of s.players.entries())
        if (active(player) && (!j.members || j.members.includes(i)) && !j.prisoners.includes(i))
          game.creditMoment(i, 'rescue')
      for (const i of j.prisoners) {
        const a = s.players[i],
          p = this.t.w.people[i]
        if (a.sentHome || a.passed) continue
        a.caught = ''
        game.creditMoment(i, 'freed')
        a.last = 'Rescued'
        p.tag = ''
        delete p.arrestedAt
        if (i === 5) this.t.w.join = true
      }
      s.fast = []
      s.fastMode = false
    }
    const message = success
      ? 'Rescued ' +
        j.prisoners.map((i) => names[i]).join(' & ') +
        (j.bluff ? ' • Doughnut bluff' : '') +
        (pickup !== undefined ? ' • ' + names[pickup] + ' pickup' : '')
      : caught.length
        ? 'Caught • ' + caught.map((i) => names[i]).join(' & ')
        : seen.length
          ? 'Prisoners spotted • lockdown'
          : now >= j.deadline
            ? 'Lockdown • rescue failed'
            : 'Rescue aborted'
    const sus = s.sus
    game.log(message, success ? 4 - (j.bluff ? 2 : 0) - (pickup !== undefined ? 2 : 0) : seen.length ? 12 : 2)
    const result = message + ' • +' + Math.round((s.sus - sus) * 100) / 100 + ' Sus'
    this.announce(result)
    if (j.members) {
      this.release(j, success, result, pickup)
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
