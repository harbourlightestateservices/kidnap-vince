import { expect, it } from 'vitest'
import { pierRound } from './pier-fixture'
import { angle } from '../shared/sim'
import * as fishing from '../shared/charter'
import { castFrame } from '../src/activityMotion'

it('boards by the stern and accepts one tackle change per movement before casting', () => {
  const { p, w, run, input } = pierRound(6)
  expect(p.firedAt).toBe(w.goal)
  run(8240)
  run(510, () => ({ steer: 1 }))
  expect(p.tackle?.lure).toBe('Jig')
  run(140, () => ({}))
  run(170, () => ({ steer: -1 }))
  expect(p.tackle?.lure).toBe('Bait')
  run(140, () => ({}))
  run(170, () => ({ steer: -1 }))
  expect(p.tackle?.lure).toBe('Spinner')
  input({ use: 'cast' })
  run(3000, () => ({ steer: 1 }))
  expect(p.tackle?.lure).toBe('Spinner')
})

it('sees a brief tap between ticks and ignores movement from a different stop', () => {
  const { p, run, input } = pierRound(6)
  run(8100)
  input({ steer: -1 })
  input({ steer: -1 })
  input({})
  input({ use: 'cast' })
  expect(p.tackle?.lure).toBe('Spinner')
  const bull = pierRound(8)
  bull.input({ steer: 1 })
  expect(bull.p.tackle).toBeUndefined()
})

it('can reel in a legacy save with no line or gear metadata', () => {
  const { p, me, run, input } = pierRound(6)
  run(8180)
  input({ use: 'cast' })
  p.line = undefined
  p.tackle = undefined
  run(12700, () => ({ hold: p.energy < 0.58 }))
  expect(me.secondary).toBe(1)
  expect(me.score).toBe(p.progress)
})

it('puts the same wind-corrected marker and landed float in front of each of six anglers', () => {
  const { w, g, run, input } = pierRound(6, 6)
  run(22300)
  const t = (g.now - w.goal) / 1000
  const forecast = fishing.castPlan(w, t, { yaw: Math.PI, pitch: 0.22 }, 'Bait')
  expect(Math.abs(forecast.wind)).toBeGreaterThan(0.05)
  for (const [i, p] of w.people.entries()) {
    input({ use: 'cast', yaw: Math.PI, pitch: 0.22 }, i)
    expect(angle(p.angle - Math.PI)).toBeCloseTo(forecast.drift, 4)
    expect(p.extra).toBeCloseTo(14.08)
    expect(castFrame(p, g.now + 1200).yaw).toBeCloseTo(forecast.yaw, 4)
  }
})

it('lets the active weather front bend a flying lure without moving its landing spot after release', () => {
  const { w, p, run, g, input } = pierRound(6)
  run(20200)
  w.city = { target: 6, done: [], visited: [], pin: 6, votes: {}, outing: 6 }
  const clock = w.city.clock = { start: 0, seconds: 5, leg: 0, changed: 0, season: 1, offset: 0 }
  const t = (g.now - w.goal) / 1000
  const aim = { yaw: Math.PI - 0.041, pitch: 0.28 }
  const calm = fishing.castPlan(w, t, aim, 'Spinner')
  clock.seconds = 57
  const gust = fishing.castPlan(w, t, aim, 'Spinner')
  expect(Math.abs(gust.drift)).toBeGreaterThan(Math.abs(calm.drift) + 0.067)
  input({ ...aim, steer: -1 })
  input({ ...aim, use: 'cast' })
  clock.seconds = 103
  for (const f of [0, 0.25, 0.5, 0.75, 1]) {
    const inAir = castFrame(p, g.now + 390 + 780 * f)
    expect(angle(inAir.yaw - aim.yaw)).toBeCloseTo(gust.drift * f, 5)
  }
  expect(angle(castFrame(p, g.now + 1260).yaw - gust.yaw)).toBeCloseTo(0, 5)
})

