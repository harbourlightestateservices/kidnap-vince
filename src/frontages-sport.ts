import {
  Lot,
  sides,
  ink,
  iron,
  pane,
  brass,
  ivory,
  lamp,
  red,
  teal,
  snow,
  wood,
  oak,
  stone,
} from './frontages-parts'
const { sin, cos, PI } = Math

function flood(f: Lot, x: number, z: number) {
  f.post(iron, x, 4.137, z, 0.103, 8.274)
  f.box(ink, x, 8.123, z, 2.197, 0.774, 0.322, 0, -0.28)
  for (let j = -1; j <= 1; j++) f.box(lamp, x + j * 0.697, 8.081, z - 0.186, 0.54, 0.511, 0.16, 0, -0.28)
}

function perimeter(f: Lot, c: number) {
  for (const s of sides) {
    const x = s * 6.273
    f.box(c, x, 0.397, -0.062, 8.87, 0.533, 0.247)
    for (const y of [0.695, 1.35, 2.166]) f.box(iron, x, y, -0.062, 8.87, 0.066, 0.08)
    for (let j = 0; j < 7; j++) f.box(iron, (1.891 + j * 1.462) * s, 1.463, -0.064, 0.066, 1.727, 0.081)
    for (let j = 0; j < 6; j++)
      f.beam(iron, (1.891 + j * 1.462) * s, 0.645, -0.06, (3.353 + j * 1.462) * s, 2.166, -0.064, 0.038)
    f.box(iron, 10.66 * s, 1.141, 5.566, 0.12, 2.173, 11.341)
    f.box(c, 10.66 * s, 2.198, 5.566, 0.158, 0.118, 11.341)
    flood(f, x * 1.548, 7.79)
  }
  f.box(ink, -9.627, 2.271, -0.057, 0.187, 4.542, 0.179)
  f.blade(-9.627, 3.761, ink, brass)
  f.entry(c, true)
}

function basket(f: Lot, x: number) {
  const d = 3.511
  f.post(ink, x, 1.86, d + 1.35, 0.155, 3.72)
  f.beam(ink, x, 3.637, d + 1.35, x, 4.096, d, 0.146)
  f.box(ink, x, 3.861, d, 2.585, 1.68, 0.131)
  f.box(snow, x, 3.861, d - 0.081, 2.401, 1.491, 0.072)
  f.box(0xe65634, x, 3.631, d - 0.136, 1.062, 0.749, 0.044)
  f.box(snow, x, 3.631, d - 0.166, 0.901, 0.578, 0.042)
  f.box(red, x, 3.274, d - 0.305, 0.258, 0.111, 0.382)
  const z = d - 0.687
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4,
      b = a + PI / 4
    f.beam(
      red,
      x + 0.381 * sin(a),
      3.27,
      z + 0.381 * cos(a),
      x + 0.381 * sin(b),
      3.27,
      z + 0.381 * cos(b),
      0.058,
    )
    f.beam(
      snow,
      x + 0.381 * sin(a),
      3.23,
      z + 0.381 * cos(a),
      x + 0.252 * sin(b),
      2.597,
      z + 0.252 * cos(b),
      0.034,
    )
  }
}
export function hoops(f: Lot) {
  const orange = 0xe86631,
    court = 0x348c91
  f.box(court, 0, 0.056, 5.75, 21.51, 0.175, 11.51)
  f.box(ink, 0, 1.625, 11.454, 21.774, 3.248, 0.357)
  f.box(court, 0, 1.682, 11.263, 5.487, 3.091, 0.084)
  for (const s of sides) {
    f.box(orange, s * 0.516, 1.58, 11.181, 1.628, 0.294, 0.134, 0, 0, -s * 0.592)
    f.box(brass, s * 0.516, 2.177, 11.181, 1.628, 0.294, 0.134, 0, 0, -s * 0.592)
  }
  for (const s of sides) {
    f.box(orange, s * 6.437, 0.153, 5.562, 4.174, 0.032, 8.814)
    f.box(ivory, s * 8.534, 0.178, 5.562, 0.087, 0.044, 8.914)
    f.box(ivory, s * 4.351, 0.178, 5.562, 0.087, 0.044, 8.914)
    basket(f, 6.437 * s)
    for (let j = 0; j < 4; j++) {
      f.box(iron, s * 6.32, 0.405 + j * 0.514, 8.031 + j * 0.809, 7.147, 0.609 + j * 0.514, 0.851)
      f.box(orange, s * 6.32, 0.731 + j * 0.771, 8.031 + j * 0.809, 7.143, 0.086, 0.811)
    }
  }
  for (const d of [1.154, 9.978]) f.box(ivory, 0, 0.179, d, 17.17, 0.043, 0.079)
  perimeter(f, orange)
  // The setting sun behind the ball forms the court gate.
  f.disk(0xc34652, 0, 5.896, 0.31, 2.284, 0.282)
  f.disk(brass, 0, 5.896, 0.026, 2.033, 0.331)
  for (let j = 0; j < 4; j++) f.box(j < 2 ? red : 0xff8a43, 0, 5.261 + 0.318 * j, -0.158, 3.876, 0.138, 0.061)
  f.disk(ink, 0, 6.179, -0.263, 1.349, 0.224)
  f.disk(orange, 0, 6.179, -0.412, 1.19, 0.173)
  f.box(ink, 0, 6.179, -0.535, 2.373, 0.104, 0.103)
  f.box(ink, 0, 6.179, -0.539, 0.107, 2.369, 0.116)
  for (const s of sides) {
    f.box(ink, 1.656 * s, 2.129, -0.085, 0.191, 4.258, 0.34)
    f.box(orange, 1.666 * s, 1.304, -0.158, 0.266, 2.291, 0.361)
    for (let i = 0; i < 5; i++) {
      const a = i * 0.4 - 1
      f.beam(
        ink,
        s * (1.341 - 0.764 * cos(a)),
        6.179 + sin(a),
        -0.54,
        s * (1.341 - 0.764 * cos(a + 0.4)),
        6.179 + sin(a + 0.4),
        -0.54,
        0.087,
      )
    }
  }
  f.sign(9.417, 1.491, 4.024, -0.718, ink, 0xffbb4d)
}

