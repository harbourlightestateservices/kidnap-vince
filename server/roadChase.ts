import type { Street } from './street.ts'
import { active } from '../shared/data.ts'
import { atWheel, vehicleIndex, capacity } from '../shared/fleet.ts'
import { detectionFactor } from '../shared/loadout.ts'
import { huntAim } from '../shared/hunt.ts'
import { angle, clamp, dist, roadAim, roadZ, toward, separateFleet, type Body } from '../shared/sim.ts'
import type { RaidState } from '../shared/raid.ts'
import { driveable, rideHandling, stopX } from '../shared/road.ts'
import {
  alleyPose,
  entrances,
  facingEntrance,
  nearbyEntrance,
  rollout,
  turnMs,
  escapeMs,
  type RoadSearch,
} from '../shared/getaway.ts'
import { lane } from './traffic.ts'

export function dispatch(v: Body, dir: number): RoadSearch {
  // Start around a real corner behind this convoy, even on the opening hunt.
  const roads = entrances.filter((a) => (v.x - a.x) * dir > 26)
  const launch = roads.sort((a, b) => Math.abs(v.x - a.x) - Math.abs(v.x - b.x))[0]
  if (launch) return { launch, dir }
  // Vince's cross street is west of the first workshop.
  return dir === 1 ? { launch: entrances[0], dir: -1 } : { launch: entrances[entrances.length - 1], dir: 1 }
}

export function takeAlley(t: Street, i: number) {
  const { w, now } = t,
    p = w.people[i],
    r = w.raid
  if (!r || r.pursuit?.kind !== 'road' || w.zone !== 2 || r.escaped?.[i] || p.seat < 0 || !atWheel(w, p.seat))
    return
  const k = vehicleIndex(w, p.seat),
    v = w.fleet![k],
    a = r.pursuit.roads?.[k],
    // A tap can arrive a few metres past the position shown on the client.
    door = nearbyEntrance(v, Math.min(3, Math.abs(v.speed) * 0.25))
  if (!door || !a || a.hide) return
  delete a.stalledSince
  a.hide = { door, from: { ...v }, start: now, slot: k }
  a.search = now + turnMs + (dist(v, r.pursuit.police[k]) < 14 ? 4300 : 800)
  v.slide = 0
}

// Keep the car on its current stretch of road and face along the lane. This is
// also the end pose of the reverse animation after a nose-first alley entry.
function lanePose(t: Street, k: number, from: Body): Body | undefined {
  const w = t.w,
    ride = t.s.ride
  const hunting = w.raid?.interrupted === 'hunt'
  const end = hunting ? 230 : stopX(w.trip) + 23
  if (from.x < 4 && from.z > -27)
    return { x: 0, z: clamp(from.z, -25, 13), yaw: hunting && from.z < -20 ? Math.PI : 0, speed: 0, slide: 0 }
  const dir = hunting || from.x > end - 18 ? -1 : 1
  const { halfLength, halfWidth } = rideHandling[ride]
  for (const back of [0, 3, 6]) {
    const x = clamp(from.x - back * dir, -4, end - 4)
    const yaw = toward({ x, z: roadZ(x) }, { x: x + dir, z: roadZ(x + dir) })
    for (const z of [lane(x, dir), roadZ(x), lane(x, -dir)]) {
      const pose = { x, z, yaw, speed: 0, slide: 0 }
      if (!driveable(pose, end, ride)) continue
      if (
        w.fleet!.some(
          (v, j) =>
            j !== k && Math.abs(v.x - x) < 2 * halfLength + 0.3 && Math.abs(v.z - z) < 2 * halfWidth + 0.3,
        )
      )
        continue
      if (w.traffic?.some((v) => Math.abs(v.x - x) < halfLength + 2.4 && Math.abs(v.z - z) < halfWidth + 1.2))
        continue
      return pose
    }
  }
}

