import {
  Lot,
  sides,
  ink,
  iron,
  brass,
  ivory,
  lamp,
  red,
  teal,
  snow,
  wood,
  oak,
  glass,
} from './frontages-parts'
import { pool } from '../shared/footing'
const { sin, cos, PI } = Math

function lifeRing(f: Lot, x: number, y: number, d: number, r: number) {
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6,
      b = a + PI / 6
    f.beam(
      i % 3 ? red : snow,
      x + r * cos(a),
      y + r * sin(a),
      d,
      x + r * cos(b),
      y + r * sin(b),
      d,
      r * 0.376,
    )
  }
}

function bathingSteps(f: Lot) {
  const { stairs, centre, drop, tread, steps, lane, width, end, water } = pool
  for (let i = 0; i < steps; i++) {
    const y = 0.16 - drop * (i + 1), d = stairs + (i + 0.5) * tread
    f.box(i % 2 ? oak : wood, centre, y - 0.086, d, 3.379, 0.172, tread)
    if (y > water) f.box(ivory, centre, y + 0.004, d + 0.117, 3.335, 0.009, 0.049)
  }
  const buoy = (x: number, d: number, white = false) =>
    f.gem(white ? snow : 0xff5925, x, water + 0.056, d, 0.198, 0.181, 0.198)
  const y = water + 0.059
  for (const side of sides) {
    const rail = centre + side * 1.665, outer = centre + side * width / 2
    f.beam(snow, rail, 0.972, stairs, rail, -0.278, lane, 0.079)
    f.post(iron, rail, -0.827, lane, 0.049, 1.115)
    f.post(brass, rail, -0.172, lane, 0.079, 0.248)
    f.beam(lamp, rail, y, lane, outer, y, lane, 0.039)
    f.beam(lamp, outer, y, lane, outer, y, end, 0.039)
    buoy((outer + rail) / 2, lane, true)
    for (let j = 0; j <= 6; j++) buoy(outer, lane + ((end - lane) * j) / 6, j % 2 !== 0)
  }
  f.beam(lamp, centre - width / 2, y, end, centre + width / 2, y, end, 0.039)
  for (let j = -3; j <= 3; j++) buoy(centre + (j * width) / 8, end, j % 2 !== 0)
}

function jetty(f: Lot, c: number, beach: boolean) {
  // The shore has a 9m footpath edge. Run a short bridge to it between
  // the rail posts. The fishing boat behind Breakwater keeps its berth.
  f.box(wood, 0, 0.02, -1.582, 4.53, 0.261, 2.743)
  f.box(oak, 0, -0.031, 1.162, 18.951, 0.328, 4.97)
  for (let i = 0; i < 10; i++)
    f.box(i % 2 ? 0xbb804d : 0xd0995e, 0, 0.148, -1.068 + i * 0.493, 18.931, 0.04, 0.478)
  f.box(oak, -1.823, 0.029, 6.963, 3.641, 0.251, 6.954)
  bathingSteps(f)
  for (let j = 0; j < 5; j++) f.box(ivory, -1.823, 0.187, 4.35 + j * 1.257, 3.513, 0.021, 0.092)
  for (const x of [-3.532, -0.105]) {
    for (const d of [5.334, 8.033, 10.305]) {
      f.post(oak, x, 0.019, d, 0.122, 2.071)
      f.post(lamp, x, 1.047, d, 0.13, 0.11)
    }
    f.box(snow, x, 0.918, 7.61, 0.062, 0.081, 5.75)
  }
  for (const s of sides) {
    for (const d of [-1.136, 3.382]) {
      f.post(oak, s * 9.348, -0.157, d, 0.184, 2.772)
      f.post(ivory, s * 9.348, 1.133, d, 0.205, 0.285)
    }
    f.box(ivory, s * 9.334, 0.928, 1.143, 0.078, 0.078, 4.526)
    f.box(ivory, s * 9.334, 0.478, 1.143, 0.078, 0.078, 4.526)
    for (const x of [2.061, 5.961]) f.post(oak, x * s, -0.557, -1.174, 0.154, 1.29)
    f.box(iron, s * 2.019, 2.062, 0.114, 0.276, 4.124, 0.332)
    f.box(c, s * 2.019, 1.063, 0.114, 0.324, 1.902, 0.386)
    f.box(ivory, s * 2.019, 1.704, 0.114, 0.331, 0.258, 0.407)
    f.beam(iron, s * 2.019, 2.887, 0.118, s * 3.138, 3.836, 0.118, 0.159)
  }
  f.box(iron, 0, 3.632, 0.092, 11.748, 0.319, 0.414)
  f.sign(10.751, 1.269, 4.198, -0.374, c, snow)
  f.entry(beach ? 0xff9756 : brass, true)
}

