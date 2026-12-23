import type { Block } from './districts'
import { roadZ } from '../shared/road'
import { festoon as bulb, pennants } from './ambience-surfaces'

const { PI } = Math
const ink = 0x183444,
  iron = 0x344855,
  brass = 0xf5ad48,
  chalk = 0xffebcc
const clay = 0xc25941,
  teal = 0x208887,
  cedar = 0xab6640,
  pine = 0x35514e,
  linen = 0xdcc395
const sides = [-1, 1]

// A catenary approximated by short links. The upper corners of the
// pennants stay pinned to the wire while the tips move in the wind.
export function regatta(b: Block, x: number, z = roadZ(x), radius = 7.49) {
  const y = (t: number) => 6.23 + 0.98 * t * t
  for (const d of sides) {
    const end = z + radius * d
    b.shape(1, ink, x, 3.75, end, 0.096, 7.36, 0.096)
    b.shape(1, iron, x, 0.66, end, 0.197, 1.18, 0.197)
    for (const level of [0.27, 1.12, 6.96, 7.33]) b.shape(1, brass, x, level, end, 0.218, 0.092, 0.218)
    b.shape(2, bulb, x, 7.57, end, 0.24, 0.29, 0.24)
  }
  const links = 18,
    step = (radius * 2) / links
  for (let i = 0; i < links; i++) {
    const u = (i * 2) / links - 1
    const a = y(u),
      h = y(u + 2 / links) - a
    const m = z + (i + 0.5) * step - radius
    const slope = -Math.atan2(h, step)
    b.box(ink, x, a + h * 0.5, m, 0.052, 0.057, Math.hypot(h, step) + 0.019, 0, slope)
    b.box(
      pennants[(i * 3 + 1) % pennants.length],
      x,
      a + h * 0.5 - 0.383,
      m,
      0.64,
      0.79,
      0.103,
      PI / 2,
      0,
      -slope,
    )
    if (i % 2 === 1) b.shape(2, bulb, x, a - 0.087, m - step * 0.5, 0.093, 0.142, 0.093)
  }
}

export function raceHall(b: Block) {
  regatta(b, 92.3)
  const x = 81.06
  // Raised aluminium fins on the turning corner of the grandstand.
  for (let i = 0; i < 6; i++) {
    const z = -20.5 + i * 7.63
    b.box(ink, x + 0.346, 4.29, z - 3.34, 0.85, 8.61, 0.28)
    b.box(chalk, x + 0.753, 4.12, z - 3.34, 0.11, 8.24, 0.12)
    b.box(ink, x + 0.49, 3.37, z, 0.99, 0.182, 7.61)
    b.box(bulb, x + 0.631, 3.262, z, 0.39, 0.046, 6.12)
    b.box(clay, x + 0.989, 3.36, z, 0.078, 0.189, 7.61)
    b.box(ink, x + 0.3, 8.55, z, 0.79, 0.24, 7.62)
    // Two rows of a chequered band across each bay.
    b.box(ink, x + 0.332, 0.433, z, 0.072, 0.69, 7.61)
    for (let j = 0; j < 20; j++)
      b.box(chalk, x + 0.394, 0.26 + (j % 2) * 0.34, z + (j - 9.5) * 0.381, 0.065, 0.311, 0.383)
  }
  // Leave room for the gateway flagpole on the approach from Pilot Rd.
  const z = -12.41
  b.box(ink, x + 0.31, 9.71, z, 0.6, 2.29, 15.58)
  for (const side of sides) {
    b.box(brass, x + 0.644, 9.71 + side * 1.019, z, 0.094, 0.082, 15.49)
    b.box(chalk, x + 0.686, 9.71, z + side * 7.48, 0.092, 0.64, 0.64, 0, 0.785)
  }
  for (let i = 0; i < 12; i++) b.shape(2, bulb, x + 0.697, 10.81, z + 1.25 * (i - 5.5), 0.11, 0.125, 0.118)
  b.sign('HARBOUR CIRCUIT', x + 0.641, 9.72, z, 13.74, 1.88, PI / 2, '#15374b', '#ffdc87')
}

