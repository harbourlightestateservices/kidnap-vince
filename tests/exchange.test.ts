import { it, expect } from 'vitest'
import { setup } from './city-helper'
import { bookmark } from '../server/bookmark'
import { tradeFor, canOffer } from '../shared/exchange'
import { products } from '../shared/commerce'
function friends() {
  const { s, w, t, use, game } = setup(3, 4)
  t.syncSeats()
  const action = (x: string, i = 0, wait = 255) => {
    game.now += wait
    use(x, i)
  }
  const a = s.players[0],
    b = s.players[1]
  a.bag = [20, 35, 32]
  b.bag = [28]
  const offer = (price = 5) => {
    action('trade:offer:1:1:35:' + price)
    return tradeFor(s, 1)
  }
  return { s, w, t, use, game, a, b, action, offer }
}
it('hands off one item only after acceptance and keeps money and the original gift intact until then', () => {
  const { s, w, t, a, b, action, offer, game } = friends()
  const item = offer()!
  expect(item).toMatchObject({ slot: 1, from: 0, to: 1, price: 5, id: 35 })
  expect(a.bag).toEqual([20, 35, 32])
  expect(b.bag).toEqual([28])
  expect(bookmark(game)?.state.world?.city?.trades).toBeUndefined()
  action('trade:yes:0:' + item.at, 2)
  action('trade:yes:0:' + (item.at + 1), 1)
  expect(b.bag).toEqual([28])
  action('trade:yes:0:' + item.at, 1)
  expect(a.bag).toEqual([20, 32])
  expect(b.bag).toEqual([28, 35])
  expect([a.cash, b.cash]).toEqual([50, 40])
  action('trade:yes:0:' + item.at, 1)
  expect([a.cash, b.cash]).toEqual([50, 40])
  expect(tradeFor(s, 0)).toBeUndefined()
  expect(w.city?.trades?.length ?? 0).toBe(0)
})
it.each([
  'full',
  'spent',
  'out of range',
  'changed',
  'caught',
  'away',
  'stale',
  'other building',
  'cut off',
  'call',
  'decline',
  'cancel',
])('does not commit a trade that became invalid (%s)', (reason) => {
  const { s, w, t, a, b, action, offer, game } = friends()
  const deal = offer()!
  switch (reason) {
    case 'full':
      b.bag = [1, 2, 3, 4]
      break
    case 'spent':
      b.cash = 4
      break
    case 'out of range':
      w.people[1].x += 80
      break
    case 'changed':
      a.bag!.shift()
      break
    case 'caught':
      b.caught = 'Street'
      break
    case 'away':
      b.online = false
      break
    case 'stale':
      game.now += 21000
      break
    case 'other building':
      w.city!.guests = { 1: { place: 28 } } as any
      break
    case 'cut off':
      w.step = 'squad'
      break
    case 'call':
      w.people[0].phone = { state: 'talking' } as any
      break
    case 'decline':
      action('trade:no:0:' + deal.at, 1)
      break
    case 'cancel':
      action('trade:no:0:' + deal.at)
      break
  }
  action('trade:yes:0:' + deal.at, 1)
  expect(a.cash).toBe(45)
  expect(a.bag).toContain(35)
  expect(b.bag).not.toContain(35)
})
it('prevents duplicate offers and prices outside the fixed list', () => {
  const { offer, s, action, b, a } = friends()
  expect(offer(-5)).toBeUndefined()
  expect(offer(100)).toBeUndefined()
  expect(offer(3.5)).toBeUndefined()
  const offer1 = offer(0)!
  action('trade:offer:2:1:35:10')
  expect(tradeFor(s, 2)).toBeUndefined()
  action('trade:yes:0:' + offer1.at, 1)
  expect([a.cash, b.cash]).toEqual([45, 45])
  expect(b.bag).toContain(35)
})
it('lets a single friend pick up a gift and bring it to a friend without using up a bag slot', () => {
  const { s, w, t, action } = friends()
  const single = 3
  delete w.people[single].phone
  expect(t.commerce.purchase(single, products[3][0])).toContain('Bouquet')
  expect(w.people[single].gift).toBe('flowers')
  expect(canOffer(s, single, 0)).toBe(true)
  action('trade:offer:0:4:36:0', single)
  const deal = tradeFor(s, 0)!
  expect(deal.id).toBe(36)
  action('trade:yes:3:' + deal.at, 0)
  expect(w.people[0].gift).toBe('flowers')
  expect(w.people[single].gift).toBeUndefined()
  expect(s.players[0].bag).toHaveLength(3)
})

it('allows the buyer to offer something back immediately and the seller to respond promptly', () => {
  const { s, action, offer, b } = friends()
  const first = offer()!
  action('trade:yes:0:' + first.at, 1)
  action('trade:offer:0:0:28:0', 1, 70)
  const response = tradeFor(s, 0)!
  expect(response).toMatchObject({ from: 1, to: 0, price: 0, id: 28 })
  action('trade:no:1:' + response.at, 0, 70)
  expect(tradeFor(s, 0)).toBeUndefined()
  expect(b.bag).toEqual([28, 35])
})