function booth(f: Lot, c: number, accent: number) {
  // Weatherboard rental hut, folding serving shutter and striped hood.
  const x = -5.264
  f.box(c, x, 1.776, 1.977, 4.968, 3.354, 3.311)
  f.box(ink, x, 3.556, 1.826, 5.462, 0.251, 4.211)
  f.box(c, x, 3.73, 1.822, 5.551, 0.148, 4.362)
  for (let i = 0; i < 6; i++) f.box(ink, x, 0.354 + i * 0.451, 0.305, 4.943, 0.036, 0.065)
  f.box(ivory, x, 1.804, 0.231, 3.595, 1.777, 0.116)
  f.box(glass, x, 1.794, 0.153, 3.292, 1.568, 0.113)
  f.box(wood, x, 1.057, -0.041, 3.952, 0.132, 0.616)
  for (let j = -3; j <= 3; j++) {
    f.box(j % 2 ? accent : ivory, x + j * 0.569, 2.813, -0.106, 0.573, 0.172, 1.022, 0, 0.252)
    f.box(j % 2 ? accent : ivory, x + j * 0.569, 2.594, -0.604, 0.573, 0.229, 0.128)
  }
  for (const s of sides) {
    f.box(ivory, x + 2.427 * s, 1.826, 0.227, 0.189, 3.511, 0.212)
    f.box(iron, x + 2.433 * s, 2.631, 0.037, 0.239, 0.537, 0.221)
    f.box(lamp, x + 2.433 * s, 2.626, -0.047, 0.184, 0.399, 0.187)
  }
  f.flag(-7.197, 3.807, 1.569, accent)
  f.box(ink, x + 0.685, 1.296, 0.008, 0.617, 0.321, 0.206)
  f.box(brass, x + 0.685, 1.291, -0.115, 0.331, 0.109, 0.103)
  lifeRing(f, -6.327, 0.983, -0.483, 0.541)
  f.blade(-7.722, 3.16, c)
}

function parasol(f: Lot, x: number, y: number, d: number, c: number) {
  f.post(wood, x, y * 0.514, d, 0.061, y)
  f.shape(3, c, x, y, d, 1.497, 0.862, 1.497)
  f.shape(3, ivory, x, y + 0.167, d, 0.973, 0.662, 0.973)
  f.shape(3, c, x, y + 0.296, d, 0.654, 0.475, 0.654)
  f.gem(brass, x, y + 0.613, d, 0.127)
}
export function breakers(f: Lot) {
  const reef = 0x17696b,
    orange = 0xef6236
  jetty(f, reef, true)
  booth(f, teal, orange)
  parasol(f, 7.894, 3.702, 1.811, orange)
  // Standing longboards with stringers, coloured rails and a fin.
  for (let j = 0; j < 5; j++) {
    const x = 3.295 + j * 0.949,
      tilt = 0.184 - j * 0.065
    const h = [2.569, 3.466, 3.098, 2.811, 2.495][j]
    const c = [brass, orange, snow, 0x31bcc7, brass][j]
    const detail = j === 2 ? red : ivory
    const y = 0.21 + h * 0.5
    f.oval(c, x, y, 0.01, 0.418, h * 0.498, 0.25, tilt)
    f.box(detail, x, y, -0.126, 0.091, h * 0.904, 0.05, 0, 0, tilt)
    for (const dy of [-0.27, 0.273])
      f.box(detail, x - dy * h * sin(tilt), y + dy * h * cos(tilt), -0.131, 0.621, 0.136, 0.069, 0, 0, tilt)
    f.box(ink, x + 0.253 * sin(tilt), 0.711, -0.216, 0.083, 0.342, 0.288, 0, -0.389, tilt)
  }
  for (const x of [2.661, 7.766]) f.box(oak, x, 0.618, 0.23, 0.134, 0.938, 0.17)
  f.box(oak, 5.214, 0.343, -0.311, 5.312, 0.154, 0.182)
  f.box(wood, 5.214, 0.97, 0.159, 5.312, 0.176, 0.171)
  for (const s of sides) f.flag(2.834 * s - 0.526, 4.773, 0.021, s < 0 ? brass : orange)
}

