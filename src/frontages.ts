import type { Block } from './districts'
import type { Place } from '../shared/city'
import { raceHall } from './frontages-harbour'

const rust = 0xc5573c,
  night = 0x192f40,
  jade = 0x297b76,
  ivory = 0xffedc8,
  honey = 0xffba46,
  iron = 0x334452,
  granite = 0x837d76,
  pine = 0x39724c,
  lettuce = 0xa6be58,
  rose = 0xe95d69,
  glass = 0x385a69
const blue = 0x347e9d,
  timber = 0x9a5c37
const { PI } = Math

// Readable silhouettes even at the end of the street. All the new details
// share each block's existing instanced primitives, including the storefronts.
export function waterTower(b: Block, x: number, y: number, z: number, paint = timber) {
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) b.box(iron, x + side * 0.88, y + 1.35, z + end * 0.88, 0.15, 2.7, 0.15)
    b.box(iron, x, y + 1.42, z + side * 0.88, 0.108, 2.91, 0.108, 0, 0, side * 0.68)
    b.box(iron, x + side * 0.88, y + 1.42, z, 0.108, 2.91, 0.108, 0, side * 0.68)
  }
  b.shape(1, paint, x, y + 4, z, 1.62, 3, 1.62)
  for (const dy of [2.64, 4.03, 5.41]) b.shape(1, iron, x, y + dy, z, 1.69, 0.13, 1.69)
  b.shape(3, iron, x, y + 5.96, z, 1.84, 1.02, 1.84)
}

function balcony(b: Block, x: number, y: number, z: number, d: number, accent: number) {
  b.box(granite, x, y, z - 0.56 * d, 3.88, 0.23, 1.17)
  b.box(iron, x, y + 0.92, z - 1.1 * d, 3.89, 0.088, 0.072)
  b.box(iron, x, y + 0.44, z - 1.1 * d, 3.89, 0.056, 0.056)
  for (let j = -3; j <= 3; j++) b.box(iron, x + j * 0.62, y + 0.456, z - 1.09 * d, 0.053, 0.925, 0.065)
  for (const s of [-1, 1]) b.box(iron, x + s * 1.856, y + 0.92, z - 0.57 * d, 0.07, 0.08, 1.02)
  b.box(accent, x + 0.93, y + 0.75, z - 1.18 * d, 1.23, 0.38, 0.51)
  for (let k = 0; k < 3; k++)
    b.shape(2, k === 1 ? lettuce : pine, x + 0.51 + k * 0.36, y + 0.96, z - 1.2 * d, 0.29, 0.26, 0.33)
}

export function masonry(b: Block, x: number, z: number, w: number, h: number, d: number, seed: number) {
  const hue = [rust, blue, jade, honey][seed % 4]
  const awning = seed % 2 === 0
  const floor = h > 10 ? 7.37 : 4.31
  if (seed % 3 === 1) balcony(b, x, floor, z, d, hue)
  if (seed % 5 === 1) waterTower(b, x + 2.2, h + 0.54, z + 8 * d)
  if (seed % 5 === 0) {
    b.box(iron, x - 3.5, h + 1.38, z + 6 * d, 1.22, 2.8, 1.2)
    b.box(iron, x - 3.5, h + 2.84, z + 6 * d, 1.58, 0.25, 1.57)
  }
  for (const s of [-1, 1]) {
    const edge = x + s * w * 0.5
    b.box(ivory, edge - s * 0.14, h * 0.5, z - d * 0.09, 0.224, h, 0.24)
    b.box(granite, edge - s * 0.24, 1.81, z - d * 0.29, 0.48, 3.64, 0.27)
    b.box(granite, edge, 1.55, z + 7 * d, 0.1, 3.1, 14)
    for (let level = 4.99; level < h - 1; level += 3.07) {
      b.box(granite, edge + s * 0.076, level - 1.04, z + 7 * d, 0.15, 0.126, 14.03)
      for (let j = 0; j < 3; j++) {
        const zz = z + (2.12 + j * 4.863) * d
        b.box(iron, edge + s * 0.043, level, zz, 0.155, 1.92, 2.21)
        b.box((level + j + seed) % 5 < 1 ? 0xe2af71 : glass, edge + s * 0.13, level, zz, 0.078, 1.59, 1.92)
        b.box(ivory, edge + s * 0.191, level, zz, 0.057, 1.6, 0.084)
        b.box(ivory, edge + s * 0.175, level - 0.91, zz, 0.43, 0.14, 2.28)
      }
    }
    b.box(hue, x + s * 1.12, 1.9, z - d * 0.25, 0.13, 2.88, 0.15)
  }
  if (awning) {
    for (let j = 1; j < 12; j += 2) {
      const xx = x + ((j - 5.5) * (w - 0.55)) / 12
      b.box(ivory, xx, 3.128, z - 0.778 * d, (w - 0.55) / 13, 0.272, 1.74, 0, -d * 0.29)
    }
    b.box(iron, x, 2.84, z - d * 1.57, w - 0.54, 0.086, 0.072)
  }
  if (seed % 3 === 0) {
    // Exterior fire escape along the side of a block.
    for (let y = 4.31; y < h - 1; y += 3.07) {
      b.box(iron, x - 3.73, y, z - 0.725 * d, 3.49, 0.148, 1.47)
      for (let k = 0; k < 4; k++) b.box(iron, x - 5.32 + k * 1.09, y + 0.45, z - 1.32 * d, 0.063, 0.96, 0.072)
      b.box(iron, x - 3.71, y + 0.93, z - 1.32 * d, 3.62, 0.063, 0.074)
      if (y + 3.07 < h - 1)
        for (let k = 0; k < 10; k++)
          b.box(iron, x - 4.98 + k * 0.297, y + 0.148 + k * 0.306, z - 0.83 * d, 0.333, 0.083, 0.81)
    }
  }
}

