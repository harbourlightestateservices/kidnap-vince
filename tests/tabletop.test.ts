import { describe, expect, it } from 'vitest'
import { practice, type Festival } from '../shared/festival/index.ts'
import game from '../shared/festival/tabletop.ts'
import { names } from '../shared/data.ts'
import { place } from '../shared/city.ts'
import { stateFor } from '../server/festival/index.ts'
import { setup as city } from './city-helper.ts'
import {
  boardNames,
  choices,
  drop,
  gain,
  roads,
  toMove,
  type Tabletop,
} from '../shared/festival/tabletop-rules.ts'

function setup(n = 1, seed = 51) {
  const m = practice(62, game.duration, seed)
  m.people.forEach((p, i) => {
    p.active = i < n
    p.bot = false
  })
  const d = game.init(m)
  const act = (i: number, cmd: string) => game.act(d, m, i, cmd)
  const tick = (ms = 40) => {
    m.elapsed += ms
    return game.tick(d, m, ms / 1000)
  }
  const until = (condition: () => boolean) => {
    while (!condition() && m.elapsed < m.duration && !tick()) {
      /* room clock */
    }
    expect(condition()).toBe(true)
  }
  const move = (cell: number) => act(d.turn, toMove(d, cell))
  const start = (id: number) => {
    for (let i = 0; i < n; i++) act(i, 'vote:' + id)
    until(() => d.phase === 'turn')
    expect(d.board?.kind).toBe(boardNames[id])
  }
  return { m, d, act, tick, until, move, start }
}

