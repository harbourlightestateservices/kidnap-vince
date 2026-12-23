// Complete nights through ordinary room input. Vary decisions, not the
// random generator, witnesses, wallet, traffic, or server timeouts.
import assert from 'node:assert/strict'
import { nightSquad } from './night-paint.ts'
import { Game } from '../server/game.ts'
import { active, names } from '../shared/data.ts'
import { pinFor } from '../shared/city.ts'
import { counter, pizzaRound, slicePrice, pizzaGuests, dinerPrice, boxPrice } from '../shared/commerce.ts'
import { WalkBack } from '../shared/walkBack.ts'
import { rideOption, atWheel } from '../shared/fleet.ts'
import { beers } from '../shared/buzz.ts'
import type { Input } from '../shared/sim.ts'
import { cityControls, routeWatch, type RouteWatch } from './city-controls.ts'
import { setImmediate } from 'node:timers/promises'

const route = [12, 11, 10, 4, 2, 6, 0, 8, 15, 13, 14]
const short = process.env.QUICK === '1'
const humans = (process.env.CREWS ?? '1,2,6').split(',').map(Number)
const modes = (process.env.MODES ?? 'baseline,food,drink').split(',')
const lengths = (process.env.LENGTHS ?? '3,6,11').split(',').map(Number)
const runs: number[] = []
async function night(n: number, length: number, mode: string, seed: number) {
  const trip = route.slice(0, length)
  const g = new Game(seed),
    s = g.s
  for (let j = 0; j < n; j++) {
    g.join(names[j], names[j])
    g.input(names[j], { type: 'ready' })
  }
  g.input(names[0], { type: 'option', value: { night: length, ride: 0 } })
  g.input(names[0], { type: 'option', value: 'quick' })
  g.input(names[0], { type: 'start' })
  const w = s.world!,
    c = w.city!
  assert(c && c.target === length)
  const crew = names
    .slice(0, n)
    .map(() => ({ walk: new WalkBack(), drank: 0, at: 0, location: undefined as RouteWatch | undefined }))
  const drinks = mode === 'drink' ? 1 : mode === 'rounds' ? 3 : mode === 'diner' ? 2 : 0
  let supplies = 0,
    pizza = 0,
    diners = 0,
    shared = 0,
    restarts = 0,
    high = 0,
    busy = 0,
    spent = 0,
    income = 0,
    lowest = 45,
    mean = 0
  let visit = drinks > 0,
    arrival = -1,
    phase = '',
    stuck = 0
  const wallet = () => s.players.slice(0, n).reduce((sum, a) => sum + (a.cash ?? 0), 0)
  let bank = wallet()
  const paint=nightSquad(g,n)
  for (let seq = 1; seq < 90000 && s.phase !== 'RECAP'; seq++) {
    if (seq % 300 === 0) await setImmediate()
    const step = s.phase === 'WORLD' ? w.step : s.phase
    if (step !== phase) {
      phase = step
      stuck = seq
      if (process.env.TRACE)
        console.log(phase, w.stop, seq, s.sus, c.pin, c.done.length, Math.round(w.van.x), Math.round(w.van.z))
    }
    if (seq - stuck > (s.phase==='PAINTBALL'?15500:6400)) break
    paint()
    if (s.phase === 'DRAFT' && names.slice(0, n).includes(s.turn))
      g.input(s.turn, { type: 'draft', epoch: s.epoch, value: s.hand[0] })
    if (s.phase === 'WORLD') {
      if (w.raid) busy++
      if (s.sus > 65) high++
      if (w.step === 'road' && visit && c.done.length === 1) {
        if (counter(w, 0)?.id === 23 && arrival < 0) arrival = g.now
        if (
          arrival >= 0 &&
          (g.now - arrival > 6600 || crew.every((q, j) => !active(s.players[j]) || q.drank >= drinks))
        )
          visit = false
      }
      for (let i = 0; i < n; i++) {
        const p = w.people[i],
          a = s.players[i],
          r = crew[i]
        if (!active(a)) continue
        let u: Input = cityControls(g, i, seq, trip)
        const free =
          !w.raid && !w.incident && !p.ring && !p.phone?.talk && !['text0', 'answer'].includes(u.use ?? '')
        const rest: Input = { seq, go: 0, steer: 0, yaw: p.yaw, pitch: p.pitch }
        if (free && w.step === 'return' && p.seat < 0 && p.kart < 0) {
          const seat = rideOption(w, i)
          if (seat) u = { ...rest, use: seat.id }
          else {
            if (!r.walk.running) r.walk.start(w, i)
            r.walk.drive(w, i, rest, g.now)
            if (r.walk.running) u = rest
          }
        } else r.walk.cancel()
        if (free && w.step === 'road' && p.seat >= 0) {
          if (visit && c.done.length === 1) {
            if (pinFor(c, i) !== 23) u = { ...rest, use: 'route:23' }
            else if (counter(w, i)?.id !== 23)
              u = { ...rest, hold: atWheel(w, p.seat), use: atWheel(w, p.seat) ? 'guide' : '' }
            else {
              u = { ...rest, brake: true }
              if (r.drank < drinks && g.now - r.at > 220) {
                const idx = a.bag?.indexOf(30) ?? -1
                if (idx < 0) u.use = 'shop:23:p30'
                else if ((p.itemAt ?? 0) <= g.now) u.use = 'bag:' + idx + ':30'
                r.at = g.now
              }
            }
          } else if (
            (mode === 'food' || mode === 'diner') &&
            seq % 15 === i &&
            s.sus >= 35 &&
            (!u.use || u.use === 'guide')
          ) {
            const offer = pizzaRound(s, i)
            if (offer && !offer.bought && (a.cash ?? 0) >= slicePrice) {
              u.use = offer.id
              if (mode === 'diner') {
                if (i === 0 && (a.cash ?? 0) >= boxPrice && pizzaGuests(s, i).length) u.use += ':box'
                else if (p.buzz?.units && (a.cash ?? 0) >= dinerPrice) u.use += ':diner'
              }
            }
          }
        }
        r.location = routeWatch(w, i, u, g.now, r.location)
        if (r.location && g.now - r.location.at > 22000) {
          console.warn('Vehicle stationary for 22s', seed, n, mode, length, r.location)
          u = { ...rest, use: 'reset' }
          r.location = undefined
          restarts++
        }
        const before = beers(p),
          cash = a.cash
        g.input(names[i], { type: 'control', epoch: s.epoch, value: u })
        if (beers(p) > before) {
          r.drank++
          supplies++
        }
        if (u.use?.startsWith('pizza:') && a.cash !== cash) {
          pizza++
          if (u.use.endsWith(':box')) shared++
          if (u.use.endsWith(':diner')) diners++
        }
      }
    }
    g.advance(g.now + 50)
    const money = wallet()
    lowest = Math.min(lowest, ...s.players.slice(0, n).map((p) => p.cash!))
    if (money < bank) spent += bank - money
    else income += money - bank
    bank = money
    mean += s.sus
    assert(s.sus >= 0 && s.sus <= 100 && lowest >= 0)
  }
  const seconds = Math.round(g.now / 1000)
  const done = c.done.length
  const home = s.players.slice(0, n).filter((p) => p.passed).length
  const total = s.players.filter((p) => p.passed).length
  const report = {
    seed,
    n,
    length,
    mode,
    done,
    phase: s.phase,
    paint:s.paintResult,
    seconds,
    raids: s.interrupts,
    busy: Math.round(busy / 20),
    high: Math.round(high / 20),
    mean: Math.round((mean * 50) / g.now),
    home,
    total,
    lowest,
    perPerson: Math.round(bank / n),
    spent,
    income,
    supplies,
    pizza,
    diners,
    shared,
    restarts,
  }
  console.log(JSON.stringify(report))
  if (
    s.phase !== 'RECAP' ||
    (process.env.STRICT_GPS === '1' && restarts > 0) ||
    c.done.some((a, j) => a !== route[j]) ||
    (done !== length && s.players.some(active)) ||
    (drinks && done > 1 && !supplies)
  ) {
    console.error(
      'Incomplete',
      phase,
      c.pin,
      c.personalPins,
      w.message,
      Math.round(w.van.x),
      Math.round(w.van.z),
      w.people.map((p, i) => [p.seat, s.players[i].caught || '-', Math.round(p.x), Math.round(p.z)]),
    )
    process.exitCode = 1
  }
  runs.push(done)
}
for (const seed of (process.env.SEEDS ?? '217').split(',').map(Number))
  for (const length of lengths)
    for (const n of humans)
      for (const mode of modes) {
        if (short && length !== 3) continue
        await night(n, length, mode, seed)
      }
console.log(
  'Compared',
  runs.length,
  'nights,',
  runs.reduce((x, y) => x + y, 0),
  'events',
)
