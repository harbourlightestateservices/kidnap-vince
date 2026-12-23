import { describe, expect, it } from 'vitest'
import { setup } from './city-helper'
import { settle } from '../server/awards'
import { practiceReport } from '../src/quick-activity'
import { rewardsFor } from '../shared/activity-perks'
import { places } from '../shared/city'
import { normalVisibility } from '../shared/loadout'
import type { Festival } from '../shared/festival/index'

function play(k: number, n = 1) {
  const r = setup(11, n)
  const { s, w, t } = r
  s.sus = 55
  const city = w.city!
  const f = {} as Festival
  for (let i = 0; i < n; ++i) {
    w.people[i].seat = -1
    city.guests ??= {}
    city.guests[i] = { place: k, x: 0, z: 0, yaw: 0, pitch: 0, speed: 0, since: 0 } as NonNullable<
      typeof city.guests
    >[number]
  }
  const round = (score: number, perfect = false) => {
    const rows = Array.from({ length: n }, (_, i) => ({ i, score, detail: 'Round result', perfect }))
    settle(t, k, f, rows)
    return city.guests![0].result!
  }
  return { ...r, round, city }
}

describe('players can see what their round actually did', () => {
  for (const q of places.filter((p) => p.kind === 'sport' || p.kind === 'break')) {
    it('pays one clear and one upgrade at ' + q.name, () => {
      const { s, t, w, round } = play(q.id)
      const before = s.players[0].cash!
      const paid = q.kind === 'sport' ? 6 : 3
      const clear = round(60)
      expect(clear.benefit).toContain('+$' + paid)
      expect(clear.benefit).toContain('24s')
      expect(clear.text).toContain('−3 Group Sus')
      expect(w.people[0].boostUntil).toBe(t.now + 24000)
      const upgrade = round(100, true)
      expect(upgrade.benefit).toContain('43s')
      expect(upgrade.benefit).toContain('+$' + (s.players[0].cash! - before - paid))
      expect(upgrade.text).toContain('−6 Group Sus')
      expect(w.people[0].boostUntil).toBe(t.now + 43000)
      const claim = rewardsFor(q.id, w.city!.scores![q.id][0])
      expect(claim.brief).not.toContain('Beat 100')
      expect(claim.short).toContain('Max rating')
      const high = s.players[0].cash
      expect(round(100, true).benefit).toContain('claimed')
      expect(s.players[0].cash).toBe(high)
      expect(s.sus).toBe(46)
    })
  }
  it('says practice and explains the full-night rewards, including missed flawless status', () => {
    const { round, s } = play(19)
    s.practicing = true
    round(90, false)
    const view = practiceReport(s, 19, s.players[0].id)
    expect(view).not.toContain('Gold rating')
    expect(view).toContain('Flawless')
    expect(view).toContain('Group Sus')
    expect(view).toContain('$14')
    expect(view).toContain('In a night')
    expect(view).not.toContain('Gold earned')
  })
  it('reports the actual visibility before and after a gold run', () => {
    const { round, s } = play(53)
    s.world!.people[0].visibility = 7
    const v = normalVisibility(s, 0)
    expect(v).toBeGreaterThan(0)
    const result = round(90)
    expect(result.benefit).toContain('Visibility ' + v + ' → 0')
    expect(result.benefit).toContain('+$10')
    expect(result.text).toContain('−9 Group Sus')
    expect(normalVisibility(s, 0)).toBe(0)
  })
  it('shows a cash conversion when a player already holds the arrest pass', () => {
    const { round, s } = play(16)
    s.players[0].safetyPass = true
    const result = round(100, true)
    expect(result.benefit).toContain('+$17')
    expect(result.benefit).toContain('pass')
    expect(s.players[0].cash).toBe(62)
  })
  it('states the actual cap and the reason when three first golds clear group suspicion', () => {
    const { round, s } = play(54, 3)
    const result = round(93)
    expect(result.text).toContain('−55 Group Sus')
    expect(result.text).toContain('3 gold')
    expect(s.sus).toBe(0)
  })
  it('explains a poor run or a group already at zero', () => {
    const { round, s } = play(7)
    expect(round(20).text).toContain('+3 Group Sus')
    expect(round(48).benefit).toContain('60')
    s.sus = 0
    expect(round(100, true).text).toContain('already at 0')
  })
})
