import type { SportsState } from '../../shared/festival/sports'
import type { GameView } from './view'
import { Arena, type Activity } from './sports-art'
import { climbSeat } from './climb-guide'
import { score } from './sports-hud'
import { climb } from './sports-climb'
import { cue } from './sports-audio'
import { goals, raw } from '../../shared/festival/sports-rules'

export default function sports(): GameView<SportsState> {
  const desktop: [string, string] = [
    'Climb 15 m. Use A, S, D or click a hold.',
    'GO! jumps 1 m. CLIP saves a slip. Press E to shake or catch.',
  ]
  const touch: [string, string] = [
    'Climb 15 m. Tap GRIP or wait for GO!',
    'CLIP saves a slip. SHAKE restores stamina. Tap CATCH to stop a fall.',
  ]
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
    how: desktop,
    draw(f) {
      this.how = f.touch ? touch : desktop
      const d = f.event.data
      const index = climbSeat(d, f.me, f.follow)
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
