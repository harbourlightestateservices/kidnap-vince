import type { Tabletop } from '../../shared/festival/tabletop-rules'
import { cue } from './sports-audio'
import { boardView } from './tabletop-boards'
import { help, hud, layout } from './tabletop-hud'
import { Table, type BoardView, type Spot } from './tabletop-room'
import type { GameView } from './view'
import { TableCursor } from './tabletop-input'

export default function tabletop(_stop = 62): GameView<Tabletop> {
  let table: Table | undefined, board: BoardView | undefined
  let spots: Spot[] = [],
    previous: Spot | undefined
  let cursor = new TableCursor()
  let mode = '',
    sound = -1,
    win = false,
    viewer = -2
  function dispose() {
    table?.dispose()
    table = undefined
    board = undefined
    mode = ''
    cursor = new TableCursor()
    spots = []
    previous = undefined
    sound = -1
    win = false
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
      cursor.prepare(f)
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
      spots = board.update(f, cursor.selected)
      table.render(f)
      hud(f, spots, cursor.selected, previous, cursor.held, cursor.invalid(f))
    },
    pointer(f, p) {
      cursor.pointer(f, spots, p)
    },
    key(f, key, down) {
      if (down) cursor.key(f, spots, key)
    },
    cancelInputs() {
      cursor.cancel()
    },
    dispose,
  }
  return view
}
