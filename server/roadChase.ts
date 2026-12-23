import { cityEnd, summitZ, nearestCross, onGrid, streets } from '../shared/blocks.ts'
import { cityAim, rowAt,streetLane } from '../shared/city.ts'
import type { Street } from './street.ts'
import { active } from '../shared/data.ts'
import { atWheel, vehicleIndex, capacity } from '../shared/fleet.ts'
import { detectionFactor } from '../shared/loadout.ts'
import { huntAim } from '../shared/hunt.ts'
import { angle, clamp, dist, roadAim, roadZ, toward, separateFleet, type Body } from '../shared/sim.ts'
import { searchBeam, smokeScreen, type RaidState } from '../shared/raid.ts'
import { spotlight } from './raidSearch.ts'
import { roadblock } from './raidRoadblocks.ts'
import { driveable, rideHandling, stopX } from '../shared/road.ts'
import {
  alleyPose,
  entrances, cityEntrances, escapeDoor,
  facingEntrance,
  nearbyEntrance,
  rollout,
  turnMs,
  escapeMs,
  type RoadSearch,
} from '../shared/getaway.ts'
import { lane } from './traffic.ts'

export function dispatch(v: Body, dir: number, city=false): RoadSearch {
  if(city){
    // A unit leaves a nearby service yard, even on a north/south street.
    // Prefer one behind the crew with room for the full opening turn.
    const score=(a:typeof entrances[number])=>Math.abs(a.x-v.x)+Math.abs(a.z+6-v.z)*1.5+
      ((v.x-a.x)*dir<27?68:0)+(Math.abs(v.x-a.x)<26?36:0)
    const launch=cityEntrances.reduce((a,b)=>score(a)<score(b)?a:b)
    return {launch,dir:Math.sign(v.x-launch.x)||dir}
  }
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
  const city=!!w.city&&!hunting
  const end = hunting ? 230 : city?cityEnd:stopX(w.trip) + 23
  if(city&&rowAt(from)!==0){
    const row=rowAt(from)
    const line=streets[Math.max(0,row-1)]
    const sign=(row<0? -Math.cos(from.yaw):Math.sin(from.yaw))<0?-1:1
    const dir=row<0?(from.z<summitZ+9?1:sign):from.x>=1788?-1:from.x<=99?1:sign
    for(const back of [0,3,7,12,18])for(const side of [dir*2.48,0,-dir*2.48]){
      const x=row<0?nearestCross(from.x)-side:from.x-back*dir
      const z=row<0?from.z-back*dir:line+side
      const pose={x,z,yaw:row<0?(dir>0?Math.PI:0):dir*Math.PI/2,speed:0,slide:0}
      if(!driveable(pose,end,ride,true))continue
      if(w.fleet!.some((u,j)=>j!==k&&dist(u,pose)<5.9))continue
      if(w.traffic?.some(u=>dist(u,pose)<5.5))continue
      return pose
    }
    return
  }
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
  if(assist&&w.city&&!hunting) {
    const door=a.destination??=escapeDoor(v)
    t.convoy.gps.drive(k,i,dt,!bot,{x:door.x,road:door.z+6,id:-1-cityEntrances.indexOf(door)})
  }else{
    delete a.destination
    t.roll(v, input, dt, false, i)
  }
  // At zero speed steering has no leverage. Only recover a sustained push
  // against a blockage. Coasting, braking and waiting do not trigger this.
  if (input.brake || Math.abs(input.go) < 0.3 || Math.hypot(v.x - x, v.z - z) > 0.65 * dt) {
    delete a.stalledSince
  } else {
    a.stalledSince ??= now
    if (now - a.stalledSince >= 1250) {
      const pose = lanePose(t, k, v)
      if (pose) Object.assign(v, pose)
      if(w.city)t.convoy.gps.reset(k)
      delete a.stalledSince
    }
  }
}

