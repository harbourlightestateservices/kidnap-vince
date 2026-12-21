import { detectionFactor } from '../shared/loadout.ts'
import { active, names } from '../shared/data.ts'
import { impaired } from '../shared/buzz.ts'
import { capacity, rideOf } from '../shared/fleet.ts'
import { speedFactor } from '../shared/party.ts'
import { boarder, clamp, dist, toward, type Point } from '../shared/sim.ts'
import {
  cellDoor,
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
  private paths: Point[][] = []
  constructor(private t: Street) {}

  input(i: number, use?: string) {
    const { w, s, now } = this.t,
      p = w.people[i],
      j = w.jail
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
        j.radioUntil = now + 7000
        j.rearm = now + 9450
        this.t.say(names[i] + ' paged the guards • 7 seconds')
        break
      case 'jailKey':
        if (now >= j.radioUntil) return
        j.carrier = i
        this.t.say(names[i] + ' has the key')
        break
      case 'jailOpen':
        j.opened = true
        this.paths = j.prisoners.map(() => [cellDoor, { x: cellDoor.x, z: cellDoor.z + 0.65 }])
        this.t.say('Cell open • follow ' + names[i] + ' out')
        break
      case 'jailExit':
        this.finish(j, true)
        break
      case 'jailAbort':
        this.finish(j, false)
    }
  }

  private enter(leader: number) {
    const { w, s, now, game } = this.t
    this.outside = w.people.map((p, i) => ({
      seat: active(s.players[i]) ? p.seat : -1,
      x: p.x,
      z: p.z,
      yaw: p.yaw,
      pitch: p.pitch,
    }))
    w.jailVisited = w.trip
    const j: JailState = (w.jail = {
      leader,
      started: now,
      deadline: now + 55000,
      prisoners: s.players.flatMap((a, i) => (a.caught && !a.sentHome && !a.passed ? [i] : [])),
      guards: [
        { x: 11, z: -142, yaw: 0 },
        { x: 19, z: -142, yaw: 0 },
      ],
      exposure: w.people.map(() => 0),
      key: keyRacks[game.pick(keyRacks.length)],
      carrier: -1,
      opened: false,
      radioUntil: 0,
      rearm: 0,
    })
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
        z: captive < 0 ? -135.6 : -146.3,
      })
    })
    this.resetPads()
    s.epoch++
    this.t.say('One attempt • stay out of the beams')
  }

  private resetPads() {
    for (const pad of this.t.pads) {
      pad.go = pad.steer = 0
      pad.hold = pad.brake = false
    }
  }

  private walk(i: number, dt: number) {
    const { s, w, now, pads } = this.t,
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

  // Each captive retraces the carrier's actual route through the aisles. No shortcuts through lockers.
  private escort(j: JailState, dt: number) {
    const { people } = this.t.w,
      leader = people[j.carrier]
    j.prisoners.forEach((i, k) => {
      const p = people[i],
        path = this.paths[k],
        last = path.at(-1)
      if (!last || dist(last, leader) > 0.16) path.push({ x: leader.x, z: leader.z })
      let budget = 4.55 * dt
      const follow = k ? people[j.prisoners[k - 1]] : leader
      const spacing = dist(leader, exitDoor) < 1.85 ? 0.24 : 0.77
      p.speed = 0
      while (budget > 0 && path.length && dist(p, follow) > spacing) {
        const to = path[0],
          gap = dist(p, to),
          d = Math.min(gap, budget)
        p.yaw = toward(p, to)
        p.x += Math.sin(p.yaw) * d
        p.z -= Math.cos(p.yaw) * d
        p.speed += d / dt
        budget -= d
        if (gap <= d) path.shift()
      }
    })
  }

  tick(dt: number) {
    const { w, s, now } = this.t,
      j = w.jail
    if (!j) return false
    if (now >= j.deadline) {
      this.finish(j, false)
      return true
    }

    if (now >= j.radioUntil) j.radioUntil = 0
    if (now >= j.rearm) j.rearm = 0
    const age = (now - j.started) / 1000
    const [desk, block] = j.guards
    desk.x = 11.5 + 1.65 * Math.sin(age * 1.2)
    desk.yaw = j.radioUntil ? 1.95 : -0.43 + 1.14 * Math.sin(age * 1.3)
    block.x = 19.6 + 1.2 * Math.sin(age * 1.35)
    block.yaw = j.radioUntil ? -2.38 : 1.03 + 1.75 * Math.sin(age * 1.1 + 1.2)

    s.players.forEach((a, i) => {
      if (active(a)) this.walk(i, dt)
    })
    if (j.opened) this.escort(j, dt)
    const seen: number[] = []
    w.people.forEach((p, i) => {
      if (!active(s.players[i]) && !(j.opened && j.prisoners.includes(i) && p.z > cellDoor.z)) return
      const visible = j.guards.some((g) => inBeam(g, p))
      if (visible) seen.push(i)
      const rate = ((p.stance ? 50 : 86) + s.sus * 0.14) * detectionFactor(s, i)
      j.exposure[i] = clamp(j.exposure[i] + dt * (visible ? rate : -70), 0, 100)
    })
    if (j.exposure.some((e) => e >= 100)) {
      for (const i of seen)
        if (active(s.players[i])) {
          this.t.outing.lose(i, 'Jailbreak')
          const loot = w.loot.find((l) => l.who === i)
          if (loot) loot.who = -2
          w.people[i].held = -1
        }
      this.finish(j, false, seen)
    }
    return true
  }

  private finish(j: JailState, success: boolean, seen: number[] = []) {
    const { w, s, game, now } = this.t,
      elapsed = now - j.started
    const caught = seen.filter((i) => !j.prisoners.includes(i))
    delete w.jail
    if (success) {
      for (const i of j.prisoners) {
        const a = s.players[i],
          p = w.people[i]
        a.caught = ''
        a.last = 'Rescued'
        p.tag = ''
        delete p.arrestedAt
        if (i === 5) w.join = true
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
    this.t.say(message)
    game.log(message, success ? 4 : seen.length ? 12 : 2)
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
