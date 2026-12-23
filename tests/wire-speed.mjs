// Measure actual bytes over local WebSockets, including compression and
// frame headers. No simulated throughput or reliance on a debug endpoint.

import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
import WebSocket from 'ws'
globalThis.WebSocket = WebSocket
const { Client } = await import('@colyseus/sdk')
const base = new URL(process.env.BASE || 'http://127.0.0.1:4766/').origin
assert.equal(new URL(base).hostname, '127.0.0.1')
const api = new Client(base)
const r = await api.create('crew', { nick: 'WiFi', listed: false })
r.reconnection.enabled = false
let s,
  seq = 0,
  frames = 0,
  bytes = 0
const socket = r.connection.transport.ws
const wire = () => socket._socket.bytesRead
socket.on('message', (p) => (bytes += p.byteLength))
const act = (type, value) => r.send('act', { type, value, epoch: s.epoch })
r.onMessage('welcome', () => {})
r.onMessage('state', (m) => {
  s = m.s
  frames++
})
r.onMessage('checkpoint', () => {})
const wait = async (test) => {
  for (let i = 0; i < 1000; i++) {
    if (test()) return
    await delay(10)
  }
  throw Error(String(test))
}
try {
  await wait(() => s)
  act('option', 'quick')
  act('ready')
  await wait(() => s.quick && s.players[0].ready)
  act('start')
  await wait(() => s.world?.step === 'hunt')
  const start = Date.now(),
    last = wire()
  frames = bytes = 0
  const duration = Number(process.env.SECONDS || 12) * 1000
  while (Date.now() < start + duration) {
    const p = s.world.people[0]
    act('control', { seq: ++seq, yaw: p.yaw, pitch: 0, go: 0, steer: 0, hold: true, use: 'guide' })
    await delay(68)
  }
  const length = (Date.now() - start) / 1000
  const result = {
    extension: socket.extensions,
    frames,
    bytesPerFrame: Math.round(bytes / frames),
    wirePerFrame: Math.round((wire() - last) / frames),
    KiBps: Math.round((wire() - last) / 1024 / length),
    fps: Math.round(frames / length),
    seconds: Math.round(length),
  }
  console.log(JSON.stringify(result))
  assert(frames > length * 12)
} finally {
  await r.leave()
}
