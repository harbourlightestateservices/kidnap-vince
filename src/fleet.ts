import { drivewayHeight } from '../shared/getaway'
import * as T from 'three'
import { ball, box, group, line, ring, shade, tube } from './art'
import { amber, cream, finish, metal, plate, red } from './town'
import { arrival, capacity, chairAt, rideOf, seatHeight } from '../shared/fleet'
import { angle, clamp, pi, rideHandling, type World } from '../shared/sim'

const tyre = 0x191d23,
  chrome = 0xb4c6ca,
  steel = 0x53646c,
  lamp = 0xffefb5,
  ruby = 0xca2926,
  ivory = 0xfff4d8,
  gold = 0xf4bc58,
  leather = 0x583733
const scooterColors = [0xe24837, 0x389ccc, 0xe29c27, 0x339780, 0x966dc6, 0xdb568a]

// All modelling uses local -Z as the nose. The seat and dashboard positions
// share physical coordinates with the server's boarding points.
function wheel(parent: T.Group, x: number, z: number, r: number, width: number, bicycle = false) {
  const axle = group(parent, x, r, z),
    spin = group(axle)
  const thickness = bicycle ? 0.031 : Math.min(width * 0.41, r * 0.243)
  ring(spin, tyre, 0, 0, 0, r - thickness, thickness).rotation.y = pi / 2
  if (bicycle) {
    ring(spin, chrome, 0, 0, 0, r - 0.064, 0.011).rotation.y = pi / 2
    for (let j = 0; j < 10; j++)
      box(spin, chrome, 0, 0, 0, 0.006, 2 * (r - 0.064), 0.006).rotation.x = (j * pi) / 10
    box(spin, amber, 0, r * 0.57, 0, 0.025, 0.068, 0.021)
  } else {
    tube(spin, tyre, 0, 0, 0, r * 0.896, width * 0.83).rotation.z = pi / 2
    tube(spin, steel, 0, 0, 0, r * 0.629, width * 0.88).rotation.z = pi / 2
    for (const d of x ? [Math.sign(x)] : [-1, 1]) {
      const side = d * width * 0.45
      ring(spin, chrome, side, 0, 0, r * 0.619, 0.013).rotation.y = pi / 2
      for (let j = 0; j < 5; j++)
        box(spin, chrome, side, 0, 0, 0.027, r * 1.18, r * 0.11).rotation.x = (j * pi) / 5
    }
  }
  tube(spin, metal, 0, 0, 0, r * 0.214, width * 1.025).rotation.z = pi / 2
  tube(spin, chrome, 0, 0, 0, r * 0.114, width * 1.09).rotation.z = pi / 2
  finish(spin)
  return { axle, spin, r, front: z < 0 }
}

function dial(g: T.Group, x: number, y: number, z: number, r: number) {
  tube(g, tyre, x, y, z, r, 0.03).rotation.x = pi / 2
  ring(g, chrome, x, y, z + 0.016, r, 0.004)
  for (let i = -5; i <= 5; i++) {
    const th = i * 0.449
    box(
      g,
      i > 3 ? ruby : ivory,
      x + Math.sin(th) * r * 0.79,
      y + Math.cos(th) * r * 0.79,
      z + 0.016,
      0.003,
      r * 0.19,
      0.004,
    ).rotation.z = -th
  }
  box(g, ruby, x - 0.013, y + 0.011, z + 0.021, 0.005, r * 0.76, 0.003).rotation.z = 0.79
  ball(g, chrome, x, y, z + 0.022, 0.006)
}

