import {
  activeTime,
  benchRest,
  bull,
  exercises,
  flight,
  fullDrive,
  load,
  planNames,
  liftSide,
  rowRest,
  score,
  sets,
  target,
  throwCycle,
  wallResult,
  type Athlete,
  type Boxer,
  type Bench,
  type Rower,
  type Station,
  type Wall,
} from '../../shared/festival/workout-rules'
import { clamp } from '../../shared/festival/sports-rules'
import {
  action,
  aqua,
  badge,
  cream,
  dark,
  deep,
  gold,
  loading,
  panel,
  sparkle,
  text,
  warn,
} from './sports-hud'
import type { GymFrame } from './workout-scene'
import type { GymInput } from './workout-input'
import { hudLayout, wallProjection } from './workout-layout'

export type Aim = { x: number; y: number }
const { min, max, abs, PI } = Math
const gray = '#a5c7d4'
const glass = '#0a2236f5'
const control: Record<string, string> = { A: 'JAB', S: 'DUCK', D: 'CROSS' }
const credit = {
  combo: ['5-point combo', 'Combo'],
  rep: ['Rep +5', 'Rep'],
  rim: ['Rim +3', 'Rim'],
  bullseye: ['Bullseye +5', 'Bullseye'],
}
// Combo points accrue hit by hit. The last lift or ball can also be
// clipped by the set cap, so never promise a fresh five beyond it.
export function gymResult(kind: keyof typeof credit, points: number) {
  const [normal, name] = credit[kind]
  return points < 25 ? normal : name + ' · Max set'
}
const targetText = {
  box: 'Complete 3 combos',
  bench: 'Press 3 reps',
  row: 'Row 45 metres',
  wall: 'Score 15 points',
}
const stat = (s: Station) => {
  switch (s.type) {
    case 'box':
      return s.count + (s.count < 3 ? ' / 3 COMBOS' : ' COMBOS')
    case 'bench':
      return s.count + (s.count < 3 ? ' / 3 REPS' : ' REPS')
    case 'row':
      return s.count + (s.count < 45 ? ' / 45 M' : ' M')
    case 'wall':
      return s.count + (s.count === 1 ? ' HIT' : ' HITS')
  }
}
export function instruction(s: Station, touch: boolean): [string, string] {
  switch (s.type) {
    case 'box':
      return [
        'Follow the strip. A miss resets this combo.',
        touch ? 'Tap Jab, Duck or Cross.' : 'A to jab, S to duck, D to cross.',
      ]
    case 'bench':
      return [
        touch ? 'Hold a side to lift. Slide to switch.' : 'Hold A or D to lift. Switch sides.',
        'Lift the low side. The load shifts each rep.',
      ]
    case 'row':
      return [
        touch ? 'Hold the screen to pull.' : 'Hold Space or click and hold to pull.',
        'Watch for short and long pulls. Gold earns 15 m.',
      ]
    case 'wall':
      return [
        touch
          ? 'Tap the crosshair or drag and release.'
          : 'Click the crosshair or aim with arrows and press Space.',
        'Hit the centre for 5 pts or the rim for 3.',
      ]
  }
}

