import * as T from 'three'
import { sharedArt } from './art'
import { streetPaint } from './town'

/** Buildings, pavement sections, road markings and front/back sign textures
 * belong to a season. Box primitives and the road finish span multiple rooms. */
export function releaseStreets(root: T.Group) {
  if (!root.children.length) return
  const retained = sharedArt()
  for (const paint of streetPaint()) {
    retained.add(paint)
    retained.add(paint.map)
  }
  const dispose = (item: { dispose(): void } | null | undefined) => {
    if (!item || retained.has(item)) return
    retained.add(item)
    item.dispose()
  }
  root.traverse((child) => {
    if (child instanceof T.InstancedMesh) dispose(child)
    if (!(child instanceof T.Mesh || child instanceof T.Line || child instanceof T.Points)) return
    dispose(child.geometry)
    const materials: T.Material[] = Array.isArray(child.material) ? child.material : [child.material]
    for (const mat of materials) {
      if (retained.has(mat)) continue
      if ('map' in mat && mat.map instanceof T.Texture) dispose(mat.map)
      dispose(mat)
    }
  })
  root.clear()
}
