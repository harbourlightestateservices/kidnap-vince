import * as T from 'three'
import { box, tube, group, pools } from './art'
import { bud, ceilingFan, trailingPlant } from './venue-furnishings'
import { handPaintedSign } from './venue-menus'

const { PI, cos, sin } = Math
const dark = 0x26363f,
  wood = 0x925333,
  walnut = 0x5b3327,
  brass = 0xc68141,
  gold = 0xf8c36e,
  glow = 0xffecb2
const ivory = 0xf7e4c4,
  teal = 0x217874,
  marine = 0x225368,
  cherry = 0xcd4e3e,
  mint = 0x90d4c8
const sides = [-1, 1]

function frame(g: T.Group, x: number, y: number, z: number, w: number, h: number, c: number) {
  for (const d of sides) {
    box(g, c, x + d * (w / 2 + 0.072), y, z, 0.151, h + 0.276, 0.133)
    box(g, c, x, y + d * (h / 2 + 0.062), z, w, 0.142, 0.149)
    box(g, brass, x + d * (w / 2 + 0.076), y, z - 0.085, 0.054, h + 0.131, 0.047)
  }
}

function wainscot(g: T.Group, c: number, width: number, z: number, start: number, end: number) {
  const len = start - end
  box(g, c, 0, 0.766, z, width, 1.284, 0.083)
  for (const d of sides) {
    box(g, c, 9.89 * d, 0.767, (start + end) / 2, 0.127, 1.351, len)
    box(g, brass, 9.78 * d, 1.433, (start + end) / 2, 0.234, 0.112, len)
    box(g, dark, 9.779 * d, 0.219, (start + end) / 2, 0.223, 0.129, len)
    for (let j = 0; j < Math.ceil(len); j++) box(g, walnut, 9.781 * d, 0.804, start - j, 0.086, 1.062, 0.093)
  }
  box(g, brass, 0, 1.437, z - 0.068, width, 0.1, 0.142)
  box(g, dark, 0, 0.217, z - 0.092, width, 0.13, 0.211)
}

function rafter(g: T.Group, z: number, c: number, high = false) {
  const y = high ? 4.992 : 4.855
  box(g, c, 0, y, z, 19.937, 0.336, 0.275)
  box(g, walnut, 0, y - 0.15, z, 19.946, 0.115, 0.334)
  for (const s of sides) {
    box(g, c, s * 9.823, 2.482, z, 0.264, 4.892, 0.245)
    box(g, c, s * 8.937, y - 0.908, z, 0.212, 2.412, 0.218).rotation.z = s * 0.78
    for (const i of [6, 9.39]) {
      box(g, dark, s * i, y, z, 0.233, 0.418, 0.331)
      bud(g, brass, s * i, y, z - 0.182, 0.074, 0.081, 0.072)
    }
  }
}

function booth(g: T.Group, d: number, z: number, c: number, top: number) {
  // The banquettes sit against the outer walls, beyond the pickup line.
  const x = 8.392 * d
  box(g, walnut, x, 0.376, z, 2.439, 0.453, 2.576)
  box(g, c, x, 0.626, z, 2.487, 0.178, 2.632)
  box(g, walnut, x + 1.213 * d, 0.875, z, 0.168, 1.449, 2.622)
  for (let j = -2; j <= 2; j++) {
    box(g, c, x + 1.095 * d, 1.088, z + j * 0.509, 0.179, 0.869, 0.489)
    bud(g, brass, x + 0.985 * d, 1.119, z + j * 0.509, 0.032, 0.048, 0.048)
  }
  const t = x - 1.029 * d
  tube(g, dark, t, 0.611, z, 0.084, 0.884)
  tube(g, dark, t, 0.227, z, 0.456, 0.107, 0.73)
  box(g, brass, t, 1.031, z, 1.31, 0.088, 2.314)
  box(g, top, t, 1.087, z, 1.331, 0.066, 2.378)
  for (const s of sides) {
    tube(g, ivory, t, 1.24, z + s * 0.646, 0.098, 0.248, 1.188)
    tube(g, c, t, 1.227, z + s * 0.646, 0.114, 0.088)
  }
  box(g, dark, t, 1.232, z, 0.213, 0.226, 0.341)
  box(g, ivory, t, 1.277, z, 0.218, 0.194, 0.281)
}

