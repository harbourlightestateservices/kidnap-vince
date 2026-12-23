// Run with node --import tsx against the local GAME_TEST=1, GAME_SPEED=1 dev
// server. Only the walk to the lounge is staged. All moves travel by socket.
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { Client } from '@colyseus/sdk'
import {
  boardNames,
  boardRating,
  choices,
  gain,
  lanePlan,
  toMove,
} from '../shared/festival/tabletop-rules.ts'

const base = new URL(process.env.BASE || 'http://127.0.0.1:4783/')
assert(['localhost', '127.0.0.1'].includes(base.hostname))

async function until(test, timeout = 12000) {
  const deadline = Date.now() + timeout
  while (!test()) {
    assert(Date.now() < deadline, 'Timeout waiting for ' + test)
    await delay(35)
  }
}

function select(d, seen) {
  const b = d.board
  const moves = choices(d)
  function value(k) {
    switch (b.kind) {
      case 'Pearl Cove':
        return b.pearls[k]
      case 'Star Stack':
        return gain(b, k, d.turn).points
      case 'Lantern Lane': {
        const p = lanePlan(b, k)
        return p.closed.length * 4 - (p.double ? 3 : p.exposed.length)
      }
      case 'Match Catch':
        if (!seen.has(k)) return 1
        if (b.first >= 0) return seen.get(k) === seen.get(b.first) ? 2 : 0
        return moves.some((j) => j !== k && seen.get(j) === seen.get(k)) ? 2 : 0
    }
  }
  return moves.sort((a, b) => value(b) - value(a))[0]
}

async function play(id, count) {
  const players = [],
    seen = new Map()
  try {
    for (let i = 0; i < count; i++) {
      const api = new Client(base.origin)
      const nick = 'Lounge ' + (i + 1)
      const room = i
        ? await api.joinById(players[0].room.roomId, { nick })
        : await api.create('crew', { nick, scenario: 162, seed: 150 + id, listed: false })
      room.reconnection.enabled = false
      const seat = {
        room,
        seq: 0,
        send(type, value) {
          room.send('act', { type, value, epoch: seat.s.epoch, at: seat.now })
        },
        choose(cmd) {
          seat.send('control', { steer: 0, go: 0, yaw: 0, pitch: 0, seq: ++seat.seq, use: 'fest:' + cmd })
        },
      }
      players.push(seat)
      room.onMessage('welcome', () => {})
      room.onMessage('checkpoint', () => {})
      room.onMessage('state', ({ s, now }) => {
        seat.s = s
        seat.now = now
        seat.event = s.world?.festival
        const board = seat.event?.data.board
        if (board?.kind === 'Match Catch') {
          assert.deepEqual(board.memory, [])
          board.faces.forEach((face, k) => {
            if (k === board.first || k === board.second) {
              assert(face >= 0)
              if (i === 0) seen.set(k, face)
            } else assert.equal(face, -1, 'Face-down picture leaked')
          })
        }
      })
      await until(() => seat.s)
    }
    const host = players[0]
    for (const seat of players) seat.send('ready')
    await until(() => host.s.players.filter((p) => p.ready && p.online).length === count)
    host.send('start')
    await until(() => players.every((p) => p.event?.kind === 'tabletop' && p.event.elapsed > 200), 20000)
    for (const p of players) p.choose('vote:' + id)
    let previous = 0,
      final
    for (;;) {
      await until(() => {
        const d = host.event?.data
        return (
          d &&
          (d.phase === 'end' || (d.phase === 'turn' && d.serial > previous)) &&
          players.every((p) => p.event?.data.phase === d.phase && p.event.data.serial === d.serial)
        )
      })
      const d = host.event.data
      for (const p of players) assert.deepEqual(p.event.data, d)
      assert.equal(d.board.kind, boardNames[id])
      assert.equal(d.order.length, count)
      assert(d.missed.every((n) => n === 0))
      if (d.phase === 'end') {
        final = d
        break
      }
      previous = d.serial
      const k = select(d, seen)
      assert(Number.isInteger(k))
      players[d.turn].choose(toMove(d, k))
    }
    const results = () => players.map((p, i) => p.s.world?.city?.guests?.[i]?.result)
    await until(() => results().every(Boolean))
    const rows = results()[0].rows
    assert.equal(new Set(rows.map(({ i }) => i)).size, count)
    for (const [i, result] of results().entries()) {
      assert.deepEqual(result.rows, rows)
      const row = rows.find((r) => r.i === i)
      assert(row.detail.includes(boardNames[id]))
      assert.equal(row.score, boardRating(final, i))
    }
    if (id < 2) assert(final.order.every((i) => final.plays[i] === final.rounds))
    if (id === 2) assert(!final.board.lots.includes(-1))
    if (id === 3) assert(!final.board.claimed.includes(-1))
    console.log(
      boardNames[id],
      count,
      'seats,',
      previous,
      'moves, ratings',
      rows.map((r) => r.score),
    )
  } finally {
    await Promise.all(players.map(({ room }) => room.leave()))
  }
}

for (const id of (process.argv[2] ?? '0,1,2,3').split(',').map(Number)) await play(id, [3, 6, 4, 6][id])
