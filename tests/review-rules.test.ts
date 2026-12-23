import { atPlaza } from './plaza'
import { expect, it, vi } from 'vitest'
import { Game } from '../server/game'
import { names } from '../shared/data'
import { destination, gates, laps, loop, rank, station, stopX, track, type Input } from '../shared/sim'
import { play } from './route'

function setup(humans = 6, seed = 12) {
  const game = new Game(seed)
  for (const name of names.slice(0, humans)) {
    game.join(name, name)
    game.input(name, { type: 'ready' })
  }
  for (const value of ['quick', 'full']) game.input(names[0], { type: 'option', value })
  game.input(names[0], { type: 'start' })
  atPlaza(game.street!)
  const s = game.s,
    street = game.street!,
    w = street.w,
    p = w.people[0],
    me = s.players[0]
  s.sus = 0
  s.props = []
  let seq = 0
  function input(value: Partial<Input>, i = 0) {
    game.input(names[i], {
      type: 'control',
      epoch: s.epoch,
      value: { yaw: w.people[i].yaw, pitch: 0, go: 0, steer: 0, ...value, seq: ++seq },
    })
  }
  function advance(ms = 40, tick = 40) {
    while (ms > 0) {
      game.advance(game.now + Math.min(ms, tick))
      ms -= tick
    }
  }
  function arrive(stop: number) {
    w.trip = w.stop = stop
    Object.assign(w.van, destination(w), { yaw: Math.PI / 2 })
    w.people.forEach((q, i) => (q.seat = i))
    street.syncSeats()
    street.park()
  }
  function compete(stop: number) {
    arrive(stop)
    w.people.forEach((q, i) => Object.assign(q, station(w, i), { seat: -1, inside: true, yaw: Math.PI }))
    advance()
  }
  return { game, s, street, w, p, me, input, advance, arrive, compete }
}

it.each(['before', 'during', 'after'])('a relief driver can reach the bay %s the turn', (when) => {
  const { game, w, s, input, advance } = setup(2)
  for (let n = 1; n < 900; n++) {
    for (let i = 0; i < 2; i++) input(play(s, i, n, game.now), i)
    advance()
    if (
      w.step === 'road' &&
      (when === 'before' ? w.van.z < -10 : when === 'during' ? w.van.yaw > 0.6 : w.van.x > 15)
    )
      break
  }
  expect(w.step).toBe('road')
  game.drop(names[0])
  advance(7900)
  expect(w.takeover).toBe(true)
  advance(17000)
  expect(w.parked).toBe(true)
})

it.each([20, 40, 80])('reopens passenger takeover if the relief driver hits a wall at %i ms', (tick) => {
  const { game, street, w, advance, input } = setup(2)
  street.step('road')
  Object.assign(w.van, { x: 18, z: -30.77, yaw: Math.PI })
  w.people.forEach((q, i) => (q.seat = i))
  game.drop(names[0])
  advance(12000, tick)
  expect(w.takeover).toBe(true)
  input({ use: 'takeover' }, 1)
  expect(w.people[1].seat).toBe(0)
})

it('rejects parking across the road, then accepts the painted bay', () => {
  const { street, w, p, input } = setup()
  street.step('road')
  p.seat = 0
  Object.assign(w.van, { x: 33, z: -35.9, yaw: Math.PI / 2 })
  input({ use: 'park' })
  expect(w.parked).toBe(false)
  w.van.z = -31.4
  input({ use: 'park' })
  expect(w.parked).toBe(true)
})

it.each([0, 1, 2, 6])('resolves empty entry at stop %i without giving out points', (k) => {
  const { arrive, advance, w, s, street } = setup()
  // These deadlines are measured in uninterrupted activity time. A witness
  // dispatch at the curb would pause the clock and move the players.
  vi.spyOn(street.raid, 'tick').mockReturnValue(false)
  arrive(k)
  advance(91000)
  expect(['return', 'road']).toContain(w.step)
  expect(s.players.every((a) => !a.total && !a.gear.length)).toBe(true)
})

