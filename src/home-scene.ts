import * as T from 'three'
import type { Bedroom } from '../shared/bedrooms'
import { seatPet } from './house-pet'
import {
  archWidth,
  archZ,
  screenWidth,
  doorWidth,
  doorZ,
  frontZ,
  frontRunner,
  wall,
  type Home,
} from '../shared/homes'
import { box, ball, group, batch, line, ring, tube, pools } from './art'
import { plate } from './town'

const oak = 0x83543a,
  dark = 0x402f32,
  brass = 0xe7ae52,
  linen = 0xffebc9,
  midnight = 0x203849
const paint = [
  [0x436e81, 0xcf5945, 0x40766c],
  [0x94604a, 0x134c60, 0x9f5b54],
  [0x447e70, 0x9b393b, 0x357878],
  [0x7e678d, 0x345777, 0x74538c],
  [0x586c91, 0xc86a35, 0x515a86],
  [0xa95148, 0x20625c, 0x98474a],
]
const glass = new T.MeshBasicMaterial({ color: 0xffdf98 })
const cool = new T.MeshBasicMaterial({ color: 0xbceeff })
const smooth = (t: number) => t * t * (3 - 2 * t)

function fern(a: T.Group, x: number, z: number, s: number, shade: number) {
  const g = group(a, x, 0.23, z)
  g.scale.setScalar(s)
  tube(g, shade, 0, 0.21, 0, 0.22, 0.4, 1.37)
  tube(g, shade, 0, 0.406, 0, 0.314, 0.087)
  tube(g, dark, 0, 0.45, 0, 0.278, 0.01)
  for (let i = 0; i < 8; i++) {
    const leaf = group(g, 0, 0.427, 0)
    leaf.rotation.y = (i * Math.PI) / 4
    ball(leaf, [0x4f8364, 0x6a9a6f, 0x396f54][i % 3], 0.15, 0.22, 0, 0.113, 0.36, 0.065).rotation.z =
      -0.42 - (i % 3) * 0.18
  }
}

function portal(a: T.Group, x: number, z: number, width: number, colour: number) {
  for (const d of [-1, 1]) {
    const span = wall - x * d - width / 2,
      cx = x + (d * (width + span)) / 2
    box(a, colour, cx, 2.22, z, span, 4.4, 0.19)
    box(a, 0x38465a, cx, 0.72, z, span, 1.04, 0.211)
    for (const y of [0.34, 1.19, 3.52]) box(a, linen, cx, y, z, span, 0.085, 0.27)
    for (let k = 0.33; k < span; k += 0.45)
      box(a, 0x667578, x + d * (k + width / 2), 0.75, z, 0.044, 0.79, 0.23)
    box(a, linen, x + d * (width / 2 + 0.058), 1.53, z, 0.165, 2.66, 0.371)
    box(a, oak, x + d * (width / 2 + 0.154), 1.53, z, 0.053, 2.66, 0.27)
  }
  box(a, colour, x, 3.61, z, width, 1.6, 0.19)
  box(a, linen, x, 2.905, z, width + 0.45, 0.174, 0.32)
  box(a, oak, x, 3.023, z, width + 0.56, 0.065, 0.344)
}

