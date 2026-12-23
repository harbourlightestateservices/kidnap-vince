import {SideTrips} from './side.ts'
import {recordDriving} from './rewards.ts'
import { manual, payload, recoverRide, roadSpeed, serviceBrake, stopRide } from './handling.ts'
import {Commerce} from './commerce.ts'
import { advanceFestival, beginFestival, festivalInput } from './festival/index.ts'
import { completeEvent, leaveStop, select, voteRoute } from './city.ts'
import { cityEnd } from '../shared/blocks.ts'
import { place } from '../shared/city.ts'
import { venueHere } from '../shared/sim.ts'
import { Jail } from './jail.ts'
import { Incidents } from './incident.ts'
import { Rings } from './struggle.ts'
import { Buzz } from './buzz.ts'
import { takeAlley } from './roadChase.ts'
import { checkPhones, reply } from './phone.ts'
import { Banter } from './banter.ts'
import { Hunt } from './hunt.ts'
import {helpCrew} from './crew-support.ts'
import { unpack } from './supplies.ts'
import { Convoy } from './convoy.ts'
import { Party } from './party.ts'
import { Raid } from './raid.ts'
import { insideCover } from '../shared/raid.ts'
import { speedFactor } from '../shared/party.ts'
import { stopFoot, walkFeet } from './footing.ts'
import {
  overlapsRide,
  rideOption,
  emptyWheel,
  setupFleet,
  atWheel,
  vehicleOf,
  vehicleIndex,
  chairAt,
  mountPoint,
  rideSpot,
  capacity,
} from '../shared/fleet.ts'
import { Witnesses } from './witnesses.ts'
import { Outing } from './outing.ts'
import { selectLure } from './fishing.ts'
import { entrance, nearVenue, stopX, inBay, powerChoice } from '../shared/sim.ts'
import { roadAim, rideHandling } from '../shared/sim.ts'
import { newCircuit } from '../shared/karts.ts'
import { courses } from '../shared/circuit-course.ts'
import { driveCircuit, finishGrid, kartRate, resetKart } from './karts.ts'
import { traffic } from './traffic.ts'
import { resolveRoad, trafficContact } from '../shared/road.ts'
import type { Game } from './game.ts'
import { catalog, propGags, names, wear, type Player, active, type GameInput } from '../shared/data.ts'
import {
  angle,
  clamp,
  dist,
  local,
  rel,
  toward,
  pi,
  track,
  roadPoint,
  compareKarts,
  grid,
  driver,
  boarder,
  kartExitAim,
  bay,
  seatAt,
  seatChoice,
  action,
  canWalk,
  destination,
  route,
  doorAt,
  bell,
  type World,
  type Driver,
  type Body,
  type Input,
  type Point,
  type Step,
} from '../shared/sim.ts'
const neutral = () =>
  ({ go: 0, steer: 0, yaw: 0, pitch: 0, seq: -1, brake: false, hold: false, time: -1000 }) as Input & {
    time: number
    homeDelay?: number
  }
