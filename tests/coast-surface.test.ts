import * as T from 'three'
import { expect, it } from 'vitest'
import { strip } from '../src/town'
import { crossRoads } from '../shared/blocks'
import { roadZ, spans } from '../shared/road'

it.each(crossRoads)('keeps both asphalt lanes intact where the curb opens at x=%i', (x) => {
  const root = new T.Group(),
    paint = new T.MeshStandardMaterial()
  const span = spans.find((s) => s.start <= x && s.end + 42 >= x)
  if (!span) throw new Error('Missing coastal span at ' + x)
  strip(root, span.start, span.end + 42, -6.04, 6.04, 0, paint)
  strip(root, span.start, span.end, -9, -6, 0.14, paint)
  const at = (px: number, offset: number) => {
    const ray = new T.Raycaster(new T.Vector3(px, 4, roadZ(px) + offset), new T.Vector3(0, -1, 0))
    return ray.intersectObjects(root.children)[0]?.point.y
  }
  expect(at(x, -7.5)).toBeUndefined()
  for (let dx = -6; dx <= 6; dx += 0.5)
    for (const lane of [-5.7, -2.5, 0, 2.5, 5.7]) {
      expect(at(x + dx, lane)).toBeCloseTo(0)
    }
})
