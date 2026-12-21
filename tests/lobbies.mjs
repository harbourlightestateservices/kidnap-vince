import assert from 'node:assert/strict'
import { Client } from '@colyseus/sdk'
import { setTimeout as sleep } from 'node:timers/promises'
const url = process.env.BASE || 'http://127.0.0.1:4382'
const clients = []
const api = new Client(url)
async function list() {
  const r = await fetch(url + '/api/lobbies')
  assert.equal(r.status, 200)
  assert.match(r.headers.get('cache-control'), /no-store/)
  return r.json()
}
async function until(test) {
  for (let i = 0; i < 120; i++) {
    if (await test()) return
    await sleep(45)
  }
  throw Error('Timed out ' + test)
}
async function connect(nick, opts = {}, code) {
  const opt = { nick, ...opts }
  const r = code ? await api.joinById(code, opt) : await api.create('crew', opt)
  r.reconnection.enabled = false
  const a = { r, code: r.roomId, send: (type, value) => r.send('act', { type, value, epoch: a.s.epoch }) }
  clients.push(a)
  r.onMessage('state', (m) => {
    a.s = m.s
    a.me = m.me
  })
  r.onMessage('welcome', (m) => {
    a.key = m.token
  })
  await until(() => a.key && a.s)
  return a
}
try {
  await list()
  const p = await connect('Party')
  const guest = await connect('Player', { listed: true }, p.code)
  assert.notEqual(p.me, guest.me)
  const crew = [p, guest, ...(await Promise.all([3, 4, 5, 6].map((n) => connect('Seat ' + n, {}, p.code))))]
  await until(() => crew.every((c) => c.s.players.filter((p) => p.online).length === 6))
  assert.equal(new Set(crew.map((c) => c.me)).size, 6)
  const spectator = await connect('Viewer', {}, p.code)
  assert.equal(spectator.me, '')
  p.send('option', 'quick')
  p.send('option', { ride: 2 })
  await until(() => crew.every((c) => c.s.quick && c.s.ride === 2))
  for (const c of crew) c.send('ready')
  await until(() => p.s.players.every((c) => c.ready))
  p.send('start')
  await until(() =>
    [spectator, ...crew].every((c) => c.s.phase === 'WORLD' && c.s.world?.fleet?.length === 6),
  )
  assert.ok(
    crew.every(
      (c) => c.s.world.step === 'hunt' && c.s.world.people.every((p, i) => p.seat === (i === 5 ? -1 : i)),
    ),
  )
  console.log('Six unique seats, six mopeds, one spectator and a synchronized pickup drive passed')
  const solo = await connect('Solo', { solo: true, listed: true })
  assert.equal(solo.s.listed, false)
  await assert.rejects(() => api.joinById(solo.code, { nick: 'Stranger' }))
  const pub = await connect('Harbour', { listed: true })
  const row = async () => (await list()).find((item) => item.code === pub.code)
  assert.deepEqual(await row(), { code: pub.code, host: 'Harbour', online: 1, open: 5, playing: false })
  const b = await connect('Buoy', {}, pub.code)
  await until(async () => (await row()).online === 2)
  assert.equal((await row()).open, 4)
  assert.ok(!(await list()).some((item) => [solo.code, p.code].includes(item.code)))
  pub.send('option', 'quick')
  await until(() => b.s.quick)
  pub.send('ready')
  b.send('ready')
  await until(() => pub.s.players.filter((player) => player.ready).length === 2)
  pub.send('start')
  await until(() => b.s.phase === 'WORLD')
  assert.deepEqual(await row(), { code: pub.code, host: 'Harbour', online: 2, open: 0, playing: true })
  await pub.r.leave()
  await until(async () => (await row())?.host === 'Buoy')
  await b.r.leave()
  await until(async () => !(await row()))
  console.log('Private invites, solo isolation, public listing, game start, host transfer and removal passed')
} finally {
  await Promise.allSettled(clients.filter((c) => c.r.connection.isOpen).map((c) => c.r.leave()))
}
