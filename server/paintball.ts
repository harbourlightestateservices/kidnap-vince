import { active, names, type GameInput } from '../shared/data.ts'
import { ground, hitField, pods, spawn, type XYZ } from '../shared/last-call.ts'
import {
  advanceRunner,
  BRIEF,
  cap,
  COUNTDOWN,
  eye,
  eyeHeight,
  gunSpeed,
  mag,
  makeTeams,
  neutralPad,
  range,
  ROUND,
  STORY,
  turn,
  type Ball,
  type Match,
  type PaintPad,
  type Runner,
} from '../shared/paint.ts'
import type { Game } from './game.ts'
import type { Street } from './street.ts'
import { paintBot, brain } from './paint-bots.ts'

const controls = new WeakMap<Runner, { pad: PaintPad; when: number; tap: boolean }>()
export function scenarioDue(t: Street, door = false) {
  const { s, w, game: g } = t,
    c = w.city
  if (
    !c ||
    c.done.length < c.target ||
    s.phase !== 'WORLD' ||
    s.paintWon ||
    s.lesson ||
    t.practice ||
    !g.live.length ||
    w.stop !== 9 ||
    w.raid ||
    w.incident ||
    w.jail
  )
    return false
  if (door) return true
  return (
    w.step === 'road' &&
    c.pin === 9 &&
    t.wtime >= 4200 &&
    !c.gather &&
    !s.players.some(
      (a, i) => active(a) && (w.people[i].ring || (a.online && (c.guests?.[i] || c.acts?.[i]))),
    ) &&
    w.people.some((p, i) => active(s.players[i]) && p.seat >= 0) &&
    w.fleet!.some((v) => Math.abs(v.speed) > 2)
  )
}

