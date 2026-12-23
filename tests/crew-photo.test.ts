import { test, expect } from 'vitest'
import * as T from 'three'
import { crewCamera, crewPhoto } from '../src/crew-photo'

test.each([2, 3, 4, 5, 6])(
  'the wide souvenir camera fits every person in a %i-man wedding even on narrow phones',
  (count) => {
    const view = crewCamera()
    for (const x of [-1, 1])
      for (const y of [0, 2.23])
        for (const z of [-0.37, 0.22]) {
          const position = new T.Vector3(x * (0.773 * (count - 1) * 0.5 + 0.363), y, z).project(view)
          expect(Math.abs(position.x)).toBeLessThan(0.97)
          expect(Math.abs(position.y)).toBeLessThan(0.97)
        }
    const top = new T.Vector3(0, 2, 0).project(view)
    const bottom = new T.Vector3(0, 0, 0).project(view)
    expect((top.y - bottom.y) / 2).toBeGreaterThan(0.73)
  },
)

test('a failed export restores positions, scene, target and disposes a temporary render buffer', () => {
  const scene = new T.Scene()
  const fog = (scene.fog = new T.FogExp2(0xffffff, 0.06))
  const actors = Array.from({ length: 6 }, (_, i) => {
    const root = new T.Object3D()
    root.position.set(i, -i, i * 2)
    return { root }
  })
  const transforms = actors.map((a) => a.root.position.clone())
  let disposed = false
  const old = new T.WebGLRenderTarget(11, 21)
  let target = old
  const renderer = {
    getRenderTarget: () => target,
    setRenderTarget: (next: T.WebGLRenderTarget) => {
      target = next
      if (target !== old)
        target.addEventListener('dispose', () => {
          disposed = true
        })
    },
    render: () => {
      throw new Error('Synthetic loss')
    },
  } as unknown as T.WebGLRenderer
  expect(crewPhoto(renderer, scene, actors, true)).toBeUndefined()
  expect(actors.map((a) => a.root.position)).toEqual(transforms)
  expect(target).toBe(old)
  expect(disposed).toBe(true)
  expect(scene.background).toBeNull()
  expect(scene.fog).toBe(fog)
  expect(fog.density).toBe(0.06)
})
