import { pinFor, bank, forest, hospital, market, peak, place, restrooms, shops, taxi } from './city.ts'
import { type RoomState, active } from './data.ts'
import { type Product, products, stockAt } from './commerce.ts'
import type { Visit } from './visits.ts'

export const errandSteps = {
  wash: ['Soap', 'Scrub', 'Rinse', 'Dry'],
  stock: ['Wipes', 'Gauze', 'Ice'],
  mirror: ['Collar', 'Hair', 'Smile'],
}
export const errandHelp = {
  wash: 'Wash up for half visibility',
  stock: 'Pack five supplies for the night shift · earn $17',
  mirror: 'Copy three poses to tidy up · crew Sus −3',
}
export function itemsFor(v: Visit): Product[] {
  const k = v.place
  if (k === hospital && v.menu === 'shelf') return products[0].slice(0, 3)
  if (k === market) {
    const [gear, liquor, , flower, cocoa, food] = products
    const items =
      v.menu === 'counter'
        ? [flower[0], cocoa[0], liquor[0], food[0]]
        : v.menu === 'shelf'
          ? [food[1], food[2], food[3]]
          : [gear[1], liquor[2], gear[2]]
    return items.map((p) => ({ ...p, price: Math.max(2, p.price - 2) }))
  }
  if (shops.includes(k)) {
    if (v.menu === 'counter') return stockAt(k)
    if (v.menu === 'shelf')
      return stockAt(k)
        .slice(-2)
        .map((item) => ({ ...item, price: Math.max(2, item.price - 1) }))
  }
  return []
}
export const care = (v: Visit) =>
  v.place === hospital && v.menu === 'back'
    ? 'stock'
    : restrooms.includes(v.place)
      ? v.menu === 'back'
        ? 'mirror'
        : v.menu === 'counter'
          ? 'wash'
          : undefined
      : undefined
export function canSearch(v: Visit) {
  if (!v.menu) return false
  const k = v.place
  if (k === bank || k === hospital || k === market) return false
  if (shops.includes(k)) return v.menu === 'back'
  return v.menu === 'shelf'
}
export const canWire = (s: RoomState, i: number, j: number) =>
  i !== j && s.players[j]?.online && active(s.players[j])
export const balance = (s: RoomState, i: number) => s.players[i]?.cash ?? 0
export const deposit = (s: RoomState, i: number) => s.players[i]?.savings ?? 0
export function destinationFor(s: RoomState, i: number, v: Visit) {
  const c = s.world!.city!
  if (v.place === forest) return peak
  if (v.place === peak) return forest
  if (v.place === taxi) return c.votes[i] ?? pinFor(c, i)
  return
}
export const cabFare = (origin: number, dest: number) =>
  Math.min(
    15,
    3 + Math.floor(Math.hypot(place(origin).x - place(dest).x, place(origin).z - place(dest).z) / 128),
  )
export const personal = (s: RoomState, i: number, k: number) => s.world?.city?.scores?.[k]?.[i]

// Street pickup adds a small surcharge to the cheaper dispatch desk fare.
export function streetFare(p: { x: number; z: number }, dest: number) {
  const q = place(dest)
  return Math.min(19, 6 + Math.floor(Math.hypot(p.x - q.x, p.z - q.z) / 124))
}
