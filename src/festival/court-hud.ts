import { names } from '../../shared/data'
import { intox } from '../../shared/buzz'
import { ballPoint, reboundRead } from '../../shared/festival/court-ball'
import {
  angle,
  breakers,
  canBlock,
  canSteal,
  captain,
  chargeLimit,
  clamp,
  depth,
  dist,
  face,
  fakeThreat,
  height,
  jumping,
  passLane,
  pressure,
  range,
  receiver,
  rim,
  shotMeter,
  swishZone,
  target,
  team,
  three,
  width,
  windup,
  type Athlete,
  type CourtState,
} from '../../shared/festival/court-rules'
import { lift } from './court-players'
import type { CourtScene, CourtFrame } from './court-scene'
import { aqua, cream, dark, deep, gold, panel, sparkle, text, timing, warn } from './sports-hud'

const { max, min, PI } = Math
const tau = PI * 2
const keyline = '#e8f9ff55'
const muted = '#bdd4df'
const nick = (i: number) => (i < captain ? names[i] : breakers[i - captain].name)
type Box = { x: number; y: number; w: number; h: number }
export type Target = Box & { i: number }
export type Stick = { id: number; x: number; y: number; dx: number; dy: number }
type Brush = CanvasRenderingContext2D

export function layout(f: Pick<CourtFrame, 'w' | 'h' | 'touch'>) {
  const { w, h } = f
  const narrow = w < 615,
    short = h < 450
  const small = narrow || short
  const pad = clamp(min(w, h) * 0.023, 7, 20)
  const big = small ? clamp(w * 0.273, 88, 115) : 149
  const tall = small ? 63 : 76
  const little = small ? clamp(w * 0.217, 74, 92) : 108
  const auxH = small ? 51 : 60
  const main = { x: w - pad - big / 2, y: h - pad - tall / 2, w: big, h: tall }
  const side = { x: w - pad - big - 8 - little / 2, y: h - pad - auxH / 2, w: little, h: auxH }
  const alt = { x: main.x, y: h - pad - tall - 8 - auxH / 2, w: big, h: auxH }
  const r = small ? clamp(min(w, h) * 0.134, 41, 57) : 69
  const stick = { x: pad + r + 3, y: h - pad - r - 2, r }
  const scoreW = min(small ? 248 : 319, w * 0.654)
  const scoreH = small ? 58 : 73
  const mapW = min(w - 3 * pad - scoreW, clamp(min(w, h) * 0.272, 81, 177))
  const mapH = mapW * 0.75
  const inline = side.x - little / 2 - stick.x - stick.r >= 236
  const labelW = inline ? min(384, side.x - little / 2 - stick.x - stick.r - 21) : min(343, w - 2 * pad)
  const labelX = inline ? min(w * 0.5, side.x - little / 2 - labelW / 2 - 12) : w / 2
  const top = h > 480 && h > w * 1.14
  const labelY = top
    ? pad + max(scoreH, mapH) + 46
    : inline
      ? h - pad - (small ? 33 : 41)
      : max(pad + max(scoreH, mapH) + 36, h - pad - tall - auxH - 60)
  return { main, side, alt, pad, stick, scoreH, scoreW, mapW, mapH, labelX, labelW, labelY, small, top }
}

type Layout = ReturnType<typeof layout>
export function inside(p: { x: number; y: number }, box: Box, grow = 2) {
  return Math.abs(p.x - box.x) <= box.w / 2 + grow && Math.abs(p.y - box.y) <= box.h / 2 + grow
}

export function controls(d: CourtState, p: Athlete) {
  const b = d.ball
  if (b.kind === 'dead' || p.locked || d.winner >= 0) return { main: '', side: '', alt: '' }
  if (b.kind === 'loose') return { main: 'board', side: '', alt: '' }
  if (b.kind === 'shot') return { main: '', side: '', alt: '' }
  if (b.from >= captain) return { main: 'block', side: 'steal', alt: '' }
  if (b.kind === 'pass') return { main: '', side: '', alt: '' }
  if (p.i !== b.from) return { main: 'call', side: 'cut', alt: '' }
  if (d.crew.length === 1) return { main: 'load', side: 'cross', alt: '' }
  return { main: 'load', side: 'pass', alt: 'cross' }
}