function marketCabinet(g: T.Group, x: number, z: number, k: number) {
  const glass = 0x9cc7c6
  for (const d of sides) {
    for (const s of sides) box(g, brass, x + s * 0.886, 1.604, z + d * 0.331, 0.047, 0.771, 0.052)
    box(g, glass, x, 1.562, z + d * 0.325, 1.774, 0.029, 0.049)
  }
  for (let j = 0; j < 2; j++) {
    const y = 1.252 + 0.333 * j
    box(g, dark, x, y, z, 1.802, 0.059, 0.721)
    for (let i = -2; i <= 2; i++) {
      const xx = x + i * 0.336
      const cream = (j + i) % 3 === 0
      if (k === 1) {
        tube(g, 0x9f5733, xx, y + 0.089, z, 0.124, 0.107, 1.083)
        bud(g, cream ? 0xf3bc70 : 0x794332, xx, y + 0.172, z, 0.181, 0.112, 0.181)
        for (let n = 0; n < 3; n++)
          bud(
            g,
            cream ? 0x8d4c32 : 0xdba36a,
            xx + 0.069 * cos(n * 2),
            y + 0.242,
            z + 0.072 * sin(n * 2),
            0.032,
          )
      } else {
        bud(g, 0xd79750, xx, y + 0.143, z, 0.156, 0.138, 0.258)
        for (let n = -1; n <= 1; n++)
          box(g, ivory, xx + 0.068 * n, y + 0.219, z - 0.127, 0.032, 0.027, 0.177).rotation.x = -0.38
      }
    }
  }
  box(g, glass, x, 1.989, z, 1.895, 0.055, 0.779)
  box(g, glow, x, 1.949, z, 1.813, 0.043, 0.27)
}

function canopy(g: T.Group, d: number, k: number) {
  const x = 6.111 * d
  const c = k === 3 ? cherry : k === 5 ? mint : k === 7 ? walnut : teal
  for (let j = 0; j < 12; j++) {
    const xx = x + (j - 5.5) * 0.555
    const paint = j % 2 ? ivory : c
    box(g, paint, xx, 4.741, -13.744, 0.556, 0.069, 1.909).rotation.x = -0.224
    box(g, paint, xx, 4.357, -14.664, 0.556, 0.355, 0.135)
    bud(g, paint, xx, 4.191, -14.651, 0.331, 0.178, 0.102)
  }
  box(g, brass, x, 4.483, -14.726, 6.672, 0.06, 0.046)
}

function coffee(g: T.Group) {
  const counter = group(g, -3.11, 1.221, -16.142)
  box(counter, dark, 0, 0.092, 0, 0.627, 0.163, 0.536)
  tube(counter, brass, 0, 0.34, 0, 0.24, 0.457)
  tube(counter, walnut, 0, 0.746, 0, 0.186, 0.427, 1.556)
  tube(counter, dark, 0, 0.971, 0, 0.294, 0.069)
  box(counter, dark, 0, 0.461, -0.242, 0.155, 0.179, 0.195)
  for (const d of sides) box(counter, gold, d * 0.17, 0.246, -0.203, 0.026, 0.139, 0.039)
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 7; i++) {
      const x = 2.876 + i * 0.391,
        y = 1.474 + row * 0.61
      box(g, (i + row) % 3 === 0 ? gold : teal, x, y, -13.431, 0.157, 0.116, 0.028)
      box(g, ivory, x, y + 0.153, -13.415, 0.172, 0.021, 0.028)
    }
  for (const d of sides) {
    const x = 5.086 * d
    for (const e of sides)
      box(g, brass, x + e * 0.192, 4.142, -15.661, 0.018, 1.968, 0.018).rotation.z = e * 0.111
    trailingPlant(g, x, 3.22, -15.661, 0xba6542)
  }
  marketCabinet(g, 1.913, -16.419, 1)
}

function fries(g: T.Group) {
  for (const d of sides) {
    const x = d * 5.519
    for (let i = 0; i < 16; i++) {
      const t = (i * PI) / 8
      box(
        g,
        i % 4 === 0 || i % 4 === 1 ? cherry : ivory,
        x + 0.683 * sin(t),
        2.532 + 0.683 * cos(t),
        -13.29,
        0.337,
        0.29,
        0.172,
      ).rotation.z = -t
    }
    for (const s of sides) {
      const xx = x + s * 1.17
      box(g, ivory, xx, 3.625, -13.269, 0.049, 1.718, 0.046)
      bud(g, s === d ? cherry : marine, xx, 2.95, -13.292, 0.212, 0.453, 0.19)
      tube(g, ivory, xx, 2.902, -13.296, 0.199, 0.127)
    }
  }
  const tray = group(g, -2.251, 1.229, -16.41)
  for (let j = -1; j <= 1; j++) {
    const unit = group(tray, j * 0.437, 0, 0)
    box(unit, ivory, 0, 0.202, 0, 0.315, 0.353, 0.293)
    for (let n = -1; n <= 1; n++) {
      box(unit, redPaint(n), n * 0.092, 0.214, -0.147, 0.06, 0.323, 0.012)
      for (let i = 0; i < 4; i++)
        box(
          unit,
          (i + n) % 2 ? gold : 0xe99639,
          n * 0.088,
          0.428 + 0.026 * i,
          i * 0.062 - 0.092,
          0.052,
          0.321,
          0.058,
        ).rotation.z = 0.191 * sin(i * 2 + n)
    }
  }
}
function redPaint(n: number) {
  return n === 0 ? marine : cherry
}