function drive(t: Street, r: RaidState, k: number, i: number, a: RoadSearch, dt: number) {
  const { w, s, now } = t,
    v = w.fleet![k],
    u = t.pads[i],
    bot = !s.players[i].online
  const fresh = now - u.time < 410
  const assist = bot || (fresh && u.hold && Math.abs(u.steer) < 0.25)
  const nearby = nearbyEntrance(v)
  if (!a.hide && nearby) {
    const turning = !assist && fresh && !u.brake && u.go >= 0 && (u.go > 0 || v.speed > 1)
    if (
      (bot && Math.abs(nearby.x - v.x) < 8) ||
      (turning && facingEntrance(v, nearby, rideHandling[s.ride].halfLength))
    ) {
      takeAlley(t, i)
    }
  }
  const h = a.hide
  if (h) {
    const t0 = h.exit === undefined ? (now - h.start) / turnMs : 1 - (now - h.exit) / turnMs
    const old = { x: v.x, z: v.z }
    Object.assign(v, alleyPose(h, clamp(t0, 0, 1)))
    v.speed = (dist(old, v) / Math.max(0.001, dt)) * (h.exit === undefined ? 1 : -1)
    if (t0 <= 0 && h.exit !== undefined) {
      Object.assign(v, h.from, { speed: 0, slide: 0 })
      delete a.hide
    }
    return
  }
  const hunting = r.interrupted === 'hunt'
  const goal = hunting ? huntAim(v) : roadAim(w, v, 8)
  const input = assist
    ? { ...u, go: 0.97, steer: clamp(angle(toward(v, goal) - v.yaw) * 2.2, -1, 1), brake: false }
    : fresh
      ? u
      : { ...u, go: 0, steer: 0, brake: true }
  const x = v.x,
    z = v.z
  t.roll(v, input, dt, false, i)
  // At zero speed steering has no leverage. Only recover a sustained push
  // against a blockage. Coasting, braking and waiting do not trigger this.
  if (input.brake || Math.abs(input.go) < 0.3 || Math.hypot(v.x - x, v.z - z) > 0.65 * dt) {
    delete a.stalledSince
  } else {
    a.stalledSince ??= now
    if (now - a.stalledSince >= 1250) {
      const pose = lanePose(t, k, v)
      if (pose) Object.assign(v, pose)
      delete a.stalledSince
    }
  }
}

function tail(q: Body, v: Body, a: RoadSearch, limit: number, now: number, dt: number, done: boolean) {
  const target = a.hide?.from ?? v
  const gap = dist(q, target)
  const close = gap < 38
  if (close) a.contact ??= now
  const onSide = target.x < 6 && target.z > -27
  const side = q.x < 6 && q.z > -29
  const dir = Math.sign(target.x - q.x) || a.dir
  let speed =
    !a.contact && gap > 38 ? Math.min(32, limit + 2 + (gap - 38) * 0.46) : limit * (gap < 15 ? 0.87 : 0.89)
  if (a.hide && now - a.hide.start > 1800) {
    // Sweep the last known entrance instead of following through a wall.
    const along = (q.x - a.hide.door.x) * a.dir
    if (done || along > 16) speed = 14
    else if (along >= -19) speed = 4.6
    else speed = Math.min(32, 11 + (-along - 19) * 0.49)
    const x = q.x + speed * dt * a.dir
    const z = lane(x, a.dir)
    const nextZ = q.z + clamp(z - q.z, -dt * speed * 0.65, dt * speed * 0.65)
    const yaw = toward(q, { x, z: nextZ })
    q.yaw = angle(q.yaw + clamp(angle(yaw - q.yaw), -dt * 2.6, dt * 2.6))
    q.x = x
    q.z = nextZ
  } else {
    const point =
      onSide && (side || q.x < 4)
        ? target
        : onSide
          ? { x: 0, z: -32 }
          : side
            ? { x: 0, z: -34 }
            : {
                x: q.x + dir * Math.min(5, Math.abs(target.x - q.x)),
                z: lane(q.x + dir * Math.min(5, Math.abs(target.x - q.x)), dir),
              }
    if (!done) {
      if (a.lost) speed *= 0.72
      speed = Math.min(speed, Math.max(0, gap - 5.6) / Math.max(0.001, dt))
      const delta = angle(toward(q, point) - q.yaw)
      q.yaw = angle(q.yaw + clamp(delta, -dt * 2.45, dt * 2.45))
      const step = speed * dt * clamp(1 - Math.abs(delta) * 0.5, 0.15, 1)
      q.x += Math.sin(q.yaw) * step
      q.z -= Math.cos(q.yaw) * step
      a.dir = dir
    }
    if (!onSide && !side) q.z = clamp(q.z, roadZ(q.x) - 4.63, roadZ(q.x) + 4.63)
  }
  q.speed = done && !a.hide ? 0 : speed
}

function sightBroken(q: Body, v: Body) {
  // Occlusion along the shore and around the turn into Vince's street.
  for (let n = 1; n < 10; n++) {
    const x = q.x + ((v.x - q.x) * n) / 10,
      z = q.z + ((v.z - q.z) * n) / 10
    if (x > 4 && Math.abs(z - roadZ(x)) > 7.6) return true
  }
  return false
}

