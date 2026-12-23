// Loopback-only fixture to repeat the last 110 seconds with real sockets.
import { Game } from '../server/game'
const original = Game.prototype.open
Game.prototype.open = function () {
  original.call(this)
  const t = this.street!,
    w = t.w
  this.s.sus = 69
  w.stop = w.trip = 9
  delete w.hunt
  w.city!.done = [0, 12, 10, 2, 4, 11, 8, 15, 6, 13, 14]
  w.city!.pin = 9
  t.enterVenue()
}
process.env.HOST = '127.0.0.1'
process.env.GAME_ONLINE = '0'
process.env.PORT ||= '4768'
if (!process.argv.includes('--dev')) process.argv.push('--dev')
await import('../server/index')
