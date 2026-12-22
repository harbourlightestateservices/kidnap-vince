import { makeFlick, moveFlick, readFlick, type Stroke } from '../../shared/festival/flick'
import { cap } from '../../shared/festival/park-layout'
import type { TouchPoint } from './view'
import { panel, text, cream, aqua, gold, deep, dark, type Brush } from './sports-hud'

export interface Wheel {
  x: number
  y: number
  r: number
}
export const within = (p: { x: number; y: number }, o: Wheel, slop = 0) =>
  Math.hypot(p.x - o.x, p.y - o.y) <= o.r + slop
export class FlickPad {
  finger = -1
  state = makeFlick()
  path: number[] = []
  private x = 0
  private y = 0
  private r = 0
  start(p: TouchPoint, base: Wheel) {
    if (this.finger !== -1) return
    this.finger = p.id
    this.path = []
    this.state = makeFlick()
    this.r = base.r * 0.76
    const fixed = within(p, base, 8)
    this.x = fixed ? base.x : p.x
    this.y = fixed ? base.y : p.y
    this.track(p)
  }
  track(p: TouchPoint) {
    if (p.id !== this.finger) return
    moveFlick(this.state, (p.x - this.x) / this.r, (p.y - this.y) / this.r)
    this.path.push(this.state.x, this.state.y)
    if (this.path.length > 56) this.path.splice(0, 2)
  }
  done() {
    this.finger = -1
    this.path = []
  }
  get key(): Stroke {
    return readFlick(this.state)
  }
  get nose() {
    return this.state.tail === -1
  }
}
function ring(c: Brush, x: number, y: number, r: number, fill: string, line: string, size = 2) {
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fillStyle = fill
  c.fill()
  if (line) {
    c.lineWidth = size
    c.strokeStyle = line
    c.stroke()
  }
}
export function steerPad(c: Brush, p: Wheel, x: number, y: number, active: boolean) {
  const r = p.r
  ring(c, p.x, p.y, r, '#0b2134ac', active ? aqua : '#fdf2dfaa', 2.5)
  for (const s of [-1, 1]) {
    text(c, s > 0 ? '›' : '‹', p.x + s * 0.794 * r, p.y, 21, r * 0.492, cream, true)
    text(
      c,
      s > 0 ? 'PUSH' : 'BRAKE',
      p.x,
      p.y - s * 0.73 * r,
      r * 0.98,
      cap(r * 0.208, 10, 13),
      s > 0 ? aqua : cream,
      true,
    )
  }
  ring(c, p.x + 0.55 * r * x, p.y - 0.55 * r * y, r * 0.347, active ? aqua : cream, dark)
}
export function gesturePad(c: Brush, o: Wheel, pad: FlickPad, caption: string, sub: string, power: number) {
  const { x, y, r } = o,
    active = pad.finger >= 0
  ring(c, x, y, r, '#0a2034d4', active ? aqua : '#fdf2dfc9', 2.5)
  if (power > 0) {
    c.beginPath()
    c.arc(x, y, r - 3, -Math.PI * 0.5, (power * 2 - 0.5) * Math.PI)
    c.strokeStyle = power > 0.92 ? aqua : gold
    c.lineWidth = 5
    c.stroke()
  }
  for (const [s, t, arrow] of [
    [-0.52, -0.503, '↖'],
    [0.52, -0.503, '↗'],
    [-0.82, 0, '←'],
    [0.82, 0, '→'],
    [0, -0.713, '↑'],
    [0, 0.726, '↓'],
  ] as const)
    text(c, arrow, x + s * r, y + t * r, r * 0.343, cap(r * 0.254, 12, 18), s === 0 ? gold : cream, true)
  if (active) {
    c.beginPath()
    for (let j = 0; j < pad.path.length; j += 2) {
      const u = x + pad.path[j] * r * 0.76,
        v = y + pad.path[j + 1] * r * 0.76
      if (j === 0) c.moveTo(u, v)
      else c.lineTo(u, v)
    }
    c.lineWidth = 4
    c.strokeStyle = aqua
    c.lineCap = 'round'
    c.stroke()
    ring(c, x + pad.state.x * r * 0.76, y + pad.state.y * r * 0.76, r * 0.189, gold, dark, 2)
    const w = Math.min(179, r * 2.75)
    panel(c, x, y - r - 19, w, 28, deep, 10)
    text(c, caption, x, y - r - 19, w - 10, 16, aqua, true)
  } else {
    text(c, caption, x, y - r * 0.075, r * 1.28, cap(r * 0.365, 14, 22), gold)
    text(c, sub, x, y + r * 0.246, r * 1.34, cap(r * 0.184, 10, 13), cream, true)
  }
}