function makeDoor(parent: T.Group, h: Home, entry: boolean, colour: number, style: number) {
  const mid = entry ? h.front : h.door,
    z = entry ? frontZ : doorZ,
    d = h.side
  const pivot = group(parent, mid - (d * doorWidth) / 2, 0, z)
  pivot.name = entry ? 'front-door' : 'bedroom-door'
  const a = group(pivot, (d * doorWidth) / 2)
  box(a, colour, 0, 1.525, 0, doorWidth - 0.034, 2.568, 0.11)
  for (const s of [-1, 1]) {
    for (const y of entry ? [0.81] : [0.83, 2.02]) {
      box(a, oak, s * 0.44, y, -0.053, 0.785, 0.907, 0.049)
      box(a, colour, s * 0.44, y, -0.081, 0.731, 0.852, 0.02)
      box(a, colour, s * 0.44, y, -0.1, 0.612, 0.728, 0.034)
    }
    for (const k of [-1, 1]) {
      if (entry) {
        box(a, linen, s * 0.36, 2.04 + k * 0.236, -0.068, 0.706, 0.475, 0.05)
        box(a, 0xa2b8bc, s * 0.36, 2.04 + k * 0.236, -0.098, 0.64, 0.407, 0.026)
        if (style % 2 === 1)
          box(a, linen, s * 0.36, 2.04 + k * 0.236, -0.116, 0.04, 0.52, 0.019).rotation.z = k * s * 0.59
      }
    }
    box(a, brass, d * 0.768, 1.41, s * 0.072, 0.128, 0.322, 0.052, 1)
    ball(a, brass, d * 0.768, 1.456, s * 0.147, 0.082)
    tube(a, dark, d * 0.768, 1.311, s * 0.104, 0.031, 0.02).rotation.x = Math.PI / 2
  }
  if (entry) {
    box(a, brass, 0, 1.391, -0.087, 0.526, 0.093, 0.044)
    box(a, dark, 0, 1.395, -0.115, 0.454, 0.038, 0.017)
  } else {
    ring(a, brass, -0.15, 2.154, -0.139, 0.178, 0.022)
    for (let n = 0; n < 4; n++) ball(a, linen, 0.11 + 0.087 * n, 2.074 + 0.107 * (n % 2), -0.135, 0.039)
  }
  batch(a)
  return pivot
}

function lamp(root: T.Group, a: T.Group, x: number, y: number, z: number) {
  box(a, midnight, x, y, z, 0.075, 0.63, 0.078)
  box(a, midnight, x, y - 0.27, z - 0.137, 0.291, 0.056, 0.28)
  box(a, midnight, x, y + 0.15, z - 0.137, 0.31, 0.056, 0.302)
  tube(a, midnight, x, y + 0.259, z - 0.137, 0.213, 0.179, 0.23)
  box(root, linen, x, y - 0.055, z - 0.14, 0.188, 0.379, 0.173).material = glass
}

