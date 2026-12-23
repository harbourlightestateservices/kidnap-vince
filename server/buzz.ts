import {credit} from './rewards.ts'
import {place} from '../shared/city.ts'
import { active, names } from '../shared/data.ts'
import {
  susRate,
  lostCount,
  beerRelief,
  heroMs,
  blackoutUnits,
  canImagine,
  impaired,
  intox,
  phantomAction,
  type BuzzState,
} from '../shared/buzz.ts'
import { clamp, canWalk, dist, local, stopX, type Driver, type Input } from '../shared/sim.ts'
import { insideCover } from '../shared/raid.ts'
import { searchSpot, spotKey } from '../shared/hiding.ts'
import { reduceVisibility } from '../shared/loadout.ts'
import type { Street } from './street.ts'

export class Buzz {
  private lastRoll = names.map(() => -1)
  private lastVision = names.map(() => -1)
  private mayhem = names.map(() => 0)
  constructor(private t: Street) {}

  scatter() {
    const { w } = this.t,
      x = stopX(w.trip)
    // Keep the aisle to the doors and check-in counters clear.
    const extra =
      w.step === 'meet'
        ? [
            [30, -3.7, 4.4],
            [30, 3.7, -7.8],
            [31, -3.8, -5.5],
            [32, 5.9, 1.4],
            [32, -2.8, -3.6],
            [32, 1.9, 5.7],
            [32, -3, 7.4],
            [32, 5.2, -9.6],
          ]
        : [
            [30, x - 4.8, -23.8],
            [30, x + 4.7, -23.4],
            [31, x - 3.8, -20.7],
            [32, x + 4.7, -20.9],
            [32, x - 5.3, -26.9],
            [32, x + 5.3, -26.9],
            [32, x - 2.2, -24.5],
            [32, x + 2.2, -24.5],
          ]
    if(w.trip>=10){
      const q=place(w.trip)
      for(const [j,point] of extra.entries()){
        point[1]=x+(j%2?-1:1)*(1.75+j*.8)
        point[2]=q.road+(j<4?8.33:-8.27)
      }
    }
    for (const [id, x, z] of extra) w.loot.push({ id, x, z, who: -1, ground: true })
  }

  search(i: number) {
    const { w, now, game, party } = this.t
    const spot = searchSpot(w, i, now)
    if (!spot) return
    const p = w.people[i],
      key = spotKey(spot)
    if (spot.kind === 'Dumpster' || spot.kind === 'Closet')
      p.gesture = { kind: spot.kind, at: now, x: spot.x, z: spot.z }
    if(this.t.commerce.search(i,spot))return
    const searches = (w.searches ??= {})
    const fresh=!searches[key]
    // The first player rolls for the entire lobby, even if their pocket is full.
    const result = (searches[key] ??= { at: now, state: game.pick(8) === 0 ? 'pill' : 'empty' })
    if(w.city&&fresh&&result.state==='empty'&&game.pick(100)<46){
      const found=4+game.pick(11)
      credit(this.t.s.players[i],found)
      searches[key].cash=found
      return party.feed(i,'Found $'+found+' · added to wallet')
    }
    if(searches[key].cash)return party.feed(i,'Cash already collected')
    if (result.state === 'taken') return party.feed(i, 'Sober pill already taken')
    if (result.state === 'empty') return party.feed(i, spot.kind + ' empty')
    if (p.held >= 0) return party.feed(i, 'Sober pill found · free your pocket to take it')
    result.state = 'taken'
    result.at = now
    p.held = 35
    w.loot.push({ x: spot.x, z: spot.z, id: 35, who: i })
    party.feed(i, p.buzz?.units ? 'Sober pill · use from your hand or Pack' : 'Found a sober pill · save it in Pack')
  }

