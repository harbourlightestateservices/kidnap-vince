import { finishDetour } from './city.ts'
import { airport, bank, place } from '../shared/city.ts'
import { landing, type FlightState } from '../shared/festival/flight.ts'
import type { Festival, Standing } from '../shared/festival/index.ts'
import type { Visit } from '../shared/visits.ts'
import { reduceVisibility } from '../shared/loadout.ts'
import { credit } from './rewards.ts'
import type { Street } from './street.ts'

export const premium = (k: number) => {
  if ([1, 16, 20, 58].includes(k)) return 'One safe escape'
  if ([5, 17, 21, 53, 55, 61].includes(k)) return 'Clear visibility'
  if ([3, 19, 51, 54, 56, 62].includes(k)) return '$14 bonus'
  if (k === airport) return 'Bonus flight pay'
  if (k === bank) return 'Bigger payout'
  return 'Half visibility'
}
// Awards are attached to each player’s first clear and first gold. Nobody can
// exhaust a venue on a teammate’s behalf or farm it by quitting and rejoining.
export function settle(t: Street, k: number, f: Festival, rows: Standing[]) {
  const { s, w, game } = t,
    c = w.city!,
    q = place(k)
  const records = ((c.scores ??= {})[k] ??= {})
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
    const win = score >= 60,
      flawless = win && (q.kind === 'break' ? !!row.perfect : score >= 90)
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
      if (passed) {
        clears++
        amount += q.kind === 'break' ? 3 : 6
        p.boostUntil = Math.max(p.boostUntil ?? 0, t.now + 24000)
        benefit = 'Speed boost'
      }
      if (top) {
        gold++
        amount += 4
        const prize = premium(k)
        benefit = prize
        if (prize === 'One safe escape') {
          if (a.safetyPass) {
            amount += 10
            benefit = 'Pass already held'
          } else a.safetyPass = true
        } else if (prize === 'Clear visibility') reduceVisibility(s, i, 0)
        else if (prize === 'Half visibility') reduceVisibility(s, i, 0.5)
        else if (prize === '$14 bonus') {
          benefit = 'Cash bonus'
          amount += 14
        }
        p.boostUntil = Math.max(p.boostUntil ?? 0, t.now + 43000)
      }
      if (score < 30) alerts = Math.max(alerts, 3)
    }
    if (amount) {
      credit(a, amount)
      benefit = '+$' + amount + (benefit ? ' · ' + benefit : '')
    }
    benefit ||= win ? (newBest ? 'Personal best' : 'Already claimed') : row.goal || 'Reach a 60 rating'
    updates.push({ i, v, benefit })
  }
  if (!updates.length) return
  if (clears || gold) {
    gain = clears * 3 + gold * (5 + gold)
    if (gold === updates.length && gold >= 3) gain = 100
    alerts = 0
  }
  if (!c.visited.includes(k)) c.visited.push(k)
  const before = s.sus
  game.log(q.game + ' · ' + updates.length + ' playing', alerts - gain)
  const diff = s.sus - before,
    text = diff ? (diff > 0 ? '+' : '') + diff + ' Group Sus' : 'Group Sus unchanged'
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
