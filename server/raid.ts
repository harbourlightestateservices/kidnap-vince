import {lureRange} from '../shared/propRules.ts'
import { streets,marketZ,nearestCross,east } from '../shared/blocks.ts'
import {
  doorway,
  guarded,
  enclosed,
  enterMs,
  exitMs,
  inFront,
  landmarks,
  nearbySpot,
  occupant,
  revealMs,
  searchDoorMs,
} from '../shared/hiding.ts'
import { startPursuit, pursue } from './pursuit.ts'
import { detectionFactor } from '../shared/loadout.ts'
import { active } from '../shared/data.ts'
import { atWheel, rideSpot, vehicleIndex } from '../shared/fleet.ts'
import {
  angle,
  arrestAge,
  arrestDuration,
  canWalk,
  clamp,
  dist,
  local,
  pi,
  roadZ,
  stopX,
  toward,
  type Driver,
  type Point,
  type World,
} from '../shared/sim.ts'
import {
  arrivalMs,
  clearRoute,
  insideCover,
  officerSees,
  raidTarget,
  transport,
  type Arrival,
  type Officer,
  type RaidState,
} from '../shared/raid.ts'
import type { Street } from './street.ts'

const point = (p: Point) => ({ x: p.x, z: p.z })
const offset = (p: Point, x: number, z: number) => ({ x: p.x + x, z: p.z + z })
const free = (w: World, p: Point) => canWalk(p, w.van, w) && !insideCover(w, p)
const playable = (w: World) => !(w.city&&w.step==='house') && !w.festival?.results && !['squad', 'places', 'prizes', 'morning'].includes(w.step)
function nearest(w: World, to: Point) {
  if (free(w, to)) return point(to)
  for (let n = 1; n <= 30; n++)
    for (let j = 0; j < 24; j++) {
      const p = offset(to, n * 0.37 * Math.sin((j * pi) / 12), n * 0.37 * Math.cos((j * pi) / 12))
      if (free(w, p)) return p
    }
  return point(to)
}

// Local, bounded pathfinding runs at deployment or when a searcher changes
// target. Straight paths bypass the grid entirely.
function route(w: World, from: Point, to: Point): Point[] {
  if (clearRoute(w, from, to)) return [point(to)]
  const queue = [{ ...point(from), dx: 0, dz: 0, prev: -1 }],
    visited = new Set([0])
  for (let i = 0; i < queue.length && i < 1250; i++) {
    const q = queue[i]
    if (dist(q, to) < 5 && clearRoute(w, q, to)) {
      const path = [point(to)]
      for (let k = i; k > 0; k = queue[k].prev) path.unshift(point(queue[k]))
      return path
    }
    for (const [x, z] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const dx = q.dx + x,
        dz = q.dz + z,
        id = dx + dz * 512
      if (visited.has(id)) continue
      visited.add(id)
      const p = offset(from, dx * 0.61, dz * 0.61)
      if (free(w, p)) queue.push({ ...p, dx, dz, prev: i })
    }
  }
  return []
}

function findShelters(w: World, origins: Point[]) {
  w.raid!.cover = landmarks().filter((c) => origins.some((p) => dist(c, p) < 30))
}

function hidingRoute(w: World, p: Point) {
  const r = w.raid!
  const options = r.cover
    .flatMap((c) =>
      [
        [0, 1.06],
        [0, -1.06],
        [1.54, 0],
        [-1.54, 0],
      ].map(([x, z]) => {
        const q = offset(c, x, z)
        const score = dist(p, q) + (clearRoute(w, r.landing, q) ? 4 : 0) + (clearRoute(w, p, q) ? 5 : 0)
        return { q, score }
      }),
    )
    .filter(({ q }) => free(w, q))
    .sort((a, b) => a.score - b.score)
  for (const { q } of options.slice(0, 6)) {
    const path = route(w, p, q)
    if (path.length) return path
  }
  return []
}

