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
  warm,
  red,
  teal,
  pine,
  spruce,
  snow,
  wood,
  oak,
  stone,
} from './frontages-parts'
const { PI } = Math

// Propeller trainer on the apron, alongside a stepped terminal and a
// faceted glazed control tower. Keep the wing clear of the entrance.
function trainer(f: Lot, x: number) {
  const d = 3.45
  f.shape(1, snow, x, 1.42, d, 0.72, 3.28, 0.651, 0, PI / 2)
  f.shape(3, snow, x, 1.49, d + 2.62, 0.642, 2.61, 0.6, 0, -PI / 2)
  f.post(iron, x, 1.09, d, 0.118, 1.03)
  f.box(ink, x, 1.91, d - 0.18, 1.19, 0.841, 1.38)
  f.box(pane, x, 2.021, d - 0.36, 1.231, 0.54, 1.16)
  f.box(snow, x, 2.325, d - 0.14, 1.42, 0.143, 1.55)
  f.box(snow, x, 2.37, d - 0.32, 7.49, 0.15, 1.28)
  f.box(red, x, 1.83, d + 3.37, 0.17, 1.9, 0.84, 0, -0.36)
  f.box(snow, x, 1.63, d + 3.22, 2.89, 0.128, 0.7)
  f.box(red, x, 1.48, d, 1.44, 0.18, 3.39)
  for (const s of sides) {
    f.box(red, x + s * 3.643, 2.378, d - 0.32, 0.351, 0.184, 1.336)
    f.box(red, x + s * 1.43, 1.65, d + 3.22, 0.2, 0.159, 0.71)
    f.beam(iron, x + s * 0.53, 1.07, d - 0.34, x + s * 2.39, 2.37, d - 0.32, 0.064)
    f.beam(snow, x + s * 0.49, 1.1, d - 0.59, x + s * 1.01, 0.463, d - 0.74, 0.12)
    f.shape(1, ink, x + s * 1.01, 0.464, d - 0.74, 0.28, 0.24, 0.28, 0, 0, PI / 2)
    f.box(ink, x + s * 0.29, 2.059, d - 0.959, 0.071, 0.564, 0.083)
    f.box(lamp, x + s * 3.792, 2.373, d - 0.6, 0.119, 0.15, 0.267)
  }
  f.disk(red, x, 1.398, d - 1.64, 0.641, 0.31)
  f.disk(iron, x, 1.398, d - 1.82, 0.492, 0.088)
  f.box(ink, x, 1.398, d - 1.89, 0.132, 2.17, 0.135, 0, 0, 0.69)
  f.disk(brass, x, 1.398, d - 1.99, 0.171, 0.189)
}
export function terminal(f: Lot) {
  const blue = 0x1b5a7e,
    silver = 0xc7d7dc
  // Taxiway paint and inset edge lights.
  f.box(iron, 0, 0.025, 5.4, 23.6, 0.224, 11.2)
  for (const x of [3.17, 11.58]) {
    f.box(brass, x, 0.144, 4.59, 0.114, 0.014, 9.35)
    for (let i = 0; i < 4; i++) f.box(lamp, x, 0.197, 0.83 + i * 2.22, 0.17, 0.12, 0.33)
  }
  for (let j = 0; j < 6; j++) f.box(ivory, 4.4 + j * 1.228, 0.159, 0.13, 0.72, 0.025, 0.14)
  f.box(silver, 0, 3.53, 10.2, 22.8, 7.06, 2.8)
  f.windows(0.22, 5.8, 8.73, 21.81, 1.54, 14, blue)
  f.box(ink, 0, 7.12, 10.15, 23.12, 0.29, 3.19)
  f.box(blue, -3.46, 2.67, 4.43, 12.6, 5.34, 8.91)
  f.windows(-5.25, 1.698, -0.077, 6.34, 2.34, 4)
  f.windows(-3.46, 4.4, -0.087, 11.08, 1.47, 6)
  for (const x of [-9.53, -5.29, -1.69, 2.57]) f.box(snow, x, 2.65, -0.242, 0.267, 5.3, 0.411)
  f.box(silver, -3.38, 5.58, 4, 13.56, 0.48, 9.38)
  f.box(blue, -3.38, 5.59, -0.707, 13.63, 0.239, 0.124)
  f.box(ink, 0, 3.42, -0.722, 10.11, 0.28, 1.79)
  f.box(lamp, 0, 3.28, -1.47, 9.826, 0.085, 0.119)
  f.sign(8.23, 1.209, 4.04, -1.642, 0x124a6d, snow)
  f.entry(brass)
  f.blade(-7.81, 3.87, blue)
  trainer(f, 7.19)
  // Control room, wind instruments and red obstruction lights.
  const x = -6.92,
    d = 4.47
  f.post(silver, x, 8, d, 1.64, 11.52)
  for (let i = 0; i < 3; i++) f.post(i === 1 ? red : ivory, x, 11.6 + i * 0.54, d, 1.692, 0.539)
  f.post(ink, x, 13.04, d, 3.08, 0.38)
  f.post(glass, x, 14.3, d, 2.594, 2.35)
  for (let i = 0; i < 10; i++) {
    const a = (i * PI) / 5
    f.box(silver, x + 2.566 * Math.sin(a), 14.3, d + 2.566 * Math.cos(a), 0.144, 2.264, 0.158)
  }
  f.post(iron, x, 15.45, d, 3.051, 0.336)
  f.post(lamp, x, 15.65, d, 2.918, 0.132)
  f.post(red, x, 15.911, d, 2.968, 0.462)
  f.post(silver, x, 16.66, d, 1.045, 1.103)
  f.post(iron, x, 18.02, d, 0.108, 3.49)
  f.gem(red, x, 19.82, d, 0.221)
  f.gem(lamp, x, 19.99, d, 0.102)
  f.flag(1.58, 5.8, 0.74, red)
}

