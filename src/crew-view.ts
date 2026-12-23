import * as T from 'three'
import { sculpts } from './stylist-mesh'

const view = new T.Frustum(),
  projection = new T.Matrix4()

// A transformed sphere lies beyond this plane only if even its nearest edge
// is outside. Projecting the local axes also works for non-uniform body scales.
function beyond(plane: T.Plane, bone: T.Bone, radius: number) {
  const { x, y, z } = plane.normal,
    e = bone.matrixWorld.elements
  const d = x * e[12] + y * e[13] + z * e[14] + plane.constant
  if (d >= 0) return false
  const a = x * e[0] + y * e[1] + z * e[2],
    b = x * e[4] + y * e[5] + z * e[6],
    c = x * e[8] + y * e[9] + z * e[10]
  return d * d > radius * radius * (a * a + b * b + c * c)
}

// The large sphere used for whole actors deliberately includes outstretched
// arms. In a car the driver's camera is inside several of those spheres.
// Faces are a contiguous suffix on these six assets, even after wardrobe
// masking. Skip that suffix when it lies entirely outside this lens.
export function clipCrew(mesh: T.SkinnedMesh, name: string) {
  const g = mesh.geometry,
    sculpt = sculpts[name],
    bones = mesh.skeleton.bones
  if (
    !sculpt ||
    !g.index ||
    g.getAttribute('position').count !== sculpt.vertices ||
    !bones[6] ||
    bones[6].name !== 'head' ||
    bones.length !== 23 ||
    mesh.bindMode !== T.AttachedBindMode
  )
    return
  let version = -1,
    split = 0,
    restore: number | undefined
  mesh.onBeforeRender = (_renderer, _scene, camera, geometry) => {
    if (geometry !== g || !g.index || g.drawRange.start !== 0) return
    view.setFromProjectionMatrix(
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    for (const plane of view.planes) {
      // Tests measure influence radii of <22.5cm for the head and <50cm for
      // the body on every cast file. Allow for expressions and gripping hands.
      if (!beyond(plane, bones[6], 0.3) || !beyond(plane, bones[4], 0.3)) continue
      const index = g.index
      if (version !== index.version) {
        version = index.version
        let lo = 0,
          hi = Math.min(g.drawRange.count, index.count) / 3
        while (lo < hi) {
          const mid = (lo + hi) >>> 1
          if (index.getX(3 * mid) < sculpt.neck) lo = mid + 1
          else hi = mid
        }
        split = lo * 3
      }
      // A weighted blend stays outside if each of its influences does.
      let count = 0
      for (const bone of bones)
        if (!beyond(plane, bone, 0.69)) {
          count = split
          break
        }
      restore ??= g.drawRange.count
      g.drawRange.count = Math.min(restore, count)
      if (count === 0) return
    }
  }
  // The same skin may be drawn by the mirror and the forward camera in one frame.
  mesh.onAfterRender = () => {
    if (restore === undefined) return
    g.drawRange.count = restore
    restore = undefined
  }
}
