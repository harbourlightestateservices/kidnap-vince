// Deterministic street start for two or more real browser clients.
// Staging only. The live server never imports this test.
import { Game } from '../server/game.ts'
const open = Game.prototype.open
Game.prototype.open = function () {
  open.call(this)
  const t = this.street!,
    w = t.w
  delete w.hunt
  delete w.chase
  w.join = true
  w.people.forEach((p, i) => Object.assign(p, { seat: i, held: -1, stamp: 0, inside: false }))
  this.s.players[0].bag = [32, 35, 28]
  this.s.players[1].bag = [9]
  t.convoy.start()
  t.step('road')
  t.syncSeats()
}
process.env.HOST = '127.0.0.1'
process.env.PORT ||= '4770'
process.env.GAME_TEST = '0'
process.env.GAME_ONLINE = '0'
if (!process.argv.includes('--dev')) process.argv.push('--dev')
await import('../server/index.ts')
