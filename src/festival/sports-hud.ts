import type { Frame } from './sports-art'
import {
  bonusDoubles,
  goals,
  goldHeight,
  clamp,
  raw,
  sample,
  type Round,
} from '../../shared/festival/sports-rules'
import { climbGuide } from './climb-guide'

export type Brush = CanvasRenderingContext2D
export const dark = '#102437',
  deep = '#102437ed',
  cream = '#fff7de',
  gold = '#ffce45',
  aqua = '#5cf0c9',
  warn = '#ff826b'
const { max, min, cos, sin, PI } = Math
export function layout(f: Pick<Frame, 'w' | 'h'>) {
  const { w, h } = f
  const flat = h < 392
  const narrow = w < 490
  const gap = clamp(0.023 * min(w, h), 6, 19)
  const head = flat ? 34 : narrow ? 44 : 51
  const button = flat ? 46 : clamp(h * 0.092, 52, 72)
  return { w, h, flat, narrow, gap, head, button, base: h - gap - button * 0.5, top: gap + head }
}
export function panel(c: Brush, x: number, y: number, w: number, h: number, col = deep, r = 12, border = '') {
  c.beginPath()
  c.roundRect(x - w / 2, y - h / 2, w, h, min(r, h * 0.5))
  c.fillStyle = col
  c.fill()
  if (border) {
    c.lineWidth = 2
    c.strokeStyle = border
    c.stroke()
  }
}
export function text(
  c: Brush,
  msg: string,
  x: number,
  y: number,
  width: number,
  size: number,
  color = cream,
  sans = false,
) {
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '900 ' + size + 'px "' + (sans ? 'Nunito Sans' : 'Barlow Condensed') + '",sans-serif'
  c.fillStyle = color
  c.fillText(msg, x, y - 0.015 * size, max(1, width))
}
export function badge(
  c: Brush,
  msg: string,
  x: number,
  y: number,
  w: number,
  h: number,
  col = deep,
  fg = cream,
) {
  panel(c, x, y, w, h, col, h * 0.5)
  text(c, msg, x, y, w - 13, h * 0.57, fg, true)
}
export function action(
  c: Brush,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  sub: string,
  color = gold,
  pressed = false,
) {
  const edge = pressed ? 1 : 4
  const fill = color === deep || color === dark
  panel(c, x, y + edge, w, h, dark, 14)
  panel(c, x, y, w, h, color, 14, dark)
  text(c, title, x, y - h * 0.135, w - 14, h * 0.422, fill ? cream : dark)
  text(c, sub, x, y + h * 0.224, w - 15, h * 0.227, fill ? aqua : dark, true)
}
export function loading(c: Brush, x: number, y: number, w: number, h: number, value: number, color = aqua) {
  panel(c, x, y, w, h, '#ffffff33', h / 2)
  const b = w * clamp(value)
  if (b > 0.5) panel(c, x - (w - b) / 2, y, b, h, color, h / 2)
}
export function timing(
  c: Brush,
  x: number,
  y: number,
  w: number,
  value: number,
  start: number,
  end: number,
  ok: boolean,
  centre = 0,
) {
  panel(c, x, y, w, 20, dark, 8)
  const draw = w - 8
  panel(c, x, y, draw, 11, '#546d77', 5)
  panel(c, x + draw * ((start + end) / 2 - 0.5), y, draw * (end - start), 12, aqua, 4)
  if (centre > 0)
    panel(c, x + draw * ((start + end) / 2 - 0.5), y, draw * (end - start) * centre, 12, gold, 3)
  for (const a of [start, end]) panel(c, x + draw * (a - 0.5), y, 1.5, 14, cream, 1)
  panel(c, x + draw * (clamp(value) - 0.5), y, 8, 28, ok ? cream : gold, 3, dark)
}
export function sparkle(c: Brush, x: number, y: number, t: number, r: number, maxAge = 690) {
  if (t < 0 || t > maxAge) return
  c.save()
  const u = t / maxAge
  c.globalAlpha = 1 - u * u
  for (let i = 0; i < 21; i++) {
    const a = i * 2.38,
      b = (0.32 + sample(285, i) * 0.7) * r * u
    c.save()
    c.translate(x + cos(a) * b, y + sin(a) * b + r * u * (u - 0.6) * 0.62)
    c.rotate(a + u * 7.5)
    c.fillStyle = [gold, aqua, cream, warn][i % 4]
    c.fillRect(-2, -5, 4, 10)
    c.restore()
  }
  c.restore()
}

export function score(f: Frame, p: Round, index: number) {
  const { w, h, gap, head, narrow, flat } = layout(f)
  const d = f.event.data
  const right = w - gap
  const amount = raw(p),
    goal = goals[p.game]
  const small = flat || narrow
  const width = min(flat ? 155 : small ? 196 : 243, 0.52 * right)
  const y = gap + head * 0.5,
    x = gap + width * 0.5,
    r = head * 0.325
  const guide = climbGuide(p)
  panel(f.ctx, x, y, width, head, deep)
  f.face(index, gap + head * 0.48, y, r)
  const cx = x + head * 0.195,
    sw = width - head * 0.99 - 11
  const pass = amount >= goal
  const fill = amount >= goldHeight ? gold : pass ? aqua : cream
  text(f.ctx, guide.label, cx, y - 0.094 * head, sw, head * 0.48, fill)
  loading(f.ctx, cx, y + head * 0.267, sw, 0.088 * head, amount / guide.goal, pass ? fill : gold)
  const peers = d.players.flatMap((_, i) => (i !== index && d.mask & (1 << i) ? [i] : []))
  if (peers.length) {
    const span = min(flat ? 32 : 53, (right - gap * 2 - width) / peers.length)
    const size = span * peers.length
    panel(f.ctx, right - size / 2, y, size, head, deep)
    for (const [j, i] of peers.entries()) {
      const x = right - size + (j + 0.5) * span
      const other = d.players[i]
      const n = raw(other)
      f.face(i, x, y - head * 0.116, min(head * 0.228, span * 0.345))
      text(
        f.ctx,
        String(n / 2),
        x,
        y + head * 0.264,
        span - 3,
        min(15, max(10, head * 0.293)),
        n >= goal ? aqua : cream,
        true,
      )
    }
  } else {
    const n = p.doubles ?? 0
    const width2 = min(right - gap * 2 - width, head * 3.74)
    const x2 = right - width2 / 2
    panel(f.ctx, x2, y, width2, head, deep)
    text(
      f.ctx,
      min(bonusDoubles, n) + '/' + bonusDoubles + ' DOUBLES',
      x2,
      y - 0.15 * head,
      width2 - 16,
      head * 0.424,
      n >= bonusDoubles ? gold : cream,
    )
    text(
      f.ctx,
      '+' + min(bonusDoubles, n) + ' at summit',
      x2,
      y + 0.23 * head,
      width2 - 12,
      max(10, head * 0.277),
      aqua,
      true,
    )
  }
  if (f.me < 0) badge(f.ctx, 'Watching', w * 0.5, h * 0.78, 112, 23)
}
