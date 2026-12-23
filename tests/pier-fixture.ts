import { Game } from '../server/game'
import { names } from '../shared/data'
import { station, type Input } from '../shared/sim'

// Check in through the real venue, keep all human input on the room's
// command path and let the server own every subsequent deadline and score.
export function pierRound(stop: 6 | 8, count = 1, variant = 0) {
  const g = new Game(112)
  for (const name of names) {
    g.join(name, name)
    g.input(name, { type: 'ready' })
  }
  g.input(names[0], { type: 'option', value: 'quick' })
  g.input(names[0], { type: 'start' })
  const t = g.street!, w = t.w, s = g.s
  g.now = 1500
  s.sus = 0
  w.voiceSeed = variant
  w.stop = w.trip = stop
  for (const q of s.players.slice(count)) q.caught = 'Prior stop'
  t.outing.arrive()
  for (let i = 0; i < count; i++) {
    Object.assign(w.people[i], station(w, i), { seat: -1, yaw: Math.PI })
    t.outing.use(i, 'order')
  }
  t.outing.after()
  const p = w.people[0], me = s.players[0]
  let seq = 0
  function input(v: Partial<Input> = {}, i = 0) {
    const { yaw, pitch } = w.people[i]
    t.control(s.players[i], { type: 'control', value: { seq: ++seq, yaw, pitch, go: 0, steer: 0, ...v } })
  }
  function run(ms: number, play?: (seconds: number) => Partial<Input>, step = 50) {
    const end = g.now + ms
    while (g.now < end && w.step === 'activity') {
      if (play) input(play((g.now - w.goal) / 1000))
      g.advance(Math.min(g.now + step, end))
    }
  }
  return { g, t, w, s, p, me, input, run }
}
