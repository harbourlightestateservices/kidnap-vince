import { it, expect } from 'vitest'
import { setup } from './city-helper'
import { place, gym } from '../shared/city'
import { canShop } from '../shared/gifts'

function route(id: number) {
  const { game, t, w, s, use } = setup(6, 2)
  const q = place(id)
  Object.assign(w.van, { x: q.x - 2, z: q.road + 2.5, yaw: Math.PI / 2, speed: 0 })
  t.syncSeats()
  use('visit:enter')
  const v = w.city!.guests![0]
  expect(v?.place).toBe(id)
  const step = (ms: number) => {
    for (let j = 0; j < ms; j += 40) game.advance(game.now + Math.min(40, ms - j))
  }
  return { game, t, v, w, s, use, step }
}

it.each([58, 53, 54, 63, 16, gym])(
  'counts only time with access to gifts at stop %i, independently for each player',
  (id) => {
    const { game, w, use, v, s, step } = route(id)
    for (const p of w.people.slice(0, 2))
      p.phone = { state: 'seeking', message: 0, due: game.now + 5000, cycle: 68000 }
    use('visit:counter')
    use('visit:solo')
    expect(v.session).toBeDefined()
    step(6700)
    const me = w.people[0].phone!,
      friend = w.people[1].phone!
    expect(me.state).toBe('seeking')
    expect(me.paused).toBe(true)
    expect(me.due - game.now).toBeCloseTo(5000, -2)
    expect(friend.state).toBe('visit')
    expect(s.players[0].sentHome).toBeFalsy()
    use('visit:leave')
    step(640)
    expect(me.paused).toBe(false)
    expect(me.due - game.now).toBeCloseTo(4360, -2)
    step(4600)
    expect(me.state).toBe('visit')
  },
)
it('does not send a climber home in a gondola or taxi and keeps the street clock running for everyone else', () => {
  const { v, w } = route(58)
  expect(canShop(w, 0)).toBe(true)
  for (const type of ['gondola', 'taxi'] as const) {
    v.ride = { type, start: 0, end: 9500, target: 58 }
    expect(canShop(w, 0)).toBe(false)
    expect(canShop(w, 1)).toBe(true)
    delete v.ride
    expect(canShop(w, 0)).toBe(true)
  }
})
