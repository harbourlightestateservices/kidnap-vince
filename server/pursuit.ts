import { breakwaterX, breakwaterZ, lightX, deflectCharter, launchZ } from '../shared/boat.ts'
import type { Street } from './street.ts'
import { searchBeam, smokeScreen, type RaidState } from '../shared/raid.ts'
import { spotlight } from './raidSearch.ts'
import { active } from '../shared/data.ts'
import { vehicleIndex, vehicleOf } from '../shared/fleet.ts'
import { dispatch, roadPursuit } from './roadChase.ts'
import { introMs, rollout } from '../shared/getaway.ts'
import { angle, clamp, dist, local, stopX, toward, type Body } from '../shared/sim.ts'
import { detectionFactor } from '../shared/loadout.ts'

export function startPursuit(t: Street, r: RaidState, indices: number[], goal: number) {
  const w = t.w
  const sea =
    r.interrupted === 'activity' && w.stop === 6 && !!goal && indices.some((i) => w.people[i].inside)
  const movingFleet = (k: number) => !w.hunt?.parked[k] && !w.hunt?.pulling[k] && !w.parkedFleet?.[k]
  const road =
    (r.interrupted === 'road' || r.interrupted === 'hunt') &&
    indices.some((i) => {
      const p = w.people[i],
        seat = p.seat >= 0 ? p.seat : p.lastSeat
      return seat !== undefined && seat >= 0 && movingFleet(vehicleIndex(w, seat))
    })
  if (!sea && !road) return false
  const anchor = sea ? w.people[indices.find((i) => w.people[i].inside)!].z : 0
  const craft = w.people.map((p, i) => ({
    x: stopX(w.trip) + (i - 2.5) * 2,
    z: anchor + launchZ,
    yaw: Math.PI + (2.5 - i) * 0.16,
    speed: 0,
  }))
  const police: Body[] = []
  const boarded = w.people.map((p, i) => (!sea ? p.seat >= 0 : p.inside && !t.s.players[i].online))
  r.pursuit = {
    kind: sea ? 'sea' : 'road',
    anchor,
    craft,
    police,
    roads: sea ? undefined : [],
    progress: w.people.map(() => 0),
    gap: w.people.map(() => 0),
    boarded,
  }
  r.mode = sea ? 'boat' : 'van'
  r.searchAt = t.now + (sea ? 6500 : introMs)
  r.until = sea ? t.now + 23500 : r.searchAt + 54000
  for (const [i, p] of w.people.entries()) {
    const seat = p.seat >= 0 ? p.seat : (p.lastSeat ?? -1)
    // The groom starts at the plaza with no seat history. He needs his
    // own foot patrol while the vans pursue the arriving fleet.
    if (!sea && seat < 0 && active(t.s.players[i]) && !p.inside && !w.city?.guests?.[i]) {
      p.stamp = t.now
      p.carry = -1
      p.speed = 0
      continue
    }
    const k = vehicleIndex(w, seat),
      v = sea ? craft[i] : vehicleOf(w, seat)
    if (!active(t.s.players[i]) || (sea ? !p.inside : seat < 0 || !movingFleet(k))) {
      r.escaped![i] = true
      continue
    }
    // A cast or vehicle interaction just before the siren must not block boarding.
    // The interrupted action's cooldown is restored from the raid snapshot.
    p.stamp = t.now
    p.carry = -1
    if (sea || p.seat >= 0) p.yaw = 0
    p.pitch = -0.1
    p.stance = undefined
    p.inside = false
    if (sea) {
      const side = i % 2 ? -1 : 1
      const x = stopX(w.trip) + side * (24 + Math.floor(i / 2) * 7)
      const q = { x, z: anchor + 10 + Math.floor(i / 2) * 6 }
      police[i] = { ...q, yaw: toward(q, v), speed: 0 }
    } else if (!r.pursuit.roads![k]) {
      const a = dispatch(
        v,
        r.interrupted === 'hunt' ? -1 : Math.sign(Math.sin(v.yaw)) || 1,
        !!w.city && r.interrupted !== 'hunt',
      )
      r.pursuit.roads![k] = a
      police[k] = { ...rollout(a.launch, a.dir, 0), speed: 0 }
    }
  }
  // Keep indices stable for a convoy with empty seats.
  for (let k = 0; k < (sea ? 6 : w.fleet!.length); k++)
    if (!police[k]) police[k] = { x: -300, z: -300, yaw: 0, speed: 0 }
  if (!police.some((v) => v.x > -200)) {
    delete r.pursuit
    return false
  }
  for (const q of police) r.officers.push({ ...q, y: 1.05, stride: 0, alert: false, deployed: false })
  return true
}

// Constrain the pilot and pursuing hulls to water. Slide around the
// lighthouse and shallow rocks rather than passing the camera through them.
export function keepAfloat(v: { x: number; z: number }, centre: number, clearance: number) {
  const shift = (x: number, z: number, r: number) => {
    const dx = v.x - centre - x,
      dz = v.z - z
    const need = r + clearance
    if (dx * dx + dz * dz >= need * need) return
    const d = Math.hypot(dx, dz)
    v.x = centre + x + (d ? dx / d : 1) * need
    v.z = z + (d ? dz / d : 0) * need
  }
  if (v.z < 47) {
    for (const side of [-1, 1]) {
      for (let j = 0; j < 6; j++) shift(side * breakwaterX(j), breakwaterZ(j), 6.22)
      shift(side * 13, 9 + side * 5, 2.1)
    }
    shift(lightX, 27, 1.84)
  }
}
function clearBoat(boat: Body, p: { x: number; z: number }, space: number) {
  const x = boat.x - p.x,
    z = boat.z - p.z,
    n = Math.hypot(x, z)
  if (n >= space) return
  boat.x = p.x + (n ? x / n : 1) * space
  boat.z = p.z + (n ? z / n : 0) * space
}