describe('Table for Six', () => {
  it.each([1, 2])(
    'defends repeated drops on level %i without changing what an individual chip is worth',
    (level) => {
      function play(seed: number, smart: boolean) {
        const { m, d, start, tick, move } = setup(1, seed * 839129)
        m.difficulty = level
        start(1)
        const b = d.board!
        if (b.kind !== 'Star Stack') throw Error('Wrong board')
        while (m.elapsed < m.duration && !tick(80)) {
          if (d.turn !== 0 || d.phase !== 'turn') continue
          const options = choices(d)
          const value = (k: number) => gain(b, k, 0).points - 0.015 * Math.abs(k - 2)
          const k = smart ? options.sort((a, b) => value(b) - value(a))[0] : options[0]
          const before = d.points[0],
            points = gain(b, k, 0).points
          move(k)
          expect(d.points[0] - before).toBe(points)
        }
        expect(d.plays[0]).toBe(d.rounds)
        return game.rank(d, m)[0].score
      }
      const blind = Array.from({ length: 24 }, (_, i) => play(i + 1, false))
      const aiming = Array.from({ length: 24 }, (_, i) => play(i + 1, true))
      expect(blind.filter((n) => n >= 90).length).toBeLessThan(6)
      expect(blind.filter((n) => n >= 60).length).toBeLessThan(18)
      expect(aiming.filter((n) => n >= 60).length).toBeGreaterThan(12)
      expect(aiming.reduce((a, b) => a + b)).toBeGreaterThan(blind.reduce((a, b) => a + b))
    },
  )
  it('counts one vote per active player, allows a change, and ignores leavers and invalid commands', () => {
    const { m, d, act, tick } = setup(4)
    m.elapsed = -1
    act(0, 'vote:1')
    m.elapsed = 500
    for (const cmd of ['vote', 'vote:4', 'vote:03', 'vote:1.5', 'vote:2\n', '1:1']) act(0, cmd)
    act(5, 'vote:0')
    m.people[1].locked = true
    act(1, 'vote:0')
    expect(d.votes.every((v) => v === -1)).toBe(true)
    m.people[1].locked = false
    act(0, 'vote:0')
    act(0, 'vote:1')
    act(1, 'vote:1')
    act(2, 'vote:2')
    expect(d.phase).toBe('vote')
    m.people[3].active = false
    tick()
    expect(d.order).not.toContain(3)
    expect(d.board?.kind).toBe('Star Stack')
    act(2, 'vote:3')
    expect(d.board?.kind).toBe('Star Stack')
  })

  it('accepts only one legal move from the current seat and rejects stale packets on its next turn', () => {
    const { d, m, start, move, act, until } = setup(2)
    start(0)
    const board = d.board!
    if (board.kind !== 'Pearl Cove') throw Error()
    const i = d.turn,
      other = d.order.find((j) => j !== i)!
    const legal = choices(d)
    const k = legal[0],
      packet = toMove(d, legal[1])
    const snapshot = JSON.stringify(d)
    act(other, toMove(d, k))
    act(i, toMove(d, board.pawns[i]))
    for (const cmd of ['0:0', toMove(d, 99), toMove(d, k) + ' ', toMove(d, -1)]) act(i, cmd)
    m.people[i].locked = true
    move(k)
    m.people[i].locked = false
    expect(JSON.stringify(d)).toBe(snapshot)
    const pts = board.pearls[k]
    move(k)
    expect(board.pawns[i]).toBe(k)
    expect(d.points[i]).toBe(pts)
    expect(board.pearls[k]).toBe(0)
    move(legal[1])
    until(() => d.phase === 'turn' && d.turn === other)
    move(choices(d)[0])
    until(() => d.phase === 'turn' && d.turn === i)
    act(i, packet)
    expect(d.points[i]).toBe(pts)
    expect(d.phase).toBe('turn')
  })

  it('uses neighbouring rafts first and carries a stranded boat to the nearest fresh raft', () => {
    const { d, start } = setup()
    start(0)
    const b = d.board!
    if (b.kind !== 'Pearl Cove') throw Error()
    expect(choices(d).sort((a, b) => a - b)).toEqual([17, 21, 23])
    b.pearls.fill(0)
    b.pearls[24] = b.pearls[4] = b.pearls[12] = 3
    expect(choices(d)).toEqual([12, 24])
  })

  it('drops to the lowest space, pays for touching chips and each new straight triple, and forbids full columns', () => {
    const { d, start, move } = setup()
    start(1)
    const b = d.board!
    if (b.kind !== 'Star Stack') throw Error()
    const last = b.slots.length - 1
    b.slots[last - 1] = b.slots[last - 2] = d.turn
    expect(drop(b, 5)).toBe(last)
    expect(gain(b, 5, d.turn).points).toBe(4)
    for (let k = 0; k <= last; k += 6) b.slots[k] = 6
    expect(drop(b, 0)).toBe(-1)
    expect(choices(d)).not.toContain(0)
    move(5)
    expect(d.points[0]).toBe(4)
    expect(drop(b, 5)).toBe(last - 6)
    expect(d.last?.cells.slice().sort((a, b) => a - b)).toEqual([last - 2, last - 1, last])
  })

  it('finishes two city blocks with a single shared road', () => {
    const { d, start, move } = setup()
    start(2)
    const b = d.board!
    if (b.kind !== 'Lantern Lane') throw Error()
    const left = roads(b, 0),
      right = roads(b, 1)
    const edge = left.find((k) => right.includes(k))!
    b.edges.fill(-1)
    for (const k of [...left, ...right]) if (k !== edge) b.edges[k] = 6
    move(edge)
    expect(d.last?.cells).toEqual([0, 1])
    expect(d.points[0]).toBe(2)
    expect(b.lots.slice(0, 2)).toEqual([0, 0])
    expect(b.edges[edge]).toBe(0)
  })

  it('keeps face-down tiles and bot memory private, including after a failed match', () => {
    const { d, start, move, until } = setup(2)
    start(3)
    const b = d.board!
    if (b.kind !== 'Match Catch') throw Error()
    const other = b.faces.findIndex((x) => x !== b.faces[0])
    const mate = b.faces.indexOf(b.faces[0], 1)
    const visible = () => {
      const v = game.view!(d, -1).board!
      if (v.kind !== 'Match Catch') throw Error()
      expect(v.memory).toEqual([])
      return v.faces.flatMap((x, i) => (x >= 0 ? [i] : []))
    }
    expect(visible()).toEqual([])
    move(0)
    expect(visible()).toEqual([0])
    const serial = d.serial
    move(0)
    expect(d.serial).toBe(serial)
    move(other)
    expect(visible()).toEqual([0, other])
    expect(d.points[d.turn]).toBe(0)
    until(() => d.phase === 'turn')
    expect(visible()).toEqual([])
    const i = d.turn
    move(0)
    move(mate)
    expect(d.points[i]).toBe(1)
    until(() => d.phase === 'turn')
    expect(choices(d)).not.toContain(0)
    expect(choices(d)).not.toContain(mate)
  })

  it('passes an expired turn without scoring and lets Reese take over if only one human remains', () => {
    const { d, m, start, act, tick, until } = setup(2)
    start(0)
    const i = d.turn
    m.elapsed = d.until
    act(i, toMove(d, choices(d)[0]))
    tick()
    expect(d.points[i]).toBe(0)
    until(() => d.phase === 'turn' && d.turn !== i)
    const previous = d.turn
    m.people[previous].active = false
    tick()
    expect(d.house).toBe(previous)
    until(() => d.points[previous] > 0)
    expect(game.rank(d, m).map((r) => r.i)).toEqual([i])
  })

  it.each([0, 1, 2, 3])('never pays an idle solo player for game %i', (id) => {
    const { m, d, start, tick } = setup()
    start(id)
    while (m.elapsed < m.duration && !tick()) {
      /* no moves */
    }
    expect(m.elapsed).toBeLessThan(m.duration)
    expect(game.rank(d, m)).toMatchObject([{ i: 0, score: 0, perfect: false }])
  })

  it.each([0, 1, 2, 3])('completes game %i for 1 to 6 players on one serializable board', (id) => {
    for (let n = 1; n <= 6; n++) {
      const { m, d, start, tick } = setup(n, n * 343 + id)
      start(id)
      m.people.forEach((p) => (p.bot = true))
      const desks = d.order.slice()
      expect(desks.length).toBe(Math.max(2, n))
      while (m.elapsed < m.duration && !tick()) {
        /* bot decisions use only public information */
      }
      expect(m.elapsed).toBeLessThan(m.duration)
      const standings = game.rank(JSON.parse(JSON.stringify(d)) as Tabletop, m)
      expect(standings).toHaveLength(n)
      for (const [j, row] of standings.entries()) {
        expect(row.detail).toContain(boardNames[id])
        expect(row.score).toBeGreaterThanOrEqual(0)
        expect(row.score).toBeLessThanOrEqual(100)
        expect(row.perfect).toBe(row.score >= 90)
        if (j > 0) expect(row.score).toBeLessThanOrEqual(standings[j - 1].score)
      }
      if (id === 0 || id === 1) expect(new Set(desks.map((i) => d.plays[i]))).toEqual(new Set([d.rounds]))
      if (id === 2) {
        const b = d.board!
        if (b.kind !== 'Lantern Lane') throw Error()
        expect(d.points.reduce((a, b) => a + b)).toBe(b.lots.length)
      }
    }
  })
})