function cross(f: Lot, x: number, y: number, d: number, size: number) {
  f.box(lamp, x, y, d, size, size * 0.316, 0.29)
  f.box(lamp, x, y, d, size * 0.316, size, 0.296)
}

function ambulance(f: Lot) {
  const x = 7.03
  f.box(snow, x, 1.86, 5.02, 2.71, 2.524, 3.56)
  f.box(snow, x, 1.551, 2.61, 2.627, 2.014, 2.294)
  f.box(ink, x, 2.035, 2.578, 2.655, 0.852, 2.317)
  f.box(pane, x, 2.051, 1.427, 2.363, 0.628, 0.061)
  f.box(snow, x, 1.112, 1.35, 2.636, 1.016, 0.868)
  f.box(ink, x, 0.649, 0.91, 2.751, 0.264, 0.261)
  f.box(red, x, 1.321, 2.981, 2.81, 0.24, 4.201)
  f.box(iron, x, 0.979, 0.888, 1.251, 0.373, 0.104)
  f.box(iron, x, 2.651, 1.792, 2.156, 0.22, 0.364)
  f.box(red, x, 2.858, 3.217, 0.539, 0.546, 0.136)
  cross(f, x, 2.872, 3.162, 0.438)
  for (const s of sides) {
    f.box(lamp, x + 0.99 * s, 1.099, 0.885, 0.363, 0.244, 0.097)
    f.box(red, x + 0.791 * s, 2.74, 1.791, 0.622, 0.231, 0.36)
    f.box(iron, x + 1.414 * s, 1.912, 1.674, 0.238, 0.401, 0.18)
    for (const d of [1.99, 5.77]) f.shape(1, ink, x + s * 1.231, 0.61, d, 0.456, 0.311, 0.456, 0, 0, PI / 2)
  }
}
export function medical(f: Lot) {
  const white = 0xe6eadf,
    marine = 0x15666c
  f.box(white, -0.98, 10.34, 7.08, 20.25, 12.44, 9.5)
  f.box(white, -3.83, 2.08, 7.08, 14.55, 4.16, 9.5)
  // Hospital wings with ribbon windows and fire stairs.
  for (let i = 0; i < 4; i++) {
    const y = 5.748 + i * 2.944
    f.windows(-0.99, y, 2.294, 19.4, 1.628, 11, marine)
    f.box(white, -0.98, y - 0.971, 2.139, 20.054, 0.25, 0.752)
    for (const s of sides) {
      f.box(glass, -0.98 + s * 10.144, y, 7.08, 0.096, 1.66, 8.11)
      f.box(white, -0.98 + s * 10.19, y - 0.953, 7.08, 0.26, 0.219, 9.261)
    }
  }
  f.box(iron, -0.98, 16.58, 7.08, 20.7, 0.363, 9.81)
  f.box(marine, -7.24, 8.729, 1.83, 4.583, 17.458, 3.583)
  f.box(red, -7.24, 13.63, -0.012, 4.181, 4.174, 0.216)
  cross(f, -7.24, 13.63, -0.218, 3.17)
  for (let j = 0; j < 3; j++) f.box(pane, -7.24, 5.02 + j * 2.296, -0.035, 2.99, 1.361, 0.184)
  f.box(white, -3.53, 1.956, 1.159, 14.38, 3.912, 2.33)
  f.windows(-5.977, 1.69, -0.066, 7.68, 2.264, 5)
  // Emergency canopy and a dedicated ambulance bay.
  f.box(stone, 7.169, 0.044, 3.837, 7.612, 0.193, 7.83)
  f.box(iron, 7.06, 1.79, 7.661, 7.214, 3.58, 0.52)
  for (const x of [3.539, 10.616]) {
    f.box(white, x, 1.916, 0.286, 0.424, 3.832, 0.45)
    f.box(red, x, 2.745, 0.286, 0.451, 0.149, 0.477)
  }
  ambulance(f)
  f.box(white, 0, 3.66, 3.74, 22.66, 0.657, 9.447)
  f.box(red, 0, 3.68, -0.994, 22.66, 0.286, 0.166)
  f.box(lamp, 0, 3.284, -0.656, 22.029, 0.125, 0.13)
  f.sign(8.72, 1.328, 4.381, -1.148, marine, snow)
  f.sign(5.93, 0.935, 4.171, -1.11, 0xb42c33, snow, 'EMERGENCY', 7.263)
  f.disk(red, -7.264, 4.282, -1.102, 1.18, 0.339)
  cross(f, -7.264, 4.282, -1.33, 1.563)
  f.entry(red)
  f.sign(1.26, 0.849, 2.218, -0.287, 0xb42c33, snow, 'ER', 2.47)
}

