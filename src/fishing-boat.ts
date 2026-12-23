// An open foredeck leaves six clear casting positions. Build the chines,
// waterline, sheer and rub rail from the same cross sections as the deck.
import * as T from 'three'
import { ball, box, group, line, ring, tube } from './art'
import { finish, plate } from './town'
import { bow, transom } from '../shared/boat'

const navy = 0x0c3246,
  blue = 0x006076,
  ivory = 0xfff1cf,
  rescue = 0xfc5622,
  wood = 0xb57147,
  steel = 0xbdd5cc,
  tar = 0x202c32,
  gold = 0xffbc38,
  glass = 0x18354b

// z, half-beam at gunwale, sheer rise
const stations = [
  [transom, 2.64, 0.09],
  [-6.72, 2.88, 0.07],
  [-5.6, 3.03, 0.03],
  [-3.6, 3.14, 0.01],
  [-1.7, 3.19, 0],
  [0, 3.1, 0.01],
  [0.62, 2.94, 0.04],
  [1.26, 2.63, 0.08],
  [1.83, 2.19, 0.105],
  [2.32, 1.59, 0.14],
  [2.73, 0.92, 0.195],
  [bow, 0.085, 0.23],
]
function shell(hull: T.Group, paint = blue, planks = true) {
  const layers = [
    // Fraction of width, height, paint to next course
    [0.025, -1.49, navy],
    [0.655, -1.16, navy],
    [0.87, -0.72, rescue],
    [0.907, -0.612, ivory],
    [0.924, -0.566, paint],
    [0.98, -0.04, ivory],
    [1, 0.196, navy],
    [1.013, 0.281, ivory],
    [1.011, 0.35, wood],
    [0.947, 0.35, ivory],
    [0.947, -0.023, wood],
  ]
  const surfaces = new Map<number, number[]>()
  function face(paint: number, a: number[], b: number[], c: number[], d: number[], reverse = false) {
    const f = surfaces.get(paint) || []
    if (reverse) f.push(...a, ...c, ...b, ...a, ...d, ...c)
    else f.push(...a, ...b, ...c, ...a, ...c, ...d)
    surfaces.set(paint, f)
  }
  const point = (k: number, j: number, side: number) => {
    const [z, width, rise] = stations[k]
    const [ratio, height] = layers[j]
    return [
      side * ratio * width,
      height + (j === layers.length - 1 ? 0 : rise),
      z - (k > 7 && height < 0 ? (-height * 0.32 * (k - 7)) / 4 : 0),
    ]
  }
  for (let k = 1; k < stations.length; ++k) {
    for (let j = 0; j < layers.length - 1; ++j) {
      for (const s of [-1, 1])
        face(
          layers[j][2],
          point(k - 1, j, s),
          point(k - 1, j + 1, s),
          point(k, j + 1, s),
          point(k, j, s),
          s < 0,
        )
    }
    const j = layers.length - 1
    face(0xc99359, point(k - 1, j, 1), point(k - 1, j, -1), point(k, j, -1), point(k, j, 1))
  }
  for (const k of [0, stations.length - 1]) {
    for (let j = 0; j < 8; ++j) {
      if (!k && j >= 5 && planks) {
        // Split the aft cap at deck height to leave a real boarding gate.
        for (const side of [-1, 1]) {
          const low = point(0, j, side), high = point(0, j + 1, side)
          face(layers[j][2], [0.86 * side, low[1], transom], low,
            high, [0.86 * side, high[1], transom], side > 0)
        }
        continue
      }
      face(layers[j][2], point(k, j, -1), point(k, j, 1), point(k, j + 1, 1), point(k, j + 1, -1), k === 0)
    }
  }
  for (const [paint, data] of surfaces) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(data, 3))
    g.computeVertexNormals()
    hull.add(new T.Mesh(g, new T.MeshStandardMaterial({ color: paint })))
  }
  if (!planks) return
  // Long teak planks and narrow caulk lines follow the taper.
  for (let j = -10; j <= 10; ++j) {
    const x = j * 0.265
    const start = Math.abs(j) > 9 ? -6.58 : transom + 0.08
    const edge = Math.abs(x) + 0.129
    const k = stations.findIndex(([z, width]) => z > 0 && width * 0.95 < edge)
    const [a, b] = stations[k - 1],
      [c, d] = stations[k]
    const end = a + ((c - a) * (b - edge / 0.95)) / (b - d)
    box(
      hull,
      j % 3 === 0 ? 0xbc8557 : j % 2 ? 0xcc986b : 0xd8a372,
      x,
      -0.01,
      (start + end) / 2,
      0.254,
      0.024,
      end - start,
    )
  }
}
function buoy(hull: T.Group, x: number, y: number, z: number, yaw = 0) {
  const b = group(hull, x, y, z)
  b.rotation.y = yaw
  ring(b, rescue, 0, 0, 0, 0.342, 0.09)
  for (let j = 0; j < 4; ++j) {
    const a = (j * Math.PI) / 2 + 0.78
    box(b, ivory, Math.sin(a) * 0.34, Math.cos(a) * 0.34, 0, 0.115, 0.193, 0.188).rotation.z = -a
  }
}
function rails(hull: T.Group) {
  for (const s of [-1, 1]) {
    for (let k = 0; k < stations.length; k++) {
      const [z, w, rise] = stations[k],
        x = s * (w - 0.074)
      if (k === 0 || k === 2 || k === 3 || k === 5 || k === 7 || k === 9 || k === 11)
        tube(hull, steel, x, 0.55 + rise, z, 0.026, 0.43)
      if (k > 0) {
        const [prev, width, h] = stations[k - 1]
        line(hull, steel, [s * (width - 0.074), 0.754 + h, prev], [x, 0.754 + rise, z], 0.031)
      }
    }
    line(hull, steel, [s * 2.56, 0.845, transom], [s * 0.88, 0.845, transom], 0.034)
    tube(hull, steel, s * 0.88, 0.44, transom, 0.034, 0.82)
    for (const z of [-5.89, -4.93, -1.73, -0.68]) {
      const x = s * (z < -4 ? 3.19 : 3.38)
      line(hull, tar, [x - s * 0.2, 0.76, z], [x, 0.23, z], 0.018)
      ball(hull, ivory, x, -0.027, z, 0.142, 0.34, 0.142)
      tube(hull, navy, x, 0.144, z, 0.129, 0.088)
    }
    for (const z of [-6.1, -0.44]) {
      const x = s * (z < -4 ? 2.88 : 3.02)
      box(hull, tar, x, 0.414, z, 0.09, 0.146, 0.085)
      box(hull, steel, x, 0.501, z, 0.114, 0.06, 0.39)
    }
    // Angled rod holders along the foredeck and a pair of net outriggers aft.
    for (const x of [0.59, 1.69, 2.53]) {
      const z = x < 1 ? 2.69 : x < 2 ? 2.03 : 1.19
      line(hull, navy, [s * x, 0.2, z], [s * (x + 0.08), 0.49, z + 0.11], 0.055)
      line(hull, steel, [s * (x + 0.08), 0.49, z + 0.11], [s * (x + 0.09), 0.52, z + 0.12], 0.066)
    }
    line(hull, steel, [s * 2.67, 0.39, -5.47], [s * 3.65, 3.1, -6.82], 0.048)
    line(hull, tar, [s * 3.65, 3.1, -6.82], [s * 2.58, 0.43, transom], 0.014)
    // Outrigger stays, deck boxes, fairleads and a coil of spare warp.
    line(hull, tar, [s * 3.65, 3.1, -6.82], [s * 1.26, 2.72, -4.21], 0.017)
    line(hull, gold, [s * 3.65, 3.1, -6.82], [s * 3.03, 0.54, -3.78], 0.014)
    ball(hull, rescue, s * 3.65, 3.1, -6.82, 0.08)
    box(hull, blue, s * 1.027, 0.25, -5.72, 0.81, 0.49, 0.6, 1)
    box(hull, ivory, s * 1.027, 0.51, -5.72, 0.86, 0.088, 0.66, 1)
    box(hull, steel, s * 1.027, 0.414, -6.031, 0.157, 0.13, 0.036)
    for (let n = 0; n < 3; n++)
      ring(hull, 0xce9a5d, s * 2.44, 0.043 + n * 0.048, -6.62, 0.182 + 0.021 * n, 0.033).rotation.x = Math.PI / 2
  }
}

