import * as T from 'three'
import { clamp, rideHandling, type Body } from '../shared/sim'
import { jointHeight } from '../shared/road'

type Attribute = T.BufferAttribute | T.InterleavedBufferAttribute
type Skin = { mesh: T.Mesh; original?: Attribute; paint?: Attribute }
type Frame = {
  wheels: { wheel: T.Object3D; height: number }[]
  skins: Skin[]
  key: number
}
const frames = new WeakMap<T.Group, Frame>()

// The procedural fleet and the original van expose the same four axle
// pivots. The van GLB arrives asynchronously, sometimes after the first
// damage snapshot. Wait for its real body before binding the skin.
function findFrame(g: T.Group) {
  const loaded = frames.get(g)
  if (loaded) return loaded
  if (!g.getObjectByName('Body')) return
  const result: Frame = { wheels: [], skins: [], key: 0 }
  g.traverse((o) => {
    if (/^Wheel[0-3]$/.test(o.name)) result.wheels.push({ wheel: o, height: o.position.y })
    if (o instanceof T.Mesh && ['Body', 'Driver', 'Passenger', 'Slider'].includes(o.name))
      result.skins.push({ mesh: o })
  })
  frames.set(g, result)
  return result
}

// A lamp and its matching painted panel share the same local fold.
// The return value is the remaining paint brightness at this point.
export function dentPanel(point: T.Vector3, id: number, dents: Body['dents']) {
  if (!dents) return 1
  const { x, y, z } = point
  const { halfWidth: width, halfLength: length } = rideHandling[id]
  const low = 1 - 0.6 * clamp((y - 1) / 0.65, 0, 1)
  const side = dents[x < 0 ? 3 : 1] * 0.01 * low * clamp((Math.abs(x) / width - 0.69) * 3.7, 0, 1)
  const end = dents[z < 0 ? 0 : 2] * 0.01 * low * clamp((Math.abs(z) / length - 0.68) * 3.4, 0, 1)
  if (!side && !end) return 1
  const fold = 0.82 + 0.18 * Math.cos(y * 17 + x * 3 - z * 4.7)
  const pressure = Math.max(end, side)
  point.set(
    x - Math.sign(x) * width * 0.145 * side * fold,
    y + pressure * (0.045 * Math.sin(y * 18 + x * 2.5) - 0.012),
    z - Math.sign(z) * length * 0.123 * end * fold,
  )
  return 1 - pressure * (0.35 + (1 - fold))
}

// Body meshes are baked in chassis coordinates, including the door skins.
// Rebuild from undamaged vertices only when a panel changes, never from
// the previous dent. This also makes repairs exact after a reconnect.
function bodywork(skin: Skin, id: number, dents: Body['dents']) {
  const { position, color } = skin.mesh.geometry.attributes
  const original = (skin.original ??= position.clone())
  const paint = color && (skin.paint ??= color.clone())
  const point = new T.Vector3()
  for (let n = 0; n < position.count; n++) {
    point.fromBufferAttribute(original, n)
    const abrasion = dentPanel(point, id, dents)
    position.setXYZ(n, point.x, point.y, point.z)
    if (paint) {
      color.setXYZ(n, paint.getX(n) * abrasion, paint.getY(n) * abrasion, paint.getZ(n) * abrasion)
    }
  }
  position.needsUpdate = true
  if (paint) color.needsUpdate = true
}

export function fitBody(g: T.Group, id: number, v: Body, heave: number, reduced: boolean) {
  const frame = findFrame(g)
  if (!frame) return
  const d = v.dents
  const key = d ? d[0] | (d[1] << 7) | (d[2] << 14) | (d[3] << 21) : 0
  if (frame.key !== key) {
    for (const skin of frame.skins) bodywork(skin, id, d)
    frame.key = key
  }

  // Invert the Y row of the chassis's YXZ rotation for each hub. The
  // springs compress under load but the tyres still meet the road. Their
  // spin and steering pivots stay independent of the body transform.
  const pitch = g.rotation.x,
    lean = g.rotation.z
  const upX = Math.cos(pitch) * Math.sin(lean)
  const upY = Math.cos(pitch) * Math.cos(lean)
  const upZ = -Math.sin(pitch)
  const s = Math.sin(g.rotation.y),
    c = Math.cos(g.rotation.y)
  for (const { wheel, height } of frame.wheels) {
    const { x, z } = wheel.position
    const road = reduced ? 0 : jointHeight(g.position.x + c * x + s * z, g.position.z - s * x + c * z)
    wheel.position.y = (height + road - heave - upX * x - upZ * z) / upY
  }
}
