// The browser can stop consuming state while its WebSocket remains writable.
// Hold one player's receipts, keep driving, then catch up in one snapshot.
import assert from 'node:assert/strict'
import { Client } from '@colyseus/sdk'
import { setTimeout as delay } from 'node:timers/promises'
const origin = new URL(process.env.BASE || 'http://127.0.0.1:4765')
assert.equal(origin.hostname, '127.0.0.1')
const api = new Client(origin.origin)
const clients = []
async function until(fn) {
  const start = Date.now()
  while (!fn()) {
    if (Date.now() - start > 9500) throw Error('Timed out ' + fn.toString())
    await delay(20)
  }
}
async function join(nick, code) {
  const opt = { nick, listed: false, receipts: 1, seed: 217 }
  const r = code ? await api.joinById(code, opt) : await api.create('crew', opt)
  clients.push(r)
  r.reconnection.enabled = false
  const state = {
    r,
    count: 0,
    paused: false,
    now: 0,
    frame: 0,
    times: [],
    send: (type, value) => r.send('act', { type, value, epoch: state.s.epoch, at: state.now }),
  }
  r.onMessage('welcome', () => {})
  r.onMessage('checkpoint', () => {})
  r.onMessage('state', (m) => {
    state.s = m.s
    state.now = m.now
    state.frame = m.frame
    state.count++
    state.times.push(m.now)
    if (!state.paused && m.frame) r.send('seen', m.frame)
  })
  await until(() => state.s)
  return state
}
try {
  const fast = await join('Driver')
  const phone = await join('Phone', fast.r.roomId)
  fast.send('option', 'quick')
  await until(() => phone.s.quick)
  fast.send('ready')
  phone.send('ready')
  await until(() => fast.s.players.filter((p) => p.ready).length === 2)
  fast.send('start')
  await until(() => fast.s.phase === 'WORLD' && phone.s.phase === 'WORLD')
  phone.paused = true
  const before = phone.count,
    start = fast.count
  for (let i = 1; i <= 70; i++) {
    fast.send('control', { seq: i, yaw: 0, pitch: 0, go: 0.7, steer: 0, hold: true })
    await delay(60)
  }
  const lagged = phone.count - before,
    healthy = fast.count - start
  console.log('While receipts paused', lagged, 'queued,', healthy, 'fresh driver frames')
  assert(healthy > 40)
  assert(lagged > 0 && lagged <= 3, 'Browser queued ' + lagged + ' old states')
  assert(fast.now - phone.now > 2800)
  const t = fast.now,
    k = phone.count
  phone.paused = false
  phone.r.send('seen', phone.frame)
  await until(() => phone.count > k)
  assert(phone.times[k] >= t - 180)
  await until(() => phone.count > k + 10)
  assert(Math.abs(fast.now - phone.now) < 380)
  console.log(
    'Phone saw current play on its first new frame, clock gap',
    Math.round(Math.abs(fast.now - phone.now)),
    'ms',
  )
} finally {
  await Promise.allSettled(clients.map((c) => c.leave()))
}
