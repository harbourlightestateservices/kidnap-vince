import { peak } from '../shared/city'
import {
  Lot,
  sides,
  ink,
  iron,
  glass,
  pane,
  brass,
  ivory,
  lamp,
  red,
  teal,
  spruce,
  snow,
  wood,
  oak,
  stone,
} from './frontages-parts'
const { sin, cos, PI } = Math
const spruceBlue = 0x1a536c

function cabin(f: Lot, w: number, eaves: number, ridge: number, paint: number, trim: number) {
  const half = w / 2
  f.box(paint, 0, eaves * 0.5, 4.649, w, eaves, 9.3)
  f.box(stone, 0, 0.319, 4.651, w + 0.187, 0.634, 9.45)
  for (let i = 0; i < 7; i++) {
    f.box(oak, 0, 0.658 + i * 0.422, -0.051, w, 0.072, 0.112)
    f.box(oak, 0, eaves + ((i + 0.5) * ridge) / 7, 4.617, w * (1 - i / 7), ridge / 7 + 0.041, 9.38)
  }
  const rise = ((half + 1) * ridge) / half
  const angle = Math.atan2(ridge, half)
  for (const s of sides) {
    f.box(
      ink,
      (s * (half + 1)) / 2,
      eaves + ridge - rise * 0.5,
      4.567,
      Math.hypot(half + 1, rise) + 0.18,
      0.439,
      11.584,
      0,
      0,
      -s * angle,
    )
    f.box(
      trim,
      (s * (half + 1)) / 2,
      eaves + ridge - rise * 0.5 + 0.307,
      4.567,
      Math.hypot(half + 1, rise) + 0.286,
      0.247,
      11.719,
      0,
      0,
      -s * angle,
    )
    f.box(
      ivory,
      (s * (half + 1)) / 2,
      eaves + ridge - rise * 0.5,
      -1.294,
      Math.hypot(half + 1, rise) + 0.277,
      0.151,
      0.179,
      0,
      0,
      -s * angle,
    )
    f.box(oak, s * (half - 0.203), eaves * 0.508, -0.237, 0.391, eaves * 1.018, 0.479)
    f.box(stone, s * (half - 0.203), 0.638, -0.237, 0.471, 1.032, 0.529)
    f.windows(s * (half * 0.5 + 0.846), 1.876, -0.113, half - 3.101, 1.968, 4, oak)
    f.box(oak, s * (half * 0.5 + 0.846), 0.803, -0.384, half - 2.883, 0.267, 0.583)
    f.box(ivory, s * (half * 0.5 + 0.846), 2.979, -0.282, half - 2.841, 0.103, 0.392)
    f.box(ink, 1.857 * s, 2.428, -0.272, 0.297, 0.773, 0.296)
    f.box(lamp, 1.857 * s, 2.434, -0.333, 0.318, 0.514, 0.301)
    for (let j = 0; j < 3; j++) f.box(glass, s * (half + 0.055), 2.18, 1.791 + j * 2.838, 0.157, 1.649, 1.799)
  }
  f.box(ink, 0, 3.234, -0.351, w + 0.381, 0.36, 0.724)
  f.box(lamp, 0, 3.137, -0.756, w - 0.572, 0.091, 0.121)
  f.box(oak, 0, eaves, -0.171, w, 0.228, 0.522)
  f.box(iron, half * 0.624, eaves + ridge * 0.514, 4.231, 0.933, ridge * 1.174, 1.231)
  f.box(ink, half * 0.624, eaves + ridge * 1.127, 4.231, 1.336, 0.263, 1.551)
  f.entry(trim)
}

