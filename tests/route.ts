import { huntAim } from '../shared/hunt.ts'
import { raidTarget } from '../shared/raid.ts'
import { bedroomTarget, chores } from '../shared/bedrooms.ts'
import {
  safePad,
  station,
  entrance,
  kartExitAim,
  doorAt,
  action,
  angle,
  clamp,
  dist,
  grid,
  roadPoint,
  track,
  toward,
  type Input,
  type Point,
  local,
  rel,
  roadAim,
} from '../shared/sim.ts'
import { arrival, atWheel, vehicleIndex, vehicleOf } from '../shared/fleet.ts'
import type { RoomState } from '../shared/data.ts'
// Test driver. Uses regular public movement and contextual actions only.
export function play(s: RoomState, i: number, seq: number, now = (seq - 1) * 50): Input {
  const w = s.world!,
    p = w.people[i],
    v = w.van
  const u: Input = { seq, go: 0, steer: 0, pitch: p.pitch, yaw: p.yaw }
  if (p.ring) {
    if (Math.abs(now - p.ring.center) <= p.ring.half * 0.8) u.use = 'ring:' + p.ring.id + ':' + p.ring.turn
    return u
  }
  const call = p.phone?.talk?.ring
  if (call && !p.phone?.talk?.paused && Math.abs(now - call.center) < call.half * 0.8) {
    u.use = 'say:' + call.id + ':' + call.turn
    return u
  }
  if (w.incident) {
    const incident = w.incident
    const a = action(w, i, s)
    if (a) {
      u.use = a.id
      u.hold = a.id === 'assist'
    } else if (p.seat < 0 && incident.lead !== i) {
      u.yaw = toward(p, incident)
      u.go = 1
    }
    return u
  }
  if (p.phone?.state === 'text' || p.phone?.state === 'call') {
    u.use = p.phone.state === 'text' ? 'text0' : 'answer'
    return u
  }
  const aim = (q: Point) => {
    u.yaw = toward(p, q)
    u.pitch = -0.3
  }
  function walk(q: Point) {
    aim(q)
    u.go = dist(p, q) < 0.25 ? 0 : 1
  }
  const interact = () => {
    const a = action(w, i, s)
    if (a) u.use = a.id
  }
  if (w.step === 'hunt') {
    if (p.seat < 0) return u
    const k = vehicleIndex(w, p.seat),
      b = vehicleOf(w, p.seat)
    if (w.hunt?.parked[k]) u.use = 'dismount'
    else if (atWheel(w, p.seat)) {
      u.steer = clamp(angle(toward(b, huntAim(b)) - b.yaw) * 2.45, -1, 1)
      u.go = b.x > 18 ? 0.78 : 0.44
      u.brake = b.x < 18 && b.speed > 6.3
    }
    return u
  }
  if (w.step === 'meet' && p.seat < 0) {
    if (w.chase) {
      if (i === 5) return u
      const vince = w.people[5]
      walk(vince)
      if (dist(p, vince) < 1.55 || w.chase.holder === i) {
        u.go = 0
        u.hold = true
        interact()
      }
      return u
    }
    const target = local(v, i ? -0 + 1.87 : -1.87, -1.02)
    const me = rel(v, p)
    if (!i && me.x > 1.44 && Math.abs(me.z) < 3.4) walk(local(v, 1.85, me.z > 0 ? 3.6 : -3.6))
    else if (!i && me.x > -1.61) walk(local(v, -1.87, me.z > 0 ? 3.6 : -3.6))
    else if (i && me.x < 1.61) walk(local(v, 1.87, me.z > 0 ? 3.6 : -3.6))
    else if (dist(p, target) > 0.36) walk(target)
    else {
      aim(local(v, i ? 1.09 : -1.09, -1))
      interact()
    }
  }
  if (w.raid?.pursuit) {
    if (w.raid.pursuit.kind === 'sea') {
      if (!w.raid.pursuit.boarded[i]) u.use = 'ski'
      u.go = 1
    } else if (atWheel(w, p.seat)) {
      u.hold = true
      u.use = action(w, i, s)?.id === 'alley' ? 'alley' : 'guide'
    } else u.use = p.stance ? '' : 'duck'
    return u
  }
  if (w.step === 'squad') {
    const q = raidTarget(w, i)
    if (dist(q, p) > 0.3) walk(q)
    else if (!p.stance) u.use = 'prone'
  }
  if (w.step === 'road' && atWheel(w, p.seat)) {
    const car = vehicleOf(w, p.seat),
      spot = arrival(w, vehicleIndex(w, p.seat)),
      gap = dist(car, spot),
      node = gap < 7 ? spot : roadAim(w, car)
    u.steer = clamp(angle(toward(car, node) - car.yaw) * 2.15, -1, 1)
    u.go = gap < 1.85 ? 0 : clamp(gap * 0.068, 0.18, w.stop ? 0.8 : 0.54)
    u.brake = gap < 1.85
    if (gap < 4 && Math.abs(car.speed) < 1.2) interact()
  }
  if (w.step === 'return' && p.seat < 0) {
    if (w.stop === 2 && p.z > -17) {
      walk({ x: entrance(w).x + 2, z: -17.5 })
      return u
    }
    if (p.kart >= 0) interact()
    else if (p.z > -22.2) walk(w.stop ? { x: entrance(w).x, z: -22.46 } : kartExitAim(p))
    else if (p.z > -25.9) walk({ x: entrance(w).x, z: -26.4 })
    else {
      const r = rel(v, p)
      if (i === 1 && !w.ride) {
        // A second player needs the passenger door once the driver is seated.
        const q = local(v, 1.91, -1.01)
        if (r.x < 1.52 && Math.abs(r.z) < 3.35) walk(local(v, r.x, -3.72))
        else if (r.x < 1.55) walk(local(v, 1.99, -3.65))
        else if (dist(q, p) > 0.46) walk(q)
        else {
          aim(local(v, 1.1, -1))
          interact()
        }
      } else if (r.x > 1.42 && r.z > -3.35) walk(local(v, 1.97, -3.72))
      else if (r.x > -1.63) walk(local(v, -1.98, -3.66))
      else {
        const q = local(v, -1.91, -1.01)
        walk(q)
        if (dist(q, p) < 0.51) {
          aim(local(v, -1.1, -1))
          u.go = 0
          interact()
        }
      }
    }
  }
  if (w.step === 'house' && p.inside && w.bedrooms) {
    const r = w.bedrooms[i],
      task = r.tasks[r.done],
      q = bedroomTarget(w, i)
    aim(q)
    if (Math.max(r.wife, r.baby) > 50 || r.cooldown) return u
    if (dist(p, q) > (task ? 0.36 : 1.7)) {
      u.go = 1
      u.brake = true
    } else if (!task) interact()
    else if (action(w, i, s)) {
      const mode = chores[task.kind].mode
      if (mode === 'tap') {
        if (Math.abs(r.charge - task.mark) < 0.08) interact()
      } else {
        u.hold = mode === 'hold' || r.charge < task.mark
        if (!r.charge) interact()
      }
    }
    return u
  }
  if (w.step === 'house' || w.step === 'activity') {
    if (p.inside) {
      if (w.goal && w.stop === 1) u.hold = p.energy < p.extra
      if (w.goal && w.stop === 3 && Math.abs(p.energy - p.extra) < 0.08) interact()
      if (w.goal && w.stop === 5) {
        u.steer = clamp((p.extra - p.energy) * 5, -1, 1)
        if (Math.abs(p.energy - p.extra) < 0.08) interact()
      }
      if (w.goal && w.stop === 7) {
        u.steer = 2 * p.extra - 1
        if (p.extra === 0.5) interact()
      }
      if (w.goal && w.stop === 2) {
        const q = w.people[(i + 1) % 6]
        aim(q)
        interact()
      }
      if (w.goal && w.stop === 4) {
        const q = station(w, i)
        u.yaw = toward(p, { x: q.x, z: -8 })
        u.pitch = 0.25
        interact()
      }
      if (w.goal && w.stop === 6) {
        if (!p.work) interact()
        else u.hold = p.energy < 0.59
      }
      if (w.goal && w.stop === 8) u.steer = clamp(-p.angle - p.energy, -1, 1)
    } else if (p.seat >= 0) interact()
    else {
      const r = rel(v, p),
        x = entrance(w).x
      if (p.z < -26.3 && r.x < 0 && Math.abs(r.z) < 3.2) walk(local(v, -1.94, -3.6))
      else if (p.z < -26.3 && r.x < 1.64) walk(local(v, 1.99, -3.65))
      else if (p.z < -22.8) walk({ x, z: p.z < -26.65 ? -26.41 : -22.4 })
      else {
        const q = station(w, i)
        walk(q)
        if (w.step === 'house') u.brake = true
        if (dist(p, q) < 2.2) {
          interact()
          u.go = 0
        }
      }
    }
  }
  if (w.step === 'park' || w.step === 'grid') {
    if (p.seat >= 0) interact()
    else if (p.kart < 0) {
      const r = rel(v, p)
      if (p.z < -26.3 && r.x < 0 && Math.abs(r.z) < 3.2) walk(local(v, -1.94, -3.6))
      else if (p.z < -26.3 && r.x < 1.64) walk(local(v, 1.99, -3.65))
      else if (p.z < -22.8) walk({ x: 36, z: p.z < -26.65 ? -26.41 : -22.4 })
      else {
        const n = [i, 0, 1, 2, 3, 4, 5].find((k) => !w.people.some((q) => q.kart === k))!,
          to = grid(n)
        walk(to)
        if (dist(p, to) < 2.4) {
          interact()
          if (u.use) u.go = 0
        }
      }
    }
  }
  if (w.step === 'race' && p.kart >= 0 && !p.finish) {
    const a = roadPoint(p),
      to = track(a.t + 5.2, 11 + (i % 2 ? 0.9 : -0.9))
    u.go = 0.86
    u.steer = clamp(angle(toward(p, to) - p.angle) * 2.11, -1, 1)
  }
  return u
}
