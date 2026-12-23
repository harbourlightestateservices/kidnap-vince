import { afterEach, expect, it, vi } from 'vitest'
import { Game } from '../server/game'
import { names } from '../shared/data'
import { startActivity } from '../src/quick-activity'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('releases held controls on a lost connection and takes aim from the returning seat once', async () => {
  vi.useFakeTimers()
  const fp = {
    classList: { remove() {}, contains: () => false },
    querySelectorAll: () => [],
    querySelector: () => null,
  }
  vi.stubGlobal('document', {
    addEventListener() {},
    getElementById: (id: string) => (id === 'fp' ? fp : id === 'sideMission' ? {} : null),
  })
  vi.stubGlobal('addEventListener', () => {})
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  vi.stubGlobal('window', globalThis)
  const { Controls } = await import('../src/drive')
  const g = new Game(703)
  g.s.night = 6
  g.s.solo = true
  g.join('local', names[0])
  expect(startActivity(g, 2)).toBe(true)
  g.advance(g.now + 50)
  const send = vi.fn()
  const controls = new Controls(send, () => g.now, {})
  controls.key = 'world/0'
  vi.spyOn(controls, 'display').mockImplementation(() => {})
  controls.set(g.s, names[0])
  controls.held.add('KeyE')
  controls.axis = [0.8, -0.3]
  controls.disconnected()
  controls.flush()
  // A render of the old screen must not resume sending packets.
  controls.set(g.s, names[0])
  controls.flush()
  expect(send).not.toHaveBeenCalled()
  const fresh = structuredClone(g.s)
  Object.assign(fresh.world!.people[0], { yaw: -0.42, pitch: 0.21 })
  controls.set(fresh, names[0])
  controls.flush()
  expect(send).toHaveBeenLastCalledWith(
    'control',
    expect.objectContaining({
      yaw: -0.42,
      pitch: 0.21,
      hold: false,
      go: 0,
      steer: 0,
    }),
  )
  controls.yaw = 0.73
  controls.set(structuredClone(fresh), names[0])
  expect(controls.yaw).toBe(0.73)
})