function skis(f: Lot, x: number, y: number, d: number, a: number, c: number, scale: number) {
  const part = (h: number, w: number, length: number, tint: number, layer: number) => {
    f.box(
      tint,
      x - h * scale * sin(a),
      y + h * scale * cos(a),
      d - layer,
      w * scale,
      length * scale,
      0.093,
      0,
      0,
      a,
    )
  }
  part(0, 0.278, 3.09, c, 0)
  part(0.264, 0.247, 0.353, ink, 0.061)
  part(-0.223, 0.247, 0.26, ink, 0.062)
  for (const k of [-1, 1]) part(k * 1.221, 0.281, 0.162, ivory, 0.063)
  f.disk(c, x - 1.544 * scale * sin(a), y + 1.544 * scale * cos(a), d, 0.14 * scale, 0.091)
}
export function powder(f: Lot) {
  cabin(f, 16.545, 5.104, 6.872, spruceBlue, snow)
  const x = 6.434
  f.box(spruceBlue, 0, 6.419, -0.243, 6.871, 2.618, 0.229)
  f.box(spruceBlue, 0, 8.38, -0.251, 4.12, 1.566, 0.247)
  for (const s of sides) {
    f.beam(wood, s * 6.371, 5.179, -0.424, 0, 10.521, -0.424, 0.211)
    f.beam(snow, s * 5.716, 5.21, -0.56, 0, 10.06, -0.56, 0.105)
    skis(f, 0, 7.465, -0.698 - 0.077 * s, s * 0.692, s > 0 ? red : brass, 1.481)
    for (let j = 0; j < 3; j++)
      skis(f, s * (x - j * 0.666), 1.487, -0.773, -s * 0.292, j % 2 ? brass : red, 0.816)
    f.box(wood, s * 5.817, 0.551, -0.867, 2.937, 0.166, 0.141)
  }
  f.sign(9.71, 1.364, 4.012, -0.938, spruceBlue, snow)
  f.blade(-7.857, 3.633, spruceBlue)
}

function board(f: Lot, x: number, y: number, d: number, c: number, a: number, size: number) {
  f.box(c, x, y, d, 0.773 * size, 2.094 * size, 0.193, 0, 0, a)
  for (const s of sides) {
    f.disk(c, x - 1.046 * s * size * sin(a), y + 1.046 * s * size * cos(a), d, 0.386 * size, 0.193)
    f.box(
      ink,
      x - 0.369 * s * size * sin(a),
      y + 0.369 * s * size * cos(a),
      d - 0.111,
      0.583 * size,
      0.258 * size,
      0.184,
      0,
      0,
      a + 0.217 * s,
    )
    f.box(
      ivory,
      x - 0.912 * s * size * sin(a),
      y + 0.912 * s * size * cos(a),
      d - 0.127,
      0.769 * size,
      0.107 * size,
      0.127,
      0,
      0,
      a,
    )
  }
}
export function halfpipe(f: Lot) {
  cabin(f, 19.674, 7.264, 2.757, 0xb96840, spruce)
  // Full-width gallery balcony, lodge stove and weatherproof gear racks.
  for (const s of sides) {
    f.windows(4.927 * s, 5.978, -0.12, 7.997, 1.833, 5, oak)
    for (let j = 0; j < 3; j++)
      board(f, (3.424 + j * 1.077) * s, 1.467, -0.829, [teal, red, brass][j], -s * 0.124, 0.898)
    f.box(wood, 4.548 * s, 0.546, -1.01, 3.706, 0.185, 0.191)
  }
  f.box(wood, 0, 4.84, -0.582, 19.928, 0.312, 1.442)
  f.box(wood, 0, 5.893, -1.263, 19.947, 0.136, 0.165)
  for (let j = -12; j <= 12; j++) f.box(wood, j * 0.816, 5.386, -1.263, 0.132, 1.01, 0.169)
  board(f, 0, 7.617, -1.419, 0xe25541, -1.323, 2.67)
  f.sign(10.954, 1.492, 4.019, -1.386, 0x0c524c, ivory)
  f.blade(-9.394, 3.819, spruce)
}