function tail(q: Body, v: Body, a: RoadSearch, limit: number, now: number, dt: number, done: boolean) {
  const target = a.hide?.from ?? a.last ?? v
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

function sightBroken(q: Body, v: Body, city=false) {
  // Occlusion along the shore and around the turn into Vince's street.
  for (let n = 1; n < 10; n++) {
    const x = q.x + ((v.x - q.x) * n) / 10,
      z = q.z + ((v.z - q.z) * n) / 10
    if (x > 4 && Math.abs(z - roadZ(x)) > 7.6 && !(city&&onGrid(x,z,.75))) return true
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
    } else if(w.city&&r.interrupted!=='hunt')cityTail(q,v,a,limit,now,dt,driver>=0&&done[driver])
    else tail(q, v, a, limit, now, dt, driver >= 0 && done[driver])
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
    const smoke = smokeScreen(w, q, v, 8)
    const occluded = !h && sightBroken(q, v, !!w.city)
    if (!intro && driver >= 0 && !done[driver]) roadblock(t, r, k, !smoke && !occluded && gap <= 40)
    const impact = (a.impactUntil ?? 0) > now
    // Lost units continue to the last actual contact. A second van can
    // radio a new position only with a close, unobstructed view of this car.
    if (!h && a.contact && (gap > 40 || (gap > 32 && occluded))) a.lost = true
    const partner = !h && a.contact && (a.lost || smoke || occluded)
      ? c.police.findIndex((unit, j) =>
          j !== k && unit.x > -200 && dist(unit, v) < 21 &&
          Math.abs(angle(toward(unit, v) - unit.yaw)) < 0.9 &&
          !smokeScreen(w, unit, v, 8) && !sightBroken(unit, v, !!w.city))
      : -1
    const radio = partner >= 0
    if (radio) a.backup = partner
    else if (a.backup !== undefined) delete a.backup
    // A short turn gives the tail time to round the corner. A sustained
    // break behind buildings can lose it even on a short city block.
    if (!intro && a.contact && occluded && !noise && !impact && !radio) {
      const since = a.obscuredAt ??= now
      if (now - since >= 1750 + (r.tier ?? 0) * 400) a.lost = true
    } else if (a.obscuredAt !== undefined) delete a.obscuredAt
    if ((!smoke && gap < 28 && !occluded) || radio || noise || impact || h) a.lost = false
    if (!intro && !h && !a.lost && a.contact &&
      (!a.last || dist(a.last, v) > 0.3) && (noise || impact || radio || (!smoke && !occluded)))
      a.last = { x: Math.round(v.x * 10) / 10, z: Math.round(v.z * 10) / 10, yaw: v.yaw, speed: 0 }
    const clear = stopped ? now >= (a.search || 0) && !revving : a.lost
    const lamp = !intro && !h && !occluded && !smoke && searchBeam(w, r, now, k)
    const inBeam = !!lamp && dist(lamp.aim, v) < lamp.radius
    for (const i of crew) {
      const p = w.people[i],
        player = s.players[i]
      c.gap[i] = Math.round(gap)
      if (done[i] || intro) {
        spotlight(r, i, now, false)
        continue
      }
      const masked = (p.hiddenUntil || 0) > now
      const lit = spotlight(r, i, now, inBeam && !masked && !p.stance)
      const concealed = masked || (!impact && !noise && !radio && !!(clear || smoke))
      r.hidden[i] = !!concealed
      const searching = now - r.searchAt >= 9600
      c.progress[i] = clamp(c.progress[i] + dt * (concealed && searching ? 1000 / escapeMs : -0.34), 0, 1)
      if (c.progress[i] >= 1) {
        done[i] = true
        continue
      }
      const close = gap < 11.5 && !h && !occluded
      const danger = (close || lit || (stopped && (noise || revving))) && !masked && !smoke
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
    // A driver's pursuit can finish several seconds before the passengers'.
    // While the ride is parked, following traffic must see its actual speed.
    // Keep the reverse movement when a crew is backing out of an alley.
    if (intro || driver < 0 || (done[driver] && h?.exit === undefined)) {
      v.speed = 0
      v.slide = 0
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
      }
    }
  })
  return now >= r.until || (!roads.some((a) => a?.hide) && done.every((d, i) => d || !active(s.players[i])))
}

// Pursuit uses the same connected streets as crew navigation. When the
// target is between avenues, route to the mouth of that cross street first.
function intercept(q:Body,target:Body){
  const end=rowAt(target), start=rowAt(q)
  if(end>=0){
    const road=end===0?roadZ(target.x):streets[end-1]
    if(start===end&&Math.abs(target.x-q.x)<9)return target
    return cityAim(q,{x:target.x,road},6.3)
  }
  const x=nearestCross(target.x)
  if(Math.abs(q.x-x)<5.5){
    return {x:x+(target.z<q.z?1.68:-1.68),z:target.z}
  }
  const roads=[roadZ(x),...streets]
  const cost=(z:number)=>Math.abs(z-q.z)+Math.abs(z-target.z)
  const road=start<0?roads.reduce((a,b)=>cost(a)<cost(b)?a:b):roads[start]
  return cityAim(q,{x,road},6.3)
}

export function cityTail(q:Body,v:Body,a:RoadSearch,limit:number,now:number,dt:number,done:boolean) {
 const target=a.hide?.from??a.last??v
 const gap=dist(q,target)
 if(gap<38)a.contact??=now
 const sweep=a.hide&&now-a.hide.start>1800
 let speed=!a.contact&&gap>38?Math.min(30,limit+2+(gap-38)*.39):limit*(gap<15?.87:.9)
 if(a.lost)speed*=.76
 let aim
 if(sweep&&a.hide&&rowAt(q)===rowAt(target)&&Math.abs(q.x-target.x)<55){
   const along=(q.x-a.hide.door.x)*a.dir
   speed=done||along>16?14:along>=-19?4.6:Math.min(26,11+(-along-19)*.49)
   const x=q.x+6*a.dir
   aim={x,z:streetLane(x,rowAt(target),a.dir)}
 }else{
   if(done){q.speed=0;return}
   speed=Math.min(speed,Math.max(0,(gap-5.55)/Math.max(dt,.001)))
   aim=intercept(q,target)
   if(Math.abs(target.x-q.x)>6)a.dir=Math.sign(target.x-q.x)
 }
 const delta=angle(toward(q,aim)-q.yaw)
 q.yaw=angle(q.yaw+clamp(delta,-dt*2.7,dt*2.7))
 const step=dt*speed*clamp(1-Math.abs(delta)*.64,0,1)
 const next={x:q.x+Math.sin(q.yaw)*step,z:q.z-Math.cos(q.yaw)*step}
 // Keep the unit in the lanes around a tight junction or U-turn.
 if((Math.abs(next.z-roadZ(next.x))<4.93&&next.x>-7&&next.x<cityEnd-1)||onGrid(next.x,next.z,-1.05)){
   q.x=next.x;q.z=next.z
   q.speed=step/Math.max(.001,dt)
 }else{
   const row=rowAt(q)
   const center=row<0?{x:nearestCross(q.x),z:q.z}: {x:q.x,z:row?streets[row-1]:roadZ(q.x)}
   q.x+=clamp(center.x-q.x,-dt*3,dt*3)
   q.z+=clamp(center.z-q.z,-dt*3,dt*3)
   q.speed=0
 }
}
