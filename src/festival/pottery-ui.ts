import { names } from '../../shared/data'
import {
  centres,
  leaders,
  onCentre,
  pressTime,
  shapeWindow,
  stampWindow,
  stampAt,
  type Potter,
  type PotteryState,
  type Profile,
} from '../../shared/festival/pottery'
import type { ViewFrame } from './view'
import { depth, horizon, type Framing } from './pottery-art'
import { bands, radius, widthAt, type Recipe } from './pottery-models'

type Frame = ViewFrame<PotteryState>
type Canvas = CanvasRenderingContext2D
const { min, max, cos, sin, PI, abs } = Math
const tau = PI * 2
const ink = '#102539',
  cream = '#fff2d6',
  brass = '#ffc941',
  bright = '#5bf5d1',
  coral = '#ff795e'
const clamp = (v: number, a: number, b: number) => min(b, max(a, v))
export interface Layout extends Framing {
  margin: number
  wide: boolean
  small: boolean
  top: number
  bar: { x: number; y: number; w: number; h: number; button: number; track: number }
}
export function layout(w: number, h: number): Layout {
  const wide = w >= 510 && w / h > 1.13
  const small = wide ? h < 410 : w < 352 || h < 550
  const margin = clamp(0.018 * min(w, h), 6, 20)
  const r = wide ? min(0.139 * h, 0.083 * w) : min(0.072 * h, 0.115 * w, 66)
  const sample = { x: wide ? margin + w * 0.095 : margin + r, y: margin + r + 3, r }
  const top = wide ? margin + clamp(h * 0.067, 24, 48) : sample.y + r + margin
  const ranks = wide ? 0 : clamp(h * 0.096, 55, 88)
  const width = wide ? clamp(w * 0.481, min(304, w - 14), 655) : min(w - 2 * margin, 620)
  const height = wide ? clamp(h * 0.135, 57, 101) : clamp(h * 0.138, 72, 105)
  const button = clamp(width * 0.167, 54, 98)
  const bar = {
    x: (w - width) * 0.5,
    y: h - ranks - height - margin - 5,
    w: width,
    h: height,
    button,
    track: width - 2 * button - 42,
  }
  const space = bar.y + 10 - top
  const scale = max(1, min(w / (wide ? 4.27 : 3.44), space / 3.817))
  const base = top + 0.5 * space + 0.966 * scale
  return { w, h, cx: w * 0.5, base, scale, sample, margin, wide, small, top, bar }
}

