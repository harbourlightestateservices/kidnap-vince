import {keys as gameKeys} from '../bindings'
import { names, colors } from '../../shared/data'
import { crossRoads, streets } from '../../shared/blocks'
import { roadZ } from '../../shared/road'
import {
  airport,
  approach,
  approachSpeed,
  bagCount,
  bearing,
  bounds,
  cargo,
  carts,
  clamp,
  cruise,
  delta,
  distance,
  gates,
  guards,
  gusts,
  nearestPad,
  padById,
  pads,
  range,
  roof,
  takeoff,
  touchdown,
  type Pad,
  type Point,
} from '../../shared/festival/flight-map'
import { combination, flightScore, landing, type Pilot } from '../../shared/festival/flight'
import { cockpitLayout, cos, PI, print, sin, tau, type Brush, type Frame } from './flight-rig'
import type { SkyRoute } from './flight-world'

const ink = '#0a1b2c',
  glass = '#0a2032ea',
  cream = '#fff4d9',
  mint = '#63fad6',
  yellow = '#ffd054',
  red = '#ff725b',
  fog = '#bed7de'
type Box = { x: number; y: number; w: number; h: number }
export type Mark = Box & { id: string }
export type FlightTouch = { x: number; y: number; up: boolean; down: boolean }
export function buttons(f: Frame) {
  const { w, h } = f,
    short = h < 455,
    narrow = w < 620 && !short
  const pad = short ? 8 : narrow ? 11 : 17
  const r = clamp(Math.min(w * 0.142, h * 0.151), 41, 68)
  const stick = { x: pad + r + 6, y: h - pad - r - (narrow ? h * 0.096 : 5), r }
  const b = short ? 48 : narrow ? 59 : 64
  const right = w - pad - b * 0.5
  const lower = h - b * 0.5 - pad - (narrow ? h * 0.079 : 5)
  const radar = Math.min(w * 0.238, short ? 87 : narrow ? 108 : 145)
  return { short, narrow, stick, pad, b, right, lower, radar }
}
export const inside = (b: Box, x: number, y: number) =>
  Math.abs(b.x - x) <= b.w * 0.5 && Math.abs(b.y - y) <= b.h * 0.5

function panel(
  c: Brush,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  edge?: string,
  weight = 1,
) {
  c.beginPath()
  c.roundRect(x - w * 0.5, y - h * 0.5, w, h, r)
  c.fillStyle = fill
  c.fill()
  if (edge) {
    c.strokeStyle = edge
    c.lineWidth = weight
    c.stroke()
  }
}
function line(c: Brush, color: string, width: number, ...v: number[]) {
  c.beginPath()
  c.moveTo(v[0], v[1])
  for (let j = 2; j < v.length; j += 2) c.lineTo(v[j], v[j + 1])
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}
function dot(c: Brush, x: number, y: number, r: number, fill: string, edge?: string, weight = 1) {
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fillStyle = fill
  c.fill()
  if (edge) {
    c.lineWidth = weight
    c.strokeStyle = edge
    c.stroke()
  }
}
function label(c: Brush, s: string, x: number, y: number, size: number, tint: string, width = 2000) {
  c.save()
  c.shadowColor = '#071728'
  c.shadowBlur = 5
  c.shadowOffsetY = 1.4
  print(c, s, x, y, size, tint, width)
  c.restore()
}
function pointer(c: Brush, x: number, y: number, size: number, yaw: number, tint = yellow) {
  c.save()
  c.translate(x, y)
  c.rotate(yaw)
  c.scale(size, size)
  c.beginPath()
  c.moveTo(0, -1.175)
  c.lineTo(0.781, 1)
  c.lineTo(0, 0.671)
  c.lineTo(-0.781, 1)
  c.closePath()
  c.fillStyle = tint
  c.fill()
  c.lineWidth = 0.18
  c.strokeStyle = ink
  c.stroke()
  c.restore()
}
function prompt(
  c: Brush,
  hits: Mark[],
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  s: string,
  color: string,
  font = 18,
) {
  const border = color === glass
  panel(c, x, y + 3, w, h, 11, ink)
  panel(c, x, y, w, h, 11, color, border ? '#becbca97' : '#ffffffb5', 1.35)
  print(c, s, x, y, font, border ? cream : ink, w - 9)
  hits.push({ x, y, w, h, id })
}

