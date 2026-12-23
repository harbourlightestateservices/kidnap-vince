import { laserSolo, laserTrace, tagDrone } from '../shared/activities.ts'
import { blasterStations, gearDuration, padRadius } from '../shared/signal.ts'
import { active } from '../shared/data.ts'
import { angle, clamp, dist, eye, stopX, toward, visible, type Driver, type Point } from '../shared/sim.ts'
import type { Street } from './street.ts'

// Each player can use every plate. Standing on one does not keep refreshing
// its clock. Gear time is measured from the signal, including after a raid.
export function visitStation(t: Street, p: Driver) {
  if (t.w.signal === undefined) return
  const x = p.x - stopX(t.w.trip)
  const pad = blasterStations.find((q) => Math.hypot(q.x - x, q.z - p.z) <= padRadius)
  if (!pad) {
    if (p.blaster) {
      p.blaster.onPad = false
      if (p.blaster.end <= t.now - t.w.goal) delete p.blaster
    }
  } else if (!p.blaster?.onPad || p.blaster.mode !== pad.mode) {
    p.blaster = { mode: pad.mode, end: t.now - t.w.goal + gearDuration, onPad: true }
  }
}

// Only the referee needs the rivals' intentions. Use the round clock here
// so an interruption never grants time to acquire a new target.
interface Search {
  round: number
  focus: number
  seen: number
  patrol: number
  to?: Point
  last?: Point
  until: number
  nextPad?: number
}
const searches = new WeakMap<Driver, Search>()
export function releaseTarget(p: Driver) {
  // A later stand-in has to spot and track their own opponent again.
  searches.delete(p)
}

const aisles = [
  [-15, 6],
  [-7.5, -9.4],
  [0, -19.6],
  [7.5, -3.8],
  [15, 6],
  [15, -20],
  [7.5, -9.4],
  [0, 6],
  [-7.5, -3.8],
  [-15, -20],
  [-15, -9.4],
  [15, -3.8],
]

function sweep(t: Street, p: Driver, memory: Search, seconds: number, dt: number, rate: number) {
  if (!memory.to || seconds > memory.until || dist(p, memory.to) < 0.84) {
    const x = stopX(t.w.trip)
    // Prefer a nearby open station when searching, with a slight bias
    // towards a personal favourite. Never sense an unseen opponent.
    let station: Point | undefined
    if (!p.blaster && t.w.signal !== undefined && seconds >= (memory.nextPad ?? 2)) {
      memory.nextPad = seconds + 3.4
      let best = 8.2
      const favorite = t.w.people.indexOf(p) % 2 ? 'focus' : 'rapid'
      for (const pad of blasterStations) {
        const point = { x: x + pad.x, z: pad.z }
        const cost = dist(p, point) + (pad.mode === favorite ? 0 : 1.4)
        if (cost >= best || !visible(p, point, x, t.w.signal, true)) continue
        best = cost
        station = point
      }
    }
    if (station) {
      memory.to = station
      memory.until = seconds + 3
    }
    for (let n = 0; !station && n < aisles.length; n++) {
      const [dx, z] = aisles[memory.patrol++ % aisles.length]
      const point = { x: x + dx, z }
      if (dist(point, p) < 3 || !visible(p, point, x, t.w.signal, true)) continue
      memory.to = point
      memory.until = seconds + 4.5
      break
    }
  }
  const retreat = p.extra > t.now + 610
  const yaw = retreat ? p.angle : memory.to ? toward(p, memory.to) : p.yaw + 0.5
  const offset = angle(yaw - p.yaw)
  p.yaw = angle(p.yaw + clamp(offset, -rate, rate))
  p.pitch += clamp(-0.07 - p.pitch, -rate, rate)
  t.walk(p, retreat ? -0.4 : 0.85 * Math.max(0, Math.cos(offset)), 0, dt)
}

export function rivalTag(t: Street, i: number, dt: number) {
  const { w, s, now } = t
  const p = w.people[i],
    seconds = (now - w.goal) / 1000,
    skill = s.skill
  let memory = searches.get(p)
  if (!memory || memory.round !== w.round) {
    memory = { round: w.round, focus: -1, seen: 0, patrol: i * 2, until: 0 }
    searches.set(p, memory)
  }
  let target = -1,
    best = Infinity,
    yaw = p.yaw,
    pitch = p.pitch,
    range = 0
  const alone = laserSolo(w, s)
  if (alone) {
    const drone = tagDrone(w, i, now)
    target = w.people.length
    range = dist(p, drone)
    yaw = toward(p, drone)
    pitch = Math.atan2(drone.y - eye(p, i), range)
  } else {
    for (const [j, q] of w.people.entries()) {
      if (i === j || !q.inside || !active(s.players[j])) continue
      const direction = toward(p, q)
      const off = Math.abs(angle(direction - p.yaw))
      const gap = dist(p, q)
      if (gap > 3 && off > 1.42 + 0.18 * skill) continue
      const cost = gap + off * 6 - (memory.focus === j ? 3.2 : 0) + (q.extra > now ? 60 : 0)
      if (cost >= best) continue
      const chest = (eye(q, j) + (q.lift ?? 0) + 0.57) / 2
      const elevation = Math.atan2(chest - eye(p, i), gap)
      // Reuse the player's trace. Even a visible opponent is unavailable
      // when another runner (including one in a shield) is in front.
      if (laserTrace(w, s, i, now, { yaw: direction, pitch: elevation }).target !== j) continue
      target = j
      best = cost
      yaw = direction
      pitch = elevation
      range = gap
    }
  }
  if (memory.focus !== target) {
    memory.focus = target
    memory.seen = 0
    // On losing sight, check only the last observed position. This keeps
    // two-player duels moving without tracking an opponent through cover.
    memory.to = target < 0 ? memory.last : undefined
    memory.until = seconds + 2.55
  }
  const rate = (2.8 + skill * 1.17) * dt
  if (target < 0) {
    sweep(t, p, memory, seconds, dt, rate)
    return false
  }
  memory.seen += dt
  const error = Math.sin(i + seconds * 2.38) + 0.34 * Math.sin(i * 2.9 + seconds * 4.85)
  const bias = alone ? 0.123 - skill * 0.031 : 0.202 - skill * 0.058
  p.yaw = angle(p.yaw + clamp(angle(yaw + bias * error - p.yaw), -rate, rate))
  p.pitch += clamp(pitch - p.pitch, -rate * 0.64, rate * 0.64)
  if (!alone) {
    const rival = w.people[target]
    memory.last = { x: rival.x, z: rival.z }
    const sidestep = Math.sin(seconds * (1.03 + 0.25 * skill) + i)
    const retreat = p.extra > now + 500
    t.walk(
      p,
      retreat ? -0.4 : clamp((range - 6.5) * 0.18, -0.6, 0.69),
      sidestep * (retreat ? 0.95 : 0.72),
      dt,
    )
    if (rival.extra > now) {
      memory.seen = 0
      return false
    }
  }
  const reaction = 0.57 - 0.157 * skill + (i % 3) * 0.026
  const recover = 1080 - 221 * skill + 162 * Math.sin(i * 1.42 + seconds * 2.71)
  return (
    seconds > 1.25 &&
    memory.seen >= reaction &&
    now - p.until > recover &&
    Math.abs(angle(yaw - p.yaw)) < 0.32 &&
    Math.abs(pitch - p.pitch) < 0.22
  )
}
