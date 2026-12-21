import { Client } from '@colyseus/sdk'
import assert from 'node:assert/strict'
const endpoint = process.env.BASE || 'http://127.0.0.1:4381'
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms))
async function connect(code?: string, key?: string) {
  const api = new Client(endpoint)
  const opt = { nick: 'Buddy', token: key }
  const r = code ? await api.joinById(code, opt) : await api.create('crew', opt)
  const m: any = { r, token: key, id: '', s: null, phases: new Set<string>() }
  r.onMessage('welcome', (u: any) => (m.token = u.token))
  r.onMessage('state', (u: any) => {
    m.id = u.me
    m.s = u.s
    m.phases.add(u.s.phase)
    m.now = u.now
  })
  r.onMessage('pong', () => {})
  m.send = (type: string, value?: any) => r.send('act', { type, value, epoch: m.s?.epoch })
  await until(() => m.s && m.token)
  return m
}
async function until(f: () => any, timeout = 4500) {
  const t = Date.now()
  while (!f()) {
    if (Date.now() - t > timeout) throw Error('Timed out: ' + f)
    await delay(28)
  }
}
const a = await connect(),
  code = a.r.roomId,
  b = await connect(code)
assert.notEqual(a.id, b.id)
b.send('claim', a.id)
await delay(120)
assert.notEqual(a.id, b.id)
if (process.env.FULL) {
  a.send('option', 'full')
  await until(() => a.s.full)
}
a.send('ready')
b.send('ready')
await until(() => a.s.players.filter((p: any) => p.ready).length === 2)
a.send('start')
await until(() => b.s.phase === 'VOTE')
for (let k = 0; k < (process.env.FULL ? 3 : 1); k++) {
  await until(() => a.s.round === k && b.s.round === k)
  a.send('vote', [0])
  b.send('vote', [0])
}
await until(() => a.s.phase === 'REVEAL')
assert.equal(a.s.sus, 0)
const z = await connect(code)
assert.equal(z.id, '')
if (!process.env.LONG) await z.r.leave()
const which = a.id
await a.r.leave()
await until(() => b.s.host === b.id)
const c = await connect(code, a.token)
assert.equal(c.id, which)
assert.equal(c.s.host, b.id)
console.log('Room', code, 'seat reunion', which, 'new host', b.id, 'epoch', c.s.epoch)
if (process.env.LONG) {
  const sent = new Set()
  await until(
    () => {
      for (const u of [b, c]) {
        const x = u.s.cue
        if (x && u.now >= x.at - 150 && !sent.has(u.id + x.id)) {
          sent.add(u.id + x.id)
          u.r.send('act', { type: 'hit', epoch: u.s.epoch, id: x.id, at: u.now, value: x.key })
        }
        if (u.s.phase === 'DRAFT' && u.s.turn === u.id) u.send('draft', u.s.hand[0])
        if (u.s.phase === 'SNACK' && !u.s.locked.includes(u.id) && u.s.pick < 0) u.send('treat', 1)
      }
      return b.s.phase === 'RECAP' && c.s.phase === 'RECAP'
    },
    process.env.FULL ? 180000 : 105000,
  )
  assert.deepEqual(b.s.players, c.s.players)
  if (process.env.FULL) {
    assert.equal(b.s.event, 4)
    assert(b.s.players.some((p: any) => p.history.length === 5))
    assert.equal(b.s.players[0].gear.length, 5)
  }
  assert(b.phases.has('BEDROOM'))
  console.log([...b.phases], b.s.group)
  b.send('rematch')
  await until(() => z.s.phase === 'LOBBY' && !!z.id)
  assert.notEqual(z.id, b.id)
  assert.notEqual(z.id, c.id)
  console.log('Late spectator seated on rematch', z.id)
  await z.r.leave()
}
await b.r.leave()
await c.r.leave()
process.exit(0)