export function chartRect(f: Frame): Mark {
  const { w, h } = f,
    short = h < 455
  const margin = Math.min(24, w * 0.04)
  return {
    x: w * 0.5,
    y: h * 0.5 - (short ? 24 : 39),
    w: Math.min(w - 2 * margin, 934),
    h: Math.min(h - (short ? 146 : 209), 580),
    id: 'map',
  }
}
function project(rect: Box, p: Point) {
  return { x: rect.x + ((p.x - 911) / 2030) * rect.w, y: rect.y + ((p.z + 288) / 813) * rect.h }
}
export function pick(f: Frame, x: number, y: number) {
  const box = chartRect(f)
  let choice = pads[0],
    best = Infinity
  for (const pad of pads) {
    const here = project(box, pad),
      gap = Math.hypot(here.x - x, here.y - y)
    if (gap < best) {
      choice = pad
      best = gap
    }
  }
  return choice.id
}
function chart(f: Frame, p: Pilot, hits: Mark[], chosen: number) {
  const { w, h, ctx: c } = f,
    { short, narrow } = buttons(f)
  const pad = padById(chosen)!,
    rect = chartRect(f),
    { x, y, w: W, h: H } = rect
  c.fillStyle = '#071626ed'
  c.fillRect(0, 0, w, h)
  const top = y - H * 0.5,
    bottom = y + H * 0.5
  print(c, 'CHOOSE A LANDING', x, top - (short ? 25 : 42), short ? 20 : 27, cream, W - 103)
  prompt(c, hits, 'close', x + W * 0.5 - 22, top - 25, 44, 44, '×', glass, 28)
  panel(c, x, y, W, H, 14, '#143341', '#3a6a75')
  c.save()
  c.clip()
  const to = (x: number, z: number) => project(rect, { x, z })
  c.fillStyle = '#12526a'
  c.fillRect(x - W * 0.5, to(0, 10).y, W, 0.3 * H)
  for (let k = 0; k < 45; k++) {
    const a = to(k * 45 - 90, -660)
    line(c, '#23634f', 7, a.x - 22, top + 32, a.x, top + 7 + 10 * sin(k * 1.22), a.x + 22, top + 29)
  }
  for (const z of streets) {
    const a = to(82, z),
      b = to(1790, z)
    line(c, '#50717a', 3, a.x, a.y, b.x, b.y)
  }
  for (let k = 0; k < 178; k++) {
    const a = to(k * 10, roadZ(k * 10)),
      b = to(k * 10 + 10, roadZ(k * 10 + 10))
    line(c, '#67818a', 3.18, a.x, a.y, b.x, b.y)
  }
  for (const xx of crossRoads) {
    const a = to(xx, -650),
      b = to(xx, roadZ(xx))
    line(c, '#486977', 2, a.x, a.y, b.x, b.y)
  }
  const from = project(rect, p),
    t = project(rect, pad)
  c.setLineDash([8, 7])
  line(c, yellow, 2.4, from.x, from.y, t.x, t.y)
  c.setLineDash([])
  for (const a of pads) {
    const v = project(rect, a)
    if (a.id !== chosen)
      dot(c, v.x, v.y, narrow || short ? 3.8 : 5.7, a.id < 16 ? '#81d8c6' : '#abc5bd', ink, 1.29)
    // Space labels across districts. Selection still snaps to every door.
    const marked = narrow ? [2, 6, 10, 13, 14, 15, 49, 55, 63] : [2, 4, 6, 9, 10, 13, 14, 15, 49, 51, 55, 62]
    if (!short && marked.includes(a.id)) {
      const width = narrow ? Math.min(W * 0.225, 84) : 96
      const lx = clamp(v.x, x - W * 0.5 + width * 0.5 + 4, x + W * 0.5 - width * 0.5 - 4)
      label(c, a.name.toUpperCase(), lx, v.y - 20, narrow ? 12 : 13, a.id === chosen ? mint : fog, width)
    }
  }
  for (const a of f.event.data.crew) {
    if (!a.active || a === p || a.mode === 'caught') continue
    const v = project(rect, a)
    dot(c, v.x, v.y, 4.2, '#f7907a', ink)
  }
  for (const [k, a] of cargo.entries()) {
    if (p.bags & (1 << k)) continue
    const v = project(rect, a)
    panel(c, v.x, v.y, 5, 5, 1, yellow)
  }
  dot(c, t.x, t.y, 13, '#87efbd38', mint, 2)
  dot(c, t.x, t.y, 8, mint, ink)
  print(c, 'H', t.x, t.y, 14, ink)
  pointer(c, from.x, from.y, 8.51, p.mode === 'yard' ? -0.84 : p.yaw)
  if (!short) {
    const hub = to(airport.x, airport.z)
    label(c, 'AIRPORT', hub.x, hub.y - 17, 13, cream, 58)
    label(c, 'G U L L    H A R B O U R', x, bottom - 22, 14, '#83cbd3', W * 0.63)
  }
  label(c, 'N ↑', x - W * 0.5 + 19, top + 19, 16, cream)
  c.restore()
  hits.push(rect)
  const title = pad.name.toUpperCase() + '  ·  ' + Math.round(distance(p, pad)) + ' m'
  print(c, title, x, bottom + (short ? 13 : 24), short ? 17 : 21, mint, W)
  const y0 = bottom + (short ? 49 : 72),
    mw = Math.min(396, W)
  prompt(c, hits, 'prev', x - mw * 0.5 + 23, y0, 46, 44, '‹', glass, 34)
  prompt(c, hits, 'next', x + mw * 0.5 - 23, y0, 46, 44, '›', glass, 34)
  prompt(c, hits, 'confirm', x, y0, mw - 110, 44, p.mode === 'fly' ? 'PIN & TURN' : 'SET DESTINATION', yellow)
  if (!short)
    print(
      c,
      f.touch ? 'Tap a street or use the arrows' : 'Click a street or use ← → · Enter confirms',
      x,
      bottom + 111,
      14,
      fog,
      W,
    )
}