// Sloped glazing wraps the wheelhouse. Keep the front centre panel open
// to the helmsman, with a narrow angled quarter-light at each corner.
function windscreen(cabin: T.Group) {
  const corners = [
    [1.49, -1.61], [1.49, -0.71], [1.49, 0.385], [1.49, 1.09],
    [1.205, 1.565], [0.467, 1.565], [0, 1.565],
  ]
  for (const s of [-1, 1]) {
    const verts: number[] = []
    const point = (k: number, t: number) => {
      const [x, z] = corners[k]
      return [s * x * (1 - 0.064 * t), 1.3 + t * 1.065, z - 0.261 * Math.max(0, z / 1.565) * t]
    }
    for (let k = 0; k < 6; k++) {
      const a = point(k, 0), b = point(k, 1), c = point(k + 1, 1), d = point(k + 1, 0)
      if (s > 0) verts.push(...a, ...b, ...c, ...a, ...c, ...d)
      else verts.push(...a, ...c, ...b, ...a, ...d, ...c)
      line(cabin, ivory, a, b, k === 3 || k === 4 ? 0.083 : 0.052)
      line(cabin, navy, point(k, 0.92), point(k + 1, 0.92), 0.053)
      if (k < 5) {
        line(cabin, 0x64a1ae, point(k, 0.66), point(k + 1, 0.66), 0.016)
        line(cabin, 0x437987, point(k, 0.73), point(k + 1, 0.73), 0.014)
      }
    }
    const panel = new T.BufferGeometry()
    panel.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    panel.computeVertexNormals()
    cabin.add(new T.Mesh(panel, new T.MeshStandardMaterial({ color: 0x25556a })))
    line(cabin, steel, [s * 1.626, 0.967, -1.56], [s * 1.626, 0.967, 1.4], 0.029)
    for (const z of [-1.56, -0.07, 1.4])
      line(cabin, steel, [s * 1.53, 0.862, z], [s * 1.626, 0.967, z], 0.029)
  }
  box(cabin, glass, 0, 1.826, -1.574, 2.832, 1.085, 0.086)
}