function barbell(f: Lot, x: number, y: number, d: number, scale: number) {
  f.shape(1, snow, x, y, d, 0.129 * scale, 8.612 * scale, 0.129 * scale, 0, 0, PI / 2)
  for (const s of sides) {
    if (scale < 0.5) {
      f.shape(1, red, x + s * 2.959 * scale, y, d, 1.372 * scale, 1.061 * scale, 1.372 * scale, 0, 0, PI / 2)
      continue
    }
    for (let j = 0; j < 3; j++) {
      const size = (1.453 - j * 0.287) * scale
      f.shape(
        1,
        j === 1 ? ink : red,
        x + s * (2.48 + j * 0.476) * scale,
        y,
        d,
        size,
        0.484 * scale,
        size,
        0,
        0,
        PI / 2,
      )
    }
    f.shape(1, brass, x + s * 3.817 * scale, y, d, 0.394 * scale, 0.176 * scale, 0.394 * scale, 0, 0, PI / 2)
  }
}
export function ironGull(f: Lot) {
  const midnight = 0x26465b
  f.box(midnight, 0, 3.618, 5.459, 19.691, 7.236, 10.918)
  for (let i = -2; i <= 2; i++) {
    f.box(iron, i * 3.864, 7.663, 5.37, 3.921, 1.541, 10.683)
    f.box(midnight, i * 3.864 + 1.053, 8.673, 5.37, 1.924, 0.459, 10.681, 0, 0, 0.219)
    f.windows(i * 3.864, 7.611, -0.019, 3.372, 0.934, 3)
    f.box(ink, i * 3.864, 8.913, 5.023, 4.172, 0.294, 11.785, 0, 0, 0.247)
    f.box(red, i * 3.864, 8.961, -0.881, 4.159, 0.142, 0.184, 0, 0, 0.247)
  }
  for (const s of sides) {
    f.windows(s * 5.453, 1.775, -0.076, 6.854, 2.202, 4)
    f.box(ink, s * 5.451, 0.812, -0.432, 6.976, 0.125, 0.679)
    f.box(ink, s * 5.451, 1.919, -0.432, 6.976, 0.143, 0.678)
    for (let j = 0; j < 3; j++) {
      const x = s * (3.254 + j * 2.216)
      barbell(f, x, 1.16, -0.437, 0.218)
      for (let k = 0; k < 2; k++) {
        const xx = x + 0.864 * k - 0.432
        f.disk(ink, xx, 2.392, -0.418, 0.349, 0.202)
        f.disk(j % 2 ? brass : red, xx, 2.392, -0.546, 0.287, 0.071)
        f.disk(stone, xx, 2.392, -0.348, 0.077, 0.639)
      }
    }
    for (const x of [1.878, 9.433]) {
      f.box(ink, s * x, 3.621, -0.229, 0.459, 7.236, 0.46)
      f.box(red, s * x, 4.924, -0.525, 0.182, 4.445, 0.101)
    }
    for (let n = 0; n < 3; n++) {
      f.box(ink, s * 9.898, 3.561, 1.871 + n * 3.537, 0.354, 7.136, 0.333)
      f.box(pane, s * 9.87, 4.723, 1.871 + n * 3.537, 0.112, 2.183, 2.537)
    }
  }
  f.box(ink, 0, 3.451, -0.348, 19.67, 0.817, 0.997)
  f.box(lamp, 0, 3.072, -0.858, 19.684, 0.103, 0.142)
  barbell(f, 0, 6.117, -0.874, 1.023)
  for (const s of sides) f.box(red, s * 6.682, 5.602, -0.253, 0.361, 2.671, 0.179, 0, 0, s * -0.6)
  f.sign(10.317, 1.507, 4.056, -1.211, ink, 0xffcf61)
  f.entry(brass)
  f.blade(-8.862, 4.666, ink, brass)
}