function fish(b: Block, x: number, y: number, z: number) {
  b.shape(2, brass, x, y, z, 1.77, 0.654, 0.308)
  b.shape(2, linen, x, y - 0.155, z + 0.065, 1.58, 0.442, 0.299)
  for (const d of sides) b.shape(2, brass, x + 1.676, y + d * 0.28, z, 0.667, 0.25, 0.183, 0, 0, d * 0.68)
  b.shape(2, clay, x + 0.17, y + 0.501, z, 0.691, 0.241, 0.22, 0, 0, 0.24)
  b.shape(2, clay, x + 0.55, y - 0.494, z, 0.586, 0.24, 0.157, 0, 0, -0.589)
  b.shape(2, ink, x - 1.027, y + 0.104, z + 0.283, 0.145, 0.145, 0.091)
  b.shape(2, chalk, x - 1.062, y + 0.136, z + 0.362, 0.046, 0.046, 0.022)
}

function lobsterPot(b: Block, x: number, z: number, d: number) {
  // The trap mouths face Pilot Road. The flags and floats identify
  // the two boats moored either side of the house.
  b.box(cedar, x, 0.682, z, 1.22, 1.16, 1.19)
  for (let i = 0; i < 4; i++) {
    b.box(linen, x, 0.242 + i * 0.305, z + 0.601, 1.25, 0.143, 0.046)
    b.box(linen, x + 0.633, 0.242 + i * 0.305, z, 0.041, 0.143, 1.21)
  }
  for (const s of sides) b.box(pine, x + 0.652, 0.71, z + 0.496 * s, 0.093, 1.07, 0.131)
  b.shape(1, ink, x + 0.69, 0.738, z, 0.239, 0.092, 0.239, 0, 0, PI / 2)
  b.box(ink, x, 1.72, z, 0.044, 1.21, 0.044)
  b.shape(2, d === 1 ? clay : brass, x, 1.7, z, 0.245, 0.439, 0.245)
  b.shape(1, chalk, x, 1.68, z, 0.232, 0.159, 0.232)
}

/** The corner warehouse has two street-facing walls. Its painted gable
 * faces the quay and its loading door and sign face the cross street. */
