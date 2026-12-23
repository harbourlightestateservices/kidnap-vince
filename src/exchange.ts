import { names, type RoomState } from '../shared/data'
import { tradeName, tradeItem, prices, tradeFor, canOffer, dealMs } from '../shared/exchange'
import { effectText } from '../shared/party'
import { pickupIcon } from './propIcon'
import './exchange.css'

const $ = (id: string) => document.getElementById(id)!
const image = (id: number) => (id >= 36 ? (id === 36 ? '✿' : '♥') : pickupIcon(id))
const cost = (n: number) => (n === 0 ? 'Free' : '$' + n)
function choice(id: string, title: string, options: [number, string][]) {
  return `<label>${title}<select id="${id}">${options.map(([i, s]) => `<option value="${i}">${s}</option>`).join('')}</select></label>`
}
function refresh() {
  const get = (id: string) => ($(id) as HTMLSelectElement).value
  const b = $('offerItem') as HTMLButtonElement
  const [slot, id] = get('giveItem').split('/')
  const label = tradeName(+id)
  const c = +get('givePrice')
  b.dataset.role = ['trade', 'offer', get('giveFriend'), slot, id, c].join(':')
  b.innerHTML = `<b>${image(+id)} Offer ${label} · ${cost(c)}</b><span>${names[+get('giveFriend')]} has 20s to accept.</span>`
}
function paintTrade(s: RoomState, i: number, friends: number[], now: number) {
  const p = s.players[i],
    deal = tradeFor(s, i)
  const box = $('tradeDesk')
  const near = friends.filter((j) => canOffer(s, i, j))
  const token = [i, near, p.bag, p.cash, s.world?.people[i].gift, deal?.at, deal?.from].join(':')
  if (token !== box.dataset.offer) {
    box.dataset.offer = token
    if (deal) {
      const receiving = i === deal.to
      const tag = deal.from + ':' + deal.at
      box.innerHTML = `<div class="incoming">
 <strong>${receiving ? names[deal.from] + ' offers' : 'Offered to ' + names[deal.to]} · <time id="offerTime"></time></strong>
 <b>${image(deal.id)} ${tradeName(deal.id)} · ${cost(deal.price)}</b>
 <p>${deal.id >= 36 ? 'Keep ready for a surprise visit.' : effectText(deal.id)}</p>
 ${receiving ? `<button data-role="trade:yes:${tag}">Accept${deal.price ? ' for $' + deal.price : ' gift'}</button>` : ''}
 <button data-role="trade:no:${tag}">${receiving ? 'Decline' : 'Cancel offer'}</button></div>`
    } else {
      const items: [number, string][] = []
      for (let slot = 0; slot <= 4; slot++) {
        const id = tradeItem(s, i, slot)
        if (id !== undefined) items.push([slot, tradeName(id)])
      }
      const pick = near.length > 0 && items.length > 0
      box.innerHTML = `<strong>$${p.cash ?? 0} · Crew trades</strong>
 ${
   !near.length
     ? '<p>Stand within 6 m of a friend on the street, or ride together. Finish any calls or activities first.</p>'
     : !items.length
       ? '<p>Buy supplies or pack what you’re holding before offering a trade.</p>'
       : choice(
           'giveFriend',
           'Offer to',
           near.map((j) => [j, names[j]]),
         ) +
         '<label>From your pack<select id="giveItem">' +
         items.map(([n, v]) => `<option value="${n}/${tradeItem(s, i, n)}">${v}</option>`).join('') +
         '</select></label>' +
         choice(
           'givePrice',
           'Ask for',
           prices.map((n) => [n, cost(n)]),
         ) +
         '<button id="offerItem"></button><p>Nothing changes hands until they accept. Stay close while they decide.</p>'
 }
 ${friends.length ? '<strong>Send cash now</strong>' + friends.map((j) => `<button data-role="share:${j}" ${(p.cash ?? 0) < 5 ? 'disabled' : ''}>Give ${names[j]} $5</button>`).join('') : ''}`
      if (pick) {
        box.onchange = refresh
        refresh()
      }
    }
  }
  const clock = $('offerTime')
  if (deal && clock) {
    const seconds = Math.max(0, Math.ceil((deal.at + dealMs - now) / 1000)) + 's'
    if (clock.textContent !== seconds) clock.textContent = seconds
  }
}
export function tradeUi(s: RoomState, i: number, now: number, active: boolean, friends: number[]) {
  const live = active && !!s.world?.city && !s.solo && !s.practicing
  const offer = live && tradeFor(s, i)
  const tab = $('openTrades')
  if (tab.hidden === live) tab.hidden = !live
  const incoming = !!offer && offer.to === i
  if (incoming !== $('pack').classList.contains('invited')) {
    $('pack').classList.toggle('invited', incoming)
    tab.classList.toggle('invited', incoming)
    tab.textContent = incoming ? 'Offer' : 'Trade'
  }
  if (!live || $('contents').hidden || $('contents').dataset.page !== 'trade') return
  paintTrade(s, i, friends, now)
}