function pilothouse(hull: T.Group) {
  const cabin = group(hull, 0, 0, -3.55)
  // Broad sloping windows, an aft entry, and name boards facing the pier and crew.
  box(cabin, ivory, 0, 0.625, 0, 3.15, 1.25, 3.24, 1)
  box(cabin, blue, 0, 0.155, 0, 3.19, 0.28, 3.29)
  box(cabin, blue, 0, 1.245, 0, 3.21, 0.128, 3.28)
  windscreen(cabin)
  box(cabin, navy, 0, 2.418, -0.06, 3.67, 0.145, 3.74, 1)
  box(cabin, ivory, 0, 2.514, -0.06, 3.66, 0.184, 3.73, 1)
  for (const s of [-1, 1]) {
    for (const z of [-0.76, 0.72]) {
      tube(cabin, steel, s * 1.594, 0.803, z, 0.254, 0.044).rotation.z = Math.PI / 2
      tube(cabin, navy, s * 1.62, 0.803, z, 0.204, 0.045).rotation.z = Math.PI / 2
    }
    line(cabin, tar, [s * 1.08, 1.4, 1.61], [s * 0.702, 1.892, 1.47], 0.026)
    line(cabin, tar, [s * 0.633, 1.65, 1.536], [s * 0.81, 2.117, 1.39], 0.024)
    box(cabin, ivory, s * 1.456, 1.841, -1.589, 0.114, 1.104, 0.147)
    box(cabin, 0x569198, s * 0.983, 1.92, -1.629, 0.758, 0.663, 0.06)
    for (const h of [1.67, 2.215]) box(cabin, 0x91c8c7, s * 1.009, h, -1.672, 0.687, 0.042, 0.032)
    buoy(cabin, s * 1.06, 0.812, -1.722)
    tube(cabin, navy, s * 1.595, 2.63, -0.117, 0.133, 0.119)
    tube(cabin, s < 0 ? 0x16c37d : rescue, s * 1.595, 2.766, -0.117, 0.112, 0.152)
    line(cabin, steel, [s * 0.697, 2.58, 0], [s * 0.32, 3.39, 0], 0.052)
    line(cabin, steel, [s * 1.343, 2.55, -0.82], [s * 1.55, 4.28, -1.18], 0.021)
    line(cabin, steel, [s * 1.547, 2.55, 0.64], [s * 1.547, 2.842, 0.64], 0.032)
    line(cabin, steel, [s * 1.547, 2.55, 1.418], [s * 1.547, 2.842, 1.418], 0.032)
    line(cabin, steel, [s * 1.547, 2.842, 0.64], [s * 1.547, 2.842, 1.418], 0.032)
    line(cabin, steel, [s * 1.547, 2.842, 1.418], [0, 2.842, 1.418], 0.032)
    // Deck lights point down onto the forward stations.
    box(cabin, navy, s * 1.389, 2.54, 1.826, 0.384, 0.224, 0.179, 1)
    box(cabin, 0xffe783, s * 1.389, 2.54, 1.919, 0.308, 0.141, 0.035)
    // Floats lashed to the cabin roof.
    tube(cabin, rescue, s * 0.94, 2.802, -0.8, 0.198, 1.519).rotation.z = Math.PI / 2
    for (const x of [0.53, 1.43])
      tube(cabin, ivory, s * x, 2.804, -0.8, 0.202, 0.085).rotation.z = Math.PI / 2
  }
  box(cabin, wood, 0, 1.091, -1.64, 1.04, 2.18, 0.105)
  box(cabin, navy, 0, 1.597, -1.709, 0.849, 0.929, 0.07)
  box(cabin, 0x438193, 0, 1.597, -1.76, 0.707, 0.796, 0.055)
  for (const y of [0.28, 0.49, 0.7, 0.91]) box(cabin, 0x914b32, 0, y, -1.716, 0.891, 0.061, 0.063)
  box(cabin, steel, 0.324, 1.069, -1.733, 0.204, 0.044, 0.099)
  buoy(cabin, -0.98, 0.74, 1.679)
  // A seated skipper looks out through the centre windscreen.
  box(cabin, 0x17586d, 0, 1.521, 1.546, 0.63, 0.42, 0.106, 1)
  ball(cabin, 0xc9895b, 0, 1.866, 1.521, 0.197, 0.209, 0.137)
  ball(cabin, navy, 0, 1.792, 1.531, 0.197, 0.138, 0.135)
  box(cabin, tar, 0, 1.916, 1.658, 0.351, 0.078, 0.036)
  ball(cabin, 0xc9895b, 0, 1.864, 1.675, 0.048, 0.055, 0.05)
  tube(cabin, ivory, 0, 2.053, 1.524, 0.234, 0.145, 1.09)
  box(cabin, navy, 0, 1.986, 1.634, 0.441, 0.035, 0.32)
  tube(cabin, gold, 0, 2.058, 1.771, 0.055, 0.026).rotation.x = Math.PI / 2
  box(cabin, ivory, 0, 3.408, 0, 1.55, 0.147, 0.465)
  tube(cabin, navy, 0, 3.564, 0, 0.273, 0.189)
  tube(cabin, ivory, 0, 3.729, 0, 0.384, 0.189, 0.88)
  tube(cabin, steel, 0, 4.092, 0, 0.037, 0.807)
  ball(cabin, gold, 0, 4.535, 0, 0.092)
}