function radar(f: Frame, p: Pilot, hits: Mark[], yard: boolean) {
  const {
      ctx: c,
      w,
      event: { data: d },
    } = f,
    { radar: size, pad, short } = buttons(f)
  const x = w - size * 0.5 - pad,
    y = size * 0.5 + pad
  const r = size * 0.5
  c.save()
  dot(c, x, y, r, '#0c2834e6', '#7dabab', 1.8)
  c.clip()
  if (yard) {
    const px = (xx: number) => x + ((xx - airport.x) * r) / 27
    const py = (zz: number) => y + ((zz - airport.z + 19.3) * r) / 25
    for (const [k, xx] of gates.entries()) {
      panel(c, px(xx), py(approach), r * 0.322, r * 0.186, 2, k === d.gate ? mint : '#64838c')
    }
    for (const a of carts) panel(c, px(a.x), py(a.z), a.w * r * 0.094, r * 0.066, 1, '#99a498')
    for (const g of guards(d, f.time)) {
      const xx = px(g.x),
        yy = py(g.z)
      c.beginPath()
      c.moveTo(xx, yy)
      c.arc(xx, yy, r * 0.342, 1.049 - g.yaw, 2.093 - g.yaw)
      c.closePath()
      c.fillStyle = g.distracted ? '#52daba6d' : '#ff7d666e'
      c.fill()
      dot(c, xx, yy, 2.55, g.distracted ? mint : red)
    }
    for (const [i, q] of d.crew.entries())
      if (q.active && q.mode === 'yard' && q !== p) dot(c, px(q.x), py(q.z), 3, colors[i])
    pointer(c, px(p.x), py(p.z), 5.5, 0)
  } else {
    const at = (v: Point) => ({ x: x + ((v.x - p.x) * r) / 270, y: y + ((v.z - p.z) * r) / 270 })
    dot(c, x, y, r * 0.61, '#0000', '#518c9768')
    for (const z of streets) line(c, '#4b7785', 1.4, x - r, at({ x: 0, z }).y, x + r, at({ x: 0, z }).y)
    for (const x0 of crossRoads)
      line(c, '#4b7785', 1.2, at({ x: x0, z: 0 }).x, y - r, at({ x: x0, z: 0 }).x, y + r)
    for (const a of pads) {
      const v = at(a)
      dot(c, v.x, v.y, 2.9, '#a2d3c5')
    }
    for (const a of gusts(f.time)) {
      const v = at(a)
      dot(c, v.x, v.y, 4.6, red)
    }
    for (const [k, a] of cargo.entries())
      if (!(p.bags & (1 << k))) {
        const v = at(a)
        panel(c, v.x, v.y, 5.9, 5.9, 1, yellow)
      }
    const pad = padById(p.target)!
    const a = bearing(p, pad),
      length = Math.min(r * 0.835, (distance(p, pad) * r) / 270)
    const xx = x + sin(a) * length,
      yy = y - cos(a) * length
    line(c, mint, 1.5, x, y, xx, yy)
    dot(c, xx, yy, 5.4, mint, ink)
    print(c, 'H', xx, yy, 10, ink)
    pointer(c, x, y, 7, p.yaw)
  }
  c.restore()
  const tag = yard ? 'APRON' : f.touch ? 'MAP' : gameKeys.prompt('M   MAP')
  const chipW = short ? 54 : 62
  panel(c, x, y + r - 3.5, chipW, 21, 6, glass, '#9dc4bf')
  print(c, tag, x, y + r - 3.5, 13, cream)
  if (!yard) hits.push({ x, y, w: size, h: size + 16, id: 'chart' })
}