function facade(root: T.Group, a: T.Group, h: Home, style: number) {
  const [colour, accent] = paint[style]
  const x = h.front,
    z = frontZ
  // A residential street wraps behind the player when they turn away.
  box(a, 0x456551, 0, 0.038, -23, 96, 0.112, 66)
  box(a, 0x455163, 0, 0.098, -40, 96, 0.066, 8)
  for (let k = -8; k <= 8; k++) box(a, linen, k * 4, 0.138, -40, 1.78, 0.006, 0.124)
  for (let k = -3; k <= 3; k++) {
    const cx = k * 9.6,
      height = 5.1 + ((k + 4) % 3)
    box(a, paint[(k + 6 + style) % 6][0], cx, height / 2, -49, 8.7, height, 6.8)
    box(a, midnight, cx, height, -49, 9.1, 0.4, 7.4)
    box(a, oak, cx, 1.51, -45.57, 1.65, 2.83, 0.083)
    for (const d of [-1, 1])
      for (const f of [1.69, 3.98]) {
        box(a, linen, cx + d * 2.74, f, -45.55, 1.7, 1.49, 0.16)
        box(a, (k + d) % 3 ? midnight : 0xffcf87, cx + d * 2.74, f, -45.453, 1.55, 1.34, 0.044)
        box(a, linen, cx + d * 2.74, f, -45.423, 0.065, 1.41, 0.044)
      }
  }
  for (const d of [-1, 1]) {
    for (let k = 0; k <= 8; k++) {
      const tx = d * (8.46 + 0.56 * Math.sin(k * 2.3)),
        tz = -33 + k * 3.17
      tube(a, dark, tx, 1.1, tz, 0.193, 2.22)
      tube(a, k % 2 ? 0x254e46 : 0x366051, tx, 2.77, tz, 1.47, 3.58, 0.044)
      tube(a, 0x47725b, tx, 4.026, tz, 1.12, 2.71, 0.02)
    }
    for (let i = 0; i < 15; i++) {
      const xx = x + d * 3.19,
        zz = -35.28 + i * 0.346
      box(a, linen, xx, 0.665, zz, 0.081, 1.036, 0.247)
      box(a, linen, xx, 1.19, zz, 0.073, 0.174, 0.174).rotation.x = Math.PI / 4
    }
    for (const y of [0.4, 0.93]) box(a, 0xf6d6ac, x + d * 3.26, y, -32.83, 0.083, 0.127, 5.11)
    for (let j = 0; j < 5; j++)
      ball(a, j % 2 ? 0x537e4e : 0x35604f, x + d * (2.84 + j * 0.47), 0.49, z - 1.51, 0.5, 0.64, 0.81)
  }
  box(a, 0x93775e, x, 0.164, z - 1.05, 5.83, 0.133, 2.16)
  for (let k = 0; k < 10; k++) {
    box(a, 0xb3a294, x, 0.153, -30.66 - k * 0.502, 2.06, 0.076, 0.48)
    box(a, 0xa08678, x + (0.37 * (k % 3) - 0.49), 0.193, -30.66 - k * 0.502, 0.025, 0.009, 0.48)
  }
  box(a, oak, x, 0.24, z - 0.73, 1.79, 0.039, 0.89)
  for (let j = -4; j <= 4; j++) box(a, 0xca9657, x + j * 0.184, 0.263, z - 0.73, 0.125, 0.012, 0.762)

  portal(a, x, z, doorWidth, colour)
  for (const d of [-1, 1]) {
    const width = wall - d * x - doorWidth / 2 - 0.2,
      mid = x + d * (width / 2 + doorWidth / 2 + 0.2)
    for (let k = 0; k < 19; k++) box(a, colour, mid, 0.313 + k * 0.203, z - 0.134, width, 0.19, 0.091)
    const winWidth = Math.min(width - 0.22, 2.12)
    box(a, linen, mid, 1.86, z - 0.217, winWidth, 1.594, 0.121)
    box(a, midnight, mid, 1.86, z - 0.309, winWidth - 0.135, 1.473, 0.068)
    for (const s of [-1, 1]) {
      box(a, 0x466681, mid + s * (winWidth * 0.23), 1.98, z - 0.352, winWidth * 0.419, 1.182, 0.019)
      box(a, accent, mid + s * (winWidth * 0.42), 1.84, z - 0.382, 0.187, 1.482, 0.035)
    }
    box(a, linen, mid, 1.859, z - 0.398, winWidth, 0.066, 0.038)
    box(a, linen, mid, 1.035, z - 0.316, winWidth + 0.21, 0.116, 0.33)
    lamp(root, a, x + d * 1.31, 2.069, z - 0.359)
    fern(a, x + d * 1.46, z - 0.986, 1.13, accent)
    box(a, linen, x + d * 2.69, 1.66, z - 1.924, 0.176, 3.053, 0.18)
    box(a, oak, x + d * 2.69, 0.612, z - 1.924, 0.286, 0.926, 0.28)
    line(a, linen, [x + d * 2.69, 2.58, z - 1.924], [x + d * 2.08, 3.113, z - 1.924], 0.074)
  }
  // Each family has its own sign and covered porch.
  const roofRise = style % 3 === 1 ? 0.174 : 0.09
  box(a, midnight, x, 3.35, z - 1.046, 5.976, 0.194, 2.684).rotation.x = -roofRise
  box(a, linen, x, 3.084, z - 2.336, 6.033, 0.177, 0.131)
  box(a, midnight, 0, 4.38, z + 0.17, 11.84, 0.24, 1.51)
  box(a, 0x733b36, 2.89 * h.side, 4.93, z + 0.27, 0.83, 1.48, 0.77)
  box(a, linen, 2.89 * h.side, 5.68, z + 0.27, 0.95, 0.14, 0.885)
  const postX = x + 2.17 * h.side
  box(a, oak, postX, 0.728, -33.16, 0.132, 1.192, 0.134)
  box(a, accent, postX, 1.397, -33.16, 0.535, 0.386, 0.634, 1)
  box(a, brass, postX, 1.43, -33.479, 0.381, 0.039, 0.021)
  if (typeof document !== 'undefined') {
    plate(root, h.address, x, 2.975, z - 2.441, 2.36, 0.393, Math.PI, '#183e45', '#ffe7a7')
    plate(root, h.address.split(' ')[0], postX, 1.319, -33.491, 0.31, 0.122, Math.PI)
  }
  pools(root, 0x1f1a24, 0.58, [
    [x, 0.196, -30.452, 3.7, 1.087],
    [postX, 0.122, -33.16, 0.89, 0.48],
  ])
  pools(
    root,
    0xffbe6e,
    0.53,
    [-1, 1].map((d) => [x + d * 1.18, 0.262, z - 0.82, 1.87, 1.62]),
  )
}