function deployment(w: World, lead: Point, flight: boolean) {
  const x = stopX(w.trip)
  let mode: Arrival, approach: Point[]
  if (w.city&&lead.z<roadZ(lead.x)-12) {
    mode=flight?'helicopter':'van'
    const row=streets.find(z=>Math.abs(lead.z-z)<15)
    if(row===undefined) {
      const x=nearestCross(lead.x),dir=lead.z<marketZ-5?1:-1
      approach=[{x:x+dir*2.5,z:lead.z+dir*42},{x:x+dir*2.5,z:lead.z+dir*9}]
    }else{
      const dir=lead.x>east-44?-1:1,z=row+(lead.z<row?2.8:-2.8)
      approach=[{x:lead.x+dir*42,z},{x:lead.x+dir*9,z}]
    }
  } else if (w.stop === 6 && lead.z > -25) {
    mode = 'boat'
    approach = [
      { x: x + 4.7, z: 21 },
      { x: x + 4.7, z: -16.4 },
    ]
  } else if (w.step === 'race' || w.step === 'grid' || (lead.x > 14.5 && lead.z > -25)) {
    mode = 'foot'
    const door = { x, z: -26.6 }
    approach = [door, door]
  } else {
    mode = flight ? 'helicopter' : 'van'
    if (lead.x < 9 && lead.z > -25) {
      const z = lead.z < -12 ? lead.z + 10 : lead.z - 9
      approach = [
        { x: -2.96, z: z + (z > lead.z ? 26 : -25) },
        { x: -2.96, z },
      ]
    } else {
      const side = lead.x > stopX(w.trip) + 8 ? -1 : 1
      const lane = lead.z < roadZ(lead.x) ? 3.35 : -2.85
      approach = Array.from({ length: 9 }, (_, j) => {
        const x = lead.x + side * (41 - j * 4)
        return { x, z: roadZ(x) + lane }
      })
    }
  }
  return { mode, approach, landing: approach.at(-1)! }
}

type Search = { start: Point; delay: number; path: Point[]; focus: Point; lastSeen: number }
function searchParty(w: World, origins: Point[], count: number) {
  const r = w.raid!,
    party: Search[] = []
  for (let i = 0; i < count; i++) {
    const focus = origins[i % origins.length]
    const side = i % 2 ? 1 : -1,
      row = Math.floor(i / 2)
    const mount = transport(r, r.started + arrivalMs)
    let start: Point
    if (r.mode === 'foot') {
      start = nearest(w, offset(r.landing, side * (0.45 + row * 0.55), -row * 0.55))
      if (dist(start, focus) > 21 || dist(start, focus) < 7 || !route(w, start, focus).length) {
        // Scattered karts can be on opposite sides of the hall. Split the
        // team along the accessible corridors instead of crossing the infield.
        for (let j = 0; j < 16; j++) {
          const a = ((j * 5 + i) * pi) / 8,
            q = offset(focus, 13 * Math.sin(a), 13 * Math.cos(a))
          if (free(w, q) && route(w, q, focus).length) {
            start = q
            break
          }
        }
      }
    } else if (r.mode === 'boat') start = nearest(w, offset(r.landing, -2.55, 0.88 - row * 0.89))
    else start = nearest(w, local({ ...mount, speed: 0 }, side * 1.69, 0.84 - row * 0.91))
    const path = route(w, start, focus)
    r.officers.push({ ...start, y: 0, yaw: toward(start, focus), stride: 0, alert: false, deployed: false })
    party.push({ start, focus, path, delay: i * 180, lastSeen: 0 })
  }
  return party
}

type Pause = {
  people: Driver[]
  speeds: number[]
  start: number
  since: number
  limit: number
  goal: number
  connected: boolean[]
}

export class Raid {
  private pause?: Pause
  private party: Search[] = []
  private footTeam = new Map<number, number>()
  private changed = new Set<number>()
  private cooldown = 0
  private pressure = 0
  private threshold = 0
  // Hero Trip only clears the gradual hazard. Confirmed reports and actual raids stay live.
  clearPressure() {
    this.pressure = 0
  }
  private previous?: Arrival
  clockState(){return {cooldown:this.cooldown,pressure:this.pressure,threshold:this.threshold,previous:this.previous}}
  restoreClock(clock:ReturnType<Raid['clockState']>){
    this.cooldown=clock.cooldown;this.pressure=clock.pressure;this.threshold=clock.threshold;this.previous=clock.previous
  }
  constructor(private street: Street) {}
  private get w() {
    return this.street.w
  }
  private get now() {
    return this.street.now
  }

