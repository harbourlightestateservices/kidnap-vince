import { active, names } from '../shared/data.ts'
import { vehicleIndex, vehicleOf, atWheel } from '../shared/fleet.ts'
import { dist } from '../shared/sim.ts'
import { impaired } from '../shared/buzz.ts'
import { giftPrice } from '../shared/commerce.ts'
import { credit } from './rewards.ts'
import type { Street } from './street.ts'

// An unclaimed crew member can make one situational assist per night.
// Never spend a disconnected or returning human's resources.
export function helpCrew(t: Street) {
  const { w, s, now, party } = t,
    city = w.city
  if (!city || w.incident || w.jail || w.zone === 3 || !['road', 'return', 'squad'].includes(w.step)) return
  const available = (i: number) => {
    const a = s.players[i],
      p = w.people[i]
    return (
      active(a) &&
      !city.guests?.[i] &&
      !city.acts?.[i] &&
      !p.ring &&
      !p.phone?.talk &&
      !impaired(p, now) &&
      !w.raid?.hiding?.[i]?.inside
    )
  }
  const free = (j: number) =>
    !s.players[j].online && !s.players[j].nick && city.helpers?.[j] === undefined && available(j)
  const near = (j: number, i: number, range = 7) => dist(w.people[i], w.people[j]) <= range
  const assisted = (j: number, i: number, line: string, message: string) => {
    ;(city.helpers ??= {})[j] = i
    const note = names[j] + ' · ' + message
    party.feed(i, note)
    t.game.log(note)
    if (!w.raid && (!w.voice || w.voice.until <= now))
      w.voice = { id: now, name: names[j], line, until: now + 3200, alert: false }
  }
  for (const [i, a] of s.players.entries()) {
    if (!a.online || !available(i)) continue
    const p = w.people[i]
    if (w.raid) {
      const r = w.raid
      if (p.seat >= 0 || r.pursuit?.kind === 'sea' || r.escaped?.[i]) continue
      if (
        free(0) &&
        now >= r.searchAt &&
        r.exposure[i] >= 50 &&
        !r.hidden[i] &&
        w.people[0].seat < 0 &&
        near(0, i)
      ) {
        party.effect(0, 23, 9000)
        assisted(0, i, 'Follow the toy, fellas.', 'Wind-up decoy deployed')
        return
      }
      if (
        free(3) &&
        !r.pursuit &&
        s.sus >= 50 &&
        now >= r.searchAt - 1800 &&
        (w.scanUntil ?? 0) < now + 1500
      ) {
        w.scanUntil = now + 11000
        assisted(3, i, 'I’ve got eyes on them.', 'Patrol paths on map · 11s')
        return
      }
      continue
    }
    if (w.step === 'return') {
      const left = w.limit - now
      if (p.seat < 0 && left > 0 && left < 12000 && free(5) && (p.boostUntil ?? 0) < now && near(5, i, 20)) {
        party.bonus(p, 5)
        assisted(5, i, 'Last one back gives the speech!', 'Speed boost · 5s')
        return
      }
      continue
    }
    if (
      free(1) &&
      p.phone?.state === 'text' &&
      p.buzz?.phone &&
      now - p.buzz.phone.at < 1800 &&
      (p.focusUntil ?? 0) <= now &&
      near(1, i)
    ) {
      p.focusUntil = now + 22000
      assisted(1, i, 'Deep breath. Read it before you send it.', 'Easier texts · 22s')
      return
    }
    const seat = w.people[2].seat
    if (
      free(2) &&
      p.seat >= 0 &&
      seat >= 0 &&
      atWheel(w, p.seat) &&
      vehicleIndex(w, seat) === vehicleIndex(w, p.seat)
    ) {
      const car = vehicleOf(w, seat)
      if ((car.damage ?? 0) >= 30 && car.repair && car.repair < 0.6 && Math.abs(car.speed) < 0.12) {
        car.repair += 1 / 3
        assisted(2, i, 'Hold the brake. I’ll take the other side.', 'Repair help · 1s saved')
        return
      }
    }
    if (free(4) && p.phone?.state === 'seeking' && !p.gift && near(4, i)) {
      const amount = Math.min(giftPrice.chocolate - (a.cash ?? 0), 10, s.players[4].cash ?? 0)
      if (amount > 0) {
        credit(s.players[4], -amount)
        credit(a, amount)
        assisted(
          4,
          i,
          'Take this and get the good chocolate.',
          'Gift money · +$' + amount + ' for ' + names[i],
        )
        return
      }
    }
  }
}