function landscape(root: T.Group, x: number, y: number, z: number, style: number) {
  const a = group(root, x, y, z)
  box(a, oak, 0, 0, 0, 1.32, 0.95, 0.079)
  box(a, linen, 0, 0, -0.049, 1.21, 0.84, 0.045)
  box(a, style % 2 ? 0x72adba : 0x9180a1, 0, 0, -0.081, 1.056, 0.701, 0.023)
  ball(a, brass, 0.24, 0.127, -0.103, 0.101, 0.101, 0.012)
  for (let j = 0; j < 3; j++)
    ball(
      a,
      [0x617986, 0x415d65, 0x35526a][j],
      -0.27 + j * 0.21,
      -0.133 - 0.041 * j,
      -0.109 - j * 0.012,
      0.244 + j * 0.048,
      0.186,
      0.011,
    )
  box(a, 0x377c80, 0, -0.253, -0.158, 1.053, 0.201, 0.022)
}

function bookcase(a: T.Group, x: number, z: number) {
  box(a, dark, x, 1.556, z, 0.6, 2.634, 2.754)
  for (let j = 0; j < 6; j++) {
    const y = 0.3 + j * 0.49
    box(a, oak, x, y, z, 0.702, 0.077, 2.97)
    if (j === 5) continue
    for (let k = 0; k < 12; k++) {
      const height = 0.26 + ((k * j + 3 * j + k * 2) % 5) * 0.034
      box(
        a,
        [0xf5d28b, 0x874c4a, 0x719588, 0x466288, 0xdeb291][(k + j) % 5],
        x - Math.sign(x) * 0.316,
        y + 0.038 + height / 2,
        z - 1.204 + k * 0.216,
        0.23,
        height,
        0.156,
      )
    }
  }
}

function couch(a: T.Group, x: number, z: number, colour: number) {
  const d = Math.sign(x)
  box(a, dark, x, 0.446, z, 1.02, 0.39, 3.21)
  box(a, colour, x + d * 0.393, 0.982, z, 0.373, 0.99, 3.27, 1)
  for (let j = -1; j <= 1; j++) {
    box(a, colour, x - d * 0.141, 0.687, z + j * 0.93, 0.857, 0.256, 0.89, 1)
    box(a, colour, x + d * 0.201, 1.11, z + j * 0.93, 0.24, 0.74, 0.882, 1).rotation.z = -0.14 * d
  }
  for (const k of [-1, 1]) {
    box(a, colour, x, 0.845, z + k * 1.503, 1.092, 0.551, 0.243, 1)
    box(a, k < 0 ? 0xf2cb78 : linen, x - 0.09 * d, 1.037, z + k * 1.06, 0.249, 0.524, 0.542, 1).rotation.x =
      0.33 * k
  }
}

