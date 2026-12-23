import * as T from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { box, tube, group } from './art'
import { staticMesh } from './festival/static-mesh'

const { cos, sin, PI } = Math
const bronze = 0xcb8443,
  iron = 0x26303a,
  gold = 0xf4ba5f
const gem = mergeVertices(new T.IcosahedronGeometry(1, 0).deleteAttribute('uv').deleteAttribute('normal'))
gem.computeVertexNormals()
const swatches = new Map<number, T.MeshStandardMaterial>()

// These little forms get baked directly into the room. Keeping the pot
// foliage, bulbs and food down to 20 faces apiece matters on the phone.
export function bud(parent: T.Object3D, c: number, x: number, y: number, z: number, w: number, h = w, d = w) {
  let material = swatches.get(c)
  if (!material) swatches.set(c, (material = new T.MeshStandardMaterial({ color: c })))
  const m = new T.Mesh(gem, material)
  m.position.set(x, y, z)
  m.scale.set(w, h, d)
  parent.add(m)
  return m
}

export function trailingPlant(g: T.Group, x: number, y: number, z: number, pot: number, blossom = 0) {
  const base = group(g, x, y, z)
  tube(base, pot, 0, -0.149, 0, 0.225, 0.307, 1.47)
  tube(base, bronze, 0, -0.03, 0, 0.344, 0.053)
  for (let j = 0; j < 11; j++) {
    const a = (j * PI * 2) / 11
    const sprig = group(base, 0.25 * sin(a), 0, 0.25 * cos(a))
    sprig.rotation.y = a
    const long = j % 3 === 1
    bud(sprig, j % 3 === 0 ? 0x96bc5b : 0x42734d, 0, 0.06, 0.114, 0.113, 0.069, 0.326).rotation.x = 0.174
    bud(sprig, j % 2 === 0 ? 0x75a351 : 0x26543d, 0, -0.152, 0.279, 0.117, 0.257, 0.081).rotation.x = -0.24
    if (long) {
      bud(sprig, 0x386846, 0.026, -0.482, 0.313, 0.096, 0.248, 0.076).rotation.z = 0.219
      bud(sprig, 0x7dad5b, -0.019, -0.699, 0.31, 0.114, 0.142, 0.064).rotation.z = -0.218
    }
    if (blossom && j % 2 === 1) bud(sprig, blossom, 0, 0.144, 0.159, 0.128, 0.121, 0.108)
  }
}

// Mount and light are baked into the building. Four balanced, pitched
// blades rotate as one indexed mesh, directly below the stationary motor.
export function ceilingFan(
  g: T.Group,
  parent: T.Object3D,
  id: number,
  z: number,
  y: number,
  ceiling: number,
  c: number,
) {
  tube(g, iron, 0, (ceiling + y) / 2, z, 0.046, ceiling - y)
  tube(g, bronze, 0, ceiling - 0.031, z, 0.232, 0.123, 0.72)
  tube(g, iron, 0, y + 0.079, z, 0.27, 0.225, 0.79)
  tube(g, gold, 0, y + 0.013, z, 0.287, 0.052)
  tube(g, bronze, 0, y - 0.084, z, 0.233, 0.087)
  tube(g, 0xffdda2, 0, y - 0.18, z, 0.129, 0.152, 1.536)
  const rotor = group(parent, 0, y - 0.044, z)
  rotor.name = 'ceiling-fan-' + id
  for (let j = 0; j < 4; j++) {
    const arm = group(rotor)
    arm.rotation.y = j * PI * 0.5 + 0.197
    box(arm, bronze, 0.346, 0, 0, 0.364, 0.048, 0.128)
    box(arm, c, 0.938, 0, 0, 1.237, 0.049, 0.291).rotation.x = 0.166
    box(arm, gold, 1.455, -0.013, 0, 0.036, 0.07, 0.292).rotation.x = 0.166
  }
  staticMesh(rotor)
  return rotor
}
export function turnFan(fan: T.Object3D | undefined, timeMs: number) {
  if (fan) fan.rotation.y = 0.47 + timeMs * 0.001087
}