export function trust(f: Lot) {
  const marble = 0xe5d4b1,
    sandstone = 0xad947c,
    emerald = 0x12504a
  f.box(sandstone, 0, 5.08, 5.254, 20.59, 10.16, 10.508)
  f.box(emerald, 0, 3.887, 0.081, 18.576, 7.774, 0.226)
  for (const s of sides) {
    for (const x of [3.59, 6.911]) {
      f.windows(x * s, 3.913, -0.143, 2.356, 5.943, 2, ink)
      f.box(brass, x * s, 2.702, -0.344, 2.354, 0.091, 0.128)
    }
    for (const x of [2.04, 5.26, 8.46]) {
      f.post(marble, x * s, 3.793, -0.464, 0.499, 6.396)
      f.box(marble, x * s, 0.465, -0.464, 1.381, 0.71, 1.158)
      f.post(sandstone, x * s, 0.896, -0.464, 0.592, 0.19)
      f.post(brass, x * s, 6.769, -0.464, 0.569, 0.187)
      f.box(marble, x * s, 7.031, -0.464, 1.272, 0.369, 1.05)
    }
    for (let j = 0; j < 6; j++) f.box(marble, s * 9.78, 0.708 + 1.17 * j, -0.084, 1.233, 1.11, 0.584)
    f.box(emerald, 10.321 * s, 3.828, 5, 0.12, 6.546, 8.11)
    for (let j = 0; j < 4; j++) f.box(marble, 10.41 * s, 3.82, 1.01 + j * 2.697, 0.324, 6.741, 0.567)
    f.box(lamp, s * 1.838, 2.22, -0.989, 0.338, 0.751, 0.194)
  }
  f.box(marble, 0, 7.42, -0.236, 20.936, 0.604, 2.012)
  f.box(brass, 0, 7.727, -0.301, 20.93, 0.114, 2.071)
  f.box(marble, 0, 8.667, -0.24, 20.49, 1.788, 1.812)
  for (let j = -12; j <= 12; j++) f.box(sandstone, j * 0.764, 8.688, -1.151, 0.293, 1.204, 0.221)
  f.box(marble, 0, 9.819, 4.641, 21.296, 0.53, 12.426)
  for (let j = 0; j < 3; j++)
    f.box(j === 1 ? emerald : marble, 0, 10.388 + j * 0.574, 3.788, 13.39 - j * 2.713, 0.574, 9.551)
  f.sign(9.89, 1.249, 4.081, -1.126, emerald, 0xffdb8a)
  // Sunburst vault wheel high on the entrance axis.
  f.disk(emerald, 0, 8.941, -1.475, 2.241, 0.523)
  f.disk(brass, 0, 8.941, -1.771, 1.814, 0.139)
  f.disk(ink, 0, 8.941, -1.85, 1.513, 0.15)
  for (let i = 0; i < 4; i++) f.box(brass, 0, 8.941, -1.943, 0.195, 2.541, 0.192, 0, 0, (PI * i) / 4)
  f.disk(brass, 0, 8.941, -2.06, 0.541, 0.22)
  f.entry(brass)
  f.blade(-8.46, 4.143, emerald, 0xffdf85)
}