function alarm(f: Frame, p: Pilot) {
  const c = f.ctx,
    { short, pad } = buttons(f)
  const w = short ? 87 : 106,
    x = w * 0.5 + pad,
    y = pad + 17
  panel(c, x, y, w, 34, 10, glass, '#fff2')
  print(c, short ? 'ALARM' : 'ALARMS', x - w * 0.256, y, short ? 12 : 14, cream)
  for (let j = 0; j < 3; j++) {
    const tint = j < p.alarms ? red : '#4e6a70'
    dot(c, x + 3 + j * 15.6, y, 5.08, tint, j < p.alarms ? '#ffaf9f' : '#688790', 1.2)
  }
  if (p.bags) label(c, 'BAGS  ' + bagCount(p.bags), x, y + 33, 15, yellow)
}

function stick(f: Frame, touch: FlightTouch) {
  const { ctx: c } = f,
    {
      stick: { x, y, r },
    } = buttons(f)
  dot(c, x, y, r, '#0c213488', '#fffae699', 1.8)
  dot(c, x, y, r * 0.728, '#0b21396e', '#ceeaea49')
  for (let k = 0; k < 4; k++)
    pointer(
      c,
      x + r * 0.824 * sin(k * PI * 0.5),
      y - r * 0.824 * cos(k * PI * 0.5),
      r * 0.093,
      k * PI * 0.5,
      cream,
    )
  dot(c, x + touch.x * r * 0.584, y + touch.y * r * 0.584, r * 0.37, '#deefe6ee', ink, 3)
  dot(c, x + touch.x * r * 0.584, y + touch.y * r * 0.584, r * 0.29, '#80aebc')
}

function tag(c: Brush, x: number, y: number, text: string, color: string, w: number, size: number) {
  panel(c, x, y, w, size + 10, 7, glass, color, 1.4)
  print(c, text, x, y, size, color, w - 10)
}