// Six shop displays, each tied to the inventory actually offered inside.
function merchandise(b: Block, kind: number, x: number, z: number, y: number, seed: number) {
  switch (kind) {
    case 0: {
      const c = seed % 2 ? ivory : 0xdf8136
      b.shape(1, c, x, y + 0.27, z, 0.18, 0.54, 0.18)
      b.shape(1, jade, x, y + 0.51, z, 0.186, 0.139, 0.186)
      b.box(rose, x, y + 0.25, z, 0.35, 0.17, 0.35)
      break
    }
    case 1: {
      const c = seed % 2 ? 0x445e31 : 0x7d432b
      b.shape(1, c, x, y + 0.302, z, 0.149, 0.6, 0.149)
      b.shape(1, c, x, y + 0.678, z, 0.064, 0.24, 0.064)
      b.shape(1, honey, x, y + 0.77, z, 0.077, 0.074, 0.077)
      b.shape(1, ivory, x, y + 0.31, z, 0.159, 0.225, 0.159)
      break
    }
    case 2: {
      b.box(iron, x, y + 0.32, z, 0.384, 0.64, 0.182)
      b.box(seed % 2 ? 0x47d7be : blue, x, y + 0.376, z, 0.302, 0.42, 0.192)
      b.box(ivory, x, y + 0.094, z, 0.112, 0.043, 0.2)
      break
    }
    case 3: {
      b.shape(1, timber, x, y + 0.16, z, 0.182, 0.34, 0.182)
      for (let k = -1; k <= 1; k++) {
        b.box(pine, x + k * 0.065, y + 0.464, z, 0.03, 0.526, 0.03, 0, 0, -k * 0.29)
        b.shape(
          2,
          [rose, honey, ivory][(seed + 1 + k) % 3],
          x + k * 0.147,
          y + 0.71 - 0.087 * Math.abs(k),
          z,
          0.102,
          0.164,
          0.121,
        )
      }
      break
    }
    case 4: {
      const c = seed % 2 ? 0x653527 : 0x9d3753
      for (let k = 0; k <= seed % 3; k++) {
        b.box(c, x, y + 0.086 + k * 0.165, z, 0.473, 0.162, 0.346)
        b.box(honey, x, y + 0.086 + k * 0.165, z, 0.079, 0.165, 0.358)
      }
      break
    }
    default: {
      b.box(timber, x, y + 0.133, z, 0.5, 0.268, 0.425)
      for (let j = 0; j < 3; j++)
        b.shape(
          2,
          [rust, lettuce, honey][seed % 3],
          x + (j - 1) * 0.145,
          y + 0.33 + (j % 2) * 0.081,
          z,
          0.122,
          0.117,
          0.116,
        )
    }
  }
}
export function shopfront(b: Block, p: Place, z: number, d: number) {
  const kind = (p.id - 22) % 6,
    x = p.x
  const accent = [0x4cbea3, 0xe69c40, 0x4db9d1, 0xf0799a, 0xdeae86, 0x9bc363][kind]
  for (const s of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      b.box(iron, x + 3.599 * s, 0.819 + 0.94 * j, z - 0.358 * d, 4.04, 0.1, 0.424)
      for (let k = 0; k < 6; k++)
        merchandise(b, kind, x + s * (2.08 + k * 0.61), z - 0.445 * d, 0.872 + j * 0.94, j + k)
    }
    b.box(iron, x + s * 5.77, 2.55, z - 0.46 * d, 0.085, 4.7, 0.11)
    b.shape(1, accent, x + s * 5.77, 2.66, z - 0.583 * d, 0.285, 0.49, 0.285)
  }
  const y = 7.55
  b.shape(1, night, x, y, z - 0.38 * d, 1.29, 0.45, 1.29, 0, PI / 2)
  b.shape(1, accent, x, y, z - 0.434 * d, 1.17, 0.47, 1.17, 0, PI / 2)
  const front = z - d * 0.737
  if (kind === 0) {
    b.box(ivory, x, y, front, 1.5, 0.457, 0.22)
    b.box(ivory, x, y, front, 0.457, 1.5, 0.22)
  } else if (kind === 1) {
    b.box(0x43633d, x, y - 0.16, front, 0.62, 1.24, 0.26)
    b.box(0x43633d, x, y + 0.54, front, 0.3, 0.54, 0.24)
    b.box(ivory, x, y - 0.13, front, 0.65, 0.522, 0.31)
    b.box(night, x, y + 0.8, front, 0.32, 0.15, 0.235)
  } else if (kind === 2) {
    b.box(iron, x, y, front, 1.06, 1.68, 0.27, 0, 0, -0.19)
    b.box(0x7ff5e4, x, y + 0.12, front, 0.82, 1.11, 0.29, 0, 0, -0.19)
  } else if (kind === 3) {
    for (let i = 0; i < 6; i++)
      b.shape(
        2,
        ivory,
        x + 0.543 * Math.cos(i * 1.047),
        y + 0.543 * Math.sin(i * 1.047),
        front,
        0.34,
        0.32,
        0.24,
      )
    b.shape(2, honey, x, y, front - d * 0.093, 0.43, 0.43, 0.25)
  } else if (kind === 4) {
    b.box(0x613628, x, y, front, 1.41, 1.21, 0.32)
    b.box(rose, x, y, front, 0.21, 1.28, 0.35)
    b.box(rose, x, y, front, 1.44, 0.18, 0.36)
  } else {
    b.shape(2, rust, x, y - 0.17, front, 0.85, 0.758, 0.357)
    b.shape(2, pine, x + 0.246, y + 0.65, front, 0.364, 0.23, 0.196)
  }
}

