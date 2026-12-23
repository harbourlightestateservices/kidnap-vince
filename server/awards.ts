import { finishDetour } from './city.ts'
import { airport, bank, place } from '../shared/city.ts'
import { landing, type FlightState } from '../shared/festival/flight.ts'
import type { Festival, Standing } from '../shared/festival/index.ts'
import { bestSync, syncGoal, syncRelief, type RefreshSync } from '../shared/festival/refresh-sync.ts'
import type { Visit } from '../shared/visits.ts'
import { normalVisibility, reduceVisibility } from '../shared/loadout.ts'
import { credit } from './rewards.ts'
import type { Street } from './street.ts'

import {
  clearCash,
  clearRating,
  clearSeconds,
  crewRelief,
  earnsGold,
  extraCash,
  goldCash,
  goldSeconds,
  premium,
  sparePass,
} from '../shared/activity-perks.ts'
export { premium }
// At most one payment per tier, even if a room is interrupted mid-results.
// Awards are attached to each player’s first clear and first gold. Nobody can
// exhaust a venue on a teammate’s behalf or farm it by quitting and rejoining.
export function settle(t: Street, k: number, f: Festival, rows: Standing[]) {
  const { s, w, game } = t,
    c = w.city!,
    q = place(k)
  const records = ((c.scores ??= {})[k] ??= {})
  const qualifiers: number[] = []
  let gain = 0,
    alerts = 0,
    clears = 0,
    gold = 0,
    alarm = false
  const updates: { i: number; v: Visit; benefit: string }[] = []
  for (const row of rows) {
    const { i, score } = row,
      v = c.guests?.[i],
      a = s.players[i],
      p = w.people[i]
    if (!v || v.place !== k) continue
    const rec = (records[i] ??= { best: 0, awarded: false, perfect: false })
    const newBest = score > rec.best
    rec.best = Math.max(rec.best, score)
    const win = score >= clearRating,
      flawless = earnsGold(k, row)
    const passed = win && !rec.awarded,
      top = flawless && !rec.perfect
    rec.awarded ||= win
    rec.perfect ||= flawless
    let amount = 0,
      benefit = ''
    if (k === airport) {
      const loc = landing(f.data as FlightState, i)
      if (win && loc) {
        p.x = loc.x
        p.z = loc.z
        p.yaw = 0
        p.pitch = -0.08
        p.stamp = t.now
        amount = passed ? loc.cash : top ? 8 : 0
        alerts = Math.max(alerts, loc.sus)
        benefit = 'Landed · ' + row.detail.split(' · ')[0]
      } else {
        alerts = Math.max(alerts, loc?.sus ?? 21)
        benefit = 'Grounded · alarm raised'
      }
    } else if (k === bank) {
      if (win) {
        amount = passed ? (flawless ? 86 : 57) : top ? 29 : 0
        alerts = Math.max(alerts, flawless ? 8 : 14)
        benefit = amount ? 'Vault open' : 'Vault already emptied'
      } else {
        alerts = Math.max(alerts, 27)
        alarm = true
        benefit = 'Alarm · SWAT notified'
      }
    } else {
      const perks: string[] = []
      const wasVisible = normalVisibility(s, i)
      if (passed) {
        clears++
        amount += clearCash(k)
      }
      if (top) {
        gold++
        amount += goldCash
        const prize = premium(k)
        if (prize === 'One safe escape') {
          if (a.safetyPass) {
            amount += sparePass
            perks.push('Spare pass paid in cash')
          } else {
            a.safetyPass = true
            perks.push('Escape one arrest')
          }
        } else if (prize === '$14 bonus') {
          amount += extraCash
          perks.push('Includes $14 bonus')
        } else {
          reduceVisibility(s, i, prize === 'Clear visibility' ? 0 : 0.5)
          const reduced = normalVisibility(s, i)
          const amountLabel = prize === 'Half visibility' ? 'Half visibility' : 'Visibility'
          perks.push(
            wasVisible ? amountLabel + ' ' + wasVisible + ' → ' + reduced : 'Visibility already at 0',
          )
        }
      }
      if (passed || top) {
        if (q.kind === 'break') qualifiers.push(i)
        const seconds = top ? goldSeconds : clearSeconds
        p.boostUntil = Math.max(p.boostUntil ?? 0, t.now + seconds * 1000)
        perks.unshift('Speed boost ' + Math.ceil((p.boostUntil - t.now) / 1000) + 's')
      }
      benefit = perks.join(' · ')
      if (score < 30) alerts = Math.max(alerts, 3)
    }
    if (amount) {
      credit(a, amount)
      benefit = '+$' + amount + (benefit ? ' · ' + benefit : '')
    }
    benefit ||= win
      ? (newBest ? 'Personal best · ' : '') +
        (rec.perfect ? 'Rewards claimed' : 'Clear claimed · try for gold')
      : 'No reward · ' + (row.goal || 'Reach a 60 rating')
    updates.push({ i, v, benefit })
  }
  if (!updates.length) return
  let linked = 0
  if (clears || gold) {
    gain = crewRelief(clears, gold, updates.length)
    // Both partners must finish this session with a fresh reward. A
    // six-player crew still gets one bonus, regardless of how many pairs.
    if (qualifiers.length >= 2 && gain < s.sus) {
      const sync = (f.data as { sync?: RefreshSync } | undefined)?.sync
      if (qualifiers.some(i => bestSync(sync, i, qualifiers).hits >= syncGoal)) {
        linked = Math.min(syncRelief, s.sus - gain)
        gain += linked
      }
    }
    alerts = 0
  }
  if (!c.visited.includes(k)) c.visited.push(k)
  const before = s.sus
  const clock = gain ? Math.min(t.side.claimClock(f), Math.max(0, Math.floor(before - gain))) : 0
  game.log(q.game + ' · ' + updates.length + ' playing', alerts - gain - clock)
  const diff = s.sus - before,
    status = diff
      ? (diff > 0 ? '+' : '−') + Math.abs(diff) + ' Group Sus'
      : gain && before === 0
        ? 'Group Sus already at 0'
        : 'Group Sus unchanged',
    text = (gold > 1 ? gold + ' gold · ' : '') + status +
      (linked ? ' · ' + linked + ' from sync' : '') + (clock ? ' · ' + clock + ' from clock' : '')
  // Friends in a different part of town also see where the change came from.
  if (diff && (q.kind === 'sport' || q.kind === 'break')) {
    for (const [i, player] of s.players.entries())
      if (player.online && !updates.some((row) => row.i === i)) t.party.feed(i, q.game + ' · ' + text)
  }
  for (const { v, benefit, i } of updates) {
    if (k === airport && rows.some((r) => r.i === i && r.score >= 60)) {
      delete c.guests![i]
      finishDetour(t, i, k)
      t.party.feed(i, benefit + ' · ' + text)
    } else {
      v.result = { rows, text, benefit, best: records[i].best }
      v.menu = undefined
    }
  }
  if (alarm) t.startSquad()
}