function ground(f: Frame, p: Pilot, view: SkyRoute, hits: Mark[], finger: FlightTouch) {
  const {
      ctx: c,
      w,
      h,
      event: { data: d },
      time,
    } = f,
    { short, narrow, pad } = buttons(f)
  const aim = { x: gates[d.gate], z: approach }
  const remaining = Math.ceil(distance(p, aim))
  const target = view.project(f, aim, 5.91)
  const side = aim.x > p.x ? '→' : '←'
  const near = p.z < approach + 3 && Math.abs(aim.x - p.x) > 3.6
  const decoy = d.decoy > 0 && d.decoy > time
  const wait = Math.max(d.decoy, p.callAt) - Math.max(0, time)
  if (
    target &&
    !near &&
    target.y < h * 0.66 &&
    (short || narrow || target.y > 136 || Math.abs(target.x - w * 0.5) > 158)
  ) {
    const x = clamp(target.x, 34, w - 34)
    const y = clamp(target.y - 47, 65, h * 0.65)
    if (target.x > 18 && target.x < w - 18) pointer(c, x, y + 22, 7.4, PI, mint)
    tag(c, x, y, 'H' + (d.gate + 1) + '   ' + remaining + ' m', mint, short ? 64 : 73, short ? 13 : 16)
  }
  const xx = w * 0.5
  const width = Math.min(373, w - (narrow ? 2.5 * pad + 202 : short ? 223 : 329))
  if (width > 105) {
    const guide = near ? side + '   H' + (d.gate + 1) : 'REACH H' + (d.gate + 1)
    label(c, guide, xx, pad + 17, narrow || short ? 18 : 24, cream, width)
    if (!narrow && !short) label(c, 'Stay outside the orange beams', xx, pad + 43, 16, cream, width)
  }
  const title =
    p.stun > time
      ? 'Spotted! Back to the gate'
      : decoy
        ? 'Free cake! Crew away · ' + Math.ceil((d.decoy - time) / 1000) + 's'
        : p.exposure > 0
          ? 'Move out of the beam'
          : near
            ? 'Wrong hangar · ' + side + ' H' + (d.gate + 1)
            : 'Dodge the orange beams'
  const show = narrow || short || decoy || p.exposure > 0 || near || p.stun > time
  if (show) {
    const y = short ? h * 0.618 : narrow ? h * 0.673 : h * 0.703
    tag(
      c,
      xx,
      y,
      title,
      p.exposure > 0 || p.stun > time ? red : decoy ? mint : cream,
      Math.min(232, w * 0.63),
      short ? 15 : 17,
    )
    if (p.exposure > 0) {
      panel(c, xx, y + 19, 179, 5, 2, blackLine)
      panel(c, xx - 89.5 + p.exposure * 89.5, y + 19, 179 * p.exposure, 5, 2, red)
    }
  }
  if (f.touch) stick(f, finger)
  else {
    panel(c, pad + 102, h - 34, 201, 46, 11, glass, '#fef3')
    print(c, gameKeys.prompt('WASD    WALK'), pad + 102, h - 35, 19, cream, 173)
  }
  const bw = narrow ? 127 : short ? 143 : 196,
    bh = short ? 49 : 59
  const y = f.touch ? h - pad - bh * 0.5 - (narrow ? h * 0.112 : 7) : h - pad - bh * 0.5
  const action =
    wait > 0
      ? decoy
        ? 'DISTRACTED'
        : 'REFILL ' + Math.ceil(wait / 1000) + 's'
      : (f.touch ? '' : gameKeys.prompt('E   ')) + 'DISTRACT'
  prompt(c, hits, 'call', w - pad - bw * 0.5, y, bw, bh, action, wait > 0 ? glass : yellow, narrow ? 18 : 20)
}

const blackLine = '#061423'

