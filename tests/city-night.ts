import assert from 'node:assert/strict'
import { nightSquad } from './night-paint.ts'
import { Game } from '../server/game.ts'
import { names, active } from '../shared/data.ts'
import { action } from '../shared/sim.ts'
import { cityControls as go } from './city-controls.ts'

export function playCity(seed: number, n: number, night: number, ride: number, route: number[]) {
  const g = new Game(seed)
  for (let i = 0; i < n; i++) {
    g.join(names[i], names[i])
    g.input(names[i], { type: 'ready' })
  }
  const s = g.s
  g.input(names[0], { type: 'option', value: { night, ride } })
  g.input(names[0], { type: 'option', value: { ride } })
  g.input(names[0], { type: 'option', value: 'quick' })
  g.input(names[0], { type: 'start' })
  const w = s.world!,
    c = w.city!
  assert.equal(c.target, night)
  assert.equal(s.ride, ride)
  let mark = '',
    at = 0,
    road = 0
  const timeline: string[] = []
  const paint=nightSquad(g,n)
  for (let seq = 1; seq < 115000 && s.phase !== 'RECAP'; seq++) {
    paint()
    if (s.phase === 'WORLD') {
      for (let i = 0; i < n; i++) {
        if (!active(s.players[i])) continue
        const value = go(g, i, seq, route)
        g.input(names[i], { type: 'control', epoch: s.epoch, value })
      }
      for (const p of w.people) assert.ok(Number.isFinite(p.x + p.z + p.yaw + p.speed))
    } else if (s.phase === 'DRAFT' && names.slice(0, n).includes(s.turn))
      g.input(s.turn, { type: 'draft', epoch: s.epoch, value: s.hand[0] })
    g.advance(g.now + 50)
    const phase = s.phase === 'WORLD' ? w.step : s.phase
    const key = [phase, w.stop, w.raid?.pursuit?.kind ?? (w.raid ? 'raid' : ''), w.incident?.phase, c.pin]
      .filter((v) => v !== undefined && v !== '')
      .join('/')
    if (s.phase==='WORLD'&&w.step === 'road') road += 0.05
    if (key !== mark) {
      mark = key
      at = seq
      const note =
        Math.floor(g.now / 1000) +
        ' ' +
        key +
        ' ' +
        s.sus +
        ' ' +
        w.people
          .slice(0, n)
          .map((p, i) => [p.seat, Math.round(p.x), Math.round(p.z), s.players[i].caught || '-'].join(','))
          .join(';')
      timeline.push(note)
      if (process.env.TRACE) console.log(note)
    }
    if (seq - at > (s.phase==='PAINTBALL'?15500:8000)) break
  }
  const result = {
    night,
    seed,
    ride,
    n,
    done: c.done,
    phase: s.phase,
    raids: s.interrupts,
    seconds: Math.round(g.now / 1000),
    road: Math.round(road),
    history: s.players[0].history.length,
    paint:s.paintResult,
    home:s.players.filter(p=>p.passed).length,
  }
  console.log(JSON.stringify(result))
  if (s.phase !== 'RECAP' || c.done.length !== night) {
    console.log(
      timeline.slice(-12).join('\n'),
      w.message,
      JSON.stringify(
        w.people
          .slice(0, n)
          .map((p, i) => [p.seat, p.x, p.z, p.inside, action(w, i, s)?.id, s.players[i].caught]),
      ),
    )
  }
  assert.equal(s.phase, 'RECAP')
  assert.deepEqual(c.done, route.slice(0, night))
  return result
}
const options = [
  [112, 1, 3, 0, [11, 12, 15]],
  [148, 2, 6, 0, [2, 8, 14, 4, 10, 6]],
  [217, 1, 11, 0, [0, 12, 10, 2, 4, 11, 8, 15, 6, 13, 14]],
] as const
for (const [i, [seed, n, night, ride, route]] of options.entries()) {
  if (process.env.CASE !== undefined && Number(process.env.CASE) !== i) continue
  playCity(seed, n, night, ride, [...route])
}