// Steel and glass produce hall. Four striped canopies stand in front
// of a covered arcade, with a sightline down the middle aisle.
export function hall(f: Lot) {
  const jade = 0x1f5b57
  f.box(stone, 0, 0.025, 5, 21.4, 0.194, 10)
  f.box(oak, 0, 2.52, 9.6, 21.32, 5.04, 0.53)
  f.windows(0, 2.2, 9.2, 19.8, 3.19, 7)
  f.box(wood, 0, 5.11, 4.79, 20.98, 0.281, 10.04)
  for (const s of sides) {
    f.box(0xc26841, s * 6.513, 2.449, 3.789, 8.28, 4.898, 5)
    f.windows(s * 6.513, 2.86, 1.231, 7.49, 2.53, 4)
    f.box(jade, 9.821 * s, 2.58, 0.08, 0.286, 5.16, 0.371)
    f.box(jade, 2.365 * s, 2.58, 0.08, 0.286, 5.16, 0.371)
    f.beam(jade, 2.36 * s, 3.619, 0.08, 4.335 * s, 5.039, 0.08, 0.233)
  }
  f.box(jade, 0, 4.967, -0.056, 21.61, 0.293, 0.55)
  for (let i = -5; i < 5; i++) {
    const x = 2.15 * i,
      xx = x + 2.15
    const roof = (u: number) => 8.423 - 0.027 * u * u
    const y = roof(x),
      yy = roof(xx),
      height = Math.min(y, yy) - 5.032
    f.box(i % 2 ? glass : pane, x + 1.075, 5.03 + height * 0.5, 0.039, 2.162, height, 0.131)
    f.box(
      i % 2 ? teal : jade,
      x + 1.075,
      (y + yy) / 2,
      4.717,
      Math.hypot(2.15, y - yy) + 0.06,
      0.294,
      10.518,
      0,
      0,
      Math.atan2(yy - y, 2.15),
    )
    f.beam(ivory, x, y, -0.574, xx, yy, -0.574, 0.163)
    f.box(jade, x, 5.045 + (y - 5.045) / 2, -0.124, 0.176, y - 5.045, 0.291)
  }
  for (let j = 0; j < 4; j++) {
    const x = (j - 1.5) * 4.156 + (j < 2 ? -1.43 : 1.43),
      trim = [red, teal, 0xd85637, 0x467a34][j]
    for (let k = -2; k <= 2; k++) {
      f.box(k % 2 ? ivory : trim, x + k * 0.765, 3.185, 0.088, 0.768, 0.13, 2.8, 0, 0.272)
      f.box(k % 2 ? ivory : trim, x + k * 0.765, 2.701, -1.242, 0.768, 0.233, 0.114)
    }
    for (const s of sides) f.box(oak, x + s * 1.73, 1.441, -0.469, 0.069, 2.882, 0.067)
    f.box(oak, x, 0.578, 0.041, 3.62, 0.918, 1.048)
    f.box(wood, x, 0.856, -0.514, 3.589, 0.178, 0.093)
    f.box(wood, x, 0.378, -0.514, 3.589, 0.117, 0.093)
    f.box(ivory, x, 1.053, 0.041, 3.729, 0.138, 1.133)
    for (let i = -1; i <= 1; i++) {
      const n = x + i * 1.134
      f.box(wood, n, 1.206, 0.04, 1.108, 0.179, 0.949)
      const c = [pine, 0xe69027, warm, red][j]
      for (const s of sides) {
        if (j === 2) f.box(c, n + s * 0.194, 1.512, 0.04, 0.217, 0.757, 0.182, 0, 0.24, s * 0.188)
        else f.gem(c, n + s * 0.228, 1.409, 0.019, 0.28, 0.304, 0.362)
      }
      if (j !== 2) f.gem(j === 0 ? 0x87aa47 : c, n, 1.587, 0.02, 0.289)
    }
  }
  f.disk(ink, 0, 6.432, -0.31, 1.285, 0.467)
  f.disk(lamp, 0, 6.432, -0.632, 1.058, 0.244)
  f.beam(ink, 0, 6.432, -0.802, 0.573, 6.211, -0.802, 0.118)
  f.beam(ink, 0, 6.432, -0.803, -0.283, 7.153, -0.803, 0.109)
  f.sign(8.67, 1.31, 4.114, -1.456, jade, ivory)
  for (const x of [-2.21, 2.21]) f.box(jade, x, 4.782, -0.762, 0.145, 0.161, 1.537)
  f.entry(brass, true)
  f.blade(-9.81, 3.872, jade)
}

