import { expect, it } from 'vitest'
import { benchRest, flight, station, throwCycle } from '../shared/festival/workout'
import { barPath, pressingLoad, rowPath, throwPath } from '../src/festival/workout-motion'

it('lowers the completed lift before changing plates and drops a fumble from the actual slip height', () => {
  const s = station('bench', 23, 0, 0)
  if (s.type !== 'bench') throw Error()
  Object.assign(s, { at: 2100, count: 1, endLean: -0.13, endHeight: 1 })
  expect(pressingLoad(s, 0, 2150)).toBe(30)
  expect(pressingLoad(s, 0, 2100 + benchRest)).toBe(35)
  expect(barPath(s, 2100)).toMatchObject({ height: 1, lean: -0.13 })
  expect(barPath(s, 2400).height).toBeGreaterThan(0.5)
  Object.assign(s, { slip: true, endLean: 1.04, endHeight: 0.71 })
  expect(barPath(s, 2100)).toMatchObject({ height: 0.71, lean: 1.04 })
  expect(barPath(s, 2180).height).toBeGreaterThan(0.5)
  expect(barPath(s, 2320).height).toBeLessThan(0.08)
  expect(barPath(s, 2100 + benchRest)).toMatchObject({ height: 0, lean: 0 })
})

it('drives with legs before the arms and recovers from the actual release on the faster catch', () => {
  const s = station('row', 4, 0, 0)
  if (s.type !== 'row') throw Error()
  Object.assign(s, { held: 200, target: 620 })
  const first = rowPath(s, 480)
  expect(first.legs).toBeGreaterThan(0.4)
  expect(first.finish).toBeLessThan(0.1)
  const short = rowPath(s, 820)
  expect(short.legs).toBeCloseTo(1)
  expect(short.finish).toBeGreaterThan(0.4)
  Object.assign(s, { held: -1, drive: 620, at: 820, chain: 2, target: 1160 })
  expect(rowPath(s, 820)).toEqual(short)
  expect(rowPath(s, 1380)).toMatchObject({ legs: 0, finish: 0 })
  s.held = 1380
  expect(rowPath(s, 2540).finish).toBeGreaterThan(short.finish)
})

it('starts the wall briefing with the ball held still', () => {
  const s = station('wall', 6, 0, 0)
  if (s.type !== 'wall') throw Error()
  expect(throwPath(s, -1850)).toEqual(throwPath(s, 0))
})

it.each([true, false])(
  'keeps both hands on the ball at release and on the correct rebound (direct %s)',
  (clean) => {
    const s = station('wall', 6, 0, 0)
    if (s.type !== 'wall') throw Error()
    Object.assign(s, { at: 700, throws: 1, x: -905, y: 327, clean, last: clean ? 5 : 0 })
    const release = throwPath(s, 790)
    expect(release.ballX).toBeCloseTo(release.handX)
    expect(release.spread).toBe(0)
    const impact = throwPath(s, 700 + flight)
    expect(impact.ballX).toBeCloseTo(-0.905)
    expect(impact.ballY).toBeCloseTo(2.161)
    expect(impact.ballZ - 0.126).toBeCloseTo(-3.04)
    expect(impact.spread).toBe(1)
    const caught = throwPath(s, 700 + (clean ? 1210 : throwCycle))
    expect(caught.ballX).toBeCloseTo(caught.handX)
    expect(caught.ballY).toBeCloseTo(caught.cup)
    expect(caught.ballZ).toBeCloseTo(caught.restZ)
    expect(caught.spread).toBe(0)
    expect(throwPath(s, 700 + throwCycle + 40, { x: 800, y: 200 }).ballX).toBeGreaterThan(0.05)
  },
)