function sundaes(g: T.Group) {
  for (const d of sides) {
    const x = 5.132 * d
    tube(g, 0xd4954b, x, 2.28, -13.763, 0.102, 1.608, 6.131)
    for (let i = 0; i < 3; i++)
      bud(
        g,
        [0xa4cbd4, 0xffe0b2, 0xe3758e][i],
        x + (i - 1) * 0.32,
        3.226 + 0.513 * (i === 1 ? 1 : 0),
        -13.81,
        0.497,
        0.508,
        0.48,
      )
    bud(g, cherry, x + 0.014, 4.079, -13.952, 0.158)
  }
  for (let j = 0; j < 4; j++) {
    const x = -4.487 - 0.29 * j
    tube(g, dark, x, 1.388, -16.328, 0.115, 0.324)
    tube(g, 0xe1a458, x, 1.66, -16.328, 0.028, 0.386, 4.5)
    bud(g, [mint, 0xffd9d1, cherry, 0x814135][j], x, 1.877, -16.328, 0.161, 0.134, 0.159)
  }
}

function bakery(g: T.Group) {
  marketCabinet(g, -2.929, -16.381, 7)
  const x = 4.85
  for (let i = -2; i <= 2; i++)
    bud(g, 0xc8833e, x + 0.14 * i, 1.832, -16.355, 0.129, 0.699, 0.132).rotation.z = -0.164 * i
  tube(g, 0xa96b32, x, 1.452, -16.36, 0.321, 0.461, 1.509)
  for (let i = 0; i < 3; i++) tube(g, 0xdeb474, x, 1.335 + 0.142 * i, -16.36, 0.387 + 0.047 * i, 0.047)
}

function eatery(g: T.Group, lights: T.Group, k: number) {
  const tint = k === 1 ? teal : k === 3 ? marine : k === 5 ? 0xdd8098 : 0x935133
  const side = k === 3 || k === 5 ? -1 : 1
  const top = k === 5 ? ivory : 0xc89066
  const joist = k === 5 ? 0x916368 : walnut
  wainscot(g, joist, 19.92, -12.967, -12.936, -24.31)
  for (let i = -12; i <= 12; i++)
    box(g, i % 4 === 0 ? wood : joist, i * 0.796, 5.073, -18.59, 0.137, 0.214, 11.272)
  for (const z of [-14.979, -18.185, -21.45]) rafter(g, z, joist, true)
  frame(g, 0, 3.032, -12.922, 14.979, 3.596, wood)
  for (const d of sides) {
    booth(g, d, -19.605, tint, top)
    canopy(g, d, k)
    const x = 2.241 * d
    box(g, brass, x, 0.728, -16.937, 0.063, 0.784, 0.066)
    for (let n = 0; n < 3; n++) bud(g, gold, x, 0.446 + n * 0.284, -16.981, 0.049, 0.049, 0.033)
    box(g, ivory, x, 0.368, -16.961, 4.302, 0.044, 0.057)
    for (const s of sides) {
      const cx = d * (3.05 + s * 0.238)
      box(g, brass, cx, 3.148, -16.431, 0.049, 0.439, 0.044).rotation.z = s * 0.493
    }
  }
  // Narrow border around the pickup instruction and a brass toe rail.
  frame(g, 0, 0.807, -16.922, 1.224, 0.356, brass)
  box(g, brass, side * 0.78, 1.113, -16.951, 10.534, 0.049, 0.051)
  for (let i = -4; i <= 4; i++) {
    const x = i * 1.033 + side * 0.78
    box(g, dark, x, 0.349, -17.053, 0.078, 0.071, 0.313)
  }
  box(g, brass, side * 0.78, 0.366, -17.175, 9.036, 0.079, 0.094)
  pools(
    lights,
    0x201821,
    0.557,
    sides.map((d) => [d * 8.575, 0.162, -19.71, 2.45, 2.137]),
  )
  if (k === 1) coffee(g)
  else if (k === 3) fries(g)
  else if (k === 5) sundaes(g)
  else bakery(g)
}

