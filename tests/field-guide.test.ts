import { expect, it } from 'vitest'
import { guideFor, guideSheet } from '../src/field-guide'
import { Bindings } from '../src/bindings'
import type { RoomState } from '../shared/data'

function session(step = 'hunt') {
  return {
    phase: 'WORLD',
    solo: true,
    players: Array.from({ length: 6 }, (_, i) => ({ id: String(i), nick: '<x-x>', caught: '' })),
    world: {
      step,
      city: { target: 6, done: [] },
      stop: 0,
      people: Array.from({ length: 6 }, () => ({ seat: 0 })),
    },
  } as unknown as RoomState
}
it('gives the driver and Vince different instructions without spoiling an escape', () => {
  const s = session()
  expect(guideFor(s, 0).id).toBe('hunt')
  expect(guideFor(s, 5).id).toBe('escape')
  s.world!.step = 'meet'
  expect(guideFor(s, 0).id).toBe('grab')
  expect(guideFor(s, 5).id).toBe('escape')
})
it('covers rescues, raids and urgent conversations before background activities', () => {
  const s = session('activity'),
    w = s.world!
  w.stop = 6
  expect(guideFor(s, 0).id).toBe('fishing')
  Object.assign(w.people[0], { phone: { state: 'call' } })
  expect(guideFor(s, 0).id).toBe('call')
  Object.assign(w, { raid: { pursuit: { kind: 'sea' } } })
  expect(guideFor(s, 0).id).toBe('sea')
  Object.assign(w, { raid: { pursuit: { kind: 'road' } } })
  expect(guideFor(s, 0).id).toBe('road')
  Object.assign(w, { raid: {} })
  expect(guideFor(s, 0).id).toBe('hide')
  Object.assign(w.people[0], { ring: { kind: 'swat' } })
  expect(guideFor(s, 0).id).toBe('ring')
  s.players[0].caught = 'SWAT'
  expect(guideFor(s, 0).id).toBe('caught')
  expect(guideFor(s, -1).id).toBe('watch')
})
it('uses all eleven venue cards and keeps event, optional and home goals distinct', () => {
  const s = session('activity'),
    w = s.world!
  for (const stop of [0, 2, 4, 6, 8, 10, 11, 12, 13, 14, 15]) {
    w.stop = stop
    const help = guideFor(s, 1)
    expect(help.tips.length).toBeGreaterThanOrEqual(2)
    expect(help.id).not.toBe('tour')
  }
  w.step = 'road'
  expect(guideFor(s, 1).id).toBe('tour')
  w.city!.done = [0, 2, 6, 8, 12, 15]
  expect(guideFor(s, 1).id).toBe('returnHome')
  w.step = 'house'
  expect(guideFor(s, 1).id).toBe('home')
  Object.assign(w, { jail: {} })
  expect(guideFor(s, 1).id).toBe('jail')
  delete w.jail
  Object.assign(w, { incident: { phase: 'revive' } })
  expect(guideFor(s, 1).id).toBe('revive')
})
it('respects the active controls, warns online players and never renders nicknames as markup', () => {
  const k = new Bindings()
  k.rebind('KeyE', 'KeyL')
  const s = session()
  expect(guideSheet(s, 0, false, k)).toContain('Hold L')
  expect(guideSheet(s, 0, false, k)).toContain('Paused')
  s.solo = false
  const touch = guideSheet(s, 0, true, k)
  expect(touch).not.toContain('Hold L')
  expect(touch).not.toContain('<x-x>')
  expect(touch).toContain('GPS')
  expect(touch).toContain('keeps moving')
  expect(guideSheet(null, -1, true, k)).toContain('How to play')
})

it('shows the local controls for the table, wheel, green and dive on both devices', () => {
  const s = session('activity')
  const map = new Bindings()
  map.rebind('KeyE', 'KeyU')
  for (const [n, pc, phone] of [
    [10, 'Hold H', 'Hold your cards'],
    [11, 'press U', 'Quick Fire'],
    [13, 'Shift', 'Tap the flag'],
    [14, 'Hold U', 'Brake'],
  ] as const) {
    s.world!.stop = n
    expect(guideSheet(s, 0, false, map)).toContain(pc)
    expect(guideSheet(s, 0, true, map)).toContain(phone)
    expect(guideSheet(s, 0, true, map)).not.toContain(pc)
  }
})
