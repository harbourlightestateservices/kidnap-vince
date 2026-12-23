import { breakwaterX, breakwaterZ, lightX } from '../shared/boat'
import * as T from 'three'
import { group, box, ball, ring, line, shade, tube, pools, softMask } from './art'
import { metal, amber, cream, glass, red, asphalt, curb, finish, plate, paving } from './town'
import { stopX, pi, stops, covers } from '../shared/sim'
import { laserBack, laserWidth, targetZ } from '../shared/activities'
import { laneDividers, scoringFace } from './axes'
import { buildCharter } from './charter'
import { skiff } from './fishing-boat'
import { harness, mountBulls, ribbonColors, ringShow } from './rodeo-ring'
import { signalFloor } from './signal-floor'
import { dressStop } from './venue-stops'
import { stopFront } from './venue-marquee'
import { fixtureLights } from './ambience-surfaces'
const wood = 0x986039,
  walnut = 0x503626,
  blue = 0x163954,
  white = 0xfff9e5,
  cyan = 0x3be3ff,
  plum = 0x8b4867
export function takeaway(g: T.Group, k: number, prepared = 5) {
  if (k === 3) {
    box(g, cream, 0, -0.012, 0, 0.263, 0.073, 0.16)
    for (const d of [-1, 1]) box(g, red, 0, 0.003, d * 0.08, 0.267, 0.052, 0.008)
    if (prepared >= 3) ball(g, 0xca843a, 0, 0.048, 0.025, 0.119, 0.039, 0.053)
    for (let j = -4; j <= Math.min(4, prepared * 2 - 5); j++)
      box(
        g,
        j % 2 ? 0xe8ad46 : 0xffcf75,
        j * 0.023,
        0.049,
        -0.035,
        0.021,
        0.095 + 0.033 * Math.cos(j),
        0.021,
      ).rotation.z = -j * 0.11
  } else if (k === 7) {
    box(g, 0xc18a52, 0, 0.012, 0, 0.168, 0.223, 0.105)
    box(g, 0xe0b77e, 0, 0.121, 0, 0.182, 0.035, 0.111)
    box(g, walnut, 0, 0.033, 0.055, 0.113, 0.045, 0.006)
    for (let j = 0; j < Math.min(3, prepared); j++)
      ball(
        g,
        j % 2 ? 0xbf773b : 0xd89b59,
        0.04 - 0.04 * j,
        0.142 + 0.022 * Math.sin(j),
        0,
        0.036,
        0.092,
        0.035,
      ).rotation.z = -0.41 + j * 0.4
  } else if (k === 5) {
    tube(g, 0xbd7839, 0, -0.021, 0, 0.019, 0.206, 4.19)
    tube(g, 0xe6b273, 0, 0.057, 0, 0.085, 0.039)
    for (let j = 0; j < Math.min(4, prepared); j++)
      ball(
        g,
        j % 2 ? white : 0xf5abb3,
        0.01 * Math.cos(j * 3),
        0.105 + j * 0.032,
        0,
        0.084 - j * 0.014,
        0.043,
        0.083 - j * 0.014,
      )
    if (prepared === 5) {
      ball(g, red, 0, 0.258, 0, 0.025)
      line(g, 0x38673c, [0, 0.275, 0], [0.012, 0.307, 0], 0.003)
    }
  } else {
    tube(g, 0x306554, 0, 0, 0, 0.057, 0.18, 1.3)
    tube(g, white, 0, 0.079, 0, 0.079, 0.022)
    tube(g, prepared === 5 ? white : prepared > 2 ? 0xb17c51 : walnut, 0, 0.094, 0, 0.068, 0.017)
    tube(g, 0xc69a64, 0, 0.004, 0, 0.068, 0.077)
    ball(g, 0x375b47, 0, 0.004, 0.065, 0.025, 0.026, 0.006)
  }
}
function shop(a: T.Group, sign: T.Group, k: number) {
  const coffee = k === 1,
    fry = k === 3,
    ice = k === 5
  const paint = coffee ? 0x225447 : fry ? 0x255675 : ice ? 0xa45272 : 0x925032
  const top = coffee ? 0xc0966d : fry ? 0xb6c4c8 : ice ? 0xf3dacc : 0x865130
  // Keep the centre pickup at the server station. Each trade occupies a
  // different part of the counter, with its own work surface and equipment.
  const side = fry || ice ? -1 : 1
  box(a, paint, side * 0.78, 0.63, -16.36, 10.54, 0.976, 1.02)
  box(a, top, side * 0.78, 1.155, -16.36, 10.67, 0.127, 1.17)
  box(a, metal, side * 0.78, 0.255, -16.871, 10.54, 0.173, 0.09)
  for (let j = -21; j <= 21; j++)
    box(
      a,
      coffee ? wood : fry ? 0x427088 : ice ? 0xf3b6ba : 0xb2764a,
      side * 0.78 + 0.241 * j,
      0.713,
      -16.882,
      0.216,
      0.728,
      0.044,
    )
  if (fry) {
    for (let i = -18; i <= 18; i++)
      for (let j = 0; j < 2; j++)
        box(
          a,
          (i + j) % 2 ? cream : blue,
          side * 0.78 + i * 0.28,
          0.467 + j * 0.27,
          -16.912,
          0.277,
          0.266,
          0.014,
        )
  } else if (ice) {
    for (let i = 0; i < 3; i++)
      box(a, 0xffedd7, side * 0.78, 0.434 + i * 0.115, -16.914, 10.287, 0.051, 0.021)
  } else if (!coffee) {
    for (let i = -3; i <= 3; i++) box(a, walnut, side * 0.78 + i * 1.528, 0.7, -16.923, 0.114, 0.797, 0.073)
    box(a, walnut, side * 0.78, 0.487, -16.923, 10.378, 0.065, 0.066)
  }
  for (let j = 0; j < 7; j++) box(a, 0x8a8077, 0, 0.155, -17.4 - j * 1.092, 19.908, 0.002, 0.013)
  for (let j = -9; j <= 9; j++) box(a, 0x8a8077, j * 1.091, 0.155, -20.66, 0.013, 0.002, 7.184)
  box(a, paint, 0, 2.65, -12.73, 19.92, 5.19, 0.23)
  for (let i = 0; i < 4; i++)
    box(a, ice ? 0xf3d8ca : 0x9e805f, 0, 0.653 + i * 0.335, -12.871, 19.87, 0.025, 0.053)
  for (const x of [-3.05, 3.05]) {
    tube(a, metal, x, 3.991, -16.44, 0.022, 2.49)
    tube(a, coffee ? 0xba7847 : fry ? red : ice ? 0xc8e2de : walnut, x, 2.82, -16.44, 0.393, 0.336, 0.36)
    tube(a, white, x, 2.647, -16.44, 0.364, 0.021)
  }
  pools(
    sign,
    0xffdd97,
    0.49,
    [-3.3, 0, 3.3].map((x) => [x, 1.223, -16.45, 1.46, 0.535]),
  )
  pools(sign, 0x201a23, 0.53, [
    [side * 0.78, 0.161, -16.87, 7.44, 1.59],
    [0, 1.258, -16.63, 0.341, 0.19],
  ])
  pools(sign, 0xffedbf, 0.26, [
    [-4, 0.159, -21.7, 2.8, 4.8, -0.5],
    [4.37, 0.159, -21.8, 2.8, 4.8, -0.5],
    [0, 0.163, -18.51, 4.22, 2.23],
  ])
  const tray = group(a, 0, 1.221, -16.63)
  box(tray, coffee ? walnut : fry ? metal : ice ? 0x92b9bc : 0xca975e, 0, 0.018, 0, 0.83, 0.035, 0.487, 1)
  takeaway(group(tray, 0, fry ? 0.09 : ice ? 0.16 : 7 === k ? 0.139 : 0.127, 0), k)
  plate(
    sign,
    ['', 'BREW', '', 'FRY', '', 'SCOOP', '', 'PACK'][k],
    0,
    0.802,
    -16.932,
    1.228,
    0.351,
    pi,
    '#243638',
  )
  const till = side * 3.67
  box(a, metal, till, 1.44, -16.29, 0.165, 0.438, 0.101)
  box(a, metal, till, 1.594, -16.41, 0.61, 0.422, 0.088).rotation.x = 0.18
  box(a, glass, till, 1.603, -16.462, 0.549, 0.368, 0.024).rotation.x = 0.18
  if (coffee) {
    const machine = group(a, -1.55, 1.221, -16.21)
    box(machine, metal, 0, 0.072, 0, 1.579, 0.144, 0.807, 1)
    box(machine, 0xa9b2af, 0, 0.541, 0.227, 1.535, 0.979, 0.348, 1)
    box(machine, 0x874839, 0, 0.872, 0, 1.671, 0.394, 0.752, 1)
    for (const x of [-0.427, 0, 0.427]) {
      tube(machine, metal, x, 0.628, -0.22, 0.094, 0.135)
      line(machine, walnut, [x, 0.62, -0.18], [x + 0.123, 0.631, -0.493], 0.029)
      tube(machine, cream, x, 0.209, -0.224, 0.083, 0.136, 1.09)
      ball(machine, 0xf5bf66, x, 0.88, -0.382, 0.058, 0.056, 0.011)
      tube(machine, cream, x, 1.159, 0, 0.086, 0.181)
    }
    const steam = group(sign, -0.783, 2.183, -16.443)
    steam.name = 'espresso-steam'
    for (let j = 0; j < 3; j++) {
      const v = new T.Sprite(
        new T.SpriteMaterial({ map: softMask(), opacity: 0.24, transparent: true, depthWrite: false }),
      )
      steam.add(v)
    }
    for (let row = 0; row < 3; row++) {
      box(a, walnut, 4.01, 1.201 + row * 0.61, -13.2, 3.239, 0.093, 0.666)
      for (let i = 0; i < 7; i++)
        box(
          a,
          (i + row) % 3 ? 0xceaa73 : 0x5b3e32,
          2.876 + i * 0.391,
          1.47 + row * 0.61,
          -13.29,
          0.274,
          0.434,
          0.26,
        )
    }
  } else if (fry) {
    box(a, metal, 0, 1.785, -12.96, 6.36, 1.873, 0.185)
    box(a, 0x643529, 0, 1.69, -13.084, 6.017, 1.249, 0.111)
    box(a, 0xb8c2c2, 0, 2.608, -13.363, 6.5, 0.391, 0.86)
    box(a, 0xf9b555, 0, 2.397, -13.69, 6.28, 0.044, 0.16)
    for (let i = -2; i <= 2; i++) {
      box(a, 0x9badaf, i * 1.089, 1.259, -13.421, 0.911, 0.336, 0.722)
      for (let v = -2; v <= 2; v++)
        ball(a, 0xd79838, i * 1.089 + v * 0.152, 1.442, -13.54, 0.092, 0.062, 0.225)
    }
    for (const x of [-1.111, 1.111]) {
      tube(a, metal, x, 1.723, -16.158, 0.034, 1.014)
      tube(a, red, x * 0.54, 1.948, -16.229, 0.216, 0.262, 0.51)
      tube(a, 0xffc97c, x * 0.54, 1.812, -16.229, 0.205, 0.029)
    }
    box(a, metal, 0, 2.201, -16.132, 2.36, 0.099, 0.185)
    for (const x of [1.7, 1.953]) {
      tube(a, x < 1.8 ? red : amber, x, 1.376, -16.43, 0.087, 0.308)
      tube(a, cream, x, 1.592, -16.43, 0.066, 0.133, 0.21)
    }
  } else if (ice) {
    for (const x of [-1.96, 1.96]) {
      box(a, 0xc9dedd, x, 1.267, -16.38, 2.747, 0.098, 1.017)
      for (let j = -1; j <= 1; j++) {
        const tx = x + j * 0.877
        box(a, metal, tx, 1.323, -16.421, 0.791, 0.078, 0.746)
        const flavour = [0x804b34, 0xc3cf96, 0xffefc9, 0x98679a, 0xf39697, 0xd3ac74][(x < 0 ? 0 : 3) + j + 1]
        for (let v = -1; v <= 1; v++) ball(a, flavour, tx + v * 0.227, 1.366, -16.412, 0.154, 0.138, 0.321)
      }
      for (const dx of [-1, 1]) box(a, 0x9fc4c5, x + dx * 1.336, 1.559, -16.799, 0.038, 0.602, 0.062)
      box(a, 0xeaf9f2, x, 1.856, -16.466, 2.738, 0.05, 0.81)
      const pane = new T.Mesh(
        new T.PlaneGeometry(2.66, 0.519),
        new T.MeshBasicMaterial({
          color: 0xa6f6fd,
          opacity: 0.17,
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
          // A sheet of glass has no front/back overlap. Use the street's
          // existing translucent program even when seen in the rear mirror.
          forceSinglePass: true,
        }),
      )
      pane.position.set(x, 1.568, -16.818)
      sign.add(pane)
    }
    for (const x of [-2, 0, 2]) {
      box(a, 0xe4dacf, x, 1.583, -13.521, 1.41, 2.207, 0.901, 1)
      box(a, 0x8c5b6c, x, 2.164, -14.016, 1.218, 0.578, 0.214)
      for (const i of [-1, 0, 1]) tube(a, metal, x + i * 0.334, 1.746, -14.028, 0.074, 0.301)
    }
  } else {
    for (const x of [-4.547, 4.547]) {
      for (const dx of [-1, 1]) box(a, walnut, x + dx * 1.368, 2.078, -13.939, 0.096, 3.789, 0.482)
      for (let j = 0; j < 4; j++) {
        const y = 1.274 + j * 0.576
        box(a, wood, x, y, -14.038, 2.849, 0.087, 0.815)
        for (let i = -2; i <= 2; i++) {
          const tx = x + i * 0.537
          ball(a, j % 2 ? 0xd39549 : 0xaf6632, tx, y + 0.189, -14.136, 0.237, 0.165, 0.326)
          for (let r = -1; r <= 1; r++)
            box(a, 0xf6c47d, tx + r * 0.092, y + 0.28, -14.352, 0.039, 0.021, 0.187).rotation.x = 0.53
        }
      }
    }
    for (let i = 0; i < 4; i++) takeaway(group(a, -0.733 - i * 0.239, 1.322, -16.432), 7)
    for (let i = 0; i < 5; i++)
      ball(a, 0xcc8640, 1.31 + i * 0.226, 1.412, -16.418, 0.112, 0.436, 0.185).rotation.z = -0.37
    box(a, walnut, 1.79, 1.329, -16.533, 1.457, 0.229, 0.446)
  }
}
function dock(a: T.Group, sign: T.Group) {
  for (let j = 0; j < 32; j++)
    box(a, j % 3 ? wood : 0xb18c61, 0, 0.079, -24.8 + j * 0.328, 5.77, 0.161, 0.312)
  for (let d of [-1, 1])
    for (let z = -23; z <= -14; z += 3) {
      tube(a, walnut, 2.78 * d, 0.54, z, 0.179, 1.17)
      tube(a, cream, 2.78 * d, 1.14, z, 0.187, 0.04)
    }
  for (const d of [-1, 1]) {
    const x = 2.78 * d
    for (let z = -23; z < -14; z += 3)
      for (let j = 0; j < 5; j++) {
        const rope = (n: number) => [x, 0.962 - 0.167 * Math.sin((n * pi) / 5), z + n * 0.6]
        line(a, 0xc6ad81, rope(j), rope(j + 1), 0.028)
      }
    for (let z = -23; z <= -14; z += 3) {
      for (let n = 0; n < 3; n++) tube(a, 0xb6a07d, x, 0.788 + n * 0.073, z, 0.192, 0.045)
    }
    tube(a, walnut, d * 3.61, 1.683, -24.53, 0.117, 3.817)
    tube(a, cream, d * 3.61, 3.941, -24.53, 0.139, 0.17)
    ring(a, 0xda5235, x, 0.796, -17.37, 0.331, 0.086).rotation.y = pi / 2
  }
  pools(sign, 0x093e4e, 0.48, [[0, 0.079, -19, 4.971, 10.259]])
  for (const d of [-1, 1]) {
    for (let k = 0; k <= 5; ++k) {
      // Low interlocking blocks of rock with a pale wash at the tide line.
      const x = d * breakwaterX(k), z = breakwaterZ(k)
      const ridge = group(a, x, 0, z)
      ridge.rotation.y = k * 0.394 + d * 0.21
      for (let j=0; j<7; ++j) {
        const angle = 2.4*j
        const r = j === 0 ? 0 : 3.36
        const h = (j === 0 ? 2.4 : 0.86) + 0.75*Math.sin(j*2.72+k)
        const rock = group(ridge,Math.cos(angle)*r,h/2-0.37,Math.sin(angle)*r)
        rock.rotation.set(0.24*Math.sin(angle),angle,0.19*Math.cos(k+j))
        box(rock, j%3===0 ? 0x304557 : j%3===1 ? 0x4c636a : 0x586e74, 0, 0, 0, 3.89, h+0.83, 3.05)
        if (j===0 || (k+j)%2===0)box(rock,0x52775e,0,h/2+0.46,0,3.79,0.26,3.03)
      }
      tube(ridge,0x9bcac7,0,0.063,0,5.3,0.105)
    }
    for (let n = 0; n < 4; n++) {
      const x = d * 5.6,
        z = 5 + n * 16
      tube(a, d < 0 ? red : 0x287762, x, 0.241, z, 0.337, 0.765, 0.65)
      tube(a, cream, x, 0.389, z, 0.285, 0.175, 0.91)
      tube(a, metal, x, 0.891, z, 0.042, 0.649)
      ball(a, amber, x, 1.239, z, 0.102)
    }
    for (let k = 0; k < 4; k++)
      ball(a, 0x3f6267, d * (101 + Math.cos(k)*3), -1.5, 75 + k*24, 11, 6 + k * 1.3, 17)
  }
  // Mark the edge of the navigable bay. The previous headlands at
  // ±27 m were directly in the jet skis' starting lanes.
  for(let j=-14;j<=14;j++){
    const end=Math.abs(j)<=5,d=Math.sign(j)
    const x=end?j*15:d*84
    const z=end?206:19+(Math.abs(j)-6)*23
    const shade=d<0?red:0x127c74
    tube(a,metal,x,.03,z,.65,.42,.78)
    tube(a,shade,x,.51,z,.419,.74,.78)
    tube(a,cream,x,.52,z,.389,.23,.919)
    tube(a,metal,x,1.29,z,.061,.98)
    ball(a,amber,x,1.86,z,.147)
  }
  tube(a, 0x536372, lightX, 0.23, 27, 1.86, 0.723, 0.82)
  box(a, metal, lightX, 1.38, 25.77, 0.65, 1.54, 0.116)
  for (const z of [1, -1])
    for (const y of [3.54, 6.94]) box(a, glass, lightX, y, 27 + z * (y > 5 ? 0.75 : 1.047), 0.42, 0.705, 0.16)
  for (let i = 0; i < 4; i++)
    tube(a, i % 2 ? red : white, lightX, 1.075 + i * 2.15, 27, 1.306 - i * 0.166, 2.152, 0.86)
  tube(a, red, lightX, 8.992, 27, 1.32, 0.91)
  tube(a, cream, lightX, 10.073, 27, 0.72, 1.33)
  tube(a, red, lightX, 10.85, 27, 1.12, 0.6, 0.2)
  for (const d of [-1, 1]) skiff(a, d)
  for (let i = 0; i < 10; i++) {
    const angle = (i * pi) / 5,
      dx = Math.sin(angle),
      dz = Math.cos(angle)
    tube(a, metal, lightX + dx * 0.746, 10.096, 27 + dz * 0.746, 0.053, 1.317)
    tube(a, metal, lightX + dx * 1.285, 9.65, 27 + dz * 1.285, 0.033, 0.528)
  }
  ring(a, metal, lightX, 9.961, 27, 1.285, 0.043).rotation.x = pi / 2
  tube(a, metal, lightX, 11.514, 27, 0.041, 0.867)
  return buildCharter(sign)
}
export function buildBlock(parent: T.Object3D, trip: number, k: number) {
  const root = group(parent),
    a = group(root),
    sign = group(root),
    targets: T.Group[] = [],
    bulls: T.Group[] = []
  let machines: ReturnType<typeof mountBulls> | undefined
  const paint = [metal, 0x315a4a, 0x303554, 0x933933, 0x825433, 0xac5577, blue, 0xae7442, 0x784633, 0x67604e][
    k
  ]
  paving(root, asphalt, 0, 0.003, -34, 42.03, 12.2)
  for (let d of [-1, 1]) {
    box(a, curb, 0, 0.06, -34 + d * 7.55, 42, 0.16, 3.1)
    box(a, amber, 0, 0.019, -34 + d * 0.105, 42, 0.013, 0.078)
    for (let j = 0; j < 7; j++) box(a, white, -18 + j * 6, 0.016, -34 + d * 3.11, 2.84, 0.018, 0.081)
    // The shop row backs onto the service yard. Both entrances must be clear.
    const shops = group(a, 0, 0, -17.5)
    for (let j = 0; j < 3; j++) {
      const m = (j + 3 * k + Number(d === 1)) % 7,
        x = d * (3.5 + j * 7)
      const h = 6.56 + 2.6 * ((m + 2 * j) % 3)
      const hue = [0xa2684e, 0x516d7b, 0x944534, 0x686656, 0x7a9290, 0xb98957, 0x495567][m]
      box(shops, hue, x, h / 2, -46.32, 6.977, h, 7)
      box(shops, metal, x, h, -46.24, 7.011, 0.29, 7.29)
      box(shops, cream, x, h - 0.186, -42.753, 7, 0.115, 0.217)
      if (m % 2) box(shops, walnut, x + 1.9, h + 0.453, -46.81, 0.705, 1.017, 0.83)
      box(shops, metal, x, 1.642, -42.721, 6.365, 3.05, 0.211)
      for (let n = 0; n < 3; n++) {
        const px = x + (n - 1) * 2.002
        box(shops, n === 1 ? 0x2e4857 : 0x456776, px, 1.636, -42.602, 1.878, 2.59, 0.067)
        box(shops, 0x87a0a5, px, 2.631, -42.548, 1.835, 0.51, 0.034)
        box(shops, 0x2b414a, px, 0.454, -42.526, 1.879, 0.324, 0.099)
        for (let y = 4.719; y < h - 0.85; y += 2.6) {
          box(shops, cream, px, y, -42.745, 1.419, 1.99, 0.212)
          box(shops, (n + m) % 5 ? glass : 0xb4a084, px, y, -42.606, 1.214, 1.811, 0.088)
          box(shops, cream, px, y + 0.184, -42.539, 1.273, 0.063, 0.059)
          box(shops, cream, px, y - 0.968, -42.51, 1.612, 0.086, 0.319)
        }
      }
      if (m % 3 !== 2) {
        box(shops, m % 2 ? 0x4c7065 : 0x973f37, x, 3.039, -42.117, 6.573, 0.123, 1.174).rotation.x = 0.247
        box(shops, cream, x, 2.854, -41.559, 6.593, 0.125, 0.085)
      }
    }
    for (let j = 0; j < 17; j++) box(a, 0x9a968b, -20 + j * 2.51, 0.144, -34 + d * 7.55, 0.02, 0.005, 3.093)
    for (let j = 0; j < 2; j++) {
      const x = d * (12 + j * 6),
        z = -26.06
      tube(a, metal, x, 2.242, z, 0.063, 4.211)
      tube(a, metal, x, 0.519, z, 0.125, 0.865)
      box(a, metal, x, 4.212, z - 0.435, 0.126, 0.14, 1.117)
      box(a, cream, x, 4.135, z - 0.826, 0.349, 0.108, 0.582)
    }
    if (k !== 2) for (let z of [-25, -19, -12]) tube(a, walnut, d * 10, 0.82, z, 0.137, 1.69)
    box(a, metal, d * 11.2, 2.13, -24.52, 0.157, 4.23, 0.168)
  }
  pools(
    sign,
    0x151b25,
    0.44,
    [-1, 1].flatMap((d) => [-15, -5, 5, 15].map((x) => [x, 0.013, -34 + d * 5.938, 9.877, 0.541])),
  )
  const charter = k === 6 ? dock(a, sign) : undefined
  if (k !== 6) {
    const width = k === 2 ? laserWidth : 20.2
    const back = k === 2 ? laserBack : -4
    const mid = (back - 24.64) / 2
    box(a, k === 2 ? 0x212638 : 0xa89b89, 0, 0.051, mid, width + 0.29, 0.204, back + 24.94)
    box(a, paint, 0, 2.64, back, width + 0.2, 5.44, 0.46)
    box(a, metal, 0, 5.38, mid, width + 0.39, 0.39, back + 25.65)
    for (const d of [-1, 1]) {
      box(a, paint, (d * width) / 2, 2.7, mid, 0.292, 5.36, back + 24.96)
      if (k === 2) box(a, paint, d * 14, 2.7, -24.51, 8, 5.36, 0.53)
      box(a, paint, d * 6.53, 2.41, -24.51, 7.173, 4.81, 0.53)
      box(a, metal, d * 6.55, 1.91, -24.815, 6.295, 2.907, 0.124)
      for (let bay = 0; bay < 4; bay++) {
        const x = d * (4.282 + bay * 1.53)
        const warm = (k + bay) % 3 === 0
        box(a, warm ? 0x8b8270 : 0x3e5a6b, x, 1.931, -24.9, 1.486, 2.701, 0.057)
        box(a, warm ? 0xc5a478 : 0x73909e, x, 2.881, -24.934, 1.469, 0.678, 0.018)
        box(a, metal, x, 2.505, -24.956, 1.509, 0.059, 0.055)
        box(a, 0x24333a, x, 0.742, -24.952, 1.49, 0.335, 0.049)
      }
      box(a, cream, d * 6.55, 0.481, -25.003, 6.417, 0.119, 0.379)
      if (k % 2 && k !== 9)
        for (let i = 0; i < 12; i++) {
          const x = d * (3.526 + i * 0.554),
            col = i % 2 ? cream : paint
          box(a, col, x, 3.516, -25.201, 0.556, 0.137, 1.079).rotation.x = -0.191
          box(a, col, x, 3.319, -25.722, 0.556, 0.261, 0.071)
        }
      for (let j = 0; j < 5; j++) box(a, cream, d * (3.51 + j * 1.534), 1.909, -24.93, 0.081, 2.909, 0.093)
      box(a, cream, d * 2.889, 1.89, -24.61, 0.184, 3.764, 0.527)
      box(a, metal, d * 6.629, 4.806, -25.054, 7.2, 0.232, 0.881)
    }
    box(a, paint, 0, 4.433, -24.602, 20.3, 1.674, 0.59)
    if(k===9)plate(sign, stops[k].toUpperCase(), 0, 4.42, -24.937, 8.69, 1.227, pi, '#18323b')
    if (k === 9) plate(sign, 'QUIET PLEASE', 0, 3.79, -4.29, 4.2, 0.65, pi, '#405878')
    else if (k % 2) shop(a, sign, k)
    else if (k === 2) {
      for (let j = -6; j <= 6; j++) {
        box(a, j % 2 ? cyan : plum, j * 2.82, 5.078, mid, 0.104, 0.07, 34.9)
        box(a, j % 2 ? cyan : plum, j * 2.82, 2.628, back - 0.29, 0.112, 5.012, 0.074)
      }
      for (const d of [-1, 1]) {
        const glow = d < 0 ? cyan : 0xff438e
        pools(
          sign,
          glow,
          0.32,
          covers.filter(([x]) => (d < 0 ? x < 0 : x >= 0)).map(([x, z]) => [x, 0.165, z, 3.72, 2.33]),
        )
        for (let j = 0; j < 11; j++) {
          const z = back - 2 - j * 3.15
          box(a, blue, d * (width / 2 - 0.22), 2.65, z, 0.143, 5.149, 0.587)
          box(a, glow, d * (width / 2 - 0.33), 2.55, z, 0.04, 3.793, 0.085)
          box(a,glow,d*16.48,.16,z,.108,.011,2.91)
          for(const v of [-1,1]) {
            box(a,glow,d*15.86,.162,z+.175*v,.86,.011,.086).rotation.y=-v*d*.431
          }
        }
      }
      for(const d of [-1,1]){
        const glow=d<0?cyan:0xff438e
        const col=d<0?'#70f4fc':'#ff8db8'
        const label=d<0?'01  /  TIDE':'02  /  FLARE'
        for(const z of [back-.435,-24.19]){
          plate(sign,label,d*14.4,3.05,z,4.15,.95,z>0?pi:0,'#18132a',col)
          for(const y of [.8,2.265,3.893])
            box(a,glow,d*14.38,y,z,5.414,.065,.042)
        }
      }
      for (const [x, z] of covers) {
        box(a, 0x1a283d, x, 1.284, z, 2.65, 2.42, 1.286)
        for (const side of [-1, 1]) {
          box(a, 0x294462, x + side * 1.235, 1.302, z, 0.181, 2.333, 1.375)
          box(a, 0x294462, x, 1.145, z+side*.652, 1.92,.97,.028)
          for(const mark of [-1,0,1]) {
            const color = x < 0 ? cyan : 0xff36a5
            for(const dir of [-1,1])
              box(a,color,x+mark*.39,1.145+dir*.143,z+side*.676,.079,.38,.021).rotation.z=dir*side*.65
          }
          for (const v of [-1, 1])
            box(a, x < 0 ? 0x388aab : 0x9b386b, x + side * 1.237, 1.254, z + v * 0.69, 0.085, 1.92, 0.019)
        }
        for (const y of [0.42, 1.861, 2.297]) box(a, x < 0 ? cyan : 0xff36a5, x, y, z, 2.72, 0.086, 1.361)
      }
      plate(sign, 'SIGNAL   /   LASER CLUB', 0, 3.715, back - 0.425, 8.35, 1.135, pi, '#18132a', '#63f2fb')
      for (let j = -3; j <= 3; j++) box(a, cyan, j * 0.347, 0.178, -18, 0.112, 0.026, 1.314)
    } else if (k === 4) {
      laneDividers(a)
      pools(
        sign,
        0xffcd80,
        0.41,
        [-4.2, 0, 4.2].map((x) => [x, 0.162, -9.141, 3.783, 4.951]),
      )
      for (let j = 0; j < 6; j++) {
        const x = (j - 2.5) * 2.1
        for (let p = -3; p <= 3; p++)
          box(a, (p + j) % 2 ? wood : 0xac7048, x + p * 0.298, 1.902, -7.69, 0.291, 3.677, 0.514)
        const target = group(root, x, 1.65, targetZ)
        targets.push(target)
        tube(target,walnut,0,0,.063,1.04,.125).rotation.x = pi/2
        finish(target, false)
        scoringFace(target)
        for (const side of [-1,1]) {
          for(let n=0;n<11;n++){
            const z=-8.03-n*.916
            const color=n%2?0x774529:0x995b31
            box(a,color,x+side*.48,.156,z,.93,.01,.898)
          }
          box(a,metal,x+side*.994,1.73,-7.988,.071,3.04,.057)
          for(const y of [.33,2.82,3.12])box(a,cream,x+side*.994,y,-8.021,.046,.035,.022)
        }
        box(a, amber, x, 0.171, -16.238, 1.997, 0.027, 0.137)
        box(a, cream, x, 0.171, -18.21, 1.96, 0.027, 0.076)
        for (const d of [-1, 1]) box(a, 0x78563d, x + d * 1.036, 0.165, -13.006, 0.037, 0.018, 9.98)
        plate(sign, 'LANE   0' + (j + 1), x, 3.456, -8.03, 1.637, 0.358, pi)
        box(a, metal, x, 4.016, -8.46, 1.893, 0.131, 0.449)
        box(a, 0xffecd1, x, 3.935, -8.46, 1.789, 0.044, 0.375)
      }
    } else {
      const matShadows: number[][] = []
      const b = new T.Group(), trim = new T.Group(), strap = new T.Group()
      for (let j = 0; j < 6; j++) {
        const x = ((j % 3) - 1) * 4,
          z = -16.6 + Math.floor(j / 3) * 5
        const ribbon = ribbonColors[j]
        matShadows.push([x, 0.164, z, 2.58, 2.56], [x, 0.684, z, 0.977, 1.459])
        tube(a, 0x262d32, x, 0.315, z, 1.851, 0.321)
        tube(a, 0x75403b, x, 0.508, z, 1.799, 0.221)
        tube(a, 0xa14d3d, x, 0.62, z, 1.64, 0.094)
        ring(a, 0x5a302e, x, 0.556, z, 1.66, 0.122).rotation.x = pi / 2
        ring(a, ribbon, x, 0.67, z, 1.447, 0.026).rotation.x = pi / 2
        for(let mark=0;mark<12;mark++){
          const theta=mark*pi/6
          box(a,ribbon,x+Math.sin(theta)*1.328,.672,z+Math.cos(theta)*1.328,.147,.012,.06).rotation.y=theta
        }
        tube(a, metal, x, 0.829, z, 0.28, 0.478)
        for (let i = 0; i < 4; i++) tube(a, 0x535359, x, 0.704 + i * 0.079, z, 0.304, 0.032)
        bulls.push(group(root, x, 1.201, z))
        if (j) continue
        ball(b, walnut, 0, 0, 0, 0.372, 0.415, 0.912)
        ball(b, wood, 0, 0.274, 0.852, 0.354, 0.386, 0.421)
        ball(b, 0xa98061, 0, 0.198, 1.135, 0.301, 0.204, 0.246)
        ball(trim, 0xffffff, 0, .113,.58,.388,.258,.112)
        for(let tuft=-1;tuft<=1;tuft++)
          ball(b,walnut,tuft*.085,.632-Math.abs(tuft)*.031,.874,.079,.088,.142).rotation.y=tuft*.353
        ring(b,amber,0,.128,1.369,.109,.017)
        ball(b,walnut,0,-.051,-.936,.049,.061,.172).rotation.x=-.31
        box(b, 0x432921, 0, 0.353, -0.056, 0.732, 0.168, 0.835, 1)
        ball(b, 0x874c31, 0, 0.384, -0.409, 0.387, 0.151, 0.097)
        for (const d of [-1, 1]) {
          // Curved, tapering horn and a stitched saddle strap.
          line(b,cream,[d*.229,.431,.807],[d*.473,.548,.787],.088)
          ball(b,cream,d*.473,.548,.787,.088)
          line(b,cream,[d*.462,.548,.787],[d*.607,.695,.814],.067)
          ball(b,cream,d*.607,.695,.814,.067)
          tube(b,cream,d*.642,.789,.831,.056,.226,.107).rotation.set(.19,0,-d*.339)
          line(trim,0xffffff,[d*.332,.482,.799],[d*.407,.517,.792],.094)
          for(let peg=-2;peg<=2;peg++)
            ball(b,amber,d*.361,.367,peg*.124-.052,.019)
          box(trim,0xffffff,d*.372,.213,-.26,.059,.139,.081)
          ring(b,amber,d*.383,-.202,0,.082,.014).rotation.y=pi/2
          ball(b, metal, d * 0.155, 0.294, 1.32, 0.054)
          ball(b, 0x252424, d * 0.277, 0.396, 1.054, 0.059, 0.067, 0.056)
          ball(b, walnut, d * 0.36, 0.45, 0.8, 0.169, 0.076, 0.071).rotation.z = 0.33 * d
          box(b, 0xc7884c, d * 0.376, 0.071, 0, 0.045, 0.481, 0.139)
        }
        harness(b, trim)
        for (const d of [-1, 1])
          line(strap, 0x281e19, [d * 0.134, 0.351, 0.275], [d * 0.134, 0.531, 0.304], 0.022)
        line(strap, 0xc09865, [-0.146, 0.531, 0.304], [0.146, 0.531, 0.304], 0.027)
      }
      machines = mountBulls(root, bulls, b, trim, strap)
      pools(sign, 0x1e171c, 0.67, matShadows)
      pools(sign, 0xffb96f, 0.39, [
        [-6.45, 0.162, -6.52, 4.4, 3.7],
        [6.45, 0.162, -6.52, 4.4, 3.7],
      ])
      for (const d of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          const z = -4.92 - j * 0.729
          box(a, walnut, d * 6.21, 0.444 - j * 0.083, z, 6.902, 0.567 - j * 0.097, 0.721)
          for (let i = 0; i < 7; i++) {
            const x = d * (3.522 + i * 0.89)
            box(a, 0xa67549, x, 0.878 - j * 0.149, z, 0.718, 0.133, 0.489)
            box(a, 0x835435, x, 1.151 - j * 0.149, z + 0.21, 0.718, 0.516, 0.093)
          }
        }
        for (let j = 0; j < 5; j++) {
          const z = -6 - j * 3.836
          if(d===1)box(a, walnut, 0, 4.875, z, 19.91, 0.37, 0.296)
          tube(a, metal, d * 6.54, 4.252, z, 0.023, 1.019)
          tube(a, 0xac7743, d * 6.54, 3.721, z, 0.423, 0.37, 0.341)
          tube(a, 0xffdf96, d * 6.54, 3.512, z, 0.385, 0.059)
        }
        for (let j = 0; j < 11; j++) box(a, wood, d * 9.84, 1.431, -5 - j * 1.884, 0.166, 2.528, 1.827)
      }
      for(let j=-12;j<13;j++){
        const x=j*.756
        const y=4.647+.26*(x/9.1)**2
        box(a,walnut,x,y,-4.395,.778,.029,.033)
        box(a,j%3===0?cream:j%3===1?0x31758c:0xc35136,x,y-.156,-4.4,.278,.278,.028).rotation.z=pi/4
      }
    }
  }
  dressStop(a,sign,k)
  stopFront(a,sign,k)
  finish(a)
  if(k!==9)fixtureLights(a)
  root.position.x = stopX(trip)
  return { root, bulls, machines, targets, charter,
    signal: k === 2 ? signalFloor(root) : undefined,
    rodeo: k === 8 ? ringShow(root) : undefined }
}