function scoreboard(f: GymFrame, index: number, p: Athlete, s: Station, t: number, best: number) {
  const d = f.event.data,
    c = f.ctx
  const { w, h } = f
  const { gap, head, compact, narrow, dw, top } = hudLayout(w, h)
  const total = score(p),
    col = total >= 90 ? gold : total >= 60 ? aqua : cream
  const x = gap + dw * 0.5,
    y = gap + head * 0.5
  panel(c, x, y, dw, head, glass, 13)
  const portrait = head * 0.295
  f.face(index, gap + portrait + 9, y, portrait)
  const left = gap + portrait * 2 + 17,
    right = gap + dw - 11
  const len = right - left,
    tx = left + len * 0.5
  const size = compact ? 19 : narrow ? 24 : 29
  const goal = total >= 90 ? 'GOLD' : total >= 60 ? 'CLEAR' : 'GOAL 60'
  text(c, total + (total === 1 ? ' PT' : ' PTS'), left + len * 0.24, y - head * 0.091, len * 0.504, size, col)
  text(c, goal, left + len * 0.776, y - head * 0.076, len * 0.44, size * 0.613, total >= 60 ? col : gray)
  const by = y + head * 0.264
  loading(c, tx, by, len, 5, total / 100, total >= 60 ? aqua : gold)
  for (const point of [0.6, 0.9]) panel(c, left + len * point, by, 2, 10, point === 0.6 ? aqua : gold, 1)
  const rw = min(w - gap * 3 - dw, 267)
  const rx = w - gap - rw * 0.5,
    radius = head * 0.349
  const clock = w - gap - radius - 9
  panel(c, rx, y, rw, head, glass, 13)
  const ratio = clamp((activeTime - t) / activeTime)
  const ring = ratio < 0.25 ? warn : gold
  for (let i = 0; i < 2; i++) {
    c.beginPath()
    c.arc(clock, y, radius, -PI / 2, -PI / 2 + 2 * PI * (i ? ratio : 1))
    c.strokeStyle = i ? ring : '#486576'
    c.lineWidth = 3
    c.stroke()
  }
  text(c, String(Math.ceil((ratio * activeTime) / 1000)), clock, y, radius * 1.481, radius * 1.144, ring)
  const room = rw - radius * 2 - 29,
    cx = rx - radius - 3
  text(c, planNames[s.type].toUpperCase(), cx, y - head * 0.158, room, size * 0.918, cream)
  text(
    c,
    'SET ' + (d.set + 1) + '/4   ·   ' + p.points[d.set] + '/25',
    cx,
    y + head * 0.216,
    room,
    compact ? 11 : narrow ? 12 : 14,
    p.points[d.set] >= 15 ? aqua : gray,
    true,
  )
  const rivals = d.players
    .map((_, i) => i)
    .filter((i) => i !== index && d.mask & (1 << i))
    .sort((a, b) => score(d.players[b]) - score(d.players[a]))
  const center = w - 2 * max(dw, rw) - gap * 4
  const fits = center > 235
  let edge = top
  if (rivals.length) {
    const rh = compact ? 38 : 45,
      step = min(57, (w - gap * 2) / rivals.length)
    const centerX = w / 2
    const centerY = fits ? y : top + rh * 0.5 + 6
    panel(c, centerX, centerY, step * rivals.length, rh, deep)
    for (const [j, i] of rivals.entries()) {
      const xp = centerX + (j - (rivals.length - 1) / 2) * step
      f.face(i, xp - 9, centerY, rh * 0.263)
      text(c, String(score(d.players[i])), xp + 14, centerY, 19, 17, aqua)
    }
    if (!fits) edge += rh + 6
  }
  const display = stat(s) + (s.type === 'bench' ? '   ·   ' + load(s, d.set) + ' KG' : '')
  if (fits && !rivals.length) {
    const pass = p.points[d.set] >= 15
    const note =
      p.points[d.set] === 25
        ? 'MAX SET   ·   ' +
          (p.extra
            ? '+' + p.extra + ' EXTRA'
            : p.misses
              ? p.misses + (p.misses === 1 ? ' MISS' : ' MISSES')
              : 'CLEAN RUN')
        : best
          ? 'BEST ' + best + '     /     GOLD 90'
          : '15 TO CLEAR SET   ·   GOLD 90'
    const cw = min(245, center)
    panel(c, w / 2, y, cw, head, deep, 13)
    text(c, display, w / 2, y - head * 0.141, cw - 17, size * 0.89, pass ? aqua : cream)
    text(c, note, w / 2, y + head * 0.219, cw - 17, compact ? 10 : 12, pass ? gold : gray, true)
  } else if (!compact || !rivals.length) {
    const bw = min(270, w - gap * 2)
    badge(
      c,
      display +
        '   ·   ' +
        (p.points[d.set] === 25 ? 'MAX SET' : p.points[d.set] >= 15 ? 'CLEARED' : '15 PTS'),
      w / 2,
      edge + 19,
      bw,
      27,
      deep,
      p.points[d.set] >= 15 ? aqua : cream,
    )
    edge += 32
  }
  return edge
}

