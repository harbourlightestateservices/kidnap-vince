import { photoStops } from '../shared/album.ts'
import { payPlaces } from './rewards.ts'
import { active, names } from '../shared/data.ts'
import { driver, type World } from '../shared/sim.ts'
import { available, chooseNext, isEvent, place, venues } from '../shared/city.ts'
import type { Street } from './street.ts'

export function select(w: World, id: number) {
  const c = w.city
  if (!c) return
  c.pin = id
  if (id < venues.length) {
    w.stop = w.trip = id
    w.sign = place(id).name
  }
}
export function departCity(w: World) {
  const c = w.city!
  if (c.pin === w.stop || !available(w, c.pin)) c.pin = chooseNext(w)
  // A detour or errand leaves an eligible event ready in the background.
  const pin = c.pin
  select(w, pin >= venues.length ? chooseNext(w) : pin)
  c.pin = pin
}
export function pinPersonal(t: Street, i: number, id: number) {
  const c = t.w.city!
  if (c.photoPins) delete c.photoPins[i]
  ;(c.personalPins ??= {})[i] = id
  if (t.s.players.filter((a) => a.online && active(a)).length < 2) {
    if (t.w.step === 'return') c.pin = id
    else select(t.w, id)
  }
}
// A private detour is over when its owner leaves the venue. In solo play
// select() also moved the group pin, so restore the next eligible event.
export function finishDetour(t: Street, i: number, from: number) {
  const { w } = t,
    c = w.city!
  if (c.photoPins?.[i] === from) delete c.photoPins[i]
  if (c.votes[i] === from) delete c.votes[i]
  if (c.personalPins?.[i] === from) delete c.personalPins[i]
  if (c.pin === from && !isEvent(from) && from !== 9) select(w, chooseNext(w))
}
export function voteRoute(t: Street, i: number, value: string) {
  const { w, s } = t,
    c = w.city
  if (!c || w.raid || w.jail || w.incident || w.chase || !['road', 'return', 'meet'].includes(w.step)) return
  if (value === 'route:crew') {
    const from = c.personalPins?.[i]
    if (from !== undefined) finishDetour(t, i, from)
    delete c.votes[i]
    t.party.feed(i, 'Crew GPS · ' + place(c.pin).name)
    return
  }
  if (/^route:photo:\d{1,2}$/.test(value)) {
    const id=Number(value.slice(12))
    if (!photoStops(w).includes(id) || c.album?.[id]!==undefined || c.guests?.[i] || c.acts?.[i]) return
    c.votes[i]=id
    pinPersonal(t,i,id)
    ;(c.photoPins??={})[i]=id
    t.party.feed(i,'Photo job · '+place(id).name+' · face the sign on foot')
    return
  }
  if (!/^route:\d{1,2}$/.test(value)) return
  const id = Number(value.slice(6))
  if (!available(w, id)) return
  if (c.photoPins) delete c.photoPins[i]
  c.votes[i] = id
  if (!isEvent(id) && id !== 9) {
    pinPersonal(t, i, id)
    t.party.feed(i, 'Your GPS · ' + place(id).name)
    return
  }
  if (c.personalPins) delete c.personalPins[i]
  const count = new Map<number, number>()
  for (const [j, p] of s.players.entries()) {
    const dest = c.votes[j]
    if (
      !p.online ||
      !active(p) ||
      dest === undefined ||
      (!isEvent(dest) && dest !== 9) ||
      !available(w, dest)
    )
      continue
    count.set(dest, (count.get(dest) ?? 0) + 1)
  }
  const onWheel = c.votes[driver(w)]
  const weight = (n: number) => (count.get(n) ?? 0) + (n === onWheel ? 0.4 : 0) + (n === c.pin ? 0.1 : 0)
  const pin = Array.from(count.keys()).sort((a, b) => weight(b) - weight(a))[0]
  if (pin === undefined) return
  if (w.step === 'return') c.pin = pin
  else select(w, pin)
  t.say(names[i] + ' picked ' + place(id).game + ' • GPS to ' + place(pin).name)
}

export function completeEvent(t: Street) {
  const { w } = t,
    c = w.city
  if (!c || !isEvent(w.stop) || c.done.includes(w.stop)) return
  payPlaces(t)
  const podiums = (c.placings ??= {})
  podiums[w.stop] = t.s.order.map(id => names.indexOf(id))
  c.done.push(w.stop)
  delete c.slices
  delete c.driving
  delete c.photoPins
  c.outing++
  c.last = w.stop
  c.votes = {}
  c.personalPins = {}
  delete c.gather
  c.pin = chooseNext(w)
}
export function leaveStop(t: Street) {
  const { w } = t,
    c = w.city
  if (!c) return
  if (place(w.stop).kind === 'break' && !c.visited.includes(w.stop)) {
    c.visited.push(w.stop)
    c.last = w.stop
    c.votes = {}
  }
  if (!available(w, c.pin)) c.pin = chooseNext(w)
}