function cockpit(root: T.Group, g: T.Group, ride: number, trim: number) {
  const driver = chairAt(ride, 0),
    h = seatHeight[ride],
    x = driver.x,
    z = driver.z - 0.51,
    front = z - 0.181,
    width = rideHandling[ride].halfWidth
  const raised = ride === 4 || ride === 9
  box(g, metal, 0, h - 0.571, front - 0.055, width * 1.97, 0.25, 0.306, 1)
  box(g, trim, 0, h - 0.519, front + 0.094, width * 1.94, 0.044, 0.026)
  box(g, tyre, x, h - 0.384, front, 0.39, 0.166, 0.126, 1)
  for (const d of [-1, 1]) {
    dial(g, x + d * 0.093, h - 0.376, front + 0.065, 0.071)
    for (let k = 0; k < 4; k++)
      box(g, steel, d * width * 0.826, h - 0.491 + k * 0.016, front + 0.105, 0.128, 0.009, 0.019)
  }
  box(g, tyre, 0, h - 0.49, front + 0.106, 0.253, 0.172, 0.025, 1)
  box(g, 0x286f79, 0, h - 0.46, front + 0.121, 0.209, 0.071, 0.011)
  for (let k = 0; k < 9; k++) {
    const bar = 0.035 + 0.013 * Math.cos(k * 2)
    box(g, k === 5 ? amber : ivory, (k - 4) * 0.021, h - 0.482 + bar / 2, front + 0.128, 0.008, bar, 0.004)
  }
  for (const d of [-1, 1])
    tube(g, chrome, d * 0.078, h - 0.542, front + 0.123, 0.024, 0.023).rotation.x = pi / 2
  const column = group(root, x, h - 0.402, z)
  column.rotation.x = raised ? -0.58 : -0.34
  const steering = group(column)
  const r = raised ? 0.204 : 0.178
  ring(steering, tyre, 0, 0, 0, r, 0.021)
  ring(steering, steel, 0, 0, 0.014, r, 0.004)
  for (const d of [-1, 1]) {
    line(steering, tyre, [0, 0, 0], [d * r, 0.024, 0], 0.023)
    line(steering, chrome, [d * 0.043, 0.006, 0.018], [d * r * 0.88, 0.028, 0.018], 0.006)
  }
  line(steering, tyre, [0, 0, 0], [0, -r, 0], 0.024)
  box(steering, metal, 0, 0, 0.017, 0.135, 0.098, 0.04, 1)
  box(steering, trim, 0, 0, 0.039, 0.061, 0.027, 0.009)
  box(steering, ivory, 0, r, 0.014, 0.016, 0.046, 0.011)
  finish(steering, false)
  return steering
}

function saddle(g: T.Group, ride: number, n: number, col: number) {
  const { x, z } = chairAt(ride, n),
    y = seatHeight[ride] - 0.853
  const width = ride === 6 ? 0.624 : 0.736
  box(g, metal, x, y - 0.19, z, width * 0.67, 0.33, 0.355)
  box(g, col, x, y, z, width, 0.165, 0.57, 1)
  box(g, col, x, y + 0.325, z + 0.254, width, 0.611, 0.137, 1).rotation.x = 0.091
  for (const d of [-1, 1]) {
    box(g, chrome, x + d * 0.104, y + 0.65, z + 0.272, 0.017, 0.116, 0.017)
    box(g, 0x20262a, x + d * width * 0.41, y + 0.315, z + 0.171, 0.06, 0.525, 0.101, 1)
  }
  if (ride !== 6 && ride !== 8) box(g, col, x, y + 0.785, z + 0.28, 0.373, 0.212, 0.132, 1)
}