function sled(f: Lot, x: number, y: number, d: number, scale: number) {
  for (const side of sides) {
    const u = x + side * 1.251 * scale
    f.box(red, u, y + 0.441 * scale, d, 0.191 * scale, 0.846 * scale, 0.247)
    f.beam(
      iron,
      u,
      y + 0.177 * scale,
      d - 0.242,
      u + side * 0.442 * scale,
      y + 0.633 * scale,
      d - 0.242,
      0.118 * scale,
    )
  }
  f.box(iron, x, y + 0.068 * scale, d - 0.216, 2.67 * scale, 0.141 * scale, 0.131)
  for (let i = 0; i < 3; i++)
    f.box(i === 1 ? wood : ivory, x, y + (0.892 + 0.194 * i) * scale, d, 3.276 * scale, 0.159 * scale, 0.292)
}
export function sledShed(f: Lot) {
  cabin(f, 14.264, 4.779, 2.443, 0xb1422f, red)
  for (const s of sides) {
    sled(f, 4.461 * s, 0.213, -0.82, 1.046)
    sled(f, 4.461 * s, 1.692, -0.82, 0.826)
    for (const x of [2.712, 6.176]) f.box(oak, s * x, 1.619, -0.759, 0.136, 3.174, 0.164)
    f.box(wood, s * 4.449, 1.608, -0.886, 3.634, 0.213, 0.198)
  }
  f.box(ink, 0, 5.211, -0.311, 8.147, 1.762, 0.242)
  f.sign(8.396, 1.341, 3.932, -0.877, 0x9b3829, snow)
  // A single curving runner below a golden slatted seat.
  f.box(ivory, -0.34, 4.916, -0.616, 5.401, 0.166, 0.184)
  f.box(brass, -0.38, 5.682, -0.656, 4.863, 0.247, 0.222)
  for (const s of sides) f.box(red, s * 1.682 - 0.381, 5.31, -0.667, 0.261, 0.731, 0.213, 0, 0, -s * 0.313)
  for (let j = 0; j < 8; j++) {
    const a = (j * PI) / 8,
      b = a + PI / 8
    f.beam(
      ivory,
      2.347 + 0.562 * sin(a),
      5.48 - 0.562 * cos(a),
      -0.611,
      2.347 + 0.562 * sin(b),
      5.48 - 0.562 * cos(b),
      -0.611,
      0.179,
    )
  }
  f.beam(red, 2.344, 6.052, -0.615, 1.656, 5.694, -0.646, 0.084)
  f.blade(-6.996, 3.519, 0x9b3829)
}

// The two summit launch sites share a timber observation deck. Windsocks
// signal their position above the snow, including from the cross street.
function lookout(f: Lot, c: number) {
  f.box(oak, 0, 0.022, 4.965, 20.84, 0.269, 10.036)
  f.box(wood, 0, 0.161, 4.965, 20.848, 0.042, 10.038)
  f.box(ink, 0, 2.193, 7.837, 20.764, 4.385, 4.192)
  f.windows(0, 2.001, 5.724, 19.32, 2.602, 10)
  f.box(snow, 0, 4.395, 7.841, 21.072, 0.294, 4.69)
  f.box(c, 0, 3.619, -0.047, 14.331, 0.593, 0.612)
  f.box(lamp, 0, 3.279, -0.268, 9.112, 0.125, 0.124)
  f.box(c, 0, 0.206, 2.571, 3.05, 0.053, 5.426)
  for (const s of sides) {
    for (const x of [1.811, 6.911]) {
      f.box(oak, x * s, 1.891, 0.026, 0.314, 3.783, 0.355)
      f.box(iron, x * s, 0.862, 0.026, 0.347, 1.291, 0.378)
      f.box(c, x * s, 1.31, 0.032, 0.372, 0.184, 0.392)
    }
    f.beam(oak, s * 6.925, 2.18, 0.007, s * 5.941, 3.301, 0.007, 0.159)
    for (let j = 0; j < 6; j++) f.box(oak, s * (2.02 + j * 1.587), 0.811, 0.265, 0.164, 1.399, 0.164)
    f.box(wood, s * 6.111, 1.474, 0.254, 8.631, 0.163, 0.169)
    f.box(wood, s * 6.111, 0.571, 0.258, 8.63, 0.148, 0.134)
    f.box(iron, s * 6.111, 1.035, 0.253, 8.631, 0.096, 0.054)
    f.box(snow, s * 6.111, 1.587, 0.254, 8.664, 0.093, 0.148)
    for (let j = 0; j < 4; j++)
      f.box(c, s * (2.227 + j * 1.179), 1.098, 3.56, 0.492, 2.014, 1.004, 0, 0, -s * 0.468)
  }
  f.entry(brass, true)
  f.sign(10.861, 1.436, 4.18, -0.613, c, ivory)
  f.blade(-6.953, 3.749, c)
  // Alternating windsock stripes hang at a slight downward angle.
  f.post(iron, -9.801, 4.566, 2.423, 0.076, 9.051)
  f.gem(brass, -9.801, 9.163, 2.423, 0.166)
  for (let j = 0; j < 6; j++) {
    const r = 0.422 - 0.041 * j
    f.shape(
      1,
      j % 2 ? ivory : red,
      -9.503 + j * 0.552,
      8.604 - j * 0.098,
      2.421,
      r,
      0.591,
      r,
      0,
      0,
      PI / 2 - 0.17,
    )
  }
}