export function crag(f: Lot) {
  const blue = 0x147b99,
    turquoise = 0x31929a,
    coral = 0xf25d3e
  f.box(ink, 0, 3.838, 5.158, 20.472, 7.676, 10.316)
  f.windows(0, 5.254, -0.076, 18.293, 3.714, 10)
  for (const s of sides) {
    const x = s * 6.574,
      height = s < 0 ? 12.763 : 15.325
    f.box(iron, x, height / 2, 3.852, 6.178, height, 7.592)
    f.box(s < 0 ? blue : turquoise, x, height / 2, -0.024, 5.896, height, 0.324)
    // Angled faces and faceted bolt-on holds, with routes marked by colour.
    for (let j = 0; j < 3; j++) {
      const xx = x + s * (j - 1) * 1.881,
        d = -0.233
      f.box(
        [0x38859b, 0x147c89, 0x286675][j],
        xx,
        height * 0.49,
        d,
        1.891,
        height * 0.971,
        0.269,
        j === 1 ? 0 : j === 0 ? 0.16 : -0.16,
      )
      for (let k = 0; k < 10; k++) {
        const u = xx + Math.sin(j * 4.711 + k * 1.481) * 0.576
        const y = height * (0.062 + k * 0.093) + 0.159 * cos(j + k)
        const size = k % 4 === 0 ? 0.478 : 0.268
        f.gem([brass, coral, 0x9bddca][j], u, y, d - 0.246, size, size * 0.751, 0.266)
        if (k % 4 === 0) f.disk(ink, u, y, d - 0.474, 0.064, 0.042)
      }
    }
    f.box(ink, x, height, -0.296, 6.364, 0.314, 0.811)
    f.box(coral, x, height + 0.167, -0.296, 6.487, 0.233, 0.816)
    f.box(lamp, x, height - 0.191, -0.704, 5.694, 0.067, 0.051)
    f.beam(brass, x - 0.456, height, -0.749, x + 0.428, 2.041, -0.749, 0.052)
    f.beam(brass, x - 0.456, height, -0.749, x - 0.456, 0.581, -0.749, 0.052)
    f.disk(iron, x - 0.456, height, -0.751, 0.188, 0.089)
    f.box(coral, x, 0.361, -0.388, 6.496, 0.424, 1.055)
    f.flag(x - 0.682, height + 0.18, 0.461, s < 0 ? brass : coral)
  }
  f.box(ink, 0, 3.275, -0.48, 7.179, 0.246, 1.623)
  for (const s of sides) {
    f.box(coral, s * 2.358, 1.698, -0.251, 0.273, 3.396, 0.516)
    f.beam(snow, s * 1.863, 5.324, -0.304, s * 0.174, 7.255, -0.304, 0.237)
    f.beam(brass, s * 1.429, 5.112, -0.301, s * 0.087, 6.672, -0.301, 0.134)
  }
  f.sign(7.123, 1.407, 4.037, -1.369, ink, 0xffc455)
  f.entry(coral)
  f.blade(-9.554, 3.918, blue)
}

