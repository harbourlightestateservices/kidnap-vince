import * as T from 'three'
import { afterEach, expect, it, vi } from 'vitest'
import { plate } from '../src/town'

afterEach(() => vi.unstubAllGlobals())

function renderSign(text: string, yaw: number) {
  const lines: string[] = []
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({
        fillRect() {},
        fillText(t: string) {
          lines.push(t)
        },
      }),
    }),
  })
  const scene = new T.Scene()
  const sign = plate(scene, text, -6, 4, 9, 4, 0.9, yaw)
  scene.updateMatrixWorld(true)
  const uv = (side: number, x: number) => {
    const start = new T.Vector3(x * side, 0, side * 9).applyMatrix4(sign.matrixWorld)
    const dir = new T.Vector3(0, 0, -side).applyQuaternion(sign.quaternion)
    return new T.Raycaster(start, dir).intersectObject(sign)[0]?.uv
  }
  return { sign, uv, lines }
}

it.each([0, -Math.PI / 2, Math.PI / 2, Math.PI])(
  'keeps the quay sign legible from either side at yaw %f in one draw',
  (yaw) => {
    const { sign, uv, lines } = renderSign('SALTBOX QUAY', yaw)
    expect(lines).toEqual(['SALTBOX QUAY'])
    expect(sign.children).toHaveLength(0)
    expect(sign.geometry.groups.length).toBeLessThanOrEqual(1)
    for (const side of [-1, 1]) {
      expect(uv(side, -1)?.x).toBeCloseTo(0.25)
      expect(uv(side, 1)?.x).toBeCloseTo(0.75)
    }
  },
)

it('keeps directional arrows pointing at the same destination on the reverse face', () => {
  const { uv, lines } = renderSign('HARBOUR CIRCUIT   →', 0)
  expect(lines).toEqual(['HARBOUR CIRCUIT   →', 'HARBOUR CIRCUIT   ←'])
  expect(uv(1, 0.1)?.y).toBeGreaterThan(0.5)
  expect(uv(-1, 0.1)?.y).toBeLessThan(0.5)
})