  private pending = new Map<number, string>()
  capture(i: number, where: string) {
    const { s, w, rings } = this.street,
      p = w.people[i]
    if (!w.raid || !active(s.players[i]) || this.pending.has(i)) return
    this.release(i, w.raid)
    if(s.players[i].safetyPass){
      delete s.players[i].safetyPass
      w.raid.exposure[i]=0
      if(w.raid.escaped)w.raid.escaped[i]=true
      p.hiddenUntil=Math.max(p.hiddenUntil??0,this.now+7000)
      this.street.say(s.players[i].id+' used a clean getaway • Safe this raid')
      return
    }
    p.speed = 0
    p.arrests = (p.arrests || 0) + 1
    rings.start(i, 'swat', 0.64 + 0.145 * (p.arrests - 1))
    this.pending.set(i, where)
  }
  private resolveArrests(r: RaidState) {
    const { w, game, rings, outing } = this.street
    for (const [i, where] of this.pending) {
      const escaped = rings.result(i, 'swat')
      if (escaped === undefined) continue
      this.pending.delete(i)
      const p = w.people[i]
      if (escaped) {
        r.exposure[i] = 0
        p.visibility = (p.visibility || 0) + 2
        p.hiddenUntil = Math.max(p.hiddenUntil || 0, this.now + 5500)
        game.log(game.s.players[i].id + ' slipped the cuffs', 12)
        this.street.say(game.s.players[i].id + ' broke free! +12 group Sus · +2 visibility')
      } else {
        outing.lose(i, where)
        // Keep the driver slot until the pursuit restores seats. Removing it
        // here strands the passengers before their own search resolves.
        if (r.pursuit?.kind !== 'road') p.seat = -1
        const item = w.loot.find((l) => l.who === i)
        if (item) Object.assign(item, point(p), { who: -1, ground: true })
        p.held = -1
      }
    }
  }

  begin() {
    const { game, s, w, witnesses } = this.street,
      now = this.now
    if (w.jail || w.raid || !playable(w) || !game.live.length || w.people.some((p) => arrestAge(p, now) >= 0))
      return
    const carrying = this.street.incidents.interrupt()
    this.street.party.settleGrab()
    this.pause = {
      people: w.people.map((p) => ({ ...p })),
      speeds: (w.fleet || [w.van]).map((v) => v.speed),
      since: w.since,
      limit: w.limit,
      start: s.start,
      goal: w.goal,
      connected: s.players.map((p) => p.online),
    }
    if (w.chase && w.people[5].ring?.kind === 'vince') this.street.rings.cancel(5)
    const indices = s.players
      .flatMap((a, i) => (active(a) ? [i] : []))
      .sort((a, b) => +s.players[b].online - +s.players[a].online)
    const lead = w.people[indices[0]]
    const flight =
      this.previous === 'van' || (this.previous !== 'helicopter' && game.pick(100) < 27 + s.sus * 0.29)
    const r: RaidState = {
      ...deployment(w, lead, flight),
      interrupted: w.step,
      riders: w.people.flatMap((p, i) => (p.seat >= 0 ? [i] : [])),
      started: now,
      searchAt: now + 10000 - s.sus * 12,
      until: now + 22000,
      spotted: w.people.map(() => 0),
      escaped: w.people.map(() => false),
      karts: w.people.flatMap((p) => (p.kart >= 0 ? [{ ...point(p), angle: p.angle, kart: p.kart }] : [])),
      cover: [],
      routes: [],
      officers: [],
      exposure: w.people.map(() => 0),
      hidden: w.people.map(() => false),
    }
    if (carrying) r.body = true
    this.previous = r.mode
    witnesses.begin()
    w.raid = r
    w.squadAt = now
    w.openingAlert = w.step === 'meet' || w.step === 'hunt'
    w.goal = 0
    w.zone = 1
    s.interrupts++
    this.street.step('squad', r.until - now)
    if (startPursuit(this.street, r, indices, this.pause.goal)) {
      if (r.pursuit?.kind === 'road') {
        for (const i of indices) {
          const p = w.people[i]
          if (p.seat >= 0 || r.escaped?.[i]) continue
          this.vehicleChanged(i)
          // A player who started the hunt in the plaza should return to
          // that spot, even after running beyond its bounds in the search.
          if (r.interrupted === 'hunt' && p.lastSeat === undefined) this.changed.delete(i)
        }
      }
      w.limit = s.end = r.until
      w.until = 0
      game.log(r.mode === 'boat' ? 'SWAT patrol boats approaching' : 'SWAT pursuit on the road')
      this.threshold = this.pressure = 0
      return
    }
    for (const v of w.fleet || [w.van]) v.speed = 0
    for (const i of indices) {
      const p = w.people[i]
      // Search the walkable pier. The saved snapshot retains the offshore deck position.
      if (w.stop === 6 && p.inside) p.z = -14.36
      Object.assign(p, nearest(w, p.seat >= 0 ? rideSpot(w, p.seat) : p), {
        speed: 0,
        seat: -1,
        kart: -1,
        inside: false,
        carry: -1,
        stamp: now + 350,
        tag: '',
        stance: undefined,
        lift: 0,
        jumpAt: undefined,
      })
    }
    const origins = indices.map((i) => point(w.people[i]))
    findShelters(w, origins)
    this.party = searchParty(
      w,
      origins,
      Math.max(indices.filter((i) => s.players[i].online).length, 4 + Math.floor(s.sus / 50)),
    )
    for (const [j, i] of indices.entries()) {
      const p = w.people[i]
      p.yaw = toward(p, r.mode === 'foot' ? this.party[j % this.party.length].start : r.landing)
      p.pitch = r.mode === 'helicopter' ? 0.36 : 0
      r.routes[i] = hidingRoute(w, p)
    }
    w.until = 0
    game.log('SWAT dispatched • ' + (w.openingAlert ? 'Morning surprise' : w.sign))
    this.threshold = this.pressure = 0
  }