function ski(t: Street, i: number, v: Body, dt: number) {
  const w = t.w,
    p = w.people[i],
    pad = t.pads[i],
    bot = !t.s.players[i].online
  const fresh = t.now - pad.time < 410
  const go = bot ? 0.9 : fresh ? pad.go : 0,
    brake = !bot && fresh && pad.brake
  const steer = bot
    ? clamp(angle(Math.PI - v.yaw) * 2 + 0.28 * Math.sin(t.now * 0.002 + i), -1, 1)
    : fresh
      ? pad.steer
      : 0
  const target = brake ? 0 : go * (go < 0 ? 5 : (p.boostUntil || 0) > t.now ? 20 : 16)
  v.speed += clamp(target - v.speed, -dt * 14, dt * 7.8)
  v.yaw = angle(v.yaw + dt * steer * (v.speed < 0 ? -1 : 1) * 1.85)
  const n = local(v, 0, -v.speed * dt)
  const x = stopX(w.trip)
  v.x = clamp(n.x, x - 83, x + 83)
  v.z = clamp(n.z, -7.8, 205)
  keepAfloat(v, x, 0.94)
  if (v.x !== n.x || v.z !== n.z) v.speed *= 0.73
  deflectCharter(v, x, w.raid!.pursuit!.anchor)
  Object.assign(p, { x: v.x, z: v.z, speed: v.speed })
}
export function pursue(t: Street, r: RaidState, dt: number) {
  const { w, s, now } = t,
    c = r.pursuit!,
    done = r.escaped!
  if (c.kind === 'road') return roadPursuit(t, r, dt)
  for (const [i] of w.people.entries()) {
    if (done[i] || !active(s.players[i])) continue
    if (!s.players[i].online && now - r.started > 900 + i * 180) c.boarded[i] = true
    if (c.boarded[i]) ski(t, i, c.craft[i], dt)
  }
  for (const [k, q] of c.police.entries()) {
    if (q.x < -200) continue
    const rider = k,
      v = c.craft[k],
      target = c.boarded[k] ? v : w.people[k]
    const gap = dist(q, target),
      o = r.officers[k]
    const turning = angle(toward(q, target) - q.yaw)
    q.yaw = angle(q.yaw + clamp(turning, -dt * 1.85, dt * 1.85))
    const speed = now < r.searchAt ? 4.4 : 12,
      stop = 3.8
    q.speed = done[rider] ? 0 : Math.min(speed, Math.max(0, gap - stop) / Math.max(0.001, dt))
    Object.assign(q, local(q, 0, -q.speed * dt))
    // The skipper steers around the other riders, even while pursuing
    // someone else. Otherwise a passing boat can fill the pilot's view.
    for (let pass = 0; pass < 2; pass++) {
      keepAfloat(q, stopX(w.trip), 2.38)
      for (let j = 0; j < k; j++) if (c.police[j].x > -200) clearBoat(q, c.police[j], 4.28)
      for (const [j, other] of c.craft.entries()) if (c.boarded[j]) clearBoat(q, other, 4.18)
      clearBoat(q, target, 4.18)
      deflectCharter(q, stopX(w.trip), c.anchor)
    }
    const mount = local(q, 0, 0.2)
    Object.assign(o, mount, { yaw: q.yaw, alert: gap < 11, y: 0.62 })
    for (const [i, p] of w.people.entries()) {
      if (i !== k || done[i] || !active(s.players[i])) continue
      const masked = (p.hiddenUntil || 0) > now || smokeScreen(w, q, target, 6)
      const talk = (p.phoneNoise || 0) > now
      c.gap[i] = Math.round(gap)
      const moving = c.boarded[i]
      const lamp = moving && !masked && searchBeam(w, r, now, k)
      const lit = spotlight(r, i, now, !!lamp && dist(lamp.aim, target) < lamp.radius)
      const clear = moving && (gap >= 32 + (talk ? 8 : 0) || masked)
      c.progress[i] = clamp(c.progress[i] + dt * (clear ? 0.31 : -0.3), 0, 1)
      r.hidden[i] = clear
      if (c.progress[i] >= 1) {
        done[i] = true
        v.speed = 0
        continue
      }
      if (now < r.searchAt) continue
      const danger = gap < 12 || !moving || lit
      const rate =
        23 *
        detectionFactor(s, i) *
        (talk ? 1.4 : 1) *
        (p.stance ? 0.6 : 1) *
        (s.players[i].power === 1 ? 0.55 : 1)
      r.exposure[i] = clamp(r.exposure[i] + dt * (danger && !masked ? rate : -18), 0, 100)
      if (r.exposure[i] >= 100 || now >= r.until) {
        if (s.players[i].power === 2) {
          s.players[i].power = -1
          done[i] = true
          r.exposure[i] = 0
        } else {
          t.raid.capture(i, 'Harbour pursuit')
          p.seat = -1
          done[i] = true
        }
      }
    }
  }
  return now >= r.until || done.every((d, i) => d || !active(s.players[i]))
}