export function roadPursuit(t: Street, r: RaidState, dt: number) {
  const { w, s, now } = t,
    c = r.pursuit!,
    done = r.escaped!,
    roads = c.roads!,
    limit = rideHandling[s.ride].speed
  const intro = now < r.searchAt
  const rider = (k: number) => w.people.findIndex((p) => p.seat === k * capacity[s.ride])
  if (!intro) {
    roads.forEach((a, k) => {
      const i = rider(k)
      if (i >= 0 && (!done[i] || a.hide?.exit !== undefined)) drive(t, r, k, i, a, dt)
    })
    if (!roads.some((a) => a?.hide)) separateFleet(w, s.ride, now)
    t.syncSeats()
  }
  roads.forEach((a, k) => {
    const driver = rider(k),
      v = w.fleet![k],
      q = c.police[k],
      o = r.officers[k]
    if (intro) {
      const u = clamp((now - r.started - 1150) / 3450, 0, 1)
      Object.assign(q, rollout(a.launch, a.dir, u), { speed: u > 0 ? 9 : 0 })
    } else tail(q, v, a, limit, now, dt, driver >= 0 && done[driver])
    const gap = dist(q, v),
      h = a.hide
    Object.assign(o, { x: q.x, z: q.z, yaw: q.yaw, alert: !intro && gap < 14 })
    const crew = w.people.flatMap((p, i) =>
      p.seat >= 0 && vehicleIndex(w, p.seat) === k && active(s.players[i]) ? [i] : [],
    )
    if (crew.some((i) => (w.people[i].phoneNoise || 0) > now)) a.noiseUntil = now + 1200
    const noise = (a.noiseUntil || 0) > now
    const stopped = h && now >= h.start + turnMs
    const u = t.pads[driver]
    const revving =
      stopped &&
      driver >= 0 &&
      s.players[driver].online &&
      now - u.time < 410 &&
      Math.abs(u.go) > 0.15 &&
      !u.brake
    const smoke = w.effects?.some((e) => e.id === 28 && (dist(e, q) < 8 || dist(e, v) < 8))
    // Once the driver breaks contact, SWAT must get close to identify
    // the car again. A noisy phone gives away its position immediately.
    if (!h && a.contact && (gap > 40 || (gap > 32 && sightBroken(q, v)))) a.lost = true
    if (gap < 28 || noise || h) a.lost = false
    const clear = stopped ? now >= (a.search || 0) && !revving : a.lost
    for (const i of crew) {
      const p = w.people[i],
        player = s.players[i]
      c.gap[i] = Math.round(gap)
      if (done[i] || intro) continue
      const masked = (p.hiddenUntil || 0) > now
      const concealed = masked || (!noise && !!(clear || smoke))
      r.hidden[i] = !!concealed
      const searching = now - r.searchAt >= 9600
      c.progress[i] = clamp(c.progress[i] + dt * (concealed && searching ? 1000 / escapeMs : -0.34), 0, 1)
      if (c.progress[i] >= 1) {
        done[i] = true
        continue
      }
      const close = gap < 11.5 && !h
      const danger = (close || (stopped && (noise || revving))) && !masked && !smoke
      const rate =
        15.5 *
        detectionFactor(s, i) *
        (noise ? 1.45 : 1) *
        (p.stance ? 0.66 : 1) *
        (player.power === 1 ? 0.55 : 1)
      r.exposure[i] = clamp(r.exposure[i] + dt * (danger ? rate : -11), 0, 100)
      if (r.exposure[i] >= 100 || now >= r.until) {
        if (player.power === 2) {
          player.power = -1
          r.exposure[i] = 0
        } else t.raid.capture(i, 'Road pursuit')
        done[i] = true
      }
    }
    if (crew.every((i) => done[i] || !active(s.players[i]))) {
      if (h) {
        if (driver < 0) {
          // Leave the empty ride accessible while the crew are on foot.
          if (now >= r.until || done.every((d, i) => d || !active(s.players[i]))) {
            Object.assign(v, lanePose(t, k, h.from) ?? h.from, { speed: 0, slide: 0 })
            delete a.hide
          }
          return
        }
        if (h.exit === undefined) {
          h.exit = now
          h.from = lanePose(t, k, h.from) ?? h.from
        }
        if (now >= r.until) {
          Object.assign(v, h.from, { speed: 0, slide: 0 })
          delete a.hide
        }
      } else v.speed = 0
    }
  })
  return now >= r.until || (!roads.some((a) => a?.hide) && done.every((d, i) => d || !active(s.players[i])))
}