export function curb(b: Block, x: number, z: number, d: number, seed: number) {
  if (seed % 4 === 0) {
    b.shape(1, rust, x, 0.54, z, 0.146, 0.837, 0.146)
    b.shape(1, rust, x, 0.942, z, 0.176, 0.106, 0.176)
    b.shape(2, rust, x, 0.988, z, 0.188, 0.151, 0.188)
    for (const side of [-1, 1]) b.shape(1, iron, x + side * 0.187, 0.71, z, 0.124, 0.173, 0.124, 0, 0, PI / 2)
    b.shape(1, honey, x, 0.384, z, 0.164, 0.086, 0.164)
  } else if (seed % 4 === 1) {
    for (const side of [-1, 1]) {
      b.box(iron, x + side * 1.036, 0.418, z, 0.141, 0.646, 0.583)
      b.box(iron, x + side * 1.036, 0.754, z + d * 0.273, 0.101, 0.986, 0.084)
    }
    for (let j = 0; j < 3; j++) {
      b.box(timber, x, 0.684, z + d * (j - 1) * 0.212, 2.58, 0.088, 0.184)
      b.box(timber, x, 0.83 + j * 0.171, z + d * 0.28, 2.58, 0.127, 0.09)
    }
  } else if (seed % 4 === 2) {
    const accent = [blue, rust, jade][seed % 3]
    b.box(iron, x, 0.459, z, 0.592, 0.65, 0.47)
    b.box(accent, x, 1.124, z, 0.844, 0.792, 0.642)
    b.box(ivory, x, 1.17, z - 0.337 * d, 0.628, 0.393, 0.049)
    b.box(iron, x, 1.396, z - 0.38 * d, 0.694, 0.062, 0.061)
    b.box(honey, x, 1.22, z - 0.37 * d, 0.415, 0.102, 0.055)
    for (let j = 0; j < 2; j++) b.box(night, x, 1.116 - 0.065 * j, z - 0.37 * d, 0.445, 0.021, 0.054)
  } else {
    b.shape(1, granite, x, 0.337, z, 0.445, 0.46, 0.445)
    b.shape(1, ivory, x, 0.572, z, 0.47, 0.132, 0.47)
    for (let j = 0; j < 4; j++) {
      const xx = x + 0.307 * Math.cos(j * 1.71),
        zz = z + 0.284 * Math.sin(j * 1.71)
      b.shape(2, pine, xx, 0.695, zz, 0.295, 0.36, 0.288)
      b.shape(2, j % 2 ? rose : honey, xx, 0.967, zz, 0.113, 0.137, 0.105)
    }
  }
}

