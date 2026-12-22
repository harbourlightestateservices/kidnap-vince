import { expect, it } from 'vitest'
import * as T from 'three'
import { drivingRig } from '../src/festival/bumper-scene'

it('reduces the distant rig without changing the driver used for street and close-ups', () => {
  const full = new T.BufferGeometry()
  const pos: number[] = [],
    colors: number[] = [],
    joints: number[] = [],
    weights: number[] = [],
    idx: number[] = []
  for (let n = 0; n < 2202; n++) {
    const off = (n % 2) * 0.001
    pos.push(off, 0, 0, 1 + off, 0, 0, off, 1, 0)
    for (let v = 0; v < 3; v++) {
      colors.push(71, 171, 188)
      joints.push(n < 1100 ? 0 : 1, 0, 0, 0)
      weights.push(1, 0, 0, 0)
      idx.push(n * 3 + v)
    }
  }
  full.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  full.setAttribute('color', new T.Uint8BufferAttribute(colors, 3, true))
  full.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4))
  full.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
  full.setIndex(idx)
  full.setDrawRange(0, idx.length - 3)
  const small = drivingRig(full, true)
  expect(small).not.toBe(full)
  expect(small.getAttribute('position').count).toBe(6)
  expect(small.getAttribute('color').normalized).toBe(true)
  expect(small.getAttribute('color').getY(0)).toBeCloseTo(171 / 255, 6)
  expect(small.getAttribute('skinIndex').getX(3)).toBe(1)
  expect(small.index!.count).toBe(full.drawRange.count)
  small.getAttribute('position').setX(0, 42)
  expect(full.getAttribute('position').getX(0)).toBe(0)
  expect(full.index!.count).toBe(idx.length)
  expect(full.getAttribute('position').count).toBe(6606)
  small.dispose()
  full.dispose()
})

it('leaves stand-ins and unskinned extras on their shared geometry', () => {
  const g = new T.BoxGeometry(1, 1, 1)
  expect(drivingRig(g, false)).toBe(g)
  g.dispose()
})
