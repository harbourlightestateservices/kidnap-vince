// Run with node --import tsx against a loopback GAME_TEST=1 GAME_SPEED=1 dev
// room. The scenario starts at the desk. Only socket controls move athletes.
import { Client } from '@colyseus/sdk'
import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
import { activeTime, bell, flight, liftSide, readyAt, target } from '../shared/festival/workout.ts'

const base = new URL(process.env.BASE ?? 'http://127.0.0.1:4781/')
assert(['localhost', '127.0.0.1'].includes(base.hostname))
const plans = ['box', 'bench', 'row', 'wall', 'all', 'pro']
const crew = []
async function until(check, timeout = 10000) {
  const end = Date.now() + timeout
  while (!check()) {
    if (Date.now() > end) throw Error(String(check))
    await wait(40)
  }
}

async function join(i) {
  const client = new Client(base.origin)
  const nick = 'Gym ' + (i + 1)
  const room = i
    ? await client.joinById(crew[0].room.roomId, { nick })
    : await client.create('crew', { nick, seed: 441, scenario: 152, listed: false })
  room.reconnection.enabled = false
  let seq = 0,
    last = -10000
  const send = (type, value) => room.send('act', { type, value, epoch: seat.s.epoch, at: seat.now })
  const seat = { room, send }
  crew.push(seat)
  room.onMessage('welcome', () => {})
  room.onMessage('checkpoint', () => {})
  room.onMessage('state', ({ s, now }) => {
    seat.s = s
    seat.now = now
    const f = s.world?.festival
    if (!f || f.kind !== 'workout' || f.elapsed < 150) return
    const d = f.data,
      p = d.players[i],
      move = p.station
    const control = (use, steer = 0) => {
      last = now
      send('control', { steer, seq: ++seq, go: 0, yaw: 0, pitch: 0, use: use && 'fest:' + use })
    }
    if (!move) {
      if (!p.plan && now > last + 250) control('pick:' + plans[i])
      return
    }
    const t = f.elapsed - bell(d)
    if (t < 100 || t >= activeTime || p.locked || now < last + 95) return
    const prefix = move.type + ':' + d.set + ':'
    if (move.type === 'box' && t >= move.ready + 210) control(prefix + move.cue[move.step])
    if (move.type === 'bench' && now >= last + 210) control('', liftSide(move, d.set, t))
    if (move.type === 'row') {
      if (move.held < 0 && t >= readyAt(move) + 140) control(prefix + 'pull')
      if (move.held >= 0 && t >= move.held + move.target - 30) control(prefix + 'release')
    }
    if (move.type === 'wall' && t >= readyAt(move) + 210) {
      const q = target(d.seed, d.set, t + flight)
      control(prefix + q.x + ':' + q.y)
    }
  })
  await until(() => seat.s)
}

try {
  for (let i = 0; i < 6; i++) await join(i)
  for (const player of crew) player.send('ready')
  await until(() => crew[0].s.players.every((p) => p.ready))
  crew[0].send('start')
  await until(() => crew.every((a) => a.s.world?.festival?.data?.set === 0), 20000)
  for (const { s } of crew)
    assert.deepEqual(
      s.world.festival.data.players.map((a) => a.plan),
      plans,
    )
  const results = () => crew.map(({ s }, i) => s.world?.city?.guests?.[i]?.result)
  await until(() => results().every(Boolean), 75000)
  const cards = results()
  const rows = cards[0].rows
  assert.equal(new Set(rows.map(({ i }) => i)).size, 6)
  for (const [i, card] of cards.entries()) {
    assert.deepEqual(card.rows, rows)
    const mine = rows.find((a) => a.i === i)
    console.log(plans[i], mine.score, mine.detail, card.benefit)
    assert.ok(mine.score >= 90 && mine.score <= 100 && mine.perfect)
    assert.equal(card.best, mine.score)
    assert.match(card.benefit, /\+\$10/)
    assert.ok(mine.detail.includes('★'))
  }
} finally {
  await Promise.all(crew.map((a) => a.room.leave()))
}
