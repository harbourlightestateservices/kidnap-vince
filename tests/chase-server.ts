// Reproduce the switch from the van cinematic to the rear-view mirror.
// Local development launcher only. Ship neither this setup nor a cheat URL.
import { Game } from '../server/game.ts'
import { place } from '../shared/city.ts'

const open = Game.prototype.open
Game.prototype.open = function () {
  open.call(this)
  const t = this.street!,
    w = t.w
  delete w.hunt
  w.chase = undefined
  w.join = true
  w.city!.pin = w.trip = w.stop = 10
  w.sign = place(10).name
  Object.assign(w.van, { x: 774.93, z: -38.35, yaw: -1.48, speed: 0 })
  w.people.forEach((p, i) =>
    Object.assign(p, { seat: i, held: -1, stamp: 0, inside: false, yaw: 0, pitch: -0.13 }),
  )
  Object.assign(this.s, { ride: 0, sus: 43 })
  w.ride = 0
  t.convoy.start()
  t.step('road')
  t.syncSeats()
  const tick = t.tick.bind(t),
    start = t.now
  t.tick = (dt) => {
    if (t.now - start < 8700) return
    t.tick = tick
    t.raid.begin()
    // Run out the chase clock while everyone is still in the van. Leave
    // arrest, sweep timing and every tap to the actual game and its clients.
    if (process.env.SWEEPS === '1' && w.raid) w.raid.until = t.now + 11600
    tick(dt)
  }
}
process.env.HOST = '127.0.0.1'
process.env.PORT ||= '4767'
process.env.GAME_TEST = '0'
process.env.GAME_ONLINE = '0'
if (!process.argv.includes('--dev')) process.argv.push('--dev')
await import('../server/index.ts')