// Playing pieces in the windows and a pair of sixes on the roof.
function pawn(f: Lot, x: number, y: number, d: number, c: number) {
  f.post(c, x, y + 0.077, d, 0.278, 0.154)
  f.shape(3, c, x, y + 0.317, d, 0.235, 0.537, 0.235)
  f.post(c, x, y + 0.481, d, 0.193, 0.129)
  f.gem(c, x, y + 0.695, d, 0.227, 0.246, 0.227)
}
export function lounge(f: Lot) {
  const plum = 0x683741,
    cherry = 0xb8523b
  f.box(plum, 0, 3.711, 4.838, 17.932, 7.422, 9.676)
  f.box(ink, 0, 7.513, 4.63, 18.433, 0.413, 10.171)
  f.box(brass, 0, 7.261, -0.381, 18.388, 0.103, 0.211)
  f.box(oak, 0, 3.162, -0.325, 18.137, 0.271, 0.949)
  f.box(brass, 0, 3.094, -0.803, 18.202, 0.126, 0.141)
  for (const s of sides) {
    const x = 5.431 * s
    f.windows(x, 1.852, -0.046, 5.756, 2.258, 3, oak)
    f.windows(x, 5.798, -0.108, 5.726, 1.957, 3)
    f.box(wood, x, 0.794, -0.314, 5.866, 0.193, 0.698)
    for (let j = 0; j < 3; j++) {
      const xx = x + (j - 1) * 1.91
      if (j === 1) pawn(f, xx, 0.914, -0.433, s > 0 ? brass : red)
      else
        for (let n = 0; n < 4; n++)
          f.box(
            [brass, cherry, teal, ivory][(n + j) % 4],
            xx,
            1.023 + n * 0.215,
            -0.318,
            1.123,
            0.201,
            0.531,
            0.141 * cos(n),
          )
      f.post(oak, xx, 2.78, -0.429, 0.038, 0.542)
      f.shape(3, s === -1 ? red : teal, xx, 2.439, -0.432, 0.358, 0.358, 0.358)
      f.gem(lamp, xx, 2.294, -0.436, 0.111)
    }
    for (const u of [2.157, 8.791]) {
      f.box(wood, u * s, 3.716, -0.263, 0.378, 7.151, 0.38)
      for (const h of [0.389, 3.243, 7.12]) f.box(brass, u * s, h, -0.27, 0.455, 0.125, 0.464)
    }
    f.box(ink, x, 3.893, -0.187, 6.939, 1.183, 0.211)
    for (let j = 0; j < 6; j++)
      for (let n = 0; n < 2; n++)
        f.box(
          (j + n) % 2 ? ivory : ink,
          s * (5.486 + j * 0.565),
          3.598 + n * 0.574,
          -0.347,
          0.567,
          0.564,
          0.128,
        )
    // Large dice rotated around their pip patterns.
    const cx = 1.731 * s,
      cy = 7.31,
      angle = -s * 0.203
    f.box(s === 1 ? red : ivory, cx, cy, -0.538, 2.883, 2.883, 1.115, 0, 0, angle)
    for (const u of [-0.69, 0.69])
      for (const v of [-0.762, 0, 0.762]) {
        const xx = cx + cos(angle) * u - sin(angle) * v,
          yy = cy + sin(angle) * u + cos(angle) * v
        f.disk(s === 1 ? ivory : ink, xx, yy, -1.127, 0.217, 0.117)
      }
    for (let j = 0; j < 4; j++) f.gem(lamp, s * (5.463 + j * 1.033), 4.578, -0.388, 0.121)
  }
  f.sign(10.432, 1.514, 4.012, -0.999, 0x174555, 0xffd984)
  f.entry(brass)
  f.blade(-8.788, 4.165, plum)
}

