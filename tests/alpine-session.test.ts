import { it, expect } from 'vitest'
import { setup } from './city-helper'
import { names } from '../shared/data'
import { place } from '../shared/city'
import { stateFor } from '../server/festival/index'
import type { AlpineState } from '../shared/festival/alpine'

it.each([53, 54, 55, 56, 57, 58, 59])(
  'runs %i for a subgroup, accepts independent input and carries on after someone leaves',
  (stop) => {
    const { game, t, w, use, s } = setup(6, 4)
    const destination = place(stop)
    Object.assign(w.van, { x: destination.x - 2, z: destination.road + 2.5, yaw: Math.PI / 2, speed: 0 })
    t.syncSeats()
    const advance = (ms: number) => {
      for (let j = 0; j < ms; j += 40) game.advance(game.now + 40)
    }
    const view = (i: number) => stateFor(s, names[i], t).world!
    const ride = (i: number) => view(i).festival!.data as AlpineState
    const enter = (i: number) => {
      use('visit:enter', i)
      use('visit:counter', i)
    }
    enter(1)
    use('visit:invite', 1)
    const session = w.city!.guests![1].session
    enter(2)
    use('visit:join:' + session, 2)
    use('visit:start', 1)
    expect(view(1).festival?.elapsed).toBe(-4600)
    expect(ride(1).crew.map(Boolean)).toEqual([false, true, true, false, false, false])
    expect(view(2).stop).toBe(stop)
    expect(view(0).festival).toBeUndefined()
    expect(w.step).toBe('road')
    expect(w.people[0].seat).toBe(0)
    advance(6400)
    enter(3)
    use('visit:join:' + session, 3)
    expect(view(3).festival).toBeUndefined()
    expect(ride(2).crew[3]).toBeNull()
    const before = ride(2).crew[2]!.s
    const initialX = ride(1).crew[1]!.x
    for (let j = 0; j < 11; j++) {
      for (const i of [1, 2]) {
        t.pads[i].steer = i === 1 ? -1 : 1
        t.pads[i].time = t.now
      }
      advance(40)
    }
    const a = ride(1),
      b = ride(2)
    expect(a.seed).toBe(b.seed)
    expect(a.crew[1]!.x - initialX).toBeLessThan(-0.8)
    expect(b.crew[2]!.x - initialX).toBeGreaterThan(0.8)
    expect(b.crew[2]!.s).toBeGreaterThan(before)
    expect(a.crew).toEqual(b.crew)
    a.crew[1]!.points = 99999
    expect(ride(2).crew[1]!.points).not.toBe(99999)
    use('visit:quit', 1)
    advance(120)
    expect(view(1).festival).toBeUndefined()
    expect(ride(2).crew[1]).toBeNull()
    expect(ride(2).crew[2]!.s).toBeGreaterThan(b.crew[2]!.s)
    use('visit:quit', 2)
    advance(80)
    expect(w.city!.sessions).toHaveLength(0)
    expect(w.step).toBe('road')
    expect(w.people[0].seat).toBe(0)
  },
)