function check(f: Frame, p: Pilot, hits: Mark[]) {
  const {
    ctx: c,
    w,
    h,
    event: { data: d },
    time: t,
  } = f
  const { short, narrow } = buttons(f)
  const W = Math.min(487, w - 23),
    H = Math.min(248, h * 0.727)
  const x = w * 0.5,
    y = h * (short ? 0.501 : 0.477)
  const top = y - H * 0.5
  const { value, target, tolerance, good } = combination(d, p, t)
  const cooldown = t < p.ready
  const signal = cooldown && p.misses > 0 && t - p.ready <= 0 && p.ready - t > 283
  panel(c, x, y + 4, W, H, 19, blackLine)
  panel(c, x, y, W, H, 19, '#0a2336f6', '#c4c9bb', 2)
  for (const s of [-1, 1])
    for (const k of [-1, 1]) dot(c, x + s * (W * 0.5 - 16), y + k * (H * 0.5 - 16), 3.8, '#98a29a', ink)
  const label =
    p.stun > t
      ? 'Alarm tripped!'
      : signal
        ? 'Too early or too late'
        : d.shared
          ? 'Crew pass unlocked'
          : ['Crew pass check', 'Best man? Approved!', 'Pilot? Close enough!'][p.stamps]
  print(
    c,
    label.toUpperCase(),
    x,
    top + H * 0.133,
    short ? 20 : 24,
    p.stun > t || signal ? red : cream,
    W - 56,
  )
  for (let k = 0; k < 3; k++) {
    const on = k < p.stamps
    panel(
      c,
      x + (k - 1) * W * 0.217,
      top + H * 0.266,
      W * 0.194,
      9,
      5,
      on ? mint : '#355568',
      k === p.stamps ? yellow : undefined,
    )
  }
  const left = x - W * 0.407,
    width = W * 0.814,
    cy = top + H * 0.471
  panel(c, x, cy, width + 12, 32, 7, '#05121f', '#839b9b')
  for (let k = 0; k <= 32; k++)
    line(c, '#476573', 1, left + (width * k) / 32, cy - 8, left + (width * k) / 32, cy + (k % 4 ? 0 : 7))
  panel(c, left + target * width, cy, tolerance * 2 * width, 26, 4, mint)
  const needle = left + width * value
  line(c, '#111827', 8, needle, cy - 19, needle, cy + 17)
  line(c, cooldown ? '#6593a0' : yellow, 4, needle, cy - 20, needle, cy + 18)
  pointer(c, needle, cy - 23, 6.1, PI, yellow)
  print(c, 'Stamp three times in the green zone', x, top + H * 0.638, short ? 15 : 17, fog, W - 26)
  const bw = Math.min(W * 0.742, 244)
  prompt(
    c,
    hits,
    'stamp',
    x,
    top + H * 0.821,
    bw,
    short ? 44 : 54,
    (f.touch ? '' : gameKeys.prompt('SPACE   ')) + 'STAMP',
    cooldown ? glass : good ? mint : yellow,
    narrow || short ? 17 : 22,
  )
}

