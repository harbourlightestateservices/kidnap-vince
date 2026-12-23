import { active, names } from '../shared/data.ts'
import { intox } from '../shared/buzz.ts'
import { jobFor } from '../shared/commerce.ts'
import { conceal } from '../shared/loadout.ts'
import { dist } from '../shared/sim.ts'
import { answer, artist, demoLength, metLocal, newStreetAct, streetTarget } from '../shared/streetActs.ts'
import { credit } from './rewards.ts'
import type { Street } from './street.ts'

export function markLocal(t: Street, i: number, id: number, wallet = false) {
  const c = t.w.city!
  const ledger = (c.localVisits ??= {})
  ;(ledger[i] ??= []).push(id)
  if (wallet) (c.spentPockets ??= []).push(id)
}
function finishAct(t: Street, i: number, id: number, last: 'support' | 'performed' | 'missed') {
  const c = t.w.city!, who = artist(id)!
  markLocal(t, i, id)
  const records = ((c.memories ??= {})[i] ??= {})
  records[who.id] = { last }
  if (streetTarget(t.w, i)?.id === id) {
    const job = jobFor(c, i)
    if (job) c.personalPins![i] = job.to
    else delete c.personalPins![i]
    delete c.streetPins![i]
  }
}

// Allow friends at the same corner to play simultaneously. Individual runs
// can only pay once a night. The whole crew gets the first successful bonus.
export function streetPlay(t: Street, i: number, id: number, key: string) {
  const { game, s, w, now, party } = t,
    c = w.city!,
    p = w.people[i],
    me = s.players[i]
  const who = artist(id)
  if (!who || metLocal(c, i, id)) return
  const plays = (c.acts ??= {}),
    a = plays[i]
  if (key === 'leave') {
    delete plays[i]
    return
  }
  if (key === 'give') {
    if ((me.cash ?? 0) < 4) return party.feed(i, 'You need $4')
    credit(me, -4)
    delete plays[i]
    finishAct(t, i, id, 'support')
    game.log(names[i] + ' helped ' + who.name, -3)
    return party.feed(i, who.name + ' · ' + who.thanks + ' −3 Sus')
  }
  if (key === 'help') {
    if (a && a.id === id && a.until > now) return
    plays[i] = newStreetAct(id, now, (n) => game.pick(n), intox(p) > 0.44)
    return
  }
  if (!a || a.id !== id || now >= a.until) return
  const demo = demoLength(a)
  if (now < a.start + demo) return
  if (key === 'again' && demo && a.repeat < 2) {
    a.repeat++
    a.start = now + 220
    return
  }
  // An answer always names the expected round and beat. Ignore double-taps
  // and delayed packets left over from another conversation.
  const m = /^play([0-3])-(\d)-(\d+)$/.exec(key)
  if (!m || +m[2] !== a.step || +m[3] !== a.round || +m[1] > (id === 7102 || id === 7103 ? 3 : 2)) return
  if (+m[1] !== answer(a)) {
    if (++a.misses < 2) return
  } else {
    if (id === 7101 || id === 7102) p.dance = now + 730
    if (++a.step < a.pattern.length) return
  }
  const won = a.step === a.pattern.length
  delete plays[i]
  finishAct(t, i, id, won ? 'performed' : 'missed')
  if (!won) return party.feed(i, who.name + ' · ' + who.lost)
  const first = !c.met?.includes(id)
  const cash = (id === 7101 ? 14 : id === 7102 ? 10 : 6) - (a.misses ? 2 : 0)
  credit(me, cash)
  const hidden = conceal(s, i, 1)
  const bonus = id === 7100 ? 7 : id === 7104 ? 6 : 4
  if (first) {
    ;(c.met ??= []).push(id)
    game.log(names[i] + ' impressed ' + who.name, -bonus)
  }
  party.feed(
    i,
    who.win + ' +$' + cash + (first ? ' · −' + bonus + ' Sus' : '') + (hidden ? ' · −1 visibility' : ''),
  )
}
export function checkStreetPlays(t: Street) {
  const { w, s, now } = t,
    plays = w.city?.acts
  if (!plays) return
  for (const [seat, a] of Object.entries(plays)) {
    const i = +seat,
      p = w.people[i],
      q = w.crossings?.find((n) => n.id === a.id)
    if (
      !p ||
      !active(s.players[i]) ||
      !s.players[i].online ||
      p.seat >= 0 ||
      p.ring ||
      p.phone?.state === 'call' ||
      w.step !== 'road' ||
      w.raid ||
      w.incident ||
      w.jail ||
      w.city?.guests?.[i] ||
      !q ||
      dist(p, q) > 4.75
    ) {
      delete plays[i]
    } else if (a.until <= now) {
      delete plays[i]
      finishAct(t, i, a.id, 'missed')
      t.party.feed(i, 'Time’s up · ' + artist(a.id)!.lost)
    }
  }
}