function twoWheeler(root: T.Group, g: T.Group, ride: number, index: number) {
  const bike = ride === 7,
    paint = scooterColors[index],
    r = bike ? 0.343 : 0.236,
    offset = rideHandling[ride].halfLength - r,
    bars = bike ? -0.86 : -0.494
  const wheels = [-1, 1].map((d) => wheel(root, 0, d * offset, r, bike ? 0.107 : 0.143, bike))
  for (const d of [-1, 1]) {
    line(g, chrome, [d * 0.076, r, -offset], [d * 0.053, 1.066, bars], 0.024)
    line(g, paint, [d * 0.076, r, offset], [d * 0.067, 0.34, bike ? 0.474 : 0.07], 0.023)
  }
  line(g, metal, [0, 0.571, bars - 0.029], [0, 1.165, bars], 0.032)
  if (bike) {
    for (let n = 0; n < 2; n++) {
      const { z } = chairAt(ride, n),
        before = n ? chairAt(ride, 0).z : bars
      line(g, paint, [0, 0.339, z - 0.09], [0, 0.731, z], 0.026)
      line(g, paint, [0, 0.669, z], [0, 0.73, before], 0.022)
      line(g, paint, [0, 0.339, z - 0.09], [0, 0.731, before], 0.029)
      line(g, chrome, [0, 0.656, z], [0, 0.851, z], 0.022)
      box(g, leather, 0, 0.855, z, 0.251, 0.086, 0.269, 1)
      ring(g, metal, 0.053, 0.339, z - 0.09, 0.11, 0.017).rotation.y = pi / 2
      for (const d of [-1, 1]) {
        line(g, chrome, [d * 0.05, 0.339, z - 0.09], [d * 0.07, 0.339 + d * 0.108, z - 0.169], 0.017)
        box(g, tyre, d * 0.133, 0.339 + d * 0.108, z - 0.169, 0.126, 0.036, 0.085)
      }
      line(g, steel, [0.064, 0.446, z - 0.09], [0.064, 0.402, n ? offset : chairAt(ride, 1).z - 0.09], 0.009)
    }
    line(g, paint, [0, 0.72, 0.54], [0, r, offset], 0.022)
    line(g, metal, [0, 0.674, -0.381], [0, 1.036, -0.093], 0.021)
    box(g, leather, 0, 1.019, -0.11, 0.55, 0.045, 0.044, 1)
    // Wicker picnic basket over the front wheel.
    box(g, 0xa16834, 0, 0.809, -1.089, 0.425, 0.239, 0.262, 1)
    for (let k = 0; k < 4; k++) box(g, 0xc8995b, 0, 0.718 + k * 0.067, -1.089, 0.435, 0.023, 0.27)
    for (const d of [-1, 1]) box(g, leather, d * 0.13, 0.826, -1.229, 0.041, 0.264, 0.015)
    box(g, ruby, 0, 0.689, 1.064, 0.114, 0.075, 0.042, 1)
  } else {
    box(g, metal, 0, 0.231, -0.052, 0.402, 0.103, 0.829, 1)
    box(g, paint, 0, 0.459, 0.308, 0.467, 0.436, 0.877, 1)
    box(g, paint, 0, 0.538, -0.445, 0.444, 0.62, 0.162, 1).rotation.x = -0.145
    box(g, ivory, 0, 0.539, -0.551, 0.084, 0.59, 0.015).rotation.x = -0.145
    box(g, paint, 0, 0.523, -0.673, 0.221, 0.097, 0.427, 1)
    box(g, leather, 0, 0.716, 0.263, 0.418, 0.15, 0.706, 1)
    box(g, cream, 0, 0.661, 0.268, 0.42, 0.023, 0.68)
    box(g, ruby, 0, 0.536, 0.759, 0.214, 0.089, 0.068, 1)
    for (const d of [-1, 1]) {
      box(g, chrome, d * 0.222, 0.48, 0.316, 0.049, 0.086, 0.449, 1)
      box(g, metal, d * 0.139, 0.304, 0.414, 0.069, 0.143, 0.412, 1)
      line(g, steel, [d * 0.147, 0.727, bars], [d * 0.138, 1.134, bars], 0.013)
    }
    box(g, ivory, 0, 0.83, 0.66, 0.424, 0.294, 0.321, 1)
    box(g, paint, 0, 0.947, 0.66, 0.438, 0.103, 0.329, 1)
    box(g, tyre, 0, 0.817, 0.828, 0.086, 0.067, 0.014)
    plate(root, 'BAY  0' + (index + 1), 0, 0.39, 0.782, 0.281, 0.088)
  }
  const steering = group(root, 0, 1.145, bars)
  const tint = bike ? chrome : paint
  box(steering, tint, 0, -0.014, 0, 0.467, 0.069, 0.08, 1)
  for (const d of [-1, 1]) {
    box(steering, tyre, d * 0.281, 0, 0.019, 0.14, 0.046, 0.053, 1).rotation.y = -d * 0.164
    line(steering, chrome, [d * 0.221, -0.024, 0], [d * 0.338, -0.028, -0.053], 0.008)
    if (!bike) {
      line(steering, metal, [d * 0.18, 0.007, 0], [d * 0.295, 0.187, -0.083], 0.009)
      ball(steering, metal, d * 0.295, 0.196, -0.077, 0.079, 0.056, 0.024)
      ball(steering, 0x98c2ce, d * 0.295, 0.196, -0.067, 0.069, 0.049, 0.024)
    }
  }
  tube(steering, tint, 0, -0.078, -0.066, 0.099, 0.15).rotation.x = pi / 2
  tube(steering, lamp, 0, -0.078, -0.143, 0.081, 0.017).rotation.x = pi / 2
  const console = group(steering, 0, 0.001, 0.048)
  console.rotation.x = -0.531
  dial(console, 0, 0, 0, 0.066)
  finish(steering)
  return { wheels, steering }
}