function boxControls(f: GymFrame, s: Boxer, t: number, top: number, points: number) {
  const { ctx: c, w, h } = f
  const { compact, button, base, gap, bottom } = hudLayout(w, h)
  const age = t - s.at,
    cue = s.cue[s.step],
    wrong = s.move && !s.ok && t < s.ready
  const success = s.ok && s.step === 0 && age < 465
  const ch = compact ? 33 : 46,
    cw = min(compact ? 88 : 108, (w - gap * 2) / s.cue.length)
  const ty = top + gap + ch * 0.5
  for (let j = 0; j < s.cue.length; j++) {
    const k = s.cue[j],
      current = j === s.step,
      complete = j < s.step
    const color = complete ? '#16796c' : current ? (wrong ? warn : t < s.ready ? gold : aqua) : glass
    const x = w * 0.5 + (j - (s.cue.length - 1) / 2) * cw
    panel(c, x, ty, cw - 5, ch, color, 9, current ? dark : '#62859a')
    const title = complete ? '✓' : (f.touch ? '' : k + '  ') + control[k]
    text(c, title, x, ty, cw - 17, ch * 0.553, current ? dark : cream)
    if (current && t < s.ready)
      loading(c, x, ty + ch * 0.397, cw - 20, 3, (t - s.at) / (s.ready - s.at), dark)
  }
  for (const [j, k] of ['A', 'S', 'D'].entries()) {
    const x = (w * (j + 0.5)) / 3
    const live = k === cue
    action(
      c,
      x,
      base,
      min(207, w / 3 - gap),
      button,
      control[k],
      f.touch ? (j === 0 ? 'Left' : j === 1 ? 'Down' : 'Right') : k,
      live ? (t < s.ready ? gold : aqua) : deep,
      k === s.move && age < 167,
    )
  }
  if (wrong || success) {
    if (success && !f.reduced) sparkle(c, w / 2, h * 0.482, age, min(h, w) * 0.34, 460)
    badge(
      c,
      success ? gymResult('combo', points) : 'Reset · ' + control[cue],
      w / 2,
      bottom - 24,
      155,
      31,
      success ? gold : warn,
      dark,
    )
  }
  // The call strip is tappable too. Resolve hits against the exact row
  // that was drawn, including its extra offset for other players.
  return (x: number, y: number) => {
    if (abs(y - ty) > max(22, ch / 2)) return
    const i = Math.floor((x - w / 2) / cw + s.cue.length / 2)
    if (i >= 0 && i < s.cue.length) return i < s.step ? '' : s.cue[i]
  }
}

function benchControls(f: GymFrame, s: Bench, t: number, points: number) {
  const { ctx: c, w, h } = f
  const { compact, narrow, button, base, gap, bottom } = hudLayout(w, h)
  const reset = t - s.at < benchRest,
    low = liftSide(s, f.event.data.set, t)
  const bw = min(222, w * 0.5 - 1.5 * gap)
  for (const side of [-1, 1]) {
    const x = side === -1 ? gap + bw / 2 : w - gap - bw / 2
    action(
      c,
      x,
      base,
      bw,
      button,
      side < 0 ? 'LEFT' : 'RIGHT',
      f.touch ? 'Hold to lift' : 'Hold ' + (side < 0 ? 'A' : 'D'),
      reset ? deep : low === side ? aqua : deep,
      s.push === side,
    )
  }
  const flat = w >= 756
  const scale = min(flat ? w - 2 * bw - 4 * gap : w - 2 * gap, 342)
  const x = w / 2,
    y = flat ? base : bottom - (compact ? 36 : 49)
  const label = reset
    ? s.slip
      ? 'Too far! Switch sooner'
      : gymResult('rep', points)
    : s.height >= 1 && Math.abs(s.lean) > 0.56
      ? low < 0
        ? '← Level for lockout'
        : 'Level for lockout →'
      : low < 0
        ? '← Lift left'
        : 'Lift right →'
  const color = reset && !s.slip ? gold : reset || abs(s.lean) > 0.747 ? warn : aqua
  const bh = compact ? 49 : 69
  panel(c, x, y, scale, bh, glass, 13)
  text(c, label, x, y - bh * 0.273, scale - 19, compact ? 14 : narrow ? 17 : 18, color, true)
  const line = scale - 35
  panel(c, x, y + 1, line, 7, '#b45649', 4)
  panel(c, x, y + 1, line * 0.553, 7, '#3edbb3', 4)
  panel(c, x - line * 0.5 * s.lean, y + 1, 9, 15, cream, 4, dark)
  const height = reset && !s.slip ? 1 : s.height
  loading(c, x, y + bh * 0.303, line, 6, height, gold)
  if (reset && !s.slip && !f.reduced) sparkle(c, x, h * 0.39, t - s.at, min(h, w) * 0.436, benchRest)
}