function box(
  c: Canvas,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  outline = '',
  line = 2,
) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fillStyle = fill
  c.fill()
  if (outline) {
    c.lineWidth = line
    c.strokeStyle = outline
    c.stroke()
  }
}
function disc(c: Canvas, x: number, y: number, r: number, fill: string, outline = '', line = 2) {
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fillStyle = fill
  c.fill()
  if (outline) {
    c.lineWidth = line
    c.strokeStyle = outline
    c.stroke()
  }
}
function label(
  c: Canvas,
  v: string,
  x: number,
  y: number,
  size: number,
  fill: string,
  width: number,
  body = false,
) {
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = fill
  c.font = '900 ' + size + 'px "' + (body ? 'Nunito Sans' : 'Barlow Condensed') + '",sans-serif'
  c.fillText(v, x, y, width)
}
function star(c: Canvas, x: number, y: number, r: number, fill: string) {
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.474 : r,
      a = (i * PI) / 5
    c.lineTo(x + rad * sin(a), y - rad * cos(a))
  }
  c.closePath()
  c.fillStyle = fill
  c.fill()
}
function caption(
  c: Canvas,
  x: number,
  y: number,
  width: number,
  h: number,
  text: string,
  fill: string,
  color: string,
) {
  c.save()
  c.translate(x, y)
  c.rotate(-0.035)
  box(c, -width * 0.5, -h * 0.5 + 3, width, h, 7, ink)
  box(c, -width * 0.5, -h * 0.5, width, h, 7, fill, ink, 2)
  label(c, text, 0, 0, h * 0.681, color, width - 14)
  c.restore()
}
function recipe(c: Canvas, p: Potter, l: Layout, q: Recipe) {
  const { sample, wide, small, w, h, margin, cx } = l
  const { x, y, r } = sample
  disc(c, x, y, r, '#0000', ink, small ? 3 : 5)
  disc(c, x, y, r * 0.946, '#0000', '#c98a48', 1.25)
  const edge = x + r + margin,
    room = w - edge - margin
  const center = wide ? x : edge + 0.5 * room
  const width = wide ? w * 0.185 : room - 10
  const height = wide ? clamp(h * 0.065, 26, 48) : min(r * 0.797, 53)
  const labelY = wide ? y + r - height * 0.13 : y - r * 0.426
  caption(c, center, labelY, min(width, 248), height, q.name.toUpperCase(), brass, ink)
  const topCenter = wide ? cx : center
  const row = wide ? margin + min(23, 0.039 * h) : y + r * 0.482
  const spread = wide ? min(0.468 * w, 459) : min(room, 440)
  const cell = spread / 4
  const stepHeight = wide ? clamp(h * 0.053, 23, 39) : min(37, r * 0.812)
  const base = topCenter - 0.5 * spread
  box(c, base, row - stepHeight * 0.5, spread, stepHeight, stepHeight * 0.36, '#0d2335ef', ink, 1.8)
  for (let k = 0; k < 4; k++) {
    const pos = base + cell * (k + 0.5)
    const chosen = k === p.band
    if (chosen)
      box(
        c,
        pos - cell * 0.5 + 1,
        row - stepHeight * 0.5 + 1,
        cell - 2,
        stepHeight - 2,
        stepHeight * 0.306,
        bright,
      )
    if (k < p.band) {
      if (k < 3 && p.exact & (1 << k))
        star(c, pos - cell * 0.351, row, min(stepHeight * 0.22, cell * 0.091), brass)
      else disc(c, pos - cell * 0.32, row, 2.7, bright)
    }
    const name = ['FOOT', 'BELLY', 'RIM', 'STAMP'][k]
    label(
      c,
      name,
      pos + (k < p.band ? 0.066 * cell : 0),
      row,
      clamp(stepHeight * 0.605, 11, 21),
      chosen ? ink : k < p.band ? bright : cream,
      cell * (k < p.band ? 0.63 : 0.84),
    )
  }
}
function standings(f: Frame, l: Layout, order: number[], slots: number[]) {
  const {
    ctx: c,
    me,
    event: { data: d },
  } = f
  const { w, h, wide, margin, small, bar } = l
  if (!wide) {
    const size = clamp((h - bar.y - bar.h - 9) * 0.32, 14, min(w / 15, 24))
    const maxW = min(w - margin * 2, 420),
      cell = maxW / order.length
    const y = bar.y + bar.h + (h - bar.y - bar.h) * 0.49
    const x = 0.5 * (w - maxW)
    box(c, x, y - size - 6, maxW, 2 * size + 14, 2 * size, '#0f2739dd', ink, 1.4)
    order.forEach((i) => {
      const mid = x + cell * (slots[i] + 0.5) - 4
      const p = d.crew[i],
        you = i === me
      if (you) disc(c, mid, y, size + 3.5, brass)
      f.face(i, mid, y, size)
      const b = max(10, size * 0.58)
      disc(c, mid + size * 0.76, y + size * 0.619, b, you ? brass : cream, ink, 1.7)
      label(c, String(p.made), mid + size * 0.76, y + size * 0.63, b * 1.31, ink, b * 1.62)
      if (you) {
        box(c, mid - 14, y - size - 8, 28, 13, 4, brass, ink, 1.2)
        label(c, 'YOU', mid, y - size - 1, 11, ink, 23)
      }
    })
    return
  }
  const row = min((h - 2 * margin - 28) / 6, clamp(h * 0.073, 30, 57))
  const width = min(0.207 * w, 199)
  const start = w - width - margin,
    top = margin
  const header = clamp(row * 0.59, 17, 31)
  box(c, start, top, width, row * order.length + header + 5, 13, '#0b2136e8', ink, 2)
  label(c, 'CREW', start + 0.288 * width, top + header * 0.504, min(header * 0.655, 16), cream, width * 0.438)
  label(c, 'POTS', start + 0.71 * width, top + header * 0.504, min(header * 0.655, 16), cream, width * 0.212)
  star(c, start + 0.892 * width, top + header * 0.515, header * 0.316, brass)
  order.forEach((i) => {
    const p = d.crew[i],
      you = i === me,
      y = top + header + row * (slots[i] + 0.5)
    const size = min(0.385 * row, width * 0.117)
    if (you) box(c, start + 3, y - row * 0.47, width - 6, row * 0.93, 8, brass)
    f.face(i, start + size + 5, y, size)
    const nameStart = start + size * 2 + 9
    const labelW = start + width * 0.583 - nameStart
    label(
      c,
      you ? 'YOU' : names[i].toUpperCase(),
      nameStart + labelW * 0.5,
      y,
      small ? 15 : 19,
      you ? ink : cream,
      labelW,
    )
    label(
      c,
      String(p.made),
      start + width * 0.705,
      y,
      min(row * 0.725, 26),
      you ? ink : bright,
      width * 0.164,
    )
    label(c, String(p.stars), start + width * 0.89, y, min(row * 0.59, 22), you ? ink : brass, width * 0.151)
  })
}
function guide(c: Canvas, l: Layout, q: Recipe, p: Potter, shape: Profile, time: number, reduced: boolean) {
  const { base, cx, scale } = l,
    k = p.band
  const tick = reduced ? 0 : time * 0.0043
  const y = base - bands[k] * q.height * scale * horizon
  const target = radius(q.shape[k]) * scale
  const current = radius(shape[k]) * scale
  const size = clamp(scale * 0.085, 9, 15)
  c.save()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  for (const d of [-1, 1]) {
    c.beginPath()
    for (let j = 0; j <= 46; j++) {
      const v = 0.032 + (0.934 * j) / 46
      c.lineTo(cx + d * scale * widthAt(q.shape, v), base - scale * q.height * v * horizon)
    }
    c.setLineDash([5, 7])
    c.strokeStyle = '#13273e9c'
    c.lineWidth = 4
    c.stroke()
    c.strokeStyle = cream
    c.lineWidth = 2
    c.stroke()
    c.setLineDash([])
  }
  c.beginPath()
  c.ellipse(cx, y, current, current * depth, 0, 0, PI)
  c.strokeStyle = ink
  c.lineWidth = 6
  c.stroke()
  c.lineWidth = 3
  c.strokeStyle = p.hold ? bright : brass
  c.stroke()
  for (const d of [-1, 1]) {
    const dest = cx + d * target
    const start = cx + d * current
    const dist = dest - start,
      sign = Math.sign(dist)
    if (abs(dist) > size + 9) {
      const shift = sign * (4 + 1.6 * sin(tick))
      c.beginPath()
      c.moveTo(start, y)
      c.lineTo(dest - sign * size, y)
      c.moveTo(start + shift, y - 5)
      c.lineTo(start + shift + sign * 6, y)
      c.lineTo(start + shift, y + 5)
      c.lineWidth = 5
      c.strokeStyle = ink
      c.stroke()
      c.strokeStyle = brass
      c.lineWidth = 2.1
      c.stroke()
    }
    const pulse = 0.5 + 0.5 * sin(tick * 1.7)
    disc(c, dest, y, size + 3 + pulse * 4, '#59ffe13a', '#62efdcaa', 1.6)
    disc(c, dest, y, size, bright, ink, 2.4)
    disc(c, dest, y, size * 0.46, ink)
    if (p.hold > 0) {
      c.strokeStyle = brass
      c.lineWidth = 4
      c.beginPath()
      c.arc(dest, y, size + 3, -PI / 2, -PI / 2 + (tau * p.hold) / pressTime)
      c.stroke()
    }
  }
  c.restore()
}
function arrow(c: Canvas, x: number, y: number, dir: number, color: string, w: number, h: number) {
  c.save()
  c.translate(x, y)
  c.scale((dir * w) / 30, h / 22)
  c.beginPath()
  c.moveTo(-13, 0)
  c.lineTo(12, 0)
  c.moveTo(3, -9)
  c.lineTo(12, 0)
  c.lineTo(3, 9)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.lineWidth = 4.2
  c.strokeStyle = color
  c.stroke()
  c.restore()
}
function gauge(
  c: Canvas,
  cx: number,
  y: number,
  w: number,
  h: number,
  target: number,
  margin: number,
  cursor: number,
  stamp: boolean,
  marker?: number,
) {
  const x = cx - 0.5 * w
  const goal = x + target * w
  const pointer = x + cursor * w
  const band = w * margin
  box(c, x, y - h * 0.5, w, h, h * 0.48, '#091929', '#a7b9b6', 1.2)
  for (let i = 1; i < 20; i++) {
    c.fillStyle = '#8e9e9c'
    const len = i % 5 === 0 ? h * 0.64 : h * 0.33
    c.fillRect(x + (w * i) / 20, y - len / 2, 1, len)
  }
  box(
    c,
    max(x, goal - band),
    y - h * 0.5,
    min(w, goal + band - x, 2 * band, x + w - goal + band),
    h,
    3,
    stamp ? brass : bright,
  )
  if (stamp) {
    box(c, goal - band * 0.52, y - h * 0.5, band * 1.04, h, 3, '#fff2ab')
    star(c, goal, y, h * 0.46, ink)
  } else box(c, goal - band * 0.31, y - h * 0.5, band * 0.62, h, 2, brass)
  if (marker !== undefined) disc(c, x + w * marker, y, 5, ink, cream, 1.3)
  const fill = abs(target - cursor) <= margin ? cream : stamp ? coral : brass
  box(c, pointer - 4.6, y - h * 0.5 - 5, 9.2, h + 10, 5, fill, ink, 2.1)
}
function control(f: Frame, l: Layout, p: Potter, q: Recipe, shape: Profile, buttons: number, drag?: number) {
  const { ctx: c, time, touch } = f,
    { bar: b, cx, small } = l
  const { x, y, w, h, track, button } = b
  box(c, x, y + 4, w, h, 17, ink)
  box(c, x, y, w, h, 17, '#112f43', ink, 2)
  const stamp = p.band === 3,
    done = p.band === 4
  if (f.me < 0 || p.locked || done) {
    const title =
      f.me < 0 ? 'WATCHING THE LEADER' : p.locked ? 'HANDS FULL' : p.star ? 'GOLD STAR!' : '+1 POT'
    const hint =
      f.me < 0
        ? q.name
        : p.locked
          ? 'The wheel is waiting'
          : centres(p) + '/3 centred  ·  ' + p.quality + ' craft pts'
    label(c, title, cx, y + h * 0.329, h * 0.392, brass, w - 20)
    label(c, hint, cx, y + h * 0.733, min(19, h * 0.261), cream, w - 18, true)
    return
  }
  if (stamp) {
    const v = stampAt(p, time),
      tolerance = stampWindow(p)
    const inside = abs(v) <= tolerance,
      bad = time - p.miss < 416
    const pressW = min(w * 0.318, 154)
    const middle = cx - pressW * 0.5
    label(
      c,
      bad
        ? 'MISSED · TRY AGAIN'
        : q.stamp.toUpperCase() + (centres(p) > 1 ? '  ·  WIDER TARGET' : '  ·  AIM FOR GOLD'),
      middle,
      y + h * 0.3,
      clamp(0.271 * h, 13, 23),
      bad ? coral : cream,
      w - pressW - 25,
    )
    gauge(
      c,
      middle,
      y + h * 0.678,
      w - pressW - 43,
      max(10, h * 0.235),
      0.5,
      tolerance * 0.5,
      0.5 + v * 0.5,
      true,
    )
    box(c, x + w - pressW, y + 6, pressW - 6, h - 12, 12, inside ? brass : bad ? coral : cream, ink, 2)
    label(
      c,
      inside ? 'NOW!' : 'STAMP',
      x + w - pressW * 0.5 - 3,
      y + h * 0.376,
      min(0.35 * h, 32),
      ink,
      pressW - 17,
    )
    label(
      c,
      touch ? 'Tap' : 'Space',
      x + w - pressW * 0.5 - 3,
      y + h * 0.715,
      min(0.22 * h, 17),
      ink,
      pressW - 18,
      true,
    )
    return
  }
  const target = q.shape[p.band],
    value = shape[p.band]
  const direction = target > value ? 1 : -1
  const inBand = p.hold > 0
  const centred = inBand && onCentre(p, abs(p.r[p.band] - target))
  const hint = centred ? 'CENTRED!' : inBand ? 'HOLD STEADY' : direction === 1 ? 'PULL OUT' : 'PINCH IN'
  const side = clamp(h * 0.075, 5, 8)
  const size = h - side * 2
  for (const d of [-1, 1]) {
    const active = buttons === d
    const color = direction === d && !inBand ? brass : cream
    const left = d < 0 ? x + side : x + w - button
    const width = button - side
    const center = left + 0.5 * width
    box(
      c,
      left,
      y + side + (active ? 3 : 0),
      width,
      size - (active ? 3 : 0),
      10,
      active ? bright : color,
      ink,
    )
    arrow(
      c,
      center,
      y + h * 0.401 + (active ? 2 : 0),
      d,
      ink,
      min(width * 0.426, h * 0.392),
      min(width * 0.283, h * 0.233),
    )
    label(
      c,
      touch ? (d < 0 ? 'Narrow' : 'Widen') : d < 0 ? 'A' : 'D',
      center,
      y + h * 0.712,
      min(17, h * 0.21),
      ink,
      width - 5,
      true,
    )
  }
  const brief = h < 69
  label(
    c,
    hint,
    cx,
    y + h * (brief ? 0.284 : 0.245),
    clamp(h * 0.291, 15, 25),
    centred ? brass : inBand ? bright : cream,
    w - 2 * button - 8,
  )
  gauge(
    c,
    cx,
    y + h * (brief ? 0.671 : 0.526),
    track,
    clamp(h * 0.165, 10, 18),
    target * 0.01,
    shapeWindow(p) * 0.01,
    value * 0.01,
    false,
    drag === undefined ? undefined : drag * 0.01,
  )
  if (!brief)
    label(
      c,
      centres(p)
        ? 'Centred ×' + centres(p) + '  ·  Faster wheel'
        : p.band === 0 && !p.velocity && !p.hold
          ? small
            ? 'Drag or hold arrows'
            : 'Drag clay or hold an arrow'
          : 'Aim for the gold centre',
      cx,
      y + h * 0.829,
      clamp(h * 0.173, 12, 16),
      cream,
      w - 2 * button - 10,
      true,
    )
}

