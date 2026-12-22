import type { SportsState } from '../../shared/festival/sports'
import type { GameView } from './view'
import { Arena, type Activity, type Frame } from './sports-art'
import { score } from './sports-hud'
import { climb } from './sports-climb'
import { cue } from './sports-audio'
import { goals, raw } from '../../shared/festival/sports-rules'

export default function sports(): GameView<SportsState> {
  let stage: Arena | undefined, view: Activity | undefined
  let last = -1
  function dispose() {
    view?.dispose?.()
    stage?.dispose()
    stage = undefined
    view = undefined
    last = -1
  }
  return {
    how: ['Climb 15 metres. Follow the mint grips.', 'Tap a hold or A, S, D. Time a double for a shortcut.'],
    draw(f) {
      const d = f.event.data
      const active = (i: number) => i >= 0 && (d.mask & (1 << i)) !== 0
      const index = active(f.me)
        ? f.me
        : Math.max(
            0,
            d.players.findIndex((_, i) => active(i)),
          )
      if (!stage || stage.index !== index || !view) {
        dispose()
        stage = new Arena(f, index, true)
        view = climb(stage)
      }
      view.draw(f.time < 0 ? { ...f, time: 0 } : f)
      const p = d.players[index]
      score(f, p, index)
      const now = raw(p)
      if (last >= 0 && last < goals[d.stop] && now >= goals[d.stop]) cue('bell')
      last = now
    },
    key(f, k, down) {
      if (f.me === stage?.index && f.time >= 0) view?.key?.(f, k, down)
    },
    pointer(f, e) {
      if (f.me === stage?.index && f.time >= 0) view?.pointer?.(f, e)
    },
    dispose,
  }
}
