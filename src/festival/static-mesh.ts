import * as T from 'three'

// Bake simple painted scenery directly into its final vertex buffers. The
// city primitives share their source geometries. De-indexing each sphere
// into a separate temporary copy costs both load time and phone memory.
export function staticMesh(root: T.Group,
  painted?: (mesh:T.Mesh, colors:T.BufferAttribute, offset:number, count:number) => void
) {
  root.updateWorldMatrix(true, true)
  const inverse = root.matrixWorld.clone().invert(),
    local = new T.Matrix4()
  const normal = new T.Matrix3(),
    v = new T.Vector3()
  const parts: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[] = []
  let points = 0,
    indices = 0
  root.traverse((o) => {
    if (!(o instanceof T.Mesh) || o.material.transparent) return
    const g = o.geometry as T.BufferGeometry
    points += g.attributes.position.count
    indices += g.index?.count ?? g.attributes.position.count
    parts.push(o)
  })
  if (!points) return
  const p = new Float32Array(points * 3),
    n = new Float32Array(points * 3),
    c = new Float32Array(points * 3)
  const colors = new T.BufferAttribute(c, 3)
  const triangles = points < 65536 ? new Uint16Array(indices) : new Uint32Array(indices)
  let offset = 0,
    k = 0
  for (const o of parts) {
    const { position: pos, normal: norm } = o.geometry.attributes
    const index = o.geometry.index
    const color = o.material.color
    local.multiplyMatrices(inverse, o.matrixWorld)
    normal.getNormalMatrix(local)
    for (let i = 0; i < pos.count; i++) {
      const at = 3 * (i + offset)
      v.fromBufferAttribute(pos, i).applyMatrix4(local).toArray(p, at)
      if (norm) v.fromBufferAttribute(norm, i).applyNormalMatrix(normal).toArray(n, at)
      color.toArray(c, at)
    }
    const flipped = local.determinant() < 0
    const count = index?.count ?? pos.count
    for (let i = 0; i < count; i += 3) {
      const b = i + (flipped ? 2 : 1),
        d = i + (flipped ? 1 : 2)
      triangles[k++] = offset + (index ? index.getX(i) : i)
      triangles[k++] = offset + (index ? index.getX(b) : b)
      triangles[k++] = offset + (index ? index.getX(d) : d)
    }
    painted?.(o, colors, offset, pos.count)
    offset += pos.count
  }
  const mesh = new T.BufferGeometry()
  mesh.setAttribute('position', new T.BufferAttribute(p, 3))
  mesh.setAttribute('normal', new T.BufferAttribute(n, 3))
  mesh.setAttribute('color', colors)
  mesh.setIndex(new T.BufferAttribute(triangles, 1))
  root.clear()
  root.add(new T.Mesh(mesh, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })))
}
