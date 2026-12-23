// Requires the loopback GAME_TEST=1 GAME_SPEED=1 dev game. Six separate
// sockets drive in, split up, lure the guards and reunite at the pickup.
import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
import { Client } from '@colyseus/sdk'
import { names } from '../shared/data.ts'
import { place, precinct } from '../shared/city.ts'
import { SceneReader } from '../shared/scene-stream.ts'
import { action, angle, dist, toward } from '../shared/sim.ts'
import { bayDoor, hatch, jailTarget, pickupBay } from '../shared/jail.ts'

const base = new URL(process.env.BASE || 'http://127.0.0.1:4781/')
assert.equal(base.hostname, '127.0.0.1')
const crew = []
async function until(condition, timeout = 8000) {
  const end = Date.now() + timeout
  while (!condition()) {
    if (Date.now() >= end) throw Error('Timeout waiting for ' + condition)
    await wait(30)
  }
}

async function connect(i) {
  const client = new Client(base.origin)
  const options = { nick: 'Rescue ' + i, receipts: 1, compact: i % 2 }
  const room = i
    ? await client.joinById(crew[0].room.roomId, options)
    : await client.create('crew', { ...options, scenario: 100 + precinct, seed: 8123, listed: false })
  room.reconnection.enabled = false
  let seq = 0
  const read = new SceneReader()
  const seat = {
    room,
    send(type, value) {
      room.send('act', { type, value, epoch: seat.s.epoch, at: seat.now })
    },
    move(use = '', go = 0, yaw = 0, steer = 0, brake = false) {
      seat.send('control', { seq: ++seq, use, go, yaw, steer, brake, pitch: 0 })
    },
  }
  crew.push(seat)
  room.onMessage('welcome', () => {})
  room.onMessage('checkpoint', () => {})
  room.onMessage('state', (m) => {
    seat.s = read.read(m)
    seat.now = m.now
    seat.me = m.me
    if (m.frame) room.send('seen', seat.s ? m.frame : { frame: m.frame, sync: true })
  })
  await until(() => seat.s)
  assert.equal(seat.me, names[i])
}

const door = place(precinct)
const bay = { x: door.x + pickupBay.x, z: door.road + pickupBay.z }
function drive(target) {
  const driver = crew[0],
    van = driver.s.world.van
  const far = dist(van, target) > 1.15 + van.speed ** 2 / 22
  driver.move('', far ? 0.47 : 0, 0, angle(toward(van, target) - van.yaw) * 1.7, !far)
}

try {
  for (let i = 0; i < 6; i++) await connect(i)
  const [driver, runner, helper, , , vince] = crew
  for (const a of crew) a.send('ready')
  await until(() => driver.s.players.every((p) => p.ready))
  driver.send('start')
  await until(() => crew.every((a) => a.s.world?.step === 'road'))
  assert.ok(vince.s.players[5].caught)
  assert.equal(action(runner.s.world, 1, runner.s)?.id, 'jailEnter')
  driver.move('', 0, 0, 0, true)
  runner.move('jailEnter')
  helper.move('jailEnter')
  await until(() => [runner, helper, vince].every((a) => a.s.world.jail?.members.length === 2))
  for (const a of [driver, crew[3], crew[4]]) assert.equal(a.s.world.jail, undefined)
  crew[3].send('jailKnock')
  runner.move('crouch')
  helper.move('crouch')
  await until(() => [runner, helper].every((a) => a.s.world.people[1].stance && a.s.world.people[2].stance))
  assert.equal(vince.s.world.jail.knocked, false)
  const used = new Set()
  const end = Date.now() + 52000
  while (runner.s.world.jail && Date.now() < end) {
    const w = runner.s.world,
      j = w.jail,
      p = w.people[1],
      q = helper.s.world.people[2]
    assert.equal(driver.s.world.jail, undefined)
    if (j.pickup !== 0) drive(bay)
    else driver.move('', 0, 0, 0, true)
    if (dist(q, hatch) > 1.3) helper.move('', 1, toward(q, hatch))
    else if (j.cap === 1 && !j.call && p.z < -137) helper.move('jailBell')
    else helper.move()
    if (j.opened && !j.ducked) vince.send('jailKnock')
    const use = action(w, 1, runner.s)?.id
    if (['jailCap', 'jailKey', 'jailCut', 'jailOpen', 'jailBay'].includes(use)) {
      if (use === 'jailBay') {
        assert.ok(j.bluff)
        assert.equal(j.pickup, 0)
        assert.deepEqual(j.ducked, [5])
      }
      used.add(use)
      runner.move(use)
    } else runner.move('', j.opened && dist(p, bayDoor) < 1.25 ? 0 : 1, toward(p, jailTarget(w, 1)))
    await wait(50)
  }
  assert.deepEqual([...used], ['jailCap', 'jailKey', 'jailCut', 'jailOpen', 'jailBay'])
  await until(() => crew.every((a) => !a.s.world.jail && !a.s.players[5].caught))
  for (const a of crew) {
    assert.deepEqual(
      a.s.world.people.map((p) => p.seat),
      [0, -1, -1, 3, 4, -1],
    )
    // The street clock still accrues pressure between socket packets.
    // Check the rescue's actual ledger entry for the two discounts.
    assert.match(a.s.logs[0], /Rescued Vince.*Doughnut bluff.*pickup$/)
  }
  console.log('Six sockets, mixed compact/full updates, driver, courier, bell, duck, and pickup passed')
} catch (e) {
  const w = crew[0]?.s?.world,
    inside = crew[1]?.s?.world
  console.log({
    van: w?.van,
    alerts: crew[0]?.s?.logs?.slice(0, 3),
    jail: inside?.jail,
    step: w?.step,
    people: inside?.people?.map((p) => [p.seat, p.x, p.z]),
  })
  throw e
} finally {
  await Promise.allSettled(crew.map((a) => a.room.leave()))
}
