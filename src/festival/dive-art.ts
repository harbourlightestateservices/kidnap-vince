import * as T from 'three'
import { ball, batch, box, group, line, ring, tube } from '../art'
import { tau } from '../../shared/festival/dive-course'
import type { FlightPose } from './dive-flight'

export const cream = 0xfff1cc,
  white = 0xfffced,
  ink = 0x12293c,
  navy = 0x174665
export const red = 0xef4f3a,
  orange = 0xff8b26,
  gold = 0xffc32f,
  sea = 0x029485,
  mint = 0x50f1bf
export const steel = 0x91adba,
  glass = 0x183c53
export const tile = [0xf16b4d, 0xfcad49, 0x53c2ac, 0xeb795a, 0x608ebe, 0xffda79]
const { sin, cos, PI } = Math
type Part = T.Object3D
// Mark private batches explicitly. The skinned characters, their personal
// accessories and shared primitives belong to Stage, not to this activity.
export function own(mesh: T.Mesh) {
  mesh.userData.diveOwned = true
  return mesh
}
export function bake(g: T.Group) {
  batch(g)
  if (g.children[0] instanceof T.Mesh) own(g.children[0])
  return g
}
export function release(g: Part) {
  g.traverse((o) => {
    if (o instanceof T.SkinnedMesh) o.skeleton.dispose()
    if (o instanceof T.Mesh && o.userData.diveOwned) {
      o.geometry.dispose()
      const materials = Array.isArray(o.material) ? o.material : [o.material]
      for (const m of materials) {
        m.map?.dispose()
        m.dispose()
      }
    }
  })
  g.removeFromParent()
  g.clear()
}
function propeller(root: T.Group, x: number, y: number, z: number) {
  const p = group(root, x, y, z)
  for (let i = 0; i < 3; i++) {
    const blade = group(p)
    blade.rotation.z = (tau * i) / 3
    ball(blade, ink, 0, 0.742, 0, 0.112, 0.811, 0.052).rotation.y = 0.218
    box(blade, gold, 0, 1.388, 0.016, 0.152, 0.156, 0.083).rotation.y = 0.218
  }
  ball(p, cream, 0, 0, -0.021, 0.22, 0.22, 0.257)
  return bake(p)
}
function along(o: Part, c: number, x: number, y: number, z: number, r: number, length: number, taper = 1) {
  const cyl = tube(o, c, x, y, z, r, length, taper)
  cyl.rotation.x = PI / 2
  return cyl
}
function decal(o: Part, text: string, w: number, h: number) {
  const cv = document.createElement('canvas')
  cv.width = 768
  cv.height = 136
  const c = cv.getContext('2d')!
  c.font = '900 124px "Barlow Condensed",sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = '#fff5d7'
  c.fillText(text, 384, 64, 737)
  const texture = new T.CanvasTexture(cv)
  texture.colorSpace = T.SRGBColorSpace
  const plate = own(
    new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    ),
  )
  o.add(plate)
  return plate
}
function aisle(g: T.Group) {
  box(g, navy, 0, -0.113, -3.493, 4.173, 0.221, 7.17)
  box(g, 0x335066, 0, 0.036, -3.471, 3.974, 0.068, 6.873)
  for (let j = 0; j < 15; j++) {
    const z = -j * 0.439 - 0.149
    box(g, 0x203c4e, 0, 0.074, z, 3.913, 0.013, 0.037)
    for (const x of [-1.73, -0.407, 0.407, 1.73]) box(g, steel, x, 0.084, z, 0.047, 0.025, 0.048)
  }
  for (const d of [-1, 1]) {
    box(g, gold, d * 1.634, 0.085, -3.263, 0.072, 0.018, 6.521)
    box(g, 0x617b84, d * 1.967, 1.32, -3.39, 0.17, 2.72, 6.862)
    box(g, navy, d * 2.031, 1.3, -3.391, 0.225, 2.887, 6.867)
    box(g, red, d * 2.153, 1.049, -3.42, 0.051, 0.384, 6.761)
    for (let j = 0; j < 5; j++) {
      const z = -1.426 * j - 0.27
      box(g, steel, d * 1.892, 1.362, z, 0.111, 2.657, 0.091)
      box(g, 0x8ca3a7, d * 1.643, 2.421, z, 0.102, 0.907, 0.116).rotation.z = d * 0.817
      box(g, ink, d * 1.816, 1.604, z - 0.542, 0.123, 0.812, 0.768, 1)
      box(g, 0x79c3d5, d * 1.749, 1.604, z - 0.542, 0.107, 0.675, 0.627, 1)
      box(g, 0x9de1e4, d * 1.681, 1.701, z - 0.598, 0.028, 0.061, 0.397)
      box(g, cream, d * 2.176, 1.657, z - 0.572, 0.079, 0.821, 0.87, 1)
      box(g, glass, d * 2.233, 1.657, z - 0.572, 0.059, 0.692, 0.779, 1)
      box(g, steel, d * 2.274, 1.813, z - 0.572, 0.015, 0.061, 0.712)
    }
    box(g, cream, d * 1.787, 0.372, -4.264, 0.341, 0.508, 4.762, 1)
    box(g, red, d * 1.646, 0.691, -4.23, 0.387, 0.201, 4.783, 1)
    line(g, gold, [d * 1.588, 2.334, -0.23], [d * 1.588, 2.334, -6.81], 0.053)
    box(g, cream, d * 1.982, 1.405, 0.044, 0.328, 2.87, 0.289, 1)
    box(g, red, d * 1.98, 1.419, 0.198, 0.191, 2.67, 0.037)
    for (let k = 0; k < 9; k++) ball(g, ink, d * 1.981, 0.272 + k * 0.283, 0.226, 0.034)
    box(g, cream, d * 1.609, 2.613, 0.051, 0.288, 1.097, 0.291, 1).rotation.z = d * 0.794
    box(g, 0xffea91, d * 1.668, 2.48, 0.191, 0.137, 0.586, 0.049).rotation.z = d * 0.791
  }
  box(g, cream, 0, 2.933, -3.389, 3.147, 0.251, 6.97, 1)
  box(g, navy, 0, 2.919, 0.186, 2.302, 0.349, 0.087, 1)
  for (const side of [-1, 1]) ball(g, gold, side * 1.032, 2.925, 0.249, 0.043)
  box(g, ink, 0, 2.817, -3.455, 1.44, 0.143, 6.862)
  for (let j = 0; j < 7; j++) box(g, 0xffe2a0, 0, 2.734, -0.456 - j, 0.72, 0.079, 0.143)
  box(g, navy, 0, 1.357, -6.782, 4.066, 2.902, 0.241)
  box(g, ink, 0, 1.214, -6.612, 1.622, 2.366, 0.213, 1)
  box(g, 0x547889, 0, 1.147, -6.486, 1.414, 2.124, 0.158, 1)
  box(g, skyBlue, 0, 1.534, -6.394, 0.917, 0.417, 0.042, 1)
  box(g, gold, 0.472, 1.093, -6.328, 0.263, 0.053, 0.075)
}
const skyBlue = 0x78c8e4
function fuselage(g: T.Group) {
  aisle(g)
  ball(g, cream, 0, 1.322, -7.914, 2.179, 1.694, 1.299)
  ball(g, navy, 0, 1.856, -8.161, 2.114, 0.866, 1.144)
  ball(g, red, 0, 0.923, -8.176, 1.99, 0.724, 1.217)
  box(g, navy, 0, 2.895, -2.822, 5.091, 0.344, 2.46, 1)
  box(g, red, 0, 3.197, -2.698, 3.494, 0.181, 1.094, 1)
  for (const d of [-1, 1]) {
    const wing = group(g, d * 2.033, 2.691, -2.893)
    wing.rotation.z = d * 0.046
    box(wing, cream, d * 4.323, 0, 0, 8.791, 0.369, 2.287, 1)
    box(wing, navy, d * 4.341, 0, 1.028, 8.703, 0.306, 0.282)
    box(wing, red, d * 7.098, 0, 0, 0.684, 0.389, 2.339)
    box(wing, red, d * 8.395, 0, 0, 0.75, 0.394, 2.258, 1)
    box(wing, navy, d * 8.735, 0.319, 0, 0.227, 0.868, 1.82, 1).rotation.z = -d * 0.25
    ball(wing, d === 1 ? mint : red, d * 8.866, 0.761, 0.431, 0.099)
    const engine = group(g, 4.386 * d, 1.989, -2.977)
    along(engine, navy, 0, 0, 0, 0.767, 2.219)
    along(engine, red, 0, 0, -1.122, 0.778, 0.287)
    along(engine, cream, 0, 0, -0.79, 0.777, 0.117)
    along(engine, steel, 0, 0, 1.287, 0.781, 0.428, 0.722)
    along(engine, ink, 0, 0, 1.56, 0.437, 0.374, 0.745)
    along(engine, 0x425560, 0, 0, -1.293, 0.681, 0.104)
    along(engine, steel, 0, 0, -1.409, 0.225, 0.281)
    const tail = group(g, d * 2.772, 2.204, -0.302)
    along(tail, navy, 0, 0, 1.053, 0.382, 5.906, 0.51).rotation.x = 1.348
    box(tail, sea, 0, 1.017, 3.222, 0.262, 2.227, 1.41, 1).rotation.x = 0.373
    box(tail, cream, 0, 1.421, 3.386, 0.292, 0.213, 1.489)
    box(tail, red, 0, 1.803, 3.483, 0.271, 0.53, 1.332, 1)
  }
  box(g, cream, 0, 4.098, 3.146, 6.526, 0.178, 1.227, 1)
  box(g, red, 0, 4.108, 3.747, 6.447, 0.168, 0.156)
}
export function transport(scene: T.Scene) {
  const root = group(scene),
    hull = group(root),
    ramp = group(root, 0, 0.005, 0.125)
  fuselage(hull)
  box(ramp, ink, 0, -0.107, 1.172, 3.744, 0.241, 2.47, 1)
  box(ramp, 0x638592, 0, 0.046, 1.117, 3.65, 0.072, 2.31)
  for (let j = 0; j < 9; j++) {
    box(ramp, 0x254862, 0, 0.081, 0.127 + j * 0.224, 3.391, 0.008, 0.041)
  }
  for (const d of [-1, 1]) {
    box(ramp, gold, d * 1.593, 0.091, 1.067, 0.124, 0.021, 2.086)
    box(ramp, steel, d * 1.846, 0.082, 1.198, 0.104, 0.094, 2.341)
    line(hull, ink, [d * 1.883, 1.468, 0.103], [d * 1.852, -0.072, 2.346], 0.034)
  }
  box(ramp, gold, 0, 0.087, 2.227, 3.672, 0.061, 0.317)
  for (let i = -7; i <= 7; i++)
    box(ramp, ink, i * 0.238, 0.119, 2.222, 0.127, 0.014, 0.318).rotation.y = -0.342
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++)
      box(ramp, cream, 0.284 * side, 0.092, 0.328 + 0.478 * j, 0.681, 0.01, 0.103).rotation.y = side * 0.583
    box(hull, ink, side * 1.733, 1.26, -0.118, 0.191, 2.541, 0.248, 1)
    for (let j = 0; j < 9; j++)
      box(hull, j % 2 ? gold : ink, side * 1.731, 0.192 + 0.259 * j, -0.249, 0.173, 0.176, 0.022).rotation.z =
        0.296
    box(hull, ink, side * 0.773, 2.616, -0.169, 0.514, 0.242, 0.241, 1)
  }
  box(hull, navy, 0, 2.619, -0.165, 1.201, 0.267, 0.243, 1)
  bake(hull)
  bake(ramp)
  const props = [-1, 1].map((d) => propeller(root, 4.386 * d, 1.989, -4.54))
  const label = decal(root, 'CLOUD  NINE', 1.88, 0.321)
  label.position.set(0, 2.929, 0.236)
  const jump = decal(root, 'JUMP  ZONE', 1.061, 0.176)
  jump.position.set(0, 2.607, -0.291)
  jump.rotation.y = PI
  const lights = [-1, 1].flatMap((d) => [
    ball(root, mint, d * 0.809, 2.616, -0.297, 0.168, 0.071, 0.059),
    ball(root, red, d * 0.809, 2.616, -0.297, 0.168, 0.071, 0.059),
  ])
  return {
    root,
    move(t: number, reduced: boolean) {
      if (!reduced) {
        const start = T.MathUtils.smoothstep(t, -4520, -1830)
        ramp.rotation.x = -1.591 * (1 - start) + 0.117
        for (let i = 0; i < props.length; i++) props[i].rotation.z = (i ? 1 : -1) * t * 0.027
      } else ramp.rotation.x = 0.117
      for (const [i, lamp] of lights.entries()) lamp.visible = (i % 2 === 0) === t >= 0
    },
  }
}