function crest(g: T.Group, x: number, y: number, z: number, yaw: number, axe: boolean) {
  const plate = group(g, x, y, z)
  plate.rotation.y = yaw
  tube(plate, dark, 0, 0, 0, 0.874, 0.15).rotation.x = PI / 2
  tube(plate, axe ? marine : cherry, 0, 0, -0.086, 0.775, 0.089).rotation.x = PI / 2
  for (let i = 0; i < 12; i++)
    bud(plate, gold, 0.813 * sin((i * PI) / 6), 0.813 * cos((i * PI) / 6), -0.091, 0.034)
  if (axe)
    for (const d of sides) {
      const arm = group(plate, 0, 0, -0.217 + d * 0.047)
      arm.rotation.z = d * 0.689
      box(arm, gold, 0, 0, 0, 0.084, 1.331, 0.072)
      box(arm, ivory, -d * 0.138, 0.484, 0, 0.367, 0.239, 0.094)
      box(arm, 0xaabfc2, -d * 0.345, 0.483, 0, 0.093, 0.351, 0.087)
    }
  else {
    for (let i = 0; i < 5; i++) {
      const t = i * PI * 0.4
      box(plate, gold, 0.317 * sin(t), 0.317 * cos(t), -0.144, 0.173, 0.62, 0.052).rotation.z = -t
      bud(plate, ivory, 0.577 * sin(t), 0.577 * cos(t), -0.198, 0.096)
    }
    tube(plate, brass, 0, 0, -0.158, 0.349, 0.072).rotation.x = PI / 2
  }
}

function timberHall(g: T.Group, lights: T.Group) {
  const shadows: number[][] = []
  // A narrow truss above the six lanes carries the work lights. No
  // beams, mesh fencing or lamps protrude into the throwing lanes.
  frame(g, 0, 4.59, -7.902, 12.479, 0.893, dark)
  for (let j = -8; j <= 8; j++) {
    const x = j * 0.733
    box(g, 0x49342e, x, 5.11, -14.91, 0.332, 0.136, 18.335)
    box(g, wood, x, 4.974, -14.91, 0.103, 0.159, 18.335)
  }
  for (const z of [-9.493, -12.288, -15.518, -18.774, -22.05]) rafter(g, z, walnut, true)
  for (const side of sides) {
    const edge = 6.638 * side
    box(g, dark, edge, 0.432, -12.109, 0.168, 0.641, 8.955)
    box(g, brass, edge, 0.764, -12.109, 0.198, 0.072, 9.121)
    box(g, walnut, edge, 1.295, -12.109, 0.097, 0.106, 9.134)
    for (let j = 0; j <= 7; j++) {
      const z = -7.648 - j * 1.273
      box(g, dark, edge, 0.744, z, 0.147, 1.23, 0.157)
      bud(g, gold, edge, 1.382, z, 0.089, 0.075, 0.104)
      if (j < 7) box(g, wood, edge, 0.462, z - 0.631, 0.194, 0.434, 1.106)
    }
    const wall = 9.882 * side
    for (let j = 0; j < 23; j++) {
      const z = -5.02 - j * 0.839
      box(g, j % 3 === 0 ? 0x794428 : 0x975d37, wall, 2.603, z, 0.193, 4.91, 0.803)
    }
    for (const y of [0.492, 2.123, 4.08]) box(g, dark, side * 9.72, y, -14.436, 0.17, 0.171, 19.476)
    for (const z of [-8.721, -14.136, -19.852]) {
      const x = 8.276 * side
      box(g, dark, x, 4.515, z, 0.081, 1.065, 0.084)
      tube(g, marine, x, 3.812, z, 0.397, 0.345, 0.348)
      tube(g, glow, x, 3.623, z, 0.377, 0.053)
      crest(g, 9.571 * side, 3.088, z, (side * PI) / 2, true)
      shadows.push([x, 0.166, z, 1.459, 1.597])
    }
    // A stack of rounds and a spare rack fill the protected return aisle.
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4 - i; j++) {
        const x = (8.037 + (j - (3 - i) * 0.5) * 0.492) * side
        const y = 0.406 + i * 0.427
        tube(g, walnut, x, y, -7.011, 0.253, 1.616).rotation.x = PI / 2
        tube(g, 0xd09358, x, y, -7.843, 0.218, 0.058).rotation.x = PI / 2
        tube(g, wood, x, y, -7.877, 0.097, 0.029).rotation.x = PI / 2
      }
    crest(g, 8.092 * side, 3.059, -7.915, 0, true)
    box(g, dark, 8.143 * side, 3.001, -7.653, 2.746, 3.937, 0.243)
    for (let j = 0; j < 4; j++) box(g, wood, side * (7.218 + j * 0.56), 3.082, -7.819, 0.523, 3.782, 0.117)
    for (const z of [-10.35, -16.749]) {
      box(g, walnut, 8.885 * side, 0.514, z, 0.779, 0.131, 2.55)
      for (const e of sides) box(g, dark, 8.885 * side, 0.34, z + 1.082 * e, 0.678, 0.347, 0.154)
      box(g, wood, 9.213 * side, 0.967, z, 0.141, 0.766, 2.584).rotation.z = -side * 0.113
    }
  }
  pools(lights, 0xffbf79, 0.357, shadows)
}