export function fishingBoat(root: T.Group) {
  const hull = group(root)
  shell(hull)
  rails(hull)
  pilothouse(hull)
  finish(hull)
  if (typeof document !== 'undefined') {
    plate(hull, 'LAST CAST', 0, 2.415, -5.5, 2.31, 0.36, Math.PI, '#092f45', '#fff3ca', 384)
    plate(hull, 'LAST CAST', 0, 2.415, -1.685, 2.31, 0.36, 0, '#092f45', '#fff3ca', 384)
    for (const s of [-1, 1])
      plate(hull, 'GPC  62', s * 3.036, -0.274, -3.025, 1.306, 0.285, s * Math.PI / 2, '#006076', '#fff3ca', 192)
  }
  return hull
}

export function movingRig(hull: T.Group) {
  const gate = group(hull, 0, 0.043, transom)
  box(gate, ivory, 0, -0.041, -0.702, 1.69, 0.086, 1.418)
  box(gate, navy, 0, -0.09, -0.702, 1.53, 0.033, 1.192)
  for (let n = 0; n < 9; n++)
    box(gate, n % 2 ? wood : 0xca8754, 0, 0.014, -0.094 - n * 0.151, 1.516, 0.026, 0.141)
  for (const s of [-1, 1]) {
    box(gate, rescue, s * 0.804, 0.014, -0.702, 0.08, 0.061, 1.41)
    tube(gate, tar, s * 0.569, 0, 0, 0.063, 0.346).rotation.z = Math.PI / 2
  }
  finish(gate)
  gate.rotation.x = Math.PI / 2

  const flag = group(hull, 0, 4.222, -3.55)
  for (let k = 0; k < 10; k++) {
    const h = 0.406 - 0.039 * k
    box(flag, k < 3 ? gold : rescue, 0.052 * Math.sin(0.74 * k), 0, -0.069 - k * 0.118, 0.052, h, 0.125)
  }
  finish(flag)
  const radar = group(hull, 0, 3.733, -3.55)
  box(radar, ivory, 0, 0, 0, 1.879, 0.125, 0.169)
  for (const s of [-1, 1]) box(radar, navy, s * 0.877, 0, 0, 0.082, 0.135, 0.184)
  finish(radar)
  return { gate, radar, flag }
}

