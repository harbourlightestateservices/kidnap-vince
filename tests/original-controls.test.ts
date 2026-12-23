import { describe, expect, it } from 'vitest'
import { Game } from '../server/game'
import { practiceComplete, startActivity } from '../src/quick-activity'
import { names } from '../shared/data'
import { originalControls } from './original-controls'

function round(stop: number, index = 0) {
  const g = new Game(810 + index)
  g.s.night = 6
  g.s.solo = true
  g.join('local', 'Harbour')
  if (index) g.input('local', { type: 'claim', value: names[index] })
  expect(startActivity(g, stop)).toBe(true)
  const w = g.s.world!
  return { g, w, p: w.people[index], player: g.s.players[index] }
}

describe('Original competition controls for long playtests', () => {
  it('leaves phones, timing rings, raids and other activities to the main driver', () => {
    const { g, w, p } = round(4)
    const drive = () => originalControls(g.s, 0, 17, g.now)
    g.advance(g.now + 80)
    expect(drive()).toMatchObject({ seq: 17 })
    const before = structuredClone(w)
    drive()
    expect(w).toEqual(before)
    for (const state of ['text', 'call', 'talking', 'seeking', 'visit', 'thanks', 'home'] as const) {
      p.phone = { ...p.phone!, state }
      expect(drive()).toBeUndefined()
    }
    p.phone = before.people[0].phone
    p.ring = {} as typeof p.ring
    expect(drive()).toBeUndefined()
    delete p.ring
    w.raid = {} as typeof w.raid
    expect(drive()).toBeUndefined()
    delete w.raid
    p.inside = false
    expect(drive()).toBeUndefined()
    p.inside = true
    w.stop = 3
    expect(drive()).toBeUndefined()
    w.step = 'return'
    w.stop = 4
    expect(drive()).toBeUndefined()
  })

  it.each([0, 2, 4, 6, 8])('plays %i with real input packets through its finish', (stop) => {
    const index = stop === 0 ? 4 : stop === 6 ? 2 : 0
    const { g, w, p, player } = round(stop, index)
    let steered = false,
      shifted = false,
      gripped = false,
      sawCatch = false
    for (let seq = 1; seq < 2500 && !practiceComplete(g.s, stop, index); seq++) {
      const u = originalControls(g.s, index, seq, g.now)
      if (u) {
        if (
          u.seq !== seq ||
          ![u.go, u.steer, u.pitch, u.yaw].every(Number.isFinite) ||
          Math.abs(u.go) > 1 ||
          Math.abs(u.steer) > 1
        )
          throw Error('Invalid controller packet')
        g.input('local', { type: 'control', epoch: g.s.epoch, value: u })
      }
      g.advance(g.now + 70)
      steered ||= Math.abs(p.line?.rod ?? 0) > 0.02
      shifted ||= Math.abs(p.saddle?.posture ?? 0) > 0.08
      gripped ||= !!p.saddle?.gripping
      sawCatch ||= !!p.line?.school
    }
    expect(w.step).toBe('places')
    expect(originalControls(g.s, index, 2501, g.now)).toBeUndefined()
    if (!stop) {
      expect(p.gate).toBe(30)
      expect(p.circuit?.split).toHaveLength(3)
      expect(p.circuit?.sectors).toHaveLength(9)
    } else if (stop === 2) expect(player.score).toBeGreaterThan(4)
    else if (stop === 4) {
      expect(p.throws).toHaveLength(9)
      expect(p.throws?.some((shot) => shot.startZ! > -17.8)).toBe(true)
      expect(player.score).toBeGreaterThan(75)
    } else if (stop === 6) {
      expect(steered && sawCatch).toBe(true)
      expect(player.secondary).toBeGreaterThan(2)
      expect(player.score).toBeGreaterThan(15)
    } else {
      expect(shifted && gripped).toBe(true)
      expect(player.score).toBeGreaterThan(430)
    }
  })
})
