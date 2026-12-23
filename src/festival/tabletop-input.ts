import { choices, distance, toMove } from '../../shared/festival/tabletop-rules'
import type { Frame, Spot } from './tabletop-room'
import type { TouchPoint } from './view'
import { focusAlong } from './tabletop-guide'
function closest(spots: Spot[], x: number, y: number) {
  let key = -1,
    best = Infinity
  for (const a of spots) {
    // The furthest game box can be noticeably skewed on a wide screen.
    const corners = a.corners
    if (
      corners?.every((p, j) => {
        const q = corners[(j + 1) % corners.length]
        return (q.x - p.x) * (y - p.y) >= (q.y - p.y) * (x - p.x)
      })
    )
      return a.k
    const dx = Math.abs(x - a.x),
      dy = Math.abs(y - a.y)
    if (dx > Math.max(21, a.w * 0.535) || dy > Math.max(21, a.h * 0.542)) continue
    const dist = Math.hypot(dx, dy)
    if (dist < best) {
      best = dist
      key = a.k
    }
  }
  return key
}
const directions: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
}

// The same cursor drives keyboard focus and a held finger. A change of
// turn or board projection invalidates the gesture, not the player's turn.
export class TableCursor {
  selected = -1
  private serial = -1
  private width = 0
  private height = 0
  private finger = -1
  private aimed = false
  private sent = -1
  private sentAt = -1000
  private error = -1000

  get held() {
    return this.finger !== -1
  }
  invalid(f: Frame) {
    return this.selected < 0 && f.time < this.error
  }
  cancel() {
    this.finger = this.selected = -1
    this.aimed = false
    this.error = -1000
  }
  prepare(f: Frame) {
    if (!this.active(f) || this.serial !== f.event.data.serial || this.width !== f.w || this.height !== f.h)
      this.cancel()
    this.serial = f.event.data.serial
    this.width = f.w
    this.height = f.h
  }
  active(f: Frame) {
    const d = f.event.data
    return (
      !f.interrupted &&
      f.me >= 0 &&
      d.order.includes(f.me) &&
      d.house !== f.me &&
      f.event.elapsed >= 0 &&
      f.event.elapsed < d.until &&
      (d.phase === 'vote' || (d.phase === 'turn' && d.turn === f.me))
    )
  }
  private move(f: Frame, spots: Spot[], k: number) {
    const d = f.event.data
    if (!spots.some((s) => s.k === k)) {
      this.selected = -1
      this.error = f.time + 1050
      return
    }
    this.error = -1000
    if (!d.board) {
      this.selected = -1
      f.send('vote:' + k)
      f.sound('tap')
    } else if (this.sent !== d.serial || f.time - this.sentAt > 550) {
      this.sent = d.serial
      this.sentAt = f.time
      f.send(toMove(d, k))
    }
  }
  pointer(f: Frame, spots: Spot[], p: TouchPoint) {
    if (!this.active(f) || this.serial !== f.event.data.serial) return this.cancel()
    if (p.type === 'down' && !this.held) {
      this.finger = p.id
      this.error = -1000
      this.aimed = false
    }
    if (this.finger !== p.id) return
    this.selected = closest(spots, p.x, p.y)
    if (this.selected >= 0) this.aimed = true
    if (p.type === 'up' || p.type === 'cancel') {
      if (p.type === 'up' && (this.selected >= 0 || !this.aimed)) this.move(f, spots, this.selected)
      this.finger = this.selected = -1
    }
  }
  key(f: Frame, spots: Spot[], key: string) {
    if (!this.active(f) || this.held || this.serial !== f.event.data.serial) return
    const d = f.event.data,
      b = d.board
    const digit = /^(?:Digit|Numpad)([1-6])$/.exec(key)
    if (digit && (!b || b.kind === 'Star Stack')) return this.move(f, spots, Number(digit[1]) - 1)
    if (key === 'Enter' || key === 'NumpadEnter' || key === 'Space') {
      if (this.selected < 0 && spots.length > 1) {
        this.selected = spots[0].k
        return
      }
      return this.move(f, spots, this.selected < 0 ? spots[0]?.k : this.selected)
    }
    if (key === 'KeyQ' || key === 'KeyE') {
      const n = spots.length
      if (!n) return
      // The network groups roads by direction. A player browsing the
      // physical table expects to visit horizontal and vertical rows in order.
      const ordered = b?.kind === 'Lantern Lane' ? [...spots].sort((a, b) => a.y - b.y || a.x - b.x) : spots
      const start = ordered.findIndex((s) => s.k === this.selected)
      const step = key === 'KeyQ' ? -1 : 1
      this.selected = ordered[start < 0 ? (step < 0 ? n - 1 : 0) : (start + step + n) % n].k
      return
    }
    const direction = directions[key]
    if (!direction) return
    const [dx, dy] = direction
    if (b?.kind === 'Pearl Cove') {
      const pawn = b.pawns[f.me],
        options = choices(d)
      if (options.some((k) => distance(b.size, pawn, k) === 1)) {
        const k = pawn + dx + b.size * dy
        this.move(f, spots, distance(b.size, pawn, k) === 1 ? k : -1)
        return
      }
    }
    this.selected = focusAlong(spots, this.selected, dx, dy)
  }
}
