import {places,place} from '../shared/city.ts'
import { visibility } from '../shared/loadout.ts'
import { vehicleOf } from '../shared/fleet.ts'
import type { Street } from './street.ts'
import { active } from '../shared/data.ts'
import { angle, clamp, dist, stopX, type Point } from '../shared/sim.ts'
import { pedestrianPath, type Watch, type Witness } from '../shared/sidewalk.ts'

// Only a temporary crew scan reveals which active calls are genuine reports.
export class Witnesses {
  private seed: number
  private reports = new Set<number>()
  private glances = new Map<number, { at: number; target: Point }>()
  private nextCall = 0
  private nextAntic = 0
  private nextCamera = 0
  private due = 0
  private lastNoise = 0
  private timer = 0
  private count = 0
  private previous = 0
  private opening = true
  constructor(private street: Street) {
    this.seed = street.game.seed ^ 0x3eff3d0
    this.populate(-1)
  }
  clockState(){
    const {seed,nextCall,nextAntic,nextCamera,due,lastNoise,timer,count,previous,opening}=this
    return {seed,nextCall,nextAntic,nextCamera,due,lastNoise,timer,count,previous,opening,reports:[...this.reports]}
  }
  restoreClock(clock:ReturnType<Witnesses['clockState']>){
    const {reports,...timers}=clock
    Object.assign(this,timers)
    this.reports=new Set(reports)
    this.glances.clear()
  }
  private pick(n: number) {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return Math.floor((this.seed * n) / 4294967296)
  }
  private get now() {
    return this.street.now
  }
  private get w() {
    return this.street.w
  }
  private get watch() {
    return this.w.watch!
  }
  private populate(block: number) {
    const opening = block < 0
    const old = this.w.watch
    const total = (opening ? 4 : block === 6 || block === 9 ? 2 : 3) + this.pick(4)
    const start = this.pick(6)
    const state: Watch = {
      block,
      crowd: [],
      flash: 0,
      dispatch: old?.dispatch || false,
      warning: old?.warning || '',
      until: old?.until || 0,
      lens: opening ? { x: 5.75, z: -5.93, yaw: -0.93 } : { x: stopX(block) + 4.6, z: block>=10?place(block).road-8.9:-25.25, yaw: -2.49 },
    }
    for (let i = 0; i < total; i++) {
      const walk = this.pick(460) * 0.05
      state.crowd.push({
        id: i,
        style: (i + start) % 6,
        walk,
        ...pedestrianPath(i, walk, block, opening),
        call: 0,
        until: 0,
        look: 0,
        dropped: 0,
        react: 0,
      })
    }
    this.w.watch = state
    this.reports.clear()
    this.glances.clear()
    this.nextCall = this.now + 2200 + this.pick(2100)
    this.count = 0
  }
  private say(text: string) {
    this.watch.warning = text
    this.watch.until = this.now + 3300
  }
  private queue(delay: number) {
    this.watch.dispatch = true
    this.due = this.due ? Math.min(this.due, this.now + delay) : this.now + delay
  }
  private start(q: Witness, report: boolean, target: Point) {
    delete q.pause
    q.call = Math.max(1, this.now)
    q.until = this.now + (report ? 6650 : 7050) + this.pick(1750)
    if (report) this.reports.add(q.id)
    else this.reports.delete(q.id)
    this.glances.set(q.id, { at: this.now + 450 + this.pick(720), target: { x: target.x, z: target.z } })
  }
  tip(q: Witness, target: Point) {
    if (q.dropped || this.reports.has(q.id)) return
    this.start(q, true, target)
  }
  // A camera can report a commotion inside its visible sweep. A dropped phone
  // during a real report cancels that call, not an unrelated camera alert.
  // Use only the person involved or the occupants of this particular vehicle.
  private attention(p: Point) {
    const { w, s } = this.street
    let high = -1
    for (const [i, q] of w.people.entries()) {
      if (!active(s.players[i])) continue
      if (p === q || (q.seat >= 0 && vehicleOf(w, q.seat) === p)) high = Math.max(high, visibility(s, i))
    }
    return high < 0 ? 0 : high - 3
  }
  observe(p: Point, loud = false) {
    const l = this.watch.lens
    if (
      this.nextCamera > this.now ||
      dist(l, p) > 11.5 ||
      Math.abs(angle(Math.atan2(p.x - l.x, p.z - l.z) - l.yaw)) > 1.04
    )
      return
    this.nextCamera = this.now + 6500
    this.watch.flash = this.now + 2250
    const alarm =
      loud || this.pick(100) < clamp(18 + this.street.s.sus * 0.56 + this.attention(p) * 2.5, 8, 95)
    if (alarm) {
      this.street.game.log('Camera reported a disturbance', 6)
      this.say('Camera alert • report sent')
      this.queue(2900)
    } else this.say('Camera noticed the commotion')
  }
  incident(p: Point, severe = false) {
    if (this.now < this.nextAntic || this.w.step === 'squad') return
    this.nextAntic = this.now + 4400
    const attention = this.attention(p)
    const nearby = this.watch.crowd.filter(
      (q) => !q.dropped && !q.call && dist(q, p) < (severe ? 12 : 12 + 0.4 * attention),
    )
    if (nearby.length) {
      const q = nearby[this.pick(nearby.length)]
      q.react = this.now + 1650
      if (severe || this.pick(100) < clamp(57 + this.street.s.sus * 0.35 + attention * 2.5, 15, 98))
        this.tip(q, p)
    }
    this.observe(p, severe)
  }
  knock(i: number, n: number) {
    const q = this.watch.crowd[n],
      p = this.w.people[i]
    if (!q?.call || q.until <= this.now || q.dropped || dist(p, q) > 1.94) return
    const genuine = this.reports.delete(n)
    q.by = i
    q.dropped = Math.max(1, this.now)
    q.call = q.until = 0
    q.react = this.now + 3100
    this.glances.delete(n)
    if (genuine) {
      this.say('Report cut short • phone dropped')
      return
    }
    this.street.game.log('Interrupted a personal call', 14)
    let calls = 0
    for (const a of this.watch.crowd)
      if (a !== q && !a.dropped && dist(a, q) < 16) {
        a.react = this.now + 2200
        this.tip(a, q)
        calls++
      }
    this.observe(q)
    this.say(
      calls ? 'Personal call! Bystanders are calling it in' : 'Personal call! A commotion on the street',
    )
    if (!calls) this.queue(4500)
  }
  private finish(q: Witness) {
    if (this.reports.delete(q.id)) {
      if (!this.watch.dispatch) {
        this.street.game.log('Bystander called in the crew', 9)
        this.say('Bystander report • SWAT notified')
      }
      this.queue(430)
    }
    q.call = q.until = 0
    this.glances.delete(q.id)
  }
  // Reports belong to the room, including when the crew crosses a venue
  // threshold before a witness finishes the call. Raid owns the cooldown.
  pending() {
    return this.watch.dispatch && this.now >= this.due
  }
  begin() {
    this.watch.dispatch = false
    this.due = 0
    this.watch.until = 0
    this.reports.clear()
    this.glances.clear()
    for (const q of this.watch.crowd) {
      q.call = q.until = 0
      delete q.reporting
    }
    this.nextCall = this.now + 27000
  }
  tick(dt: number) {
    const w = this.w,
      t = this.now
    if (w.step === 'squad' || w.step === 'prizes') return
    if (w.step === 'road' && w.van.z < -24) this.opening = false
    if (w.parked || w.trip > 0) this.opening = false
    const block = this.opening ? -1 : w.city&&w.step==='road'
      ?places.slice(0,22).reduce((a,b)=>dist(w.van,a)<dist(w.van,b)?a:b).id:w.trip
    if (this.watch.block !== block) {
      for (const q of this.watch.crowd) if (q.call) this.finish(q)
      this.populate(block)
    }
    const state = this.watch
    state.lens.yaw = (this.opening ? -0.93 : -2.49) + 0.32 * Math.sin(t / 2850 + block)
    const exterior =
      ['meet', 'park', 'return', 'grid', 'road'].includes(w.step) || (w.step === 'activity' && !w.goal)
    const crowd = state.crowd
    if (exterior && t >= this.nextCall && !crowd.some((q) => q.call)) {
      const options = crowd.filter((q) => !q.dropped && !(t < (q.pause ?? 0)))
      if (options.length) {
        const q = options[this.pick(options.length)]
        this.start(q, false, w.van)
      }
      this.nextCall = t + 14500 + this.pick(12400)
    }
    for (const q of crowd) {
      if (q.call && t >= q.until) this.finish(q)
      if ((w.scanUntil || 0) > t && q.call && this.reports.has(q.id)) q.reporting = true
      else delete q.reporting
      if (q.dropped && t - q.dropped > 10300) {
        q.dropped = 0
        q.by = undefined
      }
      const gl = this.glances.get(q.id)
      if (gl && q.call) {
        const report = this.reports.has(q.id),
          age = t - gl.at
        const glance = age >= 0 && (age < 1060 || (report && age % 2450 < 990))
        if (glance) {
          const yaw = Math.atan2(gl.target.x - q.x, gl.target.z - q.z)
          q.yaw += clamp(angle(yaw - q.yaw), -dt * 3.3, dt * 3.3)
          q.look = 0.39
        } else q.look = report ? -0.22 : -0.05
      } else if (t < (q.pause ?? 0)) {
        q.look = 0.09
      } else if (!q.dropped) {
        delete q.pause
        q.look = 0
        q.walk += dt
        const dest = pedestrianPath(q.id, q.walk, block, this.opening)
        q.x = dest.x
        q.z = dest.z
        q.yaw += clamp(angle(dest.yaw - q.yaw), -4 * dt, 4 * dt)
      }
    }
    if (exterior) {
      if (w.disco !== this.lastNoise) {
        this.lastNoise = w.disco
        this.count = t - this.previous < 5500 ? this.count + 1 : 1
        this.previous = t
        if (w.step === 'road' || this.count >= 2) this.incident(w.van, this.count >= 3)
      }
      const visible = w.people.find(
        (p, i) =>
          this.street.s.players[i].online &&
          active(this.street.s.players[i]) &&
          p.held >= 0 &&
          p.speed > 2.5 &&
          p.seat < 0,
      )
      this.timer = visible ? this.timer + dt : 0
      if (visible && this.timer > 1.1) {
        this.incident(visible)
        this.timer = -6
      }
      if (w.step === 'road' && Math.abs(w.van.speed) > 10.6 && dist(w.van, state.lens) < 11)
        this.incident(w.van)
      if (
        t >= this.nextAntic &&
        this.street.s.sus >= 22 &&
        this.pick(10000) < dt * (this.street.s.sus - 10) * 6
      )
        this.incident(w.people.find((p, i) => active(this.street.s.players[i]) && p.seat < 0) ?? w.van)
    }
  }
}
