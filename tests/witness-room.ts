import { play } from './route.ts'
// Run against the isolated GAME_TEST=1 server at normal speed.
import { Client } from '@colyseus/sdk'
import assert from 'node:assert/strict'
import { toward, dist, action } from '../shared/sim.ts'
import type { RoomState } from '../shared/data.ts'
const base = process.env.BASE || 'http://127.0.0.1:4382'
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))
async function wait(check: () => unknown, limit = 6000) {
  const deadline = Date.now() + limit
  while (!check()) {
    if (Date.now() > deadline) throw Error('Timeout waiting for ' + check)
    await pause(35)
  }
}
async function connect(code?: string) {
  const client = new Client(base),
    opts = { seed: 1, nick: code ? 'Other' : 'Test' }
  const room = code ? await client.joinById(code, opts) : await client.create('crew', opts)
  const view = {
    s: null as unknown as RoomState,
    id: '',
    now: 0,
    room,
    send: (type: string, value?: unknown) => room.send('act', { type, value, epoch: view.s.epoch }),
  }
  room.onMessage('state', ({ s, me, now }) => {
    view.now = now
    view.s = s
    view.id = me
  })
  room.onMessage('welcome', () => {})
  room.onMessage('pong', () => {})
  await wait(() => view.s)
  return view
}
const a = await connect(),
  b = await connect(a.room.roomId)
try {
  a.send('option', 'quick')
  a.send('ready')
  b.send('ready')
  await wait(() => a.s.quick && a.s.players.filter((p) => p.ready).length >= 2)
  a.send('start')
  await wait(() => a.s.world?.step === 'hunt' && b.s.world?.step === 'hunt')
  let seq = 0
  const until = Date.now() + 36000
  while (a.s.world?.step === 'hunt' && Date.now() < until) {
    a.send('control', play(a.s, 0, ++seq))
    b.send('control', play(b.s, 1, seq))
    await pause(55)
  }
  await wait(() => a.s.world?.watch?.crowd.some((q) => q.call))
  // The sober clock keeps running during the walk, the witness call and the raid.
  // Account for the fractional point carried from approaching Vince.
  const startSus = a.s.sus + (a.s.world!.susProgress ?? 0)
  const started = a.now
  const expectSus = (delta: number) => {
    const tick = (a.now - started) / 3000
    assert.equal(a.s.sus, Math.floor(startSus + tick + delta + 1e-9))
    assert.ok(Math.abs(a.s.sus + (a.s.world!.susProgress ?? 0) - startSus - tick - delta) < 0.001)
  }
  const wa = () => a.s.world!,
    wb = () => b.s.world!
  const index = wa().watch!.crowd.findIndex((q) => q.call)
  await wait(() => wb().watch?.crowd[index].call)
  const person = () => wa().watch!.crowd[index],
    p = () => wa().people[0]
  assert.equal(person().call, wb().watch!.crowd[index].call)
  assert.equal(person().style, wb().watch!.crowd[index].style)
  // This seed places the caller on the crew's pavement, within the chase
  // bounds, but still beyond interaction range on both devices.
  assert.ok(
    person().x > 3 && person().x < 5 && dist(person(), p()) > 1.94,
    'The test host must support deterministic call locations',
  )
  assert.equal(a.id, 'Brandon')
  const id = 'phone' + index
  const move = (go: number, use = '') =>
    a.send('control', { seq: ++seq, go, steer: 0, pitch: -0.13, yaw: toward(p(), person()), use })
  move(0, id)
  await pause(100)
  assert.equal(person().dropped, 0)
  const deadline = Date.now() + 4500
  while (dist(p(), person()) > 1.5 && Date.now() < deadline) {
    move(1)
    await pause(55)
  }
  move(0)
  await pause(100)
  assert.equal(action(wa(), 0, a.s)?.id, id)
  move(0, id)
  await wait(() => person().dropped && wb().watch!.crowd[index].dropped)
  assert.equal(person().dropped, wb().watch!.crowd[index].dropped)
  expectSus(14)
  assert.ok(a.s.logs.includes('Interrupted a personal call  +14 Sus'))
  assert.ok(wb().watch!.crowd.some((q) => q.call))
  await wait(() => wa().step === 'squad' && wb().step === 'squad', 12500)
  assert.equal(wa().squadAt, wb().squadAt)
  assert.equal(wa().raid?.searchAt, wb().raid?.searchAt)
  assert.equal(wa().raid?.mode, wb().raid?.mode)
  assert.deepEqual(wa().raid?.cover, wb().raid?.cover)
  assert.ok(wa().raid && wa().raid!.officers.length >= 4)
  expectSus(23)
  assert.ok(a.s.logs.includes('Bystander called in the crew  +9 Sus'))
  console.log(
    'Two clients agreed on caller, distance rejection, phone drop, bystander reaction, Sus and SWAT arrival.',
  )
} finally {
  await Promise.all([a.room.leave(), b.room.leave()])
}
process.exit(0)