export function shotPrompt(
  d: CourtState,
  p: Athlete,
  t: number,
  edge: number,
  impairment: number,
  hold: number,
  room = t,
) {
  const result = shotMeter(d, p, t, edge, impairment, hold)
  const blocked = d.players.some((q) => q && jumping(q, t) && canBlock(q, p, t))
  const fake = blocked && room >= p.ready
  const button = blocked ? 'HOLD' : result.green ? 'RELEASE' : result.error > 1 ? 'LATE' : 'HOLD'
  return { ...result, button, blocked, fake }
}
type ShotPrompt = ReturnType<typeof shotPrompt>

function disc(c: Brush, x: number, y: number, r: number, color: string, line = '', border = 1) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fill()
  if (line) {
    c.strokeStyle = line
    c.lineWidth = border
    c.stroke()
  }
}

function board(f: CourtFrame, l: Layout, d: CourtState) {
  const { ctx: c, time } = f
  const { pad, scoreW: w, scoreH: h, small } = l
  const x = pad + w / 2,
    y = pad + h / 2
  const season = d.crew.length + 'v' + d.crew.length
  panel(c, x, y, w, h, '#0c2137f2', 13, keyline)
  const on = d.ball.kind === 'held' || d.ball.kind === 'pass'
  const remaining = max(0, d.until - max(0, time))
  const end = f.event.duration - time <= 10000
  const clock = end ? f.event.duration - time : remaining
  const urgent = clock < 3500 && (on || end)
  const tone = urgent ? warn : gold
  const clockX = pad + w * 0.887
  panel(c, clockX, y, w * 0.192, h - 8, '#051429', 10)
  text(c, end ? 'GAME' : 'SHOT', clockX, y - 0.21 * h, w * 0.16, small ? 10 : 12, tone, true)
  text(
    c,
    on || end ? (clock < 3000 ? max(0, clock * 0.001).toFixed(1) : String(Math.ceil(clock / 1000))) : '–',
    clockX,
    y + h * 0.135,
    w * 0.15,
    h * 0.46,
    tone,
  )
  for (const j of [0, 1]) {
    const cy = y - h * 0.154,
      active = team(d.ball.from) === j
    const bx = pad + w * (j ? 0.58 : 0.202)
    const col = j ? warn : aqua
    const bonus = d.play === 'score' && time - d.at < 520 && active
    text(c, j ? 'BREAKERS' : 'CREW', bx - w * 0.056, cy, w * 0.228, small ? 16 : 19, col)
    text(c, String(d.score[j]), bx + w * 0.109, cy - 1, w * 0.114, h * 0.448, bonus ? gold : cream)
    if (active) panel(c, bx, cy + h * 0.208, w * 0.291, 2.5, col)
  }
  const rule =
    end && d.score[0] === d.score[1]
      ? 'Tie goes to ' + (d.lastScore ? 'Breakers' : 'Crew')
      : 'First to ' + target
  text(c, season + '   ·   ' + rule, pad + w * 0.386, y + h * 0.263, w * 0.695, small ? 11 : 13, muted, true)
}

