import { vinceRoute } from '../shared/hunt.ts'
import {place} from '../shared/city.ts'
import { conceal } from '../shared/loadout.ts'
import { insideCover } from '../shared/raid.ts'
import { active, names, props } from '../shared/data.ts'
import { angle, canWalk, clamp, dist, local, toward, stopX, type Driver, type Point } from '../shared/sim.ts'
import { propsById,effectMs } from '../shared/propRules.ts'
import { credit } from './rewards.ts'
import { combined, pairWindow, pairsWith } from '../shared/item-pairs.ts'
import { decoyLanding } from './raidSearch.ts'
import type { Street } from './street.ts'
import { airtime, grounded, jump } from './footing.ts'
export class Party {
  constructor(public t: Street) {}
  get w() {
    return this.t.w
  }
  get now() {
    return this.t.now
  }
  begin(arrived = false, earnedRush = false) {
    const w = this.w,
      v = w.people[5]
    delete w.surprise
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
    v.charges = earnedRush ? 1 : 0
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
    if(w.trip>=10){
      const q=place(w.trip)
      points.splice(0,points.length,...[-4.82,4.64,2.57,-2.24].map((n,j)=>[q.x+n,q.road-(j<2?8.1:9.8)]))
    }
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
    this.t.buzz.scatter()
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
    const { x, z } = decoyLanding(this.w, i, id) ?? local(p, 0, -0.85)
    ;(this.w.effects ??= []).push({ x, z, id, owner: i, start: this.now, end: this.now + ms })
  }
  private pairItem(i:number,id:number) {
    const {w,s,game}=this.t,p=w.people[i]
    if (!w.city) return
    // Only two consecutive, successfully consumed items can pay out.
    const pair = p.pair && this.now<p.pair.until ? combined(p.pair.id,id) : undefined
    delete p.pair
    if(!pair) {
      if(pairsWith(id))p.pair={id,until:this.now+pairWindow}
      return
    }
    switch(pair.kind) {
      case 'fresh':
        p.focusUntil=Math.max(p.focusUntil??0,this.now+90000)
        break
      case 'cover':
      case 'food':
        for(const [j,q] of w.people.entries()){
          if(!active(s.players[j])||dist(p,q)>(pair.kind==='cover'?6:7))continue
          if(pair.kind==='cover')this.mask(q,10)
          else this.bonus(q,12)
          if(j!==i)this.feed(j,names[i]+' · '+pair.benefit)
        }
        break
      case 'band':credit(s.players[i],6);break
      case 'spot':w.scanUntil=Math.max(w.scanUntil??0,this.now+35000);break
      case 'gift':game.log(names[i]+' · wedding keepsake',-4);break
    }
    this.feed(i,'Combo · '+(pair.kind==='band'?'+$6 performance tip':pair.benefit))
  }
  consume(i: number) {
    const p = this.w.people[i],
      id = p.held
    if (id < 0 || (id !== 35 && this.now < (p.itemAt || 0))) return
    const l = this.w.loot.find((l) => l.who === i && l.id === id)
    if (!l) return
    if (id === 35 && !p.buzz?.units && this.t.s.players[i].status !== 'Brain Freeze')
      return this.feed(i, 'Already sober · pill saved for later')
    if (id === 31 && p.buzz?.heroUntil) return this.feed(i, 'Already on a Hero Trip')
    const prop=propsById[id]
    if(!prop)return
    if (prop.kind === 'push' && (p.seat >= 0 || p.kart >= 0 || p.inside || this.w.city?.guests?.[i]))
      return this.feed(i, 'Use on foot near a rival')
    p.itemAt = this.now + 620
    p.held = -1
    l.who = -3
    this.effect(i,id,effectMs(id))
    let sus=prop.sus
    const party=this.w.people.filter((_,k)=>active(this.t.s.players[k]))
    const settle=(q:Driver,seconds?:number)=>{
      // A nice photo or a gift delays a future check-in. Never move a
      // warning, call, or the two-minute gift deadline after it starts.
      if(seconds&&q.phone?.state==='quiet')
        q.phone.due=Math.max(q.phone.due,Math.min(q.phone.due+seconds*1000,this.now+q.phone.cycle+30000))
    }
    const thaw=(q:Driver)=>{
      const a=this.t.s.players[this.w.people.indexOf(q)]
      if(a.status==='Brain Freeze')a.status=''
      q.stumble=q.wobbleUntil=0
    }
    const tips=(q:Driver,n?:number)=>{
      if(!n||!this.w.city)return
      const j=this.w.people.indexOf(q)
      credit(this.t.s.players[j],n)
      this.feed(j,prop.name+' · +$'+n)
    }
    switch (prop.kind) {
      case 'beer':
      case 'shroom':
      case 'water':
      case 'pill':
        sus = this.t.buzz.consume(i, id)
        break
      case 'party':
        for (const q of party) {
          if(prop.range && dist(q,p)>prop.range)continue
          this.bonus(q,prop.speed)
          q.stumble=q.wobbleUntil=0
          if(prop.clear)thaw(q)
          if(prop.dance)q.dance=this.now+2300
          settle(q,prop.calm)
          tips(q,prop.tip)
        }
        break
      case 'hide':
        this.mask(p,prop.hide)
        conceal(this.t.s,i,prop.conceal)
        settle(p,prop.calm)
        if(prop.focus)p.focusUntil=Math.max(p.focusUntil??0,this.now+prop.focus*1000)
        break
      case 'decoy':
        this.mask(p,prop.hide)
        if (this.w.raid) {
          sus=0
          this.w.raid.exposure[i] = 0
          if (this.w.raid.spotted) this.w.raid.spotted[i] = 0
        }
        break
      case 'scout':
        this.w.scanUntil = Math.max(this.w.scanUntil??0,this.now+prop.scan*1000)
        if(prop.speed)this.bonus(p,prop.speed)
        if(prop.hide)this.mask(p,prop.hide)
        for (const q of party) q.noisyUntil = 0
        break
      case 'push':
        this.shove(i,prop.range,prop.power)
        p.punchAt = this.now
        this.bonus(p,prop.speed)
        break
      case 'fog':
        for (const q of party)
          if (dist(p, q) <= prop.range) {
            this.mask(q,prop.hide)
            const r = this.w.raid
            if (r) {
              const j = this.w.people.indexOf(q)
              r.exposure[j] = Math.max(0, r.exposure[j]-prop.relief)
            }
          }
        break
      case 'boost':
        this.bonus(p,prop.speed)
        if(prop.clear)thaw(p)
        tips(p,prop.tip)
        break
    }
    this.pairItem(i,id)
    if (sus > 0) p.noisyUntil = this.now + 1900
    if (id === 30 && p.buzz?.blackout) {
      this.t.game.creditMoment(i, 'blackout')
      this.t.game.log(names[i] + ' · Blackout', sus)
      this.t.say(names[i] + ' blacked out · Group Sus maxed')
      return
    }
    if (id === 31 && p.buzz?.heroUntil) {
      this.t.game.creditMoment(i, 'hero')
      this.t.game.log(names[i] + ' · Hero Trip', sus)
      this.t.say(names[i] + ' · HERO TRIP · Group Sus reset to zero')
      return
    }
    if (id === 35) this.feed(i, 'Sober pill used · clear head')
    this.t.game.log(names[i] + ' · ' + props[id], sus)
    this.t.say(names[i] + ' · ' + prop.name + (sus ? ' · ' + (sus > 0 ? '+' : '') + sus + ' Sus' : ''))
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
      if (w.step === 'road' ? grounded(p, this.now) : !p.lift && !p.swimming)
        p.stance = p.stance === use ? undefined : use
      return true
    }
    if (use === 'jump') {
      const pad = this.t.pads[i]
      jump(w, p, this.now, pad.go, pad.steer)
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
    c.attempts = (c.attempts || 0) + 1
    this.t.rings.start(5, 'vince', 0.08 + 0.14 * (c.attempts - 1))
    c.grip = 0.36
    c.lastTap = this.now
    c.lastTry = this.now
    p.stance = v.stance = undefined
    this.t.say(names[i] + ' grabbed Vince! Hold on!')
  }
  // A phone report can interrupt the chase in between a tap and the next tick.
  settleGrab() {
    if (!this.w.chase || this.w.chase.holder < 0) return false
    const outcome = this.t.rings.result(5, 'vince')
    if (outcome === undefined) return false
    if (outcome) this.escape()
    else this.end(true)
    return true
  }
  escape() {
    const w = this.w,
      c = w.chase!,
      v = w.people[5]
    this.t.rings.cancel(5)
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
    this.t.rings.cancel(5)
    if (won && w.chase && w.chase.holder >= 0) {
      const lead=w.chase.holder,p=w.people[lead],v=w.people[5]
      w.surprise={at:this.now,lead,x:v.x,z:v.z,from:{x:p.x,z:p.z}}
    }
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
  movement(_dt: number) {
    for (const p of this.w.people) airtime(this.w, p, this.now)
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
      if (p.seat >= 0 || !active(a) || this.now < (p.stumble || 0)) continue
      if (i === 5 && c.holder >= 0) {
        p.speed = 0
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
        const q = vinceRoute(s.scene,age/1000,v.escapes||0)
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
      if (p.x > 6.92 || p.x < -5.32 || p.z < -21.1 || p.z > 21.6) Object.assign(p, before)
    }
    if (c.holder < 0) return
    const h = c.holder,
      a = s.players[h],
      p = w.people[h],
      pad = this.t.pads[h]
    if (!active(a)) {
      this.escape()
      return
    }
    const gap = dist(p, v)
    p.yaw = toward(p, v)
    v.yaw = toward(v, p)
    const move = clamp(gap - 1.04, -dt * 3, dt * 3)
    const next = local(p, 0, -move)
    if (canWalk(next, w.van, w)) Object.assign(p, next)
    const firm = !a.online || (this.now - pad.time < 410 && pad.hold)
    if (firm || helpers.length) c.lastTap = this.now
    if (!firm && helpers.length) c.holder = helpers.shift()!
    this.t.rings.assist(5, helpers.length)
    const ring = v.ring
    if (this.now - c.lastTap > 640 || dist(p, v) > 2.9) this.escape()
    else if (!this.settleGrab() && ring)
      c.grip = clamp(0.5 + ring.misses * 0.23 - ring.hits * 0.23, 0.04, 0.96)
  }
}