  vehicleChanged(i: number) {
    const { w } = this,
      r = w.raid!,
      p = w.people[i]
    this.changed.add(i)
    // A foot raid dismounts the crew temporarily. If someone explicitly
    // takes a saved seat, do not assign it a second time on resume.
    const prior = this.pause?.people.findIndex((q) => p.seat >= 0 && q.seat === p.seat) ?? -1
    if (prior >= 0) this.changed.add(prior)
    r.riders = w.people.flatMap((q, j) => (q.seat >= 0 ? [j] : []))
    const c = r.pursuit
    if (c?.kind !== 'road') return
    c.boarded[i] = p.seat >= 0
    c.progress[i] = 0
    r.hidden[i] = false
    r.escaped![i] = p.seat >= 0 && !c.roads?.[vehicleIndex(w, p.seat)]
    if (p.seat < 0) {
      findShelters(w, w.people)
      r.routes[i] = hidingRoute(w, p)
    }
  }
  private roadWalkers(dt: number, r: RaidState) {
    const { w, now } = this,
      c = r.pursuit!
    const walkers = w.people.flatMap((p, i) =>
      p.seat < 0 && r.routes[i] && active(this.street.s.players[i]) ? [i] : [],
    )
    if (!walkers.length) {
      if (this.footTeam.size) {
        r.officers.length = c.police.length
        this.footTeam.clear()
        this.party = []
      }
      return
    }
    if (Math.floor((now - r.started) / 1000) !== Math.floor((now - r.started - dt * 1000) / 1000))
      findShelters(w, w.people)
    this.moveCrew(dt, r)
    const seen = w.people.map(() => false)
    if (now >= r.searchAt)
      for (const i of walkers) {
        const p = w.people[i]
        let j = this.footTeam.get(i)
        if (j !== undefined && dist(r.officers[j], p) < 48) continue
        const van = p.lastSeat === undefined ? undefined : c.police[vehicleIndex(w, p.lastSeat)]
        const start = nearest(
          w,
          van && dist(van, p) < 18 && dist(van, p) > 6 ? van : offset(p, p.x > 12 ? -10 : 10, 0),
        )
        if (j === undefined) {
          j = r.officers.length
          this.footTeam.set(i, j)
        }
        r.officers[j] = { ...start, y: 0, yaw: toward(start, p), stride: 0, alert: true, deployed: true }
        this.party[j] = { start, focus: point(p), path: route(w, start, p), lastSeen: 0, delay: 0 }
      }
    this.inspect(r, seen)
    this.party.forEach((q, j) => this.search(r.officers[j], q, j, dt, r, seen))
    for (const i of walkers) {
      if (r.escaped?.[i]) continue
      this.detection(i, r, seen[i], dt)
      if (now >= r.searchAt && !this.pending.has(i)) {
        c.progress[i] = r.hidden[i] ? Math.min(1, c.progress[i] + dt / 7.2) : 0
        if (c.progress[i] >= 1) r.escaped![i] = true
      }
    }
  }

  shelter(i: number) {
    const { w, now } = this
    const r = w.raid,
      p = w.people[i]
    if (!r || r.pursuit?.kind === 'sea' || p.seat >= 0 || w.zone === 3) return
    const hiding = (r.hiding ??= {})
    const h = hiding[i]
    if (h) {
      if (!h.inside) {
        p.stance = undefined
        delete hiding[i]
      } else if (h.opened === undefined && h.exit === undefined && now >= h.start + enterMs) {
        h.exit = now
        h.officer = undefined
      }
      return
    }
    const spot = nearbySpot(w, p)
    if (!spot || occupant(w, spot) || guarded(w, spot)) return
    const inside = enclosed(spot)
    if (!inside && p.stance) {
      p.stance = undefined
      return
    }
    const entry = inside ? nearest(w, doorway(spot)) : point(p)
    const path = inside ? route(w, p, entry) : []
    if (inside && (!path.length || dist(spot, entry) > 2.25)) return
    hiding[i] = { spot, entry, path: [point(p), ...path], inside, yaw: p.yaw, start: now }
    if (inside) Object.assign(p, inFront(spot, 0, spot.kind === 'Recycling bin' ? 0.49 : 0))
    p.stance = 'crouch'
    p.speed = p.lift = 0
    p.jumpAt = undefined
    p.stamp = now + (inside ? enterMs : 260)
  }