function radar(f: CourtFrame, l: Layout, d: CourtState, me: Athlete) {
  const { ctx: c, w } = f
  const { pad, mapW: mw, mapH: mh } = l
  c.save()
  c.translate(w - pad - mw * 0.5, pad + mh * 0.5)
  panel(c, 0, 0, mw, mh, '#0c2338e6', 11, keyline)
  const high = depth(d.size),
    half = width(d.size)
  const scale = min((mw - 15) / (half * 2), (mh - 16) / (high + 1))
  c.translate(0, -(high - 1) * 0.5 * scale)
  c.strokeStyle = '#c0dedb72'
  c.lineWidth = 1
  c.strokeRect(-half * scale, -scale, 2 * half * scale, (high + 1) * scale)
  c.strokeRect(-2.45 * scale, -scale, 4.9 * scale, 5.47 * scale)
  c.beginPath()
  c.arc(0, 0, three * scale, 0, PI)
  c.stroke()
  disc(c, 0, 0, 2, '#0c2338', cream, 1)
  const r = clamp(mw * 0.034, 2.9, 5.7)
  for (const q of d.players)
    if (q && q.i !== me.i) {
      const x = q.x * scale,
        y = q.z * scale
      disc(c, x, y, r, q.i < captain ? aqua : warn, dark, 1.16)
    }
  const pt = ballPoint(d, max(0, f.time))
  const board = reboundRead(d, me, max(0, f.time))
  if (board) {
    const x = board.point.x * scale,
      y = board.point.z * scale
    disc(c, x, y, r * 1.85, '#0c2338', board.jump ? aqua : gold, 1.9)
  }
  disc(c, pt.x * scale, pt.z * scale, r * 0.775, gold, dark, 1)
  c.translate(me.x * scale, me.z * scale)
  c.rotate(me.yaw)
  c.beginPath()
  c.moveTo(0, -1.92 * r)
  c.lineTo(r * 1.28, 1.26 * r)
  c.lineTo(0, 0.93 * r)
  c.lineTo(-r * 1.28, 1.26 * r)
  c.closePath()
  c.lineWidth = 1.6
  c.strokeStyle = dark
  c.stroke()
  c.fillStyle = cream
  c.fill()
  c.restore()
}

function labels(f: CourtFrame, l: Layout, d: CourtState, scene: CourtScene, p: Athlete, chosen: number) {
  const b = d.ball,
    t = max(0, f.time)
  const c = f.ctx
  const tags: Target[] = []
  const ranked = d.players
    .filter((q): q is Athlete => !!q && q.i !== p.i)
    .sort((a, b) => Number(b.i === chosen) - Number(a.i === chosen) || dist(a, p) - dist(b, p))
  for (const q of ranked) {
    const side = team(q.i),
      ball = q.i === b.from && b.kind === 'held'
    const name = nick(q.i).toUpperCase()
    const open = q.call > t
    const tag = q.i === chosen
    const key = !side && !f.touch ? q.i + 1 + '  ' : ''
    const label = side ? (q.i === captain ? '★ MALIK' : name) : key + name
    const position = scene.project(f, { ...q, y: height(q.i) + lift(q, t) + 0.173 })
    if (position.z > 1 || position.z < 0 || position.x < 0 || position.x > f.w) continue
    const focus = open || tag || ball || d.crew.length === 1
    if (!focus && side && d.crew.length > 3 && dist(q, p) > 6.8) continue
    const risky = !side && b.kind === 'held' && b.from === p.i && passLane(d, p, q, t) === 'blocked'
    const color = risky ? warn : ball || tag ? gold : side ? warn : aqua
    const h = l.small ? 22 : 26
    const w = (l.small ? 7.1 : 8.1) * label.length + 19
    const x = clamp(position.x, w / 2 + l.pad, f.w - w / 2 - l.pad)
    let y = max(position.y, h / 2 + l.pad)
    if (x - w / 2 < l.scoreW + l.pad + 4) y = max(y, l.scoreH + l.pad + h * 0.72)
    if (x + w / 2 > f.w - l.mapW - l.pad - 4) y = max(y, l.mapH + l.pad + h * 0.72)
    if (l.top) y = max(y, l.labelY + 54)
    if (y > (l.top ? f.h - 148 : l.labelY - 56) || (!focus && position.y < 2)) continue
    if (b.kind === 'shot' || b.kind === 'dead') {
      const hoop = scene.project(f, { x: 0, y: rim, z: 0 })
      if (Math.abs(x - hoop.x) < w * 0.5 + 24 && Math.abs(y - hoop.y) < 45) continue
    }
    if (tags.some((t) => Math.abs(y - t.y) < h && Math.abs(x - t.x) < (w + t.w) * 0.5)) continue
    tags.push({ i: q.i, x, y, w, h })
    panel(c, x, y, w, h, focus ? dark : '#102437d9', h * 0.38, focus ? color : '')
    text(c, label, x, y, w - 8, l.small ? 13 : 15, color)
    if (ball || tag || open) {
      c.beginPath()
      c.moveTo(x - 5, y + h * 0.5)
      c.lineTo(x, y + h * 0.5 + 6)
      c.lineTo(x + 5, y + h * 0.5)
      c.fillStyle = color
      c.fill()
    }
  }
  if (b.kind === 'loose') {
    const board = reboundRead(d, p, t)!
    const q = board.point
    const at = scene.project(f, q)
    const spot = scene.project(f, { ...q, y: 0.055 })
    if (spot.z > 0 && spot.z < 1 && spot.y < l.main.y - l.main.h * 0.63) {
      const r = clamp((f.h / Math.max(2, dist(p, q))) * 0.155, 10, 39)
      c.save()
      c.translate(spot.x, spot.y)
      c.scale(1, 0.48)
      disc(c, 0, 0, r, '#0c233866', board.jump ? aqua : gold, 3)
      c.restore()
    }
    const bearing = angle(face(p, q) - p.yaw)
    if (at.z >= 1 || at.y > (l.top ? f.h - 136 : l.labelY - 54) || at.x < 17 || at.x > f.w - 17) {
      const x = clamp(f.w / 2 + Math.sin(bearing) * 0.42 * f.w, 25, f.w - 25)
      const y = l.top ? f.h * 0.57 : min(l.labelY - 65, f.h * 0.57)
      c.save()
      c.translate(x, y)
      c.rotate(bearing)
      disc(c, 0, 0, 16, deep, gold, 2)
      text(c, '▲', 0, -1, 18, 15, gold, true)
      c.restore()
    }
  }
  return tags
}

