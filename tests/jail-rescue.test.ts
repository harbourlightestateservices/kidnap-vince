import { expect, it } from 'vitest'
import { Game } from '../server/game'
import { names } from '../shared/data'
import { inBeam, intercom, jailTarget, keyRacks } from '../shared/jail'
import { action, dist, toward } from '../shared/sim'
import { atPlaza } from './plaza'

function mission(humans = 2, captives = [4, 5]) {
  const g = new Game(29)
  for (const name of names.slice(0, humans)) {
    g.join(name, name)
    g.input(name, { type: 'ready' })
  }
  g.input(names[0], { type: 'option', value: 'quick' })
  g.input(names[0], { type: 'start' })
  const street = g.street!,
    w = street.w
  atPlaza(street)
  street.party.end(true)
  street.step('road')
  w.people.forEach((p, i) => {
    p.stamp = g.now
    if (captives.includes(i)) {
      street.outing.lose(i, 'Road pursuit')
      p.arrestedAt = g.now - 6000
      p.seat = -1
    } else p.seat = i
  })
  Object.assign(w.van, { x: 17, z: -31.4, yaw: Math.PI / 2, speed: 0 })
  street.convoy.start()
  street.syncSeats()
  let seq = 0
  function send(use: string, i = 0, go = 0, yaw = 0) {
    g.input(names[i], {
      type: 'control',
      epoch: g.s.epoch,
      value: { seq: ++seq, use, go, steer: 0, pitch: 0, yaw },
    })
  }
  function tick(ms: number) {
    for (let n = 0; n < ms; n += 50) g.advance(g.now + 50)
  }
  send('jailEnter')
  const j = w.jail!
  function takeKey() {
    Object.assign(w.people[0], { x: 8, z: -135 })
    send('jailRadio')
    Object.assign(w.people[0], { x: j.key.x, z: -146.6 })
    send('jailKey')
    expect(j.carrier).toBe(0)
  }
  return { g, w, j, send, tick, takeKey }
}

it('books a rescuer on contact without charging a bystander who only grazed a beam', () => {
  const { g, j, w, tick } = mission()
  const guard = j.guards[0]
  Object.assign(w.people[0], guard)
  Object.assign(w.people[1], { x: guard.x + Math.sin(guard.yaw) * 2, z: guard.z - Math.cos(guard.yaw) * 2 })
  tick(50)
  expect(g.s.players[0].caught).toBe('Jailbreak')
  expect(g.s.players[1].caught).toBe('')
  expect(w.people[0].ring).toBeUndefined()
  expect(w.jail).toBeUndefined()
})

it('lets a runner at the rack ask a real bot at the intercom to divert guards', () => {
  const { w, g, j, send, tick } = mission(1)
  send('jailCall')
  tick(3400)
  expect(j.radioUntil).toBe(0)
  const helper = w.people.findIndex((p, i) => i > 0 && !j.prisoners.includes(i) && dist(p, intercom) < 1.85)
  expect(helper).toBeGreaterThan(0)
  Object.assign(w.people[0], { x: j.key.x, z: -146.6 })
  expect(action(w, 0, g.s)?.id).toBe('jailCall')
  send('jailCall')
  tick(100)
  expect(j.radioUntil).toBeGreaterThan(g.now)
  send('jailKey')
  expect(j.carrier).toBe(0)
  expect(j.guards.every((q) => !inBeam(q, w.people[0]))).toBe(true)
})

it('allows an online captive to rattle the pipes once and keeps the radio on cooldown', () => {
  const { g, j, w, tick, send } = mission(3, [2, 5])
  const knock = (i: number) => g.input(names[i], { type: 'jailKnock', epoch: g.s.epoch })
  knock(1)
  expect(j.radioUntil).toBe(0)
  knock(2)
  expect(j.radioUntil).toBeGreaterThan(g.now)
  const until = j.radioUntil
  tick(400)
  Object.assign(w.people[0], { x: 8, z: -135 })
  send('jailRadio')
  expect(j.radioUntil).toBe(until)
  tick(9600)
  knock(2)
  expect(j.radioUntil).toBe(0)
  send('jailRadio')
  expect(j.radioUntil).toBeGreaterThan(g.now)
})

it('lets a crew cut the lights once, with matching sight on the floor and in the simulation', () => {
  const { w, j, g, send, tick, takeKey } = mission()
  takeKey()
  send('jailCut')
  expect(j.guards[0].range ?? 6.15).toBeGreaterThan(5)
  Object.assign(w.people[0], { x: 16, z: -146.6 })
  expect(action(w, 0, g.s)?.id).toBe('jailCut')
  send('jailCut')
  tick(100)
  const guard = { ...j.guards[0], x: 8, z: -140, yaw: 0 }
  expect(inBeam(guard, { x: 8, z: -144 })).toBe(false)
  expect(inBeam(guard, { x: 8, z: -142 })).toBe(true)
  tick(8500)
  send('jailCut')
  tick(100)
  expect(inBeam({ ...j.guards[0], x: 8, z: -140, yaw: 0 }, { x: 8, z: -144 })).toBe(true)
})

