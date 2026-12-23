import { expect, it } from 'vitest'
import { practice } from '../shared/festival/index'
import alpine, { duration } from '../shared/festival/alpine'
import { marker, runAt } from '../shared/festival/alpine-course'
import { hud } from '../src/festival/alpine-hud'
import type { MountainFrame } from '../src/festival/alpine-rider'

function guide(id = 54) {
  const match = practice(id, duration, 31)
  const data = alpine.init(match),
    r = runAt(id)
  const p = data.crew[0]!
  const line = marker(r, data.seed, 0)
  Object.assign(p, { s: line.s - 42, x: line.x, speed: r.pace })
  const labels: { text: string; x: number; y: number }[] = []
  const ink = new Proxy(
    {
      createLinearGradient: () => ({ addColorStop() {} }),
      fillText(text: string, x: number, y: number) {
        labels.push({ text, x, y })
      },
    },
    { get: (obj, key) => Reflect.get(obj, key) ?? (() => {}) },
  )
  const frame = {
    ctx: ink,
    me: 0,
    time: 9300,
    event: { data },
    w: 390,
    h: 796,
    touch: true,
    firstPerson: false,
  } as unknown as MountainFrame
  const path = {
    me: p,
    tags: [],
    lift: false,
    target: { x: 133, y: 328, on: true },
    rider: {
      top: { x: 162, y: 246, on: true },
      deck: { x: 159, y: 458, on: true },
    },
  }
  const render = () => {
    labels.length = 0
    hud(frame, path, 0)
    return labels.slice()
  }
  return { p, frame, line, path, render }
}

it('keeps the metres and arrow clear of the rider in a portrait chase shot', () => {
  const { render, path, frame } = guide()
  const metres = () => render().find((label) => label.text === '42 M')
  expect(metres()!.y + 27).toBeLessThan(path.rider.top.y)
  frame.firstPerson = true
  delete (path as Partial<typeof path>).rider
  expect(metres()!.y).toBeCloseTo(path.target.y - 29)
})

it('directs an early wake cut toward the next kicker and stops prompting once lined up', () => {
  const { render, p, line } = guide()
  const words = () => render().map((label) => label.text)
  expect(words()).toContain('LINED UP')
  p.x = 0
  expect(words()).toContain(line.x < 0 ? 'CUT ←' : 'CUT →')
  p.x = line.x + 0.25
  p.vx = Math.sign(line.x) * 6
  expect(words().some((word) => /^ROPE [0-9]+%$/.test(word))).toBe(true)
})

it.each([58, 59])('leaves the pilot visible between wind and action on a short screen in %i', (id) => {
  const { frame, p, line, render } = guide(id)
  Object.assign(frame, { w: 568, h: 272 })
  Object.assign(p, { s: line.s - 0.28 * p.speed })
  const labels = render()
  const wind = labels.find((q) => q.text.includes('WIND'))!
  const cue = labels.find((q) => q.text.endsWith(' NOW'))!
  expect(wind.x).toBeLessThan(frame.w / 2 - 97)
  expect(cue.x).toBeGreaterThan(frame.w / 2 + 97)
})

it.each([53, 54])('counts an aerial in %i without calling it a snap or grab', (id) => {
  const match = practice(id, duration, 19)
  const data = alpine.init(match)
  match.people.forEach((a) => {
    a.active = a.i === 0
  })
  Object.assign(data.crew[0]!, { tricks: 1, hits: 1, points: 86 })
  const row = alpine.rank(data, match)[0]
  expect(row.detail).toContain(id === 53 ? '1 turn' : '1 trick')
})

it.each([53, 54, 55, 56, 57, 58, 59])(
  'suggests a different fix for a missed route and a weak trick run in %i',
  (id) => {
    const match = practice(id, duration)
    for (const a of match.people) a.active = a.i === 0
    const data = alpine.init(match)
    const p = data.crew[0]!
    const result = () => alpine.rank(data, match)[0]
    const missed = result().goal
    expect(missed).toContain('60')
    Object.assign(p, { hits: runAt(id).count - 2, points: 555 })
    expect(result().goal).toContain('60')
    expect(result().goal).not.toBe(missed)
    p.points = 2700
    expect(result().goal).toBeUndefined()
  },
)