function readyToBlock(f: CourtFrame, d: CourtState, p: Athlete, t: number) {
  const shooter = d.players[d.ball.from]
  if (!shooter || shooter.held < 0 || !canBlock(p, shooter, t)) return false
  const at = min(d.until - 90, shooter.held + windup(d, shooter, f.s.skill))
  const window = fakeThreat(d, shooter, p, f.s.skill, t) ? 290 : 507
  return at - t <= window && p.ready <= f.event.elapsed
}
// On a phone the open player can be well outside the camera's horizontal
// field of view. Every available teammate gets a direct pass target.
function receivers(f: CourtFrame, l: Layout, d: CourtState, p: Athlete, chosen: number) {
  const { ctx: c, w } = f
  const others = d.crew.filter((i) => i !== p.i)
  const free = w - 4 * l.pad - l.scoreW - l.mapW
  const below = l.top || free < 42 * others.length
  const span = min(104, (below ? w - 2 * l.pad : free) / others.length)
  const center = below ? w / 2 : 2 * l.pad + l.scoreW + free / 2
  const compact = span < 83
  const h = l.small ? 47 : 55
  // Leave the hoop and the defender's head visible on short portrait screens.
  const underHint = l.labelY + 41 + h / 2
  const byControls = l.alt.y - (l.alt.h + h) / 2 - 10
  const y = l.top
    ? underHint + h / 2 > f.h * 0.32
      ? byControls
      : underHint
    : below
      ? l.pad + max(l.scoreH, l.mapH) + h / 2 + 6
      : l.pad + h / 2
  return others.map((i, k) => {
    const q = d.players[i]!
    const x = center + (k - (others.length - 1) / 2) * span
    const w = span - 4
    const calling = q.call > f.time,
      picked = chosen === i
    const lane = passLane(d, p, q, f.time)
    const blocked = lane === 'blocked'
    const color = q.locked ? muted : blocked ? warn : calling || picked ? gold : aqua
    panel(c, x, y, w, h, deep, 10, blocked ? warn : calling || picked ? gold : keyline)
    const key = f.touch ? '' : i + 1 + ' '
    if (compact) {
      f.face(i, x, y - 7, h * 0.245)
      text(c, key + (blocked ? '! ' : '') + nick(i), x, y + h * 0.286, w - 5, 12, color)
    } else {
      f.face(i, x - w * 0.28, y, h * 0.291)
      text(c, nick(i), x + w * 0.17, y - 8, w * 0.54, 15, color)
      text(
        c,
        q.locked
          ? 'Away'
          : key + (blocked ? 'Risk' : calling ? 'Calling' : lane === 'tight' ? 'Tight' : 'Open'),
        x + w * 0.17,
        y + 10,
        w * 0.5,
        11,
        cream,
        true,
      )
    }
    return { x, y, w, h, i }
  })
}

