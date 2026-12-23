import { refresh } from './rewards.ts'
import { departCity } from './city.ts'
import { eventByStop, isEvent } from '../shared/city.ts'
import type { Street } from './street.ts'
import { intox } from '../shared/buzz.ts'
import { names, active } from '../shared/data.ts'
import { chores } from '../shared/bedrooms.ts'
import { openBedrooms, sneak, useBedroom } from './bedrooms.ts'
import { releaseTarget, rivalTag, visitStation } from './tag.ts'
import { beamMode, floors, shieldDuration } from '../shared/signal.ts'
import { plantAxe, rivalThrow } from './axe.ts'
import { pinPatterns } from '../shared/timber.ts'
import { castLine, fish } from './fishing.ts'
import { rideBull } from './bull.ts'
import {
  arrestAge,
  local,
  dist,
  toward,
  clamp,
  station,
  stopX,
  stops,
  rel,
  pi,
  action,
  type Input,
  type Point,
} from '../shared/sim.ts'

import {
  axeCount,
  axeCorrection,
  facingBoard,
  axePitch,
  axePreview,
  targetZ,
  throwZ,
  dockZ,
  laserCountdown,
  laserCooldown,
  laserTrace,
  laserSpawn,
  recipeLength,
  snackMargin,
  voyage,
} from '../shared/activities.ts'

