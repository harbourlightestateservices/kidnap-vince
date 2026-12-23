import { it, expect } from 'vitest'
import { setup } from './city-helper'
import { names } from '../shared/data'

function morning(crew = 4) {
  const { game, s, w } = setup(6, 6)
  for (const [i, p] of s.players.entries()) {
    p.passed = i === 5 || i < crew - 1
    p.caught = p.passed ? '' : 'Road pursuit'
  }
  game.creditMoment(0, 'rescue')
  game.morning()
  return { game, s, w }
}
it('accepts only your own valid choice for the wedding photo until the shutter closes', () => {
  const { game, s } = morning()
  const send = (i: number, value: unknown, epoch = s.epoch) =>
    game.input(names[i], { type: 'photoPose', value, epoch })
  const morningEpoch = s.epoch
  send(0, 2)
  expect(s.players[0].pose).toBeUndefined()
  game.advance(s.end + 1)
  expect(s.phase).toBe('WEDDING')
  send(0, 2, morningEpoch)
  send(0, { who: 'Vince', pose: 1 })
  send(0, '1')
  send(0, 1.5)
  send(0, 3)
  send(4, 1)
  expect(s.players.map((p) => p.pose)).toEqual(names.map(() => undefined))
  send(0, 2)
  send(5, 1)
  expect(s.players[0].pose).toBe(2)
  expect(s.players[5].pose).toBe(1)
  game.advance(s.end - 450)
  send(5, 0)
  expect(s.players[5].pose).toBe(1)
  game.advance(s.end + 1)
  send(0, 0)
  expect(s.phase).toBe('RECAP')
  expect(s.players[0].pose).toBe(2)
  game.input(s.host, { type: 'rematch', epoch: s.epoch })
  expect(game.s.phase).toBe('LOBBY')
  expect(game.s.players.map((p) => p.pose)).toEqual(names.map(() => undefined))
})
it('leaves room for Sarah beside Vince for every surviving crew size and all guests inside the souvenir frame', async () => {
  const { photoLineup, photoX } = await import('../shared/ceremony')
  for (let k = 2; k <= 6; k++) {
    const { s } = morning(k)
    const guests = photoLineup(s)
    expect(guests).toHaveLength(k + 1)
    expect(guests.indexOf('Vince') - guests.indexOf('Sarah')).toBe(1)
    for (let i = 0; i < guests.length; i++) {
      expect(Math.abs(photoX(guests, i))).toBeLessThan(2.24)
      if (i > 0) expect(photoX(guests, i) - photoX(guests, i - 1)).toBeGreaterThan(0.68)
    }
    expect(guests).not.toContain(undefined)
    expect(guests).not.toContain('Missing')
  }
})
it('earns the toast from this run, never invents a rescuer, and respects failed endings', async () => {
  const { ceremonyLine, morningLine } = await import('../shared/ceremony')
  const { s } = morning()
  expect(ceremonyLine(s)).toMatch(/Brandon.*(jail|lock|key|keys|cell)/)
  expect(morningLine(s, 'Grant')).toMatch(/Road pursuit/)
  delete s.tallies
  expect(ceremonyLine(s)).not.toMatch(/Brandon.*(jail|lock|key|keys|cell)/)
  const lone = morning(1)
  lone.game.advance(lone.s.end + 1)
  expect(lone.s.phase).toBe('RECAP')
  expect(morningLine(lone.s, 'Vince')).toMatch(/alone|witness/i)
})
