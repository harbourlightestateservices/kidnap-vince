// Long-run playtest controls. Only read the local snapshot and send ordinary
// inputs, including when this process is driving several independent clients.
import { active, type RoomState } from '../shared/data.ts'
import {
  angle,
  clamp,
  dist,
  eye,
  roadPoint,
  station,
  stopX,
  toward,
  track,
  type Input,
} from '../shared/sim.ts'
import {
  axeCount,
  axePitch,
  bullPush,
  bullShift,
  laserSolo,
  laserTrace,
  tagDrone,
  targetHeight,
  targetZ,
  throwZ,
  voyage,
} from '../shared/activities.ts'
import { fishRun, school } from '../shared/charter.ts'
import { bendAt, wrongWay } from '../shared/karts.ts'

const axis = (n: number) => clamp(n, -1, 1)

export function originalControls(s: RoomState, i: number, seq: number, now: number): Input | undefined {
  const w = s.world,
    p = w?.people[i]
  if (!w || !p || !active(s.players[i]) || w.incident || w.raid || w.jail || p.ring || p.phone?.talk?.ring)
    return
  if (p.phone && p.phone.state !== 'quiet') return
  const u: Input = { seq, go: 0, steer: 0, pitch: p.pitch, yaw: p.yaw }
  if (!w.stop && p.kart >= 0 && (w.step === 'race' || w.step === 'grid')) {
    if (p.finish) return
    u.go = 1
    u.yaw = 0
    u.pitch = -0.12
    if (w.step === 'grid') return u
    const a = roadPoint(p)
    const ahead = track(a.t + 5.75, 10.35 + (i % 2) * 0.42)
    const turn = angle(toward(p, ahead) - p.angle)
    // Keep the gas down and commit through the bend to earn a drift.
    u.steer = bendAt(a.t).inTurn && Math.abs(turn) < 0.72 ? 1 : axis(turn * 2.75)
    if (wrongWay(p) || (Math.abs(p.speed) < 0.8 && now > w.trackStart + 2000)) u.use = 'reset'
    return u
  }
  if (w.step !== 'activity' || !p.inside || !w.goal || ![2, 4, 6, 8].includes(w.stop)) return
  const seconds = (now - w.goal) / 1000
  if (seconds < 0) return u
  if (w.stop === 2) {
    const y = eye(p, i)
    if (laserSolo(w, s)) {
      const drone = tagDrone(w, i, now)
      u.yaw = toward(p, drone)
      u.pitch = Math.atan2(drone.y - y, dist(p, drone))
      u.hold = true
      return u
    }
    let best = Infinity
    for (const [j, q] of w.people.entries()) {
      if (i === j || !q.inside || !active(s.players[j])) continue
      const gap = dist(p, q),
        yaw = toward(p, q)
      const pitch = Math.atan2(eye(q, j) - 0.49 - y, gap)
      const beam = laserTrace(w, s, i, now, { yaw, pitch })
      if (beam.target !== j) continue
      const cost = gap + 5 * Math.abs(angle(yaw - p.yaw)) + (beam.kind === 'shield' ? 55 : 0)
      if (cost >= best) continue
      best = cost
      u.yaw = angle(p.yaw + clamp(angle(yaw - p.yaw), -0.29, 0.29))
      u.pitch = pitch
      u.go = clamp((gap - 8) * 0.12, -0.47, 0.58)
      u.steer = Math.sin(seconds * 1.55 + i) * 0.61
    }
    if (best === Infinity) {
      const side = p.x < stopX(w.trip) ? -1 : 1
      const edge = Math.floor(seconds / 5 + i) % 2 ? -19 : 6
      u.yaw = toward(p, { x: stopX(w.trip) + side * 15, z: edge })
      u.go = 0.72
    } else u.hold = laserTrace(w, s, i, now, u).kind === 'hit'
  } else if (w.stop === 4 && p.tries < axeCount) {
    // Step up once, then plant both feet before leading the moving board.
    const board = { x: station(w, i).x, z: targetZ }
    const range = dist(p, board)
    u.go = p.z < throwZ + 0.8 ? 0.72 : 0
    u.yaw = toward(p, board)
    u.pitch = axePitch(targetHeight(p.tries, seconds + range / 13.55), range)
    if (!u.go && !p.axeStep && now >= p.until) u.use = 'throw'
  } else if (w.stop === 6) {
    const boat = voyage(w, now)
    if (!boat.fishing || (!p.work && !boat.casting)) return u
    if (!p.work) {
      const shoal = school(seconds)
      const chase = shoal.range >= 11 || p.tries % 2 === 0
      u.yaw = chase ? shoal.yaw : Math.PI
      u.pitch = ((chase ? shoal.range : 13.4) - 11) / 14
      if (now >= p.until) u.use = 'cast'
    } else {
      u.yaw = p.angle
      u.pitch = (p.extra - 11) / 14
      u.steer = axis(angle(fishRun(p, now).yaw - p.angle) / 0.19)
      u.hold = now >= p.until && p.energy < 0.58
    }
  } else if (w.stop === 8 && !p.finish) {
    const kick = bullPush(seconds + 0.13, p.saddle?.since)
    u.go = bullShift(seconds + 0.08, p.saddle?.since)
    u.steer = axis(-0.53 * kick - 1.25 * p.energy)
    u.hold = !p.saddle?.locked && p.extra > 0.26 && (Math.abs(p.energy) > 0.29 || Math.abs(kick) > 1.85)
  }
  return u
}