// Body panels are closed prisms in side profile. Sloped bonnets, separate
// pillars and open glazing keep all six eye positions free of solid faces.
function panel(g: T.Group, c: number, width: number, profile: number[][], x = 0) {
  const shape = new T.Shape(profile.map(([z, y]) => new T.Vector2(-z, y)))
  const geo = new T.ExtrudeGeometry(shape, {
    depth: width - 0.056,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.028,
    bevelSegments: 2,
  })
  const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color: c }))
  m.rotation.y = pi / 2
  m.position.x = x - width / 2 + 0.028
  g.add(m)
}
function coachwork(root: T.Group, g: T.Group, ride: number, index: number, paint: number) {
  const { halfLength: l, halfWidth: w } = rideHandling[ride],
    h = seatHeight[ride],
    driver = chairAt(ride, 0),
    pickup = ride === 1,
    bus = ride === 4,
    limo = ride === 5,
    ice = ride === 9,
    tall = bus || ice,
    front = driver.z - 0.828,
    rear = pickup ? 0.941 : ride === 3 ? 1.266 : l - 0.13,
    roof = h + (tall ? 0.539 : 0.294),
    sill = h - 0.483,
    trim = limo ? gold : ice ? 0x49a8a1 : bus ? 0xf7ac39 : chrome
  const nose = tall ? -l + 0.12 : front
  const sides = [
    [-l + 0.13, 0.25],
    [-l + 0.028, 0.42],
    [-l + 0.058, sill - 0.212],
    [nose, sill],
    [rear, sill],
    [l - 0.039, sill - 0.105],
    [l - 0.028, 0.32],
    [l - 0.168, 0.24],
  ]
  const deck = Math.max(0.247, h - 1.282)
  box(g, tyre, 0, (deck + 0.212) / 2, 0, w * 1.817, deck - 0.2, 2 * l - 0.241)
  box(g, metal, 0, deck - 0.024, 0, w * 1.914, 0.055, 2 * l - 0.246)
  panel(g, paint, w * 1.91, [...sides.slice(0, 4), [front, sill], [front, 0.245]])
  const tail = pickup ? 1.88 : Math.min(l - 0.221, chairAt(ride, capacity[ride] - 1).z + 0.447)
  box(g, paint, 0, (sill + 0.14) / 2, (tail + l) / 2, w * 1.932, sill - 0.327, l - tail - 0.05, 1)
  // Separate side sheets keep the footwells open. The pickup's rear
  // bench sits behind the cab, just inside the bed rails.
  const windshield = nose + (tall ? 0.043 : 0.274)
  const rearTop = rear - (tall ? 0.045 : 0.184)
  box(
    g,
    tall ? ivory : paint,
    0,
    roof,
    (windshield + rearTop) / 2,
    w * 1.974,
    tall ? 0.19 : 0.126,
    rearTop - windshield + 0.19,
    1,
  )
  box(
    g,
    tall ? cream : metal,
    0,
    roof - 0.079,
    (windshield + rearTop) / 2,
    w * 1.77,
    0.063,
    rearTop - windshield,
  )
  for (const d of [-1, 1]) {
    const x = d * w * 0.913
    panel(g, paint, 0.089, sides, d * (w * 0.975 - 0.0445))
    box(g, metal, d * (w * 0.975 - 0.098), sill - 0.189, 0.056, 0.028, 0.346, 2 * l - 0.55)
    box(g, steel, d * (w * 0.975 - 0.124), sill - 0.291, 0.056, 0.076, 0.074, 2 * l - 0.56, 1)
    line(g, paint, [x, sill - 0.049, nose], [x * 0.945, roof, windshield], 0.056)
    line(g, paint, [x, sill - 0.073, rear], [x, roof, rearTop], 0.072)
    box(g, trim, d * w * 0.976, sill - 0.132, 0, 0.023, tall ? 0.146 : 0.037, 2 * l - 0.303)
    box(g, tyre, d * w * 0.975, 0.364, 0, 0.028, 0.084, 2 * l - 0.252)
    for (let j = 0; j < (ride === 3 || pickup ? 2 : 3); j++) {
      const z = chairAt(ride, j * 2).z + 0.344
      if (z < rear - 0.17) box(g, metal, x, (sill + roof) / 2, z, 0.076, roof - sill, 0.084)
      box(g, trim, d * w * 0.982, sill - 0.064, z - 0.106, 0.057, 0.036, 0.194, 1)
      box(g, steel, d * w * 0.978, (sill + 0.347) / 2, z, 0.011, sill - 0.394, 0.013)
    }
    const my = h - 0.121,
      mz = driver.z - 0.49
    line(g, metal, [x, sill, mz], [d * (w + 0.069), my - 0.036, mz], 0.023)
    box(g, metal, d * (w + 0.082), my, mz, 0.222, tall ? 0.331 : 0.167, 0.094, 1)
    box(g, 0x94b7c7, d * (w + 0.082), my, mz + 0.049, 0.19, tall ? 0.287 : 0.128, 0.014)
    if (pickup) {
      box(g, chrome, x, 1.134, 1.59, 0.093, 0.111, 1.392)
      line(g, metal, [x, 0.94, 0.941], [x, 1.83, 0.941], 0.041)
      line(g, metal, [x, 1.83, 0.941], [x, 1.06, 1.841], 0.041)
    }
    if (tall) {
      box(g, trim, d * w * 0.961, roof - 0.083, 0, 0.079, 0.137, 2 * l - 0.193)
      for (let j = 0; j < 6; j++)
        box(g, amber, d * w * 0.978, 0.46, -l + 0.39 + ((2 * l - 0.78) * j) / 5, 0.037, 0.067, 0.126)
    }
  }
  if (pickup) {
    box(g, metal, 0, 1.81, 0.94, w * 1.842, 0.098, 0.098)
    box(g, paint, 0, 1.081, l - 0.085, w * 1.951, 0.135, 0.133)
  }
  const y = sill - (tall ? 0.379 : 0.274)
  for (const d of [-1, 1]) {
    const x = d * w * 0.753
    box(g, metal, x, y, -l + 0.024, w * 0.435, 0.215, 0.127, 1)
    box(g, lamp, x, y, -l - 0.034, w * 0.352, 0.132, 0.057, 1)
    box(g, amber, d * w * 0.911, y, -l - 0.041, 0.053, 0.139, 0.056)
    box(g, ruby, x, y, l - 0.033, w * 0.355, 0.184, 0.101, 1)
    box(g, ivory, x, y - 0.025, l + 0.022, w * 0.308, 0.036, 0.021)
    box(g, tall ? metal : chrome, 0, 0.324, d * (l - 0.059), w * 1.964, 0.133, 0.152, 1)
  }
  box(g, tyre, 0, y, -l + 0.009, w * 1.031, tall ? 0.453 : 0.238, 0.113)
  for (let j = -2; j <= 2; j++)
    box(g, tall ? steel : chrome, 0, y + j * (tall ? 0.074 : 0.041), -l - 0.048, w * 0.983, 0.016, 0.018)
  box(g, trim, 0, y, -l - 0.066, 0.119, 0.119, 0.035).rotation.z = pi / 4
  plate(
    root,
    limo ? 'VIP  01' : pickup ? 'COD  4X4' : ice ? 'SOFT  01' : bus ? 'ROUTE  8' : 'BAY  0' + (index + 1),
    0,
    0.34,
    l + 0.021,
    0.465,
    0.146,
  )
  if (!tall) {
    for (const d of [-1, 1])
      box(
        g,
        limo ? gold : metal,
        d * 0.164,
        sill - 0.084,
        (nose - l) / 2,
        limo ? 0.038 : 0.093,
        0.02,
        nose + l - 0.058,
      ).rotation.x = -0.188
    if (limo) {
      ring(g, gold, 0, sill - 0.038, -l + 0.379, 0.057, 0.009)
      for (const d of [-1, 1])
        line(g, gold, [d * 0.45, roof + 0.067, -0.44], [d * 0.45, roof + 0.067, 1.74], 0.015)
    }
    return
  }
  box(g, metal, 0, roof - 0.17, nose - 0.018, w * 1.823, 0.329, 0.088)
  plate(
    root,
    bus ? '08    HARBOUR EXPRESS' : 'SCOOPS   ON   TOUR',
    0,
    roof - 0.17,
    nose - 0.071,
    1.84,
    0.261,
    pi,
    bus ? '#122328' : '#a83461',
    bus ? '#ffba38' : '#fff9eb',
  )
  for (let j = -2; j <= 2; j++) box(g, amber, j * 0.415, roof + 0.035, nose, 0.144, 0.069, 0.103, 1)
  if (bus) {
    for (const d of [-1, 1]) {
      box(g, ivory, d * w * 0.982, 0.876, 0, 0.037, 0.451, 2 * l - 0.212)
      plate(
        root,
        'BAY   TRANSIT',
        d * (w * 0.982 + 0.022),
        0.865,
        0.062,
        1.74,
        0.295,
        (d * pi) / 2,
        '#ffefce',
        '#174c57',
      )
      for (let j = 0; j < 3; j++) {
        const z = driver.z + j * 1.11 + 0.28
        line(g, gold, [d * 0.848, 1.16, z], [d * 0.848, roof, z], 0.025)
        line(g, steel, [d * 0.753, 2.194, z], [d * 0.886, 2.194, z], 0.018)
      }
    }
    box(g, cream, 0, roof + 0.168, 0.28, 1.32, 0.217, 2.233, 1)
    for (let j = 0; j < 9; j++) box(g, metal, 0, roof + 0.288, -0.447 + j * 0.165, 0.951, 0.015, 0.084)
  } else {
    // Mint awning, striped serving windows and a rooftop waffle cone.
    for (const d of [-1, 1]) {
      for (let j = 0; j < 11; j++) {
        const z = -0.537 + j * 0.247
        box(g, j % 2 ? ivory : trim, d * w, roof - 0.184, z, 0.49, 0.067, 0.248).rotation.z = -d * 0.23
        box(g, j % 2 ? ivory : trim, d * (w + 0.218), roof - 0.321, z, 0.053, 0.184, 0.248, 1)
      }
      plate(root, 'FROSTY   GULL', d * (w + 0.007), 0.831, 0.331, 2.49, 0.403, (d * pi) / 2, '#b73365')
      box(g, ivory, d * w, 1.244, 0.594, 0.289, 0.082, 2.19)
    }
    const cone = group(g, 0, roof + 0.055, 0.25)
    cone.rotation.x = -0.147
    tube(cone, 0xd89754, 0, 0.466, 0, 0.093, 0.952, 4.67)
    for (let j = 0; j < 6; j++)
      ring(cone, 0xffca76, 0, 0.137 + j * 0.15, 0, 0.145 + j * 0.055, 0.014).rotation.x = pi / 2
    for (let j = 0; j < 4; j++)
      ball(cone, j % 2 ? ivory : 0xf289ab, 0, 1 + j * 0.219, 0, 0.537 - j * 0.09, 0.261, 0.537 - j * 0.09)
    ball(cone, ruby, 0.061, 1.932, 0, 0.133)
  }
}