export function cab(f: Lot) {
  const taxi = 0xffb523
  f.box(taxi, -3.745, 3.389, 4.863, 12.029, 6.778, 9.726)
  f.box(ink, -3.743, 6.771, 4.83, 12.511, 0.323, 10.021)
  f.windows(-5.616, 1.678, -0.087, 6.984, 2.163, 5)
  f.windows(-3.68, 5.482, -0.069, 10.861, 1.597, 7)
  f.box(glass, 6.122, 2.141, 8.977, 8.297, 4.282, 1.538)
  f.box(iron, 6.113, 0.021, 4.5, 8.4, 0.197, 9.11)
  for (let i = 0; i < 5; i++) f.box(taxi, 2.971 + i * 1.537, 0.13, 0.398, 0.833, 0.021, 0.228)
  for (const x of [2.03, 10.118]) {
    f.box(ink, x, 1.809, 0.71, 0.29, 3.618, 0.276)
    for (const h of [0.931, 1.379, 1.827]) f.box(taxi, x, h, 0.71, 0.306, 0.159, 0.293)
  }
  f.box(ink, 0, 3.32, 3.496, 20.91, 0.341, 8.772)
  f.box(lamp, 0, 3.134, -0.851, 20.885, 0.076, 0.075)
  f.box(taxi, 0, 3.924, -0.409, 20.86, 0.943, 1.013)
  for (const s of sides) {
    for (let i = 0; i < 14; i++)
      f.box(ink, s * (3.954 + i * 0.479), i % 2 ? 3.686 : 4.158, -0.936, 0.481, 0.48, 0.08)
  }
  f.sign(7.165, 1.45, 4.009, -1.1, ink, taxi)
  f.sign(3.425, 1.352, 7.702, 0.376, taxi, ink, 'TAXI', -3.98)
  for (const s of sides) f.box(taxi, -3.98 + s * 1.866, 7.638, 0.603, 0.372, 1.642, 0.476, 0, 0, s * 0.212)
  f.entry(taxi)
  f.flag(-8.593, 6.94, 1.824, taxi)
  // A side-on cab in the pickup lane.
  const x = 6.062,
    d = 1.987
  f.box(ink, x, 0.665, d, 5.667, 0.444, 2.288)
  f.box(taxi, x, 1.042, d, 5.643, 0.621, 2.321)
  f.box(glass, x + 0.166, 1.633, d, 3.11, 0.71, 2.061)
  f.box(taxi, x + 0.166, 1.996, d, 3.013, 0.129, 2.174)
  f.box(ink, x + 0.1, 2.116, d, 1.037, 0.201, 0.605)
  f.box(lamp, x + 0.1, 2.287, d, 0.851, 0.207, 0.474)
  for (const s of sides) {
    f.box(taxi, x + 0.166 + s * 1.548, 1.624, d, 0.199, 0.789, 2.17, 0, 0, s * 0.339)
    f.box(iron, x + 0.166 + s * 0.184, 1.632, d - 1.047, 0.112, 0.688, 0.127)
    f.box(ink, x + s * 0.664, 1.228, d - 1.167, 0.207, 0.078, 0.037)
    for (const z of [-1.11, 1.11]) {
      f.disk(ink, x + s * 1.81, 0.634, d + z, 0.535, 0.312)
      f.disk(stone, x + s * 1.81, 0.634, d + z - 0.113, 0.286, 0.173)
    }
  }
  for (let i = -8; i <= 8; i++)
    f.box(ink, x + i * 0.278, i % 2 ? 1.032 : 0.89, d - 1.178, 0.256, 0.149, 0.048)
  f.box(lamp, x - 2.789, 1.192, d - 1.021, 0.135, 0.253, 0.319)
  f.box(red, x + 2.693, 1.156, d - 1.047, 0.246, 0.327, 0.316)
}