// A pair of smaller working boats moored outside the channel.
export function skiff(parent: T.Group, side: number) {
  const s = group(parent, side * 13, 0.409, 9 + side * 5)
  s.rotation.y = side * 1.49
  s.scale.set(0.319, 0.535, 0.426)
  const boat = group(s, 0, 0, 2)
  const paint = side > 0 ? rescue : 0x1a5369
  shell(boat, paint, false)
  for (const d of [-1, 1]) {
    line(boat, steel, [d * 2.73, 0.32, -5.7], [d * 2.73, 0.72, -5.7], 0.055)
    line(boat, steel, [d * 2.73, 0.72, -5.7], [d * 2.73, 0.72, -0.09], 0.061)
    line(boat, steel, [d * 2.73, 0.72, -0.09], [d * 2.73, 0.32, -0.09], 0.055)
    line(boat, ivory, [d * 1.64, 0.97, -2.33], [d * 1.64, 2.668, -2.33], 0.15)
    line(boat, ivory, [d * 1.64, 0.97, 0.5], [d * 1.64, 2.668, -0.09], 0.15)
    line(boat, tar, [0, 5.18, -1.085], [2.64 * d, 0.34, -6.33], 0.034)
  }
  box(boat, ivory, 0, 0.624, -1.07, 3.486, 1.242, 3.296, 1)
  box(boat, glass, 0, 1.895, -1.23, 3.3, 1.437, 2.473)
  box(boat, paint, 0, 2.763, -1.236, 4.104, 0.27, 3.684, 1)
  box(boat, wood, 0, 0.347, -5.26, 5.463, 0.167, 0.647)
  box(boat, tar, 0, 0.115, -7.556, 1.684, 1.583, 1.054, 1)
  tube(boat, steel, 0, 4.026, -1.085, 0.082, 3.062)
  tube(boat, gold, 0, 5.628, -1.085, 0.154, 0.2)
  ring(boat, rescue, 0, 0.944, -2.776, 0.47, 0.106)
}
