import { pinFor } from '../shared/city.ts'
import { touchingTraffic, driveable } from '../shared/road.ts'
import { cityEnd } from '../shared/blocks.ts'
import { cityPath, place } from '../shared/city.ts'
import { angle, clamp, dist, local, rel, rideHandling, toward, type Point, type Body } from '../shared/sim.ts'
import type { Street } from './street.ts'

type Goal = { x: number; road: number; id: number }
type Plan = {
  pin: number
  points: Point[]
  at: number
  goal: Point
  prev: Point
  pause: number
  tried?: boolean
  reverse?: { steer: number; remaining: number }
}

// Keep the chosen intersection until the turn is finished. Recomputing the
// nearest corner every frame can make a driver oscillate in a junction.
export class Navigation {
  paths = new Map<number, Plan>()
  constructor(private t: Street) {}
  reset(k?: number) {
    if (k === undefined) this.paths.clear()
    else this.paths.delete(k)
  }
  private route(k: number, v: Body, q: Goal) {
    const pin = q.id
    let plan = this.paths.get(k)
    if (!plan || plan.pin !== pin || dist(v, plan.prev) > 6) {
      const h = rideHandling[this.t.s.ride],
        count = this.t.w.fleet!.length
      let points = cityPath(v, q)
      if (q.id >= 0 && count > 1 && Math.abs(q.x - v.x) + Math.abs(q.road - v.z) > 13) {
        // The back of the line becomes the front when the group makes a
        // U-turn. Aim the first arrival just beyond the door and let the
        // others queue behind, regardless of which seat they started in.
        const last = points[Math.max(0, points.length - 3)]
        const dir = Math.sign(q.x - last.x) || Math.sign(q.x - v.x) || 1
        const x = q.x + dir * ((count - 1) * (h.halfLength + 0.6) + 1.55)
        points = cityPath(v, { ...q, x })
      }
      plan = { pin, points, at: 0, prev: { x: v.x, z: v.z }, goal: points[points.length - 1], pause: 0 }
      this.paths.set(k, plan)
    }
    return plan
  }
  // Sample the cornering arc out to the current stopping distance. A
  // turning bus sweeps much more pavement than a line along its bonnet.
  private safeSpeed(v: Body, steer: number, wanted: number) {
    const { w, s } = this.t
    if (!wanted) return 0
    const speed = Math.abs(v.speed)
    const ride = rideHandling[s.ride]
    const horizon = (speed * speed) / 25 + speed * 0.12 + 1.14
    const nearby = (p: Point) => Math.abs(p.x - v.x) < horizon + 7 && Math.abs(p.z - v.z) < horizon + 7
    const people = w.crossings?.filter(nearby)
    const cars = w.traffic?.filter(nearby)
    if (!cars?.length && !people?.length) return wanted
    let x = v.x,
      z = v.z,
      a = v.yaw
    const curve = (steer * ride.turn) / Math.max(4 + 2.8 * clamp((speed - 3.6) / 4, 0, 1), speed)
    const step = 0.35
    for (let distance = step; distance < horizon; distance += step) {
      a += curve * step
      x += Math.sin(a) * step
      z -= Math.cos(a) * step
      const pose = { x, z, yaw: a, speed }
      const t = Math.min(0.83, distance / Math.max(speed, 2.75))
      const risk = people?.some((q) => {
        const r = rel(pose, q)
        return Math.abs(r.x) < ride.halfWidth + 0.44 && Math.abs(r.z) < ride.halfLength + 0.6
      })
      const cutting = cars?.some((q) => {
        if (
          Math.abs(q.x - v.x) > distance + 5 + q.speed * t ||
          Math.abs(q.z - v.z) > distance + 5 + q.speed * t
        )
          return false
        const at = { ...q, ...local(q, 0, -q.speed * t) }
        if (touchingTraffic(pose, s.ride, [at])) return true
        // Check both ends of the likely motion range. Snapshots advance
        // every second simulation tick and the car ahead may brake.
        if (q.speed < 0.3) return false
        const slow = Math.max(0, t - 0.08)
        Object.assign(at, local(q, 0, -Math.max(0, (q.speed - 6 * slow) * slow)))
        return touchingTraffic(pose, s.ride, [at])
      })
      if (risk || cutting) {
        const allowed = Math.sqrt(20 * Math.max(0, distance - 0.85))
        return Math.min(wanted, allowed)
      }
    }
    return wanted
  }

