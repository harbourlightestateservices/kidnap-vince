import { active } from '../shared/data.ts'
import { nearbySpot, enterMs, type Hide } from '../shared/hiding.ts'
import { lureRange } from '../shared/propRules.ts'
import { angle, clamp, dist, pi, toward, type Point, type World } from '../shared/sim.ts'
import {
  clearBeam,
  clearRoute,
  lightWarning,
  officerSees,
  searchBeam,
  soundRange,
  type Assignment,
  type Clue,
  type Officer,
  type RaidState,
} from '../shared/raid.ts'
import { free, nearest, offset, point, route } from './raidPath.ts'
import type { Street } from './street.ts'

// Noisemakers need a reachable landing point. From inside cover, toss
// through the physical opening and off to one side so the exit stays clear.
export function decoyLanding(w: World, i: number, id: number) {
  const r = w.raid,
    p = w.people[i]
  if (!r || w.zone === 3 || !lureRange(id) || r.pursuit?.kind === 'sea' || p.seat >= 0) return
  const hide = r.hiding?.[i]
  const from = hide?.inside ? hide.entry : p
  const bearing = hide?.inside ? (hide.spot.facing ?? 0) : p.yaw
  const angles = hide?.inside ? [0.72, -0.72, 0, 1.15, -1.15] : [0, 0.4, -0.4, 0.78, -0.78]
  for (const length of [4.6, 3.5, 2.4]) {
    for (const angle of angles) {
      const yaw = bearing + angle
      const target = offset(from, Math.sin(yaw) * length, -Math.cos(yaw) * length)
      if (free(w, target) && clearRoute(w, from, target)) return target
    }
  }
  return point(from)
}

// Only the current job, a last report and a short pair of prints go over the
// wire. Routes and patrol sectors stay in the authoritative room.
export type Search = {
  start: Point
  sector: Point
  delay: number
  path: Point[]
  focus: Point
  nextPlan: number
  beat: number
  subject?: number
}

export function beginSearch(start: Point, focus: Point, path: Point[], delay = 0): Search {
  return { start, sector: focus, delay, path, focus, nextPlan: 0, beat: 0 }
}

const tenth = (n: number) => Math.round(n * 10) / 10
const mark = (p: Point) => ({ x: tenth(p.x), z: tenth(p.z) })

export function report(r: RaidState, i: number, p: Point, kind: Clue['kind'], until: number) {
  const clues = (r.clues ??= {})
  const old = clues[i]
  if (!old || old.kind !== kind || dist(old, p) >= 0.5 || until - old.until >= 250)
    clues[i] = { ...mark(p), kind, until }
}

// The visible pool is an early warning. Ducking, smoke or leaving the pool
// resets the warning entirely, even if a second sweep follows immediately.
export function spotlight(r: RaidState, i: number, now: number, lit: boolean) {
  if (!lit) {
    if (r.lit) delete r.lit[i]
    return false
  }
  const lights = (r.lit ??= {})
  const since = (lights[i] ??= now)
  return now - since >= lightWarning
}

// Every observation is made before anyone moves. A radio report lets a
// partner head to that point. It never contributes a second detection rate.
function observe(t: Street, r: RaidState, seen: boolean[], available: number[]) {
  const { w, now } = t,
    tier = r.tier ?? 0
  const witnesses = w.people.map(() => 0)
  const lamp = r.mode === 'helicopter' ? searchBeam(w, r, now) : undefined
  for (const [i, p] of w.people.entries()) {
    const hide = r.hiding?.[i]
    if (!active(t.s.players[i]) || r.escaped?.[i] || (r.pursuit && p.seat >= 0) || p.ring?.kind === 'swat') {
      if (r.clues) delete r.clues[i]
      if (r.tracks) delete r.tracks[i]
      if (!r.pursuit || p.seat < 0) spotlight(r, i, now, false)
      continue
    }
    if (r.clues?.[i] && now >= r.clues[i].until) delete r.clues[i]
    if (r.tracks?.[i] && now >= r.tracks[i].until) delete r.tracks[i]
    if ((p.hiddenUntil ?? 0) > now || hide?.inside) {
      spotlight(r, i, now, false)
      continue
    }
    const inLight = !!lamp && !p.stance && dist(lamp.aim, p) < lamp.radius && clearBeam(w, lamp, p)
    if (spotlight(r, i, now, inLight)) seen[i] = true

    const old = r.tracks?.[i]
    if (!p.stance && !p.lift && !p.swimming && p.seat < 0 && p.speed > 3.9 && (!old || dist(old, p) > 2.35)) {
      const tracks = (r.tracks ??= {})
      tracks[i] = { ...mark(p), yaw: tenth(old ? toward(old, p) : p.yaw), until: now + 2600 + 450 * tier }
    }
    const prints = r.tracks?.[i]
    const recent = r.clues?.[i]
    const known = recent?.kind === 'sight' && dist(recent, p) < 3.3
    const rang = (p.phoneNoise ?? 0) > now
    const loud = rang || p.speed > 2.8 || (p.noisyUntil ?? 0) > now
    const sheltered = !!p.stance && p.speed < 0.55 && !known && !loud && !!nearbySpot(w, p)
    let heard = false,
      tracked = false
    for (const j of available) {
      const o = r.officers[j]
      if (!sheltered && officerSees(w, o, p)) {
        seen[i] = true
        witnesses[i] |= 1 << j
      } else if (loud && dist(o, p) < soundRange(tier, rang)) heard = true
      else if (
        prints &&
        !tracked &&
        !seen[i] &&
        !heard &&
        dist(o, prints) < 6.5 + tier &&
        officerSees(w, o, { ...prints, stance: 'prone' })
      )
        tracked = true
    }
    if (seen[i]) {
      if (r.spotted) r.spotted[i] = now
      report(r, i, p, 'sight', now + 3100 + 400 * tier)
    } else if (heard) {
      // A position at the instant of a sound, never a live pointer.
      report(r, i, p, rang ? 'phone' : 'noise', now + (rang ? 2100 : 1500) + tier * 270)
    } else if (tracked && prints && (!recent || recent.kind === 'print')) {
      report(r, i, prints, 'print', prints.until)
    }
  }
  return witnesses
}