export function harbourStart(b: Block) {
  raceHall(b)
  // Outside walls of the race hall, visible from the very first cab view.
  const x = 81.06
  for (let i = 0; i < 6; i++) {
    const z = -20.5 + i * 7.63
    b.box(iron, x, 4.42, z, 0.181, 8.85, 6.911)
    b.box(i % 2 ? 0x26667a : 0x99412e, x + 0.14, 5.9, z, 0.168, 4.73, 6.63)
    for (let j = 0; j < 4; j++) {
      b.box(glass, x + 0.175, 2, z - 2.42 + j * 1.61, 0.13, 2.52, 1.562)
      b.box(i % 2 ? ivory : honey, x + 0.257, 2.81, z - 2.42 + j * 1.61, 0.086, 0.39, 1.499)
    }
    b.box(honey, x + 0.211, 3.397, z, 0.24, 0.123, 7.64)
    b.box(ivory, x + 0.167, 8.24, z, 0.224, 0.166, 7.64)
    for (const d of [-1, 1])
      b.box(ivory, x + 0.244, 5.91 + d * 0.65, z - 0.78, 0.152, 0.561, 2.26, 0, -d * 0.59)
  }
  for (const first of [18, 47, 70]) {
    for (let i = 0; i < 4; i++) {
      const xx = first + i * 2.27
      b.box(night, xx, 4.25, -25.55, 2.14, 5.2, 0.3)
      b.box(glass, xx, 4.28, -25.76, 1.94, 4.8, 0.15)
      b.box(ivory, xx, 5.05, -25.857, 2.06, 0.158, 0.093)
      b.box(i % 2 ? honey : rust, xx, 2.28, -25.864, 2.14, 0.43, 0.071)
    }
    b.box(rust, first + 3.41, 7.22, -25.64, 10.03, 0.419, 0.61)
  }
  for (let j = 0; j < 11; j++) {
    const xx = 22.52 + j * 5.25
    b.box(iron, xx, 9.91, -24.865, 0.089, 2.54, 0.094)
    b.box(
      j % 3 === 0 ? honey : j % 3 === 1 ? ivory : rust,
      xx + 0.819,
      10.42,
      -24.94,
      1.68,
      0.872,
      0.07,
      -0.162,
    )
  }
  for (const base of [0, 66]) {
    const edge = base === 0 ? 6.076 : 78.084
    for (const y of [2.22, 5.79, 8.83]) {
      for (let k = 0; k < 3; k++) {
        const zz = -44.7 - 2.74 * k
        b.box(iron, edge, y, zz, 0.244, 1.97, 1.91)
        b.box(k === 1 ? 0xe2af71 : glass, edge + 0.132, y, zz, 0.114, 1.67, 1.66)
        b.box(ivory, edge + 0.22, y - 0.972, zz, 0.366, 0.129, 2.19)
        b.box(ivory, edge + 0.217, y, zz, 0.094, 1.68, 0.081)
      }
    }
  }
  waterTower(b, 58.12, 15.49, -48.11, rust)
  // Sightline at the western T intersection. The piers frame the exit
  // without projecting any geometry into the turn or the garage driveway.
  for (let n = 0; n < 3; n++) {
    const block = groupHouse(b, -31, -36 + n * 11, n)
    if (n === 0) b.sign('HARBOUR  •  1892', block, 5.77, -36, 8.17, 1.15, PI / 2, '#244658', '#ffe8a5')
  }
  b.box(0x557c6b, 9, -0.38, -72, 114, 0.57, 89)
  for (let j = 0; j < 6; j++) {
    const xx = -11 + j * 17
    const h = 7.42 + ((j * 13) % 9)
    b.box([brickColor(j), 0xb6674d, jade][j % 3], xx, h / 2, -73.33, 15, h, 16)
    for (let k = 0; k < 3; k++) b.box(iron, xx, h - 2.2 - 2.39 * k, -65.26, 13.8, 1.31, 0.21)
    b.box(iron, xx, h, -73, 15.63, 0.39, 16.77)
    if (j === 2) waterTower(b, xx, h, -71.13)
  }
}
const brickColor = (i: number) => [0xb1513a, 0xa88d69, 0x426e78][i % 3]
function groupHouse(b: Block, x: number, z: number, i: number) {
  const h = 9 + i * 1.17
  b.box(brickColor(i), x, h / 2, z, 9, h, 10.82)
  b.box(iron, x, h, z, 9.49, 0.47, 11)
  for (let j = 0; j < 4; j++) {
    const zz = z - 3.92 + j * 2.61
    for (const y of [2.148, h - 1.728]) {
      b.box(ivory, x + 4.541, y, zz, 0.247, 2.15, 1.87)
      b.box(j === 1 ? 0xe2af71 : glass, x + 4.69, y, zz, 0.067, 1.861, 1.62)
      b.box(iron, x + 4.746, y, zz, 0.065, 1.876, 0.082)
    }
  }
  b.box(night, x + 4.57, 3.72, z, 0.397, 0.171, 10.94)
  return x + 4.64
}