function movement(f: CourtFrame, l: Layout, stick?: Stick) {
  const c = f.ctx,
    { x, y, r } = l.stick
  if (!f.touch && !stick) {
    const size = l.small ? 24 : 31
    for (const [j, k, letter] of [
      [0, -1, 'W'],
      [-1, 0, 'A'],
      [0, 0, 'S'],
      [1, 0, 'D'],
    ] as const) {
      const px = x + j * (size + 3),
        py = f.h - l.pad - size * 1.48 + k * (size + 3)
      panel(c, px, py, size, size, deep, 7, keyline)
      text(c, letter, px, py, size - 4, size * 0.63, cream)
    }
    text(c, 'MOVE', x, f.h - l.pad - 10, 83, l.small ? 13 : 16, cream)
    return
  }
  const cx = stick?.x ?? x,
    cy = stick?.y ?? y
  disc(c, cx, cy, r, '#0a253e9f', '#f8fffeba', 2)
  for (let j = 0; j < 4; j++) {
    c.save()
    c.translate(cx, cy)
    c.rotate((j * PI) / 2)
    text(c, '▲', 0, -r * 0.745, 15, r * 0.23, cream, true)
    c.restore()
  }
  disc(
    c,
    cx + (stick?.dx ?? 0) * r * 0.63,
    cy - (stick?.dy ?? 0) * r * 0.63,
    r * 0.416,
    stick ? aqua : '#fff4dacc',
    deep,
    2,
  )
}

function buttons(f: CourtFrame, l: Layout, p: Athlete, d: CourtState, chosen: number, prompt?: ShotPrompt) {
  const { time: t, touch, ctx: c } = f
  const set = controls(d, p)
  const names: Record<string, [string, string, string]> = {
    load: ['SHOOT', 'Hold', 'SPACE'],
    pass: [
      'PASS',
      chosen >= 0
        ? passLane(d, p, d.players[chosen]!, t) === 'blocked'
          ? 'Risky'
          : nick(chosen)
        : 'No target',
      'E',
    ],
    cross: prompt?.fake ? ['FAKE', 'Beat block', 'Q'] : ['CROSS', 'Get open', 'Q'],
    cut: ['CUT', 'Sprint', 'Q'],
    call: ['CALL', 'For pass', 'SPACE'],
    steal: ['STEAL', 'Swipe', 'E'],
    block: ['BLOCK', 'Jump', 'SPACE'],
    board: ['JUMP', 'Rebound', 'SPACE'],
  }
  for (const key of ['main', 'side', 'alt'] as const) {
    const cmd = set[key]
    if (!cmd) continue
    const { x, y, w, h } = l[key]
    const [name, sub, shortcut] = names[cmd]
    const ready = cmd === 'call' ? p.call : cmd === 'load' ? 0 : cmd === 'pass' ? d.ball.at + 100 : p.ready
    const cool = max(0, ready - f.event.elapsed)
    const dim = cool > 0 || (cmd === 'pass' && chosen < 0)
    const active = cmd === 'load' ? prompt : undefined
    const good =
      (cmd === 'steal' && canSteal(d, p, t)) ||
      (cmd === 'block' && readyToBlock(f, d, p, t)) ||
      (cmd === 'board' && reboundRead(d, p, t)?.jump) ||
      (cmd === 'cross' && prompt?.fake)
    const colour = dim
      ? '#254056ee'
      : active?.button === 'LATE' || active?.blocked
        ? warn
        : good || active?.green
          ? aqua
          : key === 'main'
            ? gold
            : cream
    const fg = dim ? muted : dark
    panel(c, x, y + (active ? 1 : 3), w, h, '#061726c9', 16)
    panel(c, x, y, w, h, colour, 15, dark)
    text(c, active?.button ?? name, x, y - h * 0.127, w - 11, h * 0.424, fg)
    const bottom =
      dim && cool
        ? (cool / 1000).toFixed(1) + ' s'
        : (touch ? '' : shortcut + ' · ') +
          (active
            ? active.blocked
              ? active.fake
                ? 'Use fake'
                : 'Guarded'
              : active.green
                ? 'Now!'
                : active.error > 1
                  ? 'Let go'
                  : 'For green'
            : sub)
    text(c, bottom, x, y + h * 0.223, w - 12, h * 0.222, fg, true)
  }
}