type Order = { task: Assignment; point: Point; subject?: number; door?: Hide; look?: Point }

function orders(t: Street, r: RaidState, party: Search[], seen: boolean[]) {
  const { now, w } = t
  const available: number[] = []
  const jobs: Order[] = []
  for (const [j, o] of r.officers.entries()) {
    if (!o.deployed || !party[j]) continue
    const door = Object.values(r.hiding ?? {}).find((h) => h.officer === j)
    if (door) jobs[j] = { task: 'door', point: party[j].focus, door }
    else available.push(j)
  }
  const witnesses = observe(t, r, seen, available)
  const assign = (job: Order, range: number) => {
    let best = -1,
      score = Infinity
    for (const j of available) {
      if (jobs[j]) continue
      const d = dist(r.officers[j], job.point)
      if (d > range) continue
      const witness = job.subject !== undefined && witnesses[job.subject] & (1 << j)
      const same = party[j].subject === job.subject && r.officers[j].task === job.task
      const cost = d - (witness ? 3 : 0) - (same ? 2.5 : 0)
      if (cost < score) {
        score = cost
        best = j
      }
    }
    if (best >= 0) jobs[best] = job
    return best
  }

  // One officer per suspect before sending backup. A squeaking prop draws
  // one responder; a real sighting always outranks an unexplained noise.
  const leads: number[] = []
  for (const [i, visible] of seen.entries()) {
    if (!visible || !r.clues?.[i] || r.hiding?.[i]?.inside) continue
    const lead = assign({ task: 'pursue', point: r.clues[i], subject: i }, 17)
    if (lead >= 0) leads.push(lead)
  }
  for (const e of w.effects ?? []) {
    const range = lureRange(e.id)
    if (range > 0 && e.end > now) assign({ task: 'decoy', point: e }, range)
  }
  for (const [id, clue] of Object.entries(r.clues ?? {})) {
    const i = Number(id)
    if (seen[i] || r.hiding?.[i]?.inside) continue
    const task = clue.kind === 'sight' ? 'check' : clue.kind === 'print' ? 'track' : 'listen'
    assign({ task, point: clue, subject: i }, 19)
  }
  for (const j of leads) {
    const { point, subject } = jobs[j]
    const bearing = toward(r.officers[j], point)
    const side = j % 2 ? 1 : -1
    for (const s of [side, -side]) {
      const goal = offset(point, 2.9 * Math.cos(bearing) * s, 2.9 * Math.sin(bearing) * s)
      if (free(w, goal) && assign({ task: 'flank', point: goal, look: point, subject }, 19) >= 0) break
    }
  }
  return jobs
}

// A lookout works the approaches. The others sweep different arcs around
// the location that was reported when the alert started, even if it is empty.
function patrol(w: World, o: Officer, q: Search, j: number, now: number) {
  const watch = j % 4 === 3
  const angle0 = watch
    ? toward(q.sector, q.start) + (q.beat % 2 ? 0.4 : -0.4)
    : j * 2.4 + q.beat * (j % 2 ? 1.85 : -1.85)
  const reach = watch ? 4.7 : 3.9 + ((q.beat + j) % 3) * 1.1
  q.beat++
  q.subject = undefined
  o.task = watch ? 'watch' : 'sweep'
  q.nextPlan = now + (watch ? 3650 : 2600) + (j % 3) * 250
  for (let n = 0; n < 16; ++n) {
    const a = angle0 + Math.ceil(n / 2) * (n % 2 ? 0.58 : -0.58)
    const to = offset(q.sector, Math.sin(a) * reach, -Math.cos(a) * reach)
    if (!free(w, to) || dist(o, to) < 1.4 || !clearRoute(w, q.sector, to)) continue
    q.focus = to
    q.path = route(w, o, to)
    return
  }
  q.focus = q.sector
  q.path = route(w, o, q.sector)
}