  private release(i: number, r: RaidState) {
    const h = r.hiding?.[i]
    if (!h) return
    const p = this.w.people[i]
    if (h.inside) {
      Object.assign(p, h.entry, { yaw: toward(h.spot, h.entry), pitch: -0.13 })
      p.stamp = this.now
      p.stance = undefined
    }
    delete r.hiding![i]
  }

  private inspect(r: RaidState, seen: boolean[]) {
    const { w, now } = this
    for (const [key, h] of Object.entries(r.hiding || {})) {
      const i = Number(key),
        p = w.people[i]
      if (!h.inside) continue
      if (h.exit !== undefined) {
        if (now >= h.exit + exitMs) this.release(i, r)
        continue
      }
      if (h.opened !== undefined) {
        if (now >= h.opened + revealMs) {
          seen[i] = true
          if (r.spotted) r.spotted[i] = now
        }
        if (now >= h.opened + searchDoorMs) this.release(i, r)
        continue
      }
      if (h.officer !== undefined || now < r.searchAt || (p.hiddenUntil || 0) > now) continue
      // A search needs a clue. A silent player inside is not visible through the shell.
      const last = r.spotted?.[i]
      const entering = now < h.start + enterMs * 0.69
      const witnesses = r.officers
        .map((o, j) => ({ o, j, d: dist(o, h.entry) }))
        .filter(
          ({ o, j, d }) =>
            o.deployed &&
            !Object.values(r.hiding!).some((other) => other.officer === j) &&
            ((last && last >= h.start - 3400 && d < 19) ||
              ((p.phoneNoise || 0) > now && d < 17) ||
              ((p.noisyUntil || 0) > now && d < 6.8) ||
              (entering && officerSees(w, o, h.entry))),
        )
        .sort((a, b) => a.d - b.d)
      for (const { o, j } of witnesses) {
        const dest = nearest(w, inFront(h.spot, 1.25, h.spot.kind === 'Recycling bin' ? 0.1 : -0.43))
        if (dist(dest, h.spot) > 1.95) continue
        const path = route(w, o, dest)
        if (!path.length) continue
        h.officer = j
        if (r.spotted) r.spotted[i] = now
        if (r.escaped) r.escaped[i] = false
        const q = this.party[j]
        q.focus = dest
        q.path = path
        q.lastSeen = now
        break
      }
    }
  }

