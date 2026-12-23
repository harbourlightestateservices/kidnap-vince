import {pierXs} from './blocks.ts'
import {shops as businesses,place} from './city.ts'
import {giftPrice} from './commerce.ts'
import { roadBlocks, roadZ, stopX, spans } from './road.ts'
import type { World, Point, Action } from './sim.ts'

export type Gift = 'flowers' | 'chocolate'
export type Shop = Point & { gift: Gift }
export const searchMs = 120000
export const approachMs = 2600
export const visitMs = 12600
export const shops: Shop[] = []
function addPair(x: number) {
  for (const side of [-1, 1]) {
    // Leave room to walk up from the street without crossing bushes or road works.
    let at = x + side * 10
    while (
      pierXs.some(x=>Math.abs(at-x)<12)||
      Math.abs(at - 14 * Math.round(at / 14)) < 2.8 ||
      roadBlocks.some((b) => b.side === 1 && Math.abs(at - b.x) < 3)
    )
      at += side * 0.5
    shops.push({ x: at, z: roadZ(at) + 6.65, gift: side < 0 ? 'flowers' : 'chocolate' })
  }
}
for (let n = 0; n <= 9; n++) addPair(stopX(n))
for (const { start, end } of spans) addPair((start + end) / 2)

export function closestShop(p: Point,city=false) {
  let best = shops[0],
    distance = Infinity
  for (const shop of shops) {
    const d = Math.hypot(shop.x - p.x, shop.z - p.z)
    if (d < distance) {
      distance = d
      best = shop
    }
  }
  if(city)for(const [i,id] of businesses.entries()){
    if(i%6!==3&&i%6!==4)continue
    const q=place(id),d=Math.hypot(p.x-q.x,p.z-q.z)
    if(d<distance){
      distance=d
      best={x:q.x,z:q.z,gift:i%6===3?'flowers':'chocolate'}
    }
  }
  return best
}
// Count only time with access to the street. An outing can lock the crew indoors or at sea.
export function canShop(w: World, i: number) {
  const p = w.people[i]
  // A side round leaves the group's step on the road. Pause only the
  // participant's gift search while their controls are tied to the venue.
  const v = w.city?.guests?.[i]
  if (v && (v.session !== undefined || v.ride || v.stall || v.errand)) return false
  return (
    !w.raid &&
    !w.jail &&
    !w.incident &&
    !w.chase &&
    !p.ring &&
    !p.inside &&
    p.kart < 0 &&
    (w.step === 'road' ||
      w.step === 'return' ||
      w.step === 'park' ||
      w.step === 'meet' ||
      (w.step === 'hunt' && i !== 5) ||
      (w.step === 'activity' && !w.goal))
  )
}
export function giftAction(w: World, i: number, now?: number): Action | undefined {
  const p = w.people[i],
    c = p.phone
  if (!c || c.state === 'home' || !canShop(w, i)) return
  if (c.state === 'visit' && p.gift) {
    if (now !== undefined && (now < c.due - visitMs + approachMs || now >= c.due)) return
    if (!c.arrived) return
    return { id: 'give', label: 'Give ' + p.gift, x: p.x, z: p.z, y: 1, range: 0 }
  }
  if (p.seat >= 0 || p.gift || c.state === 'talking' || c.state === 'thanks') return
  const shop = closestShop(p)
  if (Math.hypot(p.x - shop.x, p.z - shop.z) > 3.3) return
  return { ...shop, id: 'buy:' + shop.gift, label: 'Buy ' + shop.gift + ' · $'+giftPrice[shop.gift], y: 1.4, range: 3.3 }
}