function flecks(c: Canvas, l: Layout, q: Recipe, p: Potter, t: number) {
  const age = t - p.at,
    done = p.band === 4
  if (p.band === 0 || age < 0 || age > (done ? 1120 : 440)) return
  const u = age / (done ? 1120 : 440),
    scale = l.scale
  const y = l.base - scale * (done ? 1.5 : bands[p.band - 1] * q.height * horizon)
  const r = done ? 0.56 : radius(q.shape[p.band - 1])
  c.save()
  c.globalAlpha = 1 - u * u
  for (let j = 0; j < (done ? 40 : 14); j++) {
    const a = j % 2 === 0 ? 1 : -1,
      dx = sin(j * 74),
      dy = cos(j * 313)
    const x = l.cx + a * scale * (r + u * (done ? 1.06 + dx : 0.491 + 0.4 * dx))
    const h = y + scale * ((done ? 3.47 : 1.07) * u * u - u * (1.394 + dy) * (done ? 1.78 : 0.463))
    if (done)
      star(c, x, h, clamp(scale * 0.058, 4.2, 11) * (1 - 0.4 * u), [bright, cream, coral, brass][j % 4])
    else disc(c, x, h, clamp(scale * 0.026, 2, 6) * (1 - u * 0.4), j % 2 ? cream : bright)
  }
  c.restore()
}
export function ranking(f: Frame) {
  return leaders(
    f.event.data,
    f.s.players.flatMap((p, i) => (p.passed || p.caught ? [] : [i])),
  )
}
export function paint(
  f: Frame,
  l: Layout,
  p: Potter,
  q: Recipe,
  shape: Profile,
  order: number[],
  slots: number[],
  buttons: number,
  drag?: number,
) {
  const { ctx: c, reduced, time } = f
  if (p.band < 3 && (reduced || p.band > 0 || !p.made || time - p.at > 131))
    guide(c, l, q, p, shape, time, reduced)
  if (!reduced) flecks(c, l, q, p, time)
  recipe(c, p, l, q)
  if (order.length) standings(f, l, order, slots)
  control(f, l, p, q, shape, buttons, drag)
}