it('excludes unseated players from race results and the draft', () => {
  const { w, s, arrive, advance, street, p } = setup()
  vi.spyOn(street.raid, 'tick').mockReturnValue(false)
  arrive(0)
  street.leave(0)
  street.mount(0, 0)
  advance(85000)
  expect(w.step).toBe('race')
  p.finish = 15000
  advance()
  expect(s.order).toEqual([names[0]])
  expect(s.players[1].total).toBe(0)
})

it('separates karts finishing 17 ms apart in one simulation tick', () => {
  const { w, street, advance } = setup()
  for (let i = 0; i < 3; i++) street.mount(i, i)
  street.step('race', 200)
  for (const [i, gap] of [0.3, 0.1].entries())
    Object.assign(w.people[i], track(-gap, i ? 12.5 : 9.5), {
      gate: gates * laps - 1,
      progress: loop * laps - gap,
      speed: 12,
    })
  advance()
  expect(w.people[0].finish - w.people[1].finish).toBe(17)
  expect(rank(w, w.people[1])).toBe(1)
})

it('uses the same kart finish tiebreak for live positions, results and first prize', () => {
  const { w, s, street, advance } = setup()
  // Leave a third kart racing so the first two can still see their live positions.
  for (let i = 0; i < 3; i++) street.mount(i, i)
  street.step('race', 200)
  // Both cross at 25 ms. Dominic carries more speed beyond the beam.
  for (const [i, gap] of [0.2, 0.3].entries())
    Object.assign(w.people[i], track(-gap, i ? 12.5 : 9.5), {
      gate: gates * laps - 1,
      progress: loop * laps - gap,
      speed: i ? 12 : 8,
    })
  advance()
  const [brandon, dominic] = w.people
  expect(brandon.finish).toBeGreaterThan(0)
  expect(brandon.finish).toBe(dominic.finish)
  expect([rank(w, brandon), rank(w, dominic)]).toEqual([2, 1])
  advance(160)
  expect(s.order).toEqual(['Dominic', 'Brandon', 'Brody'])
  advance(4700)
  expect(s.turn).toBe('Dominic')
})

it.each([0, 2, 4, 6, 8])('prepares prizes at stop %i and locks first pick to the winner', (stop) => {
  const { game, s, street, w, compete, advance } = setup()
  if (stop === 0) {
    w.people.forEach((p, i) => {
      street.mount(i, i)
      p.finish = i === 1 ? 43000 : 45000 + i * 100
    })
    street.step('race', 40)
  } else {
    compete(stop)
    s.players[1].score = 10
    w.people[1].progress = 1
    s.end = w.limit = game.now + 40
  }
  advance()
  expect(w.step).toBe('places')
  expect(s.order[0]).toBe('Dominic')
  const prizes = [...s.hand]
  expect(prizes).toHaveLength(6)
  const pick = { type: 'draft', epoch: s.epoch, value: prizes[0] }
  game.input('Dominic', pick)
  advance(4700)
  expect(s.turn).toBe('Dominic')
  expect(s.end - game.now).toBe(5000)
  game.input('Dominic', pick)
  game.input('Brandon', { ...pick, epoch: s.epoch })
  expect(s.hand).toEqual(prizes)
  game.input('Dominic', { ...pick, epoch: s.epoch })
  expect(s.draftPicks).toEqual({ Dominic: prizes[0] })
  expect(s.hand).toEqual(prizes.slice(1))
})