export function fishHouse(b: Block, x: number, z: number) {
  const front = z + 6,
    east = x + 6.5
  b.box(0xb74837, x, 3.5, z, 13, 7, 12)
  b.box(ink, x, 0.38, z, 13.29, 0.756, 12.27)
  b.box(cedar, x, 0.163, front + 1.56, 13.65, 0.363, 3.19)
  b.box(cedar, east + 1.054, 0.167, z, 2.169, 0.34, 12.68)
  for (let j = 0; j < 8; j++) b.box(iron, x, 0.358, front + j * 0.4 + 0.22, 13.62, 0.021, 0.028)
  for (const side of sides) {
    b.box(ink, x + 3.412 * side, 8.282, z, 7.71, 0.32, 13.07, 0, 0, -side * 0.401)
    b.box(chalk, x + 3.412 * side, 8.241, front + 0.561, 7.79, 0.334, 0.217, 0, 0, -side * 0.401)
    for (let i = 0; i < 7; i++) {
      const h = 2.822 - 0.376 * i
      b.box(0x8d392e, x + side * (i + 0.5) * 0.927, 6.9 + h * 0.5, z, 0.937, h, 11.984)
    }
    b.box(chalk, x + side * 6.367, 3.512, front + 0.058, 0.311, 6.97, 0.217)
    b.box(chalk, east + 0.054, 3.512, z + side * 5.871, 0.208, 6.97, 0.27)
    b.box(chalk, x + side * 3.141, 2.17, front + 0.139, 4.37, 2.764, 0.178)
    b.box(0xe2af71, x + side * 3.141, 2.151, front + 0.271, 4.02, 2.47, 0.124)
    for (const i of sides) b.box(ink, x + side * 3.141 + i * 0.667, 2.165, front + 0.337, 0.101, 2.451, 0.069)
    b.box(ink, x + side * 3.141, 2.76, front + 0.34, 4.02, 0.091, 0.079)
    b.box(chalk, x + side * 5.79, 2.081, front + 2.261, 0.179, 3.61, 0.183)
    b.shape(2, bulb, x + side * 5.79, 2.971, front + 2.308, 0.211, 0.35, 0.224)
    for (let j = 0; j < 2; j++)
      b.box(0x842f29, x + side * 5.79, 3.16 - j * 0.378, front + 2.306, 0.43, 0.058, 0.448)
    // Clerk's loft and an iron chimney.
    b.box(ink, x + side * 4.331, 5.454, front + 0.073, 2.165, 1.736, 0.168)
    b.box(0x385a69, x + side * 4.331, 5.454, front + 0.189, 1.908, 1.476, 0.132)
    b.box(chalk, x + side * 4.331, 5.46, front + 0.29, 0.1, 1.53, 0.071)
    b.box(chalk, x + side * 4.331, 4.66, front + 0.234, 2.39, 0.147, 0.447)
    b.box(ink, east + 0.096, 1.93, z + side * 4.144, 0.223, 2.28, 2.36)
    b.box(0xe2af71, east + 0.24, 1.97, z + side * 4.144, 0.089, 1.973, 2.109)
    b.box(chalk, east + 0.32, 1.97, z + side * 4.144, 0.134, 1.973, 0.078)
    b.box(chalk, east + 0.339, 2.222, z + side * 4.144, 0.14, 0.084, 2.11)
    lobsterPot(b, east + 1.068, z + side * 3.473, side)
  }
  b.box(ink, x, 1.96, front + 0.102, 1.75, 3.363, 0.204)
  b.box(teal, x, 1.91, front + 0.263, 1.483, 3.05, 0.131)
  b.box(0x385a69, x, 2.304, front + 0.377, 1.163, 1.351, 0.116)
  b.shape(2, brass, x + 0.513, 1.423, front + 0.467, 0.093, 0.091, 0.101)
  b.box(ink, x, 6.89, front + 0.264, 13.883, 0.224, 0.753)
  b.box(chalk, x, 6.881, front + 0.65, 13.896, 0.149, 0.074)
  b.shape(1, iron, x + 3.688, 9.1, z - 1.25, 0.337, 3.17, 0.337)
  b.shape(1, ink, x + 3.688, 10.735, z - 1.25, 0.508, 0.202, 0.508)
  // A striped canvas canopy, no floating pieces above the footway.
  for (let i = -8; i <= 8; i++) {
    const paint = i % 2 ? chalk : teal
    b.box(paint, x + i * 0.748, 4.013, front + 1.248, 0.754, 0.161, 2.649, 0, 0.255)
    b.box(paint, x + i * 0.748, 3.536, front + 2.509, 0.748, 0.345, 0.09)
  }
  b.box(ink, x, 5.481, front + 0.187, 5.521, 2.13, 0.243)
  b.box(teal, x, 5.491, front + 0.346, 5.246, 1.867, 0.127)
  fish(b, x - 0.179, 5.529, front + 0.519)
  b.box(ink, east + 0.127, 1.966, z, 0.268, 3.766, 4.824)
  b.box(0x54777c, east + 0.286, 1.914, z, 0.127, 3.59, 4.493)
  for (let i = 0; i < 7; i++) b.box(iron, east + 0.391, 1.225 + i * 0.367, z, 0.092, 0.077, 4.479)
  b.box(ink, east + 0.246, 5.456, z, 0.49, 2.201, 10.421)
  b.box(brass, east + 0.492, 5.461, z, 0.1, 1.943, 10.127)
  b.sign('SALTBOX FISH CO.', east + 0.554, 5.452, z, 9.846, 1.79, PI / 2, '#164953')
  b.box(iron, east + 0.96, 4.02, z, 2.102, 0.226, 10.619, 0, 0, -0.165)
  b.box(chalk, east + 1.989, 3.842, z, 0.154, 0.24, 10.615)
  for (let i = 0; i < 7; i++) b.shape(2, bulb, east + 1.81, 3.691, z + (i - 3) * 1.58, 0.132, 0.171, 0.13)
}