function inside(root: T.Group, a: T.Group, h: Home, style: number) {
  const [colour, , accent] = paint[style]
  box(a, 0xe1cdb1, 0, 3.783, -17.258, 11.312, 0.122, 21.83)
  box(a, 0x825a4a, 0, 0.143, -26.14, 11.212, 0.156, 4.376)
  for (let k = 0; k < 7; k++) {
    const z = frontZ + 0.309 + k * 0.616
    box(a, k % 2 ? 0x936858 : 0x976f5d, 0, 0.214, z, 11.181, 0.018, 0.603)
    for (let m = 0; m < 3; m++) box(a, dark, -5.14 + (k % 3) * 1.26 + m * 3.92, 0.224, z, 0.016, 0.006, 0.594)
  }
  for (const d of [-1, 1]) {
    box(a, colour, d * (wall + 0.067), 1.916, -26.471, 0.134, 3.749, 3.742)
    for (const y of [0.38, 1.28, 3.571]) box(a, linen, d * (wall - 0.042), y, -26.471, 0.109, 0.092, 3.742)
  }
  portal(a, h.arch, archZ, archWidth, style % 2 === 0 ? 0x64857d : 0x766585)
  portal(a, h.door, doorZ, doorWidth, colour)
  const rug = frontRunner
  box(a, accent, h.front, 0.237, rug.z, rug.width, 0.026, rug.depth)
  for (const d of [-1, 1]) {
    box(a, linen, h.front + d * 0.997, 0.252, rug.z, 0.038, 0.006, 3.93)
    for (let j = 0; j < 3; j++)
      box(a, j === 1 ? linen : brass, h.front, 0.254, rug.z + d * (1.67 + j * 0.12), 2.032, 0.008, 0.035)
  }
  for (let j = 0; j < 5; j++)
    box(a, 0xccac75, h.front, 0.254, rug.z + j * 0.618 - 1.23, 0.216, 0.008, 0.216).rotation.y = Math.PI / 4

  const side = h.side
  // Gallery wall above the hall console and a bench by the entrance.
  const x = h.arch > 0 ? -3.73 : 3.73
  landscape(a, x, 2.044, archZ - 0.211, style)
  box(a, oak, x, 1.011, archZ - 0.617, 1.923, 0.176, 0.761)
  for (const d of [-1, 1])
    for (const m of [-1, 1]) box(a, dark, x + d * 0.816, 0.571, archZ - 0.606 + m * 0.26, 0.119, 0.756, 0.114)
  tube(a, 0x4d8092, x, 1.286, archZ - 0.617, 0.17, 0.394, 0.62)
  for (let j = 0; j < 5; j++) {
    const m = 0.196 * Math.cos(j * 1.39),
      y = 1.699 + (j % 3) * 0.09
    line(a, 0x5d8970, [x, 1.432, archZ - 0.604], [x + m, y, archZ - 0.674], 0.016)
    ball(a, j % 2 ? 0xdf876e : 0xffbf62, x + m, y, archZ - 0.674, 0.069)
  }
  const benchX = side * 4.971
  box(a, oak, benchX, 0.483, -25.89, 0.872, 0.49, 2.72)
  box(a, accent, benchX, 0.776, -25.89, 0.922, 0.22, 2.73, 1)
  for (let j = -1; j <= 1; j++) {
    const z = -25.89 + j * 0.79
    box(a, oak, side * 5.435, 2.408, z, 0.137, 0.205, 0.891)
    ball(a, brass, side * 5.342, 2.363, z, 0.068)
    box(a, [0x566e88, 0x9c5d55, 0xc29b4d][j + 1], side * 5.334, 1.74, z, 0.198, 1.014, 0.469, 1)
    for (const d of [-1, 1]) box(a, linen, side * 5.207, 1.784, z + d * 0.071, 0.031, 0.637, 0.021)
  }
  fern(a, -side * 4.92, -26.314, 2.16, 0xb06951)
  couch(a, side * 4.923, -20.018, accent)
  bookcase(a, -side * 5.212, -20.02)
  fern(a, -side * 4.704, -18.403, 1.52, 0x496f74)
  const paintingX = h.door >= 0 ? -3.179 : 3.179
  landscape(a, paintingX, 2.169, doorZ - 0.167, (style + 1) % 6)

  for (const [cx, cz] of [
    [h.front, -25.7],
    [h.arch, -20.232],
    [0, -13.536],
  ]) {
    tube(a, brass, cx, 3.397, cz, 0.032, 0.651)
    tube(a, accent, cx, 3.041, cz, 0.408, 0.354, 0.49)
    tube(root, linen, cx, 2.865, cz, 0.405, 0.049).material = glass
    tube(a, brass, cx, 2.847, cz, 0.097, 0.093)
  }
  for (const d of [-1, 1]) {
    const cx = h.door + d * 1.447
    lamp(root, a, cx, 2.134, doorZ - 0.125)
    for (const m of [-1, 1]) {
      box(a, brass, cx + m * 0.142, 0.245, -21.47, 0.07, 0.028, 0.097)
    }
  }
  // A working toy railway marks the moving danger in the lounge.
  for (let k = 0; k < 27; k++) box(a, oak, -3.511 + k * 0.267, 0.238, archZ + 1.03, 0.095, 0.024, 0.466)
  for (const d of [-1, 1]) box(a, 0x8a8c92, 0, 0.251, archZ + 1.03 + d * 0.146, 7.314, 0.033, 0.029)
  pools(root, 0x160f29, 0.64, [
    [side * 4.773, 0.229, -20.018, 1.174, 2.275],
    [-side * 5.11, 0.229, -20.025, 1.384, 2.112],
    [x, 0.229, archZ - 0.619, 1.347, 0.858],
  ])
  pools(root, 0xffc38c, 0.43, [
    [h.front, 0.26, -25.7, 2.76, 3.23],
    [h.arch, 0.258, -20.232, 3.46, 2.02],
    [h.door, 0.253, -18.216, 2.96, 1.32],
  ])
}

