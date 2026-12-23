import type { Block } from './districts'
import { festoon } from './ambience-surfaces'

const { PI, cos, sin } = Math
const night = 0x172e3d,
  trim = 0xf5e4c9,
  red = 0xdf5444,
  amber = 0xfdb63d,
  slat = 0x965b39,
  slate = 0x435665
const sides = [-1, 1]

function planter(b: Block, x: number, z: number, c: number) {
  b.box(night, x, 0.331, z, 1.21, 0.43, 0.751)
  b.box(slat, x, 0.421, z, 1.278, 0.293, 0.797)
  b.box(slate, x, 0.509, z, 1.347, 0.086, 0.85)
  for (let i = -1; i <= 1; i++) {
    const xx = x + i * 0.372
    b.shape(2, i ? 0x315e4f : 0x4b8869, xx, 0.728, z, 0.368, 0.48 + 0.104 * cos(i), 0.413)
    for (const d of sides)
      b.shape(2, i % 2 ? c : trim, xx + 0.126 * d, 0.944 - 0.137 * i * d, z + 0.238 * d, 0.133, 0.142, 0.135)
  }
}

function bicycle(b: Block, x: number, z: number, d: number, c: number) {
  // Seen from the shop door. Handlebar and frame have separate silhouettes.
  const at = z - 1.31 * d
  const pipe = (tint: number, x1: number, y1: number, x2: number, y2: number, thick = 0.047) => {
    b.box(
      tint,
      x + (x1 + x2) * 0.5,
      (y1 + y2) * 0.5,
      at,
      Math.hypot(x2 - x1, y2 - y1),
      thick,
      thick,
      0,
      0,
      Math.atan2(y2 - y1, x2 - x1),
    )
  }
  for (const side of sides) {
    for (let i = 0; i < 10; i++) {
      const a = (i * PI) / 5
      const xx = x + side * 0.567
      b.box(night, xx + 0.32 * sin(a), 0.481 + 0.32 * cos(a), at, 0.211, 0.063, 0.081, 0, 0, -a)
      if (i < 5) b.box(slate, xx, 0.481, at, 0.607, 0.019, 0.023, 0, 0, -a)
    }
    b.shape(1, trim, x + side * 0.567, 0.483, at, 0.064, 0.143, 0.064, 0, PI / 2)
  }
  pipe(c, -0.567, 0.482, -0.064, 0.453)
  pipe(c, -0.567, 0.482, -0.18, 0.922)
  pipe(c, -0.064, 0.453, -0.224, 1.063)
  pipe(c, -0.18, 0.922, 0.398, 0.961)
  pipe(c, -0.064, 0.453, 0.398, 0.961)
  pipe(slate, 0.567, 0.482, 0.354, 1.181)
  pipe(night, -0.354, 1.082, -0.061, 1.082, 0.079)
  b.box(night, x + 0.368, 1.181, at, 0.081, 0.062, 0.563)
  b.box(night, x - 0.062, 0.32, at + 0.112 * d, 0.037, 0.404, 0.065, 0.18, 0, -0.223)
}

export function shopPavement(b: Block, x: number, z: number, d: number, kind: number, accent: number) {
  for (const s of sides) {
    const xx = x + s * 5.727
    // Cast-iron shop lamps and scalloped valances over the shelves.
    b.box(night, xx, 2.951, z - 0.581 * d, 0.674, 0.101, 0.687)
    b.box(night, xx, 2.387, z - 0.581 * d, 0.602, 0.094, 0.617)
    b.shape(2, festoon, xx, 2.667, z - 0.812 * d, 0.193, 0.254, 0.16)
    b.box(trim, x + s * 3.626, 3.037, z - 1.913 * d, 4.834, 0.215, 0.111)
    for (let j = 0; j < 4; j++)
      b.box(accent, x + s * (1.546 + 1.197 * j), 3.031, z - 1.93 * d, 0.576, 0.261, 0.14)
    // The far ends continue into the side street.
    b.box(night, x + 6.482 * s, 0.605, z + 5.934 * d, 0.186, 0.936, 11.71)
    b.box(accent, x + 6.558 * s, 3.41, z + 5.934 * d, 0.309, 0.197, 11.937)
    for (let j = 0; j < 3; j++) {
      const window = z + (2.23 + 3.8 * j) * d
      b.box(night, x + 6.513 * s, 2.109, window, 0.176, 2.166, 2.63)
      b.box(j === 1 ? 0xe2af71 : 0x385a69, x + 6.647 * s, 2.129, window, 0.098, 1.944, 2.389)
      b.box(trim, x + 6.731 * s, 2.129, window, 0.069, 1.946, 0.08)
    }
  }
  // Leave a three-metre clear centerline to the door and the full travel
  // lane between this furniture and the row of street lighting.
  planter(b, x + 5.321, z - 1.071 * d, kind === 3 ? 0xf76894 : amber)
  if (kind === 0 || kind === 2 || kind === 4) bicycle(b, x - 4.32, z, d, accent)
  else if (kind === 1) {
    for (let i = 0; i < 2; i++) {
      const xx = x - 5.19 + i * 0.83,
        at = z - (1.027 + 0.354 * i) * d
      b.shape(1, slat, xx, 0.605, at, 0.406, 0.936, 0.406)
      for (let j = 0; j < 3; j++) b.shape(1, night, xx, 0.259 + 0.333 * j, at, 0.419, 0.065, 0.419)
      b.shape(1, amber, xx, 1.08, at, 0.342, 0.028, 0.342)
    }
  } else if (kind === 3) {
    planter(b, x - 4.85, z - 1.088 * d, red)
    planter(b, x - 3.41, z - 1.102 * d, 0xf6799a)
  } else {
    for (let j = 0; j < 2; j++) {
      const xx = x - 4.86 + 1.31 * j,
        at = z - 1.081 * d
      b.box(slat, xx, 0.661, at, 1.231, 1.084, 0.932)
      for (let i = 0; i < 3; i++) b.box(0xdca65a, xx, 0.319 + i * 0.361, at - d * 0.483, 1.247, 0.114, 0.082)
      for (let i = 0; i < 6; i++)
        b.shape(
          2,
          j ? amber : red,
          xx + ((i % 3) - 1) * 0.349,
          1.278,
          at + (i < 3 ? 0.185 : -0.185),
          0.181,
          0.182,
          0.188,
        )
    }
  }
}

