// Six normal WebSocket clients, no server overrides. An optional URL
// points to the site's ordinary session service or an isolated local build.
import assert from 'node:assert/strict'
import { Client } from '@colyseus/sdk'
import { setTimeout as delay } from 'node:timers/promises'

const site = new URL(process.env.BASE || 'http://127.0.0.1:4760').origin
const hosted = site.startsWith('https://')
const seats = ['Brandon', 'Dominic', 'Brody', 'Cameron', 'Grant', 'Vince']
const clients = new Set()
const wait = async (test, ms = 12000) => {
  const end = Date.now() + ms
  while (!test()) {
    if (Date.now() > end) throw new Error('Timed out ' + test.toString())
    await delay(40)
  }
}
async function server(code = '') {
  if (!hosted) return site
  const r = await fetch(site + '/api/session' + (code ? '?code=' + code : ''), {
    method: 'POST',
    headers: { origin: site },
  })
  assert.equal(r.status, 200)
  const { endpoint, remainingMs } = await r.json()
  assert(remainingMs > 0)
  return endpoint
}
async function connect(i, code, token) {
  const url = await server(code)
  const api = new Client(url)
  const opt = { nick: 'Visitor ' + (i + 1), token, listed: false }
  const r = code ? await api.joinById(code, opt) : await api.create('crew', opt)
  clients.add(r)
  r.reconnection.enabled = false
  const a = {
    r,
    frames: 0,
    now: -1,
    sequence: 0,
    send(type, value) {
      r.send('act', { type, value, epoch: a.s.epoch, at: a.now })
    },
  }
  r.onMessage('welcome', (m) => {
    a.key = m.token
  })
  r.onMessage('roomPass', () => {})
  r.onMessage('checkpoint', () => {})
  r.onMessage('state', (m) => {
    a.frames++
    a.now = m.now
    a.s = m.s
    a.me = m.me
  })
  await wait(() => a.key && a.s)
  return a
}
try {
  let h = await connect(0)
  const code = h.r.roomId
  const crew = [h]
  for (let i = 1; i < 4; i++) crew.push(await connect(i, code))
  h.send('option', 'quick')
  h.send('option', { ride: 2 })
  await wait(() => crew.every((x) => x.s.ride === 2))
  crew.forEach((c) => c.send('ready'))
  await wait(() => h.s.players.filter((p) => p.ready).length === 4)
  h.send('start')
  await wait(() => crew.every((x) => x.s.world?.step === 'hunt'))
  const [d, e] = await Promise.all([connect(4, code), connect(5, code)])
  assert.equal(d.me, '')
  assert.equal(e.me, '')
  d.send('standin', 'Grant')
  e.send('standin', 'Grant')
  await wait(() => d.me || e.me)
  const winner = d.me ? d : e,
    other = d.me ? e : d
  assert.equal(winner.me, 'Grant')
  assert.equal(other.me, '')
  other.send('standin', 'Vince')
  await wait(() => other.me === 'Vince')
  crew.push(winner, other)
  const full = () => crew.every((x) => x.s.players.filter((p) => p.online).length === 6)
  await wait(full)
  assert.deepEqual(
    crew.map((c) => c.me),
    seats,
  )
  console.log('Late arrival, simultaneous claim and six unique players')
  const before = crew.map((c, i) => ({ ...c.s.world.fleet[i] }))
  for (let j = 0; j < 28; j++) {
    for (const [i, c] of crew.entries()) {
      if (j === 8 && i === 3) continue
      c.send('control', { seq: ++c.sequence, go: i === 5 ? 0 : 1, steer: 0, yaw: 0, pitch: 0, hold: i !== 5 })
    }
    await delay(80)
  }
  await wait(() =>
    crew.every((x) =>
      before
        .slice(0, 5)
        .every((v, i) => Math.hypot(v.x - x.s.world.fleet[i].x, v.z - x.s.world.fleet[i].z) > 1),
    ),
  )
  assert(crew.every((c) => c.frames > 9))
  console.log('Independent ride inputs arrived on all six connections')
  await h.r.leave()
  await wait(() => crew[1].s.host === 'Dominic')
  const viewer = await connect(7, code)
  viewer.send('standin', 'Brandon')
  await delay(260)
  assert(!viewer.me)
  await viewer.r.leave()
  h = crew[0] = await connect(0, code, h.key)
  assert.equal(h.me, 'Brandon')
  await wait(full)
  assert.equal(h.s.host, 'Dominic')
  console.log('Host transferred, reserved seat protected, original host rejoined')
  const tokens = crew.map((c) => c.key)
  await Promise.all(crew.map((c) => c.r.leave()))
  const paused = h.now
  await delay(3400)
  h = crew[0] = await connect(0, code, tokens[0])
  assert(
    h.now - paused < 1900,
    'World advanced ' + Math.round(h.now - paused) + ' ms while everyone was away',
  )
  for (let i = 1; i < 6; i++) crew[i] = await connect(i, code, tokens[i])
  await wait(full)
  assert.deepEqual(
    crew.map((c) => c.me),
    seats,
  )
  console.log('All six reconnected after network loss, paused game preserved')
  crew[3].send('exit')
  await wait(() => !h.s.players[3].nick)
  const replacement = await connect(8, code)
  replacement.send('standin', 'Cameron')
  await wait(() => replacement.me === 'Cameron')
  console.log('Deliberate departure freed an NPC for a new player')
} finally {
  await Promise.allSettled([...clients].filter((c) => c.connection.isOpen).map((c) => c.leave()))
}
