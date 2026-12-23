import { canSendCash } from './commerce.ts'
import { props, type RoomState } from './data.ts'

export const dealMs = 20000
export const prices = [0, 5, 10, 15, 20]
// Slot 4 is an apology gift. Its receipt is separate from the four bag slots.
// The codes 36/37 travel only through this protocol, never into props or loot.
export type Trade = { at: number; from: number; to: number; slot: number; id: number; price: number }
export function tradeItem(s: RoomState, i: number, slot: number) {
  if (slot === 4) {
    const gift = s.world?.people[i]?.gift
    return gift === 'flowers' ? 36 : gift === 'chocolate' ? 37 : undefined
  }
  return s.players[i]?.bag?.[slot]
}
export const tradeName = (id: number) => (id === 36 ? 'Bouquet' : id === 37 ? 'Chocolates' : props[id])
export const tradeFor = (s: RoomState, i: number) =>
  s.world?.city?.trades?.find((x) => x.from === i || x.to === i)
export function canOffer(s: RoomState, i: number, j: number) {
  if (!canSendCash(s, i, j)) return false
  const w = s.world!
  for (const k of [i, j]) {
    const p = w.people[k]
    if (
      s.players[k].away ||
      w.city?.guests?.[k] ||
      w.city?.acts?.[k] ||
      p.ring ||
      p.buzz?.blackout ||
      p.phone?.state === 'talking'
    )
      return false
  }
  return true
}
export function blockedTrade(s: RoomState, deal: Trade, now: number) {
  if (now >= deal.at + dealMs || deal.at > now) return 'Offer expired'
  if (!canOffer(s, deal.from, deal.to)) return 'Stay together on the street to trade'
  if (tradeItem(s, deal.from, deal.slot) !== deal.id || !tradeName(deal.id)) return 'Item no longer available'
  if (!prices.includes(deal.price)) return 'Price changed'
  if (deal.slot === 4) {
    if (s.world!.people[deal.to].gift) return 'Gift already packed'
  } else if ((s.players[deal.to].bag?.length ?? 0) >= 4) return 'Bag full'
  return (s.players[deal.to].cash ?? 0) < deal.price ? 'Not enough cash' : ''
}
