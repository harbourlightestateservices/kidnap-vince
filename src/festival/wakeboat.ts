import * as T from 'three'
import { group, box, ball, line, ring, tube } from '../art'
import { cream, ink, coral, mint, sunny, ice } from './alpine-land'
import type { ModelKit } from './kit'

const red = 0xd42c25,
  teak = 0xc6834d,
  chrome = 0xb8cbcc,
  glass = 0x126085
export const hitch = [0, 2.83, 0.83] as const

// Narrow at the stem, full aft for ballast and the swim platform. The
// white boot stripe, dark chine and deck all follow the same sections.
function hull(kit: ModelKit, boat: T.Group) {
  const frames = [
    [-3.79, 0.044, 0.25],
    [-3.44, 0.66, 0.16],
    [-2.76, 1.16, 0.07],
    [-1.57, 1.419, 0.024],
    [-0.49, 1.511, 0],
    [1.61, 1.505, 0],
    [2.498, 1.43, 0],
    [2.81, 1.311, 0.038],
  ]
  const layers = [
    [0.001, -0.548, ink],
    [0.812, -0.141, red],
    [0.938, 0.238, cream],
    [0.95, 0.321, coral],
    [0.99, 0.751, ink],
    [1, 0.84, cream],
    [0.991, 0.951, red],
    [0.895, 0.951, teak],
    [0.875, 0.641, teak],
  ]
  const v: number[] = [],
    c: number[] = []
  const point = (i: number, k: number, sign: number) => {
    const [z, width, up] = frames[i],
      [scale, y] = layers[k]
    return [sign * scale * width, y + up, z + (i < 3 ? Math.max(0, 0.66 - y) * (3 - i) * 0.227 : 0)]
  }
  const quad = (paint: number, a: number[], b: number[], d: number[], e: number[], reverse = false) => {
    if (reverse) v.push(...a, ...d, ...b, ...a, ...e, ...d)
    else v.push(...a, ...b, ...d, ...a, ...d, ...e)
    const col = new T.Color(paint)
    for (let i = 0; i < 6; i++) c.push(col.r, col.g, col.b)
  }
  const n = layers.length - 1
  for (let j = 1; j < frames.length; j++) {
    for (let k = 0; k < n; k++) {
      for (const sign of [-1, 1]) {
        quad(
          layers[k][2],
          point(j - 1, k, sign),
          point(j - 1, k + 1, sign),
          point(j, k + 1, sign),
          point(j, k, sign),
          sign < 0,
        )
      }
    }
    quad(teak, point(j - 1, n, 1), point(j - 1, n, -1), point(j, n, -1), point(j, n, 1))
  }
  for (const j of [0, frames.length - 1])
    for (let k = 0; k < n - 1; k++) {
      quad(layers[k][2], point(j, k, -1), point(j, k, 1), point(j, k + 1, 1), point(j, k + 1, -1), j === 0)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3))
  g.computeVertexNormals()
  kit.mesh(boat, g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.33 }))
}