function openCart(root: T.Group, g: T.Group, ride: number, index: number, paint: number) {
  const pub = ride === 8,
    { halfWidth: w, halfLength: l } = rideHandling[ride],
    roof = seatHeight[ride] + 0.493,
    front = chairAt(ride, 0).z - 0.883
  const board = pub ? 0xa86233 : ivory
  box(g, metal, 0, 0.284, 0, w * 1.88, 0.144, 2 * l - 0.121, 1)
  box(g, paint, 0, 0.401, 0, w * 1.953, 0.206, 2 * l - 0.154, 1)
  box(g, board, 0, 0.496, 0, w * 1.881, 0.074, 2 * l - 0.15)
  box(g, paint, 0, 0.663, (-l + front) / 2, w * 1.94, 0.474, l + front, 1)
  box(g, board, 0, 0.926, (-l + front) / 2, w * 1.916, 0.094, l + front, 1)
  for (const d of [-1, 1]) {
    const x = d * w * 0.931
    box(g, tyre, 0, 0.304, d * (l - 0.071), w * 1.863, 0.115, 0.152, 1)
    box(g, metal, x, 0.579, l - 0.724, 0.104, 0.288, 1.238, 1)
    box(g, lamp, x * 0.76, 0.661, -l + 0.019, 0.211, 0.114, 0.047, 1)
    box(g, ruby, x * 0.765, 0.513, l - 0.061, 0.183, 0.104, 0.063)
    line(g, metal, [x, 0.834, front], [x, roof, front + 0.187], 0.029)
    line(g, metal, [x, 0.465, l - 0.538], [x, roof, l - 0.538], 0.031)
    box(g, metal, x, roof - 0.063, 0.033, 0.067, 0.086, 2 * l - 0.357)
    for (let j = 0; j < (pub ? 3 : 1); j++) {
      const z = chairAt(ride, j * 2).z
      line(g, chrome, [x, 0.565, z + 0.239], [x, 0.918, z + 0.239], 0.024)
      line(g, chrome, [x, 0.918, z + 0.239], [x, 0.918, z - 0.227], 0.024)
      line(g, chrome, [x, 0.918, z - 0.227], [x, 0.567, z - 0.227], 0.024)
      if (pub) {
        ring(g, metal, x, 0.468, z - 0.151, 0.163, 0.019).rotation.y = pi / 2
        box(g, chrome, x, 0.48, z - 0.151, 0.054, 0.313, 0.038).rotation.x = 0.55
      }
    }
  }
  if (pub) {
    for (let j = 0; j < 15; j++) {
      const z = (j - 7) * 0.286,
        c = j % 2 ? ivory : paint
      box(g, c, 0, roof, z, w * 2.057, 0.117, 0.289)
      for (const d of [-1, 1]) {
        box(g, c, d * w, roof - 0.122, z, 0.063, 0.209, 0.289, 1)
        ball(g, gold, d * w * 0.9, roof - 0.27, z, 0.046)
      }
    }
    for (let j = 0; j < 4; j++) {
      const y = 0.548 + j * 0.135
      box(g, board, 0, y, l - 0.088, 1.852, 0.122, 0.138)
      box(g, board, 0, y, -l + 0.043, 1.718, 0.12, 0.103)
    }
    plate(root, 'THE   ROLLING   COD', 0, 0.816, -l - 0.019, 1.39, 0.286, pi, '#633b25', '#ffe59e')
    plate(root, 'PEDAL   PUB', 0, 0.779, l + 0.009, 1.174, 0.282, 0, '#633b25', '#ffe59e')
    box(g, leather, 0, 0.891, 0.444, 0.175, 0.724, 2.859)
    box(g, board, 0, 1.252, 0.444, 0.253, 0.076, 2.859)
    for (let j = 0; j < 4; j++) {
      const z = 0.007 + j * 0.465
      tube(g, amber, 0, 1.366, z, 0.064, 0.158)
      tube(g, ivory, 0, 1.46, z, 0.069, 0.046)
      ring(g, chrome, 0, 1.37, z - 0.065, 0.051, 0.008).rotation.y = pi / 2
    }
    for (const d of [-1, 1]) {
      tube(g, 0x955225, d * 0.546, 0.835, l - 0.431, 0.293, 0.734)
      for (const y of [0.596, 1.082]) tube(g, metal, d * 0.546, y, l - 0.431, 0.304, 0.053)
    }
  } else {
    box(g, ivory, 0, roof, 0.046, w * 2.089, 0.114, 2 * l - 0.425, 1)
    box(g, paint, 0, roof - 0.052, 0.046, w * 2.1, 0.051, 2 * l - 0.412, 1)
    box(g, paint, 0, 0.643, 1.068, w * 1.854, 0.367, 0.554, 1)
    plate(root, 'GREEN  0' + (index + 1), 0, 0.642, -l - 0.009, 0.599, 0.16, pi, '#215047')
    for (const d of [-1, 1]) {
      const bag = group(g, 0.294 * d, 0.953, 1.029)
      bag.rotation.x = 0.274
      tube(bag, d > 0 ? 0xbc4136 : 0x304a66, 0, 0.143, 0, 0.163, 0.728)
      for (const h of [-0.136, 0.348, 0.492]) tube(bag, ivory, 0, h, 0, 0.167, 0.054)
      for (let j = 0; j < 4; j++) {
        const x = (j - 1.5) * 0.064,
          y = 0.823 + 0.133 * Math.sin(j * 2)
        line(bag, chrome, [x, 0.503, 0], [x * 1.5, y, 0], 0.009)
        box(bag, metal, x * 1.5 + 0.022, y, 0, 0.098, 0.055, 0.076, 1)
      }
    }
  }
}

