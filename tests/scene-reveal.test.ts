import { expect, it, vi } from 'vitest'
import type { RoomState } from '../shared/data'
import { SceneReveal } from '../src/scene-reveal'

function scene() {
  const cancel = vi.fn()
  const animate = vi.fn(() => ({ cancel }))
  const canvas = { animate } as unknown as HTMLCanvasElement
  const next = new SceneReveal()
  const s = {
    phase: 'WORLD',
    world: {
      step: 'road',
      stop: 0,
      city: { guests: { 1: { place: 19 } } },
      people: [{}, {}],
    },
  } as unknown as RoomState
  const paint = (now: number, reduced = false) => next.drawn(canvas, s, 0, now, reduced)
  return { s, w: s.world!, paint, cancel, animate, next }
}
it('only gives the local player a short reveal on a real change of setting', () => {
  const { s, w, paint, animate } = scene()
  paint(0)
  w.stop = 4
  paint(900)
  w.city!.guests![1].place = 45
  paint(1450)
  expect(animate).not.toHaveBeenCalled()
  w.city!.guests![0] = w.city!.guests![1]
  paint(1600)
  paint(1630)
  expect(animate).toHaveBeenCalledTimes(1)
  expect(animate).toHaveBeenCalledWith(
    [{ opacity: 0.74 }, { opacity: 1 }],
    expect.objectContaining({ duration: 180 }),
  )
  delete w.city!.guests![0]
  paint(2900)
  paint(2910)
  expect(animate).toHaveBeenCalledTimes(2)
  s.phase = 'DRAFT'
  paint(3900)
  expect(animate).toHaveBeenCalledTimes(2)
})
it('transitions in and out of the cabin, without dimming for a new pin', () => {
  const { paint, w, animate } = scene()
  w.people[0].seat = -1
  paint(0)
  w.people[0].seat = 0
  paint(700)
  w.trip = w.stop = 14
  paint(1700)
  expect(animate).toHaveBeenCalledOnce()
  w.people[0].seat = -1
  paint(2300)
  expect(animate).toHaveBeenCalledTimes(2)
})
it('drops a running reveal immediately on a raid, never flashes on recovery or a timing ring', () => {
  const { w, paint, animate, cancel, next } = scene()
  paint(0)
  w.step = 'activity'
  w.stop = 2
  paint(850)
  expect(animate).toHaveBeenCalledOnce()
  Object.assign(w, { raid: { mode: 'van' } })
  paint(900)
  expect(cancel).toHaveBeenCalledOnce()
  delete w.raid
  paint(3000)
  Object.assign(w.people[0], { ring: { kind: 'phone' } })
  w.step = 'road'
  paint(4000)
  delete w.people[0].ring
  paint(4800)
  next.reset()
  w.step = 'places'
  paint(7000)
  expect(animate).toHaveBeenCalledOnce()
})
it('skips reduced motion, rapid changes and first paint after a tab switch', () => {
  const { w, paint, animate, next } = scene()
  paint(0)
  w.step = 'grid'
  paint(2200, true)
  w.step = 'race'
  paint(2500)
  expect(animate).not.toHaveBeenCalled()
  w.step = 'places'
  paint(5900)
  w.step = 'return'
  paint(6000)
  paint(8800)
  expect(animate).toHaveBeenCalledOnce()
  next.reset()
  w.step = 'house'
  paint(9900)
  expect(animate).toHaveBeenCalledOnce()
})
