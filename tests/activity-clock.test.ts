import { expect, it } from 'vitest'
import { setup } from './city-helper'
import { place } from '../shared/city'
import { settle } from '../server/awards'
import { rewardsFor } from '../shared/activity-perks'

function night() {
  const a = setup(3, 3)
  const { s, t, w, use } = a
  s.sus = 45
  function play(i: number, k: number) {
    const q = place(k)
    Object.assign(w.people[i], { seat: i, stamp: 0 })
    Object.assign(w.van, { x: q.x - 2, z: q.road + 2.5, yaw: Math.PI / 2, speed: 0 })
    t.syncSeats()
    use('visit:enter', i)
    const v = w.city!.guests![i]
    expect(v.place).toEqual(k)
    use('visit:counter', i)
    use('visit:solo', i)
    const f = t.side.view(s, i).world!.festival!
    expect(f).toBeTruthy()
    return (score: number, perfect = false) => {
      settle(t, k, f, [{ i, score, detail: 'target', perfect }])
      t.side.leave(i, true)
      return v.result!
    }
  }
  const pass = (seconds: number) => {
    for (let n = 0; n < seconds * 10; n++) t.buzz.tick(0.1)
  }
  return { ...a, play, pass }
}
it('first clear cancels the running clock only, with other real risk still on the meter', () => {
  const { s, game, play, pass } = night()
  const finish = play(1, 53)
  pass(24)
  expect(s.sus).toBe(53)
  game.log('Crash', 7)
  const crash = s.sus - 53
  const out = finish(67)
  expect(s.sus).toBe(45 + crash - 3)
  expect(out.text).toContain('−11 Group Sus')
  expect(out.text).toContain('8 from clock')
  expect(rewardsFor(53).team).toMatch(/clock/i)
})
it('a risky failure, repeat clear and gold upgrade all have distinct outcomes', () => {
  const { s, play, pass } = night()
  const finish = play(0, 16)
  pass(12)
  finish(15)
  expect(s.sus).toBe(52)
  play(0, 16)(75)
  const initial = s.sus
  pass(6)
  const again = play(0, 16)
  pass(3)
  again(80)
  expect(s.sus).toBe(initial + 3)
  const gold = play(0, 16)
  pass(12)
  expect(gold(100, true).text).toContain('4 from clock')
  expect(s.sus).toBe(initial - 3)
  const repeat = play(0, 16)
  pass(6)
  repeat(100, true)
  expect(s.sus).toBe(initial - 1)
})
it('never refunds the same pressure twice across overlapping independent rounds', () => {
  const { s, play, pass } = night()
  const sport = play(1, 51)
  pass(12)
  const coffee = play(2, 1)
  pass(9)
  expect(s.sus).toBe(52)
  expect(coffee(78).text).toContain('3 from clock')
  expect(s.sus).toBe(46)
  pass(9)
  expect(sport(86).text).toContain('7 from clock')
  expect(s.sus).toBe(39)
})
it('does not compensate a stopped game, clock overflow or points wiped by a reset', () => {
  const { s, w, play, pass } = night()
  const commit = play(1, 19)
  s.sus = 99
  pass(12)
  expect(s.sus).toBe(100)
  s.sus = 0
  pass(1)
  s.sus = 45
  Object.assign(w, { raid: { mode: 'foot', until: 54000 } })
  pass(15)
  delete w.raid
  const previous = s.sus
  commit(66)
  expect(s.sus).toBe(previous - 3)
})
