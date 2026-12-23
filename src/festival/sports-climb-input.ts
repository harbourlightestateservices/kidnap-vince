import { braceDelay, braceTime, stamina, summit } from '../../shared/festival/sports-rules'
import type { Frame } from './sports-art'
import { layout } from './sports-hud'
import type { TouchPoint } from './view'

type Screen = Pick<Frame, 'w' | 'h'>
type Input = Screen & Pick<Frame, 'me' | 'send' | 'time' | 'event' | 'interrupted'>

export function climbLayout(f: Screen) {
  const box = layout(f)
  const { w, h, gap, head, top, base, button } = box
  const high = w >= 880 && h >= 640
  // On a short landscape phone there is room beside the wall, above the
  // left thumb. A second row across the bottom would hide both arms.
  const side = h >= 230 && h < 476 && w > 0.8 * h + 310
  const meterH = high ? head : 44
  const meterW = side
    ? Math.min(145, (w - 0.8 * h) / 2 - gap * 3)
    : Math.min(w - 2 * gap, high ? w - 530 - 4 * gap : 360, 380)
  const meterY = high
    ? gap + head / 2
    : side
      ? (top + base - button / 2 + 80) / 2
      : base - button / 2 - Math.min(gap, 9) - meterH / 2
  const shakeW = side ? meterW : Math.min(96, meterW * 0.28)
  const shakeX = side ? gap + meterW / 2 : (w + meterW - shakeW) / 2
  const catchW = Math.min(w - 2 * gap, 310)
  const laneW = Math.min((w - gap * 4) / 3, 219)
  const extra = side ? 0.08 : Math.max(0.05, Math.min(0.32, (800 - h) / 1250))
  const distance = 1 + extra,
    pitch = 0.075 - 0.215 * extra
  const step = Math.min(0.497, (distance * 0.391 * w) / h)
  const radius = Math.max(22, Math.min(h * 0.064, 50, w * 0.104))
  return {
    ...box,
    high,
    side,
    meterW,
    meterH,
    meterY,
    shakeX,
    shakeW,
    catchW,
    laneW,
    distance,
    pitch,
    step,
    radius,
  }
}

export function climbControls(index: number, pins: { x: number; y: number }[]) {
  let sent = -1000
  function reach(f: Input, n?: number) {
    const p = f.event.data.players[index]
    if (f.me !== index || f.interrupted || f.time < 0 || f.time - sent < 150 || p.height >= summit) return
    if (p.fall === 'sliding') {
      const age = f.time - p.miss
      if (n !== undefined || age < braceDelay || age >= braceTime) return
      sent = f.time
      f.send('brace')
      return
    }
    if (f.event.elapsed < p.wait || (n === undefined && stamina(p) >= 100)) return
    sent = f.time
    f.send(n === undefined ? 'shake' : 'hold:' + n)
  }
  function key(f: Input, k: string, down: boolean) {
    if (!down) return
    if (k === 'KeyA' || k === 'ArrowLeft') reach(f, 0)
    if (k === 'KeyS' || k === 'ArrowUp' || k === 'ArrowDown' || k === 'Space') reach(f, 1)
    if (k === 'KeyD' || k === 'ArrowRight') reach(f, 2)
    if (k === 'KeyE') reach(f)
  }
  function pointer(f: Input, e: TouchPoint) {
    if (e.type !== 'down') return
    const { button, base, side, meterY, meterH, shakeX, shakeW, catchW, meterW, laneW } = climbLayout(f)
    if (f.event.data.players[index].fall === 'sliding') {
      if (Math.abs(e.x - f.w / 2) <= catchW / 2 && Math.abs(e.y - base) <= button / 2 + 4) reach(f)
      return
    }
    if (Math.abs(e.y - meterY) <= meterH / 2 && Math.abs(e.x - (side ? shakeX : f.w / 2)) <= meterW / 2) {
      if (Math.abs(e.x - shakeX) <= shakeW / 2) reach(f)
      return
    }
    if (e.y > base - button / 2 - 3) {
      const lane = Math.min(2, Math.floor((e.x * 3) / f.w))
      if (Math.abs(e.x - ((lane + 0.5) * f.w) / 3) <= laneW / 2 + 3) reach(f, lane)
      return
    }
    let best = Math.max(48, Math.min(0.117 * f.h, 0.141 * f.w)),
      hit = -1
    for (const [j, point] of pins.entries()) {
      const d = Math.hypot(point.x - e.x, point.y + (f.h >= 392 ? 8 : 0) - e.y)
      if (d < best) {
        hit = j
        best = d
      }
    }
    if (hit >= 0) reach(f, hit)
  }
  return { key, pointer }
}