it('makes the heavy jig resist the wind and reserves salmon for a spinner in the shoal', () => {
  const { w, p, g, run, input } = pierRound(6)
  run(23050)
  const t = (g.now - w.goal) / 1000
  const jig = fishing.castPlan(w, t, p, 'Jig')
  const spinner = fishing.castPlan(w, t, p, 'Spinner')
  expect(Math.abs(jig.drift)).toBeLessThan(Math.abs(spinner.drift))
  run(160, () => ({ steer: -1 }))
  const now = (g.now - w.goal) / 1000
  const school = fishing.school(now, w)
  const pitch = (school.range - 11) / 14
  const aim = { pitch, yaw: school.yaw }
  aim.yaw -= fishing.castPlan(w, now, aim, 'Spinner').drift
  input({ ...aim, use: 'cast' })
  expect(p.line?.school).toBe(true)
  expect(p.line?.fish).toBe('Salmon')
  expect(p.progress).toBeGreaterThanOrEqual(6)
})

it('gives a timely hook an advantage without rewarding a button held through the wait', () => {
  function respond(hold: boolean) {
    const { g, p, run, input } = pierRound(6)
    run(8300)
    input({ use: 'cast' })
    run(p.until - g.now - 10, () => ({ hold }))
    run(240, () => ({ hold: true }))
    return p.work
  }
  expect(respond(false)).toBeGreaterThan(respond(true) + 0.12)
})

function hookBluefin(variant = 0) {
  const visit = pierRound(6, 1, variant)
  const { p, g, w, run, input } = visit
  run(11900)
  run(150, () => ({ steer: 1 }))
  const t = (g.now - w.goal) / 1000
  const mark = fishing.bluefin(w, t)
  const aim = { yaw: mark.yaw, pitch: (mark.range - 11) / 14 }
  aim.yaw -= fishing.castPlan(w, t, aim, 'Jig').drift
  input({ ...aim, use: 'cast' })
  expect(p.line?.fish).toBe('Bluefin')
  expect(p.progress).toBeGreaterThanOrEqual(15)
  run(p.until - g.now)
  return visit
}

it.each([0, 1, 2])('warns of a tuna run, pays line out, then lands it once on current %i', (variant) => {
  const { p, g, run, me } = hookBluefin(variant)
  const weight = p.progress
  let warned = false, gaveLine = false
  for (let i = 0; p.work && i < 430; i++) {
    const fish = fishing.fishRun(p, g.now)
    if (fish.warning) warned = true
    const before = p.work
    run(50, () => ({ hold: p.energy < (fish.running ? 0.42 : 0.63), yaw: fish.yaw }))
    if (p.work > 0 && p.work < before) {
      expect(warned).toBe(true)
      gaveLine = true
    }
  }
  expect(gaveLine).toBe(true)
  expect(p.tackle?.best).toBe(weight)
  expect(me.score).toBe(weight)
  expect(me.secondary).toBe(1)
  expect(p.line).toBeUndefined()
  run(1500)
  expect(me.score).toBe(weight)
})

it('builds a buffer before a dive and asks for a short recovery pull if the line goes slack', () => {
  const { p, g } = hookBluefin()
  const calm = fishing.fishRun(p, g.now + 470)
  const rolling = fishing.fishRun(p, g.now + 1420)
  const diving = fishing.fishRun(p, g.now + 2180)
  expect(fishing.releaseLine(0.62, calm)).toBe(false)
  expect(fishing.releaseLine(0.8, calm)).toBe(true)
  expect(fishing.releaseLine(0.4, rolling)).toBe(false)
  expect(fishing.releaseLine(0.62, rolling)).toBe(true)
  expect(fishing.releaseLine(0.4, diving)).toBe(true)
  expect(fishing.releaseLine(0.2, diving)).toBe(false)
})

it('keeps the equipped jig, hook and exact fight phase after a jet ski diversion', () => {
  const { p, g, t, w, input, run } = hookBluefin()
  run(1160, () => ({ hold: p.energy < 0.56 }))
  const before = structuredClone([p.tackle, p.line, fishing.fishRun(p, g.now), castFrame(p, g.now)])
  t.raid.begin()
  input({ use: 'ski' })
  expect(w.raid?.pursuit?.boarded[0]).toBe(true)
  for (let n = 0; n < 600 && w.raid; n++) {
    input({ go: 1 })
    g.advance(g.now + 50)
  }
  expect(w.step).toBe('activity')
  expect([p.tackle, p.line, fishing.fishRun(p, g.now), castFrame(p, g.now)]).toEqual(before)
})
