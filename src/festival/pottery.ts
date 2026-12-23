import { canFire, currentPiece, pieceAt, type Potter, type PotteryState } from '../../shared/festival/pottery'
import type { GameView, TouchPoint, ViewFrame } from './view'
import { Studio } from './pottery-art'
import { radius, units } from './pottery-models'
import { fireButton, layout, paint, ranking } from './pottery-ui'

type Frame = ViewFrame<PotteryState>
type Grip = { id: number; seq: number; at: number; arrow: number; start: number; slider: boolean }
type Pull = { seq: number; value: number }
const sequence = (p: Potter) => 5 * p.made + p.band
const axis = (value: number) => Math.max(0, Math.min(100, Math.round(value)))

export default function create(): GameView<PotteryState> {
  let studio: Studio | undefined
  let grip: Grip | undefined
  let pending: Pull | undefined
  let cancelled = -1
  let last = -1000
  let prior: { seq: number; miss: number; player: number } | undefined
  const keys = new Set<string>()
  const slots: number[] = []
  let lastPaint = 0
  function stamp(f: Frame, p: Potter, quick = false) {
    if (p.band !== 3 || p.locked || f.time - last < 155 || f.time - p.miss < 420) return
    if (quick && !canFire(p)) return
    last = f.time
    f.send((quick ? 'fire:' : 'stamp:') + p.made)
    f.sound('tap')
  }
  function flush(f: Frame, p: Potter) {
    if (!pending || f.time - last < 142) return
    if (pending.seq === sequence(p) && !p.locked && p.band < 3) {
      f.send('pull:' + p.made + ':' + p.band + ':' + pending.value)
      last = f.time
    }
    pending = undefined
  }
  function release(f: Frame) {
    if (grip?.arrow) f.axis(0, 0)
    grip = undefined
  }
  function cancelInputs(f: Frame) {
    const p = f.event.data.crew[f.me]
    if (p && p.band < 3 && (grip || pending || keys.size || p.aim >= 0 || p.velocity || p.hold)) {
      cancelled = sequence(p)
      f.send('lift:' + p.made + ':' + p.band)
    }
    pending = undefined
    keys.clear()
    release(f)
  }
  function pointer(f: Frame, t: TouchPoint) {
    const p = f.event.data.crew[f.me]
    if (!p || p.locked || f.time < 0) {
      release(f)
      pending = undefined
      return
    }
    const l = layout(f.w, f.h),
      b = l.bar
    if (t.type === 'down') {
      if (grip) return
      cancelled = -1
      if (p.band === 3) {
        const fire = fireButton(b)
        const quick =
          canFire(p) && t.x >= fire.x && t.x <= fire.x + fire.w && t.y >= fire.y && t.y <= fire.y + fire.h
        stamp(f, p, quick)
        return
      }
      const slider = t.y > b.y - 3
      if (p.band > 2 || t.y > b.y + b.h + 5 || t.y < l.top - 6) return
      if (slider && (t.x < b.x || t.x > b.x + b.w)) return
      const arrow = slider ? (t.x < b.x + b.button ? -1 : t.x > b.x + b.w - b.button ? 1 : 0) : 0
      if (!slider && Math.abs(t.x - l.cx) > l.scale * 1.61) return
      grip = { id: t.id, seq: sequence(p), at: f.time, arrow, start: p.r[p.band], slider }
      if (arrow) {
        pending = undefined
        f.axis(arrow, 0)
        f.sound('tap')
        return
      }
    }
    if (!grip || grip.id !== t.id) return
    if (t.type === 'cancel') {
      cancelInputs(f)
      return
    }
    if (t.type === 'up' || grip.seq !== sequence(p)) {
      // A very quick tap may fit between two control packets.
      if (t.type === 'up' && grip.arrow && grip.seq === sequence(p) && f.time - grip.at < 110) {
        pending = { seq: grip.seq, value: axis(grip.start + grip.arrow * 8) }
        flush(f, p)
      }
      release(f)
      return
    }
    if (grip.arrow) return
    const x = Math.abs(t.x - l.cx)
    const target = pieceAt(f.event.data.seed, p.made).shape[p.band]
    // A finger can press either handle of the same ring. The bottom ruler
    // is an alternative for narrow screens or when a finger hides the clay.
    const value = axis(
      grip.slider
        ? 50 + (100 * (t.x - l.cx)) / b.track
        : Math.abs(x - radius(target) * l.scale) < (f.touch ? 13 : 7)
          ? target
          : units(x / l.scale),
    )
    if (value !== p.aim) pending = { seq: grip.seq, value }
    else pending = undefined
    flush(f, p)
  }
  return {
    how: [
      'Make the most pots. Stars break ties.',
      'Drag to the dots or hold ← →. Tap or press Space in gold.',
    ],
    draw(f) {
      const d = f.event.data,
        order = ranking(f)
      const ease = f.reduced ? 1 : 1 - Math.exp(-0.022 * Math.max(0, f.time - lastPaint))
      lastPaint = f.time
      order.forEach((i, k) => {
        const pos = slots[i]
        slots[i] =
          pos === undefined || pos >= order.length || Math.abs(pos - k) < 0.01 ? k : pos + (k - pos) * ease
      })
      const watching = f.follow !== undefined && order.includes(f.follow) ? f.follow : (order[0] ?? 0)
      const player = f.me >= 0 ? f.me : watching
      const p = d.crew[player]
      if (!p) return
      const seq = sequence(p)
      if (cancelled >= 0 && !f.interrupted) {
        if (seq === cancelled && !p.locked && f.me >= 0 && (p.aim >= 0 || p.velocity || p.hold))
          f.send('lift:' + p.made + ':' + p.band)
        cancelled = -1
      }
      if (p.locked || f.me < 0 || (grip && grip.seq !== seq)) {
        release(f)
        pending = undefined
      }
      flush(f, p)
      const q = pieceAt(d.seed, currentPiece(p))
      if (f.me >= 0 && prior?.player === player && f.time >= 0) {
        if (p.band === 4 && prior.seq !== seq) f.sound('win')
        else if (prior.seq !== seq && p.band > 0) f.sound('good')
        else if (p.miss > prior.miss) f.sound('bad')
      }
      prior = { seq, player, miss: p.miss }
      const l = layout(f.w, f.h, f.me < 0)
      studio ??= new Studio(f.low)
      studio.draw(f.gl, l, f.time, q, p, f.reduced)
      const keysRight = keys.has('KeyD') || keys.has('ArrowRight')
      const keysLeft = keys.has('KeyA') || keys.has('ArrowLeft')
      const direction = grip?.arrow || Number(keysRight) - Number(keysLeft)
      const marker = pending?.value ?? (p.aim >= 0 ? p.aim : undefined)
      paint(f, l, p, q, studio.shape, order, slots, direction, marker)
    },
    pointer,
    cancelInputs,
    key(f, code, down) {
      const p = f.event.data.crew[f.me]
      if (!down) {
        keys.delete(code)
        return
      }
      if (!p || p.locked || f.time < 0) return
      cancelled = -1
      keys.add(code)
      if (code === 'Space' || code === 'Enter') stamp(f, p)
      if (code === 'KeyE') stamp(f, p, true)
    },
    dispose() {
      studio?.dispose()
      studio = undefined
      pending = grip = prior = undefined
      keys.clear()
    },
  }
}