export function eagle(f: Lot) {
  lookout(f, 0x1b5f5f)
  for (const s of sides) {
    f.box(ink, s * 6.937, 5.49, 0.23, 0.199, 5.493, 0.24)
    f.beam(iron, s * 6.938, 7.801, 0.238, s * 5.92, 7.462, 0.238, 0.127)
  }
  // Segmented ram-air canopy with suspension lines above the gateway.
  for (let i = -7; i <= 7; i++) {
    const a = i * 0.141,
      x = 7.561 * sin(a),
      y = 4.126 + 6.342 * cos(a)
    const c = Math.abs(i) % 4
    f.box(c === 0 ? ivory : c === 1 ? brass : 0xee5c34, x, y, 0.123, 1.162, 1.691, 2.184, 0, 0, -a)
    f.box(ink, x, y, -0.989, 0.773, 0.438, 0.097, 0, 0, -a)
    f.box(teal, x + 0.289 * sin(a), y + 0.289 * cos(a), -0.986, 0.938, 0.119, 0.142, 0, 0, -a)
    if (i % 2 === 0 || Math.abs(i) === 7)
      f.beam(snow, x, y - 0.156, -0.939, 0.793 * Math.sign(i), 4.835, -0.394, 0.046)
  }
}

export function falcon(f: Lot) {
  const navy = 0x1b465e
  lookout(f, navy)
  f.box(iron, 0, 6.538, 2.003, 4.316, 4.967, 4.007)
  f.windows(0, 6.581, -0.071, 3.971, 3.315, 3)
  f.box(red, 0, 8.836, 2.043, 4.855, 0.231, 4.643)
  f.box(snow, 0, 9.053, 2.046, 4.814, 0.232, 4.641)
  for (const s of sides) {
    const x = 4.648 * s
    f.box(iron, x, 3.61, 2.758, 0.451, 7.22, 0.588)
    f.box(snow, x, 7.026, 2.694, 3.158, 0.311, 3.428)
    f.flag(x - 0.667, 7.159, 2.669, red)
    // Jump tower with staggered flashings. The wing outline doubles as
    // a brace for the two platforms.
    f.beam(ink, 2.126 * s, 5.341, 0.136, x, 6.883, 0.136, 0.439)
    for (let j = 0; j < 4; j++) {
      f.box(
        j === 0 ? brass : ivory,
        s * (4.739 - j * 0.56),
        7.136 - j * 0.512,
        -0.612,
        5.362 - j * 0.711,
        0.517,
        0.524,
        0,
        0,
        s * 0.368,
      )
      f.box(red, 7.576 * s, 1.852 + j * 0.472, 4.051, 3.266, 0.266, 1.643, 0, 0, -s * 0.081)
    }
  }
  f.box(red, 0, 6.318, -0.667, 2.217, 2.217, 0.561, 0, 0, 0.785)
  f.gem(snow, -0.034, 6.918, -1.132, 0.656, 0.574, 0.438)
  f.box(snow, -0.124, 6.321, -1.123, 0.814, 1.115, 0.565, 0, 0, -0.331)
  f.box(ink, 0.217, 7.012, -1.567, 0.232, 0.109, 0.087, 0, 0, 0.265)
  f.beam(brass, 0.464, 6.877, -1.322, 0.926, 6.658, -1.322, 0.244)
  f.post(iron, 0, 10.761, 2.871, 0.082, 3.527)
  f.gem(lamp, 0, 12.561, 2.871, 0.164)
}

