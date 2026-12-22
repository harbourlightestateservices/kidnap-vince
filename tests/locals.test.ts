import { describe, it, expect } from 'vitest'
import { names } from '../shared/data'
import { setup } from './city-helper'
import { cityTraffic } from '../server/cityTraffic'
import { stateFor } from '../server/festival'
import { canBookmark } from '../server/bookmark'
import { canWalk, dist } from '../shared/sim'
import { citizen } from '../shared/locals'
import { neighbour, serviceAction } from '../shared/commerce'
import { place } from '../shared/city'
import { acts, streetCorner, metLocal, artist, answer, demoLength, question } from '../shared/streetActs'

function encounter(index: number, seed: number) {
  const { game, t, w, s, use } = setup(6, 2),
    c = w.city!
  w.voiceSeed = seed
  const spot = streetCorner(w, index),
    id = spot.id
  const storefront = place(spot.venue)
  s.sus = 50
  for (const p of w.people.slice(0, 2)) {
    Object.assign(p, {
      seat: -1,
      x: spot.x,
      z: spot.z - 1.84 * Math.sign(spot.z - storefront.road),
      inside: false,
    })
  }
  w.crossings = []
  cityTraffic(w, game.now, 0.033, [], [])
  const enter = (i = 0, key = 'help') => {
    game.now += 220
    use('social:' + key + ':' + id, i)
  }
  const play = (i = 0, key?: number) => {
    const a = c.acts![i]
    game.now = Math.max(a.start + demoLength(a) + 120, game.now + 110)
    use('social:play' + (key ?? answer(a)) + '-' + a.step + '-' + a.round + ':' + a.id, i)
  }
  return { game, t, w, s, c, spot, id, enter, play, use }
}
describe('locals around town', () => {
  for (const seed of [0, 31])
    acts.forEach((role, k) =>
      it(role.name + ' at corner ' + seed + ' can be approached from the road and played together', () => {
        const { game, t, w, c, spot, enter, play, s, id } = encounter(k, seed)
        const p = w.people[0],
          q = neighbour(w, p)!
        expect(canWalk(p, w.van, w)).toBe(true)
        expect(q?.id).toBe(id)
        expect(dist(q, spot)).toBeCloseTo(0)
        expect(citizen(w, q).name).toBe(role.name)
        expect(artist(q.id)).toBe(role)
        expect(serviceAction(w, 0)?.id).toBe('local:chat')
        enter()
        enter(1)
        const first = c.acts![0]
        expect(first).toBeDefined()
        expect(c.acts![1]).toBeDefined()
        expect(canBookmark(game)).toBe(false)
        const view = stateFor(s, names[1], t)
        expect(Object.keys(view.world!.city!.acts!)).toEqual(['1'])
        expect(artist(13)).toBeUndefined()
        for (const i of [0, 1]) {
          const current = c.acts![i],
            start = s.players[i].cash!,
            before = s.sus
          for (let step = 0; step < current.pattern.length; step++) {
            expect(current.step).toBe(step)
            expect(question(current).choices[answer(current)]).toBeTruthy()
            play(i)
          }
          expect(c.acts?.[i]).toBeUndefined()
          expect(metLocal(c, i, id)).toBe(true)
          expect(s.players[i].cash).toBeGreaterThan(start)
          if (i === 0) expect(s.sus).toBeLessThan(before)
          else expect(s.sus).toBe(before)
          const after = s.players[i].cash
          enter(i)
          enter(i, 'give')
          expect(c.acts?.[i]).toBeUndefined()
          expect(s.players[i].cash).toBe(after)
        }
        expect(c.met!.filter((n) => n === id)).toHaveLength(1)
      }),
    )
  it('rejects rushed guesses, forged responses, replayed steps and double taps', () => {
    const { c, game, enter, play, use, id } = encounter(1, 0)
    enter()
    const a = c.acts![0]
    game.now += 200
    const encoded = 'social:play' + answer(a) + '-0-' + a.round + ':' + id
    use(encoded)
    expect(a.step).toEqual(0)
    game.now += 4500
    use(encoded + '0')
    expect(a.step).toEqual(0)
    play()
    expect(a.step).toEqual(1)
    game.now += 180
    use(encoded)
    expect(a.step).toEqual(1)
    expect(a.misses).toEqual(0)
    for (let i = 0; i < 3; i++) {
      game.now += 5000
      enter(0, 'again')
    }
    expect(a.repeat).toBe(2)
  })
  it('no distant payouts or accidental rewards after changing seats', () => {
    const { c, t, w, s, game, enter, play, id } = encounter(3, 0)
    enter()
    w.people[0].x += 110
    const before = s.players[0].cash
    play()
    expect(c.acts![0].step).toBe(0)
    t.commerce.tick(0.03)
    expect(c.acts?.[0]).toBeUndefined()
    expect(metLocal(c, 0, id)).toBe(false)
    w.people[0].x -= 110
    enter()
    game.now += 33000
    t.commerce.tick(0.03)
    expect(c.acts?.[0]).toBeUndefined()
    expect(metLocal(c, 0, id)).toBe(true)
    expect(s.players[0].cash).toBe(before)
  })
  it('limits voluntary donations and always leaves a way to earn if broke', () => {
    const { enter, s, c, play } = encounter(0, 0)
    const wallet = s.players[0]
    wallet.cash = 2
    enter(0, 'give')
    expect(s.sus).toBe(50)
    enter()
    expect(c.acts?.[0]).toBeDefined()
    play()
    play()
    play()
    expect(wallet.cash).toBeGreaterThan(2)
    enter(1, 'give')
    enter(1, 'give')
    expect(s.players[1].cash).toBe(41)
    expect(s.sus).toBe(40)
  })
  it('two misses end the encounter without a payout', () => {
    const { enter, s, c, play, id } = encounter(2, 31)
    enter()
    const wrong = (answer(c.acts![0]) + 1) % 4
    play(0, wrong)
    play(0, wrong)
    expect(c.acts?.[0]).toBeUndefined()
    expect(metLocal(c, 0, id)).toBe(true)
    expect(s.players[0].cash).toBe(45)
  })
})
