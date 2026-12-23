import { beforeEach, afterEach, it, expect, vi } from 'vitest'
import { latest, storeRun, finishRun } from '../src/nightSave'
import { metadata, bookmark, readable } from '../server/bookmark'
import { setup } from './city-helper'
const store = new Map<string, string>()
beforeEach(() => {
  store.clear()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
})
function point(n: number) {
  const { game, w } = setup(6, 2)
  w.city!.done = [0, 2, 4].slice(0, n)
  const data = bookmark(game)!
  return { ...metadata(data), data }
}
it('falls back to the preceding safe street after an interrupted local write', () => {
  storeRun(point(1), 'one')
  storeRun(point(2), 'one')
  expect(latest(true)?.events).toBe(2)
  store.set('kvs.night.solo', '{"data":')
  expect(latest(true)?.events).toBe(1)
  finishRun(true, 'one')
  expect(latest(true)).toBeUndefined()
})
it('does not erase a working private save with an empty or malformed checkpoint', () => {
  storeRun({ ...point(1), data: 'x'.repeat(96) }, 'online')
  expect(storeRun({ ...point(2), data: '' }, 'online')).toBe(false)
  expect(latest(false)?.events).toBe(1)
})
it('does not revive an earlier run after a rematch is completed', () => {
  storeRun(point(1), 'old')
  storeRun(point(2), 'new')
  finishRun(true, 'old')
  expect(latest(true)?.events).toBe(2)
  finishRun(true, 'new')
  expect(latest(true)).toBeUndefined()
  expect(store.size).toBe(0)
})
it('rejects incomplete saved streets before player objects reach the game', () => {
  const bad = point(1).data
  expect(readable(bad)).toBe(true)
  expect(readable({ ...bad, watch: undefined! })).toBe(false)
  expect(readable({ ...bad, patrol: undefined! })).toBe(false)
  expect(readable({ ...bad, used: undefined! })).toBe(false)
  expect(readable({ ...bad, seed: NaN })).toBe(false)
  bad.state.world!.people[4].x = NaN
  expect(readable(bad)).toBe(false)
})
it('ignores duplicate event results during a safer restart, while a current record still works', () => {
  storeRun(point(1), 'night')
  const p = point(2)
  p.data.state.world!.city!.done = [0, 0]
  expect(storeRun(p, 'night')).toBe(false)
  expect(latest(true)?.events).toBe(1)
})
