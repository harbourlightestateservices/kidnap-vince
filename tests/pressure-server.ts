// Loopback-only fixture launcher. No scenarios are registered in the shipped server.
import { Game } from '../server/game.ts'
import { atPlaza } from './plaza.ts'
import { names } from '../shared/data.ts'

const open = Game.prototype.open
Game.prototype.open = function () {
  open.call(this)
  const t = this.street!,
    w = t.w,
    who = names.indexOf(this.s.host),
    mode = this.s.players[who].nick
  atPlaza(t)
  // These encounters normally happen well into play. Render the district first,
  // then trigger the encounter on the simulation clock, after initial shader setup.
  const afterLoad = (enter: () => void) => {
    const start = this.now,
      tick = t.tick.bind(t)
    t.tick = (dt) => {
      if (t.now - start < 2800) return
      t.tick = tick
      enter()
      tick(dt)
    }
  }
  if (mode === 'Ring') {
    const v = w.people[5]
    Object.assign(w.people[0], { x: v.x, z: v.z + 1, yaw: 0 })
    afterLoad(() => t.party.grab(0))
  } else if (mode === 'Cuffs') {
    t.raid.begin()
    afterLoad(() => t.raid.capture(who, 'Harbour'))
  } else if (mode === 'Custody') {
    t.outing.lose(who, 'Road pursuit')
  } else if (mode === 'Rescue') {
    t.party.end(true)
    t.step('road')
    t.outing.lose(5, 'SWAT')
    w.people[5].arrestedAt = this.now - 5000
    for (let j = 0; j < 5; j++) w.people[j].seat = j
    Object.assign(w.van, { x: 17, z: -34, yaw: Math.PI / 2, speed: 0 })
    t.syncSeats()
  } else if (mode === 'Crash' || mode === 'CPR') {
    t.party.end(true)
    t.step('road')
    for (let j = 0; j < 6; j++) w.people[j].seat = j
    Object.assign(w.van, { x: 22, z: -34, speed: 8, yaw: Math.PI / 2 })
    t.syncSeats()
    if (mode === 'Crash') w.traffic = [{ id: 2, x: 27.08, z: -34, dir: -1, yaw: -Math.PI / 2, speed: 5 }]
    else w.crossings = [{ id: 1, style: 0, x: 25.12, z: -34, yaw: Math.PI }]
    afterLoad(() => t.roll(w.van, { seq: 1, yaw: 0, pitch: 0, go: 1, steer: 0 }, 0.06))
  } else if (mode === 'Trip') {
    t.party.end(true)
    t.buzz.consume(who, 31)
  }
}
process.env.PORT = '4464'
process.env.GAME_SPEED = '1'
await import('../server/local-test.ts')