function buildVehicle(parent: T.Group, ride: number, index: number) {
  const root = group(parent),
    g = group(root),
    { halfWidth: w, halfLength: l } = rideHandling[ride],
    bike = ride === 2 || ride === 7
  shade(root, 0, 0, w * (bike ? 1.3 : 1.14), l * 1.05, 0.032)
  if (bike) {
    const parts = twoWheeler(root, g, ride, index)
    finish(g)
    return { root, ...parts }
  }
  const paint = [
    0,
    0xb6342c,
    0,
    index ? 0x995233 : 0x235776,
    0x17606a,
    0x202435,
    [0x247265, 0x2674a0, 0xd68639][index],
    0,
    0xb8352d,
    0xe9618b,
  ][ride]
  const open = ride === 6 || ride === 8
  if (open) openCart(root, g, ride, index, paint)
  else coachwork(root, g, ride, index, paint)
  for (let n = 0; n < capacity[ride]; n++)
    saddle(g, ride, n, open ? ivory : ride === 5 ? 0xb87a55 : ride === 4 ? 0x245072 : metal)
  const steering = cockpit(root, g, ride, ride === 5 ? gold : paint)
  const r = [0, 0.366, 0, 0.306, 0.409, 0.337, 0.262, 0, 0.278, 0.356][ride]
  const wheels = []
  for (const d of [-1, 1]) {
    for (const s of [-1, 1]) {
      const z = (l - r * 1.86) * s,
        x = d * (w - 0.08)
      if (!open) tube(g, tyre, x - d * 0.022, r, z, r * 1.108, 0.211).rotation.z = pi / 2
      wheels.push(wheel(root, x, z, r, 0.219))
    }
  }
  finish(g)
  return { root, wheels, steering }
}