it('keeps first prize open for a reconnecting winner until the original deadline', () => {
  const { game, w, s, advance, compete } = setup()
  compete(2)
  s.players[1].score = 10
  s.players[0].score = 9
  s.end = w.limit = game.now + 40
  advance()
  expect(s.order.slice(0, 2)).toEqual(['Dominic', 'Brandon'])
  advance(4700)
  const deadline = s.end
  const pick = { type: 'draft', epoch: s.epoch, value: s.hand[1] }
  game.drop('Dominic')
  advance(2200)
  game.input('Brandon', pick)
  game.join('Dominic', 'Returned')
  expect(s.turn).toBe('Dominic')
  expect(s.end).toBe(deadline)
  expect(s.draftPicks).toEqual({})
  advance(2799)
  game.input('Dominic', pick)
  expect(s.draftPicks).toEqual({ Dominic: pick.value })
  expect(s.turn).toBe('Brandon')
})

it('records a prize timeout at five seconds and rejects a late winner tap', () => {
  const { game, s, advance } = setup()
  s.order = ['Dominic', 'Brandon', 'Brody']
  game.draft()
  const epoch = s.epoch
  advance(4999)
  expect(s.turn).toBe('Dominic')
  advance(1)
  expect(s.turn).toBe('Brandon')
  expect(s.draftTimeouts).toEqual(['Dominic'])
  const available = [...s.hand]
  game.input('Dominic', { type: 'draft', value: available[0], epoch })
  expect(s.hand).toEqual(available)
  expect(s.players[1].gear).toHaveLength(1)
  game.input('Brandon', { type: 'draft', value: available[0], epoch: s.epoch })
  expect(s.draftTimeouts).toEqual(['Dominic'])
})

it('moves on after a solo player misses coffee while bots are ready', () => {
  const { w, arrive, advance, p } = setup(1)
  arrive(1)
  advance(91000)
  expect(['road', 'return']).toContain(w.step)
  expect(p.carry).toBe(-1)
})

it('closes check-in when the activity starts and scores only entrants', () => {
  const { w, arrive, advance, street, p, s, input } = setup()
  vi.spyOn(street.raid, 'tick').mockReturnValue(false)
  arrive(4)
  Object.assign(p, { inside: true, seat: -1 })
  advance(91000)
  w.people.forEach((_, i) => input({ use: 'text1' }, i))
  expect(w.goal).toBeGreaterThan(0)
  street.outing.use(1, 'order')
  expect(w.people[1].inside).toBe(false)
  advance(60000)
  expect(s.order).toEqual([names[0]])
})

it.each([15, 40, 50, 80])('a kart cannot ride the barrier to a lap at %i ms', (tick) => {
  const { w, p, input, advance, street } = setup()
  w.people.forEach((_, i) => street.mount(i, i))
  street.step('race', 100000)
  for (let ms = 0; ms < 100000 && !p.finish; ms += tick) {
    input({ go: 1 })
    advance(tick, tick)
  }
  expect(p.finish).toBe(0)
  expect(p.gate).toBeLessThan(10)
})

it('blocked footsteps stay quiet while sidestepping still makes noise', () => {
  const { arrive, p, w, input, advance, me } = setup()
  arrive(9)
  Object.assign(p, { seat: -1, x: stopX(w.trip) + 5, z: -11.51, yaw: Math.PI })
  for (let i = 0; i < 135; i++) {
    input({ go: 1 })
    advance()
  }
  expect(p.speed).toBeCloseTo(0)
  expect(me.noise).toBe(0)
  input({ steer: 1, go: 1 })
  advance(200)
  expect(me.noise).toBeGreaterThan(0)
})

it.each([0, 1, 2])('bots can tiptoe to bed on skill %i and make noise if running', (skill) => {
  const { arrive, advance, s, w } = setup(1)
  s.skill = skill
  arrive(9)
  Object.assign(w.people[1], { seat: -1, z: -22.01, x: stopX(w.trip) })
  advance(120)
  expect(s.players[1].noise).toBeGreaterThan(0)
  advance(26000)
  expect(s.players.slice(1).every((a) => a.passed)).toBe(true)
})

