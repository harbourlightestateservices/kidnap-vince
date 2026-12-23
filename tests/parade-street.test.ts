import { expect, it } from 'vitest'
import * as T from 'three'
import { startFair, parades } from '../shared/fair'
import { place } from '../shared/city'
import { Block } from '../src/districts'
import { dressParade } from '../src/parade'

it('keeps seasonal arches above traffic, shows both approaches and clears the lane after a win', () => {
  for (let season = 0; season < 4; season++) {
    for (const result of [undefined, 'quiet', 'encore', 'late'] as const) {
      const fair = { ...startFair(1, season), result }
      const host = place(fair.site)
      const scene = new T.Group(), b = new Block(scene)
      const signs: string[] = []
      b.sign = (text) => {
        signs.push(text)
        return new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial())
      }
      dressParade(b, fair)
      b.finish()
      expect(signs.some(s => s.includes(parades[season].title.toUpperCase()))).toBe(true)
      expect(signs.filter(s => s.includes('15'))).toHaveLength(result ? 0 : 2)
      expect(b.root.children.length).toBeLessThanOrEqual(4)
      const mat = new T.Matrix4()
      for (const m of b.root.children as T.InstancedMesh[]) {
        for (let n = 0; n < m.count; n++) {
          m.getMatrixAt(n, mat)
          expect(mat.elements.every(Number.isFinite)).toBe(true)
          const { x, y, z } = new T.Vector3().setFromMatrixPosition(mat)
          if (z < -55) {
            expect(result).toBeUndefined()
            if (Math.abs(x - fair.cross) < 6.9) expect(y).toBeGreaterThan(3.75)
          } else if (y < 2.8) expect(Math.abs(x - host.x)).toBeGreaterThan(2.2)
        }
      }
      b.release()
      expect(scene.children).toHaveLength(0)
    }
  }
})
