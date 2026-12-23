import { describe, it, expect } from 'vitest'
import { setup } from './city-helper'
import { gym, ski, boardGames, surf, skate } from '../shared/city'
import { competitions } from '../shared/city'
import { mixScene, scoreStep, tempos, type Style } from '../src/soundtrack'
import { timbres, renderSound } from '../src/instruments'

describe('an original score for the night out', () => {
  it('knows the difference between two rooms on the same server and gives a phone priority', () => {
    const { s, w } = setup(11, 2)
    const make = (place: number) => ({ place, x: 1, z: 0, speed: 0, yaw: 0, pitch: 0, since: 0 })
    expect(mixScene(null, -1).style).toBe('toast')
    w.city!.guests = { 0: make(ski), 1: make(gym) }
    expect(mixScene(s, 0).setting).toBe('summit')
    expect(mixScene(s, 1).style).toBe('rush')
    w.city!.guests[0] = make(surf)
    expect(mixScene(s, 0).setting).toBe('sea')
    w.city!.guests[1] = make(boardGames)
    expect(mixScene(s, 1).style).toBe('lounge')
    w.city!.guests[1] = make(skate)
    expect(mixScene(s, 1).style).toBe('rush')
    Object.assign(w.people[0], { phone: { state: 'call' } })
    expect(mixScene(s, 0).duck).toBe(true)
    expect(mixScene(s, 1).duck).toBe(false)
  })
  it('gives pursuit, search and home distinct cues and pulls back during stealth', () => {
    const { s, t, w } = setup()
    expect(mixScene(s, 0).style).toBe('drive')
    s.sus = 94
    expect(mixScene(s, 0).pressure).toBe(true)
    t.raid.begin()
    expect(mixScene(s, 0).style).toBe('escape')
    delete w.raid
    w.step = 'house'
    expect(mixScene(s, 0).style).toBe('hush')
    expect(mixScene(s, 0).setting).toBe('quiet')
  })
  it('covers eleven events without leaving every venue on the driving loop', () => {
    const { w, s } = setup()
    w.step = 'activity'
    const tracks = competitions.map((n) => {
      w.stop = n
      return mixScene(s, 0).style
    })
    expect(new Set(tracks).size).toBeGreaterThanOrEqual(4)
    expect(tracks).not.toContain('drive')
  })
  it('has no unbounded polyphony, stale notes or invalid frets over 32 bars', () => {
    for (const style of Object.keys(tempos) as Style[]) {
      const bars = new Set<string>()
      let total = 0
      for (let b = 0; b < 32; b++) {
        const notes = []
        for (let n = 0; n < 16; n++) {
          const hits = scoreStep(style, b, n, true)
          if (
            hits.length > 10 ||
            hits.some(
              (h) =>
                !(
                  h.pitch >= 24 &&
                  h.pitch <= 90 &&
                  h.length > 0 &&
                  h.level > 0 &&
                  h.level <= 1 &&
                  Math.abs(h.pan) <= 1 &&
                  timbres.includes(h.sound)
                ),
            )
          )
            throw Error(style + ' ' + JSON.stringify(hits))
          notes.push(hits)
          total += hits.length
        }
        bars.add(JSON.stringify(notes))
      }
      expect(bars.size).toBeGreaterThanOrEqual(6)
      expect(total).toBeGreaterThan(60)
      expect(total).toBeLessThan(1760)
    }
  })
  it('keeps the PCM bank small, bounded, deterministic and free of abrupt tails', () => {
    let bytes = 0
    for (const k of timbres) {
      const samples = renderSound(k)
      bytes += samples.byteLength
      let peak = 0,
        energy = 0
      for (const sample of samples) {
        peak = Math.max(peak, Math.abs(sample))
        energy += sample * sample
      }
      expect(peak, k).toBeLessThanOrEqual(1)
      expect(energy / samples.length, k).toBeGreaterThan(0.0001)
      expect(Math.abs(samples.at(-1)!), k).toBeLessThan(0.002)
      expect(renderSound(k)[283]).toBe(samples[283])
    }
    expect(bytes).toBeLessThan(3200000)
  })
})