export function dock(f: Lot) {
  const stripe = 0x46b5a4,
    slate = 0x536c8a
  f.box(0x82959d, 0, 0.065, 5.659, 21.223, 0.148, 11.318)
  f.box(slate, 0, 0.165, 5.659, 4.93, 0.068, 11.318)
  f.box(ink, 0, 1.121, 11.2, 21.437, 2.211, 0.278)
  for (const s of sides) {
    f.box(ivory, s * 2.333, 0.198, 5.659, 0.086, 0.039, 11.31)
    for (let i = 0; i < 5; i++)
      f.box(stripe, s * 0.314, 0.216, 2.521 + i * 1.822, 0.739, 0.033, 0.154, -s * 0.495)
    // A circular quarterpipe, with a raised rear platform and coping.
    const r = 3.553,
      start = 5.525
    for (let j = 0; j < 8; j++) {
      const a = ((j + 0.5) * PI) / 16,
        y = 0.19 + r * (1 - cos(a)),
        x = (start + r * sin(a)) * s
      f.box(slate, x, y, 5.171, 0.719, 0.227, 7.716, 0, 0, a * s)
      f.box(stripe, x, y, 1.291, 0.738, 0.331, 0.147, 0, 0, a * s)
      f.box(brass, x, y - 0.028, 1.168, 0.738, 0.087, 0.097, 0, 0, a * s)
    }
    f.box(iron, 9.79 * s, 1.919, 5.183, 1.551, 3.839, 7.713)
    f.box(stripe, 9.79 * s, 3.831, 5.183, 1.583, 0.143, 7.816)
    f.box(snow, s * 9.044, 3.831, 5.183, 0.162, 0.156, 7.858)
    for (const d of [1.517, 5.213, 8.967]) f.post(iron, 10.5 * s, 4.352, d, 0.062, 1.146)
    f.box(iron, 10.5 * s, 4.914, 5.192, 0.104, 0.103, 7.762)
    f.box(ink, 3.835 * s, 0.489, 5.046, 1.175, 0.761, 5.559)
    f.box(brass, 3.835 * s, 0.867, 5.046, 1.197, 0.054, 5.618)
    f.box(stripe, s * 1.646, 2.042, 0.168, 0.191, 4.084, 0.238)
    f.flag(s * 9.661 - 0.6, 3.892, 6.121, s > 0 ? red : stripe)
  }
  perimeter(f, stripe)
  // Skateboard above the gate, with upturned nose and tail, trucks and wheels.
  f.box(ink, 0, 4.398, -0.087, 9.813, 0.523, 0.626)
  f.box(red, 0, 4.387, -0.428, 9.831, 0.329, 0.091)
  f.box(ink, 0, 5.222, -0.074, 9.813, 1.311, 0.456)
  for (const s of sides) {
    f.box(ink, 5.699 * s, 4.711, -0.087, 1.931, 0.542, 0.626, 0, 0, s * 0.362)
    f.box(red, 5.699 * s, 4.711, -0.427, 1.92, 0.331, 0.093, 0, 0, s * 0.362)
    f.box(iron, 3.772 * s, 3.861, 0.056, 0.431, 0.709, 0.218)
    f.disk(iron, 3.772 * s, 3.693, -0.221, 0.567, 0.388)
    f.disk(ivory, 3.772 * s, 3.693, -0.483, 0.462, 0.19)
    f.disk(ink, 3.772 * s, 3.693, -0.621, 0.184, 0.166)
  }
  f.sign(9.498, 1.385, 5.284, -0.553, ink, 0xffc040)
}