function reset(p: Runner, now: number, initial = false) {
  const a = spawn(p.team, p.lane)
  Object.assign(p, a, {
    y: ground(a.x, a.z),
    yaw: (p.team ? -Math.PI : 0) + (p.lane > 2 ? 2.71 : 0.441),
    pitch: 0,
    lean: 0,
    vy: 0,
    speed: 0,
    crouch: false,
    aim: false,
    hp: 3,
    ammo: 24,
    stock: 72,
    load: 0,
    back: 0,
    barrel: false,
    lens: false,
    hopper: false,
    fire: 0,
    hurt: 0,
    by: -1,
    mask: false,
    got: -1,
    tag: 0,
    safe: now + (initial ? 1200 : 2300),
  })
  delete p.move
  controls.delete(p)
  brain.delete(p)
}
export function startPaint(g: Game, size = 0) {
  const { s, now } = g
  if (s.phase === 'PAINTBALL' || !g.live.length) return
  const roster = makeTeams(s.players, size, g.random)
  const recipient =
    roster.find((p) => p.seat === 5)?.seat ??
    roster.find((p) => s.players[p.seat]?.online)?.seat ??
    roster[0].seat
  const intro = now + (size ? 0 : STORY),
    go = intro + BRIEF + COUNTDOWN
  const counts = [0, 0],
    players = roster.map((a) => {
      const p = { ...a, lane: counts[a.team]++, outs: 0, masks: 0, falls: 0, hits: 0 } as Runner
      reset(p, go, true)
      return p
    })
  s.fastMode = false
  s.fast = []
  s.paint = {
    story: !size,
    recipient,
    players,
    start: now,
    intro,
    go,
    end: go + ROUND,
    finish: 0,
    score: [0, 0],
    winner: -1,
    overtime: false,
    balls: [],
    marks: [],
    pickups: pods.map(() => 0),
    ready: [],
    serial: 0,
  }
  g.phase('PAINTBALL', go + ROUND - now)
}
export function paintControl(g: Game, seat: number, m: GameInput) {
  const a = g.s.paint!,
    now = g.now,
    player = a.players.find((p) => p.seat === seat)
  if (!player || m.epoch !== g.s.epoch) return
  if (m.type === 'skip' && now < a.go - COUNTDOWN) {
    if (!a.ready.includes(seat)) a.ready.push(seat)
    const live = a.players.filter((p) => g.s.players[p.seat]?.online)
    if (live.every((p) => a.ready.includes(p.seat))) {
      const gap = now < a.intro ? a.intro - now : a.go - COUNTDOWN - now
      if (now < a.intro) a.intro = now
      a.go -= gap
      a.end -= gap
      g.s.end = a.end
      a.ready = []
      a.players.forEach((p) => (p.safe -= gap))
    }
    return
  }
  if (m.type !== 'paint' || a.finish || !player.hp || now < a.go - COUNTDOWN) return
  const v = m.value
  if (!v || ![v.go, v.right, v.yaw, v.pitch, v.lean].every(Number.isFinite)) return
  const prev = controls.get(player),
    u = prev?.pad
  const pad: PaintPad = {
    go: cap(v.go, -1, 1),
    right: cap(v.right, -1, 1),
    yaw: turn(v.yaw),
    pitch: cap(v.pitch, -1.39, 1.39),
    lean: cap(v.lean, -1, 1),
    fire: v.fire === true && now >= a.go,
    crouch: v.crouch === true,
    aim: v.aim === true,
    sprint: v.sprint === true,
    jump: !!u?.jump || (v.jump === true && now >= a.go),
    reload: !!u?.reload || (v.reload === true && now >= a.go),
  }
  controls.set(player, { pad, when: now, tap: !!prev?.tap || (pad.fire && !u?.fire) })
}
export function damage(m: Match, who: number, hit: number, mask: boolean, now: number) {
  const p = m.players[who],
    q = m.players[hit]
  if (m.finish || !p || !q || !q.hp || p.team === q.team || now < q.safe || now < m.go) return false
  q.hp = mask ? 0 : q.hp - 1
  q.hurt = now
  q.by = who
  q.mask = mask
  p.hits++
  if (!q.hp) {
    p.outs++
    if (mask) p.masks++
    m.score[p.team]++
    q.falls++
    q.back = now + 3050
    q.load = 0
    q.speed = 0
    delete q.move
  }
  return true
}
function action(p: Runner, i: number, m: Match, u: PaintPad, now: number, dt: number, g: Game, tap: boolean) {
  advanceRunner(p, u, dt, now)
  if (p.load && now >= p.load) {
    const n = Math.min(mag(p) - p.ammo, p.stock)
    p.ammo += n
    p.stock -= n
    p.load = 0
  }
  for (let j = 0; j < pods.length; j++) {
    const a = pods[j]
    if (m.pickups[j] > now || Math.abs(a.x - p.x) > 1.38 || range(a, p) > 1.54) continue
    if (a.item === 'paint') {
      if (p.stock >= 120) continue
      p.stock = Math.min(120, p.stock + 48)
    } else {
      if (p[a.item]) continue
      p[a.item] = true
      if (a.item === 'hopper') p.ammo += 12
    }
    p.tag = now
    p.got = j
    m.pickups[j] = now + (a.item === 'paint' ? 13000 : 34000)
  }
  if ((u.reload || !p.ammo) && !p.load && p.stock > 0 && p.ammo < mag(p) && !p.move) p.load = now + 1470
  u.jump = u.reload = false
  if ((!u.fire && !tap) || !p.ammo || p.move || p.load || now - p.fire < 139) return
  p.ammo--
  p.safe = Math.min(p.safe, now)
  p.fire = now
  const spread =
    (p.aim ? 0.0029 : 0.0095) *
    (p.crouch ? 0.73 : 1) *
    (p.barrel ? 0.55 : 1) *
    (1 + p.speed * 0.19 + Math.abs(p.vy) * 0.55)
  const yaw = p.yaw + (g.random() - 0.5) * spread * 2,
    angle = p.pitch + (g.random() - 0.5) * spread * 2
  const speed = gunSpeed(p),
    d = Math.cos(angle) * speed
  m.balls.push({
    ...eye(p),
    id: ++m.serial,
    who: i,
    at: now,
    vx: Math.sin(yaw) * d,
    vz: -Math.cos(yaw) * d,
    vy: Math.sin(angle) * speed,
  })
}
// Swept paintballs. A leaned-out mask can be hit while the chest stays behind a wall.
function strike(b: Ball, q: Runner, dx: number, dy: number, dz: number) {
  let best = 2,
    mask = false
  const e = eye(q),
    base = eyeHeight(q)
  for (let j = 0; j < 3; j++) {
    const x = b.x - (j === 0 ? e.x : q.x),
      z = b.z - (j === 0 ? e.z : q.z),
      y = b.y - (j === 0 ? e.y : q.y + (j === 1 ? base * 0.63 : base * 0.21))
    const scale = j === 0 ? 1 : j === 1 ? 0.52 : 0.63,
      r = j === 0 ? 0.215 : j === 1 ? 0.32 : 0.235
    const a = dx * dx + dz * dz + dy * dy * scale * scale,
      h = x * dx + z * dz + y * dy * scale * scale,
      det = h * h - a * (x * x + z * z + y * y * scale * scale - r * r)
    if (det < 0 || a <= 0) continue
    const enter = (-h - Math.sqrt(det)) / a,
      exit = (-h + Math.sqrt(det)) / a
    if (exit < 0 || enter > 1 || enter >= best) continue
    if (j > 0 && b.y + dy * Math.max(0, enter) > q.y + base - 0.16) continue
    best = Math.max(0, enter)
    mask = j === 0
  }
  return { at: best, mask }
}
function fly(m: Match, b: Ball, now: number, dt: number) {
  if (now - b.at > 2050) return false
  const dx = b.vx * dt,
    dz = b.vz * dt,
    dy = b.vy * dt - 2.75 * dt * dt
  b.vy -= 5.5 * dt
  const dest = { x: b.x + dx, y: b.y + dy, z: b.z + dz }
  let f = hitField(b, dest),
    target = -1,
    mask = false
  for (const [j, q] of m.players.entries()) {
    if (
      !q.hp ||
      q.team === m.players[b.who].team ||
      now < q.safe ||
      Math.abs(q.x - b.x) > Math.abs(dx) + 1 ||
      Math.abs(q.z - b.z) > Math.abs(dz) + 1
    )
      continue
    const k = strike(b, q, dx, dy, dz)
    if (k.at < f) {
      f = k.at
      target = j
      mask = k.mask
    }
  }
  if (f > 1) {
    Object.assign(b, dest)
    return true
  }
  if (target >= 0) damage(m, b.who, target, mask, now)
  const length = Math.hypot(dx, dy, dz) || 1
  m.marks.push({
    id: b.id,
    who: b.who,
    x: b.x + dx * f,
    y: b.y + dy * f,
    z: b.z + dz * f,
    at: now,
    target,
    mask,
    out: target >= 0 && !m.players[target].hp,
    dx: dx / length,
    dy: dy / length,
    dz: dz / length,
  })
  return false
}
function endPaint(g: Game, m: Match) {
  const s = g.s,
    won = m.winner === 0
  delete s.paint
  if (!m.story) {
    const size = s.paintSize
    g.reset()
    g.s.paintSize = size
    return
  }
  const t = g.street!,
    w = t.w,
    elapsed = g.now - m.start
  const high = Math.max(...m.players.filter((p) => p.team === 0).map((p) => p.outs))
  const best = m.players.find((p) => !p.team && p.outs === high)!
  s.paintResult = { score: m.score, won, best: best.seat, outs: best.outs }
  if (!won) {
    for (const p of g.live) {
      p.caught = 'SWAT paintball'
      p.last = 'Caught at Last Call'
      if (!s.first) s.first = p.id
    }
    g.log('Last Call • SWAT wins ' + m.score[1] + ' to ' + m.score[0])
    g.morning()
    return
  }
  s.paintWon = true
  t.convoy.pause(elapsed)
  t.last = g.now
  if (t.next > 0) t.next += elapsed
  // checkPhones already measures and restores gaps in its own clock.
  for (const p of w.people) {
    if (p.boostUntil) p.boostUntil += elapsed
    if (p.buzz?.frozen) p.buzz.frozen += elapsed
    if (p.buzz?.blackout) p.buzz.blackout += elapsed
    if (p.buzz?.heroUntil) p.buzz.heroUntil += elapsed
    if (p.buzz?.since) p.buzz.since += elapsed
  }
  for (const car of w.fleet!) car.speed = 0
  g.phase('WORLD', 0)
  t.step('road')
  w.parked = false
  t.say('Last Call • ' + m.score[0] + '–' + m.score[1] + ' • Free to go. Head home!')
}
export function paintTick(g: Game, dt: number) {
  const m = g.s.paint!,
    now = g.now
  if (m.finish) {
    if (now >= m.finish) endPaint(g, m)
    return
  }
  if (now < m.go) {
    for (const p of m.players) {
      const pad = controls.get(p)?.pad
      if (pad) {
        p.yaw = pad.yaw
        p.pitch = pad.pitch
      }
    }
    return
  }
  if (now >= m.end && !m.overtime) {
    if (m.score[0] === m.score[1]) {
      m.overtime = true
      g.s.end = 0
    } else return finish(m, now)
  }
  const steps = Math.max(1, Math.ceil(dt / 0.025))
  for (let n = 0; n < steps; n++) {
    const at = now - ((steps - n - 1) * dt * 1000) / steps
    if (at < m.go) continue
    for (const [i, p] of m.players.entries()) {
      if (!p.hp) {
        if (at < p.back) continue
        reset(p, at)
      }
      const manual = g.s.players[p.seat]?.online
      const input = controls.get(p)
      const pad = manual
        ? input && at - input.when < 375
          ? input.pad
          : { ...neutralPad(), yaw: p.yaw, pitch: p.pitch }
        : paintBot(m, i, at, dt / steps, g.s.skill, g.random, g.s.night)
      action(p, i, m, pad, at, dt / steps, g, !!input?.tap && !!manual)
      if (input) input.tap = false
    }
    m.balls = m.balls.filter((b) => b.at >= at || fly(m, b, at, dt / steps))
    if (m.overtime && m.score[0] !== m.score[1]) return finish(m, at)
  }
  while (m.marks.length > 64 || (m.marks.length && now - m.marks[0].at > 4800)) m.marks.shift()
}
function finish(m: Match, now: number) {
  m.winner = m.score[0] > m.score[1] ? 0 : 1
  m.finish = now + 10000
  m.balls = []
}