function rowControls(f: GymFrame, s: Rower, t: number, input?: GymInput) {
  const { ctx: c, w, h } = f
  const { compact, button, base, gap, bottom } = hudLayout(w, h)
  const active = s.held >= 0,
    age = t - s.at,
    back = age < rowRest
  const width = min(w - 2 * gap, 502)
  const u = active ? (t - s.held) / fullDrive : back ? 1 - age / rowRest : 0
  const good = active && abs(t - s.held - s.target) <= s.window
  const late = active && t - s.held - s.target > s.window
  const queued = input?.queued
  const stuck = input?.pulling && !active && s.drive === fullDrive
  const perfect = active && abs(t - s.held - s.target) <= 0.45 * s.window
  const color = stuck || late ? warn : back && !queued ? deep : perfect ? gold : good || queued ? aqua : gold
  const stroke = s.target < 900 ? 'SHORT' : 'LONG'
  const title = stuck
    ? 'LET GO'
    : queued
      ? 'NEXT · ' + stroke + ' PULL'
      : back
        ? 'RETURNING'
        : active
          ? late
            ? 'LET GO'
            : good
              ? 'RELEASE!'
              : stroke + ' PULL…'
          : 'HOLD · ' + stroke + ' PULL'
  const hint = stuck
    ? 'Release to reset'
    : queued
      ? 'Next pull starts at the catch'
      : back
        ? 'Hold now for a ' + stroke.toLowerCase() + ' pull'
        : active
          ? perfect
            ? 'Gold  ·  15 m'
            : good
              ? 'Good  ·  12 m'
              : late
                ? 'Try releasing sooner'
                : 'Aim for gold'
          : f.touch
            ? 'Touch and hold'
            : 'Space or mouse'
  action(c, w / 2, base, width, button, title, hint, color, active)
  const y = bottom - (compact ? 20 : 29),
    track = width - 24
  panel(c, w / 2, y, width, compact ? 24 : 32, glass, 10)
  panel(c, w / 2, y, track, 12, '#456679', 5)
  if (!back) {
    const spot = w / 2 + track * (s.target / fullDrive - 0.5)
    const size = (track * 2 * s.window) / fullDrive
    panel(c, spot, y, size, 14, aqua, 3)
    panel(c, spot, y, size * 0.45, 14, gold, 3)
    for (const side of [-1, 1]) panel(c, spot + (side * size) / 2, y, 2, 17, cream)
  }
  panel(c, w / 2 + track * (clamp(u) - 0.5), y, 11, compact ? 23 : 29, cream, 5, dark)
  if (back) {
    const reply =
      s.last === 15
        ? 'Perfect  +15 m'
        : s.last === 12
          ? 'Good  +12 m'
          : (s.error < 0 ? 'Early ' : 'Late ') +
            (Math.round(abs(s.error) / 10) / 100).toFixed(2) +
            ' s' +
            (s.last ? '  ·  +' + s.last + ' m' : '')
    badge(c, reply, w / 2, y - (compact ? 31 : 43), 202, 31, s.last >= 12 ? aqua : warn, dark)
    if (!f.reduced && s.last === 15) sparkle(c, w / 2, h * 0.462, age, min(w, h) * 0.39)
  }
}