it.each([
  { pool: [1, 2], item: 2 },
  { pool: [2, 1], item: 2 },
  { pool: [0, 2], item: 0 },
  { pool: [0, 1], item: 0 },
])('uses the advertised item with Brain Freeze and pool $pool', ({ pool, item }) => {
  const { s, me, input, arrive } = setup()
  arrive(5)
  s.pool = pool
  me.status = 'Brain Freeze'
  input({ use: 'power' })
  expect(me.power).toBe(item)
  expect(!me.status).toBe(item === 0)
})

it('expires Warmers when the squad clears', () => {
  const { s, me, input, arrive, w, advance, street } = setup()
  s.sus = 100
  s.pool = [0, 1]
  arrive(0)
  street.startSquad()
  advance(400)
  input({ use: 'power' })
  expect(me.power).toBe(1)
  w.people.forEach((q) => (q.hiddenUntil = 26000))
  advance(26000)
  expect(me.power).toBe(-1)
  expect(me.used).toBe(true)
})

it('records the laser shot on the shooter, never on a stunned target', () => {
  const { game, me, p, w, compete, input, advance } = setup()
  compete(2)
  advance(3100)
  const target = w.people[1]
  target.z = -15
  w.people.slice(2).forEach((q) => (q.x += 3))
  input({ use: 'fire', pitch: -0.16 })
  expect(me.score).toBe(1)
  expect(target.until).toBeGreaterThan(p.until)
  expect(p.firedAt).toBe(game.now)
  expect(target.firedAt).toBeUndefined()
})

it('requires adjusting height between axe throws for a perfect score', () => {
  const playThrows = (angles: number[]) => {
    const { p, compete, input, advance, me } = setup()
    compete(4)
    p.z = -18
    for (const pitch of angles) {
      input({ use: 'throw', pitch })
      advance(1400)
    }
    expect(p.tries).toBe(3)
    return me.score
  }
  expect(playThrows([0.25, 0.25, 0.25])).toBeLessThan(30)
  expect(playThrows([0.25, 0.3, 0.21])).toBe(30)
})

it.each([0, 1, 2])('bull riders have finite reaction times on skill %i', (skill) => {
  const { s, compete, advance } = setup(1)
  s.skill = skill
  compete(8)
  advance(28500)
  const scores = s.players.slice(1).map((a) => a.score)
  expect(new Set(scores).size).toBeGreaterThan(1)
  expect(Math.max(...scores)).toBeGreaterThan(s.players[0].score)
})

it.each([0, 1, 2])('program %i keeps a varied field and rewards quicker reads over a full ride', (program) => {
  const totals = [0, 1, 2].map((skill) => {
    const { s, w, compete, advance } = setup(1)
    w.voiceSeed = program
    s.skill = skill
    compete(8)
    advance(28500)
    const field = () => s.players.slice(1).map((a) => a.score)
    expect(new Set(field()).size).toBeGreaterThan(1)
    advance(29000)
    expect(new Set(field()).size).toBeGreaterThan(1)
    // Every point is time spent on the bull. Even expert bots can fall.
    expect(w.people.slice(1).some((p) => p.tries > 0)).toBe(true)
    expect(Math.max(...field())).toBeLessThanOrEqual(575)
    return field().reduce((sum, points) => sum + points, 0)
  })
  expect(totals[2]).toBeGreaterThan(totals[1])
  expect(totals[1]).toBeGreaterThan(totals[0])
})

it('some bots are detected but most evade the search', () => {
  let caught = 0
  for (let trip = 0; trip < 10; trip++)
    for (let pattern = 0; pattern < 3; pattern++) {
      const { s, arrive, advance, w } = setup(1, 12 + trip * 3 + pattern)
      s.sus = 100
      arrive(trip)
      w.pattern = pattern
      advance(24000)
      caught += s.players.slice(1).filter((a) => a.caught).length
    }
  expect(caught).toBeGreaterThan(0)
  expect(caught).toBeLessThan(50)
}, 15000)

