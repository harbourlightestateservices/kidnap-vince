import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
type Obj = T.Object3D
export const ink = 0x162840,
  snow = 0xfff6da,
  gold = 0xffbc29,
  rust = 0xdf5541,
  teal = 0x239b92,
  pink = 0xff6381
const geo = new Map<string, T.BufferGeometry>(),
  mats = new Map<number, T.MeshStandardMaterial>()
export function group(o: Obj, x = 0, y = 0, z = 0) {
  let a = new T.Group()
  o.add(a)
  a.position.set(x, y, z)
  return a
}
function mesh(
  o: Obj,
  k: string,
  g: () => T.BufferGeometry,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  if (!geo.has(k)) geo.set(k, g())
  if (!mats.has(c)) mats.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.83 }))
  const a = new T.Mesh<T.BufferGeometry, T.MeshStandardMaterial | T.MeshBasicMaterial>(
    geo.get(k),
    mats.get(c),
  )
  a.position.set(x, y, z)
  a.scale.set(w, h, d)
  o.add(a)
  return a
}
export function box(
  o: Obj,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0,
) {
  return mesh(
    o,
    r ? 'round' : 'cube',
    () => (r ? new RoundedBoxGeometry(1, 1, 1, 2, 0.14) : new T.BoxGeometry()),
    c,
    x,
    y,
    z,
    w,
    h,
    d,
  )
}
export function ball(o: Obj, c: number, x: number, y: number, z: number, w: number, h = w, d = w) {
  return mesh(o, 'sphere', () => new T.SphereGeometry(1, 14, 9), c, x, y, z, w, h, d)
}
export function tube(o: Obj, c: number, x: number, y: number, z: number, r: number, h: number, q = 1) {
  return mesh(o, 'cyl' + q, () => new T.CylinderGeometry(q, 1, 1, 16), c, x, y, z, r, h, r)
}
export function ring(o: Obj, c: number, x: number, y: number, z: number, r: number, b: number) {
  return mesh(o, 'ring' + b / r, () => new T.TorusGeometry(1, b / r, 8, 24), c, x, y, z, r, r, r)
}
export function line(o: Obj, c: number, a: number[], b: number[], r: number) {
  let s = new T.Vector3(...a),
    e = new T.Vector3(...b),
    m = s.clone().lerp(e, 0.5)
  const l = tube(o, c, m.x, m.y, m.z, r, s.distanceTo(e))
  l.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), e.sub(s).normalize())
  return l
}
// A shared soft falloff works on software WebGL, including with the shadow map disabled.
const stamp = new T.PlaneGeometry(2, 2)
let falloff: T.DataTexture | undefined
export function softMask() {
  if (!falloff) {
    const size = 64,
      pixels = new Uint8Array(size * size * 4)
    for (let i = 0; i < size * size; i++) {
      const x = ((i % size) + 0.5) / 32 - 1,
        y = (Math.floor(i / size) + 0.5) / 32 - 1
      pixels.fill(255, i * 4, i * 4 + 3)
      pixels[i * 4 + 3] = Math.round(255 * Math.max(0, 1 - x * x - y * y) ** 2)
    }
    falloff = new T.DataTexture(pixels, size, size)
    falloff.magFilter = falloff.minFilter = T.LinearFilter
    falloff.needsUpdate = true
  }
  return falloff
}
const patches = new Map<string, T.MeshBasicMaterial>()
// These resources are reused by the actors, venues, cars and streets.
export function sharedArt() {
  return new Set<unknown>([stamp,falloff,...geo.values(),...mats.values(),...patches.values()])
}
function tint(c: number, opacity: number) {
  const key = c + '/' + opacity
  if (!patches.has(key))
    patches.set(
      key,
      new T.MeshBasicMaterial({ map: softMask(), color: c, transparent: true, opacity, depthWrite: false }),
    )
  return patches.get(key)!
}
export function shade(o: Obj, x: number, z: number, w = 0.41, d = 0.24, y = 0.01) {
  const m = new T.Mesh(stamp, tint(0x121924, 0.52))
  m.position.set(x, y, z)
  m.scale.set(w * 1.32, d * 1.32, 1)
  m.rotation.x = -Math.PI / 2
  o.add(m)
  return m
}
// Flat shadows and light pools on the same material cost one draw per batch.
export function pools(o: Obj, c: number, opacity: number, spots: number[][]) {
  const layer = new T.InstancedMesh(stamp, tint(c, opacity), spots.length)
  const frame = new T.Object3D()
  spots.forEach(([x, y, z, w, d, angle = 0], i) => {
    frame.position.set(x, y, z)
    frame.scale.set(w, d, 1)
    frame.rotation.set(-Math.PI / 2, 0, angle)
    frame.updateMatrix()
    layer.setMatrixAt(i, frame.matrix)
  })
  o.add(layer)
  return layer
}
export function batch(o: T.Group) {
  const gs: T.BufferGeometry[] = []
  o.updateWorldMatrix(true, true)
  const inverse = o.matrixWorld.clone().invert()
  const transform = new T.Matrix4()
  o.traverse((obj) => {
    if (!(obj instanceof T.Mesh) || obj.material.transparent) return
    const g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone()
    g.applyMatrix4(transform.multiplyMatrices(inverse, obj.matrixWorld))
    g.deleteAttribute('uv')
    const count = g.attributes.position.count,
      colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) obj.material.color.toArray(colors, i * 3)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    gs.push(g)
  })
  if (!gs.length) return
  let g = mergeGeometries(gs)
  o.clear()
  o.add(new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })))
  gs.forEach((a) => a.dispose())
}
export function harbor(g: T.Group, scene = 0, season = 0) {
  const cold = season === 2,
    land = cold ? 0xe5f2fa : season === 1 ? 0xc57739 : season === 3 ? 0x83bd65 : 0x558c70
  box(g, 0x257e99, 0, -0.31, -6, 90, 0.16, 35)
  for (let i = 0; i < 85; i++)
    box(
      g,
      i % 2 ? 0x6ac1ce : 0x389caf,
      ((i * 11.61) % 28) - 14,
      -0.216,
      -2.1 - i * 0.132,
      0.27 + (i % 6) * 0.31,
      0.014,
      0.068,
    )
  for (let j = 0; j < 22; j++) {
    const y = Math.cos(j * 0.87) * 0.81 + 1.51
    ball(g, 0x577f84, j * 2 - 20, y - 2, -20, 3.8, 3.2, 3)
    ball(g, land, j * 2 - 20, y - 0.94, -18, 3.4, 2.28, 2.5)
  }
  const paints = [0xe45838, 0x41a69c, 0xffbd38, 0xf08468, 0x4995be, 0xd65052]
  for (let k = -9; k < 11; k++) {
    const x = k * 2.05,
      y = 0.77 + ((k * k) % 5) * 0.14,
      h = group(g, x, y - 1, -14 + Math.sin(k) * 0.9)
    box(h, paints[(k + 12) % 6], 0, 1, 0, 1.87, 2, 2)
    for (let a of [-1, 1]) {
      box(h, cold ? snow : ink, a * 0.51, 2.24, 0, 1.26, 0.138, 2.35).rotation.z = -a * 0.53
      for (const z of [0.54, 1.51]) {
        box(h, snow, a * 0.492, z, 1.011, 0.54, 0.65, 0.04)
        box(h, 0x274464, a * 0.492, z, 1.037, 0.409, 0.521, 0.02)
        box(h, snow, a * 0.492, z, 1.05, 0.049, 0.54, 0.021)
      }
    }
    box(h, ink, 0.58, 2.45, -0.48, 0.22, 0.852, 0.24)
  }
  for (let i = 0; i < 10; i++) {
    const x = i * 3.127 - 14.5,
      z = -7.3 - (i % 3) * 0.65
    if (i % 3 === 0) {
      const boat = group(g, x, -0.19, z)
      box(boat, rust, 0, 0.15, 0, 1.95, 0.37, 0.75, 1)
      box(boat, snow, 0, 0.42, 0, 1.06, 0.37, 0.65)
      tube(boat, ink, 0, 1, 0, 0.045, 2)
      box(boat, gold, 0.26, 1.7, 0, 0.55, 0.26, 0.031)
    }
  }
  const tower = group(g, 5.64, -0.23, -8.84)
  ball(tower, 0x566d79, 0, 0.017, 0, 2.72, 0.62, 1.41)
  for (let j = 0; j < 5; j++)
    tube(tower, j % 2 ? rust : snow, 0, 0.764 + j * 0.77, 0, 0.724 - j * 0.064, 0.786, 0.92)
  tube(tower, ink, 0, 4.28, 0, 0.74, 0.19)
  tube(tower, 0xffdf8a, 0, 4.688, 0, 0.424, 0.65)
  for (let a = 0; a < 6.28; a += Math.PI / 3)
    tube(tower, ink, 0.434 * Math.cos(a), 4.684, 0.434 * Math.sin(a), 0.045, 0.68)
  tube(tower, rust, 0, 5.23, 0, 0.71, 0.52, 0.04)
  tube(tower, ink, 0, 5.65, 0, 0.034, 0.53)
  for (let j = 0; j < 24; j++)
    box(
      g,
      cold ? 0xd2e6ed : [0xb4825d, 0xc79872, 0xb57e56][j % 3],
      0,
      -0.11,
      j * 0.48 - 2.65,
      28,
      0.215,
      0.472,
    )
  for (let x = -12; x <= 12; x += 2) {
    tube(g, 0x74503d, x, 0.28, -2.48, 0.11, 1.14)
    tube(g, snow, x, 0.777, -2.48, 0.118, 0.079)
    for (let j = 0; j < 5; j++)
      line(
        g,
        0xdfb474,
        [x + j * 0.4, 0.62 - 0.185 * Math.sin((j * Math.PI) / 5), -2.48],
        [x + 0.4 + j * 0.4, 0.62 - 0.185 * Math.sin(((j + 1) * Math.PI) / 5), -2.48],
        0.022,
      )
    if (x === -4 || x === 4) {
      ring(g, rust, x, 0.494, -2.26, 0.306, 0.082)
      for (let v of [-1, 1]) box(g, snow, x + 0.295 * v, 0.49, -2.259, 0.169, 0.132, 0.17)
    }
  }
  for (let a = -3; a <= 3; a++) {
    const x = 3.3 * a + 1.32
    for (let i = -1; i <= 1; i++)
      ball(
        g,
        0xffffff,
        x + i * 0.864,
        4.19 + ((a * a) % 3) * 0.97,
        -12.3,
        1.15,
        0.412 + (1 - Math.abs(i)) * 0.44,
        0.733,
      )
  }
  for (let x = -8; x < 9; x += 0.54) {
    const yy = (x: number) => 3.34 + 0.04 * (x - 1) ** 2
    line(g, ink, [x, yy(x), -2.5], [x + 0.54, yy(x + 0.54), -2.5], 0.013)
    tube(g, paints[Math.abs(Math.round(x * 2)) % 6], x + 0.27, yy(x + 0.27) - 0.18, -2.5, 0.013, 0.375, 16)
  }
  if (scene === 2) {
    tube(g, 0xa44636, 0, 2.576, -1.952, 2.41, 0.931, 0.044)
    tube(g, snow, 0, 2.099, -1.952, 2.34, 0.128)
    for (let x of [-1.83, 1.83]) {
      tube(g, snow, x, 1.022, -1.383, 0.087, 2.109)
      ring(g, gold, x, 1.923, -1.382, 0.235, 0.028)
    }
  }
  if (scene === 3) {
    for (let x of [-2.16, 2.16]) {
      for (let k = 0; k < 3; k++) tube(g, land, x, 1.047 + 0.534 * k, -1.825, 0.846 - 0.137 * k, 1.283, 0.036)
      box(g, 0xa34b29, x * 0.762, 0.78, -0.895, 1.573, 0.144, 0.897)
      for (let d of [-1, 1])
        box(g, 0x673d32, x * 0.762 + d * 0.41, 0.387, -0.867, 0.149, 0.765, 0.721).rotation.z = -d * 0.252
    }
  }
  if (scene === 4) {
    box(g, 0xb9e3f9, 0, 0.001, 0, 16, 0.019, 6)
    box(g, snow, 0, 0.513, -1.751, 11, 1.017, 0.105)
    box(g, rust, 0, 1.077, -1.751, 11, 0.131, 0.113)
    for (let x of [-2.53, 2.53]) {
      for (let d of [-1, 1]) tube(g, rust, x + d * 0.821, 0.608, -0.754, 0.044, 1.218)
      box(g, rust, x, 1.23, -0.754, 1.754, 0.088, 0.079)
    }
  }
  if (season !== 0)
    for (let j = -6; j <= 6; j++) {
      tube(g, 0x754634, j * 1.38, 0.581, -3.722, 0.109, 1.45)
      ball(
        g,
        season === 2 ? snow : season === 3 ? 0xf6a7b5 : land,
        j * 1.38,
        1.286 + ((j * j) % 3) * 0.17,
        -3.731,
        0.576,
        0.704,
        0.596,
      )
    }
  if (scene === 1)
    for (let x of [-4, 4]) {
      box(g, x < 0 ? rust : teal, x, 1.54, -1.82, 3, 3, 2)
      box(g, ink, x, 1.38, -0.77, 2.51, 2, 0.08)
      for (let i = 0; i < 10; i++)
        box(g, i % 2 ? rust : snow, x - 1.35 + i * 0.3, 2.56, -0.45, 0.301, 0.175, 0.92).rotation.x = 0.27
    }
  batch(g)
}
// Both the walk-in scene and the morning photograph use this room in metres.
export function bedroom(g: T.Group) {
  const room = group(g),
    oak = 0x714737,
    dark = 0x483638,
    linen = 0xf3e5cd,
    duvet = 0x456780
  for (let j = 0; j < 27; j++) {
    const z = -23.63 + j * 0.72
    box(room, [0x8d6252, 0x967466, 0x886251, 0x9e7560][j % 4], 0, 0.177, z, 19.9, 0.089, 0.707)
    for (let x = -8 + (j % 3) * 1.38; x < 10; x += 4.53) box(room, 0x574440, x, 0.222, z, 0.016, 0.004, 0.702)
  }
  box(room, 0x344859, 0, 2.6, -6.04, 20, 5.21, 0.14)
  for (const y of [0.41, 1.18, 4.84]) box(room, 0xabc1bc, 0, y, -6.16, 20, 0.11, 0.16)
  for (let j = -12; j <= 12; j++) box(room, 0x4d6571, j * 0.77, 0.823, -6.15, 0.034, 0.65, 0.051)
  for (const d of [-1, 1]) {
    const x = d * 4.54
    box(room, 0xceb79d, x, 2.615, -6.184, 2.48, 2.65, 0.09)
    box(room, 0x839eaf, x, 2.615, -6.24, 2.25, 2.43, 0.06)
    for (const v of [-1, 1]) {
      box(room, 0x686b85, x + v * 1.031, 2.51, -6.39, 0.56, 2.96, 0.19, 1)
      box(room, 0x929095, x + v * 0.91, 2.5, -6.487, 0.075, 2.89, 0.06)
    }
    box(room, linen, x, 2.63, -6.298, 0.058, 2.44, 0.065)
    box(room, linen, x, 2.63, -6.298, 2.32, 0.06, 0.065)
    box(room, oak, x, 1.271, -6.34, 2.55, 0.099, 0.43)
  }
  // A framed seascape, inset headboard, folded sheet, bedside drawers.
  box(room, oak, 0, 3.039, -6.155, 3.14, 1.547, 0.145)
  box(room, linen, 0, 3.039, -6.243, 2.97, 1.4, 0.065)
  box(room, 0x86b0ba, 0, 3.039, -6.294, 2.65, 1.12, 0.047)
  ball(room, 0xffd594, -0.47, 3.173, -6.331, 0.209, 0.209, 0.023)
  box(room, 0x486e78, 0, 2.76, -6.349, 2.65, 0.55, 0.023)
  for (let i = 0; i < 5; i++)
    box(room, 0xd2c3aa, -0.53 + Math.cos(i) * 0.083, 2.96 - i * 0.073, -6.367, 0.37 - i * 0.046, 0.025, 0.014)
  box(room, dark, 0, 0.533, -9.62, 3.67, 0.66, 3.22)
  box(room, linen, 0, 0.846, -9.62, 3.74, 0.36, 3.25, 1)
  box(room, duvet, 0, 1.067, -10.12, 3.79, 0.273, 2.27, 1)
  box(room, 0x91adba, 0, 1.196, -9.193, 3.788, 0.123, 0.34, 1)
  for (let j = -5; j <= 5; j++) box(room, 0x58778b, j * 0.327, 1.204, -10.29, 0.012, 0.007, 1.72)
  box(room, oak, 0, 1.071, -7.88, 3.96, 1.72, 0.133)
  box(room, dark, 0, 1.415, -7.97, 3.56, 0.791, 0.066, 1)
  box(room, 0x678089, 0, 0.233, -12.7, 5.6, 0.024, 2.72)
  for (const d of [-1, 1]) {
    box(room, linen, 0, 0.248, -12.7 + d * 1.2, 5.31, 0.008, 0.041)
    box(room, linen, d * 2.631, 0.248, -12.7, 0.04, 0.008, 2.43)
    box(room, linen, d * 0.879, 1.09, -8.66, 1.42, 0.298, 0.78, 1)
    const x = d * 2.51
    box(room, oak, x, 0.57, -8.49, 0.946, 0.783, 0.926)
    box(room, dark, x, 0.971, -8.49, 1.034, 0.08, 1.01)
    for (const y of [0.441, 0.739]) {
      box(room, 0x996552, x, y, -8.962, 0.807, 0.264, 0.048)
      ball(room, 0xcfa966, x, y, -9.012, 0.051, 0.05, 0.036)
    }
    tube(room, 0x6f5548, x, 1.403, -8.49, 0.051, 0.758)
    tube(room, 0x9d734a, x, 1.049, -8.49, 0.209, 0.07, 0.82)
    tube(room, 0xe3a55e, x, 1.79, -8.49, 0.365, 0.576, 0.63)
    tube(room, 0xffdf9e, x, 1.515, -8.49, 0.371, 0.036)
    tube(room, 0xf8dcaa, x, 2.086, -8.49, 0.236, 0.036)
  }
  ball(room, 0xc98f72, 0.836, 1.353, -8.87, 0.253, 0.224, 0.241)
  ball(room, 0x473332, 0.848, 1.432, -8.781, 0.27, 0.185, 0.241)
  ball(room, duvet, 0.831, 1.217, -9.86, 0.5, 0.312, 0.976)
  for (const d of [-1, 1])
    line(room, dark, [0.831 + d * 0.055, 1.367, -9.09], [0.831 + d * 0.133, 1.376, -9.071], 0.011)
  box(room, oak, -2.995, 0.647, -14.492, 1.634, 0.248, 0.986)
  ball(room, linen, -3, 0.896, -14.492, 0.708, 0.181, 0.423)
  ball(room, 0xe0ad85, -2.6, 1.149, -14.46, 0.162, 0.155, 0.169)
  for (const d of [-1, 1]) {
    const z = -14.492 + d * 0.491
    for (let x = -3.76; x < -2.19; x += 0.15) box(room, linen, x, 0.942, z, 0.049, 0.83, 0.056)
    for (const y of [0.632, 1.359]) box(room, 0xc79d6c, -3, y, z, 1.713, 0.085, 0.088)
    const end = -3 + d * 0.803
    box(room, linen, end, 0.58, -14.49, 0.082, 0.38, 1.019)
    box(room, 0xc79d6c, end, 1.359, -14.49, 0.082, 0.085, 1.019)
    for (let j = -2; j <= 2; j++) box(room, linen, end, 1.04, -14.49 + j * 0.17, 0.044, 0.6, 0.043)
    for (const x of [-3.8, -2.2]) box(room, oak, x, 0.802, z, 0.083, 1.179, 0.09)
  }
  batch(room)
  const quilt = group(g, -3.173, 1.119, -14.49)
  quilt.name = 'nursery-quilt'
  ball(quilt, 0x659f93, 0, 0, 0, 0.418, 0.182, 0.362)
  ball(quilt, 0xb7dbbd, 0.212, 0.016, 0, 0.117, 0.173, 0.329)
  batch(quilt)
  pools(g, 0x231a2a, 0.64, [
    [0, 0.229, -9.93, 3.11, 2.72],
    [-3, 0.229, -14.49, 1.55, 1.02],
  ])
  pools(g, 0xffba70, 0.44, [
    [-2.6, 0.255, -9.851, 2.69, 3.61],
    [2.61, 0.255, -9.851, 2.69, 3.61],
  ])
  pools(g, 0x95c8ff, 0.25, [[-3, 0.259, -13.66, 2.87, 3.88, -0.44]])
}
export function wedding(g: T.Group) {
  const a = group(g)
  // Continue past the nearest bench so the portrait lens sees a full aisle.
  box(a, 0x809466, 0, -0.111, 17, 46, 0.21, 46)
  box(a, 0xe7d2ad, 0, -.001, 19.51, 2.17, .006,32)
  for(const d of [-1,1])box(a,0xb16d5c,d*.993,.003,19.51,.036,.003,32)
  for(let j=0;j<62;j++){
    const x=Math.sin(j*33.2)*1.52, z=2.1+j*.227
    box(a,j%3===0?0xef986e:0xfff1df,x,z<3.5?.013:.006,z,.063,.008,.098).rotation.y=j*2.9
  }
  box(a, 0x40889b, 0, -0.29, -18, 89, 0.3, 28)
  box(a, 0xb58d68, 0, -0.011, 0.872, 6.12, 0.02, 5.32)
  for (let i = 0; i < 18; i++)
    box(a, i % 3 ? 0xd7b894 : 0xc9a888, 0, 0.001, -1.645 + i * 0.291, 6.12, 0.01, 0.284)
  for (let j = -16; j <= 16; j++) {
    const h = 0.82 + 0.44 * Math.sin(j * 0.81) + 0.34 * Math.cos(j * 0.572)
    ball(a, 0x507268, j * 1.6, h - 1.25, -19 + Math.cos(j), 2.94, 1.69, 2.89)
    const x = j * 1.13,
      z = -15 + Math.cos(j * 0.78)
    box(a, [0x905b48, 0xc89858, 0x718483, 0xa65e56][Math.abs(j) % 4], x, h * 0.44, z, 0.976, h, 0.91)
    box(a, 0x354853, x, h, z, 1.03, 0.148, 1.03)
    for (const s of [-1, 1]) box(a, snow, x + s * 0.197, h * 0.6, z + 0.475, 0.146, 0.21, 0.028)
  }
  for (let i = 0; i < 48; i++)
    box(a, 0xb5d5d3, Math.sin(i * 32) * 15, -0.131, -6.6 - (i % 14) * 0.55, 0.29 + (i % 6) * 0.3, 0.01, 0.038)
  for (const d of [-1, 1]) {
    const x = d * 2.26
    for (const dz of [0, -0.204]) tube(a, 0x9a784c, x, 1.126, -1 + dz, 0.042, 2.271)
    box(a, snow, x, 0.394, -1, 0.395, 0.783, 0.409)
    for (let j = 0; j < 6; j++) {
      const z = 1.38 + j * 0.974
      box(a, 0xd7d4bc, d * 3.31, 0.455, z, 2.46, 0.119, 0.466)
      box(a, snow, d * 3.31, 0.842, z + 0.202, 2.46, 0.283, 0.09)
      for (const k of [-1, 1]) box(a, snow, d * 3.31 + k * 0.963, 0.49, z + 0.096, 0.081, 0.985, 0.207)
    }
    for (let j = 0; j < 18; j++) {
      const z = -5.39 + 0.18 * Math.sin(j * 4.69)
      const x = d * (2.64 + j * 0.391)
      ball(a, j % 2 ? 0x4a6c4c : 0x628454, x, 0.238, z, 0.585, 0.47 + Math.sin(j) * 0.133, 0.397)
    }
  }
  // A timber hoop with asymmetric banks of flowers, foliage and seed heads.
  for (let i = 0; i < 56; i++) {
    const point = (t: number) => [
      2.26 * Math.cos((t * Math.PI) / 56),
      2.23 + 0.94 * Math.sin((t * Math.PI) / 56),
      -1,
    ]
    const [x, y, z] = point(i)
    line(a, 0x9f8051, point(i), point(i + 1), 0.041)
    if (i > 17 && i < 33 && i % 4) continue
    for (let j = 0; j < 3; j++) {
      const dx = Math.cos(12.3 * i + j * 2),
        dy = Math.sin(21.7 * i + j * 2)
      ball(
        a,
        [0x41694f, 0x63806a, 0x88a379][j],
        x + dx * 0.089,
        y + dy * 0.109,
        z + 0.015,
        0.075,
        0.196,
        0.065,
      ).rotation.z = dx * 1.53
    }
    if (i % 3 !== 1)
      ball(
        a,
        [0xf5d6c3, 0xfff1d8, 0xcc7965, 0xf4e6d3][i % 4],
        x + 0.088 * Math.cos(i),
        y + 0.055 * Math.sin(i * 1.28),
        z + 0.12,
        0.097,
        0.102,
        0.083,
      )
  }
  for (const x of [-2.26, 2.26])
    for (let j = 0; j < 15; j++) {
      const xx = x + 0.18 * Math.sin(j * 1.55)
      const y = 0.68 + j * 0.089
      ball(a, j % 2 ? 0x4e755a : 0x839871, xx, y, -0.936, 0.076, 0.149, 0.093).rotation.z = 0.88 * Math.cos(j)
      if (j % 4 === 0) ball(a, snow, xx, y, -0.805, 0.092)
    }
  batch(a)
  pools(g, 0x553e2c, 0.32, [
    [-2.29, 0.009, -0.95, 0.7, 0.49],
    [2.29, 0.009, -0.95, 0.7, 0.49],
    [0, 0.008, -0.41, 3.4, 0.89],
  ])
}
export function bull(g: Obj) {
  const a = group(g)
  ball(a, 0x9a5936, 0, 0.826, 0, 0.514, 0.425, 0.766)
  ball(a, 0x794129, 0, 1.001, 0.603, 0.403, 0.375, 0.411)
  ball(a, 0xedb679, 0, 0.833, 0.943, 0.363, 0.201, 0.142)
  for (let d of [-1, 1]) {
    ball(a, ink, 0.118 * d, 0.832, 1.075, 0.036)
    ball(a, snow, d * 0.155, 1.114, 0.965, 0.091)
    ball(a, ink, d * 0.155, 1.11, 1.035, 0.045)
    line(a, snow, [d * 0.271, 1.207, 0.621], [d * 0.6, 1.393, 0.587], 0.075)
    line(a, snow, [d * 0.6, 1.393, 0.587], [d * 0.678, 1.592, 0.568], 0.048)
  }
  ring(a, gold, 0, 0.739, 1.087, 0.077, 0.017)
  box(a, 0x4e2d24, 0, 1.14, -0.084, 0.802, 0.183, 0.623, 1)
  return a
}