// Landmarks for the six refreshment stops away from the water. Keep the
// outline large enough to pick out from a moving van before text is legible.
export function breakEmblem(b: Block, id: number, x: number, y: number, z: number, d: number) {
  const front = z - d * 0.8
  switch (id) {
    case 16:
      b.shape(1, amber, x, y - 0.208, z, 1.172, 2.853, 1.172)
      b.shape(1, trim, x, y - 1.528, z, 1.263, 0.309, 1.263)
      for (let i = 0; i < 5; i++)
        b.shape(2, trim, x - 0.832 + 0.429 * i, y + 1.116 + 0.208 * sin(i * 2), z, 0.623, 0.518, 0.758)
      for (const side of sides) b.box(trim, x + 1.395, y + side * 0.686, z, 0.967, 0.324, 0.34)
      b.box(trim, x + 1.821, y, z, 0.337, 1.662, 0.341)
      break
    case 17:
      b.shape(1, slat, x, y - 0.675, z, 2.131, 1.681, 1.344)
      b.shape(1, 0x44bdcb, x, y + 0.167, z, 2.113, 0.087, 1.321)
      for (const sign of sides) b.shape(1, night, x, y - 0.621 + sign * 0.665, z, 2.16, 0.163, 1.384)
      for (let i = -1; i <= 1; i++)
        for (const s of sides)
          b.box(trim, x + 0.96 * i, y + 1.13 + 0.411 * s, z, 0.246, 0.973, 0.314, 0, 0, s * 0.351)
      break
    case 18:
      b.shape(1, slat, x, y, z, 0.821, 6.971, 0.821, 0, 0, 1.331)
      b.shape(1, red, x - 1.271, y + 0.308, z, 0.862, 1.064, 0.862, 0, 0, 1.331)
      b.shape(1, amber, x - 1.271, y + 0.308, z, 0.878, 0.67, 0.878, 0, 0, 1.331)
      b.shape(2, red, x + 3.36, y - 0.803, z, 0.467, 0.81, 0.802)
      break
    case 19:
      b.box(night, x + 0.87, y - 0.33, z, 2.364, 3.34, 0.43, 0, 0, -0.291)
      b.box(trim, x - 0.71, y, z - d * 0.391, 2.471, 3.583, 0.35, 0, 0, 0.204)
      b.box(red, x - 0.71, y, front, 0.932, 0.932, 0.18, 0, 0, 0.988)
      b.box(red, x - 1.706, y + 1.216, front, 0.323, 0.323, 0.17, 0, 0, 0.988)
      break
    case 20:
      b.shape(1, night, x - 0.311, y - 0.511, z, 0.398, 3.449, 0.381, 0, 0, -0.651)
      b.shape(2, slate, x + 0.926, y + 1.11, z, 1.051, 1.051, 0.994)
      b.shape(1, trim, x + 0.926, y + 1.11, z, 1.022, 0.213, 1.007, 0, 0, -0.651)
      for (const s of sides) {
        b.shape(2, amber, x + 2.813 * s, y - 0.638, z, 0.486, 0.353, 0.414)
        b.box(amber, x + 2.813 * s + 0.368, y + 0.093, z, 0.152, 1.756, 0.153)
        b.box(amber, x + 2.813 * s + 0.661, y + 0.841, z, 0.723, 0.319, 0.226, 0, 0, -0.313)
      }
      break
    case 21:
      b.box(night, x, y - 0.239, z, 5.671, 3.03, 1.409)
      b.box(slate, x, y + 1.313, z, 2.227, 0.754, 1.351)
      b.box(trim, x + 1.931, y + 0.685, front, 0.932, 0.53, 0.216)
      b.shape(1, trim, x, y - 0.186, front, 1.257, 0.571, 1.257, 0, PI / 2)
      b.shape(1, 0x296c8a, x, y - 0.186, front - d * 0.41, 0.967, 0.411, 0.967, 0, PI / 2)
      b.shape(2, 0x91e9ee, x + 0.271, y + 0.15, front - d * 0.661, 0.31, 0.309, 0.123)
      break
  }
}

export function stormDrain(b: Block, x: number, road: number, d: number) {
  const z = road + d * 6.018
  b.box(0x2b3439, x, 0.024, z, 0.941, 0.02, 0.508)
  for (let i = -2; i <= 2; i++) b.box(0x63696b, x + i * 0.178, 0.04, z, 0.056, 0.017, 0.491)
  b.box(0x3b3c3d, x, 0.114, road + 6.932 * d, 1.311, 0.133, 0.263)
}
