import {
  clearShot,
  deckAt,
  ground,
  solid,
  nearby,
  inside,
  ladders,
  pods,
  type XYZ,
} from '../shared/last-call.ts'
import { cap, eye, gunSpeed, mag, neutralPad, range, turn, type Match, type Runner } from '../shared/paint.ts'

type Node = XYZ & { id: number; edges: Node[] }
type Mind = {
  route: Node[]
  target: number
  think: number
  move: number
  fire: number
  burst: number
  rest: number
  strafe: number
  sign: number
  goal: XYZ
  old: XYZ
  stale: number
  spawn: number
}
export const brain = new WeakMap<Runner, Mind>()
const grid = new Map<number, Node[]>(),
  nodes: Node[] = []
const key = (x: number, z: number) => x + 64 + (z + 34) * 128
const dist = (p: XYZ, q: XYZ) => Math.hypot(p.x - q.x, p.z - q.z)
function walk(p: XYZ, q: XYZ) {
  const n = Math.max(2, Math.ceil(dist(p, q) / 0.33))
  let y = p.y
  for (let i = 1; i <= n; i++) {
    const f = i / n,
      x = p.x + (q.x - p.x) * f,
      z = p.z + (q.z - p.z) * f
    const next = deckAt(x, z, y + 0.275)
    if (y - next > 1.05 || solid(x, z, next, 1.76, 0.32)) return false
    y = next
  }
  return Math.abs(y - q.y) < 0.24
}
function nav() {
  if (nodes.length) return
  for (let x = -53; x <= 53; x++)
    for (let z = -32; z <= 32; z++) {
      const candidates = [deckAt(x, z, ground(x, z) + 0.265)]
      for (const b of nearby(x, z)) {
        if (!inside(b, x, z, 0.321) || !['deck', 'wood', 'stairs', 'tower', 'roof'].includes(b.type)) continue
        const y = deckAt(
          x,
          z,
          b.y +
            b.h +
            (b.rise
              ? b.rise * Math.max(0, Math.min(1, 0.5 + ((x - b.x) * b.c + (z - b.z) * b.s) / b.w))
              : 0) +
            0.2,
        )
        if (y >= 7 || candidates.some((old) => Math.abs(y - old) < 0.26)) continue
        candidates.push(y)
      }
      const list: Node[] = []
      for (const y of candidates) {
        if (solid(x, z, y, 1.78, 0.32)) continue
        const a = { x, y, z, id: nodes.length, edges: [] } as Node
        list.push(a)
        nodes.push(a)
      }
      if (list.length) grid.set(key(x, z), list)
    }
  for (const p of nodes) {
    for (const k of [-129, -128, -127, -1]) {
      const list = grid.get(key(p.x, p.z) + k)
      if (!list) continue
      for (const q of list) {
        if (Math.abs(p.y - q.y) < 0.86 && walk(p, q) && walk(q, p)) {
          p.edges.push(q)
          q.edges.push(p)
        }
      }
    }
  }
  for (const a of ladders) {
    const lower = nearest({ ...a, y: 0 }),
      upper = nearest({ ...a.land, y: a.top })
    lower.edges.push(upper)
    upper.edges.push(lower)
  }
}
function nearest(p: XYZ) {
  let best = nodes[0],
    score = Infinity
  for (let r = 0; r <= 5; r++) {
    for (let x = -r; x <= r; x++)
      for (let z = -r; z <= r; z++) {
        if (Math.abs(x) < r && Math.abs(z) < r) continue
        const list = grid.get(key(Math.round(p.x) + x, Math.round(p.z) + z))
        if (!list) continue
        for (const q of list) {
          const d = dist(p, q) + Math.abs(p.y - q.y) * 2
          if (d < score) {
            score = d
            best = q
          }
        }
      }
    if (score < r + 0.45) break
  }
  return best
}
const seen: number[] = [],
  prev: Node[] = [],
  queue: Node[] = []
