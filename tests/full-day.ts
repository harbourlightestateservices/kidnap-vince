import assert from 'node:assert/strict'
import { Game } from '../server/game.ts'
import { names, rides, active } from '../shared/data.ts'
import { play } from './route.ts'
// Seed, human inputs and ride. Exercise real controls and room deadlines
// across the entire route, with the same clock rate as an online game.
const all = [
  [99, 1, 0],
  [7, 1, 1],
  [414, 1, 2],
  [501, 1, 3],
  [32, 1, 4],
  [27, 1, 5],
  [127, 1, 6],
  [10, 1, 7],
  [12, 1, 8],
  [241, 1, 9],
  [83, 2, 0],
  [156, 2, 0],
]
for (const [seed, n, ride] of all) {
  const spec = rides[ride] + ' / ' + n + 'P / seed ' + seed
  const g = new Game(seed)
  for (let i = 0; i < n; i++) {
    g.join(names[i], names[i])
    g.input(names[i], { type: 'ready' })
  }
  const start = (type: 'option' | 'start', value?: string | { ride: number }) =>
    g.input(names[0], { type, value })
  start('option', 'full')
  start('option', { ride })
  start('option', 'quick')
  start('start')
  const s = g.s,
    w = s.world!,
    arrivals = new Set(),
    games = new Set(),
    crises = new Set()
  let last = '',
    changed = 0,
    seq = 1
  for (; seq < 65000 && s.phase !== 'RECAP'; seq++) {
    if (s.phase === 'WORLD') {
      for (let i = 0; i < n; i++) {
        if (!active(s.players[i])) continue
        const value = play(s, i, seq, g.now)
        g.input(names[i], { type: 'control', epoch: s.epoch, value })
      }
      if (w.step === 'road') arrivals.add(w.stop)
      if (w.step === 'places') games.add(w.stop)

      if (w.incident) crises.add(w.incident.start)
      for (const p of w.people)
        if (!Number.isFinite(p.x + p.z + p.yaw + p.speed))
          throw Error('bad transform ' + spec + ' ' + w.step + ' ' + seq)
    }
    if (s.phase === 'DRAFT' && names.slice(0, n).includes(s.turn))
      g.input(s.turn, { type: 'draft', epoch: s.epoch, value: s.hand[0] })
    g.advance(g.now + 50)
    const check = s.phase + '-' + w.step + '-' + w.stop + '-' + w.incident?.phase
    if (check !== last) {
      last = check
      changed = seq
    }
    if (seq - changed > 4100) break
  }
  assert.equal(s.ride, ride, spec)
  assert.equal(s.phase, 'RECAP', spec + ' stopped at ' + last)
  assert.equal(arrivals.size, 10, spec + ' missed a stop')
  assert.equal(games.size, 5, spec + ' missed a results screen')
  assert.equal(s.players[0].history.length, 5, spec + ' missing event results')
  console.log(
    spec,
    'completed in',
    Math.round(seq / 20),
    'simulated seconds,',
    s.interrupts,
    'raids,',
    crises.size,
    'incidents',
  )
}
