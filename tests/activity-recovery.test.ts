import { expect, it } from 'vitest'
import { setup } from './city-helper'
import { choices } from '../src/quick-activity'
import { names } from '../shared/data'
import { bank, isEvent, place } from '../shared/city'
import { select } from '../server/city'
import { stateFor } from '../server/festival'
import { SceneReader, SceneWriter } from '../shared/scene-stream'

function start(id: number) {
  const room = setup(11, 2)
  const { w, s, t } = room, q = place(id)
  select(w, id)
  Object.assign(w.van, { x: q.x - 2, z: q.road + 2.48, yaw: Math.PI / 2, speed: 0 })
  t.syncSeats()
  s.sus = 0
  if (isEvent(id)) {
    t.enterVenue(w.people[0])
    if (id === 0) w.people.forEach((_, j) => t.mount(j, j))
    else if (id < 10) w.people.forEach((_, j) => t.outing.use(j, 'order'))
  } else {
    t.side.open(0)
    const v = w.city!.guests![0]
    if (id === bank) v.x = -4
    v.menu = id === bank ? 'shelf' : 'counter'
    t.side.control(0, 'visit:solo')
  }
  return room
}

it.each(choices.flatMap(section => section.ids))('reconnects to activity %i with current state and fresh controls', id => {
  const { game, s, t, w } = start(id)
  const view = () => stateFor(s, names[0], t)
  const advance = (ms: number) => {
    for (let j = 0; j < ms; j += 40) game.advance(game.now + 40)
  }
  advance(5200)
  const scene = view().world!
  expect(scene.stop).toBe(id)
  expect(scene.step).not.toBe('road')
  const input = (seq: number) => game.input(names[0], {
    type: 'control', epoch: s.epoch,
    value: { seq, steer: 0.3, go: 0.6, yaw: 0, pitch: 0, hold: true },
  })
  input(99)
  game.drop(names[0])
  advance(1000)
  const before = structuredClone(view().world!)
  expect(game.join(names[0], 'Returned')).toBe(names[0])
  expect(s.host).toBe(names[1])
  expect(t.pads[0]).toMatchObject({ hold: false, steer: 0, go: 0 })
  expect(view().world!.festival).toStrictEqual(before.festival)
  expect(view().world!.stop).toBe(id)
  const writer = new SceneWriter(), reader = new SceneReader()
  const read = (frame: number) => reader.read(structuredClone(writer.write(frame, names[0], view())))!
  expect(read(1)).toStrictEqual(view())
  input(1)
  expect(t.pads[0].seq).toBe(1)
  advance(240)
  expect(read(2)).toStrictEqual(view())
  if (!isEvent(id)) {
    expect(w.festival).toBeUndefined()
    expect(stateFor(s, names[1], t).world!.festival).toBeUndefined()
  }
})

it('holds an active side round through a slow phone reload while the other player stays on the street', () => {
  const { game, s, t } = start(51)
  game.drop(names[0])
  for (let n = 0; n < 500; n++) game.advance(game.now + 40)
  expect(game.join(names[0], 'Returned')).toBe(names[0])
  const round = stateFor(s, names[0], t).world!.festival
  expect(round?.kind).toBe('court')
  expect(round?.elapsed).toBeCloseTo(15_400)
  expect(stateFor(s, names[1], t).world!.step).toBe('road')
})
