import { play } from './route.ts'
import { names, type RoomState } from '../shared/data.ts'
import { Client } from '@colyseus/sdk'
import assert from 'node:assert/strict'
const endpoint = process.env.BASE || 'http://127.0.0.1:4382'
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
async function until(f: () => any, timeout = 8000) {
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

a.send('ready')
b.send('ready')
await until(() => a.s.players.filter((p: any) => p.ready).length === 2)
a.send('start')
for (let k = 0; k < 3; k++) {
  await until(() => a.s.phase === 'VOTE' && a.s.round === k && b.s.round === k)
  a.send('vote', [0])
  b.send('vote', [0])
  await until(() => a.s.reveal?.round === k && b.s.reveal?.round === k)
  assert.deepEqual(a.s.reveal.picks, { Brandon: 0, Dominic: 0 })
}
await until(() => a.s.phase === 'WORLD' && b.s.phase === 'WORLD')
assert.equal(a.s.sus, 7)
const viewer = await connect(code)
assert.equal(viewer.id, '')
let seq = 0,
  last = '',
  moving = false,
  opened = false,
  seated = false,
  racing = false,
  walk = false
const start = Date.now()
while (a.s.world?.step !== 'return' && Date.now() - start < 175000) {
  const s: RoomState = a.s,
    w = s.world!,
    z = b.s.world
  if (last !== w.step || seq % 100 === 0) {
    last = w.step
    console.log(
      code,
      seq,
      last,
      w.people.map((p) => [+p.x.toFixed(1), +p.z.toFixed(1), p.seat, p.kart, p.gate].join('/')).join(' '),
    )
  }
  opened ||= w.doors[0] && z.doors[0]
  seated ||= w.people[0].seat === 0 && z.people[1].seat === 1
  moving ||= w.van.speed > 3 && z.van.speed > 3 && Math.abs(w.van.x - z.van.x) < 1.3
  walk ||= w.step === 'grid' && w.people[0].seat === -1 && z.people[0].seat === -1 && w.people[0].z > -23
  racing ||= w.people[0].gate > 3 && z.people[0].gate > 3
  seq++
  for (const [i, u] of [a, b].entries()) {
    if (u.s.phase === 'WORLD') u.send('control', play(u.s, i, seq, u.now))
    if (u.s.phase === 'DRAFT' && u.s.turn === u.id) u.send('draft', u.s.hand[0])
  }
  await delay(56)
}
assert.deepEqual([opened, seated, moving, walk, racing], [true, true, true, true, true])
await until(() => b.s.world.step === 'return')
assert.equal(a.s.world.step, 'return')
const finish = (u: any) => u.s.world.people.map((p: any) => [p.finish, p.gate])
assert.ok(finish(a).every(([t, g]: number[]) => t > 0 && g === 30))
assert.deepEqual(finish(a), finish(b))
const gear = (u: any) => u.s.players.map((p: any) => p.gear)
assert.deepEqual(gear(a), gear(b))
assert.equal(new Set(gear(b).flat()).size, 6)
const original = a.id
await a.r.leave()
await until(() => b.s.host === b.id)
const c = await connect(code, a.token)
assert.equal(c.id, original)
assert.deepEqual(gear(c), gear(b))
assert.equal(c.s.world.step, b.s.world.step)
console.log(
  'Passed real sockets, spectator, all lap results, gear, host transfer and resume',
  finish(c),
  gear(c),
)
await Promise.all([b, c, viewer].map((x) => x.r.leave()))
process.exit(0)