// Cross streets pass close to these formerly blind ends. Reuse the same
// set of primaries and atlas as the front elevations, with no new signs.
export function warehouse(b: Block, x: number, z: number, d: number, h: number, paint: number) {
  b.box(paint, x, h * 0.5, z, 13, h, 12)
  b.box(ink, x, h, z, 14, 0.54, 12.43)
  const side = x - d * 6.5
  b.box(iron, side, 1.56, z, 0.38, 3.12, 10.67)
  b.box(0x4f6264, side - d * 0.259, 1.522, z, 0.17, 2.94, 9.873)
  b.box(chalk, side - d * 0.313, 3.26, z, 0.653, 0.156, 11.03)
  b.box(ink, side - d * 0.442, 1.679, z, 0.224, 3.323, 0.364)
  if (h > 5)
    for (let j = -1; j <= 1; j++) {
      b.box(0x385a69, side - d * 0.11, h - 1.44, z + j * 3.44, 0.245, 1.56, 2.13)
      b.box(chalk, side - d * 0.239, h - 2.247, z + j * 3.44, 0.294, 0.142, 2.21)
    }
  for (const s of sides) {
    b.box(iron, x, h - 1.463, z + s * 6.051, 10.762, 1.581, 0.164)
    b.box(0x385a69, x, h - 1.46, z + s * 6.17, 10.41, 1.34, 0.099)
    b.box(chalk, x, h - 2.222, z + s * 6.17, 10.899, 0.115, 0.302)
    b.box(chalk, side - d * 0.074, h * 0.498, z + s * 5.887, 0.166, h, 0.19)
  }
}

export function mountainCabin(b: Block, x: number, z: number, d: number) {
  const face = z - 3 * d
  b.box(0x68412d, x, 1.45, z, 5.4, 2.9, 6)
  b.box(cedar, x, 3.17, z, 5.4, 0.75, 6)
  for (const s of sides) {
    b.box(0x353b41, x + s * 1.564, 3.679, z, 3.854, 0.354, 6.879, 0, 0, -s * 0.585)
    b.box(0xeaf2f8, x + s * 1.69, 3.829, z, 3.762, 0.262, 6.85, 0, 0, -s * 0.585)
    b.box(cedar, x + s * 2.581, 1.43, face - d * 0.13, 0.236, 2.86, 0.353)
    b.box(0x68412d, x + s * 0.562, 3.67, z, 1.132, 0.938, 6)
    b.box(0x68412d, x + s * 0.269, 4.343, z, 0.54, 0.523, 6)
  }
  b.box(ink, x - 1.442, 1.176, face - d * 0.058, 1.231, 2.314, 0.242)
  b.box(clay, x - 1.442, 1.128, face - d * 0.192, 1.078, 2.22, 0.103)
  b.box(0xe2af71, x - 1.442, 1.685, face - d * 0.269, 0.771, 0.807, 0.093)
  b.box(chalk, x + 0.729, 1.637, face - d * 0.087, 2.597, 1.53, 0.251)
  b.box(0xe2af71, x + 0.729, 1.648, face - d * 0.24, 2.313, 1.267, 0.095)
  b.box(cedar, x + 0.729, 1.648, face - d * 0.305, 0.107, 1.267, 0.066)
  b.box(cedar, x + 0.729, 1.648, face - d * 0.305, 2.313, 0.107, 0.059)
  b.box(chalk, x + 0.729, 0.934, face - d * 0.264, 2.796, 0.135, 0.583)
  b.box(ink, x + 1.75, 4.019, z + 1.334 * d, 0.408, 2.692, 0.414)
  b.box(0xeaf2f8, x + 1.75, 5.396, z + 1.334 * d, 0.634, 0.201, 0.683)
  b.box(0x91745a, x - 1.442, 0.1, face - 0.547 * d, 1.739, 0.208, 1.093)
  for (let i = 0; i < 3; i++)
    b.shape(1, cedar, x + 2.58 + 0.362 * i, 0.219, face - d * 0.268, 0.179, 0.924, 0.179, 0, PI / 2)
}
