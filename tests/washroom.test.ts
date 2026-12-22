import { expect, it } from 'vitest'
import { setup } from './city-helper'
import { place, restrooms } from '../shared/city'
import { action } from '../shared/sim'
import { stallX, canStep } from '../shared/visits'
function park(k = 60, n = 1) {
  const { game, w, t, s, use } = setup(3, n)
  const q = place(k)
  Object.assign(w.van, { x: q.x - 1, z: q.road + 2.47, yaw: Math.PI / 2, speed: 0 })
  t.syncSeats()
  for (let j = 0; j < n; j++) use('visit:enter', j)
  function run(ms: number) {
    const target = game.now + ms
    while (game.now < target) game.advance(Math.min(game.now + 40, target))
  }
  const rooms = w.city!.guests!
  const approach = (i = 0, d = 1) => Object.assign(rooms[i], { x: d * stallX, z: 0.04, yaw: 0 })
  return { t, w, s, game, use, run, rooms, p: w.people[0], approach }
}
it.each(restrooms)('lets visitors use an open toilet at %i and still use the sink', (k) => {
  const { w, s, use, run, rooms, p, approach } = park(k)
  p.buzz = { units: 8, spores: 6, doses: 1, vision: 'props' }
  use('visit:toilet')
  expect(rooms[0].stall).toBeUndefined()
  approach()
  expect(action(w, 0, s)?.id).toEqual('visit:toilet')
  expect(canStep(stallX, -2.7, k)).toEqual(false)
  use('visit:toilet')
  use('visit:flush')
  expect(rooms[0].stall?.flush).toBeUndefined()
  run(3240)
  expect(action(w, 0, s)?.id).toEqual('visit:flush')
  use('visit:flush')
  expect(rooms[0].stall?.flush).toBeGreaterThanOrEqual(3200)
  run(1700)
  expect(p.buzz).toMatchObject({ units: 4, spores: 2, vision: 'props' })
  expect(rooms[0].stall).toBeUndefined()
  use('visit:toilet')
  run(7560)
  expect(p.buzz.units).toEqual(4)
  expect(rooms[0].note).toContain('No change')
  Object.assign(rooms[0], { x: 0, z: 0 })
  use('visit:counter')
  expect(rooms[0].menu).toBe('counter')
})
it('allocates two private stalls and cancels without granting a reward', () => {
  const { use, p, rooms, approach, run } = park(60, 3)
  p.buzz = { units: 2, spores: 0 }
  for (let j = 0; j < 3; j++) {
    approach(j, j === 2 ? -1 : 1)
    use('visit:toilet', j)
  }
  expect(rooms[0].stall?.side).toBe(1)
  expect(rooms[1].stall).toBeUndefined()
  expect(rooms[1].note).toContain('Occupied')
  expect(rooms[2].stall?.side).toBe(-1)
  run(1000)
  use('visit:cancel')
  use('visit:toilet', 1)
  expect(rooms[1].stall?.side).toBe(1)
  run(7800)
  expect(p.buzz?.units).toBe(2)
})
it('auto flush clears the last effects, and a toilet cannot be used at the bank', () => {
  const { use, p, approach, run } = park()
  p.buzz = { units: 4, spores: 4, doses: 1, vision: 'props' }
  approach()
  use('visit:toilet')
  run(7380)
  expect(p.buzz).toBeUndefined()
  expect(p.sway).toEqual(0)
  const site = park(49)
  site.approach()
  site.use('visit:toilet')
  expect(site.rooms[0].stall).toBeUndefined()
})
