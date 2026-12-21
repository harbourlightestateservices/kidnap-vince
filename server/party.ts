import { insideCover } from '../shared/raid.ts'
import { active, names, props } from '../shared/data.ts'
import { angle, canWalk, clamp, dist, local, toward, stopX, type Driver, type Point } from '../shared/sim.ts'
import { family, itemEffects } from '../shared/party.ts'
import type { Street } from './street.ts'
export class Party {
  constructor(public t: Street) {}
  get w() {
    return this.t.w
  }
  get now() {
    return this.t.now
  }
  begin(arrived = false) {
    const w = this.w,
      v = w.people[5]
    w.chase = {
      start: this.now,
      deadline: this.now + 65000,
      immune: 0,
      holder: -1,
      grip: 0,
      lastTap: -500,
      lastTry: this.now,
    }
    // Both sides begin on the plaza, in sight of each other.
    const start = [
      [3.1, 2.7],
      [5.96, 3.3],
      [2.3, 4.4],
      [4, 5.6],
      [6.1, 5.8],
      [4.42, -4.94],
    ]
    if (!arrived)
      w.people.forEach((p, i) => {
        ;[p.x, p.z] = start[i]
        p.yaw = toward(p, i === 5 ? w.people[0] : { x: 4.42, z: -4.94 })
        p.pitch = -0.115
      })
    v.escapes = 0
    v.charges = 0
    this.scatter()
  }
  scatter() {
    const w = this.w
    w.loot = w.loot.filter((l) => l.who >= 0 || l.who === -2 || (!l.ground && l.who === -1))
    const x = stopX(w.trip)
    const points =
      w.step === 'meet'
        ? [
            [2.9, -3.17],
            [5.91, -0.54],
            [3.91, 6.75],
            [-2.5, -1.65],
          ]
        : [
            [x - 3.85, -26.85],
            [x + 3.18, -26.65],
            [x + 1.8, -21.65],
            [x - 1.63, -21.25],
          ]
    points.forEach(([x, z], i) => {
      const id =
        w.step === 'meet'
          ? [30, 31, 32, 28][i]
          : i === 0
            ? 30 + this.t.game.pick(5)
            : i === 1
              ? this.t.game.pick(30)
              : i === 2
                ? 32
                : [31, 28, 23, 12, 7, 34][this.t.game.pick(6)]
      w.loot.push({ x, z, id, who: -1, ground: true })
    })
  }
  bonus(p: Driver, seconds: number) {
    p.boostUntil = Math.max(p.boostUntil || 0, this.now + seconds * 1000)
  }
  mask(p: Driver, seconds: number) {
    p.hiddenUntil = Math.max(p.hiddenUntil || 0, this.now + seconds * 1000)
  }
  feed(i: number, text: string) {
    const p = this.w.people[i]
    p.flair = text
    p.flairUntil = this.now + 3400
  }
  shove(i: number, range: number, power: number) {
    const w = this.w,
      p = w.people[i]
    let victim = -1
    for (let j = 0; j < 6; j++) {
      const q = w.people[j]
      if (
        i === j ||
        !active(this.t.s.players[j]) ||
        q.seat >= 0 ||
        q.kart >= 0 ||
        q.inside ||
        w.raid?.hiding?.[j]?.inside ||
        dist(q, p) > range ||
        Math.abs(angle(toward(p, q) - p.yaw)) > 0.78
      )
        continue
      if (victim < 0 || dist(p, q) < dist(p, w.people[victim])) victim = j
    }
    if (victim === -1) return
    const q = w.people[victim]
    for (let k = 0; k < 8; k++) {
      const to = local({ ...q, yaw: p.yaw }, 0, -power / 8)
      if (!canWalk(to, w.van, w) || insideCover(w, to)) break
      Object.assign(q, to)
    }
    q.stumble = this.now + 480
    this.feed(victim, names[i] + ' bumped you!')
    if (w.step === 'meet' && w.chase?.holder === victim && i === 5) this.escape()
  }
  effect(i: number, id: number, ms = 1600) {
    const p = this.w.people[i]
    const { x, z } = local(p, 0, -0.85)
    ;(this.w.effects ??= []).push({ x, z, id, owner: i, start: this.now, end: this.now + ms })
  }
  consume(i: number) {
    const p = this.w.people[i],
      id = p.held,
      pl = this.t.s.players[i]
    if (id < 0 || this.now < (p.itemAt || 0)) return
    const l = this.w.loot.find((l) => l.who === i && l.id === id)
    if (!l) return
    if (family(id) === 'push' && (p.seat >= 0 || p.kart >= 0 || p.inside))
      return this.feed(i, 'Use on foot near a rival')
    p.itemAt = this.now + 620
    p.held = -1
    l.who = -3
    this.effect(i, id, id === 28 ? 7000 : family(id) === 'decoy' ? 6000 : 1800)
    let sus = 0
    const party = this.w.people.filter((_, k) => active(this.t.s.players[k]))
    switch (family(id)) {
      case 'beer':
      case 'party':
        for (const q of party) this.bonus(q, id === 30 ? 14 : 10)
        if (id === 30) p.wobbleUntil = this.now + 12000
        sus = id === 30 ? 6 : 4
        break
      case 'shroom':
        this.bonus(p, 16)
        this.mask(p, 8)
        p.veilUntil = this.now + 16000
        sus = 4
        break
      case 'hide':
        this.mask(p, 12)
        if ((pl.concealment || 0) < 3) pl.concealment = (pl.concealment || 0) + 1
        sus = -3
        break
      case 'decoy':
        this.mask(p, 8)
        if (this.w.raid) this.w.raid.exposure[i] = 0
        sus = 3
        break
      case 'water':
        pl.status = ''
        p.wobbleUntil = p.veilUntil = 0
        pl.noise = Math.max(0, pl.noise - 30)
        sus = -4
        break
      case 'scout':
        sus = -8
        for (const q of party) q.noisyUntil = 0
        break
      case 'push':
        if (p.seat < 0 && p.kart < 0) this.shove(i, 3.55, 2.15)
        p.punchAt = this.now
        sus = 2
        break
      case 'fog':
        for (const q of party) if (dist(p, q) < 8) this.mask(q, 7)
        break
      default:
        this.bonus(p, 18)
    }
    if (sus > 0) p.noisyUntil = this.now + 1900
    this.t.game.log(names[i] + ' · ' + props[id], sus)
    this.t.say(names[i] + ' · ' + itemEffects[id] + (sus ? ' · ' + (sus > 0 ? '+' : '') + sus + ' Sus' : ''))
  }
  input(i: number, use: string) {
    const w = this.w,
      p = w.people[i],
      c = w.step === 'meet' ? w.chase : undefined
    if (['places', 'prizes', 'morning'].includes(w.step) || w.zone === 3) return true
    if (use === 'stash') {
      if (p.seat >= 0 && p.held < 0) {
        const l = w.loot.find((l) => l.who === -2)
        if (l) {
          p.held = l.id
          l.who = i
          this.feed(i, 'Took ' + props[l.id])
        }
      }
      return true
    }
    if (use === 'item') {
      this.consume(i)
      return true
    }
    if (use === 'burst') {
      if (i === 5 && p.charges && this.now >= (p.burstAt || 0)) {
        p.charges--
        p.burstAt = this.now + 10000
        this.bonus(p, 10)
        this.mask(p, 6)
        this.feed(i, 'Groom rush · speed & cover')
      }
      return true
    }
    if (p.seat >= 0 || p.kart >= 0 || (p.inside && w.step === 'activity' && w.stop !== 2)) return false
    if (use === 'crouch' || use === 'prone') {
      if (!p.lift) p.stance = p.stance === use ? undefined : use
      return true
    }
    if (use === 'jump') {
      if (this.now - (p.jumpAt ?? -1000) >= 820) {
        p.jumpAt = this.now
        p.stance = undefined
        p.noisyUntil = this.now + 1200
      }
      return true
    }
    if (use === 'punch') {
      if (this.now - (p.punchAt ?? -1000) >= 780) {
        p.punchAt = this.now
        p.noisyUntil = this.now + 2400
        this.t.game.log('Roughhousing', 3)
        this.shove(i, 1.88, 1.08)
      }
      return true
    }
    if (use === 'drop' && p.held >= 0) {
      const l = w.loot.find((l) => l.who === i)
      if (l) {
        const point = local(p, 0, -1.15)
        Object.assign(l, canWalk(point, w.van, w) ? point : { x: p.x, z: p.z }, { who: -1, ground: true })
        p.held = -1
      }
      return true
    }
    if (c && use === 'struggle' && i === 5 && c.holder >= 0 && this.now - c.lastTap >= 145) {
      c.lastTap = this.now
      c.grip -= 0.113 + 0.007 * Math.min(6, p.escapes || 0)
      if (c.grip <= 0) this.escape()
      return true
    }
    return false
  }
  grab(i: number) {
    const c = this.w.chase
    if (!c || i === 5 || c.holder !== -1 || this.now < c.immune) return
    const p = this.w.people[i],
      v = this.w.people[5]
    for (const u of [0.25, 0.5, 0.75]) {
      if (!canWalk({ x: v.x + (p.x - v.x) * u, z: v.z + (p.z - v.z) * u }, this.w.van, this.w)) return
    }
    c.holder = i
    c.grip = 0.36
    c.lastTry = this.now
    p.stance = v.stance = undefined
    this.t.say(names[i] + ' grabbed Vince! Hold on!')
  }
  escape() {
    const w = this.w,
      c = w.chase!,
      v = w.people[5]
    c.holder = -1
    c.immune = this.now + 2000
    c.grip = 0
    c.lastTry = this.now
    v.escapes = (v.escapes || 0) + 1
    v.charges = (v.charges || 0) + 1
    this.bonus(v, 2)
    for (const p of w.people.slice(0, 5)) p.visibility = (p.visibility || 0) + 1
    this.t.game.log('Vince escaped', 5)
    this.t.say('Vince got away! +1 rush · crew visibility +1 · +5 Sus')
  }
  end(won: boolean) {
    const w = this.w
    w.chase = undefined
    w.join = true
    w.warning = 'banner'
    this.t.step('meet', 65000)
    this.t.say(won ? 'Got him! Get everyone aboard.' : 'Time’s up! Vince wins the chase and joins the ride.')
    for (const p of w.people) {
      p.speed = 0
      p.stamp = this.now + 230
      p.stance = undefined
    }
  }
  movement(dt: number) {
    for (const p of this.w.people) {
      if (p.jumpAt !== undefined) {
        const u = clamp((this.now - p.jumpAt) / 660, 0, 1)
        p.lift = 2.36 * u * (1 - u)
      }
      p.sway = (p.wobbleUntil || 0) > this.now ? Math.sin(this.now * 0.004) * 0.21 : 0
    }
  }
  tick(dt: number) {
    const w = this.w,
      c = w.chase!,
      v = w.people[5],
      s = this.t.s,
      age = this.now - c.start
    if (!active(s.players[5]) || !s.players.slice(0, 5).some(active)) {
      this.end(false)
      return
    }
    if (this.now >= c.deadline) {
      this.escape()
      this.end(false)
      return
    }
    const humanCrew = s.players.slice(0, 5).some((p) => p.online && active(p))
    const botStart = humanCrew ? 9500 : 2200
    const elapsed = this.now - c.lastTry
    if (c.holder < 0 && elapsed > 14000) this.escape()
    const helpers: number[] = []
    for (let i = 0; i < 6; i++) {
      const p = w.people[i],
        a = s.players[i],
        pad = this.t.pads[i],
        fresh = this.now - pad.time < 410
      if (!active(a) || this.now < (p.stumble || 0)) continue
      if (i === 5 && c.holder >= 0) {
        p.speed = 0
        if (!a.online && elapsed < 2100) c.grip -= dt * (0.061 + s.skill * 0.018)
        continue
      }
      if (i !== 5 && c.holder === i) {
        p.speed = 0
        continue
      }
      const before = { x: p.x, z: p.z }
      if (a.online) {
        this.t.walk(p, fresh ? pad.go : 0, fresh ? pad.steer : 0, dt)
        if (
          i !== 5 &&
          fresh &&
          pad.hold &&
          dist(p, v) < 2.13 &&
          Math.abs(angle(toward(p, v) - p.yaw)) < 0.86
        ) {
          if (c.holder < 0) this.grab(i)
          else helpers.push(i)
        }
      } else if (i === 5) {
        // A looping run with cutbacks gives the crew room to intercept.
        const t = age / 1000,
          q = { x: 4.1 + 1.89 * Math.sin(0.84 * t), z: -1.9 - 5.5 * Math.cos(0.53 * t) }
        if (age < 2250) p.yaw = toward(p, w.people[0])
        else if (dist(p, q) > 0.5) {
          p.yaw = toward(p, q)
          this.t.walk(p, 0.67 + s.skill * 0.07, 0, dt)
        } else p.speed = 0
      } else if (age > botStart - 1600 + i * 520) {
        if (p.x < 1.52 && p.z > -3.4 && p.z < 3.4) this.t.approach(p, { x: p.x, z: 3.66 }, dt)
        else if (p.x < 1.55) this.t.approach(p, { x: 2, z: p.z }, dt)
        else if (dist(p, v) > 1.3) this.t.approach(p, v, dt)
        else if (age > botStart + i * 520) {
          p.yaw = toward(p, v)
          p.speed = 0
          if (c.holder < 0) {
            if (!humanCrew) this.grab(i)
          } else helpers.push(i)
        }
      }
      if (p.x > 6.92 || p.x < -5.32 || p.z < -12.6 || p.z > 9.8) Object.assign(p, before)
    }
    if (c.holder < 0) return
    const h = c.holder,
      a = s.players[h],
      p = w.people[h],
      pad = this.t.pads[h]
    if (!active(a)) {
      c.holder = -1
      return
    }
    const gap = dist(p, v)
    p.yaw = toward(p, v)
    v.yaw = toward(v, p)
    const move = clamp(gap - 1.04, -dt * 3, dt * 3)
    const next = local(p, 0, -move)
    if (canWalk(next, w.van, w)) Object.assign(p, next)
    const firm = !a.online || (this.now - pad.time < 410 && pad.hold)
    c.grip += dt * (firm ? 0.226 + Math.min(2, helpers.length) * 0.105 : -0.55)
    if (c.grip <= 0 || dist(p, v) > 2.9) this.escape()
    else if (c.grip >= 1) this.end(true)
  }
}