function navigation(f: Frame, p: Pilot, view: SkyRoute, hits: Mark[], finger: FlightTouch) {
  const { ctx: c, w, h, time: t } = f,
    { narrow, short, pad, b, right, lower, radar: size } = buttons(f)
  const dest = padById(p.target)!,
    gap = distance(p, dest)
  const actual = nearestPad(p, p.target)
  const offset = delta(bearing(p, dest) - p.yaw)
  const flying = p.mode === 'fly'
  const ready = flying && actual && p.y <= 96 && Math.abs(p.speed) <= approachSpeed
  const onDeck = p.mode === 'settle'
  const closing = onDeck && t - p.at < touchdown * 0.41
  const ideal = view.project(f, dest, 12)
  // A bearing arrow remains in the glass if the heliport is behind the pilot.
  if (flying && gap > range + 5) {
    const edge = clamp(w * 0.083, 31, 93)
    const x = ideal ? clamp(ideal.x, edge, w - edge) : offset > 0 ? w - edge : edge
    const y = ideal ? clamp(ideal.y, h * 0.256, h * 0.624) : h * 0.433
    if (ideal && Math.abs(ideal.x - x) < 4) {
      const width = short ? 22 : narrow ? 26 : 31
      dot(c, x, y, width * 0.644, '#06333596', mint, 2.8)
      print(c, 'H', x, y, width * 0.884, cream)
      pointer(c, x, y + width * 0.99, width * 0.231, PI, mint)
    } else pointer(c, x, y, 18, offset > 0 ? PI / 2 : -PI / 2, mint)
  }
  let danger = Infinity
  for (const threat of gusts(t)) {
    const g = distance(p, threat)
    if (g < 119 && Math.abs(p.y - threat.y) < 32 && (g < 25 || Math.cos(bearing(p, threat) - p.yaw) > 0.792))
      danger = Math.min(g, danger)
  }
  const labelWidth = Math.min(316, w - 2 * (Math.max(size, 104) + pad + 2))
  const navW = Math.max(115, labelWidth)
  const y0 = pad + (short ? 19 : 26)
  panel(c, w * 0.5, y0, navW, short ? 43 : 55, 11, glass, '#9ae6d077')
  print(
    c,
    dest.name.toUpperCase(),
    w * 0.5,
    y0 - (short ? 8 : 11),
    short || narrow ? 14 : 18,
    cream,
    navW - 13,
  )
  const heading = Math.round(((p.yaw * 180) / PI + 360) % 360)
  const distLabel = gap > 1000 ? (gap / 1000).toFixed(1) + ' km' : Math.round(gap) + ' m'
  const assist = Math.abs(offset) > 0.139 && flying && gap > range
  const how = p.align
    ? 'Turning'
    : assist
      ? f.touch
        ? 'Tap to turn'
        : gameKeys.prompt('R   Turn')
      : String(heading).padStart(3, '0') + '°'
  print(
    c,
    distLabel + '   ·   ' + how,
    w * 0.5,
    y0 + (short ? 9 : 11),
    short || narrow ? 13 : 16,
    mint,
    navW - 8,
  )
  hits.push({ id: 'align', x: w * 0.5, y: y0, w: navW, h: Math.max(44, short ? 44 : 55) })
  const { unit, y } = cockpitLayout(w, h, f.touch)
  const scale = clamp(unit * 0.415, 12, 19)
  print(
    c,
    String(Math.round(Math.abs(p.speed) * 3.6)),
    w * 0.5,
    y - unit * 0.321,
    scale,
    yellow,
    unit * 0.859,
  )
  print(
    c,
    'KM/H',
    w * 0.5,
    y - unit * 0.049,
    Math.max(8, Math.min(scale * 0.83, unit * 0.236)),
    cream,
    unit * 0.826,
  )
  print(c, Math.round(p.y) + 'm', w * 0.5, y + unit * 0.334, scale, mint, unit * 0.807)
  const horizontal = w * 0.5
  const statusY = h * (short ? 0.651 : narrow ? 0.594 : 0.663)
  let note = '',
    tint = cream
  if (p.mode === 'lift') {
    note = t - p.at < 1115 ? 'Clearance granted · rotors on' : 'Lifting off · aim for the H'
    tint = mint
  } else if (onDeck) {
    note = 'Landing at ' + dest.name
    tint = mint
  } else if (p.stun > t) {
    note = 'Balloon strike · controls recovering'
    tint = red
  } else if (ready) {
    note = (f.touch ? 'Tap LAND' : gameKeys.prompt('Space to land')) + ' · ' + actual!.name
    tint = mint
  } else if (Math.min(p.x - bounds.west, bounds.east - p.x, p.z - bounds.north, bounds.south - p.z) < 3) {
    note = f.touch ? 'City limit · tap destination to turn' : gameKeys.prompt('City limit · press R to turn back')
    tint = yellow
  } else if (gap <= range && actual && Math.abs(p.speed) > approachSpeed) {
    note = 'Release to slow down and land'
    tint = yellow
  } else if (actual && p.y > 96 && (gap <= range || Math.abs(p.speed) < approachSpeed)) {
    note = 'Descend below 96 m'
  } else if (p.bagAt + 1360 > t) {
    note = 'Wedding luggage recovered!'
    tint = yellow
  } else if (danger < 105) {
    note = 'Balloon ahead · climb or turn'
    tint = red
  } else if (p.y <= roof + 0.25 && finger.down) {
    note = 'Aim for a street marker to land'
  } else if (t - p.at < 5440 && flying) {
    note = f.touch ? 'Push stick up · release to hover' : 'W to fly · release to hover'
  } else if (gap < 135 && Math.abs(p.speed) > approachSpeed) {
    note = 'Ease off the throttle'
    tint = yellow
  } else if (flying && t - p.at < 8710) {
    note = 'Collect gold bags · avoid balloons'
    tint = yellow
  }
  if (note)
    tag(
      c,
      horizontal,
      statusY,
      note,
      tint,
      Math.min(307, w * (short ? 0.438 : narrow ? 0.79 : 0.473)),
      short ? 15 : 17,
    )
  if (f.touch) {
    stick(f, finger)
    const Y = lower - b - 11
    prompt(
      c,
      hits,
      'up',
      right,
      Y,
      b + 5,
      b,
      closing ? 'ABORT' : '↑ UP',
      finger.up ? yellow : glass,
      short ? 15 : 17,
    )
    prompt(
      c,
      hits,
      'down',
      right,
      lower,
      b + 5,
      b,
      ready || onDeck ? 'LAND' : '↓ DN',
      ready ? mint : finger.down ? yellow : glass,
      short ? 15 : 17,
    )
  } else {
    const labelSize = short ? 14 : 17
    label(c, gameKeys.prompt('W S   FLY     /     A / D   TURN'), w * 0.123, h - 29, labelSize, cream, w * 0.218)
    const down = ready ? gameKeys.prompt('SPACE   LAND') : gameKeys.prompt('SPACE   DOWN')
    label(
      c,
      closing ? gameKeys.prompt('E   GO AROUND') : gameKeys.prompt('E   UP     /     ') + down,
      w * 0.877,
      h - 29,
      labelSize,
      ready ? mint : cream,
      w * 0.227,
    )
  }
}

