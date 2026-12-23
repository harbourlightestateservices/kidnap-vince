import assert from 'node:assert/strict'
import { Client } from '@colyseus/sdk'
import { setTimeout as delay } from 'node:timers/promises'
import { SceneReader } from '../shared/scene-stream.ts'
import { paintBot } from '../server/paint-bots.ts'
const base = new URL(process.env.BASE || 'http://127.0.0.1:4772/').origin
const hosted = base === 'https://kidnap-vince.vercel.app'
assert(hosted || ['localhost', '127.0.0.1'].includes(new URL(base).hostname))
async function endpoint() {
  if (!hosted) return base
  const r = await fetch(base + '/api/session' + (code ? '?code=' + code : ''), {
    method: 'POST',
    headers: { origin: base },
  })
  assert.equal(r.status, 200)
  const cfg = await r.json()
  assert.ok(cfg.endpoint && cfg.remainingMs > 0)
  return cfg.endpoint
}
const clients = new Set()
let code = ''
async function wait(test, ms = 15000) {
  const end = Date.now() + ms
  while (!test()) {
    if (Date.now() > end)
      throw Error(
        'Timeout ' + test + ' / ' + crew.map((c) => [c.s?.phase, c.frames, c.s?.paint?.score]).join(),
      )
    await delay(35)
  }
}
async function seat(i, token) {
  const client = new Client(await endpoint()),
    opts = { nick: 'Friend ' + i, token, listed: false, receipts: 1, compact: 1 }
  const room = code ? await client.joinById(code, opts) : await client.create('crew', opts)
  code = room.roomId
  clients.add(room)
  room.reconnection.enabled = false
  const reader = new SceneReader()
  const p = {
    room,
    frames: 0,
    send(type, value) {
      room.send('act', { type, value, epoch: p.s?.epoch, at: p.now })
    },
  }
  room.onMessage('welcome', (v) => (p.token = v.token))
  room.onMessage('roomPass', () => {})
  room.onMessage('checkpoint', () => {})
  room.onMessage('state', (m) => {
    const s = reader.read(m)
    if (m.frame) room.send('seen', s ? m.frame : { frame: m.frame, sync: true })
    if (!s) return
    Object.assign(p, { now: m.now, s, me: m.me })
    p.frames++
  })
  await wait(() => p.s && p.token)
  return p
}
const crew = []
try {
  for (let i = 0; i < 6; i++) crew.push(await seat(i))
  const h = crew[0]
  h.send('option', { paint: 3 })
  await wait(() => crew.every((c) => c.s.paintSize === 3))
  for (const c of crew) c.send('ready')
  await wait(() => h.s.players.filter((a) => a.ready).length === 6)
  h.send('start')
  await wait(() => crew.every((c) => c.s.phase === 'PAINTBALL'))
  const order = crew.map((c) => c.s.paint.players.map((a) => a.seat + ':' + a.team).join())
  assert.equal(new Set(order).size, 1)
  for (const c of crew) c.send('skip')
  await wait(() => crew.every((c) => c.now >= c.s.paint.go))
  let rejoined = false
  let last = 0,
    max = 0,
    packetTime = 0
  const begin = Date.now()
  const minds = crew.map(() => [])
  while (h.s.paint && !h.s.paint.finish && Date.now() - begin < 705000) {
    const state = h.s.paint
    for (const [i, c] of crew.entries()) {
      const m = c.s.paint
      if (!m) continue
      const a = m.players.findIndex((p) => p.seat === c.s.players.findIndex((x) => x.id === c.me))
      const p = m.players[a]
      if (!p.hp) continue
      const prev = minds[i][a]
      minds[i][a] = prev ? Object.assign(prev, p) : p
      m.players[a] = minds[i][a]
      const pad = paintBot(m, a, c.now, hosted ? 0.055 : 0.29, 1, Math.random)
      c.send('paint', pad)
    }
    if (!rejoined && h.now - state.go > 24000) {
      const old = crew[4]
      await old.room.leave()
      clients.delete(old.room)
      crew[4] = await seat(4, old.token)
      assert.equal(crew[4].me, old.me)
      assert.equal(crew[4].s.paint.go, state.go)
      rejoined = true
    }
    if (h.frames !== last) {
      if (packetTime) max = Math.max(max, Date.now() - packetTime)
      packetTime = Date.now()
      last = h.frames
    }
    await delay(hosted ? 55 : 33)
  }
  await wait(() => crew.every((c) => c.s.paint?.finish), 7000)
  const final = h.s.paint
  assert.ok(final.score[0] + final.score[1] > 0)
  assert.ok(final.winner >= 0)
  for (const c of crew) {
    assert.deepEqual(c.s.paint.score, final.score)
    assert.ok(c.frames > 55)
    assert.ok(!c.s.world)
  }
  console.log(
    'Network verdict',
    final.score,
    final.players.map((p) => [p.outs, p.falls]),
    'snapshots',
    crew.map((p) => p.frames),
    'longest frame gap (ms)',
    max,
    'rejoined',
    rejoined,
  )
  await wait(() => crew.every((c) => c.s.phase === 'LOBBY'))
  assert.ok(crew.every((c) => !c.s.paint && c.s.players.filter((p) => p.online).length === 6))
} finally {
  await Promise.allSettled([...clients].map((c) => c.leave()))
}