let epoch = 0
export function pathTo(from: XYZ, to: XYZ) {
  nav()
  const a = nearest(from),
    b = nearest(to)
  let best = a,
    lowest = range(a, b),
    n = 1
  seen[a.id] = ++epoch
  queue[0] = a
  for (let j = 0; j < n && best !== b; j++) {
    const item = queue[j]
    for (const p of item.edges) {
      if (seen[p.id] === epoch) continue
      seen[p.id] = epoch
      prev[p.id] = item
      queue[n++] = p
      if (p === b) {
        best = b
        break
      }
      const dx = p.x - b.x,
        dy = p.y - b.y,
        dz = p.z - b.z
      const v = dx * dx + dy * dy + dz * dz
      if (v < lowest * lowest) {
        best = p
        lowest = Math.sqrt(v)
      }
    }
  }
  const result: Node[] = []
  for (let u = best; u !== a; u = prev[u.id]) result.push(u)
  result.push(a)
  return result.reverse()
}
const running = (p: Runner, now: number) => p.hp && now >= p.safe
const patrol: XYZ[] = [
  { x: -2, y: 0, z: 3 },
  { x: 2, y: 0, z: -3 },
  { x: -8, y: 0, z: -15 },
  { x: 8, y: 0, z: 15 },
  { x: -24, y: 0, z: 3 },
  { x: 24, y: 0, z: -3 },
  { x: -10, y: 3.6, z: -4 },
  { x: 10, y: 3.6, z: 4 },
]
export function paintBot(
  m: Match,
  i: number,
  now: number,
  dt: number,
  skill: number,
  random: () => number,
  night = 11,
) {
  const p = m.players[i],
    u = neutralPad(),
    me = eye(p)
  // Shorter campaigns give players more time to step back into cover.
  const mercy = m.story && p.team === 1 ? (night === 3 ? 1 : night === 6 ? 0.45 : 0) : 0
  let b = brain.get(p)
  if (!b) {
    const id = (p.lane * 2 + p.team) % 8
    b = {
      route: [],
      target: -1,
      think: 0,
      move: 0,
      fire: 0,
      burst: 0,
      rest: 0,
      strafe: 0,
      sign: 1,
      goal: patrol[id],
      old: { ...me },
      stale: now,
      spawn: now,
    }
    brain.set(p, b)
  }
  if (now >= b.think) {
    b.think = now + 104 + random() * 130
    let best = 60,
      id = -1
    for (const [j, q] of m.players.entries()) {
      if (q.team === p.team || !running(q, now)) continue
      const e = eye(q),
        gap = range(me, e)
      if (
        gap > 52 ||
        (gap > 15 && Math.abs(turn(Math.atan2(e.x - me.x, me.z - e.z) - p.yaw)) > 1.75 && now - q.fire > 900)
      )
        continue
      const value = gap * (b.target === j ? 0.66 : 1)
      if (value < best && clearShot(me, e)) {
        best = value
        id = j
      }
    }
    if (id !== b.target) {
      b.target = id
      b.fire = now + 360 + random() * 370 - 85 * skill + 135 * mercy
      if (id < 0) b.move = 0
    }
    if (id >= 0) {
      const q = m.players[id]
      b.goal = { x: q.x, y: q.y, z: q.z }
      if (now >= b.strafe) {
        b.strafe = now + 470 + random() * 1220
        b.sign = random() < 0.5 ? 1 : -1
      }
    }
  }
  const q = m.players[b.target]
  if (p.stock === 0 && !p.ammo) {
    const pod = pods
      .filter((a, k) => a.item === 'paint' && now >= m.pickups[k])
      .sort((a, c) => range(p, a) - range(p, c))[0]
    if (pod) {
      b.goal = pod
      b.target = -1
    }
  }
  if (q && q.hp && (p.ammo || p.stock)) {
    const e = eye(q),
      gap = range(e, me),
      pace = gunSpeed(p),
      high = p.lane % 3 === 1
    const lead = (gap / pace) * Math.min(3, q.speed)
    const x = e.x + lead * Math.sin(q.yaw) * 0.55,
      z = e.z - lead * Math.cos(q.yaw) * 0.55
    const accuracy = (m.story && p.team ? 1.12 + 0.28 * mercy : 1) * (1.29 - 0.185 * skill)
    const t = now * 0.004 + i * 32
    const yaw = Math.atan2(x - me.x, me.z - z) + Math.sin(t) * accuracy * 0.027
    const pitch =
      Math.atan2(
        e.y - me.y - (high ? 0.06 : 0.32) + 2.75 * (gap / pace) ** 2,
        Math.hypot(x - me.x, z - me.z),
      ) +
      Math.cos(t * 1.3) * accuracy * 0.019
    u.yaw = p.yaw + cap(turn(yaw - p.yaw), -dt * 5, dt * 5)
    u.pitch = p.pitch + cap(pitch - p.pitch, -dt * 3, dt * 3)
    u.aim = gap > 12
    u.right = b.sign * 0.73
    u.go = gap > 27 ? 0.75 : gap < 6 ? -0.58 : 0
    if (now >= b.fire && now >= b.rest && Math.abs(turn(yaw - p.yaw)) < 0.06) {
      if (!b.burst) b.burst = now + 215 + random() * 440
      u.fire = now <= b.burst
      if (!u.fire) {
        b.burst = 0
        b.rest = now + 315 + random() * 670 - skill * 67 + mercy * 100
      }
    }
    if (!p.ammo || p.load) {
      u.go = -0.7
      u.crouch = true
      u.fire = false
    }
    return u
  }
  u.reload = p.ammo < mag(p) * 0.42 && p.stock > 0
  if (now >= b.stale) {
    const stuck = dist(b.old, p) < 0.72 && now > b.spawn + 800
    if (stuck) {
      b.move = now + 520
      const retreat = nearest(p)
      b.route = [retreat, ...retreat.edges.slice(0, 1)]
    }
    b.stale = now + 1240
    b.old = { x: p.x, y: p.y, z: p.z }
  }
  if (now >= b.move || !b.route.length || range(p, b.goal) < 1.2) {
    const enemies = m.players.filter((a) => a.team !== p.team && a.hp)
    if ((p.ammo || p.stock) && enemies.length) {
      if (now - b.spawn > 4700 && (random() < 0.63 || m.overtime)) {
        const to = enemies[(p.lane + Math.floor(now / 13000)) % enemies.length]
        b.goal = { x: cap(to.x, -42, 42), y: to.y, z: to.z }
      } else if (range(p, b.goal) < 1.5 || now - b.spawn > 9800)
        b.goal = patrol[Math.floor(random() * patrol.length)]
    }
    b.route = pathTo(p, b.goal)
    b.move = now + 1950 + random() * 760
  }
  while (b.route.length > 1 && range(p, b.route[0]) < 0.43) b.route.shift()
  for (let k = Math.min(5, b.route.length - 1); k > 0; k--)
    if (dist(p, b.route[k]) < 3.75 && walk(p, b.route[k])) {
      b.route.splice(0, k)
      break
    }
  const to = b.route[0] ?? b.goal
  const angle = Math.atan2(to.x - p.x, p.z - to.z)
  u.yaw = p.yaw + cap(turn(angle - p.yaw), -dt * 6.3, dt * 6.3)
  u.pitch = p.pitch * 0.88
  u.go = Math.cos(angle - u.yaw)
  u.right = Math.sin(angle - u.yaw)
  u.sprint = true
  if (to.y > p.y + 1.1) u.jump = true
  return u
}