export function overlay(f: Frame, p: Pilot, view: SkyRoute, finger: FlightTouch, map: number) {
  const hits: Mark[] = [],
    { ctx: c, w, h, time: t } = f,
    d = f.event.data
  c.lineCap = 'round'
  c.lineJoin = 'round'
  if (map >= 0) {
    chart(f, p, hits, map)
    return hits
  }
  if (p.mode === 'caught' || p.mode === 'landed') {
    const success = p.mode === 'landed',
      award = landing(d, view.who)
    const headline = success ? 'TOUCHDOWN' : p.alarms >= 3 ? 'BUSTED' : 'TIME’S UP'
    const y = h * (success ? (h < 455 ? 0.531 : 0.618) : 0.441),
      W = Math.min(w - 27, 384)
    panel(c, w * 0.5, y, W, 136, 16, glass, success ? mint : red, 2)
    print(c, headline, w * 0.5, y - 37, 34, success ? mint : red, W - 15)
    print(
      c,
      success ? padById(p.ground)?.name || 'Safe landing' : 'Back to the terminal',
      w * 0.5,
      y,
      22,
      cream,
      W - 10,
    )
    if (award) {
      const record = f.s.world?.city?.scores?.[47]?.[view.who]
      const payout = record?.awarded ? (!record.perfect && flightScore(p) >= 90 ? 8 : 0) : award.cash
      const reward = success ? flightScore(p) + '/100' + (payout ? '   ·   $' + payout : '') + '   ·   ' : ''
      print(c, reward + '+' + award.sus + ' suspicion', w * 0.5, y + 36, 17, yellow, W - 18)
    }
    return hits
  }
  const yard = p.mode === 'yard'
  const warning = t < p.stun || p.exposure > 0.018
  if (warning) {
    const g = c.createRadialGradient(w * 0.5, h * 0.5, h * 0.046, w * 0.5, h * 0.5, Math.max(w, h) * 0.592)
    g.addColorStop(0, '#c13e2b00')
    g.addColorStop(1, '#ff341976')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
  }
  if (yard) ground(f, p, view, hits, finger)
  else if (p.mode === 'check') check(f, p, hits)
  else navigation(f, p, view, hits, finger)
  if (p.mode !== 'check') radar(f, p, hits, yard)
  alarm(f, p)
  if (view.who !== f.me) {
    hits.length = 0
    prompt(
      c,
      hits,
      'watch',
      w * 0.5,
      h - 30,
      Math.min(296, w - 13),
      46,
      'WATCHING ' + names[view.who].toUpperCase() + '    ›',
      glass,
    )
  }
  return hits
}
