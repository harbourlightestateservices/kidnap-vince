import { choices, distance, toMove, type Tabletop } from '../../shared/festival/tabletop-rules'
import { cue } from './sports-audio'
import { boardView } from './tabletop-boards'
import { help, hud, layout } from './tabletop-hud'
import { Table, type BoardView, type Frame, type Spot } from './tabletop-room'
import type { GameView } from './view'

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
function navigate(spots: Spot[], current: number, dx: number, dy: number) {
  const origin = spots.find((a) => a.k === current)
  if (!origin) return spots[0]?.k ?? -1
  let best = Infinity,
    k = current
  for (const spot of spots) {
    const x = spot.x - origin.x,
      y = spot.y - origin.y
    const along = dx * x + dy * y,
      across = Math.abs(dy * x - dx * y)
    if (along < 7) continue
    const effort = along + across * 1.56
    if (effort < best) {
      best = effort
      k = spot.k
    }
  }
  return k
}

export default function tabletop(_stop = 62): GameView<Tabletop> {
  let table: Table | undefined, board: BoardView | undefined
  let spots: Spot[] = [],
    previous: Spot | undefined
  let selected = -1,
    serial = -1,
    finger = -1,
    viewer = -2
  let mode = '',
    sound = -1,
    win = false,
    sent = -1,
    sentAt = -1000

  function dispose() {
    table?.dispose()
    table = undefined
    board = undefined
    mode = ''
    serial = -1
    finger = selected = sent = -1
    spots = []
    previous = undefined
    sound = -1
    win = false
  }
  function active(f: Frame) {
    const d = f.event.data
    return (
      f.me >= 0 &&
      f.event.elapsed >= 0 &&
      f.event.elapsed < d.until &&
      (d.phase === 'vote' || (d.phase === 'turn' && d.turn === f.me))
    )
  }
  function move(f: Frame, k: number) {
    const d = f.event.data
    if (!active(f) || !spots.some((a) => a.k === k)) return
    if (!d.board) {
      f.send('vote:' + k)
      f.sound('tap')
    } else if (sent !== d.serial || f.time - sentAt > 550) {
      f.send(toMove(d, k))
      sent = d.serial
      sentAt = f.time
    }
  }
  const view: GameView<Tabletop> = {
    how: ['Pick a game from the table.', 'Tap a box or press 1–4.'],
    draw(f) {
      const d = f.event.data,
        kind = d.board?.kind ?? 'vote'
      if (!table || mode !== kind || viewer !== f.me || !board) {
        dispose()
        table = new Table(f)
        board = boardView(table, d)
        mode = kind
        viewer = f.me
        view.how = help(d)
      }
      if (serial !== d.serial) {
        serial = d.serial
        finger = -1
        selected = -1
      }
      const last = d.last
      if (last && sound !== last.at) {
        sound = last.at
        previous = spots.find((a) => a.k === last.move)
        if (f.time - last.at < 470 && last.move >= 0) {
          if (kind === 'Pearl Cove') cue(last.i === d.house ? 'crab' : 'pearl')
          else if (last.points) cue('pearl')
          else if (kind === 'Match Catch') f.sound('tap')
          else cue('pop')
        }
      }
      if (!win && d.phase === 'end') {
        win = true
        const best = Math.max(...d.order.map((i) => d.points[i]))
        if (best && d.points[f.me] === best) cue('bell')
      }
      table.fit(f, layout(f).area, board.size(f))
      spots = board.update(f, selected)
      table.render(f)
      hud(f, spots, selected, previous)
    },
    pointer(f, p) {
      if (!active(f)) return
      if (p.type === 'down' && finger === -1) finger = p.id
      if (finger !== p.id) return
      selected = closest(spots, p.x, p.y)
      if (p.type === 'up' || p.type === 'cancel') {
        if (p.type === 'up') move(f, selected)
        finger = -1
        selected = -1
      }
    },
    key(f, key, down) {
      if (!down || !active(f)) return
      const d = f.event.data,
        b = d.board
      const digit = /^(?:Digit|Numpad)([1-6])$/.exec(key)
      if (digit && (!b || b.kind === 'Star Stack')) return move(f, Number(digit[1]) - 1)
      if (key === 'Enter' || key === 'Space') return move(f, selected < 0 ? spots[0]?.k : selected)
      const direction = directions[key]
      if (!direction) return
      const [dx, dy] = direction
      if (b?.kind === 'Pearl Cove') {
        const pawn = b.pawns[f.me],
          options = choices(d)
        if (options.some((k) => distance(b.size, pawn, k) === 1)) {
          const k = pawn + dx + b.size * dy
          if (distance(b.size, pawn, k) === 1) move(f, k)
          return
        }
      }
      selected = navigate(spots, selected, dx, dy)
    },
    dispose,
  }
  return view
}
