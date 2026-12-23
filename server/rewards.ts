import { active, names, type Player } from '../shared/data.ts'
import { reduceVisibility } from '../shared/loadout.ts'
import type { Standing } from '../shared/festival/index.ts'
import type { Street } from './street.ts'

export const credit = (a: Player, n: number) => (a.cash = Math.max(0, (a.cash ?? 0) + Math.floor(n)))
// Count resolved physics substeps, never the jump from parking, a reset or a replay.
export function recordDriving(t: Street, i: number, distance: number, guided: boolean, collision: boolean) {
  const { w, s, game } = t, c = w.city, driver = s.players[i]
  if (!c || w.step !== 'road' || w.raid || w.jail || !driver?.online || !active(driver) ||
      w.people[i].seat < 0 || c.driving?.[i]?.reward) return
  if (collision) {
    if (c.driving) delete c.driving[i]
    return
  }
  if (w.incident || !(distance > 0.001 && distance <= 1)) return
  const team = (c.driving ??= {})
  const run = (team[i] ??= {metres:0, manual:0, reward:0, relief:0})
  run.metres += distance
  if (!guided) run.manual += distance
  if (run.metres < 150) return
  const manual = run.manual >= 100
  run.metres = 150
  run.reward = manual ? 4 : 2
  const claimed = Object.values(team).reduce((sum, leg) => sum + leg.relief,0)
  run.relief = Math.min(10 - claimed, manual ? 6 : 3)
  credit(driver, run.reward)
  const saved = Math.min(s.sus, run.relief)
  game.creditMoment(i, 'clean')
  game.log(driver.id+' · clean drive',-run.relief)
  t.party.feed(i, '150 m clean · +$'+run.reward+(saved?' · −'+saved+' Group Sus':''))
}
export function payPlaces(t: Street) {
  const { w, s } = t,
    c = w.city
  if (!c) return
  c.payday = s.players.map((p) => {
    const index = s.order.indexOf(p.id)
    if (index < 0 || !active(p)) return 0
    if (p.savings) p.savings += Math.min(6, Math.floor(p.savings * 0.1))
    const payout = [13, 10, 8, 6, 5, 4][index]
    credit(p, payout)
    return payout
  })
}

export function refresh(t: Street, results: Standing[]) {
  const { w, s, game } = t,
    c = w.city
  if (!c || c.visited.includes(w.stop)) return
  const perfect = results.filter((r) => r.perfect).length
  const passed = results.filter((r) => r.score >= 60).length
  // Even a single perfect run saves a botched order. A full table of six can
  // completely erase pressure. Smaller groups still get the all-clear bonus.
  const base = passed ? Math.min(10, 2 + passed * 2) : 0
  const reduction = perfect === results.length && results.length > 0 ? 100 : base + perfect * (perfect + 5)
  const delta = reduction ? -Math.min(s.sus, reduction) : results.some((r) => r.score < 30) ? 4 : 0
  const rewards = names.map(() => ''),
    before = s.sus
  for (const { i, score, perfect: flawless } of results) {
    const a = s.players[i],
      p = w.people[i]
    if (!active(a)) continue
    if (score >= 60) {
      const tip = flawless ? 7 : 3
      credit(a, tip)
      rewards[i] = '+$' + tip
      if (flawless) {
        if ([1, 16, 20].includes(w.stop)) {
          if (a.safetyPass) {
            credit(a, 10)
            rewards[i] += ' · $10 extra'
          } else {
            a.safetyPass = true
            rewards[i] += ' · Safe next arrest'
          }
        } else if ([5, 17, 21].includes(w.stop)) {
          reduceVisibility(s, i, 0)
          rewards[i] += ' · Visibility cleared'
        } else if ([3, 19].includes(w.stop)) {
          credit(a, 14)
          rewards[i] += ' · $14 bonus'
        } else {
          reduceVisibility(s, i, 0.5)
          rewards[i] += ' · Half visibility'
        }
        p.boostUntil = Math.max(p.boostUntil ?? 0, t.now + 30000)
      }
    } else rewards[i] = score ? 'No bonus' : 'Order missed'
  }
  const label = perfect + ' perfect / ' + results.length
  game.log(w.sign + ' • ' + label, delta)
  const change = s.sus - before
  const text = label + ' • ' + (change ? (change > 0 ? '+' : '') + change + ' Group Sus' : 'Sus unchanged')
  c.receipt = { text, until: t.now + 6600, rewards }
  c.visited.push(w.stop)
  c.last = w.stop
  c.votes = {}
  t.nextLeg()
  t.say(text)
}
