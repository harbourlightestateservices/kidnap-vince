import { beforeEach, afterEach, it, expect, vi } from 'vitest'
import { latest, storeRun, finishRun, previousHosted, recoveredHosted } from '../src/nightSave'
import { Autosave, metadata, bookmark, readable } from '../server/bookmark'
import { seal, unseal } from '../server/privateSave'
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

it('uses a verified earlier checkpoint from the same room when the latest signed body was damaged', () => {
  const first = point(1), second = point(2)
  const save = { ...first, data: seal(first.data) }
  const damaged = { ...second, data: 'X'.repeat(500) }
  storeRun(save, 'ABC123')
  storeRun(damaged, 'ABC123')
  const primary = latest(false)!
  expect(unseal(primary.data)).toBeUndefined()
  const backup = previousHosted(primary)
  expect(unseal(backup?.data)?.state.world?.city?.done).toEqual([0])
  recoveredHosted(primary, backup!)
  expect(latest(false)?.data).toBe(save.data)
  storeRun(save, 'XYZ123')
  expect(previousHosted(latest(false)!)).toBeUndefined()
})

it('saves the latest street under storage pressure if the duplicate backup occupied the last free space', () => {
  const initial = point(1), newer = point(2)
  expect(storeRun(initial, 'HERE')).toBe(true)
  const primary = 'kvs.night.solo'
  const storage = localStorage
  vi.stubGlobal('localStorage', {
    ...storage,
    setItem(k: string, v: string) {
      if (k === primary && store.has(primary + '.previous')) throw Error('Quota exceeded')
      storage.setItem(k, v)
    },
  })
  expect(storeRun(newer, 'HERE')).toBe(true)
  expect(latest(true)?.events).toBe(2)
})

it('keeps temporary lock and presence out of the resume data and saves when a private visit ends', () => {
  const { game, s, w } = setup(11, 2)
  s.roomLocked = true
  s.players[1].away = true
  const autosave = new Autosave()
  const data = autosave.take(game)!
  expect(data.state.roomLocked).toBeFalsy()
  expect(data.state.players[1].away).toBeFalsy()
  w.city!.guests = { 1: { place: 51, x: 0, z: 1, yaw: 0, pitch: 0, speed: 0, since: 0 } }
  expect(autosave.take(game)).toBeUndefined()
  delete w.city!.guests
  game.now += 1400
  expect(autosave.take(game)?.now).toBe(game.now)
})

it('rejects interrupted and inconsistent local state even when the outer JSON parses', () => {
  const pointA = point(1).data
  pointA.state.world!.city!.guests = { 1: { place: 51, x: 0, z: 1, yaw: 0, pitch: 0, speed: 0, since: 0 } }
  expect(readable(pointA)).toBe(false)
  const pointB = point(1).data
  pointB.state.players[2].gear = [99999]
  expect(readable(pointB)).toBe(false)
  const pointC = point(1).data
  pointC.state.epoch = NaN
  expect(readable(pointC)).toBe(false)
})
