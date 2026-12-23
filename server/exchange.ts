import { names } from '../shared/data.ts'
import { blockedTrade, tradeFor, tradeName, type Trade } from '../shared/exchange.ts'
import type { Street } from './street.ts'
import { credit } from './rewards.ts'

function remove(t: Street, deal: Trade) {
  const c = t.w.city!
  c.trades = c.trades?.filter((x) => x !== deal)
  if (!c.trades?.length) delete c.trades
}
export function clearTrades(t: Street) {
  const { s, w, now } = t
  for (const deal of w.city?.trades ?? []) {
    if (blockedTrade(s, deal, now)) remove(t, deal)
  }
}
export function exchange(t: Street, i: number, value: string, next: number[]) {
  const { w, s, party, now } = t
  const c = w.city!
  clearTrades(t)
  const offer = /^trade:offer:([0-5]):([0-4]):(\d\d?):(\d\d?)$/.exec(value)
  if (offer) {
    if (now < next[i]) return party.feed(i, 'Give your friend a moment before offering again')
    const [, friend, slot, id, price] = offer
    if (tradeFor(s, i) || tradeFor(s, +friend)) return party.feed(i, 'Finish the open trade first')
    const deal = { at: Math.floor(now), from: i, to: +friend, slot: +slot, id: +id, price: +price }
    const block = blockedTrade(s, deal, now)
    if (block) return party.feed(i, block)
    ;(c.trades ??= []).push(deal)
    next[i] = now + 3600
    party.feed(i, 'Offered ' + tradeName(deal.id) + ' to ' + names[deal.to] + ' · 20s')
    party.feed(
      deal.to,
      names[i] +
        ' offered ' +
        tradeName(deal.id) +
        (deal.price ? ' · $' + deal.price : ' free') +
        ' · Open Pack',
    )
    return
  }
  const deal = tradeFor(s, i)
  if (!deal) return
  const { at, from, to, slot, id, price } = deal
  const tag = from + ':' + at
  if (value === 'trade:no:' + tag) {
    remove(t, deal)
    party.feed(i === to ? from : to, names[i] + (i === to ? ' declined' : ' cancelled') + ' the offer')
    return
  }
  // Only the recipient can agree. Never trust a client-supplied price or
  // slot during confirmation. The current state was re-checked just above.
  if (i !== to || value !== 'trade:yes:' + tag) return
  remove(t, deal)
  if (slot === 4) {
    w.people[to].gift = w.people[from].gift
    delete w.people[from].gift
  } else {
    s.players[from].bag!.splice(slot, 1)
    ;(s.players[to].bag ??= []).push(id)
  }
  if (price) {
    credit(s.players[to], -price)
    credit(s.players[from], price)
  }
  const name = tradeName(id)
  party.feed(from, name + ' to ' + names[to] + (price ? ' · +$' + price : ' · Gift sent'))
  party.feed(to, name + ' from ' + names[from] + (price ? ' · −$' + price : ' · Free'))
}
