// Loopback-only fixture launcher. No scenarios are registered in the shipped server.
import { jailTurn, intercom, cellDoor, exitDoor } from '../shared/jail.ts'
import { reply } from '../server/phone.ts'
import { shops } from '../shared/gifts.ts'
import { Game } from '../server/game.ts'
import { atPlaza } from './plaza.ts'
import { landmarks, inFront } from '../shared/hiding.ts'
import { destination, station, stops, toward } from '../shared/sim.ts'
import { names } from '../shared/data.ts'

const open = Game.prototype.open
Game.prototype.open = function () {
  open.call(this)
  const t = this.street!,
    w = t.w,
    who = names.indexOf(this.s.host),
    mode = this.s.players[who].nick
  if (mode === 'Doors' || mode === 'Mobile' || mode === 'Ballot') return
  atPlaza(t)
  if (mode === 'Venues') {
    t.party.end(true)
    t.step('road')
    w.stop = w.trip = 0
    w.sign = stops[0]
    w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0 }))
    Object.assign(w.van, { x: 40, z: -36, yaw: -0.4, speed: 6 })
    t.convoy.start()
    t.syncSeats()
    let start = 0,
      last = -1
    t.tick = () => {
      if (w.step === 'road') return
      start ||= this.now
      const k = Math.min(8, Math.floor((this.now - start) / 7000) * 2)
      if (last === k) return
      last = k
      w.goal = w.trackStart = 0
      w.trip = w.stop = k
      w.sign = stops[k]
      Object.assign(w.van, destination(w), { yaw: Math.PI / 2, speed: 0 })
      t.park()
      w.people.forEach((p, i) => {
        Object.assign(p, { inside: false, kart: -1, seat: -1, stamp: 0 })
        if (!k) t.mount(i, i)
        else {
          Object.assign(p, station(w, i), { yaw: Math.PI })
          t.outing.use(i, 'order')
        }
      })
      if (k) t.outing.after()
      else t.step('race', 60000)
      t.say('Test venue ' + k)
      w.until = this.now + 9000
    }
    return
  }
  // These encounters normally happen well into play. Render the district first,
  // then trigger the encounter on the simulation clock, after initial shader setup.
  const afterLoad = (enter: () => void) => {
    const start = this.now,
      tick = t.tick.bind(t)
    t.tick = (dt) => {
      if (t.now - start < 2800) return
      t.tick = tick
      enter()
      tick(dt)
    }
  }
  if (['Closet', 'Dumpster', 'HideSearch', 'Empty', 'Full'].includes(mode)) {
    t.party.end(true)
    if (mode === 'Closet') {
      w.stop = w.trip = 1
      t.step('activity', 45000)
    }
    const spot = landmarks().find((c) => c.kind === (mode === 'Closet' ? 'Closet' : 'Dumpster'))!
    const entry = inFront(spot, 1.85)
    Object.assign(w.people[who], entry, { pitch: -0.37, yaw: toward(entry, spot), stamp: 0 })
    t.buzz.consume(who, 30)
    if (mode === 'Full') {
      w.people[who].held = 32
      w.loot.push({ ...entry, who, id: 32 })
    }
    if (mode === 'HideSearch') t.raid.begin()
    const pick = this.pick.bind(this)
    this.pick = (n) => (n === 8 ? (mode === 'Empty' ? 1 : 0) : pick(n))
  } else if (mode === 'Ring') {
    const v = w.people[5]
    Object.assign(w.people[0], { x: v.x, z: v.z + 1, yaw: 0 })
    afterLoad(() => t.party.grab(0))
  } else if (mode === 'Gift' || mode === 'Choc' || mode === 'Home' || mode === 'PhonePose') {
    t.party.end(true)
    t.step('return', 120000)
    const shop = shops[mode === 'Choc' ? 1 : 0]
    const p = w.people[who]
    Object.assign(p, { x: shop.x, z: shop.z - 2.6, yaw: Math.PI, stamp: 0 })
    if (mode === 'PhonePose') {
      p.z -= 3.5
      Object.assign(w.people[1], { x: shop.x, z: p.z + 2.8, yaw: 0 })
    }
    afterLoad(() => {
      if (mode === 'PhonePose') {
        w.people[1].phone = { state: 'quiet', due: t.now + 30000, cycle: 68000, message: 0 }
        t.s.players[1].online = true
        w.people[1].stamp = t.now + 8000
        reply(t, 1, 'callback')
      } else {
        p.phone = { state: 'seeking', due: t.now + 6500, cycle: 68000, message: 0, sound: t.now }
      }
    })
  } else if (
    mode === 'RoadRaid' ||
    mode === 'CallPC' ||
    mode === 'CarGift' ||
    mode === 'CallTap' ||
    mode === 'Slip'
  ) {
    t.party.end(true)
    t.step('road')
    w.people.forEach((p, n) => {
      p.seat = n
    })
    Object.assign(w.van, { x: 67, z: -34, speed: 0, yaw: Math.PI / 2 })
    t.syncSeats()
    afterLoad(() => {
      if (mode === 'RoadRaid') t.raid.begin()
      else if (mode === 'CarGift') {
        w.people[who].phone = { state: 'seeking', due: t.now + 800, cycle: 68000, message: 0 }
        w.people[who].gift = 'chocolate'
      } else
        w.people[who].phone = { state: 'call', cycle: 60000, due: t.now + 3000, sound: t.now, message: 0 }
    })
  } else if (mode === 'Cuffs') {
    t.raid.begin()
    afterLoad(() => t.raid.capture(who, 'Harbour'))
  } else if (mode === 'Custody') {
    t.outing.lose(who, 'Road pursuit')
  } else if (mode === 'Rescue' || mode === 'JailPC' || mode === 'JailTap') {
    t.party.end(true)
    t.step('road')
    t.outing.lose(5, 'SWAT')
    w.people[5].arrestedAt = this.now - 5000
    for (let j = 0; j < 5; j++) w.people[j].seat = j
    const gate = jailTurn(w)
    Object.assign(w.van, { ...gate, yaw: Math.PI / 2, speed: 0 })
    t.syncSeats()
    if (mode === 'JailTap') {
      t.leave(who)
      Object.assign(w.people[who], { x: gate.x, z: gate.z - 8, yaw: 0, stamp: 0 })
    }
    if (mode !== 'Rescue') {
      // Present each prompt in range. Real inputs still have to advance all four stages.
      const tick = t.tick.bind(t)
      t.tick = (dt) => {
        const floor = t.jail.view(this.s,who).world!
        const j = floor.jail
        if (j) {
          const at = j.opened ? exitDoor : j.carrier >= 0 ? cellDoor : j.radioUntil ? j.key : intercom
          Object.assign(floor.people[who], at)
          j.guards.forEach((g) => (g.z = -180))
        }
        tick(dt)
      }
    }
  } else if (mode === 'Crash' || mode === 'CPR') {
    t.party.end(true)
    t.step('road')
    for (let j = 0; j < 6; j++) w.people[j].seat = j
    Object.assign(w.van, { x: 22, z: -34, speed: 8, yaw: Math.PI / 2 })
    t.syncSeats()
    if (mode === 'Crash') w.traffic = [{ id: 2, x: 27.08, z: -34, dir: -1, yaw: -Math.PI / 2, speed: 5 }]
    else w.crossings = [{ id: 1, style: 0, x: 25.12, z: -34, yaw: Math.PI }]
    afterLoad(() => t.roll(w.van, { seq: 1, yaw: 0, pitch: 0, go: 1, steer: 0 }, 0.06))
  } else if (mode === 'Scout') {
    t.party.end(true)
    const p = w.people[who]
    afterLoad(() => {
      const q = w.watch!.crowd[0]
      Object.assign(q, { x: p.x, z: p.z - 4 })
      p.yaw = 0
      p.stamp = 0
      p.held = 16
      w.loot.push({ x: p.x, z: p.z, id: p.held, who })
      t.witnesses.tip(q, p)
    })
  } else if (['Heat', 'Hero', 'Hazy', 'Seventh'].includes(mode)) {
    t.party.end(true)
    t.s.outfit = t.s.ride = 0
    t.s.sus = 45
    const p = w.people[who]
    afterLoad(() => {
      p.stamp = 0
      const drinks = mode === 'Hazy' ? 2 : mode === 'Seventh' ? 6 : 0
      for (let j = 0; j < drinks; j++) t.buzz.consume(who, 30)
      p.held = mode === 'Hero' ? 31 : 30
      if (mode === 'Hero') p.buzz = { units: 12, spores: 12, doses: 2, vision: 'props' }
      w.loot.push({ x: p.x, z: p.z, id: p.held, who })
    })
  } else if (mode === 'Trip') {
    t.party.end(true)
    t.buzz.consume(who, 31)
  }
}
process.env.PORT ||= '4464'
process.env.GAME_SPEED = '1'
await import('../server/local-test.ts')
