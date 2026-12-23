import { describe, expect, it } from 'vitest'
import { FrameBudget, renderScale, deviceBudget } from '../src/stage-performance'

// Drive the same RAF and CPU-cost inputs the renderer observes, without tying
// tests to machine speed or a wall clock.
function fixture() {
  const budget = new FrameBudget()
  let time = 0
  const run = (seconds: number, hz = 60, cost = 4, limited = false, scene = 'city') => {
    const draws: number[] = []
    for (let tick = 0; tick < Math.round(seconds * hz); tick++) {
      time += 1000 / hz
      const t = Math.round(time * 10) / 10
      if (!budget.due(t, scene, limited)) continue
      draws.push(t)
      budget.record(t, cost)
    }
    return draws
  }
  return { budget, run }
}

describe('boarding and graphics defaults', () => {
  it('gives a phone the same default allowance after a rotation', () => {
    const portrait = deviceBudget({ width:390,height:844,touch:true,cores:6 })
    const landscape = deviceBudget({ width:844,height:390,touch:true,cores:6 })
    expect(portrait).toEqual(landscape)
    expect(portrait.low).toBe(true)
    expect(portrait.msaa).toBe(true)
    expect(portrait.loads).toBe(3)
  })
  it('avoids large antialiasing buffers on an entry phone while retaining desktop quality', () => {
    expect(deviceBudget({ width:740,height:360,touch:true,cores:4,memory:2 })).toMatchObject({low:true,loads:2,msaa:false})
    expect(deviceBudget({ width:1440,height:900,touch:false,cores:8,memory:8 })).toMatchObject({low:false,loads:3,msaa:true})
    expect(deviceBudget({ width:1024,height:768,touch:true,cores:8,saveData:true }).low).toBe(true)
  })
})
describe('stage presentation clock', () => {
  for (const hz of [60, 90, 120, 144]) {
    it(`paces both quality settings independently of a ${hz} Hz display`, () => {
      const { budget, run } = fixture()
      expect(Math.abs(run(12, hz).length - 720)).toBeLessThan(2)
      expect(Math.abs(run(12, hz, 3, true).length - 360)).toBeLessThan(2)
      expect(budget.scale).toBe(1)
    })
  }

  it('leaves time for live input and the dial when drawing software graphics', () => {
    const b = new FrameBudget()
    let count = 0
    for (let i = 0; i < 120; ++i) {
      const ts = i * 1000 / 60
      if (b.due(ts, 'city', true, true)) {
        b.record(ts, 5)
        count++
      }
    }
    expect(count).toBe(30)
    expect(b.scale).toBe(1)
    expect(b.due(2000, 'city', true)).toBe(true)
    expect(b.target).toBe(30)
    expect(b.due(2034, 'city', true)).toBe(true)
  })

  it('spends at most 30 fps on menus and leaves a 30 Hz browser alone', () => {
    const { budget, run } = fixture()
    expect(run(16, 30)).toHaveLength(480)
    expect(budget.scale).toBe(1)
    expect(run(16, 120, 6, false, '')).toHaveLength(480)
    expect(budget.target).toBe(30)
    expect(budget.scale).toBe(1)
  })

  it('does not spend missed frames after hiding, a long stall or a scene change', () => {
    const b = new FrameBudget()
    expect(b.due(0, 'city', false)).toBe(true)
    b.pause()
    expect(b.due(12, 'city', false)).toBe(true)
    expect(b.due(13, 'city', false)).toBe(false)
    expect(b.due(45_000, 'city', false)).toBe(true)
    expect(b.due(45_004, 'city', false)).toBe(false)
    expect(b.due(45_009, 'dive', false)).toBe(true)
    expect(b.due(45_010, 'dive', false)).toBe(false)
    expect(b.scale).toBe(1)
  })

  it('keeps resolution through short hitches, scene loads and an idle pause', () => {
    const { budget, run } = fixture()
    for (const scene of ['city', 'dive', 'city', 'pottery']) {
      run(0.7, 10, 100, false, scene)
      run(4, 60, 4, false, scene)
      run(0.18, 12, 91, false, scene)
      run(4, 60, 4, false, scene)
      budget.pause()
    }
    expect(budget.scale).toBe(1)
  })

  it('responds to sustained GPU slowdown, preserves 60 while possible and bounds the floor', () => {
    const { budget, run } = fixture()
    run(2)
    run(3, 26)
    expect(budget.scale).toBe(0.86)
    expect(budget.economy).toBe(false)
    expect(budget.target).toBe(60)
    run(3, 26)
    expect(budget.scale).toBe(0.73)
    expect(budget.economy).toBe(true)
    expect(budget.target).toBe(60)
    run(4, 26)
    expect(budget.target).toBe(30)
    expect(budget.scale).toBe(0.73)
    run(90, 15)
    expect(budget.scale).toBe(0.6)
    expect(budget.target).toBe(30)
    run(60)
    expect(budget.economy).toBe(false)
    expect(budget.scale).toBe(1)
    expect(budget.target).toBe(60)
  })

  it('distinguishes a single long stall from a consistently slow software renderer', () => {
    const { budget, run } = fixture()
    run(2, 60, 3, true)
    run(1, 1, 4, true)
    run(5, 60, 3, true)
    expect(budget.scale).toBe(1)
    run(19, 2, 3, true)
    expect(budget.scale).toBe(0.6)
    expect(budget.target).toBe(30)
  })

  it('uses sustained CPU pressure even when the display still reaches target', () => {
    const { budget, run } = fixture()
    run(3, 60, 14)
    expect(budget.scale).toBe(1)
    run(2, 60, 14)
    expect(budget.scale).toBe(0.86)
    run(2, 60, 4, true)
    expect(budget.scale).toBe(1)
    expect(budget.target).toBe(30)
    run(16, 60, 30, true)
    expect(budget.scale).toBe(0.6)
    expect(budget.target).toBe(30)
  })

  it('recovers one step at a time and delays retry after a failed upgrade', () => {
    const { budget, run } = fixture()
    run(3, 20)
    expect(budget.scale).toBe(0.86)
    run(11)
    expect(budget.scale).toBe(0.86)
    run(4)
    expect(budget.scale).toBe(1)
    run(4, 20)
    expect(budget.scale).toBe(0.86)
    run(27)
    expect(budget.scale).toBe(0.86)
    run(20)
    expect(budget.scale).toBe(1)
  })
})