  // Passengers step out locally. No gameplay input, prediction or exposure
  // from a client is trusted to move an officer or decide the result.
  private moveCrew(dt: number, r: RaidState) {
    const { s, w, pads } = this.street,
      now = this.now
    for (const [i, p] of w.people.entries()) {
      const player = s.players[i]
      const hide = r.hiding?.[i]
      if (p.seat >= 0 || (r.pursuit && !r.routes[i])) continue
      if (this.pending.has(i) || !active(player) || p.stamp > now || hide?.inside) continue
      if (
        hide &&
        (!p.stance ||
          dist(hide.spot, p) >= 1.98 ||
          (player.online && now - pads[i].time < 410 && (pads[i].go || pads[i].steer)))
      )
        delete r.hiding![i]
      if (player.online) {
        const u = pads[i]
        if (now - u.time < 410) this.street.walk(p, u.go, u.steer, dt)
        else p.speed = 0
      } else {
        if (now - r.started < 1150 + i * 120 - 240 * s.skill) continue
        const target = raidTarget(w, i)
        const gap = dist(p, target),
          end = r.routes[i]?.at(-1)
        if (end && dist(p, end) > 0.22) {
          p.yaw = toward(p, target)
          p.stance = undefined
          this.street.walk(p, Math.min(0.9, gap / Math.max(0.001, dt * 4)), 0, dt)
        } else {
          p.stance = (i + s.skill) % 3 >= 1 || r.exposure[i] > 28 ? 'prone' : 'crouch'
          p.speed = 0
        }
      }
    }
  }
  private approach(o: Officer, q: Search, i: number, r: RaidState) {
    const elapsed = this.now - r.started - q.delay
    const foot = r.mode === 'foot',
      chute = r.mode === 'helicopter'
    const t = clamp((elapsed - arrivalMs) / (chute ? 1860 : 710), 0, 1)
    o.deployed = foot ? elapsed >= 0 : t >= 1
    if (o.deployed) return
    if (foot) return
    const v = transport(r, this.now),
      side = i % 2 ? 1 : -1,
      row = Math.floor(i / 2)
    const x = side * (chute ? 1.46 : r.mode === 'boat' ? 0.74 : 0.95)
    const pos = local({ ...v, speed: 0 }, x, r.mode === 'boat' ? -0.97 + row * 0.75 : 0.78 - row * 0.74)
    o.x = pos.x + (q.start.x - pos.x) * t
    o.z = pos.z + (q.start.z - pos.z) * t
    o.y =
      (v.y + (chute ? -0.6 : r.mode === 'boat' ? 0.56 : 0.38)) * (1 - t) +
      (chute ? 0 : 0.27 * Math.sin(pi * t))
    o.yaw = toward(o, q.focus)
  }
  private search(o: Officer, q: Search, i: number, dt: number, r: RaidState, seen: boolean[]) {
    const { w, now } = this
    if (!o.deployed) this.approach(o, q, i, r)
    if (!o.deployed) return
    o.y = 0
    const finding = now >= r.searchAt
    let target: Point | undefined, noisy: Point | undefined
    const inspecting = Object.values(r.hiding || {}).find((h) => h.officer === i)
    if (finding && !inspecting) {
      for (const [j, p] of w.people.entries()) {
        if (!active(this.street.s.players[j]) || (p.hiddenUntil || 0) > now) continue
        if ((r.pursuit && p.seat >= 0) || r.escaped?.[j] || r.hiding?.[j]?.inside) continue
        const covered = !!p.stance && !!nearbySpot(w, p)
        const rang = (p.phoneNoise || 0) > now
        const known = (r.spotted?.[j] || 0) > now - 3400 && !!r.spotted?.[j]
        if (rang && dist(o, p) < 17) noisy = p
        if (covered && !known && !rang && p.speed < 0.55) continue
        if (officerSees(w, o, p) || ((rang || known) && covered && dist(o, p) < 3.4)) {
          seen[j] = true
          if (r.spotted) r.spotted[j] = now
          if (!target || dist(p, o) < dist(target, o)) target = p
        } else if ((p.speed > 2.8 || (p.noisyUntil || 0) > now) && dist(o, p) < 6.8) noisy = p
      }
    }
    o.alert = !!target || !!inspecting
    // Avoid converging into a single stack when the whole team hears
    // the same sound. Keep a second and third officer sweeping their lanes.
    const lure = w.effects?.find((e) => e.end>now && dist(e, o) < lureRange(e.id))
    const clue = !inspecting && (target || noisy || lure)
    const occupied =
      clue &&
      this.party.slice(0, i).some((other) => dist(other.focus, clue) < 1.5 && other.lastSeen > now - 1500)
    if (clue && !occupied && now - q.lastSeen > 470) {
      q.focus = point(clue)
      q.path = route(w, o, q.focus)
      q.lastSeen = now
    }
    while (q.path.length && dist(o, q.path[0]) < 0.15) q.path.shift()
    const next = q.path[0]
    if (inspecting && !next && dist(o, q.focus) < 0.22 && now >= inspecting.start + enterMs)
      inspecting.opened ??= now
    const running =
      !!next && (!!inspecting || dist(o, q.focus) > (o.alert ? 1.15 : 2.25) || !clearRoute(w, o, q.focus))
    if (running) {
      const a = toward(o, next),
        d = Math.min(dist(o, next), dt * (o.alert ? 3.36 : finding ? 2.33 : 3.43))
      o.x += Math.sin(a) * d
      o.z -= Math.cos(a) * d
    }
    o.stride = running ? (finding && !o.alert ? 0.72 : 1) : 0
    const sweep = Math.sin((now - r.started) * 0.00155 + i * 3.87) * 0.7
    const yaw =
      inspecting && !running
        ? toward(o, inspecting.spot)
        : target
          ? toward(o, target)
          : running
            ? toward(o, next)
            : toward(o, q.focus) + sweep
    o.yaw = angle(o.yaw + clamp(angle(yaw - o.yaw), -dt * 4.9, dt * 4.9))
  }