export function speedboat(kit: ModelKit, scene: T.Scene) {
  const boat = group(scene)
  boat.name = 'Wake boat'
  hull(kit, boat)
  const parts = group(boat)
  // Split teak step with a boarding rail and stainless grab handles.
  box(parts, ink, 0, 0.271, 3.084, 2.655, 0.151, 0.727, 1)
  for (let j = -5; j <= 5; j++) box(parts, teak, j * 0.225, 0.364, 3.11, 0.207, 0.046, 0.621)
  box(parts, ink, 0, 0.573, 2.806, 1.263, 0.221, 0.055, 1)
  for (let j = -1; j <= 1; j++)
    for (const sign of [-1, 1])
      line(
        parts,
        j === 0 ? sunny : cream,
        [j * 0.346, 0.633, 2.857],
        [j * 0.346 + 0.134 * sign, 0.508, 2.857],
        0.028,
      )
  for (const sign of [-1, 1]) {
    const x = sign * 1.046
    line(parts, chrome, [x - 0.154, 0.739, 2.863], [x + 0.154, 0.739, 2.863], 0.034)
    box(parts, cream, x, 0.546, 2.822, 0.256, 0.124, 0.103, 1)
    box(parts, sign < 0 ? 0xff1e15 : mint, x, 0.554, 2.88, 0.195, 0.069, 0.043)
    box(parts, cream, sign * 0.621, 0.944, 2.126, 1.22, 0.34, 1.14, 1)
    box(parts, red, sign * 0.621, 1.12, 2.06, 1.168, 0.043, 0.28)
    box(parts, cream, sign * 1.192, 1.06, 0.413, 0.34, 0.34, 2.028, 1)
    box(parts, cream, sign * 0.601, 1.187, -0.044, 0.708, 0.741, 0.298, 1).rotation.x = 0.138
    box(parts, red, sign * 0.601, 1.289, 0.117, 0.628, 0.141, 0.047)
    // Wake tower, light pods and folded racks.
    const high = [sign * 1.038, 2.619, 0.476]
    line(parts, ink, [sign * 1.381, 0.83, 1.575], high, 0.081)
    line(parts, chrome, [sign * 1.384, 0.93, -0.656], high, 0.063)
    line(parts, cream, [sign * 1.34, 1.373, -0.386], [sign * 1.34, 1.373, 1.292], 0.045)
    tube(parts, ink, sign * 0.75, 2.375, 0.49, 0.191, 0.333).rotation.x = Math.PI / 2
    ring(parts, chrome, sign * 0.75, 2.375, 0.66, 0.158, 0.028)
    ball(parts, ice, sign * 0.75, 2.375, 0.667, 0.113, 0.113, 0.03)
    box(parts, glass, sign * 1.068, 1.322, -1.439, 0.099, 0.671, 1.128).rotation.y = 0.296 * sign
    line(parts, chrome, [sign * 1.298, 1.604, -0.954], [sign * 0.959, 1.604, -1.976], 0.043)
    line(parts, cream, [sign * 1.243, 1.001, -1.46], [sign * 0.716, 1.143, -3.24], 0.054)
    // Driver and spotter, looking in opposite directions.
    const person = group(parts, sign * 0.597, 1.089, -0.444)
    if (sign > 0) person.rotation.y = 0.139
    else person.rotation.y = Math.PI
    const skin = sign > 0 ? 0xbc6d43 : 0x7c4734
    ball(person, sign > 0 ? mint : coral, 0, 0.278, 0, 0.317, 0.448, 0.203)
    ball(person, skin, 0, 0.757, 0, 0.214, 0.253, 0.217)
    ball(person, ink, 0, 0.818, -0.081, 0.221, 0.224, 0.165)
    box(person, ink, 0, 0.781, 0.17, 0.417, 0.074, 0.101, 1)
    ball(person, sign > 0 ? cream : sunny, 0, 0.944, 0, 0.232, 0.132, 0.234)
    box(person, sign > 0 ? cream : sunny, 0, 0.893, 0.221, 0.319, 0.05, 0.267, 1)
    for (const arm of [-1, 1]) line(person, skin, [0.242 * arm, 0.395, 0], [0.174 * arm, 0.226, 0.432], 0.085)
  }
  box(parts, glass, 0, 1.292, -2.009, 1.973, 0.71, 0.115).rotation.x = 0.382
  line(parts, chrome, [-0.99, 1.615, -1.923], [0.99, 1.615, -1.923], 0.055)
  box(parts, ink, 0, 2.582, 0.13, 2.486, 0.129, 1.763, 1)
  box(parts, coral, 0, 2.668, 0.173, 2.553, 0.114, 1.805, 1)
  box(parts, cream, 0, 2.702, 0.092, 0.427, 0.096, 1.823)
  tube(parts, ink, 0, 2.734, 0.83, 0.096, 0.243)
  ball(parts, sunny, ...hitch, 0.118, 0.086, 0.118)
  kit.pack(parts)
  return boat
}
