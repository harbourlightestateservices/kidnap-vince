import { expect, it } from 'vitest'
import { SceneReader, SceneWriter } from '../shared/scene-stream'
import { stateFor } from '../server/festival'
import { names } from '../shared/data'
import { setup } from './city-helper'

it('reconstructs independent street snapshots, including a shared van transform, deletes and empty arrays', () => {
  const { game, s, t, w } = setup(6, 2)
  const tx = new SceneWriter(), rx = new SceneReader()
  const issue = (frame: number) => structuredClone(tx.write(frame, names[0], stateFor(s, names[0], t)))
  const a = issue(1)
  expect(a.s).toBeDefined()
  const before = rx.read(a)!
  const oldX = before.world!.van.x
  w.van.x += 4
  w.people[0].seat = -1
  w.people[0].held = 32
  s.players[1].bag = [20, 24]
  s.players[1].style = '123456789'
  s.players[1].away = true
  game.advance(game.now + 40)
  const update = issue(2)
  expect(update.s).toBeUndefined()
  expect(JSON.stringify(update).length).toBeLessThan(JSON.stringify(a).length / 2)
  const after = rx.read(update)!
  expect(after).toStrictEqual(stateFor(s, names[0], t))
  expect(before.world!.van.x).toBe(oldX)
  expect(before.players[1].away).toBeUndefined()
  expect(after.world!.fleet![0].x).toBe(w.van.x)
  s.players[1].bag = []
  s.players[1].style = undefined
  delete s.players[1].away
  w.people[0].held = -1
  expect(rx.read(issue(3))).toStrictEqual(stateFor(s, names[0], t))
  expect(after.players[1].bag).toEqual([20, 24])
})

it('resynchronizes after an omitted packet, and re-keys every seat and phase transition', () => {
  const { s, t } = setup(11, 3)
  const tx = new SceneWriter(), rx = new SceneReader()
  const send = (n: number, i = 0) => structuredClone(tx.write(n, names[i], stateFor(s, names[i], t)))
  expect(rx.read(send(1))).toBeDefined()
  send(2)
  expect(rx.read(send(3))).toBeUndefined()
  tx.reset()
  expect(rx.read(send(4))).toStrictEqual(stateFor(s, names[0], t))
  const seat = send(5, 1)
  expect(seat.s).toBeDefined()
  expect(rx.read(seat)).toStrictEqual(stateFor(s, names[1], t))
  t.raid.begin()
  const raid = send(6, 1)
  expect(raid.s).toBeDefined()
  expect(rx.read(raid)).toStrictEqual(stateFor(s, names[1], t))
})

it('keeps private menus off other players’ connections when their update cadence differs', () => {
  const { s, t, w } = setup(6, 2)
  const tx = [new SceneWriter(), new SceneWriter()], rx = [new SceneReader(), new SceneReader()]
  const sample = (n: number, i: number) => rx[i].read(
    structuredClone(tx[i].write(n, names[i], stateFor(s, names[i], t))),
  )!
  sample(1, 0)
  sample(1, 1)
  w.city!.guests = { 0: { place: 51, x: 0, z: 1, yaw: 0, pitch: 0, speed: 0, since: 0, menu: 'counter' } }
  expect(sample(2, 0).world!.city!.guests![0].menu).toBe('counter')
  w.city!.guests[0].note = 'Only I should see this'
  expect(sample(3, 0).world!.city!.guests![0].note).toBe('Only I should see this')
  const other = sample(2, 1).world!.city!.guests![0]
  expect(other.menu).toBeUndefined()
  expect(other.note).toBeUndefined()
  expect(other.place).toBe(51)
})

it('preserves every moving object and timer through jitter and periodic full pictures', () => {
  const { s, game, t, w } = setup(11, 4)
  const tx = new SceneWriter(), rx = new SceneReader()
  for (let n = 1; n <= 150; n++) {
    game.input(names[0], {
      type: 'control', epoch: s.epoch,
      value: { seq: n, yaw: 0, pitch: 0, steer: Math.sin(n / 50) * 0.1, go: 1 },
    })
    game.advance(game.now + [27, 41, 69, 40, 42][n % 5])
    if (n % 6 === 0) continue
    w.people[0].yaw = n === 5 ? -0 : n === 4 ? 0 : Math.cos(n)
    const projected = stateFor(s, names[0], t)
    const message = structuredClone(tx.write(n, names[0], projected))
    expect(rx.read(message), 'frame ' + n).toStrictEqual(projected)
  }
})
