import type { Rider } from './alpine.ts'
import { barrierAt, barrierWidth, clamp, marker, ramp, type Marker, type Run } from './alpine-course.ts'

const { abs, sign, round, exp, min, max } = Math

export function barrier(r: Run, p: Rider, m: Marker, t: number) {
  if (m.sled !== 'chicane' || p.y > 0.4 || abs(p.x - barrierAt(m)) > barrierWidth * 0.5 + 0.29) return false
  p.hit = round(t)
  p.vx = sign(m.x) * (2.72 + 0.23 * abs(p.vx))
  p.speed = max(r.pace * 0.48, p.speed * 0.59)
  p.style = 'Chicane hit'
  p.chain = 0
  return true
}

export function sledTime(p: Rider) {
  return 671 + round(156 * (p.pop ?? 0))
}

export function launchSled(r: Run, p: Rider, m: Marker, t: number, kick: number) {
  p.jump = round(t)
  p.lip = p.y = ramp(r, m, m.s, p.x)
  p.pop = clamp(kick * 0.68 + (p.speed / r.pace - 0.91) * 0.86, 0, 1)
  p.trim = 0
  p.style = kick > 0.76 ? 'Kick launch' : 'Airborne'
}

export function flySled(p: Rider, t: number, dt: number, go: number) {
  const length = sledTime(p)
  const u = clamp((t - p.jump) / length, 0, 1)
  const arc = 0.61 + (p.pop ?? 0) * 0.48
  p.y = (1 - u) * p.lip + 4 * u * (1 - u) * arc
  p.vy = ((4 * (1 - 2 * u) * arc - p.lip) * 1000) / length
  const trim = p.trim ?? 0
  p.trim = trim + (go - trim) * (1 - exp(-dt * 6))
}

export function landSled(r: Run, p: Rider, t: number, locked: boolean) {
  p.landed = round(t)
  p.y = p.vy = 0
  const drift = abs(p.vx) / r.steer
  const pitch = abs(p.trim ?? 0)
  delete p.trim
  if (locked || p.hit >= p.jump || (drift > 0.98 && pitch > 0.84)) {
    p.chain = 0
    p.hit = round(t)
    p.speed *= 0.78
    p.style = 'Spun out'
    return 0
  }
  const flat = drift < 0.46 && pitch < 0.51
  p.style = flat ? 'Clean landing' : 'Skid landing'
  p.speed *= flat ? 1.065 : 0.969
  return flat ? 12 : 4
}

const width = 0.866,
  length = 2.064
function bump(p: Rider, t: number, name: string) {
  if (t - p.hit < 465) return
  p.hit = p.at = round(t)
  p.moment = 'edge'
  p.gain = 0
  p.style = name
}

// Resolve the shorter overlap first. A rear-end hit pushes the leader
// forward. Sideswipes trade lateral momentum without awarding a free boost.
function collide(r: Run, seed: number, a: Rider, b: Rider, t: number) {
  const dx = b.x - a.x,
    ds = b.s - a.s
  if (abs(dx) >= width || abs(ds) >= length || abs(a.y - b.y) > 0.63) return
  if (abs(dx) / width >= abs(ds) / length) {
    const left = dx < 0 ? b : a
    const right = dx < 0 ? a : b
    const mid = clamp((a.x + b.x) * 0.5, -r.edge + width * 0.5, r.edge - width * 0.5)
    left.x = mid - width * 0.5
    right.x = mid + width * 0.5
    const approach = left.vx - right.vx
    if (approach <= 0) return
    left.vx -= 0.693 * approach
    right.vx += 0.693 * approach
    if (approach > 1.84) {
      bump(left, t, 'Side hit')
      bump(right, t, 'Side hit')
      left.speed *= 0.985
      right.speed *= 0.985
    }
    return
  }
  const lead = ds > 0 ? b : a
  const rear = ds > 0 ? a : b
  const closing = rear.speed - lead.speed
  const gap = length - abs(ds)
  // A separation correction must never tunnel through an unscored pad.
  const next = lead.next < r.count ? marker(r, seed, lead.next).s : r.length
  const forward = clamp(next - 0.02 - lead.s, 0, gap * 0.43)
  lead.s += forward
  rear.s = max(0, rear.s - gap + forward)
  if (closing <= 0) return
  lead.speed = min(r.pace * 1.42, lead.speed + 0.716 * closing)
  rear.speed -= 0.716 * closing
  if (closing > 1.25) bump(rear, t, 'Rear hit')
}

export function sledContacts(r: Run, seed: number, riders: (Rider | null)[], t: number) {
  if (t <= r.start) return
  for (let i = 0; i < riders.length; i++) {
    const a = riders[i]
    if (!a || a.finish) continue
    for (let j = i + 1; j < riders.length; j++) {
      const b = riders[j]
      if (b && !b.finish) collide(r, seed, a, b, t)
    }
  }
}