export function conveniences(f: Lot) {
  const accent =
    f.q.road < -610 ? 0x28597c : f.q.road < -490 ? 0x315e46 : f.q.road < -300 ? 0x277965 : 0x2e5471
  f.box(pine, 0, 0.017, 4.455, 20, 0.219, 8.95)
  f.box(snow, 0, 1.942, 3.611, 10.23, 3.884, 7.222)
  f.box(accent, 0, 0.44, -0.046, 10.24, 0.869, 0.141)
  f.box(ink, 0, 4.1, 3.151, 11.54, 0.414, 8.83)
  f.box(accent, 0, 4.464, 3.21, 11.743, 0.412, 8.991)
  f.box(lamp, 0, 3.846, -0.873, 10.871, 0.139, 0.149)
  for (const s of sides) {
    const x = s * 2.711
    f.box(accent, x, 1.918, -0.132, 1.729, 2.501, 0.16)
    f.disk(lamp, x, 2.786, -0.249, 0.228, 0.078)
    f.box(ivory, x, 2.116, -0.254, 0.511, 0.718, 0.086)
    for (const side of sides) {
      f.box(ivory, x + side * 0.168, 1.47, -0.254, 0.186, 0.677, 0.087)
      f.box(ivory, x + side * 0.399, 2.044, -0.254, 0.12, 0.742, 0.087, 0, 0, s < 0 ? 0 : side * 0.282)
    }
    if (s > 0) f.shape(3, ivory, x, 1.943, -0.255, 0.403, 0.751, 0.072)
    // Slatted timber screen and tiled handwashing canopy.
    for (let j = 0; j < 5; j++) f.box(wood, s * (3.879 + j * 0.285), 1.999, -0.147, 0.189, 3.78, 0.261)
    f.box(stone, s * 6.742, 0.471, 0.629, 2.865, 0.821, 1.217)
    for (let j = -2; j <= 2; j++) {
      f.gem(j % 2 ? pine : spruce, s * 6.745 + j * 0.504, 1.092, 0.588, 0.59, 0.604, 0.518)
      f.gem(j % 2 ? ivory : brass, s * 6.745 + j * 0.542, 1.455, 0.308, 0.176)
    }
    const xx = s * 7.55
    f.post(oak, xx, 1.765, 3.384, 0.181, 3.6)
    for (let j = 0; j < 3; j++)
      f.gem(
        j ? pine : spruce,
        xx + s * (j - 1) * 0.522,
        3.722 + Math.sin(j) * 1.49,
        3.384,
        1.92 - j * 0.27,
        2.088 - j * 0.15,
        1.829,
      )
  }
  f.sign(8.313, 1.148, 3.949, -1.351, accent, snow, 'WC   /   ' + f.q.name.toUpperCase())
  f.entry(accent)
  f.blade(-4.839, 3.019, accent, snow)
}
