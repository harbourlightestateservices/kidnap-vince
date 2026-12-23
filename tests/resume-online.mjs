// Open a *new* private lobby with an unmodified checkpoint from the six
// client test, optionally after the deployment supplying it was replaced.
import assert from 'node:assert/strict'
import { Client } from '@colyseus/sdk'
import { readFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
const base = new URL(process.env.BASE || 'http://127.0.0.1:4767').origin
const hosted = base === 'https://kidnap-vince.vercel.app'
assert(hosted || ['127.0.0.1', 'localhost'].includes(new URL(base).hostname))
const save = JSON.parse(
  await readFile('.tmp/qa/' + (hosted ? 'production' : 'development') + '-resume.json', 'utf8'),
)
assert(save.events > 0 && save.events <= save.total && typeof save.data === 'string')
let endpoint = base
if (hosted) {
  const res = await fetch(base + '/api/session', { method: 'POST', headers: { origin: base } })
  assert.equal(res.status, 200)
  const info = await res.json()
  endpoint = info.endpoint
  assert(info.remainingMs > 0)
}
const client = new Client(endpoint)
const room = await client.create('crew', { nick: 'Checkpoint', listed: false, resume: save.data })
room.reconnection.enabled = false
let state, now, me, fresh
const act = (type, value) => room.send('act', { type, value, epoch: state.epoch, at: now })
const until = async (test) => {
  const at = Date.now()
  while (!test()) {
    if (Date.now() - at > 20000) throw Error('Missing resume state ' + test)
    await delay(40)
  }
}
try {
  room.onMessage('welcome', () => {})
  room.onMessage('state', (m) => {
    state = m.s
    now = m.now
    me = m.me
  })
  room.onMessage('checkpoint', (m) => {
    fresh = m
  })
  await until(() => state && me)
  assert.equal(state.phase, 'LOBBY')
  assert.equal(state.listed, false)
  assert.equal(state.resume.events, save.events)
  assert.equal(state.resume.total, save.total)
  act('ready')
  await until(() => state.players.some((a) => a.id === me && a.ready))
  act('start')
  await until(() => state.phase === 'WORLD' && state.world?.city)
  assert.equal(state.world.city.done.length, save.events)
  assert.equal(state.world.city.target, save.total)
  assert.equal(state.solo, false)
  assert.equal(state.host, me)
  assert(state.players.every((p) => p.cash >= 0))
  assert(!state.world.raid && !state.world.incident)
  await until(() => fresh?.data && fresh.events === save.events)
  console.log(
    'Private room restored the signed save in a fresh lobby, preserved',
    save.events,
    'out of',
    save.total,
    'events and issued a new checkpoint.',
  )
} finally {
  await room.leave()
}