  private cancel(i: number, p: Driver) {
    if (p.ring?.kind === 'phantom') this.t.rings.cancel(i)
    if (p.buzz?.reviving) {
      this.t.rings.result(i, 'phantom')
      delete p.buzz.reviving
    }
  }
  // All recovery effects draw from the same mixed intoxication meter.
  recover(i: number, units: number) {
    const p=this.t.w.people[i],b=p.buzz
    if(!b)return 0
    delete b.phone
    b.units=Math.max(0,b.units-units)
    b.spores=Math.max(0,b.spores-units)
    b.doses=Math.min(b.doses||0,Math.ceil(b.spores/6))
    if(!b.spores||!b.units){
      this.cancel(i,p)
      if(!b.units){delete p.buzz;p.sway=0}
      else p.buzz={units:b.units,spores:0}
    }
    return b.units
  }
  consume(i: number, id: number): number {
    const { w, s, now, party } = this.t,
      p = w.people[i],
      me = s.players[i]
    if (id === 32 || id === 35) {
      if (me.status === 'Brain Freeze') me.status = ''
      me.noise = Math.max(0, me.noise - 30)
      const b = p.buzz
      if (!b) return 0
      this.recover(i,id===35?b.units:1)
      party.feed(
        i,
        lostCount(p)
          ? 'Feeling clearer · still lost count'
          : b.units
            ? b.units + ' waters to sober up'
            : 'Clear head',
      )
      return 0
    }
    if (id !== 30 && id !== 31) return 0
    const b: BuzzState = (p.buzz ??= { units: 0, spores: 0 })
    b.units += id === 30 ? 2 : 6
    let sus = -Math.min(beerRelief, s.sus)
    if (id === 31) {
      this.cancel(i, p)
      b.spores += 6
      b.doses = (b.doses || 0) + 1
      if (b.doses === 3) {
        b.doses = 0
        b.heroUntil = now + heroMs
        delete b.frozen
        delete b.gameEdge
        delete b.phantom
        delete b.origin
        b.vision = 'patrol'
        b.since = now
        w.susProgress = 0
        this.t.raid.clearPressure()
        party.feed(i, 'Hero Trip · maximum visibility for 30s')
        return -s.sus
      }
      sus = this.trip(i, b)
    }
    // Alcohol alone causes blackout. Mushroom water cost remains separate.
    if (id === 30 && b.units - b.spores >= blackoutUnits) {
      b.blackout = now + 14000
      party.feed(i, 'Blackout! Controls lost · group Sus maxed')
      return 100 - s.sus
    }
    return sus
  }

  private trip(i: number, b: BuzzState) {
    const { w, now, game, s, party, raid } = this.t
    const draw = (n: number, history: number[]) => {
      const prev = history[i],
        k = game.pick(n - Number(prev >= 0))
      return (history[i] = prev >= 0 && k >= prev ? k + 1 : k)
    }
    const roll = draw(6, this.lastRoll)
    b.vision = (['patrol', 'rescue', 'props'] as const)[draw(3, this.lastVision)]
    b.shift = 1 + game.pick(34)
    b.since = now
    delete b.origin
    delete b.phantom
    const note = (text: string) => party.feed(i, text)
    if (roll === 0) {
      note('Lucky break · up to −25 group Sus')
      return -Math.min(25, s.sus)
    }
    if (roll === 1) {
      for (const j of s.players.keys()) reduceVisibility(s, j, 0)
      if (w.raid && w.zone !== 3) {
        w.raid.exposure.fill(0)
        raid.finish()
        note('SWAT vanished · visibility cleared')
      } else note('Everyone’s visibility cleared')
    }
    if (roll === 2 || roll === 5) {
      b.gameEdge = roll === 2 ? 1 : -1
      note(roll === 2 ? 'Lucky break · event head start' : 'Bad trip · event handicap')
      this.contest(i)
    }
    if (roll === 3) {
      if (!w.raid) raid.begin()
      if (w.raid) {
        w.raid.exposure[i] = Math.max(55, w.raid.exposure[i])
        if (w.raid.spotted) w.raid.spotted[i] = now
      }
      note('Panic · called SWAT on the crew')
      return 15
    }
    if (roll === 4) {
      b.frozen = now + 8000
      note('Frozen for 8 seconds')
    }
    return 0
  }

  contest(i: number) {
    const { w, s, now, party } = this.t,
      p = w.people[i],
      b = p.buzz
    if (!b?.gameEdge || w.raid || w.incident || w.jail) return
    const edge = b.gameEdge
    if (w.step === 'race' && p.kart >= 0 && !p.finish) {
      if (edge > 0) party.bonus(p, 40)
      else b.frozen = Math.max(b.frozen || 0, now + 12000)
    } else if (w.step === 'activity' && p.inside && w.goal && w.stop % 2 === 0) {
      const delta = ({ 2: 5, 4: 24, 6: 18, 8: 120 } as Record<number, number>)[w.stop] * edge
      if (!delta) return
      if (w.stop === 8) p.progress += delta / 10
      s.players[i].score += delta
      party.feed(i, (delta > 0 ? '+' : '') + delta + ' event points')
    } else return
    delete b.gameEdge
  }

  control(i: number, pad: Input, use?: string) {
    const { w, now, rings } = this.t,
      p = w.people[i],
      b = p.buzz
    if (!b) return false
    if (impaired(p, now)) {
      pad.go = pad.steer = 0
      pad.hold = false
      pad.brake = true
      return !!b.blackout || !(use === 'power' || /^bag:[0-3]:(32|35)$/.test(use??'') || (use === 'item' && (p.held === 32 || p.held === 35)))
    }
    if (use === 'phantom') {
      if (!p.ring && now >= p.stamp && now >= (p.stumble || 0) && phantomAction(w, i)) {
        pad.go = pad.steer = 0
        pad.hold = false
        b.reviving = true
        rings.start(i, 'phantom', 0.15)
      }
      return true
    }
    const k = intox(p)
    // Road steering already adds sway in Street and Convoy.
    const drift = p.kart >= 0 || w.raid?.pursuit || w.step === 'hunt' ? p.sway || 0 : 0
    pad.steer = clamp(pad.steer * (1 - 0.28 * k) + drift, -1, 1)
    if (p.seat >= 0 || p.kart >= 0) pad.go *= 1 - 0.19 * k
    return false
  }