function wallControls(f: GymFrame, s: Wall, t: number, points: number, aim?: Aim) {
  const {
    w,
    h,
    ctx: c,
    event: { data: d },
  } = f
  const { compact, gap } = hudLayout(w, h)
  const vp = wallProjection(w, h)
  const point = target(d.seed, d.set, t + flight)
  const x = vp.x + (vp.scale * point.x) / 1000,
    y = vp.y - (vp.scale * point.y) / 1000
  const r = (bull * vp.scale) / 1000
  const age = t - s.at,
    ready = age >= throwCycle
  c.save()
  c.globalAlpha = ready ? 1 : 0.429
  c.lineCap = 'round'
  c.shadowBlur = 7
  c.shadowColor = '#04182e'
  for (const width of [8, 4]) {
    c.strokeStyle = width === 8 ? '#112138' : aqua
    c.lineWidth = width
    c.beginPath()
    c.arc(x, y, r, 0, 2 * PI)
    for (const side of [-1, 1]) {
      c.moveTo(x + side * r * 0.71, y)
      c.lineTo(x + side * (r + 7), y)
      c.moveTo(x, y + side * r * 0.71)
      c.lineTo(x, y + side * (r + 7))
    }
    c.stroke()
  }
  panel(c, x, y, 9, 9, aqua, 5, dark)
  c.restore()
  if (aim && ready) {
    const aimX = vp.x + (vp.scale * aim.x) / 1000,
      aimY = vp.y - (vp.scale * aim.y) / 1000
    panel(c, aimX, aimY, 26, 4, cream, 2, dark)
    panel(c, aimX, aimY, 4, 26, cream, 2, dark)
  }
  const result = !ready && s.last >= 0 && age >= flight ? wallResult(s, d.seed, d.set) : undefined
  if (result && s.last !== 5) {
    const oldX = vp.x + (vp.scale * result.aim.x) / 1000
    const oldY = vp.y - (vp.scale * result.aim.y) / 1000
    const hitX = vp.x + (vp.scale * s.x) / 1000
    const hitY = vp.y - (vp.scale * s.y) / 1000
    c.save()
    c.strokeStyle = s.last === 3 ? gold : warn
    c.lineWidth = 3
    c.setLineDash([4, 4])
    c.beginPath()
    c.moveTo(oldX, oldY)
    c.lineTo(hitX, hitY)
    c.stroke()
    c.restore()
    panel(c, oldX, oldY, 10, 10, aqua, 5, dark)
    panel(c, hitX, hitY, 12, 12, s.last === 3 ? gold : warn, 6, dark)
  }
  const message = ready
    ? f.touch
      ? aim
        ? 'Release to throw'
        : 'Tap the crosshair or drag to aim'
      : 'Click the crosshair  ·  Arrows + Space'
    : !result
      ? 'In flight'
      : s.last === 5
        ? gymResult('bullseye', points)
        : (s.last === 3 ? gymResult('rim', points) : 'Miss') + '  ·  ' + result.cm + ' cm ' + result.side
  const bh = compact ? 32 : 43
  const col = ready ? aqua : age < flight ? cream : s.last > 0 ? gold : warn
  const bw = min(w - 2 * gap, f.touch ? 320 : 422)
  panel(c, w / 2, h - gap - bh / 2 - 4, bw, bh, glass, 14)
  text(c, message, w / 2, h - gap - bh / 2 - 7, bw - 21, compact ? 14 : 17, col, true)
  loading(c, w / 2, h - gap - 10, bw - 35, 4, age / throwCycle, ready ? aqua : gold)
  if (age > flight && s.last > 0 && !f.reduced)
    sparkle(
      c,
      vp.x + (vp.scale * s.x) / 1000,
      vp.y - (vp.scale * s.y) / 1000,
      age - flight,
      min(w, h) * 0.389,
    )
}

export function gymHud(
  f: GymFrame,
  i: number,
  p: Athlete,
  s: Station,
  t: number,
  best: number,
  aim?: Aim,
  input?: GymInput,
) {
  const {
    ctx: c,
    w,
    h,
    event: { data: d },
  } = f
  const top = scoreboard(f, i, p, s, t, best)
  const setScore = p.points[d.set]
  const { compact, gap } = hudLayout(w, h)
  if (t >= activeTime && s.type === 'wall' && s.last === -1) {
    badge(c, 'Last throw in flight', w / 2, h * 0.75, min(256, w - 2 * gap), 34, deep, gold)
    return
  }
  if (t < 0 || t >= activeTime) {
    const ended = t >= activeTime,
      last = d.set === sets - 1
    const header = ended
      ? (setScore >= 15 ? 'SET CLEARED' : 'SET COMPLETE') + '  ·  ' + setScore + '/25'
      : planNames[s.type].toUpperCase()
    const next = last
      ? score(p) + ' points'
      : 'Next   /   ' + (p.plan === 'all' ? planNames[exercises[d.set + 1]] : 'Set ' + (d.set + 2))
    const lines = ended ? [next] : instruction(s, f.touch)
    const x = w / 2,
      y = h * 0.507
    const bw = min(w - 2 * gap, 524)
    const bh = ended ? (compact ? 85 : 113) : compact ? 132 : 174
    const color = ended && setScore < 15 ? cream : gold
    panel(c, x, y, bw, bh, glass, 18, '#507385')
    text(c, header, x, y - bh * (ended ? 0.134 : 0.306), bw - 30, compact ? 28 : 39, color)
    if (!ended) text(c, targetText[s.type], x, y - bh * 0.051, bw - 30, compact ? 17 : 22, aqua, true)
    lines.forEach((v, j) =>
      text(c, v, x, y + bh * (ended ? 0.208 : 0.163 + j * 0.137), bw - 23, compact ? 14 : 17, cream, true),
    )
    if (ended && setScore >= 15 && !f.reduced) sparkle(c, x, y, t - activeTime, min(w, h) * 0.52)
    return
  }
  const callAt = s.type === 'box' ? boxControls(f, s, t, top, setScore) : undefined
  if (s.type === 'bench') benchControls(f, s, t, setScore)
  if (s.type === 'row') rowControls(f, s, t, input)
  if (s.type === 'wall') wallControls(f, s, t, setScore, aim)
  if (p.locked || i !== f.me) badge(c, p.locked ? 'Recovering…' : 'Watching', w / 2, h * 0.481, 178, 37)
  return callAt
}