export function towline(f: Lot) {
  const marine = 0x11496e,
    yellow = 0xffb431
  jetty(f, marine, false)
  booth(f, 0x23618d, yellow)
  // Racked wake boat on its launch dolly. Emphasise the tow tower and
  // cockpit above the checker stripe so the silhouette reads from a car.
  const x = 5.527,
    d = 0.616
  f.box(iron, x, 0.416, d, 5.872, 0.253, 1.017)
  for (const s of sides) {
    f.disk(ink, x + 1.761 * s, 0.49, d - 0.484, 0.318, 0.16)
    f.disk(ivory, x + 1.761 * s, 0.49, d - 0.593, 0.159, 0.082)
  }
  f.box(marine, x, 0.762, d, 5.609, 0.504, 1.795)
  f.box(yellow, x, 1.078, d, 6.256, 0.48, 2.011)
  f.box(snow, x, 1.254, d, 6.366, 0.193, 2.064)
  f.box(ink, x, 1.374, d, 6.412, 0.103, 2.125)
  f.box(marine, x - 3.04, 1.039, d, 0.87, 0.454, 1.742, 0, 0, -0.543)
  f.box(snow, x - 3.113, 1.282, d, 1.013, 0.289, 1.971, 0, 0, -0.454)
  f.box(ink, x + 3.311, 0.945, d, 0.399, 1.061, 0.666, 0, 0, 0.173)
  f.box(glass, x - 1.202, 1.591, d, 0.75, 0.442, 1.804, 0, 0, 0.281)
  for (let j = 0; j < 3; j++)
    f.box(yellow, x + 0.491 + j * 0.608, 1.594, d, 0.269, 0.729, 1.801, 0, 0, -0.229)
  for (const side of sides) {
    const z = d + side * 0.798
    f.beam(snow, x - 1.12, 1.387, z, x + 0.267, 3.071, z, 0.104)
    f.beam(snow, x + 1.83, 1.387, z, x + 0.796, 3.071, z, 0.104)
    f.box(ink, x + 0.551, 3.131, z, 2.891, 0.117, 0.111)
  }
  f.box(yellow, x + 0.551, 3.214, d, 2.937, 0.113, 2.144)
  f.box(ink, x + 0.773, 3.402, d, 0.103, 0.358, 0.103)
  f.post(snow, x + 0.773, 3.638, d, 0.098, 0.173)
  lifeRing(f, 7.509, 1.061, -0.516, 0.472)
  // Signal pennants above the dispatch cabin.
  f.post(iron, -1.65, 5.416, 0.871, 0.088, 4.012)
  f.beam(iron, -1.65, 7.29, 0.871, 1.723, 4.696, 0.871, 0.045)
  for (let i = 0; i < 5; i++)
    f.shape(3, i % 2 ? yellow : red, -1.26 + i * 0.582, 6.7 - i * 0.45, 0.871, 0.246, 0.618, 0.113, 0, 0, PI)
}