// Officers following two close runners should not share the same body.
// Give the one reaching for a handle priority and respect solid scenery.
function makeRoom(w: World, officers: Officer[], dt: number) {
  for (let i = 0; i < officers.length; i++) {
    const a = officers[i]
    if (!a.deployed) continue
    for (let j = 0; j < i; j++) {
      const b = officers[j]
      if (!b.deployed || Math.abs(a.x - b.x) >= 0.8 || Math.abs(a.z - b.z) >= 0.8) continue
      const gap = dist(a, b)
      if (gap >= 0.8) continue
      const shift = Math.min(dt * 1.35, (0.8 - gap) * 0.5)
      const dx = shift * (gap > 0.01 ? (a.x - b.x) / gap : Math.cos(a.yaw))
      const dz = shift * (gap > 0.01 ? (a.z - b.z) / gap : Math.sin(a.yaw))
      const left = offset(a, dx, dz),
        right = offset(b, -dx, -dz)
      if (a.task !== 'door' && free(w, left)) Object.assign(a, left)
      if (b.task !== 'door' && free(w, right)) Object.assign(b, right)
    }
  }
}

export function search(t: Street, r: RaidState, party: Search[], seen: boolean[], dt: number) {
  const { now, w } = t
  const finding = now >= r.searchAt
  const jobs = finding ? orders(t, r, party, seen) : []
  for (const [i, o] of r.officers.entries()) {
    const q = party[i]
    if (!q || !o.deployed) continue
    o.y = 0
    const job = jobs[i],
      inspect = job?.door
    const chasing = job?.task === 'pursue' || job?.task === 'flank'
    o.alert = chasing || !!inspect
    if (finding) {
      if (!job) {
        if ((o.task !== 'sweep' && o.task !== 'watch') || now >= q.nextPlan) patrol(w, o, q, i, now)
      } else {
        const change = q.subject !== job.subject || o.task !== job.task
        if (!inspect && (change || (now >= q.nextPlan && dist(q.focus, job.point) > 0.55))) {
          q.focus = nearest(w, job.point)
          q.path = route(w, o, q.focus)
          q.nextPlan = now + (chasing ? 340 : 550)
        }
        q.subject = job.subject
        o.task = job.task
      }
    }
    while (q.path.length && dist(o, q.path[0]) < 0.14) q.path.shift()
    const next = q.path[0]
    // Even if a phone rings at arm's reach, show the warning before the
    // hinge moves. Let the player use a decoy or slip back out after entry.
    if (
      inspect &&
      !next &&
      dist(o, q.focus) < 0.23 &&
      now >= Math.max(inspect.start + enterMs + 350, (inspect.checkAt ?? inspect.start) + 720)
    )
      inspect.opened ??= now
    const stop = !finding ? 2.25 : chasing ? 1.05 : 0.4
    let running = !!next && (!!inspect || q.path.length > 1 || dist(o, q.focus) > stop)
    if (running) {
      const a = toward(o, next)
      const pace = !finding ? 3.43 : (o.alert ? 3.36 : 2.33) + (r.tier ?? 0) * 0.14
      const d = Math.min(dist(o, next), dt * pace)
      const step = offset(o, Math.sin(a) * d, -Math.cos(a) * d)
      if (free(w, step)) {
        o.x = step.x
        o.z = step.z
      } else {
        // A vehicle can move across a once-clear search route.
        running = false
        q.path = route(w, o, q.focus)
        if (inspect && !q.path.length) inspect.officer = undefined
      }
    }
    // Reveal just the next move during a scan, not the whole search plan.
    if(running&&(w.scanUntil??0)>now) o.next={x:next.x,z:next.z}
    else if(o.next)delete o.next
    o.stride = running ? (finding && !o.alert ? 0.72 : 1) : 0
    const sweep = Math.sin((now - r.started) * 0.00155 + i * 3.87) * (o.task === 'watch' ? 1.03 : 0.75)
    const yaw =
      inspect && !running
        ? toward(o, inspect.spot)
        : chasing
          ? toward(o, job!.look ?? job!.point)
          : running
            ? toward(o, next)
            : toward(o, job?.point ?? q.sector) + sweep
    o.yaw = angle(o.yaw + clamp(angle(yaw - o.yaw), -dt * 4.9, dt * 4.9))
  }
  if (finding) makeRoom(w, r.officers, dt)
}
