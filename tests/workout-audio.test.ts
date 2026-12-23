import { beforeEach, expect, it, vi } from 'vitest'
import { practice } from '../shared/festival'
import workout, { station } from '../shared/festival/workout'
import { GymAudio } from '../src/festival/workout-audio'
import { cue } from '../src/festival/sports-audio'

vi.mock('../src/festival/sports-audio', () => ({ cue: vi.fn() }))
vi.mock('../src/audio', () => ({ effectsContext: () => undefined }))
beforeEach(() => vi.clearAllMocks())

function athlete() {
  const p = workout.init(practice(52, workout.duration)).players[0]
  const audio = new GymAudio()
  return { p, audio }
}

it('saves the rating bell for completed work and stays quiet after a raid', () => {
  const { p, audio } = athlete()
  p.plan = 'box'
  const s = station('box', 0, 2, 0)
  p.points = [24, 24, 10, 0]
  audio.update(s, 0, 2, p)
  Object.assign(s, { ok: true, at: 250, move: 'A', step: 2 })
  p.points[2] = 12
  audio.update(s, 280, 2, p)
  expect(cue).not.toHaveBeenCalledWith('bell')
  Object.assign(s, { at: 650, move: 'D', step: 0 })
  p.points[2] = 15
  audio.update(s, 660, 2, p)
  audio.update(s, 690, 2, p)
  expect(cue).toHaveBeenCalledExactlyOnceWith('bell')
  new GymAudio().update(s, 2800, 2, p)
  expect(cue).toHaveBeenCalledExactlyOnceWith('bell')
})

it('plays the two-note cue only for starred work, even after a full set', () => {
  const { p, audio } = athlete()
  p.plan = 'pro'
  const s = station('wall', 0, 3, 0)
  p.points = [25, 25, 25, 25]
  audio.update(s, 0, 3, p)
  Object.assign(s, { at: 250, last: 5, clean: false })
  audio.update(s, 730, 3, p)
  expect(cue).not.toHaveBeenCalledWith('pearl')
  Object.assign(s, { at: 1850, last: 5, clean: true })
  p.form![3]++
  audio.update(s, 2330, 3, p)
  audio.update(s, 2350, 3, p)
  expect(vi.mocked(cue).mock.calls.filter(([name]) => name === 'pearl')).toHaveLength(1)
})