// Build one lot when its owner is first viewed. Moving pieces stay separate
// while the house shell and furniture share a single vertex-coloured mesh.
export class HomeScene {
  root: T.Group
  private front: T.Group
  private bedroom: T.Group
  private covers: T.Group
  private sleeve: T.Group
  private divider: T.Group
  private pet: ReturnType<typeof seatPet>
  constructor(
    parent: T.Group,
    private h: Home,
    style: number,
  ) {
    const root = (this.root = group(parent, h.x, 0, h.z))
    root.name = h.address
    const a = group(root)
    facade(root, a, h, style)
    inside(root, a, h, style)
    batch(a)
    this.pet = seatPet(root, h, style)
    const divider = (this.divider = group(root, h.arch, 0, archZ))
    divider.name = 'hall-screen'
    const w = screenWidth
    box(divider, 0xc69665, 0, 1.51, 0, w, 2.57, 0.089)
    box(divider, 0x306c6b, 0, 0.68, 0, w - 0.093, 0.699, 0.103)
    for (const d of [-1, 1]) {
      box(divider, oak, d * (w / 2 - 0.036), 1.51, 0, 0.079, 2.57, 0.157)
      box(divider, oak, d * w * 0.185, 1.902, 0, 0.032, 1.67, 0.125)
      box(divider, brass, d * (w / 2 - 0.124), 1.39, 0, 0.049, 0.27, 0.153)
    }
    for (let j = 0; j < 5; j++) box(divider, oak, 0, 1.08 + j * 0.413, 0, w, 0.05, 0.12)
    for (let j = 0; j < 3; j++)
      box(divider, brass, (j - 1) * 0.285, 0.68, 0, 0.152, 0.152, 0.11).rotation.z = 0.785
    batch(divider)
    this.front = makeDoor(root, h, true, paint[style][1], style)
    this.bedroom = makeDoor(root, h, false, 0x92644c, style)
    const covers = (this.covers = group(root, -0.839 * h.side, 1.154, -10.306))
    ball(covers, paint[style][0], 0, 0, 0, 0.662, 0.282, 0.947)
    ball(covers, linen, 0, 0.085, 0.664, 0.587, 0.173, 0.153)
    batch(covers)
    const sleeve = (this.sleeve = group(root, -0.46 * h.side, 1.277, -9.396))
    ball(sleeve, paint[style][0], -0.151 * h.side, 0.032, -0.156, 0.137, 0.113, 0.32)
    ball(sleeve, 0xd4936c, 0, 0.089, 0.126, 0.111, 0.083, 0.156)
    for (let j = 0; j < 4; j++) ball(sleeve, 0xe8ac84, (j - 1.5) * 0.052, 0.063, 0.23, 0.028, 0.056, 0.081)
    batch(sleeve)
  }
  update(room: Bedroom, t: number) {
    const state = room.home!
    const d = this.h.side
    this.pet(state.pet, t)
    this.divider.visible = !!state.screen
    this.divider.position.x = this.h.arch + ((state.screen || 0) * (archWidth - screenWidth)) / 2
    this.front.rotation.y = -d * (room.done === 0 ? 0.18 * room.charge : 1.61 * smooth(state.frontOpen))
    this.bedroom.rotation.y = -d * (room.done === 3 ? 0.18 * room.charge : 1.61 * smooth(state.bedroomOpen))
    const u = smooth(Math.min(1, state.tuck * 1.65))
    this.covers.visible = this.sleeve.visible = state.tuck > 0
    this.covers.scale.z = 0.48 + 0.52 * u
    this.covers.position.z = -10.48 + u * 0.677
    this.covers.scale.y = 0.33 + 0.67 * u + Math.sin(t * 0.005) * 0.042
    this.sleeve.position.z = -10.47 + u * 1.031
    this.sleeve.rotation.y = -d * (0.64 - u * 0.32)
    this.sleeve.position.y = 1.323 + Math.sin(Math.PI * u) * 0.216
  }
}
