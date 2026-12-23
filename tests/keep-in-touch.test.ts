import { it, expect } from 'vitest'
import { checkPhones, reply } from '../server/phone'
import { concern } from '../shared/phone'
import { setup } from './city-helper'

function message(answer: number, early = true, previous?: number) {
  const { t, w, game } = setup(3, 2)
  const p = w.people[0]
  p.phone = {
    state: early ? 'quiet' : 'text',
    cycle: 68000,
    message: 0,
    reply: previous,
    due: game.now + 50000,
  }
  reply(t, 0, 'text' + answer)
  expect(p.phone?.state).toBe('quiet')
  expect(p.phone?.due).toBe(game.now + p.phone!.cycle)
  expect(concern(p.phone!, game.now)).toBe(0)
  return { t, w, p, game }
}
it.each([true, false])('lets you trade a sooner check-in for trust, early = %s', (early) => {
  const plain = message(0, early).p,
    detail = message(1, early).p,
    promise = message(2, early).p
  expect(plain.trust).toBe(early ? 2 : 1)
  expect(detail.trust).toBe(1)
  expect(detail.phone!.cycle).toBe(plain.phone!.cycle + 15000)
  expect(promise.trust).toBe(early ? 3 : 2)
  expect(promise.phone!.cycle).toBe(plain.phone!.cycle - 12000)
})
it('rewards variety but always lets a repeated late text reset concern', () => {
  expect(message(2, true, 2).p.trust).toBe(2)
  expect(message(1, false, 1).p.trust ?? 0).toBe(0)
  expect(message(0, true, 1).p.trust).toBe(2)
})
it('protects against duplicating trust from two network taps', () => {
  const { p, t, game } = message(2)
  const before = p.phone!.due
  game.now += 9500
  reply(t, 0, 'text1')
  expect(p.trust).toBe(3)
  expect(p.phone?.due).toBe(before)
  game.now += 600
  reply(t, 0, 'text0')
  expect(p.trust).toBe(5)
})
it('a completed check-in call buys a longer break, requesting cash does not', () => {
  const plain = message(0).p.phone!.cycle
  for (const asking of [false, true]) {
    const { w, t, game } = setup(6, 2),
      p = w.people[0]
    p.phone = { state: 'quiet', due: game.now + 30000, cycle: 68000, message: 0 }
    p.trust = 3
    reply(t, 0, asking ? 'funds' : 'callback')
    expect(p.phone?.state).toBe('talking')
    Object.assign(p.phone!.talk!, { line: 'relieved', ring: undefined })
    game.now = p.phone!.due
    checkPhones(t, 0.025)
    expect(p.phone!.state).toBe('quiet')
    expect(p.phone!.cycle).toBe(plain + (asking ? 0 : 20000))
    expect(p.trust).toBe(asking ? 0 : 5)
  }
})