it('only lets the carrier pass a key to an online teammate within reach', () => {
  const { w, j, g, send, takeKey } = mission()
  takeKey()
  send('jailPass')
  expect(j.carrier).toBe(0)
  Object.assign(w.people[1], { x: j.key.x + 1, z: -146.6 })
  send('jailPass', 1)
  expect(j.carrier).toBe(0)
  expect(action(w, 0, g.s)?.id).toBe('jailPass')
  send('jailPass')
  expect(j.carrier).toBe(1)
  Object.assign(w.people[0], { x: 23, z: -143.6 })
  send('jailOpen')
  expect(j.opened).toBe(false)
})

it('keeps a dropped key recoverable after a disconnect even when the intercom has expired', () => {
  const { g, w, j, send, tick, takeKey } = mission()
  takeKey()
  const drop = { x: 16, z: -146.5 }
  Object.assign(w.people[0], drop)
  g.drop(names[0])
  tick(10000)
  expect(j.radioUntil).toBe(0)
  expect(j.carrier).toBe(-1)
  expect(j.leader).toBe(1)
  send('jailKey', 1)
  expect(j.carrier).toBe(-1)
  Object.assign(w.people[1], drop)
  expect(action(w, 1, g.s)?.id).toBe('jailKey')
  send('jailKey', 1)
  expect(j.carrier).toBe(1)
  g.join(names[0], names[0])
  tick(50)
  expect(j.carrier).toBe(1)
})

it.each([0, 1])(
  'guides a lone player around cover from rack %i to the cell and out with five captives',
  (rack) => {
    const { g, w, j, send, tick } = mission(1, [1, 2, 3, 4, 5])
    j.key = keyRacks[rack]
    const stages: string[] = []
    for (let n = 0; n < 550 && w.jail; n++) {
      const a = action(w, 0, g.s)?.id
      if (a && a !== 'jailAbort') {
        stages.push(a)
        send(a)
      } else {
        const p = w.people[0]
        const to = jailTarget(w, 0)
        send('', 0, j.opened && dist(p, { x: 16, z: -134.3 }) < 1.5 ? 0 : 1, toward(p, to))
      }
      tick(50)
    }
    expect(stages).toEqual(['jailRadio', 'jailKey', 'jailCut', 'jailOpen', 'jailExit'])
    expect(g.live).toHaveLength(6)
    expect(w.jail).toBeUndefined()
    expect(w.people.map((p) => p.seat).sort()).toEqual([0, 1, 2, 3, 4, 5])
  },
)

it('guides a teammate from the entrance to a key dropped behind a locker', () => {
  const { g, w, j, send, tick, takeKey } = mission()
  takeKey()
  Object.assign(w.people[0], { x: 16, z: -146.5 })
  g.drop(names[0])
  tick(50)
  for (let n = 0; n < 160 && w.jail && j.carrier < 0; n++) {
    const p = w.people[1]
    if (action(w, 1, g.s)?.id === 'jailKey') send('jailKey', 1)
    else send('', 1, 1, toward(p, jailTarget(w, 1)))
    tick(50)
  }
  expect(j.carrier).toBe(1)
})

it('lets another rescuer take over an escort at the cell without unlocking it twice', () => {
  const { g, w, j, send, tick, takeKey } = mission()
  takeKey()
  Object.assign(w.people[0], { x: 23, z: -143.55 })
  send('jailOpen')
  g.drop(names[0])
  tick(100)
  expect(j.carrier).toBe(-1)
  Object.assign(w.people[1], { x: 23.6, z: -143.55 })
  send('jailKey', 1)
  send('jailExit', 1)
  expect(w.jail).toBeDefined()
  for (let n = 0; n < 170 && w.jail; n++) {
    const p = w.people[1]
    if (action(w, 1, g.s)?.id === 'jailExit') send('jailExit', 1)
    else send('', 1, dist(p, { x: 16, z: -134.3 }) < 1.4 ? 0 : 1, toward(p, jailTarget(w, 1)))
    tick(50)
  }
  expect(g.live).toHaveLength(6)
  expect(w.jail).toBeUndefined()
})

it('uses the same contact circle on screen and in the detection rules', () => {
  const guard = { x: 8, z: -141, yaw: 0 }
  expect(inBeam(guard, { x: 8, z: -140.05 })).toBe(false)
})

it('fails the rescue when an exposed escapee is identified, without booking the hidden carrier', () => {
  const { g, w, j, takeKey, send, tick } = mission()
  takeKey()
  Object.assign(w.people[0], { x: 23, z: -143.55 })
  send('jailOpen')
  Object.assign(w.people[5], j.guards[1])
  tick(50)
  expect(w.jail).toBeUndefined()
  expect(g.s.players[0].caught).toBe('')
  expect(g.s.players[5].caught).toBeTruthy()
})
