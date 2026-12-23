import { it, expect } from 'vitest'
import { setup } from './city-helper'
function run(items: number[], gap = 800) {
  const { game, s, w, use, t } = setup(3, 2)
  const p = w.people[0],
    a = s.players[0]
  a.bag = [...items]
  const next = (id: number) => {
    game.now += gap
    use('bag:0:' + id)
  }
  return { game, s, w, use, t, p, a, next }
}
it.each([
  [32, 33],
  [33, 32],
])('stacks mint gum and water in either order %i and %i without duplicating a drink', (x, y) => {
  const { a, p, game, next } = run([x, y, 32])
  p.buzz = { units: 4, spores: 0 }
  next(x)
  next(y)
  expect(p.focusUntil).toBe(game.now + 90000)
  expect(p.buzz?.units).toBe(3)
  expect(p.flair).toContain('90s')
  const until = p.focusUntil
  next(32)
  expect(p.focusUntil).toBe(until)
  expect(a.bag).toEqual([])
})
it('shares the cover of a diversion with the people nearby', () => {
  const { game, w, p, next } = run([13, 28])
  Object.assign(w.people[1], { x: p.x + 3, z: p.z })
  Object.assign(w.people[2], { x: p.x + 28, z: p.z })
  next(13)
  next(28)
  expect(p.hiddenUntil).toBe(game.now + 10000)
  expect(w.people[1].hiddenUntil).toBe(game.now + 10000)
  expect(w.people[2].hiddenUntil ?? 0).toBeLessThan(game.now)
})
it('rewards an actual two-part performance once, never two uses of the same instrument', () => {
  for (const [sequence, bonus] of [
    [[9, 26, 9], 6],
    [[9, 9, 9], 0],
  ] as const) {
    const { a, next } = run([...sequence])
    for (const n of sequence) next(n)
    expect(a.cash).toBe(45 + sequence.reduce((total, x) => total + (x === 9 ? 2 : 3), 0) + bonus)
  }
})
it('shares a food boost but uses the longer original one if active', () => {
  const { p, next, w, game } = run([25, 34])
  Object.assign(w.people[1], { x: p.x + 3, z: p.z })
  next(25)
  next(34)
  expect(p.boostUntil).toBe(game.now + 19000)
  expect(w.people[1].boostUntil).toBe(game.now + 12000)
})
it('uses the actual items despite prop hallucinations, avoiding spam, skipped items or expired bonuses', () => {
  const { p, game, next, a, use } = run([32, 33])
  p.buzz = { units: 8, spores: 6, vision: 'props', shift: 1 }
  next(32)
  use('bag:0:33')
  expect(a.bag).toEqual([33])
  next(33)
  expect(p.focusUntil).toBe(game.now + 90000)
  for (const [chain, time] of [
    [[32, 32, 33], 20000],
    [[32, 34, 33], 1000],
  ] as const) {
    const q = run([...chain], time)
    for (const id of chain) q.next(id)
    expect(q.p.focusUntil).toBe(q.game.now + 45000)
  }
})
it('preserves a longer focus bonus when eating, chewing gum or using another power', () => {
  const { game, p, next } = run([33])
  const until = (p.focusUntil = game.now + 88000)
  next(33)
  expect(p.focusUntil).toBe(until)
})

it('pairs binoculars with the pointer or light-up goggles for a longer patrol scan', () => {
  for (const tool of [11, 17]) {
    const { next, w, game } = run([tool, 16])
    next(tool)
    next(16)
    expect(w.scanUntil).toBe(game.now + 35000)
  }
})
it('combining wedding keepsakes only applies the bonus once', () => {
  const { next, s } = run([18, 19, 21])
  s.sus = 60
  next(18)
  next(19)
  expect(s.sus).toBe(46)
  next(21)
  expect(s.sus).toBe(45)
})
