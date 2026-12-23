import { bank, forest, hospital, peak, place, taxi } from '../shared/city.ts'
import { names } from '../shared/data.ts'
import { reduceVisibility } from '../shared/loadout.ts'
import {
  balance,
  cabFare,
  canSearch,
  canWire,
  care,
  counterThanks,
  deposit,
  destinationFor,
  errandSteps,
  itemsFor,
} from '../shared/services.ts'
import type { Visit } from '../shared/visits.ts'
import { credit } from './rewards.ts'
import { offerParade } from './fair.ts'
import type { Street } from './street.ts'

function exercise(t: Street, i: number, v: Visit, action: string, grants: number[]) {
  const { s, game } = t,
    kind = care(v)
  if (!kind) return
  const key = v.place * 10 + ['wash', 'mirror', 'stock'].indexOf(kind)
  if (grants.includes(key)) return 'Already done here today'
  if (action === 'help' && !v.errand) {
    const n = kind === 'stock' ? 5 : kind === 'wash' ? 4 : 3
    delete v.note
    v.errand = {
      kind,
      step: 0,
      errors: 0,
      lock: 0,
      time: kind === 'wash' ? 9000 : 7000,
      pattern: Array.from({ length: n }, (_, j) =>
        kind === 'wash' ? j : Math.floor(game.random() * errandSteps[kind].length),
      ),
    }
    return ''
  }
  const e = v.errand
  if (!e || e.lock > 0 || e.time <= 0 || !/^tap:[0-3]$/.test(action)) return
  if (e.pattern[e.step] !== Number(action.at(-1))) {
    e.errors++
    if (e.errors >= 2) {
      delete v.errand
      const mistake =
        kind === 'wash'
          ? 'Soap all over the floor'
          : kind === 'stock'
            ? 'Dropped the supply tray'
            : 'Bumped the mirror'
      game.log(mistake, 2)
      return mistake + ' · +2 Group Sus · try again'
    }
    e.lock = 650
    return 'Wrong one · one more chance'
  }
  delete v.note
  e.step++
  if (e.step < e.pattern.length) {
    e.lock = 160
    return ''
  }
  delete v.errand
  grants.push(key)
  if (kind === 'wash') {
    reduceVisibility(s, i, 0.5)
    return 'Fresh again · half visibility'
  }
  if (kind === 'mirror') {
    game.log('Looking respectable', -3)
    return 'Ready for photos · −3 Group Sus'
  }
  credit(s.players[i], 17)
  return 'Night shift complete · +$17'
}

export function amenities(t: Street, i: number, v: Visit, action: string) {
  const { s, w, game } = t,
    c = w.city!,
    a = s.players[i],
    k = v.place,
    p = w.people[i]
  const grants = ((c.grants ??= {})[i] ??= [])
  if (action.startsWith('parade:')) return offerParade(t, i, action.slice(7))
  if (v.errand || action === 'help' || action.startsWith('tap:')) return exercise(t, i, v, action, grants)
  if (action === 'search' && canSearch(v)) {
    if (grants.includes(-k)) return 'You already searched here'
    grants.push(-k)
    const n = game.random()
    if (n < 0.4) return 'A left shoe and half a wedding speech'
    if (n > 0.92 && (a.bag?.length ?? 0) < 4) {
      ;(a.bag ??= []).push(32)
      return 'Found sealed water · check your pack'
    }
    const cash = 2 + Math.floor(game.random() * 7)
    credit(a, cash)
    return 'Found $' + cash + ' in loose change'
  }
  if (action.startsWith('buy:')) {
    const item = itemsFor(v, c, i).find((item) => item.key === action.slice(4))
    if (item) return t.commerce.purchase(i, item, counterThanks(v, c, i))
  }
  if (k === bank) {
    if (v.menu === 'counter' && (action === 'save' || action === 'withdraw')) {
      const n = Math.min(10, action === 'save' ? balance(s, i) : deposit(s, i))
      if (!n) return action === 'save' ? 'No cash to deposit' : 'No savings yet'
      credit(a, action === 'save' ? -n : n)
      a.savings = deposit(s, i) + (action === 'save' ? n : -n)
      return (action === 'save' ? 'Deposited $' : 'Withdrew $') + n
    }
    if ((v.menu === 'counter' || v.menu === 'back') && /^wire:[0-5]$/.test(action)) {
      const j = Number(action.at(-1))
      if (!canWire(s, i, j)) return 'Friend offline'
      if (balance(s, i) < 10) return 'You need $10 cash'
      credit(a, -10)
      credit(s.players[j], 10)
      t.party.feed(j, names[i] + ' sent $10 through Harbour Trust')
      return '$10 sent to ' + names[j]
    }
  }
  if (k === hospital && action === 'treat' && v.menu === 'counter') {
    if (balance(s, i) < 12) return 'Need $12 · visit the volunteer shelf'
    credit(a, -12)
    t.buzz.consume(i, 35)
    p.stumble = 0
    reduceVisibility(s, i, 0.5)
    return 'Recovered · sober · visibility halved'
  }
  if ((k === taxi || k === forest || k === peak) && v.menu === 'counter' && action === 'ride') {
    const target = destinationFor(s, i, v)
    if (target === undefined || !place(target) || target === k) return 'Choose a different stop on your map'
    const cost = k === taxi ? cabFare(k, target) : 0
    if (balance(s, i) < cost) return 'Not enough for the fare'
    credit(a, -cost)
    v.menu = undefined
    v.ride = { start: 0, end: k === taxi ? 9500 : 16000, type: k === taxi ? 'taxi' : 'gondola', target }
  }
}