function advice(f: CourtFrame, d: CourtState, p: Athlete, t: number, prompt?: ShotPrompt) {
  const b = d.ball,
    age = t - d.at
  const jump = f.touch ? 'Block' : 'Space'
  const cross = f.touch ? 'Cross' : 'Q'
  const steal = f.touch ? 'Steal' : 'E'
  const q = d.players[b.from]
  if (p.locked) return ['CONTROLS PAUSED', 'Your crew is still playing', cream]
  if (b.kind === 'dead') {
    if (!b.points) return ['SHOT CLOCK', b.from < captain ? 'Breakers ball' : 'Your ball', warn]
    const own = b.from === p.i
    return [
      '+' + b.points + '  ' + (own ? 'BUCKET!' : nick(b.from).toUpperCase()),
      b.from < captain ? 'Get ready to defend' : 'Your crew checks in',
      b.from < captain ? aqua : warn,
    ]
  }
  if (b.kind === 'loose') {
    const read = reboundRead(d, p, t)!
    if (read.jump && f.event.elapsed >= p.ready)
      return ['JUMP NOW!', (f.touch ? 'Tap Jump' : 'Space') + ' for the rebound', aqua]
    const play =
      d.play === 'block'
        ? d.by === p.i
          ? 'YOU BLOCKED IT!'
          : nick(d.by).toUpperCase() + ' BLOCK'
        : 'REBOUND!'
    return [play, 'Move to the ring · Jump on green', gold]
  }
  if (b.kind === 'shot') {
    const error = b.error
    const own = b.from === p.i
    if (!own) return [nick(b.from).toUpperCase() + ' FOR ' + b.points, 'Get to the rim for a rebound', cream]
    const miss = Math.abs(error) > 1
    const gap = b.release === undefined ? '' : (Math.abs(b.release) / 1000).toFixed(2) + ' s  ·  '
    if (!miss && Math.abs(error) <= swishZone) return ['PERFECT RELEASE', b.points + '-point attempt', gold]
    return [
      Math.abs(error) <= 1 ? 'ON TARGET' : error > 0 ? 'LATE RELEASE' : 'EARLY RELEASE',
      Math.abs(error) <= 1
        ? b.points + '-point attempt'
        : error > 0
          ? gap + 'Release sooner'
          : gap + 'Hold longer',
      Math.abs(error) <= 1 ? aqua : warn,
    ]
  }
  if (b.kind === 'pass')
    return [
      b.to === p.i ? 'COMING TO YOU' : 'PASS TO ' + nick(b.to).toUpperCase(),
      'Find space for the shot',
      gold,
    ]
  if (b.from === p.i) {
    const crowded = pressure(d, p, t) > 0.39
    const value = range(p)
    if (prompt) {
      const { error } = prompt
      if (prompt.blocked) return [prompt.fake ? (f.touch ? 'TAP FAKE' : 'Q TO FAKE') : 'BLOCK RISK', '', warn]
      return [
        Math.abs(error) <= 1 ? 'RELEASE!' : error > 1 ? 'TOO LATE' : 'RELEASE ON GREEN',
        '',
        Math.abs(error) <= 1 ? aqua : error > 1 ? warn : cream,
      ]
    }
    if (age < 750 && ['steal', 'pick', 'board'].includes(d.play))
      return [d.play === 'board' ? 'YOUR REBOUND' : 'STEAL!', 'You have the ball', aqua]
    return [
      (crowded ? 'GUARDED' : 'OPEN') + '   ·   ' + value + ' PTS',
      crowded
        ? t >= p.ready
          ? cross + ' to get open'
          : 'Move sideways to get open'
        : (f.touch ? 'Hold Shoot' : 'Hold Space') + ' · Release on green',
      crowded ? warn : aqua,
    ]
  }
  if (b.from < captain)
    return [nick(b.from).toUpperCase() + ' HAS IT', 'Move into space · Call for a pass', aqua]
  if (q && q.held >= 0) {
    if (readyToBlock(f, d, p, t)) return ['BLOCK NOW!', jump + ' to jump', gold]
    if (fakeThreat(d, q, p, f.s.skill, t) && canBlock(p, q, t))
      return ['WATCH THE FAKE', 'Wait for green to jump', warn]
    if (canBlock(p, q, t)) return ['SHOT COMING', 'Jump when Block lights up', warn]
    return ['CLOSE THE GAP!', 'Hold forward · ' + jump + ' to block', warn]
  }
  if (canSteal(d, p, t) && p.ready <= f.event.elapsed)
    return ['STEAL NOW!', steal + ' to take the ball', gold]
  if (d.play === 'steal' && age < 840)
    return [nick(b.from).toUpperCase() + ' STOLE IT', 'Get back on defense', warn]
  return [
    'GUARD ' + nick(b.from).toUpperCase(),
    q && dist(q, p) > 1.65 ? 'Hold forward to stay in front' : 'Steal on the dribble · Block the shot',
    cream,
  ]
}

