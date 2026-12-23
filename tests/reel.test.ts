import { it, expect } from 'vitest'
import { setup } from './city-helper'
import { planShot, trimShots, type Clip } from '../src/reel'
import { names } from '../shared/data'
it('only considers real moments and never photographs active cards, loading screens, practice or lessons', () => {
  const { s, w } = setup()
  const now = w.since + 4600
  w.step = 'activity'
  w.stop = 10
  w.goal = w.since
  expect(planShot(s, names[0], now)).toBeUndefined()
  w.stop = 4
  w.goal = w.since || 1
  expect(planShot(s, names[0], w.since + 90)).toBeUndefined()
  expect(planShot(s, names[0], now)?.topic).toBe('event')
  s.practicing = true
  expect(planShot(s, names[0], now)).toBeUndefined()
  delete s.practicing
  s.lesson = { instance: 1, page: 2 }
  expect(planShot(s, names[0], now)).toBeUndefined()
  delete s.lesson
  w.step = 'places'
  s.order = ['Vince', 'Brandon']
  expect(planShot(s, 'Brandon', now)?.label).toContain('Vince')
})
it('prioritizes a real raid over the paused event; remains a single moment through frame repeats', () => {
  const { s, w } = setup()
  w.step = 'activity'
  w.stop = 11
  w.goal = 1200
  const shot = () => planShot(s, names[0], 13000)
  const id = shot()?.id
  w.raid = { started: 9600, mode: 'van', searchAt: 15000 } as any
  expect(shot()?.topic).toBe('raid')
  expect(shot()?.id).toBe(shot()?.id)
  delete w.raid
  expect(shot()?.id).toBe(id)
})
it('keeps a bounded and varied set of local memories on long nights without reordering them', () => {
  let clips: Clip[] = []
  for (const [j, topic] of [
    'start',
    'heist',
    'raid',
    'event',
    'podium',
    'event',
    'jail',
    'event',
    'raid',
    'event',
    'raid',
    'home',
  ].entries()) {
    const clip = {
      id: String(j),
      topic,
      url: 'blob:' + j,
      label: 'x',
      title: 'x',
      weight: topic === 'raid' ? 4 : 2,
    } as Clip
    clips.push(clip)
    trimShots(clips, 7)
  }
  expect(clips).toHaveLength(7)
  expect(clips.filter((a) => a.topic === 'raid').length).toBeLessThanOrEqual(2)
  expect(clips.map((a) => a.topic)).toEqual(
    expect.arrayContaining(['start', 'heist', 'jail', 'home', 'event']),
  )
  const order = clips.map((c) => +c.id)
  expect(order).toEqual([...order].sort((a, b) => a - b))
})