  private detection(i: number, r: RaidState, visible: boolean, dt: number) {
    const { s, w, outing } = this.street,
      p = w.people[i],
      player = s.players[i]
    if (!active(player) || this.pending.has(i)) return
    r.hidden[i] =
      (p.hiddenUntil || 0) > this.now ||
      (!visible && (this.now >= r.searchAt || (!!p.stance && r.cover.some((c) => dist(p, c) < 2))))
    if (this.now < r.searchAt) return
    const noise = (p.noisyUntil || 0) > this.now || p.speed > 2.8
    const attention = detectionFactor(s, i) + (noise ? 0.35 : 0)
    const closeToCover = r.cover.some((c) => dist(c, p) < 2)
    const stance =
      p.stance === 'prone'
        ? closeToCover
          ? 0.2
          : 0.37
        : p.stance === 'crouch'
          ? closeToCover
            ? !noise && p.speed < 0.15
              ? 0.3
              : 0.44
            : 0.65
          : 1
    // A sprint buys distance. They remember the last place they saw you duck.
    const nearestCop = Math.min(...r.officers.filter((o) => o.deployed).map((o) => dist(o, p)))
    if (
      !r.hiding?.[i]?.inside &&
      !visible &&
      r.spotted?.[i] &&
      this.now - r.spotted[i] > 3300 &&
      nearestCop > 8 &&
      r.escaped
    )
      r.escaped[i] = true
    const rate =
      (30 + s.sus * 0.09) *
      (visible && closeToCover && nearestCop < 3 ? 1 : stance) *
      (p.speed > 2.8 && nearestCop > 1.8 ? 0.38 : 1) *
      attention *
      (player.power === 1 ? 0.54 : 1)
    r.exposure[i] = clamp(r.exposure[i] + dt * (visible ? rate : -45), 0, 100)
    if (r.exposure[i] < 100) return
    if (player.power === 2) {
      player.power = -1
      p.hiddenUntil = r.until
      p.tag = 'Chicken save'
      r.exposure[i] = 0
      return
    }
    this.capture(i, w.openingAlert ? 'Morning surprise' : w.sign)
  }

  private resume(r: RaidState) {
    const { w, s, game } = this.street,
      saved = this.pause!,
      elapsed = this.now - r.started
    this.cooldown = this.now + 50000 + Math.min(35000, Math.max(0, s.interrupts - 1) * 10000)
    delete w.raid
    w.zone = 0
    w.openingAlert = false
    this.pause = undefined
    this.party = []
    this.footTeam.clear()
    for (const i of this.changed) {
      const p = w.people[i]
      Object.assign(saved.people[i], point(p), {
        seat: p.seat,
        inside: false,
        kart: -1,
        stance: undefined,
        speed: 0,
        yaw: p.yaw,
        pitch: p.pitch,
        stamp: 0,
      })
    }
    this.changed.clear()
    if (!game.live.length) {
      if (r.interrupted === 'house') game.morning()
      else game.recap()
      return
    }
    const shift = (ms: number) => (ms ? ms + elapsed : 0)
    this.street.step(r.interrupted, saved.limit ? Math.max(1, saved.limit - r.started) : 0)
    w.since = saved.since + elapsed
    s.start = saved.start + elapsed
    if (w.hunt) {
      w.hunt.arrival = shift(w.hunt.arrival)
      w.hunt.pulling = w.hunt.pulling.map(shift)
    }
    w.trackStart = shift(w.trackStart)
    w.goal = shift(saved.goal)
    w.delay = shift(w.delay)
    if (w.chase) {
      const c = w.chase
      c.start += elapsed
      c.deadline += elapsed
      c.immune = shift(c.immune)
      c.lastTap = shift(c.lastTap)
      c.lastTry = shift(c.lastTry)
      if (c.holder >= 0 && !active(s.players[c.holder])) c.holder = -1
      const prior = saved.people[5].ring
      if (c.holder >= 0 && active(s.players[5]) && prior?.kind === 'vince') {
        const shiftBy = elapsed + 550
        w.people[5].ring = { ...prior, start: prior.start + shiftBy, center: prior.center + shiftBy }
        c.lastTap = this.now + 650
      }
    }
    for (const [i, p] of w.people.entries()) {
      const a = s.players[i],
        b = saved.people[i]
      if (a.power === 1) a.power = -1
      if (!active(a)) {
        p.seat = -1
        continue
      }
      Object.assign(p, point(b), {
        angle: b.angle,
        speed: b.speed,
        pitch: b.pitch,
        yaw: b.yaw,
        seat: b.seat,
        kart: b.kart,
        inside: b.inside,
        carry: b.carry,
        tag: b.tag,
        stance: b.stance,
        until: shift(b.until),
        stamp: shift(b.stamp),
        firedAt: b.firedAt === undefined ? undefined : shift(b.firedAt),
        extra: w.stop === 2 ? shift(b.extra) : b.extra,
        lift: b.lift,
        jumpAt: b.jumpAt === undefined ? undefined : shift(b.jumpAt),
      })
    }
    if (!r.pursuit) for (const [i, v] of (w.fleet || [w.van]).entries()) v.speed = saved.speeds[i]
    if (w.step === 'road' || w.step === 'hunt') {
      this.street.convoy.pause(elapsed)
      for (const [i, b] of saved.people.entries()) {
        if (!atWheel(w, b.seat)) continue
        if (!active(s.players[i])) {
          const k = vehicleIndex(w, b.seat)
          const swap = w.people.find(
            (p) => p.seat >= 0 && !atWheel(w, p.seat) && vehicleIndex(w, p.seat) === k,
          )

          if (swap) {
            swap.seat = b.seat
            const v = w.fleet?.[k] || w.van
            v.speed = 0
            if (!k) w.takeover = false
          }
        } else if (saved.connected[i] && !s.players[i].online) this.street.drop(i)
        else if (!saved.connected[i] && s.players[i].online) this.street.reconnect(i)
      }
      this.street.syncSeats()
    }
    this.street.say(
      'Search over • ' +
        (w.step === 'race' ? 'lap resumed' : w.step === 'road' ? 'back on the road' : 'carry on'),
    )
  }