function gondola(f: Lot, x: number, y: number, d: number, c: number) {
  f.box(ink, x, y + 2.021, d, 0.146, 1.841, 0.161)
  f.box(ink, x, y + 2.872, d, 1.131, 0.341, 0.198)
  for (const s of sides) f.disk(stone, s * 0.33 + x, y + 3.072, d - 0.066, 0.202, 0.176)
  f.box(c, x, y, d, 2.853, 2.96, 2.416)
  f.box(glass, x, y + 0.099, d, 2.945, 1.676, 2.49)
  f.box(pane, x, y + 0.35, d - 1.249, 2.851, 0.857, 0.047)
  f.box(ink, x, y + 1.558, d, 3.098, 0.203, 2.736)
  f.box(snow, x, y + 1.692, d, 2.987, 0.181, 2.592)
  f.box(ink, x, y - 1.447, d, 2.91, 0.208, 2.571)
  f.box(ink, x, y + 0.112, d - 1.269, 0.105, 1.689, 0.111)
  f.box(ivory, x, y - 0.909, d - 1.226, 2.849, 0.128, 0.127)
  for (const s of sides) {
    f.box(c, x + s * 1.395, y + 0.27, d - 1.268, 0.166, 2.429, 0.125)
    f.box(iron, x + s * 1.474, y + 0.231, d, 0.091, 1.953, 0.131)
    f.box(lamp, x + s * 1.206, y - 1.174, d - 1.23, 0.211, 0.161, 0.156)
  }
}
export function lift(f: Lot) {
  const top = f.q.id === peak,
    station = top ? spruceBlue : spruce
  // At the summit the junction begins just beyond the east wall.
  f.box(iron, 0, 2.746, 7.47, 19.242, 5.492, 4.736)
  f.windows(0, 2.532, 5.037, 18.47, 3.29, 11, ink)
  f.box(station, 0, 5.486, 7.452, 19.624, 0.329, 5.097)
  f.box(snow, 0, 5.826, 7.42, 19.549, 0.371, 5.176)
  f.box(stone, 0, 0.045, 2.811, 19.864, 0.178, 5.816)
  f.box(station, 0, 2.748, 2.631, 7.262, 5.482, 5.271)
  f.box(ink, 0, 5.638, 2.499, 7.714, 0.339, 5.768)
  f.box(snow, 0, 5.903, 2.543, 7.651, 0.266, 5.786)
  f.box(ink, 0, 3.475, -0.244, 9.733, 0.319, 0.614)
  f.box(lamp, 0, 3.313, -0.537, 9.723, 0.105, 0.126)
  f.sign(9.624, 1.37, 4.312, -0.718, station, ivory)
  f.entry(top ? brass : red)
  for (const s of sides) {
    f.box(iron, 8.926 * s, 4.57, 0.453, 0.38, 9.141, 0.476)
    f.box(station, 8.926 * s, 1.207, 0.453, 0.736, 2.414, 0.827)
    f.box(brass, 8.926 * s, 2.343, 0.453, 0.79, 0.192, 0.868)
    f.box(iron, 8.926 * s, 8.878, 0.453, 1.871, 0.427, 1.042)
    f.box(lamp, 8.926 * s, 8.843, -0.091, 1.392, 0.19, 0.123)
    f.beam(iron, s * 8.926, 6.493, 0.417, s * 6.069, 8.755, 0.417, 0.228)
    f.box(ink, s * 8.927, 8.672, 1.678, 0.321, 0.329, 2.853)
    f.box(iron, s * 8.927, 8.166, 2.886, 0.226, 0.848, 0.238)
    f.box(iron, s * 2.567, 1.886, -0.136, 0.821, 1.952, 0.218)
    for (let i = 0; i < 2; i++)
      f.box(i ? brass : lamp, s * 2.567, 2.42 - i * 0.327, -0.26, 0.582, 0.141, 0.082)
    // Route chevrons match the up and down station buttons.
    for (let j = 0; j < 2; j++)
      f.box(
        ivory,
        s * 0.536,
        (top ? 7.335 : 6.411) + (top ? -1 : 1) * 0.608 * j,
        -0.242,
        1.422,
        0.242,
        0.214,
        0,
        0,
        (top ? 1 : -1) * s * 0.602,
      )
  }
  f.box(ink, 0, 8.749, 0.446, 17.94, 0.544, 0.617)
  f.box(station, 0, 7.098, 0.032, 4.333, 3.001, 0.269)
  f.box(ink, 0, 8.216, 0.177, 17.973, 0.079, 0.084)
  f.box(ink, 0, 7.792, 2.883, 17.94, 0.087, 0.079)
  gondola(f, top ? 6.563 : -6.563, 5.135, 0.176, red)
  gondola(f, top ? -6.71 : 6.71, 4.718, 2.881, brass)
  f.blade(-8.957, 3.817, station)
}