function parkingMark(parent: T.Group, ride: number, index: number) {
  const g = group(parent),
    { halfLength: l, halfWidth: w } = rideHandling[ride]
  for (const d of [-1, 1]) {
    box(g, amber, 0, 0.033, d * (w + 0.341), 2 * l + 0.189, 0.017, 0.066)
    box(g, amber, d * (l + 0.117), 0.033, 0, 0.063, 0.017, 2 * w + 0.744)
  }
  finish(g, false)
  const marker = plate(g, '0' + (index + 1), 0, 0.053, 0, 0.542, 0.386, 0, '#1a5164')
  marker.rotation.order = 'YXZ'
  marker.rotation.y = -pi / 2
  marker.rotation.x = -pi / 2
  return g
}

export class MotorPool {
  root: T.Group
  models: T.Group[] = []
  private units: ReturnType<typeof buildVehicle>[] = []
  private bays: T.Group[] = []
  private ride = -1
  private target = new T.Vector3()

  constructor(parent: T.Scene) {
    this.root = group(parent)
  }
  private rebuild(ride: number, count: number) {
    // Only dispose the private merged bodies and sign textures. Small shadows
    // share a mask and geometry with other objects in the town.
    this.root.traverse((obj) => {
      if (!(obj instanceof T.Mesh) || obj.material.transparent) return
      obj.geometry.dispose()
      obj.material.map?.dispose()
      obj.material.dispose()
    })
    this.root.clear()
    this.ride = ride
    this.units = Array.from({ length: count }, (_, i) => buildVehicle(this.root, ride, i))
    this.models = this.units.map((v) => v.root)
    this.bays = Array.from({ length: count - 1 }, (_, i) => parkingMark(this.root, ride, i + 1))
  }
  update(w: World, dt: number, f: number, low: boolean) {
    const ride = rideOf(w),
      fleet = w.fleet ?? [w.van]
    this.root.visible = ride !== 0
    if (!ride) return
    const changed = ride !== this.ride || this.units.length !== fleet.length
    if (changed) this.rebuild(ride, fleet.length)
    const bike = ride === 2 || ride === 7
    this.units.forEach(({ root, wheels, steering }, i) => {
      const car = fleet[i]
      const dist = this.target
        .set(car.x, w.raid?.pursuit?.roads?.[i]?.hide ? drivewayHeight(car.z) : 0.008, car.z)
        .distanceToSquared(root.position)
      const k = changed || dist > 64 ? 1 : f
      root.position.lerp(this.target, k)
      const yaw = angle(-car.yaw - root.rotation.y)
      root.rotation.y += yaw * k
      const turn =
        w.step === 'road' ? (i === 0 && w.wheel !== undefined ? w.wheel : clamp(-yaw * 5, -1, 1)) : 0
      for (const wheel of wheels) {
        wheel.spin.rotation.x -= (car.speed * dt) / (wheel.r * 1000)
        if (wheel.front) wheel.axle.rotation.y += (-turn * 0.376 - wheel.axle.rotation.y) * k
      }
      if (bike) steering.rotation.y += (-turn * 0.376 - steering.rotation.y) * k
      else steering.rotation.z += (-turn * 0.97 - steering.rotation.z) * k
      if (!i) return
      const bay = this.bays[i - 1]
      const pos = arrival(w, i)
      bay.visible = w.step === 'road' && !w.parkedFleet?.[i] && Math.abs(pos.x - car.x) < (low ? 36 : 72)
      if (bay.visible) bay.position.set(pos.x, 0, pos.z)
    })
  }
}
