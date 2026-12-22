import { Game } from '../server/game'
import { names } from '../shared/data'
import { atPlaza } from './plaza'
export function setup(night: 3 | 6 | 11 = 3, crew = 1) {
  const game = new Game(112)
  for (let i = 0; i < crew; i++) game.join(names[i], names[i])
  game.input('Brandon', { type: 'option', value: { night } })
  const s = game.s
  game.setup()
  game.open()
  const t = game.street!,
    w = t.w
  atPlaza(t)
  t.party.end(true)
  w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0, inside: false }))
  w.join = true
  t.convoy.start()
  t.step('road')
  let seq = 0
  function use(use: string, i = 0) {
    game.input(names[i], {
      type: 'control',
      epoch: s.epoch,
      value: { seq: ++seq, go: 0, steer: 0, yaw: 0, pitch: 0, use },
    })
  }
  return { game, s, t, w, use }
}