export function cloud(g: Part, x: number, y: number, z: number, r: number, color = white) {
  const puff = group(g, x, y, z)
  ball(puff, color, 0, 0, 0, r, 0.506 * r, 0.78 * r)
  for (let i = 0; i < 5; i++) {
    const a = (tau * i) / 5
    const s = 0.48 + 0.137 * sin(i * 5.371)
    ball(puff, color, 0.763 * r * cos(a), r * s * 0.24, 0.62 * r * sin(a), r * s, 0.793 * r * s, r * s)
  }
  ball(puff, color, 0.05 * r, 0.262 * r, 0.168 * r, r * 0.664, r * 0.62, r * 0.496)
  return puff
}
function shore(g: T.Group, x: number, z: number, r: number, index: number) {
  const land = group(g, x, 0, z)
  land.scale.setScalar(r)
  land.rotation.y = index * 0.948
  // Three contours per islet, with the green centre offset toward the
  // headland. Leave room on the other shore for a beach or the marina.
  function islet(x: number, z: number, a: number, b: number, sand: number) {
    const q = group(land, x, 0, z)
    q.scale.set(a, 1, b)
    ball(q, 0x45c1c4, 0, -0.02, 0, 1.23, 0.063, 1.22)
    ball(q, 0xf3d6a3, 0, 0.019, 0, 1.087, 0.074, 1.07)
    ball(q, 0x69a873, 0, 0.055, -0.118, 0.975, 0.089, 0.953 - sand)
  }
  function pine(x: number, z: number, i: number) {
    const h = 0.288 + 0.098 * cos(i * 17)
    const color = [0x277b66, 0x498859, 0x2c7769][i % 3]
    tube(land, color, x, 0.09 + 0.5 * h, z, 0.093 + h * 0.097, h, 0.125)
  }
  function cottage(x: number, z: number, i: number) {
    const h = 0.144 + 0.05 * sin(i * 176)
    const house = group(land, x, 0.119, z)
    box(house, tile[(i + index) % 6], 0, 0.5 * h, 0, 0.147, h, 0.171)
    for (const d of [-1, 1]) {
      box(house, d === 1 ? 0xdd6f58 : navy, d * 0.048, h, 0, 0.12, 0.04, 0.192).rotation.z = -d * 0.545
    }
    box(house, cream, 0, 0.098, 0.093, 0.067, 0.092, 0.032)
  }
  const form = index % 5
  if (form === 3) {
    islet(-0.79, 0, 0.58, 0.591, 0)
    islet(0.634, 0.07, 0.484, 0.367, 0.15)
    box(land, 0xb08764, -0.12, 0.124, 0.042, 1.366, 0.052, 0.096)
    for (let i = 0; i < 8; i++) pine(-0.806 + 0.301 * cos(i * 2), 0.24 * sin(i * 8), i)
    cottage(0.627, 0.018, 1)
    pine(0.827, 0.021, 7)
    return
  }
  if (form === 2) {
    islet(-0.268, 0.172, 0.744, 0.504, 0.47)
    islet(0.396, -0.147, 0.719, 0.552, 0.43)
    for (let i = 0; i < 9; i++) {
      const x = -0.784 + i * 0.181,
        z = 0.274 - x * 0.521 - 0.071 * cos(i * 2)
      tube(land, i % 3 === 0 ? gold : i % 2 ? cream : 0xf38a72, x, 0.179, z, 0.087, 0.089, 0.125)
    }
    for (let k = 0; k < 4; k++) {
      const palm = group(land, k * 0.441 - 0.766, 0.262, 0.019 - 0.349 * k * 0.543)
      for (let i = 0; i < 5; i++) {
        const a = 1.257 * i + k
        box(palm, 0x329172, 0.096 * cos(a), 0, 0.096 * sin(a), 0.238, 0.051, 0.074).rotation.y = -a
      }
    }
    return
  }
  islet(0, 0, 1.046, form === 1 ? 0.531 : 0.816, 0.049)
  if (form === 0) {
    box(land, 0xbb916e, 0, 0.146, 0.239, 1.546, 0.016, 0.122)
    for (let i = 0; i < 7; i++) {
      cottage((i - 3) * 0.205, 0.005 + 0.035 * cos(i * 0.76), i)
      pine((i - 3) * 0.216, -0.218 - 0.252 * cos((i - 3) * 0.68), i)
    }
    for (let i = 0; i < 4; i++) {
      const dock = group(land, (i - 1.5) * 0.269, 0.124, 0.766)
      box(dock, 0x9b6849, 0, 0, 0, 0.073, 0.029, 0.59)
      box(dock, cream, 0.082, 0, 0.219, 0.074, 0.057, 0.183)
      box(dock, red, 0.086, 0.038, 0.219, 0.061, 0.027, 0.124)
    }
  } else if (form === 1) {
    const tower = group(land, 0.511, 0.139, -0.053)
    for (let i = 0; i < 3; i++)
      tube(tower, i === 1 ? red : cream, 0, 0.052 + i * 0.129, 0, 0.139 - i * 0.015, 0.137, 0.89)
    tube(tower, navy, 0, 0.398, 0, 0.139, 0.049)
    tube(tower, gold, 0, 0.491, 0, 0.084, 0.16)
    tube(tower, red, 0, 0.592, 0, 0.143, 0.142, 0.085)
    box(land, 0xcdac7d, 0.139, 0.151, 0, 0.712, 0.014, 0.071).rotation.y = 0.207
    cottage(-0.193, -0.117, 1)
    for (let i = 0; i < 8; i++) pine(-0.593 + 0.18 * sin(i * 8), 0.253 * cos(i * 11), i)
    for (let i = 0; i < 4; i++) {
      ball(land, 0x99a198, 0.924 + i * 0.172, 0.006, 0.232 * cos(i * 11), 0.143, 0.064, 0.119)
    }
  } else {
    ring(land, 0xd5b58a, 0, 0.147, 0, 0.459, 0.044).rotation.x = PI * 0.5
    for (let i = 0; i < 16; i++) {
      const a = (tau * i) / 16
      if (i % 3) pine(0.669 * cos(a), 0.564 * sin(a), i)
      else cottage(0.633 * cos(a), 0.573 * sin(a), i)
    }
    ball(land, 0x58acbc, 0, 0.133, 0.006, 0.273, 0.027, 0.215)
  }
}
// Small moving islands and low cloud decks give parallax in freefall.
export function coast(scene: T.Scene) {
  const root = group(scene),
    islands = group(root)
  box(islands, 0x248eb3, 0, -1.83, 0, 2850, 1, 2850)
  for (let i = 0; i < 110; i++) {
    const x = 152 * sin(i * 74.441),
      z = 135 * cos(i * 52.17)
    box(islands, i % 3 ? 0x67c6cf : 0x96e0d1, x, -1.295, z, 2.818 + 1.264 * sin(7 * i), 0.1, 0.423)
  }
  for (let i = 0; i < 10; i++) {
    const a = (tau * i) / 10,
      r = 71 + 21 * sin(i * 771.1522)
    shore(islands, sin(a) * r, cos(a) * r, 8.964 + 6.143 * (0.5 + 0.5 * sin(i * 2.71)), i)
  }
  // A ferry and a pair of wakes mark the channel below the divers.
  for (let i = 0; i < 3; i++) {
    const ferry = group(islands, -11 + 29 * sin(i * 31), -0.89, 13 + 29 * cos(i * 29))
    ferry.rotation.y = i + 1.5
    box(ferry, cream, 0, 0.02, 0, 1.63, 0.76, 5.26)
    box(ferry, sea, 0, 0.477, 0.34, 1.453, 0.211, 2.983)
    box(ferry, 0xe89b5e, 0, 0.73, 0.075, 0.891, 0.33, 1.961)
    for (const d of [-1, 1])
      box(ferry, 0x77d5dc, d * 1.36, -0.15, -4.792, 0.332, 0.175, 8.36).rotation.y = -d * 0.226
  }
  for (let i = 0; i < 15; i++) {
    const a = (tau * i) / 15
    cloud(
      islands,
      sin(a) * (40 + i * 3),
      18 + 12 * sin(9 * i),
      cos(a) * (40 + i * 3),
      5.813 + 3.3 * sin(i * 1421.137),
    )
  }
  bake(islands)
  const wisps: T.Group[] = []
  for (let i = 0; i < 17; i++) {
    const g = group(scene)
    cloud(g, 0, 0, 0, 1.5 + 0.51 * (i % 4))
    wisps.push(bake(g))
  }
  return {
    root,
    update(t: number, fall: number, v: FlightPose, x: number, z: number) {
      // The glance up at the opening wing hides the cut from cruise altitude
      // to final approach. The crew continues to see the same runway.
      const cut = T.MathUtils.smoothstep(v.age, 958, 1558)
      const height = 135 - fall * 0.025
      const drift = 7 * sin(0.000181 * t)
      root.position.set(
        (drift - x) * (1 - cut),
        -T.MathUtils.lerp(height, v.landY, cut),
        -T.MathUtils.lerp(height * 1.47 + z + 19 * cos(0.00019 * t), v.landZ, cut),
      )
      root.rotation.y = (0.218 + fall * 0.00016) * (1 - cut)
      wisps.forEach((g, i) => {
        const q = ((fall * 0.651 + i * 19.647) % 88) - 72
        const a = 2.392 * i + fall * 0.000327
        const r = 14.61 + 1.274 * (i % 3)
        const u = Math.max(0, -q)
        g.position.set(
          (i % 2 ? 1 : -1) * (r + u * 0.125) - x,
          q * 0.565 + sin(a) * 15 - z * 0.684,
          q * 0.825 + cos(a) * 12 - z * 0.479,
        )
        g.visible = cut < 0.975
        g.scale.setScalar(
          (1 - cut) *
            (1 - T.MathUtils.smoothstep(q, 8, 16)) *
            T.MathUtils.smoothstep(q, -72, -54) *
            (1 + u * 0.017),
        )
      })
    },
  }
}