describe('3D buffer bounds', () => {
  it('keeps normal desktop, phone and software ceilings and scales independently of CSS', () => {
    expect(renderScale(1366, 768, 1, false, false, 1)).toBe(1)
    expect(renderScale(2560, 1440, 1, false, false, 1)).toBe(1)
    expect(renderScale(390, 844, 3, true, false, 1)).toBe(1)
    expect(renderScale(390, 844, 3, false, false, 1)).toBe(1.65)
    expect(renderScale(390, 844, 3, true, true, 1)).toBe(0.78)
    expect(renderScale(390, 844, 3, true, false, 0.86)).toBe(0.86)
    expect(renderScale(390, 844, 0.9, false, false, 1)).toBe(0.9)
  })
  it('caps total pixels and edges on very large and unusually wide displays', () => {
    for (const [w, h] of [
      [3840, 2160],
      [1440, 2560],
      [8000, 450],
      [500, 10000],
    ]) {
      for (const mode of ['full', 'low', 'software']) {
        const low = mode === 'low',
          cpu = mode === 'software'
        const r = renderScale(w, h, 3, low, cpu, 1)
        expect(Math.floor(r * w) * Math.floor(r * h)).toBeLessThanOrEqual(
          cpu ? 450000 : low ? 980000 : 2560 * 1440,
        )
        expect(Math.floor(Math.max(w, h) * r)).toBeLessThanOrEqual(cpu ? 1536 : low ? 2048 : 3584)
      }
    }
  })
})
