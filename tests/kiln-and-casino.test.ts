import { expect, it } from 'vitest'
import { beginFestival, stateFor } from '../server/festival'
import type { PokerState } from '../shared/festival/poker'
import { pieceAt, type PotteryState } from '../shared/festival/pottery'
import { names } from '../shared/data'
import { setup } from './city-helper'

// Exercise the same command, room snapshot and reconnect path as a six-seat room.
function atEvent(stop: 10 | 11) {
  const { s, game, t, w, use } = setup(6, 6)
  w.stop = w.trip = stop
  for (const p of w.people)
    Object.assign(p, { seat: -1, kart: -1, held: -1, carry: -1, inside: true, stamp: 0 })
  expect(beginFestival(t)).toBe(true)
  const event = w.festival!
  const run = (ms: number) => {
    for (let n = 0; n < ms; n += 40) game.advance(game.now + 40)
  }
  run(5800)
  function interrupt(i: number, command: string) {
    const before = JSON.stringify(event)
    t.startSquad()
    expect(w.raid?.interrupted).toBe('activity')
    use('fest:' + command, i)
    run(1500)
    expect(JSON.stringify(event)).toBe(before)
    t.raid.finish()
    run(1600)
    expect(w.step).toBe('activity')
    game.drop(names[i])
    expect(game.join(names[i], names[i])).toBe(names[i])
    expect(w.festival?.kind).toBe(event.kind)
  }
  return { s, t, event, run, use, interrupt }
}

it('restores only your hole cards on rejoin, then accepts the live turn once', () => {
  const { s, t, event, interrupt, use } = atEvent(10)
  const d = event.data as PokerState
  const i = d.turn
  const read = (who: string) => stateFor(s, who, t).world!.festival!.data as PokerState
  expect(i).toBeGreaterThanOrEqual(0)
  const own = read(names[i]).seats[i].hole
  expect(own).toHaveLength(2)
  const cmd = d.serial + ':raise:100'
  interrupt(i, cmd)
  expect(d.turn).toBe(i)
  const back = read(names[i])
  expect(back.seats[i].hole).toEqual(own)
  expect(back.seats.flatMap((q) => q.hole)).toHaveLength(2)
  expect(back.reserve).toEqual([])
  expect(read('').seats.every((q) => !q.hole.length)).toBe(true)
  expect(read(names[(i + 1) % 6]).seats[i].hole).toEqual([])
  use('fest:' + cmd, i)
  use('fest:' + cmd, i)
  expect(d.seats[i]).toMatchObject({ stack: 900, moves: 1, raises: 1 })
})

it('preserves centred bands through an interruption and banks a quick finish just once', () => {
  const { event, interrupt, use, run } = atEvent(11)
  const d = event.data as PotteryState
  const p = d.crew[0]
  for (const [k, width] of pieceAt(d.seed, 0).shape.entries()) {
    use('fest:pull:0:' + k + ':' + width)
    run(1040)
  }
  expect(p).toMatchObject({ band: 3, exact: 7 })
  interrupt(0, 'fire:0')
  expect(p).toMatchObject({ band: 3, exact: 7, made: 0 })
  use('fest:fire:0')
  use('fest:stamp:0')
  use('fest:fire:0')
  expect(p).toMatchObject({ made: 1, rushed: true, stars: 0, quality: 300 })
  run(1500)
  expect(p).toMatchObject({ made: 1, band: 0, exact: 0 })
})
