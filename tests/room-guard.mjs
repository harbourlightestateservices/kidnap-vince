// Isolated loopback only. Uses real SDK sockets and the ordinary join path.
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { Client } from '@colyseus/sdk'

const base = new URL(process.env.BASE || 'http://127.0.0.1:4783').origin
assert.equal(new URL(base).hostname, '127.0.0.1')
const api = new Client(base)
const clients = []
async function wait(test) {
  const deadline = Date.now() + 6000
  while (!await test()) {
    if (Date.now() >= deadline) throw Error('Timed out ' + test)
    await delay(25)
  }
}
async function connect(nick, code, options = {}) {
  const opt = { nick, receipts: 1, ...options }
  const room = code ? await api.joinById(code, opt) : await api.create('crew', opt)
  room.reconnection.enabled = false
  const user = {
    room,
    code: room.roomId,
    signals: [],
    act(type, value) {
      room.send('act', { type, value, epoch: user.s.epoch })
    },
  }
  clients.push(user)
  room.onLeave(code => { user.closed = code })
  room.onMessage('welcome', m => { user.token = m.token })
  room.onMessage('checkpoint', () => {})
  room.onMessage('signal', m => user.signals.push(m))
  room.onMessage('state', m => {
    user.s = m.s
    user.me = m.me
    if (m.frame) room.send('seen', m.frame)
  })
  await wait(() => user.token && user.s)
  return user
}
try {
  const host = await connect('Captain', '', { listed: true })
  const guest = await connect('Player', host.code)
  const listed = async () => (await (await fetch(base + '/api/lobbies')).json()).some(l => l.code === host.code)
  assert(await listed())
  guest.act('remove', host.me)
  guest.act('handoff', guest.me)
  guest.room.send('signal', { to: host.me, data: { hello: 1 } })
  guest.act('ready')
  await wait(() => host.s.players[1].ready)
  assert.equal(host.s.host, host.me)
  assert.deepEqual(host.signals, [])
  host.act('lock')
  await wait(() => guest.s.roomLocked)
  assert(!await listed())
  await assert.rejects(() => connect('New visitor', host.code))
  const back = await connect('Guest reloaded', host.code, { token: guest.token })
  await wait(() => guest.closed)
  assert.equal(back.me, guest.me)
  host.act('handoff', back.me)
  await wait(() => back.s.host === back.me)
  host.act('lock')
  host.act('remove', back.me)
  host.act('ready')
  await wait(() => back.s.players[0].ready)
  assert(back.s.roomLocked)
  back.act('lock')
  await wait(listed)
  back.act('remove', host.me)
  await wait(() => host.closed && !back.s.players[0].nick)
  assert.equal(host.closed, 4102)
  assert(!await listed())
  await assert.rejects(() => connect('Returning', host.code, { token: host.token }))
  console.log('Host transfer, duplicate tab, public lock, removal and reservation checks passed')

  const a = await connect('First')
  const b = await connect('Second', a.code)
  const c = await connect('Third', a.code)
  a.room.send('signal', { from: c.me, to: b.me, data: { hello: 1 } })
  await wait(() => b.signals.length)
  assert.deepEqual(b.signals, [{ from: a.me, data: { hello: 1 } }])
  assert.deepEqual(c.signals, [])
  a.act('option', 'quick')
  for (const player of [a, b, c]) player.act('ready')
  await wait(() => a.s.players.filter(p => p.ready).length === 3)
  a.act('start')
  await wait(() => c.s.phase === 'WORLD')
  const watchers = []
  for (let j = 0; j < 10; j++) watchers.push(await connect('Fan ' + j, a.code))
  assert(watchers.every(u => u.me === ''))
  watchers[0].room.send('signal', { from: b.me, to: a.me, data: { hello: 2 } })
  await c.room.leave()
  await wait(() => !a.s.players[2].online)
  await assert.rejects(() => connect('Extra watcher', a.code))
  const returning = await connect('Returning', a.code, { token: c.token })
  assert.equal(returning.me, c.me)
  assert.deepEqual(a.signals, [])
  console.log('Private signaling, watcher isolation, reconnect under spectator load passed')
} finally {
  await Promise.allSettled(clients.filter(u => u.room.connection.isOpen).map(u => u.room.leave()))
}