function visit(n: number, guests = n) {
  const { t, w, s, game: room, use } = city(3, n),
    venue = place(62)
  Object.assign(w.van, { x: venue.x - 2, z: venue.road + 2.5, yaw: Math.PI / 2, speed: 0 })
  t.syncSeats()
  for (let i = 0; i < guests; i++) {
    use('visit:enter', i)
    use('visit:counter', i)
    use(i ? 'visit:join:' + w.city!.guests![0].session : 'visit:invite', i)
  }
  use('visit:start')
  const read = (i = 0) => stateFor(s, names[i], t).world!.festival as Festival<Tabletop> | undefined
  const wait = (ms: number) => {
    for (let t = 0; t < ms; t += 40) room.advance(room.now + 40)
  }
  expect(read()?.kind).toBe('tabletop')
  wait(4720)
  return { t, w, s, read, use, wait }
}

describe('Lounge visits in the authoritative room', () => {
  it('keeps a shared flip private to invited players and freezes it through a raid', () => {
    const { t, w, read, use, wait } = visit(4, 3)
    expect(read(3)).toBeUndefined()
    use('fest:vote:3', 0)
    use('fest:vote:0', 1)
    use('fest:vote:3', 2)
    const turn = read()!.data.turn
    use('fest:' + toMove(read()!.data, 0), turn)
    const first = read()!
    const b = first.data.board!
    if (b.kind !== 'Match Catch') throw Error()
    expect(b.faces.filter((k) => k >= 0)).toHaveLength(1)
    for (let i = 0; i < 3; i++) expect(read(i)!.data.board).toEqual(b)
    expect(read(3)).toBeUndefined()
    expect(w.step).toBe('road')
    t.startSquad()
    expect(read()).toBeUndefined()
    wait(2000)
    t.raid.finish()
    // Wait out the raid's "Area clear" banner on the street clock.
    for (let n = 0; n < 50 && w.raid; n++) wait(40)
    wait(160)
    const after = read()!
    expect(after.elapsed - first.elapsed).toBeLessThanOrEqual(441)
    expect(after.data.board).toEqual(b)
    expect(after.data.serial).toBe(first.data.serial)
    use('fest:' + toMove(after.data, 1), turn)
    expect(read()!.data.phase).toBe('show')
  })

  it('lets six friends vote and play a full shared board, then grants optional venue rewards', () => {
    const { w, s, read, use, wait } = visit(6)
    for (let i = 0; i < 6; i++) use('fest:vote:1', i)
    const d = read()!.data
    expect(new Set(d.order).size).toBe(6)
    expect(d.house).toBe(-1)
    for (let j = 0; j < 30; j++) {
      const turn = read()!.data.turn
      expect(turn).toBe(d.order[j % 6])
      expect(read(turn)!.data.phase).toBe('turn')
      use('fest:' + toMove(read(turn)!.data, turn), turn)
      wait(800)
    }
    wait(3000)
    expect(w.city!.visited).toContain(62)
    expect(w.city!.done).not.toContain(62)
    expect(w.city!.sessions).toHaveLength(0)
    for (let i = 0; i < 6; i++) {
      expect(read(i)).toBeUndefined()
      const result = w.city!.guests![i].result!
      expect(result.rows).toHaveLength(6)
      expect(result.rows.every((r) => r.perfect && r.score === 100)).toBe(true)
      expect(s.players[i].cash).toBeGreaterThan(45)
    }
  })

  it('skips a departing player, clears the host invite and continues with a house opponent', () => {
    const { w, read, use, wait } = visit(3)
    for (let i = 0; i < 3; i++) use('fest:vote:0', i)
    const original = read()!.data.turn
    use('visit:quit', original)
    wait(80)
    expect(read(original)).toBeUndefined()
    const a = (original + 1) % 3,
      b = (original + 2) % 3
    expect(read(a)!.data.order).toHaveLength(2)
    expect(read(a)!.data.turn).not.toBe(original)
    use('visit:leave', b)
    wait(80)
    expect(read(a)!.data.house).toBe(b)
    expect(w.city!.sessions![0].host).toBe(a)
  })
})

