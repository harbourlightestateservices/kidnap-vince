import { expect, it } from 'vitest'
import { PerspectiveCamera, Vector3 } from 'three'
import { names } from '../shared/data'
import { setup } from './city-helper'
import { podiumCamera, podiumPlaces, resultsMarkup } from '../src/podium'

it('keeps the event order authoritative including tied, absent and disconnected players', () => {
  const { s, w, t } = setup(6, 3)
  w.trip = w.stop = 4
  s.players[2].score = s.players[4].score = 6
  s.players[2].secondary = -0.3
  s.players[4].secondary = -0.18
  s.order = [names[4], names[2], names[1], names[0]]
  t.step('places', 4700)
  const html = resultsMarkup(s, names[2])
  expect(html.indexOf(names[4])).toBeLessThan(html.indexOf(names[2]))
  expect(html).not.toContain(names[5])
  expect(html).toContain('0.18 m')
  expect(html).toContain('+$19')
  expect(html).toContain(names[4] + ' picks first')
  expect(html).toContain('aria-current="true"')
  expect(podiumPlaces(s)).toEqual([4, 2, 1])
})
it('handles a solo survivor or no finishers without inventing an extra winner', () => {
  const { s, w } = setup()
  w.stop = 2
  s.order = [names[5]]
  expect(podiumPlaces(s)).toEqual([5])
  expect(resultsMarkup(s, names[0])).toContain(names[5] + ' picks first')
  s.order = []
  expect(resultsMarkup(s, '')).not.toContain('picks first')
  expect(podiumPlaces(s)).toEqual([])
})
for (const [width, height, edge] of [
  [320, 568, 245],
  [390, 844, 443],
  [667, 375, 345],
  [568, 320, 263],
  [1180, 675, 680],
  [1920, 1080, 1346],
  [800, 1280, 770],
]) {
  it('keeps all three heads, medals and feet in the visible part of ' + width + '×' + height, () => {
    const cam = new PerspectiveCamera(33, width / height, 0.1, 80),
      bottom = width < height
    for (const age of [1.3, 2.5, 3.65, 4.54]) {
      podiumCamera(cam, width, height, { edge, bottom }, age, 3, false)
      cam.updateMatrixWorld()
      for (const x of [-1.86, -1.38, -0.37, 0, 0.37, 1.38, 1.86]) {
        for (const y of [0.06, Math.abs(x) > 0.6 ? 2.67 : 3.02]) {
          const p = new Vector3(x, y, 0.32).project(cam)
          const px = ((p.x + 1) * width) / 2,
            py = ((1 - p.y) * height) / 2
          expect(px).toBeGreaterThan(0)
          expect(px).toBeLessThan(bottom ? width : edge)
          expect(py).toBeGreaterThan(0)
          expect(py).toBeLessThan(bottom ? edge : height)
        }
      }
    }
    podiumCamera(cam, width, height, { edge, bottom }, 0, 1, true)
    const pose = cam.matrixWorld.clone()
    podiumCamera(cam, width, height, { edge, bottom }, 3, 1, true)
    expect(pose.equals(cam.matrixWorld)).toBe(true)
  })
}