const van = () => ({ x: 0, z: 0, yaw: 0, speed: 0 })
function person(i: number): Driver {
  const x = [-3.17, 3.21, 5.1, 5.47, 4.44, 5.28][i],
    z = [0.51, -0.33, 0.5, 2.6, 3.54, -4.73][i]
  return {
    x,
    z,
    yaw: toward({ x, z }, { x: i ? 1 : -1, z: i < 2 ? -1 : 0.61 }),
    pitch: -0.13,
    speed: 0,
    seat: -1,
    kart: -1,
    held: -1,
    carry: -1,
    gate: -1,
    finish: 0,
    progress: -4,
    inside: false,
    stamp: 0,
    pose: 'idle',
    work: 0,
    angle: 0,
    energy: 0,
    tries: 0,
    until: 0,
    extra: 0,
    tag: '',
  }
}
import {scenarioDue,startPaint} from './paintball.ts'
export class Street {
  // Enabled by LocalRoom when entering a single activity. This flag never
  // comes from a client or a saved night.
  practice=false
  side=new SideTrips(this)
  commerce=new Commerce(this)
  rings = new Rings(this)
  jail = new Jail(this)
  incidents = new Incidents(this)
  buzz = new Buzz(this)
  banter = new Banter(this)
  private nextAssist = 0
  hunt = new Hunt(this)
  witnesses: Witnesses
  outing = new Outing(this)
  party = new Party(this)
  convoy = new Convoy(this)
  raid = new Raid(this)
  cooldown = -3
  w: World
  pads = names.map(neutral)
  last = 0
  next = 0
  lastDoor = [-500, -500, -500]
  autoseat = false
  routeIndex = 1
  stalled = 0
  constructor(public game: Game) {
    const s = game.s
    this.last = game.now
    game.phase('WORLD', 0)
    this.w = s.world = {
      step: 'meet',
      since: game.now,
      limit: game.now + 75000,
      van: van(),
      doors: [false, false, false],
      swung: [0, 0, 0],
      people: names.map((_, j) => person(j)),
      loot: s.props.map((id, j) => ({ x: 4.36, z: 1.01 + j * 0.86, id, who: -1 })),
      parked: false,
      join: false,
      delay: 0,
      trackStart: 0,
      warning: '',
      message: '',
      until: 0,
      takeover: false,
      stop: 0,
      round: 0,
      trip: 0,
      sign: 'Harbour Circuit',
      disco: 0,
      checkpoint: van(),
      voiceSeed: game.seed >>> 0,
      zone: 0,
      pattern: 0,
      goal: 0,
    }
    s.event = 3
    const online = s.players.flatMap((p, j) => (p.online ? [j] : []))
    if (online.length) {
      const pos = this.w.people.map((p) => ({ ...p }))
      const order = [
        ...online.filter((i) => i !== 5),
        ...names.map((_, j) => j).filter((j) => j !== 5 && !online.includes(j)),
        5,
      ]
      order.forEach((j, n) => (this.w.people[j] = pos[n]))
    }
    if (s.players[5].online) {
      const groom = this.w.people[5],
        b = bell(s.scene)
      groom.x = b.x - 1.62
      groom.z = b.z + 0.82
      groom.yaw = toward(groom, b)
      groom.pitch = -0.29
    }
    if (s.night) this.w.city = { target:s.night,done:[],visited:[],pin:0,votes:{},outing:0 }
    setupFleet(this.w, s.ride)
    this.hunt.start()
    this.witnesses = new Witnesses(this)
    this.commerce.setup()
  }
  get s() {
    return this.game.s
  }
  get now() {
    return this.game.now
  }
  get wtime() {
    return this.now - this.w.since
  }
  say(message: string) {
    this.w.message = message
    this.w.until = this.now + 3600
  }
  step(step: Step, time = 0) {
    this.w.step = step
    // Send the hand with the results so browsers can render the previews
    // before the winner's clock starts. Picks stay locked until DRAFT.
    if (step === 'places') {
      completeEvent(this)
      this.game.prepareDraft()
    }
    this.w.since = this.now
    this.w.limit = time ? this.now + time : 0
    this.s.epoch++
    this.s.start = this.now
    this.s.end = this.w.limit
    for (const pad of this.pads) {
      pad.go = pad.steer = 0
      pad.hold = false
      pad.sprint = false
      pad.brake = false
    }
  }
  drop(i: number, temporary = false) {
    const seat = this.w.people[i].seat
    if (atWheel(this.w, seat)) delete vehicleOf(this.w, seat).repair
    this.jail.drop(i)
    if (temporary) this.side.disconnected(i)
    else this.side.leave(i,true)
    this.pads[i] = neutral()
    if (this.w.step === 'hunt' && this.w.people[i].seat === 0) {
      this.w.van.speed = 0
      this.w.takeover = true
      this.w.delay = this.now + 6000
    }
    if (this.w.people[i].seat === 0 && this.w.step === 'road') {
      this.w.van.speed = 0
      this.stalled = 0
      // A human may already have driven past several waypoints.
      const points = route(this.w)
      let nearest = Infinity
      for (let j = 1; j < points.length; j++) {
        const a = points[j - 1],
          b = points[j],
          v = this.w.van
        const dx = b.x - a.x,
          dz = b.z - a.z
        const t = clamp(((v.x - a.x) * dx + (v.z - a.z) * dz) / (dx * dx + dz * dz), 0, 1)
        const gap = dist(v, { x: a.x + t * dx, z: a.z + t * dz })
        if (gap <= nearest) {
          nearest = gap
          this.routeIndex = j
        }
      }
      this.w.takeover = true
      this.w.delay = this.now + 8000
      this.say('Driver offline • stopped safely. A passenger can take over.')
    }
  }
  reconnect(i: number) {
    this.side.reconnected(i)
    this.pads[i] = neutral()
    if (this.w.people[i].seat === 0) this.w.takeover = false
  }
  control(p: Player, m: GameInput) {
    const i = names.indexOf(p.id),
      w = this.w,
      a = w.people[i],
      v = m.value as Input,
      prev = this.pads[i]
    if (
      !active(p) ||
      !p.online ||
      m.type !== 'control' ||
      !v ||
      !Number.isSafeInteger(v.seq) ||
      v.seq <= prev.seq ||
      ![v.go, v.steer, v.yaw, v.pitch].every(Number.isFinite)
    )
      return
    const pad = (this.pads[i] = {
      seq: v.seq,
      go: clamp(v.go, -1, 1),
      steer: clamp(v.steer, -1, 1),
      yaw: angle(v.yaw),
      pitch: clamp(v.pitch, -1.28, 1.28),
      brake: v.brake === true,
      sprint: v.sprint === true,
      hold: v.hold === true,
      time: this.now,
      homeDelay: w.step === 'house' && Number.isFinite(m.at) && m.at! > this.now-410
        ? clamp(this.now-m.at!, 0, 185) : undefined,
    })
    if (this.buzz.control(i, pad, v.use)) return
    if (
      !w.jail &&
      typeof v.use === 'string' &&
      (v.use.startsWith('say:') ||
        v.use.startsWith('buy:') ||
        v.use === 'give' ||
        v.use.startsWith('text') ||
        v.use.startsWith('warn') ||
        v.use === 'answer' ||
        v.use === 'funds'||v.use === 'callback')
    ) {
      reply(this, i, v.use, m.at)
      return
    }
    if (a.ring) {
      pad.go = pad.steer = 0
      pad.hold = false
      if (typeof v.use === 'string') this.rings.tap(i, v.use, m.at)
      return
    }
    if(this.jail.control(i,v.use))return
    if(typeof v.use==='string'&&v.use.startsWith('route:'))return voteRoute(this,i,v.use)
    if(this.side.control(i,v.use))return
    if (this.now >= a.stamp - 250) {
      a.pitch = pad.pitch
      a.yaw = pad.yaw
    }
    if (w.step === 'activity' && w.stop === 6 && a.inside && a.carry === 6 && !w.raid)
      selectLure(a, pad.steer, this.now)
    if (!w.incident && (w.jail || (typeof v.use === 'string' && v.use.startsWith('jail')))) {
      this.jail.input(i, v.use)
      return
    }
    const recover = v.use === 'outfit' && this.s.outfit === 4
    if (typeof v.use !== 'string' || !v.use || (!recover && this.now < (a.stumble || 0))) return
    if (this.now < a.stamp) {
      // A quick second tap can arrive while the short step-out animation is
      // playing. Only the matching exit is reversible. The ride must still
      // be in reach and the requested seat free (checked below).
      if (!v.use.startsWith('board') || a.seat >= 0 || w.incident ||
          a.gesture?.kind !== 'exit' || a.stamp !== a.gesture.at + 140) return
    }
    if(/^(?:local|bag|shop|job|social|stow|share|trade|pizza|snap):/.test(v.use))return this.commerce.input(i,v.use)
    if (v.use === 'search') {
      this.buzz.search(i)
      return
    }
    if (v.use === 'exit' || v.use.startsWith('board')) {
      const option = rideOption(w, i)
      if (!option || option.id !== v.use) return
      const seat = a.seat
      if (seat < 0) this.sit(i, option.seat)
      else if (w.incident && action(w, i, this.s)?.id === 'exit') this.incidents.use(i, 'exit')
      else if (w.step === 'hunt' && w.hunt?.parked[vehicleIndex(w, seat)]) this.hunt.leave(i)
      else this.leave(i)
      if (a.seat !== seat) {
        if (!w.incident && (w.step === 'road' || w.step === 'hunt' || w.raid)) a.stamp = this.now + 140
        pad.go = pad.steer = 0
        pad.hold = pad.brake = false
        if (w.raid) this.raid.vehicleChanged(i)
      }
      return
    }
    if (w.incident) {
      this.incidents.use(i, v.use)
      return
    }
    if (w.raid && w.zone !== 3) {
      const chase = w.raid.pursuit
      if (v.use === 'distract') return this.raid.distract(i)
      if (v.use === 'ski' && chase?.kind === 'sea') {
        chase.boarded[i] = true
        return
      }
      // Assist is a held driving input. It has no interaction cooldown.
      if (v.use === 'guide' && chase?.kind === 'road') return
      if (v.use === 'alley' && chase?.kind === 'road') {
        takeAlley(this, i)
        return
      }
      if (v.use === 'shelter' && a.seat < 0 && chase?.kind !== 'sea') {
        this.raid.shelter(i)
        return
      }
      if (w.raid.hiding?.[i]?.inside && !['item', 'burst', 'kit', 'outfit', 'power'].includes(v.use)) return
      if (v.use === 'duck' && chase?.kind === 'road' && a.seat >= 0 && !atWheel(w, a.seat)) {
        a.stance = a.stance ? undefined : 'crouch'
        return
      }
    }
    if (v.use === 'outfit' || v.use === 'kit') {
      unpack(this, i, v.use)
      return
    }
    if (w.step === 'hunt') {
      if (v.use === 'reset' && atWheel(w, a.seat)) {
        this.hunt.reset(vehicleIndex(w, a.seat))
        this.syncSeats()
        a.stamp = this.now + 600
        return
      }
      if (v.use.startsWith('errand:')) {
        this.hunt.collect(i,v.use)
        return
      }
      if (v.use === 'dismount') {
        this.hunt.leave(i)
        return
      }
      if (v.use === 'guide') return
    }
    if(w.city&&w.step==='road'&&v.use==='guide')return
    if(w.step==='activity'&&w.festival&&v.use.startsWith('fest:'))return festivalInput(this,i,v.use.slice(5))
    if (this.party.input(i, v.use)) return
    if(w.festival&&w.step==='activity')return
    if (v.use === 'power' && w.zone !== 3 && !p.used && (p.status || w.step === 'squad')) {
      const choice = powerChoice(this.s.pool, p.status)
      if (choice === undefined) return
      p.used = true
      p.power = choice
      if (choice === 0) {
        p.status = ''
        this.buzz.consume(i, 32)
      }
      this.say(
        p.id +
          ' • ' +
          ['Water cleared Brain Freeze', 'Warm hands • slower detection', 'Chicken retry armed'][choice],
      )
      return
    }
    if (v.use === 'reset' && w.step === 'road' && atWheel(w, a.seat)) {
      if (w.fleet!.length > 1) {
        this.convoy.reset(vehicleIndex(w, a.seat))
        this.syncSeats()
        a.stamp = this.now + 1100
        return
      }
      recoverRide(w.van, w.checkpoint)
      this.routeIndex = 1
      this.syncSeats()
      this.say('Back at the last safe stop')
      a.stamp = this.now + 1700
      return
    }
    if (v.use === 'reset' && a.kart >= 0 && w.step === 'race' && !a.finish) {
      resetKart(w, a, this.now)
      return
    }
    if (v.use === 'honk' && a.seat >= 0 && w.step === 'road') {
      this.say(p.id + ' • squeeeeak! +2 Sus')
      this.game.log('Van squeak', 2)
      w.disco++
      a.stamp = this.now + 1250
      return
    }
    const hit = action(w, i, this.s)
    // Accept the old precise parking input from a client still on the previous build.
    if (hit?.id === 'enterVenue') {
      if (v.use === hit.id) this.enterVenue(a)
      else if (
        v.use === 'park' &&
        a.seat === 0 &&
        w.fleet?.length === 1 &&
        Math.abs(w.van.speed) < 1.3 &&
        inBay(w)
      ) {
        Object.assign(w.van, destination(w), { yaw: Math.PI / 2 })
        this.park()
      }
      return
    }
    if (!hit || hit.id !== v.use) return
    const id = hit.id,
      n = Number(id.at(-1))
    if (id === 'grab' || id === 'help') {
      if (id === 'grab') this.party.grab(i)
      return
    }
    if (id.startsWith('phone')) this.witnesses.knock(i, n)
    else if (id.startsWith('open') || id.startsWith('close')) {
      this.door(n, id.startsWith('open'))
      a.gesture = { kind: n === 2 ? 'slide' : 'door', x: hit.x, z: hit.z, at: this.now }
    }
    else if (id.startsWith('seat')) {
      const j = Math.min(2, n)
      if (!w.ride && this.now - this.lastDoor[j] < 260) return
      this.sit(i, n)
    } else if (id === 'store') {
      const x = w.loot.find((l) => l.who === i)
      if (x) x.who = -2
      a.held = -1
      this.say('Supplies loaded • impeccable packing')
    } else if (id.startsWith('pick')) {
      const item = w.loot[Number(id.slice(4))]
      if (!item || item.who !== -1) return
      a.held = item.id
      item.who = i
      this.party.feed(i, 'In your pocket')
    } else if (id === 'call') {
      this.say(
        p.id +
          ' • ' +
          (w.step === 'hunt'
            ? 'Left at the lights!'
            : w.van.z > -25
              ? 'Right at the lights!'
              : 'Look for ' + w.sign + '!'),
      )
    } else if (id === 'takeover') {
      const wheel = emptyWheel(w, a.seat)
      if (wheel >= 0) a.seat = wheel
      else if (w.takeover && a.seat > 0) {
        const j = driver(w)
        if (j >= 0) w.people[j].seat = a.seat
        a.seat = 0
      } else return
      if (a.seat === 0) w.takeover = false
      a.stance = undefined
      if (w.raid) this.raid.vehicleChanged(i)
      this.syncSeats()
      this.say(p.id + ' has the wheel')
    } else if (id.startsWith('kart')) this.mount(i, n)
    else if (id === 'leavekart') this.dismount(i)
    else this.outing.use(i, id)
    // These actions use the contest's recovery clock. An early second
    // click must not delay a shot after the ready cue.
    if (id === 'fire' || id === 'throw' || id === 'cast' || id === 'brace') return
    a.stamp = Math.max(a.stamp, this.now + 320)
  }
  dismount(i: number) {
    const w = this.w,
      p = w.people[i]
    const pt = { x: p.x, z: p.z - 1.08 }
    if (canWalk(pt, w.van, w) && !insideCover(w, pt)) p.z = pt.z
    p.yaw = toward(p, kartExitAim(p))
    p.pitch = -0.11
    p.kart = -1
    p.speed = 0
    w.trackStart = 0
    p.stamp = this.now + 490
  }
  door(j: number, open: boolean) {
    if (open === this.w.doors[j]) return
    this.w.doors[j] = open
    this.lastDoor[j] = this.now
    this.w.swung[j] = this.now
  }
  sit(i: number, n: number) {
    const w = this.w,
      p = w.people[i]
    if (n < 0 || n >= 6 || boarder(w, n) >= 0 || p.seat !== -1) return
    stopFoot(p)
    p.stance = undefined
    p.kart = -1
    if (i === 5) w.join = true
    if (!w.ride && !w.raid && w.step !== 'road' && w.step !== 'hunt') this.door(Math.min(2, n), true)
    if (n === 0) w.takeover = false
    const from = { x: p.x, z: p.z }
    p.seat = n
    p.speed = 0
    p.yaw = 0
    p.pitch = -0.115
    p.stamp = this.now + 640
    this.syncSeats()
    // Summoning a distant NPC is an instant transfer, not a climb across the map.
    if (dist(from, p) < 3.8) p.gesture = { kind: 'board', at: this.now, ...from }
  }
  syncSeats() {
    const w = this.w
    for (const p of w.people)
      if (p.seat >= 0) {
        const a = chairAt(w.ride || 0, p.seat)
        Object.assign(p, local(vehicleOf(w, p.seat), a.x, a.z))
      }
  }
  leave(i: number) {
    const w = this.w,
      p = w.people[i],
      seat = p.seat
    if (seat < 0) return
    const v = vehicleOf(w, seat),
      j = Math.min(2, seat)
    const [x, z] = doorAt(j)
    const options = w.ride ? [rideSpot(w, seat)] : [local(v, x * 1.74, z), local(v, x * 1.57, z + 0.56)]
    const { halfWidth, halfLength } = rideHandling[w.ride || 0]
    for (const d of [0.65, 1, 1.5]) {
      for (const sign of [1, -1]) {
        for (const along of [0, halfLength * 0.76, -halfLength * 0.76])
          options.push(local(v, sign * (halfWidth + d), along))
        options.push(local(v, 0, sign * (halfLength + d)))
      }
    }
    const q = options.find(
      (pt) =>
        canWalk(pt, v, w, true) &&
        !insideCover(w, pt) &&
        !w.fleet?.some((other) => other !== v && overlapsRide(w, other, pt)),
    )
    if (!q) return
    const transit = w.step === 'road' || w.step === 'hunt' || !!w.raid
    if (atWheel(w, seat)) {
      stopRide(v)
      if (seat === 0) w.wheel = 0
    }
    if (!w.ride && !transit) this.door(j, true)
    p.gesture = { kind: 'exit', at: this.now, x: p.x, z: p.z }
    Object.assign(p, q, {
      lastSeat: seat,
      seat: -1,
      speed: 0,
      stance: undefined,
      yaw: toward(q, transit ? v : entrance(w)),
      pitch: -0.09,
      stamp: this.now + (transit ? 290 : 550),
    })
  }
  walkRoad(dt: number) {
    const { w, s, now } = this
    for (const [i, p] of w.people.entries()) {
      if (w.city?.guests?.[i]||p.seat >= 0 || !active(s.players[i]) || p.stamp > now || (w.hunt && i === 5)) continue
      if (!s.players[i].online) {
        const seat = p.lastSeat
        if (seat !== undefined && boarder(w, seat) < 0) this.sit(i, seat)
        else this.autoBoard(i, dt, true)
        continue
      }
      const pad = this.pads[i]
      if (now - pad.time < 410) this.walk(p, pad.go, pad.steer, dt)
      else this.walk(p, 0, 0, dt)
    }
  }
  regroup() {
    const w = this.w
    for (const [i, p] of w.people.entries()) {
      if (p.seat >= 0 || p.lastSeat === undefined || !active(this.s.players[i])) continue
      const v = vehicleOf(w, p.lastSeat)
      if (w.hunt ? p.x > -5.3 && p.x < 6.9 && p.z > -20.9 && p.z < 21.3 : dist(p, v) < 14) continue
      const q = w.hunt ? { x: 2 + i * 0.65, z: 1 } : local(v, 2.1, 0)
      Object.assign(p, q, { yaw: toward(q, w.hunt ? w.people[5] : entrance(w)), speed: 0 })
    }
  }
  private awayFromCrew(i:number){
    const c=this.w.city,a=this.s.players[i]
    return !!(c&&active(a)&&((a.online||this.side.returning(i))&&c.guests?.[i]||a.online&&c.acts?.[i]))
  }
  private launchWhenReady(){
    const {w,s}=this,c=w.city,r=c?.gather
    if(!c||!r)return false
    const a=s.players[r.host],p=w.people[r.host]
    if(this.now>=r.until||!a.online||!active(a)||this.awayFromCrew(r.host)||venueHere(w,p)?.id!==r.place){
       delete c.gather
       return false
    }
    if(s.players.some((_,i)=>this.awayFromCrew(i)))return false
    delete c.gather
    this.enterVenue(p)
    return true
  }
  enterVenue(who?:Driver) {
    const w = this.w
    if (w.city && who) {
      const q=venueHere(w,who)
      if(!q)return
      const host=w.people.indexOf(who),c=w.city
      if(host<0||this.awayFromCrew(host))return
      const away=this.s.players.flatMap((_,j)=>this.awayFromCrew(j)?[j]:[])
      if(away.length){
        if(c.gather){
          if(c.gather.host===host){
            delete c.gather
            this.party.feed(host,'Regroup cancelled')
          }else this.party.feed(host,names[c.gather.host]+' is waiting at '+place(c.gather.place).name)
          return
        }
        c.gather={host,place:q.id,until:this.now+90000}
        this.party.feed(host,'Waiting for '+away.map(j=>names[j]).join(', ')+' · stay at the door')
        for(const j of away)this.party.feed(j,names[host]+' is ready for '+q.game+' · finish your visit to regroup')
        return
      }
      delete c.gather
      c.personalPins={}
      select(w,q.id)
      w.city.votes={}
    }
    const door = entrance(w)
    w.fleet!.forEach((_, k) => this.convoy.park(k))
    this.park()
    if (this.s.phase==='PAINTBALL'||(w.city && w.step === 'house')) return
    // Keep each player's seat preference for the return trip. Everyone starts
    // clear of traffic, facing the entrance, including players from other rides.
    for (const [i, p] of w.people.entries()) {
      if (!active(this.s.players[i])) continue
      if (p.seat >= 0) p.lastSeat = p.seat
      Object.assign(p, {
        seat: -1,
        speed: 0,
        x: door.x + ((i % 3) - 1) * 1.12,
        z: door.z + (w.trip>=10?1:-1)*(1.25+Math.floor(i/3)*0.93),
        yaw: w.trip>=10?0:Math.PI,
        pitch: -0.12,
        stamp: this.now,
      })
    }
    if(w.trip>=10){beginFestival(this);return}
    if (w.step !== 'house') this.say(w.sign + ' • walk in together')
  }
  park() {
    const w = this.w
    w.van.speed = 0
    this.regroup()
    w.parked = true
    w.takeover = false
    this.stalled = 0
    this.syncSeats()
    w.van.slide = 0
    w.checkpoint = { ...w.van }
    w.chase = undefined
    this.party.scatter()
    this.goInside()
  }
  startSquad() {
    if(!this.practice)this.raid.begin()
  }
  goInside() {
    const w = this.w
    if (w.stop) {
      this.outing.arrive()
      return
    }
    this.s.event=3
    // Sample without consuming the prize or incident random stream.
    w.course = (this.game.seed >>> 0) % courses.length
    this.step('park', 80000)
    this.say('Parked • walk in under the chequered sign')
  }
  mount(i: number, n: number) {
    const p = this.w.people[i]
    if (p.seat >= 0 || p.kart >= 0 || this.w.people.some((q) => q.kart === n)) return
    Object.assign(p, grid(n))
    p.circuit = newCircuit()
    p.slide = 0
    p.kart = n
    p.angle = pi / 2
    p.yaw = 0
    p.pitch = -0.085
    p.gate = -1
    p.progress = p.x - 44
    p.finish = 0
    p.speed = 0
  }
  walk(p: Driver, go: number, right: number, dt: number) {
    if (this.now < (p.stumble || 0)) {
      p.speed = 0
      return
    }
    right += Math.abs(go) * (p.sway || 0)
    const w = this.w
    const i = w.people.indexOf(p),
      u = this.pads[i],
      sprint =
        u?.sprint &&
        this.s.players[i]?.online &&
        this.now - u.time < 410 &&
        !u.brake &&
        w.chase?.holder !== i &&
        !w.raid?.hiding?.[i]?.inside &&
        !w.incident?.carrying,
      m = Math.max(1, Math.hypot(go, right)),
      f = (3.62 * dt * speedFactor(p, this.now, sprint)) / m,
      dx = (Math.sin(p.yaw) * go + Math.cos(p.yaw) * right) * f,
      dz = (-Math.cos(p.yaw) * go + Math.sin(p.yaw) * right) * f
    walkFeet(w, p, dx, dz, dt, this.now)
    if (sprint && !p.stance && p.speed > 2.8) p.noisyUntil = Math.max(p.noisyUntil || 0, this.now + 600)
  }
  approach(p: Driver, to: Point, dt: number) {
    if (dist(p, to) < 0.35) {
      p.speed = 0
      return true
    }
    p.yaw = toward(p, to)
    this.walk(p, 0.8, 0, dt)
    return false
  }
  autoBoard(i: number, dt: number, summoned: boolean) {
    const w = this.w,
      p = w.people[i]
    if (!summoned && this.wtime < 1200 + i * 630) return

    // Fill passenger seats first so teammates can still drive the other vehicles.
    const waiting = this.s.players.some((a, j) => active(a) && a.online && w.people[j].seat < 0)
    const free = [5, 4, 3, 2, 1, 0].filter((n) => boarder(w, n) < 0)
    const slot = !waiting && driver(w) < 0 ? 0 : (free.find((n) => !atWheel(w, n)) ?? free[0])
    if (slot === undefined || (slot === 0 && waiting && !this.autoseat)) return

    // Check before pathfinding: a blocked exit may never reach the street.
    if (summoned || this.wtime > (w.ride ? 15000 + i * 250 : 18000 + i * 240)) {
      this.sit(i, slot)
      return
    }
    if (w.step === 'return') {
      if (p.kart >= 0) {
        this.dismount(i)
        return
      }
      if (p.z > -22.1) {
        if (!w.stop && p.z > -12) {
          const q = roadPoint(p)
          this.approach(p, track(q.t + 2.95), dt)
          return
        }
        if (w.stop === 2 && p.z > -14) {
          this.approach(
            p,
            { x: stopX(w.trip) + (p.x < stopX(w.trip) ? -2.19 : 2.19), z: p.z > -10 ? -10.6 : -15.4 },
            dt,
          )
          return
        }
        this.approach(p, w.stop ? { x: stopX(w.trip), z: -22.48 } : kartExitAim(p), dt)
        return
      }
      if (p.z > -25.7) {
        this.approach(p, { x: stopX(w.trip), z: -26.4 }, dt)
        return
      }
    }
    if (w.ride) {
      const to = rideSpot(w, slot),
        me = rel(w.van, p)
      if (dist(p, to) < 0.65) {
        this.sit(i, slot)
        return
      }
      if (Math.sign(me.x) !== Math.sign(rel(w.van, to).x) && Math.abs(me.z) < 3.4)
        this.approach(p, local(w.van, me.x, me.z < 0 ? -3.62 : 3.62), dt)
      else this.approach(p, to, dt)
      return
    }
    const n = Math.min(2, slot),
      [x, z] = doorAt(n),
      to = local(w.van, x * 1.66, z)
    const me = rel(w.van, p)
    if (Math.sign(me.x) !== Math.sign(x) && Math.abs(me.z) < 3.19) {
      this.approach(p, local(w.van, me.x, 3.72), dt)
      return
    }
    if (Math.sign(me.x) !== Math.sign(x) || Math.abs(me.x) < 1.48) {
      this.approach(p, local(w.van, x * 1.72, 3.72), dt)
      return
    }
    if (this.approach(p, to, dt)) {
      this.door(n, true)
      if (this.now - this.lastDoor[n] > 450 && this.now >= this.next) {
        this.sit(i, slot)
        this.next = this.now + 310
      }
    }
  }
  roll(v: Body, u: Input, dt: number, kart = false, motorist = driver(this.w),guided=false) {
    if (!kart && v.damage) {
      const pad = this.pads[motorist]
      const holding = !!(this.s.players[motorist]?.online && pad?.brake && this.now - pad.time < 410 &&
        u.brake && !pad.go && !pad.hold && !guided && !this.w.raid && !this.w.incident && !this.w.jail)
      if (serviceBrake(v, dt, holding)) this.party.feed(motorist, 'Repairs complete · full power')
    }
    const call = this.w.people[motorist]?.phone
    if (
      !kart &&
      !this.w.raid &&
      !this.w.incident &&
      call &&
      !call.paused &&
      ['visit', 'home'].includes(call.state)
    ) {
      u = { ...u, go: 0, steer: 0, brake: true }
    }
    const ride = rideHandling[this.s.ride] ?? rideHandling[0],
      person = this.w.people[motorist],
      boost = (person?.boostUntil ?? 0) > this.now && u.go > 0 && !u.brake,
      // A tow reduces drag at racing speed. A pad or a drift burst already
      // exceeds that speed, so neither can stack with a slipstream.
      limit = (kart ? 15 + (boost ? 0 : 1.65 * (person?.circuit?.draft ?? 0)) : ride.speed) * (boost ? 1.27 : 1),
      target = u.brake ? 0 : u.go < 0 ? u.go * limit * 0.35 : Math.min(u.go * limit, kart ? limit : roadSpeed(v, limit)),
      turn = ride.turn,
      end = this.w.step === 'hunt' || this.w.raid?.interrupted === 'hunt' ? 230 : this.w.city?cityEnd:stopX(this.w.trip) + 23
    // During the hunt, Hold supplies the steering itself. In the city
    // the GPS marks its own inputs as guided, even when Hold stays down
    // while a player takes back the wheel with the stick.
    const assisted = guided || !!(u.hold && this.w.hunt)
    const steering = this.w.city && !kart && !assisted && this.s.players[motorist]?.online
    const cargo = steering ? payload(this.w, v) : 0
    if (!steering && v.drift) delete v.drift
    // A parked car can get pushed into a wall, then rebound into the
    // same motorist during a later substep. Resolve the contacts without
    // treating that involuntary movement as a crash caused by the player.
    const parked = (!u.go || u.brake) && Math.hypot(v.speed, v.slide || 0) < 0.04
    // Even a boosted bike moves less than half its width per contact check.
    const steps = Math.max(1,Math.ceil(dt * 50)),
      h = dt / steps
    for (let j = 0; j < steps; j++) {
      let yaw:number,slide:number
      if (steering) {
        const pose=manual(v,u,ride,h,target,boost,cargo,this.s.season===2)
        yaw=pose.yaw
        slide=pose.slide
        if(v===this.w.van)this.w.wheel=v.steering
      }else{
        if(!kart&&this.w.city){
          v.steering=u.steer
          v.braking=!!u.brake&&Math.abs(v.speed)>.12
        }
      const acc = u.brake
        ? kart ? 19 : 14
        : !u.go
          ? 3.2
          : v.speed * u.go < 0
            ? 11
            : Math.abs(v.speed) > Math.abs(target)
              ? 4.6
              : boost
                ? 11
                : kart
                  ? 9.2
                  : ride.acc
      v.speed += clamp(target - v.speed, -acc * h, acc * h)
      // More steering lock at walking speed. A long vehicle needs to be
      // able to reverse away from the kerb and make a tight city turn.
      const lock = this.w.city ? 4 + 2.8 * clamp((Math.abs(v.speed)-3.6)/4,0,1) : 6.8
      const rate = kart ? kartRate(v.speed, u.go)
        : Math.sign(v.speed) * clamp((Math.abs(v.speed) * turn) / lock, 0, turn)
      yaw = angle(v.yaw + u.steer * rate * h)
      slide = (v.slide || 0) * Math.exp(-h * (kart ? 6 : 8))
      }
      const to: Body = {
        ...v,
        x: v.x + (Math.sin(yaw) * v.speed + Math.cos(yaw) * slide) * h,
        z: v.z + (-Math.cos(yaw) * v.speed + Math.sin(yaw) * slide) * h,
        slide: Math.abs(slide) > 0.01 ? slide : 0,
        yaw,
      }
      if (!kart) {
        const car = trafficContact(to, this.s.ride, this.w.traffic, this.now)
        const hit = resolveRoad(to, v, end, this.s.ride, !!this.w.city && !this.w.hunt, this.now, !parked)
        const stopped = !parked && this.incidents.contact(to, motorist, car, hit)
        if (this.w.city && !this.practice)
          recordDriving(this, motorist, Math.hypot(to.x - v.x, to.z - v.z), assisted,
            stopped || !!car || to.bumpAt === this.now)
        if (stopped) {
          Object.assign(v, to)
          break
        }
      }
      Object.assign(v, to)
    }
  }
  autoDrive(dt: number) {
    const w = this.w,
      v = w.van,
      x = v.x,
      z = v.z,
      dest = roadAim(w, v),
      gap = dist(v, destination(w)),
      diff = angle(toward(v, dest) - v.yaw)
    w.wheel = clamp(diff * 2.2, -1, 1)
    this.roll(
      v,
      {
        seq: 0,
        go: gap < 1.9 ? 0 : Math.min(w.stop ? 0.8 : 0.56, Math.max(0.18, gap * 0.068)),
        steer: w.wheel,
        pitch: 0,
        yaw: 0,
        brake: gap < 1.9,
      },
      dt,
    )
    if (inBay(w) && Math.abs(v.speed) < 1.3) {
      this.park()
      return
    }
    // A wheel pressed into a wall can regain a little speed between
    // contact solves. Passengers still need to take over if it barely moves.
    this.stalled = Math.hypot(v.x - x, v.z - z) < 0.3 * dt ? this.stalled + dt : 0
    if (this.stalled >= 2) {
      w.takeover = true
      w.delay = this.now + 8000
      this.say('Ride stuck • take the wheel or return to the last stop')
    }
  }
  gridBot(i: number, dt: number) {
    const w = this.w,
      p = w.people[i]
    if (p.seat >= 0) {
      if (this.wtime > 600 + i * 270) this.leave(i)
      return
    }
    if (p.kart >= 0 || p.stamp > this.now) return
    const r = rel(w.van, p)
    if (p.z < -26.3 && r.x < 0 && Math.abs(r.z) < 3.2) {
      this.approach(p, local(w.van, -1.94, -3.6), dt)
      return
    }
    if (p.z < -26.3 && r.x < 1.64) {
      this.approach(p, local(w.van, 1.99, -3.65), dt)
      return
    }
    if (p.z < -22.8) {
      this.approach(p, { x: 36, z: p.z < -26.75 ? -26.14 : -21.94 }, dt)
      return
    }
    const n = [5, 4, 3, 2, 1, 0].find((k) => !w.people.some((q) => q.kart === k))
    if (n !== undefined && this.approach(p, grid(n), dt)) this.mount(i, n)
  }
  race(i: number, u: Input, dt: number, bot: boolean) {
    driveCircuit(this, i, u, dt, bot)
  }
  finish() {
    const w = this.w,
      s = this.s,
      order = this.game
        .shuffle(this.game.live.filter((a) => w.people[names.indexOf(a.id)].kart >= 0))
        .sort((a, b) => compareKarts(w.people[names.indexOf(a.id)], w.people[names.indexOf(b.id)]))
    s.order = order.map((a) => a.id)
    for (const [i, p] of order.entries()) {
      finishGrid(w.people[names.indexOf(p.id)], i + 1)
      p.score = order.length - i
      p.total += p.score
      p.history.push(p.score)
    }
    this.step('places', 4700)
    if (s.order.length) this.say(s.order[0] + ' wins Harbour Circuit')
  }
  nextLeg() {
    const w = this.w
    leaveStop(this)
    w.festival=undefined
    w.goal = 0
    this.step('return', 95000)
    this.say('Back to your ride • time to roll')
    for (const p of w.people) {
      if (p.inside && w.stop === 2) {
        p.x = stopX(w.trip) + (w.people.indexOf(p) - 2.5) * 0.85
        p.z = -18
        p.yaw = 0
      }
      if (p.inside && [6, 8].includes(w.stop)) {
        p.z = w.stop === 6 ? -14.36 : p.z - 0.93
        p.yaw = 0
      }
      p.inside = false
      p.speed = 0
      // A raid can restore a visitor on the edge of the cover that
      // reappears when the event finishes. Find the nearest open footing.
      if (w.city && p.kart < 0 && p.seat < 0 && insideCover(w, p)) {
        clearance: for (let ring = 1; ring <= 16; ring++) {
          for (let i = 0; i < 16; i++) {
            const a = i * Math.PI / 8
            const foot = { x: p.x + Math.sin(a) * ring * .22, z: p.z - Math.cos(a) * ring * .22 }
            if (canWalk(foot, w.van, w) && !insideCover(w, foot)) {
              Object.assign(p, foot)
              break clearance
            }
          }
        }
      }
    }
  }
  tick(dt: number) {
    if (scenarioDue(this))return startPaint(this.game)
    const cut = this.w.surprise
    if(cut && (this.w.step!=='meet'||this.now-cut.at>=1670||dist(this.w.people[5],cut)>.62||dist(this.w.people[cut.lead],cut.from)>.62))delete this.w.surprise
    for (const p of this.w.people)
      if (p.gesture && this.now - p.gesture.at > 1300) delete p.gesture
    if (this.w.effects?.length) this.w.effects = this.w.effects.filter((e) => e.end > this.now)
    this.party.movement(dt)
    this.rings.tick()
    if (!this.practice) {
      this.buzz.tick(dt)
      if (this.jail.tick(dt)) return
      checkPhones(this, dt)
      if (
        !this.w.raid &&
        this.w.step !== 'house' &&
        this.s.players.every((a) => !active(a)) &&
        this.s.players.some((a) => a.sentHome)
      ) {
        this.game.morning()
        return
      }
      this.witnesses.tick(dt)
      this.banter.tick()
      if(this.now>=this.nextAssist){
        helpCrew(this)
        this.nextAssist=this.now+300
      }
      traffic(this.w, this.now, dt, this.s.players)
      if (this.incidents.tick(dt)) return
      if (this.raid.tick(dt)) return
    }
    if (advanceFestival(this,dt)) return
    if(!this.practice)this.commerce.tick(dt)
    this.side.tick(dt)
    if(this.practice&&this.w.step==='road')return
    if(this.w.raid)return
    if (this.w.step === 'hunt') {
      this.hunt.tick(dt)
      return
    }
    if (this.w.step === 'meet' && this.w.chase) {
      this.party.tick(dt)
      return
    }
    if (this.w.step === 'road') {
      this.walkRoad(dt)
      if(this.launchWhenReady())return
      const w = this.w
      if (
        !w.city && w.people.some(
          (p, i) =>
            p.seat < 0 &&
            this.s.players[i].online &&
            active(this.s.players[i]) &&
            nearVenue(w, p) &&
            p.z >= -25.3 &&
            Math.abs(p.x - entrance(w).x) < 2.65,
        )
      ) {
        this.enterVenue()
        return
      }
    }
    if (this.w.step === 'road' && (this.w.city || this.w.fleet!.length > 1)) {
      this.convoy.tick(dt)
      return
    }
    const w = this.w,
      s = this.s,
      humans = s.players.map((p) => p.online),
      due = w.limit > 0 && this.now >= w.limit
    if (w.step === 'places') {
      if (due) {
        w.step = 'prizes'
        this.game.draftTurn()
      }
      return
    }
    if (w.step === 'prizes') return
    const boarding = w.step === 'meet' || w.step === 'return'
    const humanDriving =
      boarding && s.players.some((a, i) => a.online && active(a) && atWheel(w, w.people[i].seat))
    for (let i = 0; i < 6; i++) {
      const p = w.people[i],
        bot = !humans[i],
        pad = this.pads[i],
        u = this.now - pad.time < 410 ? pad : neutral()
      if (!active(s.players[i])) continue
      if (w.step === 'activity' || w.step === 'house') {
        this.outing.tick(i, dt, bot, u)
        continue
      }
      if (w.step === 'race') {
        this.race(i, u, dt, bot)
        continue
      }
      if (w.step === 'road') {
        if (p.seat === 0) {
          if (w.takeover && this.now >= w.delay) {
            w.takeover = false
            if (this.stalled >= 2) {
              recoverRide(w.van, w.checkpoint)
              this.routeIndex = 1
              this.stalled = 0
              this.say('Back at the last stop • trying the route again')
            }
          }
          if (!w.takeover) {
            if (bot) this.autoDrive(dt)
            else {
              w.wheel = u.steer
              this.roll(w.van, { ...u, steer: clamp(u.steer + (p.sway || 0), -1, 1) }, dt)
              if (w.incident) return
            }
          }
        }
        continue
      }
      const summoned = humanDriving && bot && !s.players[i].nick && p.seat < 0
      if (p.stamp > this.now && !summoned) continue
      if (bot || (this.autoseat && boarding)) {
        if (boarding && p.seat < 0) this.autoBoard(i, dt, summoned)
        else if (w.step === 'park' || w.step === 'grid') this.gridBot(i, dt)
      } else if (p.seat < 0 && p.kart < 0) this.walk(p, u.go, u.steer, dt)
    }
    if (boarding) {
      if (w.step === 'meet' && w.join && w.warning === '') {
        w.warning = 'banner'
        this.say('SURPRISE, VINCE! • Your ride is here.')
      }
      if (due && !this.autoseat) {
        this.autoseat = true
        this.say('Last call! The crew saves you a seat.')
        this.game.log('Late departure', 4)
        w.limit = this.now + 9500
      }
      if (due && this.autoseat && this.now >= w.limit)
        for (const [i, p] of w.people.entries())
          if (p.seat < 0 && active(s.players[i]))
            this.sit(i, [0, 1, 2, 3, 4, 5].find((n) => boarder(w, n) < 0) ?? -1)
      if (
        w.people.every((p, i) => p.seat >= 0 || !active(s.players[i])) &&
        w.people.every((p) => p.stamp < this.now)
      ) {
        for (let i = 0; i < 3; i++) this.door(i, false)
        if (w.step === 'return') this.outing.depart()
        else if (s.props.length) {
          for (const l of w.loot) if (!l.ground && l.who === -1) l.who = -2
          const extra = s.props.reduce((t, n) => t + catalog.prop[n].modifier, 0)
          this.game.log(s.props.map((n) => propGags[n]).join(' '), extra)
        }
        if(w.city&&w.step!=='return')select(w,w.city.pin)
        this.convoy.start()
        this.step('road')
        this.routeIndex = 1
        this.autoseat = false
        w.takeover = driver(w) < 0
        this.say(w.takeover ? 'Driver needed • take the wheel' : 'All aboard • ' + (w.city?place(w.city.pin).name+' • Map to change':w.sign))
      }
    } else if (w.step === 'activity' || w.step === 'house') this.outing.after()
    else if (w.step === 'road') this.syncSeats()
    else if (w.step === 'park' || w.step === 'grid') {
      const ready = w.people.filter((p, i) => p.kart >= 0 && active(s.players[i])).length
      if (due && !ready) {
        this.nextLeg()
        this.say('No racers checked in • back to the van')
        return
      }
      if (w.step === 'park' && w.people.some((p, i) => active(s.players[i]) && p.z > -23 && p.seat < 0))
        this.step('grid', Math.max(1, w.limit - this.now))
      if (w.step === 'grid' && (ready >= this.game.live.length || (ready > 0 && due)) && !w.trackStart) {
        w.trackStart = this.now + 3500
        this.say('All karts ready')
      }
      if (w.trackStart && this.now >= w.trackStart) {
        for (const p of w.people) p.angle = pi / 2
        this.step('race', 145000)
        this.say('GO • Stay on the gas through turns to charge a drift')
      }
    } else if (
      w.step === 'race' &&
      (due || w.people.every((p, i) => p.finish || p.kart < 0 || !active(s.players[i])))
    )
      this.finish()
  }
}