function rodeoHall(g: T.Group, lights: T.Group) {
  frame(g, 0, 3.219, -4.337, 10.149, 1.77, walnut)
  for (let i = -10; i <= 10; i++) {
    box(g, i % 2 ? 0x5c3928 : 0x764630, i * 0.955, 5.074, -14.63, 0.896, 0.135, 19.575)
  }
  for (const d of sides) {
    crest(g, 7.079 * d, 3.182, -4.551, 0, false)
    for (let i = 0; i < 5; i++) {
      const z = -6 - i * 3.836
      box(g, walnut, d * 9.593, 2.412, z, 0.345, 4.713, 0.315)
      box(g, wood, d * 8.746, 3.951, z, 0.227, 2.497, 0.268).rotation.z = 0.795 * d
      box(g, brass, d * 9.593, 2.636, z, 0.396, 0.173, 0.373)
      box(g, dark, d * 6.545, 4.84, z, 0.415, 0.45, 0.35)
      bud(g, glow, d * 6.545, 3.479, z, 0.192, 0.159, 0.191)
      if (i === 4) continue
      const shade = i % 2 === 0 ? 0xaf4134 : marine
      const zz = z - 1.925
      box(g, shade, 9.662 * d, 3.08, zz, 0.131, 2.583, 2.321)
      box(g, ivory, 9.569 * d, 3.906, zz, 0.063, 0.137, 2.269)
      for (const side of sides)
        box(g, ivory, 9.56 * d, 2.26, zz + 0.526 * side, 0.073, 0.112, 1.192).rotation.x = 0.361 * side
      crest(g, 9.486 * d, 3.055, zz, (d * PI) / 2, false)
    }
    box(g, walnut, d * 9.654, 2.733, -14.551, 0.181, 0.133, 19.71)
    box(g, walnut, d * 9.665, 0.333, -14.551, 0.201, 0.322, 19.53)
    for (let i = 0; i < 11; i++) {
      const x = d * (0.397 + i * 0.809)
      bud(g, glow, x, 4.679 + 0.22 * (i / 10) ** 2, -4.485, 0.078, 0.093, 0.092)
    }
    for (const row of [-10, -17]) {
      const x = 7.673 * d
      box(g, walnut, x, 0.559, row, 0.849, 0.097, 4.171)
      for (const side of sides) box(g, dark, x, 0.366, row + side * 1.668, 0.657, 0.41, 0.222)
      for (let j = 0; j < 4; j++) {
        box(g, 0xb77743, x, 0.671, row + (j - 1.5) * 1.031, 0.793, 0.157, 0.989)
        box(g, wood, x + 0.369 * d, 1.027, row + (j - 1.5) * 1.031, 0.145, 0.861, 0.982).rotation.z =
          -d * 0.148
      }
    }
  }
  pools(
    lights,
    0xffb65b,
    0.26,
    sides.flatMap((d) => [-9.91, -13.75, -17.63].map((z) => [d * 6.57, 0.162, z, 1.557, 2.502])),
  )
}

export function dressStop(g: T.Group, lights: T.Group, k: number) {
  if (k === 2 || k === 6 || k === 9) return
  const food = k % 2 === 1
  handPaintedSign(lights, k)
  if (food) eatery(g, lights, k)
  else if (k === 4) timberHall(g, lights)
  else if (k === 8) rodeoHall(g, lights)
  ceilingFan(
    g,
    lights,
    k,
    food ? -15.395 : k === 4 ? -13.511 : -13.792,
    food ? 4.236 : 4.325,
    5.118,
    food ? wood : walnut,
  )
}
