import * as T from 'three'
import { staticMesh } from './static-mesh'
type Ctx = CanvasRenderingContext2D
type Disposable = { dispose(): void }

// Keep shared art primitives and character geometry alive. Only the
// merged batches, generated paintings, and event-specific meshes belong here.
export class ModelKit {
  owned = new Set<Disposable>()
  keep<T extends Disposable>(item: T) {
    this.owned.add(item)
    return item
  }
  pack(g: T.Group) {
    staticMesh(g)
    const m = g.children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
    if (m) {
      this.keep(m.geometry)
      this.keep(m.material)
    }
    return g
  }
  mesh<G extends T.BufferGeometry, M extends T.Material>(root: T.Object3D, geometry: G, material: M) {
    const m = new T.Mesh(this.keep(geometry), this.keep(material))
    root.add(m)
    return m
  }
  paint(w: number, h: number, draw: (c: Ctx) => void) {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    draw(canvas.getContext('2d')!)
    const tex = this.keep(new T.CanvasTexture(canvas))
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 4
    return tex
  }
  decal(root: T.Object3D, tex: T.Texture, r: number, y: number) {
    const m = this.mesh(
      root,
      new T.PlaneGeometry(r * 2, r * 2),
      new T.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    )
    m.rotation.x = -Math.PI / 2
    m.position.y = y
    return m
  }
  hoop(root: T.Object3D, r: number, y: number, width: number, color: number, opacity = 1) {
    const m = this.mesh(
      root,
      new T.RingGeometry(r - width, r, 96),
      new T.MeshBasicMaterial({
        color,
        transparent: opacity < 1,
        opacity,
        depthWrite: opacity === 1,
        side: T.DoubleSide,
      }),
    )
    m.rotation.x = -Math.PI / 2
    m.position.y = y
    return m
  }
  dispose() {
    this.owned.forEach((resource) => resource.dispose())
    this.owned.clear()
  }
}