const durations = [0, 24, 75, 24, 60, 24, 80, 24, 60, 0]
import {scenarioDue,startPaint} from './paintball.ts'
export class Outing {
  constructor(public street: Street) {}
  get w() {
    return this.street.w
  }
  get s() {
    return this.street.s
  }
  get game() {
    return this.street.game
  }
  get now() {
    return this.street.now
  }
  get x() {
    return stopX(this.w.trip)
  }
  depart() {
    const w = this.w
    if (w.city) departCity(w)
    else {
      w.trip++
      w.stop = !this.s.full && w.trip === 2 ? 9 : w.trip
    }
    w.sign = stops[w.stop]
    w.trackStart = 0
    delete w.signal
    w.goal = 0
    w.delay = 0
    w.parked = false
    for (const p of w.people)
      Object.assign(p, {
        inside: false,
        carry: -1,
        finish: 0,
        circuit: undefined,
        tag: '',
        energy: 0,
        until: 0,
        angle: 0,
        progress: 0,
        work: 0,
        tries: 0,
        extra: 0,
        firedAt: undefined,
        beam: undefined,
        blaster: undefined,
        saddle: undefined,
        throws: undefined,
        axeStep: undefined,
        axePattern: undefined,
        line: undefined,
        tackle: undefined,
        pose: 'idle',
      })
  }
  arrive() {
    const w = this.w
    if (w.stop === 9) {
      if(scenarioDue(this.street,true))return startPaint(this.game)
      this.street.step('house', w.city ? 110000 : 85000)
      openBedrooms(this)
      this.street.say('Shhh • wake your wife or baby and SWAT takes you away')
    } else {
      this.street.step('activity', w.stop % 2 ? 45000 : 90000)
      if (w.stop === 2) w.signal = (this.game.seed >>> 0) % floors.length
      if (w.stop === 4) {
        const pattern = (this.game.seed >>> 0) % pinPatterns
        for (const p of w.people) p.axePattern = pattern
      }
      this.street.say('Parked • walk into ' + w.sign)
      if (isEvent(w.stop)) {
        this.s.event = eventByStop[w.stop]
        w.round++
        for (const p of this.s.players) p.score = p.secondary = 0
      }
    }
  }
  go(i: number, dt: number, to: Point) {
    const w = this.w,
      p = w.people[i],
      r = rel(w.van, p)
    if (p.seat >= 0) {
      if (this.street.wtime > 400 + i * 190) this.street.leave(i)
      return
    }
    if (p.z < -26.3 && r.x < 0 && Math.abs(r.z) < 3.2) {
      this.street.approach(p, local(w.van, -1.94, -3.6), dt)
      return
    }
    if (p.z < -26.3 && r.x < 1.64) {
      this.street.approach(p, local(w.van, 1.99, -3.65), dt)
      return
    }
    if (p.z < -23.1) {
      this.street.approach(p, { x: this.x, z: p.z < -26.7 ? -26.16 : -22.64 }, dt)
      return
    }
    if (dist(p, to) > 1.81) {
      this.street.approach(p, to, dt)
      return
    }
    p.yaw = toward(p, to)
    p.pitch = -0.32
    p.speed = 0
    const a = action(w, i, this.s)
    if (a?.id === 'order') this.use(i, a.id)
    else if (
      this.w.step === 'activity' &&
      this.w.stop % 2 &&
      this.w.stop !== 9 &&
      Math.abs(this.x - p.x) < 5.9
    )
      this.use(i, 'order')
  }
  use(i: number, id: string) {
    const w = this.w,
      p = w.people[i],
      me = this.s.players[i],
      x = this.x
    if (w.step === 'house') return useBedroom(this, i, id)
    if (w.step !== 'activity') return
    if (id === 'order' && !p.inside && !w.goal) {
      p.inside = true
      p.speed = 0
      p.stance = undefined
      p.jumpAt = undefined
      p.lift = 0
      const snack = w.stop % 2 === 1
      p.carry = snack || w.stop === 6 ? -1 : w.stop
      p.tag = snack ? 'At the counter' : 'Ready'
      if (w.stop === 2) Object.assign(p, laserSpawn(x, i), { blaster: undefined })
      else if (w.stop === 6 || w.stop === 8) {
        const t = station(w, i)
        if (w.stop === 6) {
          p.firedAt = this.now
          p.tackle = { lure: 'Bait' }
        }
        p.x = w.stop === 6 ? x + (i - 2.5) * 0.92 : t.x
        p.z = w.stop === 6 ? dockZ : t.z
        p.yaw = pi
        p.pitch = w.stop === 6 ? -0.26 : -0.36
      } else if (w.stop === 4) {
        // Check-in can be up to 2.72 m from the mark. Give every lane
        // the same distance and keep people clear of the neighbour's shot.
        p.x = station(w, i).x
        p.z = throwZ
        p.axeStep = undefined
        p.yaw = pi
        p.pitch = axePitch(1.65) - 0.035
      }
      this.street.say(me.id + ' • ' + p.tag)
      return
    }
    if (!w.goal || this.now < w.goal || !p.inside || this.now < p.until || this.now >= w.limit) return
    if (id === 'prepare' && w.stop % 2 && p.tries < recipeLength) {
      if (w.stop === 7) this.serve(i, p.extra === 0.5)
      else if (w.stop !== 1) this.serve(i, Math.abs(p.energy - p.extra) <= snackMargin(p, this.now))
    }
    if (id === 'fire' && w.stop === 2) {
      p.firedAt = this.now
      p.until = this.now + laserCooldown(p, beamMode(w, p, this.now))
      p.tries++
      const beam = (p.beam = laserTrace(w, this.s, i, this.now))
      if (beam.kind === 'hit' || beam.kind === 'drone') {
        me.score++
        p.work++
        p.progress++ // Consecutive hits change the readout only.
        if (beam.kind === 'hit') {
          const other = w.people[beam.target]
          other.extra = this.now + shieldDuration
          other.angle = toward(other, p) // Bearing at impact, never live opponent tracking.
          other.tag = 'Tagged by ' + names[i]
          other.until = Math.max(other.until, this.now + 650)
          p.tag = 'Tagged ' + names[beam.target] + '  +1'
        } else p.tag = 'Drone tagged  +1'
      } else {
        p.progress = 0
        p.tag = beam.kind === 'cover' ? 'Blocked by cover' : beam.kind === 'shield'
          ? names[beam.target] + ' is shielded' : beam.correction ? 'Aim ' + beam.correction : 'Miss'
      }
      me.secondary = -p.tries
    }
    if (id === 'throw' && w.stop === 4 && p.tries < axeCount) {
      if (!facingBoard(p.yaw)) return
      const shot = axePreview(p, station(w, i).x, (this.now - w.goal) / 1000)
      p.throws ??= []
      p.throws.push(shot)
      p.tries++
      p.firedAt = this.now
      p.until = this.now + (p.tries < 3 ? 1240 : 2900) + 1450 * intox(p)
      p.tag = ''
    }
    if (id === 'cast' && w.stop === 6 && !p.work && voyage(w, this.now).casting) {
      castLine(this.street, i)
    }
  }
  private ingredient(i: number) {
    const w = this.w,
      p = w.people[i]
    p.until = this.now + 850 + 1200 * intox(p)
    // Coffee fills from empty, chips turn gold on a moving dial, scoops start
    // opposite the cone. For the bakery the three stops are discrete baskets.
    if (w.stop === 7) {
      p.energy = 0.5
      p.extra = (p.extra + 0.5 + this.game.pick(2) * 0.5) % 1.5
    } else if (w.stop === 5) {
      p.extra = this.game.pick(2) ? 0.25 : 0.75
      p.energy = 1 - p.extra
    } else {
      p.extra = 0.38 + this.game.pick(41) / 100
      p.energy = 0
    }
  }
  private serve(i: number, ok: boolean) {
    const p = this.w.people[i]
    p.tries++
    if (ok) p.work++
    p.tag = ok ? 'Perfect' : ['', 'Overflow', '', 'Burnt', '', 'Dropped', '', 'Wrong bag'][this.w.stop]
    if (p.tries < recipeLength) this.ingredient(i)
    else p.carry = this.w.stop
  }
  private prepare(i: number, dt: number, bot: boolean, u: Input) {
    const w = this.w,
      p = w.people[i],
      wait = (this.now - p.until) / 1000
    if (p.tries >= recipeLength || wait < 0) return
    const speed = 1 + 0.54 * intox(p)
    const error = Math.sin(4 * i + p.tries * 2.4 + w.stop) * (0.19 - 0.04 * this.s.skill)
    const mark = p.extra + error
    if (w.stop === 1) {
      if (bot ? p.energy < mark : u.hold) {
        p.energy = Math.min(1, p.energy + speed * dt * (0.38 + p.tries * 0.039))
        if (p.energy >= 1) this.serve(i, false)
      } else if (p.energy > 0) this.serve(i, Math.abs(p.energy - p.extra) <= snackMargin(p, this.now))
    } else if (w.stop === 3) {
      p.energy = 0.5 - 0.5 * Math.cos(wait * speed * (1.75 + p.tries * 0.25))
      if (bot && p.energy >= mark) this.use(i, 'prepare')
    } else if (w.stop === 5) {
      const steer = bot ? Math.sign(mark - p.energy) : u.steer
      p.energy = clamp(p.energy + dt * (steer * 0.68 + Math.sin(wait * 5) * 0.16 * speed), 0, 1)
      if (bot && Math.abs(p.energy - mark) < 0.045) this.use(i, 'prepare')
    } else if (bot) {
      if (wait > 0.65 + i * 0.12) this.serve(i, Math.abs(error) < 0.15)
    } else if (Math.abs(u.steer) > 0.55) this.serve(i, p.extra === (u.steer < 0 ? 0 : 1))
  }
  private checkout() {
    const { w, s } = this
    let served = 0,
      good = 0
    for (const [i, p] of w.people.entries()) {
      if (!active(s.players[i]) || !p.inside) continue
      served++
      good += p.work
      if (w.stop === 5 && p.work < 3) s.players[i].status = 'Brain Freeze'
      if (p.work === recipeLength) p.boostUntil = Math.max(p.boostUntil || 0, this.now + 30000)
    }
    if(w.city){
      refresh(this.street,w.people.flatMap((p,i)=>active(s.players[i])&&p.inside?[{i,score:100*p.work/recipeLength,perfect:p.work===recipeLength,detail:p.work+'/'+recipeLength}]:[]))
      return
    }
    const delta = !served
      ? 0
      : good >= served * 3
        ? Math.max(-s.sus, good === served * recipeLength ? -15 : -8)
        : 4
    const result = served ? good + '/' + served * recipeLength + ' right' : 'Skipped the order'
    this.game.log(w.sign + ' • ' + result, delta)
    this.street.nextLeg()
    this.street.say(result + ' • ' + (delta > 0 ? '+' : '') + delta + ' Sus • Back to the ride')
  }
  lose(i: number, where: string) {
    const a = this.s.players[i]
    if (!a.caught) this.street.game.creditMoment(i, 'busted')
    a.caught = where
    a.last = 'Caught'
    if (!this.s.first) this.s.first = a.id
    this.w.people[i].tag = 'CAUGHT'
    this.w.people[i].arrestedAt = this.now
    this.street.say('CAUGHT • ' + a.id + ' • ' + where)
  }
  tick(i: number, dt: number, bot: boolean, u: Input) {
    const w = this.w,
      p = w.people[i],
      me = this.s.players[i],
      q = station(w, i),
      t = (this.now - w.goal) / 1000
    if (p.stamp > this.now && !p.inside) return
    if (w.stop % 2 === 1 && w.stop !== 9 && bot) q.x += (i - 2.5) * 1.3
    const move = (speed = 1) => {
      if (p.seat < 0) this.street.walk(p, u.go * speed, u.steer * speed, dt)
    }
    if (w.step === 'house') return sneak(this, i, dt, bot, u)
    if (!p.inside) {
      if (w.goal && bot) return
      if (bot) this.go(i, dt, q)
      else move()
      return
    }
    if (!w.goal || t < 0) return
    if (w.stop % 2) return this.prepare(i, dt, bot, u)
    const skill = this.s.skill,
      boosted = (p.boostUntil || 0) > this.now
    if (w.stop === 2) {
      visitStation(this.street, p)
      if (!bot) {
        releaseTarget(p)
        move()
        if(u.hold&&this.now>=p.until&&this.now>=(p.stumble||0))this.use(i,'fire')
      } else if (rivalTag(this.street, i, dt)) this.use(i, 'fire')
    }
    if (w.stop === 4) {
      const hit = p.throws?.[p.work]
      if (hit && t >= hit.landing) {
        p.work++
        me.score += hit.points
        const radius = hit.pin ?? Math.hypot(hit.dx, hit.dy, targetZ - (hit.endZ ?? targetZ))
        me.secondary -= Math.min(3, radius)
        const precision = hit.pin !== undefined ? 'Violet pin' : radius < 0.208 ? 'Bullseye' : ''
        p.tag = precision && hit.points
          ? precision + ' +' + hit.points + ' · ' + Math.round(radius * 100) + ' cm'
          : (hit.points ? 'Ring +' + hit.points : 'Miss') + ' · aim ' + axeCorrection(hit)
      }
      if (p.tries >= axeCount) {
        p.axeStep = undefined
        p.speed = 0
      } else if (bot) {
        if (rivalThrow(p, q.x, i, skill, t, dt)) this.use(i, 'throw')
      } else if (t >= 0.4) plantAxe(p, q.x, u.go, u.steer, dt)
    }
    if (w.stop === 6) fish(this.street, i, dt, bot, u, boosted)
    if (w.stop === 8) rideBull(this.street, i, dt, bot, u)
  }
  after() {
    const w = this.w,
      s = this.s,
      due = this.now >= w.limit
    const done = (f: (i: number) => boolean) => s.players.every((a, i) => !active(a) || f(i))
    if (w.step === 'house') {
      if (due) for (let i = 0; i < 6; i++) if (active(s.players[i])) {
        this.lose(i, 'Bedroom')
        const r = w.bedrooms?.[i], task = r?.tasks[r.done]
        s.players[i].last = 'Out of time · ' + (task ? chores[task.kind].title : 'Get into bed')
      }
      if (!this.game.live.length && !w.people.some((p) => arrestAge(p, this.now) >= 0)) this.game.morning()
      return
    }
    if (!w.goal) {
      if (!due && !done((i) => w.people[i].inside)) return
      if (done((i) => !w.people[i].inside)) {
        this.street.nextLeg()
        this.street.say('Check-in closed • back to the ride')
        return
      }
      w.goal = this.now + (w.stop === 2 ? laserCountdown : 0)
      s.end = w.limit = w.goal + durations[w.stop] * 1000
      for (const [i, p] of w.people.entries()) {
        if (!p.inside || !active(s.players[i])) continue
        p.work = p.progress = p.tries = p.energy = p.until = p.angle = 0
        p.extra = w.stop === 8 ? 1 : 0
        // Check-in has its own debounce. It must not consume the first
        // throw or tag when the last entrant is the one to open the round.
        if (w.stop === 2 || w.stop === 4) p.stamp = w.goal
        p.tag = ''
        if (w.stop % 2) this.ingredient(i)
        else this.street.buzz.contest(i)
      }
      this.street.say((w.stop === 2 ? 'Ready' : w.stop === 6 ? 'All aboard' : 'Go') + ' • ' + w.sign)
      return
    }
    if (w.stop % 2) {
      if (due || done((i) => !w.people[i].inside || w.people[i].tries >= recipeLength)) this.checkout()
      return
    }
    if (w.stop === 4 && !done((i) => !w.people[i].inside || w.people[i].work === w.people[i].tries)) return
    if (
      due ||
      (w.stop === 4 &&
        done(
          (i) =>
            !w.people[i].inside ||
            (w.people[i].tries >= axeCount && this.now - (w.people[i].firedAt || 0) >= 950),
        ))
    ) {
      if (w.stop === 6)
        for (const player of s.players) if (player.status === 'Brain Freeze') player.status = ''
      if (w.stop === 4) {
        // A skipped axe costs as much as missing the whole board. Exact ties
        // favour the player who actually released the axe.
        for (const [i, p] of w.people.entries())
          if (p.inside) s.players[i].secondary -= (axeCount - p.tries) * 3
      }
      const ranked = this.game
        .shuffle(this.game.live.filter((a) => w.people[names.indexOf(a.id)].inside))
        .sort(
          (a, b) =>
            b.score - a.score ||
            b.secondary - a.secondary ||
            (w.stop === 4 ? w.people[names.indexOf(b.id)].tries - w.people[names.indexOf(a.id)].tries : 0),
        )
      s.order = ranked.map((a) => a.id)
      ranked.forEach((p, i) => {
        p.total += ranked.length - i
        p.history.push(p.score)
      })
      for (const p of w.people) p.carry = -1
      this.street.step('places', 4700)
    }
  }
}
