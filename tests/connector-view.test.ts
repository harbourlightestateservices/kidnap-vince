import * as T from 'three'
import { expect, it, vi } from 'vitest'
import { Block, Districts } from '../src/districts'
import { Game } from '../server/game'
import { crossRoads, summitZ, rise } from '../shared/blocks'
import { roadZ } from '../shared/road'
import { asphalt } from '../src/town'

it('streams the current part of the hill and keeps a continuous road through each boundary', () => {
  const game = new Game(19)
  game.join('h', 'Harbour')
  game.s.night = 6
  game.s.full = true
  game.setup()
  game.open()
  const world = game.s.world!
  const signs = vi
    .spyOn(Block.prototype, 'sign')
    .mockImplementation(() => new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial()))
  try {
    const scene = new T.Scene(),
      town = new Districts(scene)
    const x = crossRoads[0],
      pose = new T.Matrix4(),
      tint = new T.Color()
    for (const z of [-43, -63, -71, -115, -191, -199, -237, -384, -464, -551, -599, -705, -773, -463, -41]) {
      town.update(world, { x, z }, true, 0)
      const spans: number[] = []
      town.root.traverseVisible((o) => {
        if (!(o instanceof T.InstancedMesh) || !o.instanceColor) return
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, pose)
          if (Math.abs(pose.elements[12] - x) > 0.1 || pose.elements[0] < 12) continue
          o.getColorAt(i, tint)
          if (tint.getHex() !== asphalt) continue
          spans.push(pose.elements[14])
          expect(Math.abs(pose.elements[13] - rise(pose.elements[14]))).toBeLessThan(0.28)
        }
      })
      expect(spans.length).toBeGreaterThan(19)
      expect(spans.length).toBeLessThan(159)
      for (let q = Math.max(summitZ, z - 126); q < Math.min(roadZ(x), z + 126); q += 2) {
        expect(
          spans.some((s) => Math.abs(s - q) < 1.78),
          'street gap at ' + q + ' viewed from ' + z,
        ).toBe(true)
      }
    }
  } finally {
    signs.mockRestore()
  }
})