it('recovers from a kart collision and finishes with ordinary steering', () => {
  const { w, p, input, advance, street, s } = setup()
  street.mount(0, 0)
  street.step('race', 100000)
  // Hold straight into the outside rail, then steer back onto the racing line.
  for (let n = 1; n <= 100; n++) {
    input({ go: 1 })
    advance()
  }
  expect(p.x).toBeGreaterThan(70)
  expect(p.speed).toBeLessThan(2)
  for (let n = 101; n < 3200 && !p.finish; n++) {
    input(play(s, 0, n))
    advance()
  }
  expect(p.gate).toBe(30)
  expect(p.finish).toBeGreaterThan(0)
})

it.each([1, 2, 4, 6, 8])('bots use the doorway if the squad interrupts the walk out of stop %i', (stop) => {
  const { street, w, s, advance, arrive } = setup(1)
  s.skill = 2
  arrive(stop)
  w.people.forEach((p, i) => {
    const q = station(w, i)
    Object.assign(p, q, { seat: -1, inside: true })
    if (stop === 1) Object.assign(p, { x: q.x + (i - 2.5) * 1.3, z: -18 })
    if (stop === 2)
      Object.assign(p, { x: q.x + [2, -6, 2.37, -2.34, 6, 1.08][i], z: [-10, -19, -5.8, -6, -19, -14.4][i] })
  })
  street.nextLeg()
  street.startSquad()
  advance(13500)
  expect(w.raid?.interrupted).toBe('return')
  expect(w.raid?.hidden.slice(1).some(Boolean)).toBe(true)
  advance(12000)
  expect(w.step).toBe('return')
})
it('routes opening squad responders around the van from both sides and the rear', () => {
  const { w, s, street, advance } = setup(1)
  s.skill = 2
  street.sit(1, 0)
  street.sit(2, 1)
  Object.assign(w.people[3], { x: 0, z: 4 })
  Object.assign(w.people[4], { x: -3, z: -10 })
  Object.assign(w.people[5], { x: 5.9, z: -3.4 })
  w.openingAlert = true
  street.startSquad()
  advance(2300)
  expect(w.people.every((q) => q.seat === -1)).toBe(true)
  advance(9700)
  expect(w.people.slice(1).filter((q) => q.stance).length).toBeGreaterThan(1)
  expect(w.raid?.hidden.slice(1).some(Boolean)).toBe(true)
})
it('keeps the full day playable after a driver handover and a steered race', () => {
  const { w, s, game, advance, input, me } = setup(2)
  let dropped = false
  for (let n = 1; n <= 41000 && s.phase !== 'RECAP'; n++) {
    if (!dropped && w.step === 'road' && w.van.x > 15) {
      game.drop(names[0])
      dropped = true
    }
    if (dropped && w.parked && !me.online) {
      game.join(names[0], 'Returned')
      game.drop(names[1])
    }
    for (let i = 0; i < 2; i++) {
      if (!s.players[i].online) continue
      if (s.phase === 'WORLD') input(play(s, i, n, game.now), i)
      if (s.phase === 'DRAFT' && s.turn === names[i])
        game.input(names[i], { type: 'draft', epoch: s.epoch, value: s.hand[0] })
    }
    advance()
  }
  expect(dropped).toBe(true)
  expect(s.phase, w.step + ' at ' + w.sign).toBe('RECAP')
  expect(me.passed).toBe(true)
  expect(me.gear).toHaveLength(5)
}, 15000)

it('helps line up a stopped vehicle inside the centre of the pier bay', () => {
  const { street, w, p, input } = setup()
  street.step('road')
  w.stop = w.trip = 6
  p.seat = 0
  Object.assign(w.van, { x: 1216.7, z: -30.3, yaw: 0.95, speed: 0 })
  input({ use: 'park' })
  expect(w.parked).toBe(true)
  expect(w.van.yaw).toBeCloseTo(Math.PI / 2)
})