describe('Shared tabletop rules', () => {
  it('breaks a tied ballot only among leaders and accepts the plurality when a player is away', () => {
    const table = setup(4)
    for (const i of [0, 1, 2, 3]) table.act(i, 'vote:' + (i % 2 ? 1 : 3))
    expect(['Star Stack', 'Match Catch']).toContain(table.d.board?.kind)
    const { d, act, until } = setup(3)
    act(0, 'vote:2')
    act(2, 'vote:2')
    until(() => d.phase === 'turn')
    expect(d.board?.kind).toBe('Lantern Lane')
  })

  it('counts diagonal and overlapping triples without wrapping between rows', () => {
    const { d, start } = setup()
    start(1)
    const b = d.board!
    if (b.kind !== 'Star Stack') throw Error()
    b.slots.fill(-1)
    // A row break between 23 and 24 must never count as a neighbour.
    for (const k of [22, 23, 25, 26, 27, 28]) b.slots[k] = 0
    expect(gain(b, 0, 0).points).toBe(4)
    expect(gain(b, 5, 0).points).toBe(6)
    b.slots.fill(-1)
    for (const k of [24, 25, 27, 28]) b.slots[k] = 0
    expect(gain(b, 2, 0).points).toBe(11)
    b.slots.fill(-1)
    for (const k of [19, 12, 21, 16]) b.slots[k] = 0
    expect(gain(b, 2, 0).points).toBe(8)
  })

  it('normalizes raw results with separate clear and gold thresholds at all table sizes', () => {
    for (let id = 0; id < 4; id++)
      for (let n = 1; n <= 6; n++) {
        const { d, m, start } = setup(n)
        start(id)
        expect(d.clear).toBeGreaterThan(0)
        expect(d.gold).toBeGreaterThan(d.clear)
        const rating = (points: number) => {
          d.points[0] = points
          return game.rank(d, m).find((row) => row.i === 0)!
        }
        expect(rating(d.clear - 1).score).toBeLessThan(60)
        expect(rating(d.clear).score).toBe(60)
        expect(rating(d.gold - 1).perfect).toBe(false)
        expect(rating(d.gold)).toMatchObject({ score: 90, perfect: true })
        expect(rating(d.gold * 2).score).toBe(100)
      }
  })

  it('hides a missed first flip when time runs out and never gives away a pair', () => {
    const { d, m, start, move, tick, until } = setup(2)
    start(3)
    const b = d.board!
    if (b.kind !== 'Match Catch') throw Error()
    const original = d.turn
    move(0)
    const packet = toMove(d, b.faces.indexOf(b.faces[0], 1))
    m.elapsed = d.until
    game.act(d, m, original, packet)
    tick()
    until(() => d.phase === 'turn')
    expect(d.turn).not.toBe(original)
    expect(d.points[original]).toBe(0)
    expect(b.first).toBe(-1)
    expect(b.claimed.every((i) => i === -1)).toBe(true)
    const view = game.view!(d, original).board!
    if (view.kind !== 'Match Catch') throw Error()
    expect(view.faces.every((k) => k === -1)).toBe(true)
  })
})
