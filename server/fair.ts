import { active, names } from '../shared/data.ts'
import { place, venueDistance } from '../shared/city.ts'
import { assignments, jobFor, within, type Errand } from '../shared/commerce.ts'
import { vehicleOf } from '../shared/fleet.ts'
import { paradeCue, paradeRunner, parades, paradeStreet } from '../shared/fair.ts'
import { pinPersonal } from './city.ts'
import { credit } from './rewards.ts'
import type { Street } from './street.ts'

// Called from the active counter after SideTrips has checked the player,
// door, menu and desk distance. A second visitor can opt in as a helper.
export function offerParade(t: Street, i: number, mode: string) {
  const c = t.w.city!, v = c.guests?.[i], fair = c.fair
  if (!fair || fair.result || v?.place !== fair.site || v.menu !== 'counter' || v.errand) return
  if (jobFor(c, i)) return 'Finish your current errand first'
  const live = assignments(c).find(j => j.kind === 7)
  if (mode === 'join') {
    if (!live || (live.progress > 0 && paradeRunner(live, t.s) !== undefined)) return 'The supplies are already on the way'
    ;(live.members ??= [live.owner]).push(i)
    pinPersonal(t, i, live.to)
    if (live.progress) return 'Supplies ready · Step outside to finish the parade'
    return 'Helping ' + names[live.owner] + ' · Pick up at ' + place(live.to).name
  }
  if (live || (mode !== 'quiet' && mode !== 'encore')) return
  const distance = venueDistance(place(fair.site), place(fair.shop), fair.cross)
  const ms = Math.round(1000 * (105 + 2 * distance / 4.7))
  const j: Errand = {
    from: fair.site, to: fair.shop, kind: 7, code: Number(mode === 'encore'),
    owner: i, members: [i], progress: 0, damage: 0, total: ms, ms,
  }
  if (!c.job) c.job = j
  else (c.otherJobs ??= []).push(j)
  pinPersonal(t, i, j.to)
  return 'Leave for ' + place(j.to).name + ' · GPS avoids ' + paradeStreet(fair)
}

export function paradeStep(t: Street, i: number, progress: number, misses: number) {
  const { w } = t, c = w.city!, fair = c.fair, j = jobFor(c, i), p = w.people[i]
  if (!fair || fair.result || !j || j.kind !== 7 || j.progress !== progress || j.damage !== misses ||
      !within(p.seat >= 0 ? vehicleOf(w, p.seat) : p, place(j.to), p.seat >= 0)) return
  if (!j.progress) {
    j.to = fair.site
    j.progress = 1
    for (const n of j.members ?? [i]) {
      pinPersonal(t, n, j.to)
      t.party.feed(n, 'Supplies packed · Back to ' + place(j.to).name)
    }
    return
  }
  if (!j.code) return 'quiet'
  if (j.progress === 1) {
    j.sweep = j.ms
    j.progress = 2
    return
  }
  const hit = paradeCue(j).ready
  j.sweep = j.ms
  if (hit) {
    p.dance = t.now + 950
    if (++j.progress === 5) return 'encore'
  } else if (++j.damage === 3) return 'late'
}

export function settleParade(t: Street, i: number, j: Errand, win: boolean) {
  const { w, s, game } = t
  const fair = w.city!.fair!
  const title = parades[fair.season].title
  fair.result = win ? (j.code ? 'encore' : 'quiet') : 'late'
  const reason = win ? (j.code ? 'Encore!' : 'Guests home') : j.damage === 3 ? 'Missed the cue' : 'Out of time'
  const sus = win ? (j.code ? 2 : -8) : 3
  const crew = (sus > 0 ? '+' : '') + sus + ' Group Sus'
  if (win) {
    for (const n of j.members ?? [j.owner]) {
      if (!active(s.players[n])) continue
      const pay = n === i ? (j.code ? 36 - 4 * j.damage : 20) : 8
      credit(s.players[n], pay)
      t.party.feed(n, title + ' · +$' + pay + ' · ' + crew)
    }
  }
  game.log(title + ' · ' + reason, sus)
  return reason + ' · ' + paradeStreet(fair) + ' reopened · ' + crew
}
