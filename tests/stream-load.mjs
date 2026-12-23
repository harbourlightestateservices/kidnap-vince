// Run with node --import tsx against a dedicated loopback server. Compare
// simultaneous real sockets, including negotiated compression and framing.
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import WebSocket from 'ws'
import { SceneReader } from '../shared/scene-stream.ts'
globalThis.WebSocket = WebSocket
const { Client } = await import('@colyseus/sdk')
const base = new URL(process.env.BASE || 'http://127.0.0.1:4783').origin
assert.equal(new URL(base).hostname, '127.0.0.1')
const api = new Client(base)
const users = []
async function wait(check) {
  const end = Date.now() + 10_000
  while (!check()) {
    if (Date.now() > end) throw Error('Timed out ' + check)
    await delay(25)
  }
}
async function join(nick, code, compact) {
  const opt = { nick, receipts: 1, compact: compact ? 1 : 0 }
  const room = code ? await api.joinById(code, opt) : await api.create('crew', opt)
  room.reconnection.enabled = false
  const ws = room.connection.transport.ws
  const reader = new SceneReader()
  const peer = {
    room, frames: 0, bytes: 0, changes: 0, delay: 0,
    act(type, value) { room.send('act', { type, value, epoch: peer.s.epoch }) },
    wire() { return ws._socket.bytesRead },
    measure() { peer.start = peer.wire(); peer.frames = peer.changes = peer.bytes = 0 },
    sample() {
      const { frames, changes, bytes, start } = peer
      const wire = peer.wire() - start
      return { nick, frames, changes, bytesPerFrame: Math.round(bytes / frames),
        wirePerFrame: Math.round(wire / frames), compression: ws.extensions || 'none' }
    },
  }
  users.push(peer)
  ws.on('message', b => { peer.bytes += b.byteLength })
  room.onMessage('welcome', () => {})
  room.onMessage('checkpoint', () => {})
  room.onMessage('state', m => {
    if (peer.skip) {
      peer.skip = false
      room.send('seen', m.frame)
      return
    }
    const state = reader.read(m)
    if (!state) {
      peer.lost = true
      room.send('seen', { frame: m.frame, sync: true })
      return
    }
    if (m.s && peer.lost) peer.recovered = true
    if (m.delta) peer.changes++
    peer.s = state
    peer.frame = m.frame
    peer.now = m.now
    peer.frames++
    const ack = () => {
      if (room.connection.isOpen && !peer.paused) room.send('seen', m.frame)
    }
    if (peer.delay) setTimeout(ack, peer.delay)
    else ack()
  })
  await wait(() => peer.s)
  return peer
}
try {
  const legacy = await join('Full')
  const phone = await join('Compact', legacy.room.roomId, true)
  legacy.act('option', 'quick')
  legacy.act('ready')
  phone.act('ready')
  await wait(() => legacy.s.quick && legacy.s.players[1].ready && legacy.s.players[0].ready)
  legacy.act('start')
  await wait(() => users.every(u => u.s.world?.step === 'hunt'))
  for (const p of users) p.measure()
  for (let n = 1; n <= 72; n++) {
    legacy.act('control', { seq: n, yaw: 0, pitch: 0, go: 0.95, steer: 0, hold: true })
    await delay(65)
  }
  const full = legacy.sample(), compact = phone.sample()
  console.table([full, compact])
  assert(compact.changes > 0.8 * compact.frames, 'Expected the negotiated compact stream')
  assert(compact.bytesPerFrame < full.bytesPerFrame * 0.6)
  assert(compact.wirePerFrame < full.wirePerFrame * 0.8)
  assert(Math.abs(compact.frames - full.frames) <= 5)
  assert.deepEqual(phone.s.players.map(p => p.nick), legacy.s.players.map(p => p.nick))
  assert(Math.abs(phone.s.world.van.x - legacy.s.world.van.x) < 2)
  assert.equal(phone.s.world.fleet[0].x, phone.s.world.van.x)
  phone.skip = true
  await wait(() => phone.recovered)
  phone.paused = true
  const at = phone.frame
  await delay(1500)
  assert(phone.frame - at <= 3)
  const now = legacy.now
  phone.paused = false
  phone.delay = 170
  phone.room.send('seen', phone.frame)
  await wait(() => phone.now >= now - 180)
  const start = phone.frames
  await delay(2500)
  assert(phone.frames - start > 10)
  assert(Math.abs(phone.now - legacy.now) < 500)
  console.log('Recovered a missing update, a suspended receiver and 170 ms acknowledgements')
} finally {
  await Promise.allSettled(users.map(u => u.room.leave()))
}
