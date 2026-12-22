import assert from 'node:assert/strict'
import { Game } from '../server/game.ts'
import { names, active } from '../shared/data.ts'
import { action, dist, toward, local, rel, venueHere, type Input } from '../shared/sim.ts'
import { atWheel, rideOption, vehicleOf } from '../shared/fleet.ts'
import { place, pinFor, available } from '../shared/city.ts'
import { play } from './route.ts'

function go(g: Game, i: number, seq: number, route: number[]) {
  const s = g.s,
    w = s.world!,
    p = w.people[i],
    u = play(s, i, seq, g.now)
  if (w.incident || w.raid || p.ring || p.phone?.talk?.ring || u.use === 'text0' || u.use === 'answer')
    return u
  const c = w.city!,
    next = route[c.done.length] ?? 9
  if ((w.step === 'road' || w.step === 'return') && available(w, next) && pinFor(c, i) !== next)
    return { ...u, use: 'route:' + next }
  if (w.step === 'road') {
    const base: Input = { seq, go: 0, steer: 0, pitch: 0, yaw: p.yaw }
    if (venueHere(w, p)?.id === next) return { ...base, use: 'enterVenue' }
    if (p.seat >= 0) {
      if (w.takeover && p.seat > 0) return { ...base, use: 'takeover' }
      if (atWheel(w, p.seat)) return { ...base, hold: true, use: 'guide' }
      return base
    }
  }
  if (w.step === 'road' || (w.step === 'return' && w.stop >= 10)) {
    const a = rideOption(w, i)
    if (a && p.seat < 0) return { seq, yaw: p.yaw, pitch: 0, go: 0, steer: 0, use: a.id }
    if (p.seat >= 0) return { seq, yaw: p.yaw, pitch: 0, go: 0, steer: 0 }
    const car = vehicleOf(w, p.lastSeat ?? 0),
      q = rel(car, p)
    const dest = local(car, (q.x < 0 ? -1 : 1) * 1.8, -0.8)
    return { seq, yaw: toward(p, dest), pitch: -0.21, go: dist(p, dest) < 0.16 ? 0 : 1, steer: 0 }
  }
  if (w.festival && w.step === 'activity') {
    const a = { seq, go: 0, steer: 0, yaw: p.yaw, pitch: 0 } as Input
    if (w.festival.elapsed < 0) return a
    const k = w.festival.kind
    if (k === 'bumper' || k === 'dive') {
      a.go = 1
      a.steer = Math.sin(seq / 40)
    }
    if (k === 'brawl' && seq % 9 === 0) a.use = 'fest:jab'
    return a
  }
  return u
}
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
  for (let seq = 1; seq < 115000 && s.phase !== 'RECAP'; seq++) {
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
    if (w.step === 'road') road += 0.05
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
    if (seq - at > 8000) break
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