export function drawHud(f: CourtFrame, d: CourtState, scene: CourtScene, hold: number, stick?: Stick) {
  const { ctx: c, w, h } = f
  const l = layout(f)
  const t = max(0, f.time)
  const p = d.players[scene.seat]!
  const chosen = d.ball.kind === 'held' && d.ball.from === p.i ? receiver(d, p, t) : -1
  const tags = f.event.elapsed < 0 ? [] : labels(f, l, d, scene, p, chosen)
  radar(f, l, d, p)
  board(f, l, d)
  if (d.play === 'score' && d.by < captain && !f.reduced) {
    const pos = scene.project(f, { x: 0, y: rim, z: 0 })
    if (pos.z < 1) sparkle(c, pos.x, pos.y, t - d.at, min(h * 0.28, w * 0.33), 763)
  }
  if (f.event.elapsed < 0) return tags
  if (d.winner >= 0) {
    const x = w * 0.5,
      y = h * 0.59
    panel(c, x, y, min(334, w - 23), 102, deep, 18, d.winner ? warn : aqua)
    text(c, d.winner ? 'BREAKERS WIN' : 'COURT IS YOURS!', x, y - 19, 266, 34, d.winner ? warn : aqua)
    text(c, d.score.join('  –  ') + (d.tie ? '   ·   Tiebreak' : ''), x, y + 19, 254, 29)
    return tags
  }
  const { labelX: x, labelY: y, labelW: sw, small } = l
  const live = d.ball.kind === 'held' && d.ball.from === p.i && hold >= 0
  const prompt = live
    ? shotPrompt(d, p, t, f.event.edges[p.i] || 0, intox(f.s.world!.people[p.i]), hold, f.event.elapsed)
    : undefined
  const [title, detail, col] = advice(f, d, p, t, prompt)
  const titleSize = small ? 21 : 26
  const detailSize = small ? 13 : 15
  const bh = small ? 63 : 76
  panel(c, x, y, sw, bh, deep, 15, keyline)
  text(c, title, x, y - bh * 0.16, sw - 18, titleSize, col)
  if (prompt) {
    const { target, window } = prompt
    timing(
      c,
      x,
      y + bh * 0.211,
      sw - 20,
      (t - hold) / chargeLimit,
      (target - window) / chargeLimit,
      (target + window) / chargeLimit,
      prompt.green && !prompt.blocked,
      swishZone,
    )
  } else text(c, detail, x, y + bh * 0.229, sw - 19, detailSize, cream, true)
  if (d.ball.kind === 'held' && d.ball.from !== p.i && !tags.some((tag) => tag.i === d.ball.from)) {
    const q = d.players[d.ball.from]!
    const left = angle(face(p, q) - p.yaw) < 0
    const name = nick(q.i).toUpperCase()
    const label = left ? '◀ ' + name : name + ' ▶'
    const x = left ? l.pad + 49 : w - l.pad - 49
    panel(c, x, h * 0.46, 98, 27, deep, 9, gold)
    text(c, label, x, h * 0.46, 89, 14, gold)
  }
  if (f.me >= 0 && !p.locked && d.ball.kind !== 'dead') {
    if (d.crew.length > 1 && d.ball.kind === 'held' && d.ball.from === p.i && hold < 0)
      tags.unshift(...receivers(f, l, d, p, chosen))
    movement(f, l, stick)
    buttons(f, l, p, d, chosen, prompt)
  }
  return tags
}