  private reverse(k: number, i: number, plan: Plan, v: Body, rot: number, dt: number) {
    const { s, w } = this.t,
      ride = rideHandling[s.ride]
    // Check the whole swept rear corner, not just a ray through the axle.
    const steer = plan.reverse?.steer ?? -Math.sign(rot)
    const clear = (distance: number) => {
      const yaw = v.yaw - (steer * distance * ride.turn) / 4
      const pose = { ...v, ...local({ ...v, yaw: (v.yaw + yaw) / 2 }, 0, distance), yaw }
      return (
        driveable(pose, cityEnd, s.ride, true) &&
        !touchingTraffic(pose, s.ride, w.traffic) &&
        !w.fleet!.some((q) => q !== v && dist(pose, q) < ride.halfLength * 2 + 0.15) &&
        !w.crossings?.some((p) => {
          if (dist(pose, p) > 4) return false
          const q = rel(pose, p)
          return Math.abs(q.x) < ride.halfWidth + 0.51 && Math.abs(q.z) < ride.halfLength + 0.55
        })
      )
    }
    if (!plan.reverse) {
      if (plan.pause < 0.94 || Math.abs(rot) < 0.5 || !clear(0.37) || !clear(0.91)) return false
      plan.reverse = { steer, remaining: Math.min(3.2, (Math.abs(rot) * 3.1) / ride.turn) }
    }
    const blocked = plan.reverse.remaining < 0.21 || Math.abs(rot) < 0.31 || !clear(0.42) || !clear(0.68)
    if (k === 0) w.wheel = steer
    this.t.roll(
      v,
      { ...this.t.pads[i], go: blocked ? 0 : -2.14 / (ride.speed * 0.35), brake: blocked, steer },
      dt,
      false,
      i,
      true,
    )
    plan.reverse.remaining -= dist(v, plan.prev)
    plan.prev = { x: v.x, z: v.z }
    if (blocked && v.speed === 0) {
      delete plan.reverse
      plan.pause = 0
    }
    return true
  }
  drive(k: number, i: number, dt: number, human = false, goalOverride?: Goal) {
    const { w, s, now } = this.t,
      v = w.fleet![k],
      q = goalOverride ?? place(pinFor(w.city!, i)),
      u = this.t.pads[i]
    const plan = this.route(k, v, q),
      { points, goal } = plan
    const gap = dist(goal, v),
      ride = rideHandling[s.ride],
      within = Math.abs(v.x - q.x) < 14 && Math.abs(v.z - q.road) <= 6.5
    const arc = clamp(2.6 + Math.abs(v.speed) * 0.32, 2.6, 6.5)
    while (plan.at < points.length - 1 && dist(v, points[plan.at]) < arc) plan.at++
    const target = points[plan.at]
    if (dist(v, target) > 15) {
      this.reset(k)
      return
    }
    const aim = toward(v, target),
      rot = angle(aim - v.yaw)
    const after = points[Math.min(points.length - 1, plan.at + 2)]
    const corner = target !== after ? Math.abs(angle(toward(target, after) - aim)) : 0
    let speed = Math.min(
      ride.speed * 0.88,
      Math.sqrt(Math.max(0, gap - 1.15) * 10),
      ride.speed / (1 + 1.15 * Math.abs(rot) + 0.62 * corner),
    )
    if (gap < 1.4 || (within && (gap < 3.8 || Math.abs(rot) > 2))) speed = 0
    const other = w.fleet!,
      limit = 2 * ride.halfLength + 1.2
    for (const car of [...other, ...(w.traffic ?? [])]) {
      if (car === v || dist(v, car) > 16) continue
      const dx = car.x - v.x,
        dz = car.z - v.z
      const along = dx * Math.sin(v.yaw) - dz * Math.cos(v.yaw)
      const across = dx * Math.cos(v.yaw) + dz * Math.sin(v.yaw)
      if (along <= 0) continue
      const facing = Math.cos(car.yaw - v.yaw)
      // Yield to traffic crossing in front and anticipate where a moving
      // vehicle will be when our front bumper reaches its lane.
      const time = clamp((along - ride.halfLength) / Math.max(v.speed, 4), 0, 1.75)
      const crossSpeed = Math.sin(car.yaw - v.yaw) * car.speed
      const crossing = Math.abs(facing) < 0.68
      // At the end of a turn the car ahead may already face along our
      // new lane. Leave room for its near rear corner as we straighten.
      const merging =
        !crossing &&
        facing > 0.68 &&
        car.speed > 1 &&
        (corner > 0.18 || Math.abs(rot) > 0.16 || facing < 0.94) &&
        along < 8
      const room = ride.halfWidth + (crossing ? 2.48 : merging ? 2.21 : 1.17)
      if (Math.abs(across) > room && (!crossing || Math.abs(across + crossSpeed * time) > room)) continue
      if (crossing && Math.abs(across) > room && car.speed < 0.5) continue
      if (crossing && Math.abs(across) > room * 0.6 && across * crossSpeed > 0) continue
      const follow = car.speed * Math.cos(car.yaw - v.yaw)
      // A car that turns ahead of us is still in our path until its rear
      // bumper clears the junction. Leave room to follow the wider arc.
      const turning = corner > 0.15 || Math.abs(rot) > 0.18 || Math.abs(crossSpeed) > 0.75
      const safe = other.includes(car) ? limit : ride.halfLength + (crossing ? 2.7 : turning ? 4.25 : 3.12)
      speed = Math.min(speed, Math.max(0, (along - safe) * 1.65 + Math.max(0, follow)))
    }
    if (human && !plan.tried) {
      plan.tried = true
      if (Math.abs(rot) > 1.68 && Math.abs(v.speed) < 0.2 && !within) plan.pause = 1
    }
    const steer = clamp(rot * (Math.abs(v.speed) < 5 ? 2.48 : 1.98) + (w.people[i].sway || 0) * 0.75, -1, 1)
    if (human && speed > 0) speed = this.safeSpeed(v, steer, speed)
    if (
      human &&
      (plan.reverse || (plan.pause >= 0.94 && Math.abs(v.speed) < 0.25)) &&
      this.reverse(k, i, plan, v, rot, dt)
    )
      return
    // At a junction, the straight bumper projection can intersect a
    // stopped vehicle even though the curved route goes around it.
    // Probe one metre along the turn before rolling past a waiting car.
    if (speed < 0.2 && Math.abs(v.speed) < 0.26 && !within) {
      plan.pause += dt
      if (human && this.reverse(k, i, plan, v, rot, dt)) return
      if (plan.pause > 0.52) {
        const nextYaw = v.yaw + clamp(rot, -0.33, 0.33)
        const ahead = { ...v, ...local({ ...v, yaw: nextYaw }, 0, -1), yaw: nextYaw }
        if (
          !touchingTraffic(ahead, s.ride, w.traffic) &&
          driveable(ahead, cityEnd, s.ride, true) &&
          !other.some((c) => c !== v && dist(c, ahead) < 2 * ride.halfLength + 0.35)
        ) {
          speed = human ? this.safeSpeed(v, steer, 1.28) : 1.28
        }
      }
    } else if (speed > 1.6 || within) plan.pause = 0
    if (human) {
      // Keep enough turning room for the front overhang at a T junction.
      if (Math.abs(rot) > 0.98) speed = Math.min(speed, ride.turn * 2.36)
      if (k === 0) w.wheel = steer
      this.t.roll(
        v,
        { ...u, steer, go: speed / ride.speed, brake: speed < v.speed - 0.55 || speed < 0.1 },
        dt,
        false,
        i,
        true,
      )
      plan.prev = { x: v.x, z: v.z }
      return
    }

    // Bot drivers account for the length of their ride and rotate at a
    // bounded rate. Drop to walking pace for a three point turn.
    const steering = clamp(rot, -ride.turn * dt, ride.turn * dt)
    if (Math.abs(rot) > 1.1) speed = Math.min(speed, Math.max(0, Math.cos(rot) * 3))
    v.speed += clamp(speed - v.speed, -12 * dt, ride.acc * dt)
    v.steering = clamp(steering / (ride.turn * dt), -1, 1)
    v.braking = speed < v.speed - 0.35
    v.yaw = angle(v.yaw + steering)
    const move = Math.min(v.speed * dt, dist(v, target))
    v.slide = 0
    Object.assign(v, local(v, 0, -move))
    if (k === 0) w.wheel = clamp(rot * 1.84, -1, 1)
    if (plan.pause > 3.6) this.reset(k)
    plan.prev = { x: v.x, z: v.z }
  }
}
