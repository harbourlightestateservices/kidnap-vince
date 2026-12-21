import type { Street } from './street.ts'
import { intox } from '../shared/buzz.ts'
import { names, active } from '../shared/data.ts'
import { openBedrooms, sneak, useBedroom } from './bedrooms.ts'
import {
  arrestAge,
  local,
  angle,
  dist,
  toward,
  clamp,
  station,
  stopX,
  stops,
  rel,
  visible,
  pi,
  action,
  type Input,
  type Point,
} from '../shared/sim.ts'

import {
  axeCount,
  axeImpact,
  castDistance,
  dockZ,
  fallLimit,
  laserCountdown,
  laserSpawn,
  recipeLength,
  reelLength,
  snackMargin,
  species,
  targetHeight,
  voyage,
} from '../shared/activities.ts'

const durations = [0, 24, 75, 24, 60, 24, 80, 24, 60, 0]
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
    w.trip++
    w.stop = !this.s.full && w.trip === 2 ? 9 : w.trip
    w.sign = stops[w.stop]
    w.trackStart = 0
    w.goal = 0
    w.delay = 0
    w.parked = false
    for (const p of w.people)
      Object.assign(p, {
        inside: false,
        carry: -1,
        finish: 0,
        tag: '',
        energy: 0,
        until: 0,
        angle: 0,
        progress: 0,
        work: 0,
        tries: 0,
        extra: 0,
        firedAt: undefined,
        throws: undefined,
        pose: 'idle',
      })
  }
  arrive() {
    const w = this.w
    if (w.stop === 9) {
      this.street.step('house', 85000)
      openBedrooms(this)
      this.street.say('Shhh • wake your wife or baby and SWAT takes you away')
    } else {
      this.street.step('activity', w.stop % 2 ? 45000 : 90000)
      this.street.say('Parked • walk into ' + w.sign)
      if (w.stop % 2 === 0) {
        this.s.event = [3, 0, 1, 0, 0, 0, 2, 0, 4][w.stop]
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
      if (w.stop === 2) Object.assign(p, laserSpawn(x, i))
      else if (w.stop === 6 || w.stop === 8) {
        const t = station(w, i)
        p.x = w.stop === 6 ? x + (i - 2.5) * 0.92 : t.x
        p.z = w.stop === 6 ? dockZ : t.z
        p.yaw = pi
        p.pitch = w.stop === 6 ? -0.26 : -0.36
      } else if (w.stop === 4) {
        p.yaw = pi
        p.pitch = 0.2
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
      p.until = this.now + 350 + 520 * intox(p)
      p.tries++
      p.tag = 'Miss'
      const candidates = w.people
        .map((q, j) => ({ q, j }))
        .filter(
          ({ q, j }) =>
            i !== j &&
            active(this.s.players[j]) &&
            q.inside &&
            q.extra <= this.now &&
            dist(q, p) < 52 &&
            Math.abs(angle(toward(p, q) - p.yaw)) < Math.atan2(0.45, dist(p, q)) + 0.026 &&
            Math.abs(Math.tan(p.pitch) * dist(p, q) + 0.48) < 0.82 &&
            visible(p, q, x),
        )
      const hit = candidates.sort((a, b) => dist(a.q, p) - dist(b.q, p))[0]
      if (hit) {
        me.score++
        p.tag = 'Tagged ' + names[hit.j] + '  +1'
        hit.q.extra = this.now + 1400
        hit.q.tag = 'Tagged • shield on'
        hit.q.until = Math.max(hit.q.until, this.now + 650)
      }
      me.secondary = -p.tries
    }
    if (id === 'throw' && w.stop === 4 && p.tries < axeCount) {
      const { dx, height, forward, flight } = axeImpact(p, station(w, i).x)
      const landing = (this.now - w.goal) / 1000 + flight
      const dy = height - targetHeight(p.tries, landing)
      const radius = Math.hypot(dx, dy)
      const base = forward && radius < 1.04 ? 10 - 2 * Math.floor(radius / 0.208) : 0
      const points = base * (p.tries >= 6 ? 2 : 1)
      p.throws ??= []
      p.throws.push({ dx, dy, height, flight, landing, points })
      p.tries++
      p.firedAt = this.now
      p.until = this.now + (p.tries < 3 ? 1240 : 2900) + 1450 * intox(p)
      p.tag = ''
    }
    if (id === 'cast' && w.stop === 6 && !p.work && voyage(w, this.now).fishing) {
      if (-Math.cos(p.yaw) < 0.52) {
        p.tag = 'Face open water'
        return
      }
      p.tries++
      p.work = 1
      p.firedAt = this.now
      p.until = this.now + 1900 + this.game.pick(2200) + (me.status === 'Brain Freeze' ? 1400 : 0)
      p.angle = p.yaw
      p.extra = castDistance(p.pitch)
      p.progress = (p.extra < 7 ? 2 : p.extra < 12 ? 4 : 7) + this.game.pick(3)
      p.energy = 0.14
      p.tag = 'Watch the float'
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
      if (!bot) move()
      else {
        const target = w.people
          .filter(
            (q, j) =>
              j !== i &&
              active(this.s.players[j]) &&
              q.inside &&
              this.now >= q.extra &&
              visible(p, q, this.x),
          )
          .sort((a, b) => dist(p, a) - dist(p, b))[0]
        if (target) {
          const range = dist(target, p)
          p.yaw = toward(p, target) + Math.sin(i + t * 2.73) * (0.21 - 0.05 * skill)
          p.pitch = Math.atan2(-0.48, range)
          this.street.walk(p, range > 6 ? 0.57 : -0.2, 0.68 * Math.sin(t + i), dt)
          if (t > 0.7 && this.now - p.until > 760 - skill * 180) this.use(i, 'fire')
        } else {
          // Sweep the open aisles when opponents break line of sight.
          const side = p.x < this.x ? -1 : 1
          const flank = Math.abs(p.x - this.x) > 13 && Math.abs(p.z + 6.5) < 10
          this.street.approach(
            p,
            {
              x: this.x + (flank ? side * 15 : Math.sin(i + t * 0.5) * 6),
              z: flank ? (i % 2 ? 7 : -20) : -6.5 + 13 * Math.cos(t * 0.4 + i),
            },
            dt,
          )
        }
      }
    }
    if (w.stop === 4) {
      const hit = p.throws?.[p.work]
      if (hit && t >= hit.landing) {
        p.work++
        me.score += hit.points
        me.secondary -= Math.min(3, Math.hypot(hit.dx, hit.dy))
        p.tag = hit.points
          ? (Math.hypot(hit.dx, hit.dy) < 0.208 ? 'Bullseye +' : 'Ring +') + hit.points
          : 'Wide • follow the impact dot'
      }
    }
    if (w.stop === 4 && bot && p.tries < axeCount && t > 3 + p.tries * 5.8 + i * 0.21) {
      p.yaw = toward(p, { x: q.x, z: -8 }) + (0.096 - skill * 0.019) * Math.cos(i * 3.8 + p.tries * 2.2)
      p.pitch =
        0.23 + (targetHeight(p.tries, t + 0.45) - 1.65) / 10 + (0.085 - skill * 0.016) * Math.sin(i + t)
      this.use(i, 'throw')
    }
    if (w.stop === 6) {
      const boat = voyage(w, this.now)
      p.z = boat.z
      p.carry = boat.fishing ? 6 : -1
      if (!boat.fishing) {
        p.work = p.energy = 0
        p.tag = ''
        return
      }
      if (!p.work && bot && this.now > p.until + 440) {
        p.yaw = pi
        p.pitch = -0.36 + ((i + p.tries + skill) % 3) * 0.31
        this.use(i, 'cast')
      }
      if (p.work && this.now > p.until) {
        const reel = bot ? p.energy < 0.53 + Math.sin(t * 2 + i) * (0.41 - 0.08 * skill) : !!u.hold
        const pull = (0.39 + p.extra * 0.022 + 0.23 * Math.sin(t * 4)) * (1 + 0.64 * intox(p))
        p.energy = clamp(p.energy + dt * (reel ? pull * (boosted ? 0.75 : 1) : -0.64), 0, 1)
        if (reel) p.work += dt * (p.energy >= 0.3 && p.energy <= 0.78 ? 1 : 0.55)
        if (p.tag === 'Watch the float') p.tag = 'Bite • ' + species(p.extra)
        if (p.energy >= 1 || (!reel && this.now > p.until + 1900 && p.energy === 0)) {
          p.work = p.energy = 0
          p.tag = 'Slipped away • cast again'
          p.until = this.now + 410
        } else if (p.work >= 1 + reelLength(p.extra)) {
          me.score += p.progress
          me.secondary++
          p.tag = 'Landed ' + species(p.extra) + ' • +' + p.progress + ' kg'
          p.work = p.energy = 0
          p.until = this.now + 820
        }
      }
    }
    if (w.stop === 8) {
      if (p.finish) {
        if (this.now < p.until) return
        p.finish = 0
        p.extra = 1
        p.tag = 'Back on!'
      }
      const level = Math.min(2, Math.floor(t / 20))
      const force =
        (Math.sin(t * 1.76) + 0.58 * Math.sin(t * 3.27) + level * 0.14 * Math.cos(t * 5.3)) *
        (0.96 + level * 0.29 + t * 0.008)
      // A bot commits to each lean until its next reaction.
      if (bot && this.now >= p.until) {
        p.work = clamp(-force - p.energy * 1.13 + Math.sin(t * 1.27 + i) * (0.58 - skill * 0.064), -1, 1)
        p.until = this.now + 690 - 55 * skill + 11 * t + 150 * Math.sin(i * 3.51 + t * 0.84)
      }
      const lean = bot ? p.work : u.steer
      const grip = (bot ? Math.abs(p.energy) > 0.7 && Math.sin(t * 0.8 + i) > 0.6 : u.hold) && p.extra > 0
      p.extra = clamp(p.extra + dt * (grip ? -0.42 : u.hold ? 0 : 0.15), 0, 1)
      p.angle = force * (grip ? 0.35 : boosted ? 0.8 : 1) * (1 + 0.38 * intox(p))
      p.energy += dt * (p.angle + lean * 1.88 + p.energy * (grip ? -1.65 : 0.16))
      p.progress += dt
      me.score = Math.floor(p.progress * 10)
      me.secondary -= dt * Math.abs(p.energy)
      if (Math.abs(p.energy) > fallLimit) {
        p.finish = 1
        p.tries++
        p.until = this.now + 2600
        p.tag = 'Off the bull!'
        p.energy = p.angle = p.work = 0
      }
    }
  }
  after() {
    const w = this.w,
      s = this.s,
      due = this.now >= w.limit
    const done = (f: (i: number) => boolean) => s.players.every((a, i) => !active(a) || f(i))
    if (w.step === 'house') {
      if (due) for (let i = 0; i < 6; i++) if (active(s.players[i])) this.lose(i, 'Bedroom')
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
        if (w.stop === 2) p.stamp = w.goal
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
