import { describe, expect, it } from 'vitest'
import { vanApproach, stickInput, touchLook, pedalAt, type PedalZone } from '../src/touch'

describe('phone thumb movement', () => {
  it('guides the driver around the van without cutting through the bonnet', () => {
    expect(vanApproach(4, 0)).toEqual([2, -4.2])
    expect(vanApproach(2, -4)).toEqual([-2, -4.2])
    expect(vanApproach(-2, -4)).toEqual([-1.7, -1])
    expect(vanApproach(-1.7, -2.4)).toEqual([-1.09, -1.01])
  })
  it('ignores jitter and side drift while walking straight', () => {
    expect(stickInput(4, 3, false)).toEqual([0, 0])
    expect(stickInput(6, -54, false)).toEqual([0, 1])
    expect(stickInput(-49, 6, false)).toEqual([-1, 0])
    expect(stickInput(0, 60, false)).toEqual([0, -1])
  })
  it('gives a graduated walk without a faster diagonal', () => {
    const half = stickInput(0, -24, false)
    expect(half[1]).toBeGreaterThan(0.25)
    expect(half[1]).toBeLessThan(0.65)
    const diagonal = stickInput(-80, -80, false)
    expect(diagonal[0]).toBeCloseTo(-Math.SQRT1_2)
    expect(Math.hypot(...diagonal)).toBeCloseTo(1)
  })
  it('uses only horizontal movement to steer, with more precision near centre', () => {
    expect(stickInput(2, -100, true)).toEqual([0, 0])
    expect(stickInput(42, 320, true)).toEqual(stickInput(42, 0, true))
    expect(stickInput(-99, -64, true)).toEqual([-1, 0])
    expect(stickInput(26, 0, true)[0]).toBeLessThan(0.42)
    expect(stickInput(31, 0, true, 1.4)[0]).toBeGreaterThan(stickInput(31, 0, true, 1)[0])
  })
  it('reduces stray tilt in a sideways swipe and keeps fine aim available', () => {
    const [yaw, pitch] = touchLook(95, 10, 390, false)
    expect(yaw).toBeGreaterThan(0.7)
    expect(Math.abs(pitch)).toBeLessThan(0.025)
    expect(touchLook(0, -22, 390, false)[1]).toBeGreaterThan(0.08)
    expect(touchLook(17, 0, 390, true)[0]).toBeLessThan(touchLook(17, 0, 390, false)[0])
  })
  it('allows sliding between brake and gas but never into reverse by accident', () => {
    const zones: PedalZone[] = [
      { key: 'KeyS', left: 0, right: 52 },
      { key: 'Space', left: 60, right: 116 },
      { key: 'KeyW', left: 124, right: 190 },
    ]
    expect(pedalAt(zones, 105, 'KeyW')).toBe('Space')
    expect(pedalAt(zones, 142, 'Space')).toBe('KeyW')
    expect(pedalAt(zones, 23, 'KeyW')).toBe('Space')
    expect(pedalAt(zones, 56, 'Space')).toBe('Space')
    expect(pedalAt(zones, 46, 'KeyS')).toBe('KeyS')
  })
})