  tick(dt: number): boolean {
    const { w, s, game, witnesses } = this.street,
      now = this.now
    const r = w.raid
    if (!r) {
      if (!playable(w) || now < this.cooldown || !game.live.length) return false
      // A seeded hazard clock integrates pressure across stops. High Sus is
      // guaranteed a response, while a quiet crew needs a concrete report.
      if (s.sus < 65) this.pressure = Math.max(0, this.pressure - dt * 0.2)
      if (s.sus > 65) {
        if (!this.threshold) this.threshold = 4 + game.random() * 4
        this.pressure += dt * ((s.sus - 65) / 35) ** 3
      }
      if (witnesses.pending() || (this.threshold && this.pressure >= this.threshold)) this.begin()
      return !!w.raid
    }
    if (w.zone === 3) {
      if (now >= w.limit) this.resume(r)
      return true
    }
    this.resolveArrests(r)
    if (now >= r.searchAt) w.zone = 2
    if (r.pursuit) {
      if (r.pursuit.kind === 'road') this.roadWalkers(dt, r)
      if (pursue(this.street, r, dt) || !game.live.length) this.finish(false)
      return true
    }
    if (Math.floor((now - r.started) / 1000) !== Math.floor((now - r.started - dt * 1000) / 1000))
      findShelters(w, w.people)
    this.moveCrew(dt, r)
    const seen = w.people.map(() => false)
    this.inspect(r, seen)
    r.officers.forEach((o, i) => this.search(o, this.party[i], i, dt, r, seen))
    seen.forEach((visible, i) => this.detection(i, r, visible, dt))
    if (now >= r.until || !game.live.length) this.finish(false)
    return true
  }
  finish(force = true) {
    if (!this.w.raid || this.w.zone === 3) return
    if (this.pending.size && !force) return
    // Reward an earned getaway once, not a mushroom dismissal or forced transition.
    const { game, s, w } = this.street
    const clean =
      !force &&
      s.players.some((a) => a.online && active(a)) &&
      !w.people.some((p, i) => s.players[i].online && (p.arrestedAt ?? -1) >= w.raid!.started)
    if (clean && s.sus >= 2 && !w.people.some((p) => p.buzz?.blackout)) {
      const relief = Math.floor(s.sus * 0.65)
      game.log('Clean getaway', -relief)
      for (const [i, a] of s.players.entries())
        if (a.online && active(a)) this.street.party.feed(i, 'Clean getaway · −' + relief + ' group Sus')
    }
    for (const i of this.pending.keys()) this.street.rings.cancel(i)
    this.pending.clear()
    const now = this.now
    for (const key of Object.keys(w.raid?.hiding || {})) this.release(Number(key), w.raid!)
    w.zone = 3
    const last = Math.max(0, ...w.people.map((p) => p.arrestedAt || 0))
    w.limit = s.end = Math.max(now + 1150, last + arrestDuration)
    this.street.say(game.live.length ? 'Area clear' : 'Crew in custody')
  }
}