  private rescue(i: number, p: Driver, b: BuzzState) {
    const { w, now, rings, party } = this.t
    if (!canImagine(w, p) || (p.ring && p.ring.kind !== 'phantom') || impaired(p, now)) {
      this.cancel(i, p)
      return
    }
    if (!b.phantom || (!b.phantom.revived && dist(b.phantom, p) > 25)) {
      for (const side of [0, 0.82, -0.82, 1.65, -1.65, Math.PI]) {
        const yaw = p.yaw + side,
          q = local({ ...p, yaw }, 0, -1.82)
        if (canWalk(q, w.van, w) && !insideCover(w, q)) {
          b.phantom = { ...q, yaw }
          break
        }
      }
    }
    if (!b.reviving || !b.phantom) return
    const done = rings.result(i, 'phantom')
    if (done === undefined && p.ring) return
    delete b.reviving
    if (done) {
      b.phantom.revived = now
      party.feed(i, 'Breathing again!')
    } else party.feed(i, 'No pulse · try again')
  }

  private loseControl(i: number, p: Driver) {
    const { w, now, pads, party, game, s } = this.t
    if (s.sus < 100) game.log(names[i] + ' · blackout', 100)
    p.noisyUntil = now + 2200
    // Keep the last sequence number intact so stale network input stays stale.
    const turn = Math.sin(now * 0.0034 + i)
    Object.assign(pads[i], { time: now, go: 1, steer: turn, brake: false, hold: false })
    if (p.seat < 0 && p.kart < 0 && !p.inside) p.yaw += 0.04 * turn
    if (now < this.mayhem[i]) return
    this.mayhem[i] = now + 1550
    w.disco++
    if (w.raid?.spotted) w.raid.spotted[i] = now
    if (!w.incident && !w.jail && !w.raid && p.seat < 0 && p.kart < 0 && !p.inside) {
      p.punchAt = now
      party.shove(i, 2.2, 1.4)
    }
    if (w.step === 'activity' && p.inside && w.goal && w.stop % 2) p.work = Math.max(0, p.work - 1)
  }

  tick(dt: number) {
    const { w, now, pads, s, party } = this.t
    // A captured player may return from jail. Do not leave them at max visibility.
    for (const [i, p] of w.people.entries()) {
      if (p.buzz?.heroUntil && now >= p.buzz.heroUntil) {
        delete p.buzz.heroUntil
        if (active(s.players[i]) && s.players[i].online) party.feed(i, 'Hero Trip over · visibility restored')
      }
    }
    if (['places', 'prizes', 'morning'].includes(w.step)) return
    // Keep a fraction of the next point across item and seating changes.
    // No banked overflow at 100 and no once-per-second log spam.
    const rate = susRate(s)
    if (rate > 0) {
      const credit = (w.susProgress || 0) + dt * rate
      const points = Math.floor(credit + 1e-9)
      const before = s.sus
      s.sus = Math.min(100, before + points)
      this.t.side.recordClock(s.sus - before, before)
      w.susProgress = s.sus === 100 ? 0 : Math.max(0, credit - points)
    }
    for (const [i, p] of w.people.entries()) {
      const a = s.players[i]
      if (!active(a) || !a.online) {
        if (p.buzz?.reviving) this.cancel(i, p)
        continue
      }
      const b = p.buzz
      if (!b) continue
      if (b.blackout && now >= b.blackout) {
        delete b.blackout
        Object.assign(pads[i], { go: 0, steer: 0, brake: true, hold: false })
        party.feed(i, 'Back in control · find water')
      }
      if (b.frozen && now >= b.frozen) delete b.frozen
      const k = intox(p)
      p.sway =
        (b.heroUntil ? 1.65 : 1) * k * (0.57 * Math.sin(now * 0.004 + i) + 0.16 * Math.sin(now * 0.009))
      if (b.gameEdge && w.step === 'race') this.contest(i)
      if (b.blackout) this.loseControl(i, p)
      else if (b.frozen || b.reviving) Object.assign(pads[i], { go: 0, steer: 0, hold: false, brake: true })
      if (b.vision === 'rescue') this.rescue(i, p, b)
      if (b.vision === 'patrol') {
        if (!canImagine(w, p)) delete b.origin
        else if (!b.origin || now - (b.since ?? 0) >= 49000) {
          b.origin = { x: p.x, z: p.z, yaw: p.yaw, speed: 0 }
          b.since = now
        }
      }
    }
  }
}
