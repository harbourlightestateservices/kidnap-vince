import * as T from 'three'
import { ball, box, group, line, ring, shade, tube } from '../art'
import { card, coral, gold, ice, ink, metal, navy, pack, pi, sign, teal, wheel, white } from './sports-art'

export const red = 0xc62e37,
  black = 0x0c1a29,
  steel = 0x53718a,
  pool = 0x126875
const dark = '#0e2237',
  shell = '#fff5da',
  brass = '#ffcd4b'
const { sin, cos } = Math
type Parent = T.Object3D

// The emblem on the sign, rack and leather equipment is a gull carrying a bar.
export function gull(c: CanvasRenderingContext2D, x: number, y: number, width: number, fill = brass) {
  c.save()
  c.translate(x, y)
  c.scale(width / 200, width / 200)
  c.fillStyle = fill
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    c.beginPath()
    c.moveTo(-1, 20)
    c.lineTo(0, -10)
    c.lineTo(46, -36)
    c.lineTo(99, -32)
    c.lineTo(47, -20)
    c.lineTo(17, -2)
    c.lineTo(61, -13)
    c.lineTo(26, 1)
    c.closePath()
    c.fill()
    c.fillRect(-1, 24, 89, 5)
    c.fillRect(56, 12, 10, 29)
    c.fillRect(69, 17, 8, 19)
    c.restore()
  }
  c.restore()
}

export function plaque(o: Parent, x: number, y: number, z: number, w: number) {
  return card(
    o,
    x,
    y,
    z,
    w,
    w * 0.19,
    (c, a, b) => {
      c.fillStyle = dark
      c.fillRect(0, 0, a, b)
      for (const k of [0, 0.946]) {
        c.fillStyle = '#ff5c40'
        c.fillRect(0, b * k, a, b * 0.054)
      }
      gull(c, a * 0.144, b * 0.49, a * 0.212)
      c.fillStyle = shell
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = '900 ' + b * 0.92 + 'px "Barlow Condensed", sans-serif'
      c.fillText('IRON GULL', a * 0.531, b * 0.465, a * 0.512)
      c.fillStyle = brass
      for (let j = 0; j < 3; j++) {
        c.beginPath()
        const u = a * 0.813 + j * b * 0.29
        c.moveTo(u, b * 0.79)
        c.lineTo(u + b * 0.22, b * 0.21)
        c.lineTo(u + b * 0.4, b * 0.21)
        c.lineTo(u + b * 0.18, b * 0.79)
        c.fill()
      }
    },
    1024,
  )
}

function wharf(o: Parent) {
  // A painted sky beyond a low-poly waterfront, seen through the old mill windows.
  card(
    o,
    0,
    3,
    -20,
    66,
    24,
    (c, w, h) => {
      const sky = c.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, '#4094c0')
      sky.addColorStop(0.46, '#92d8e0')
      sky.addColorStop(0.61, '#ffe2ae')
      sky.addColorStop(1, '#ff9f69')
      c.fillStyle = sky
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#fff0b5'
      c.beginPath()
      c.arc(w * 0.524, h * 0.504, h * 0.086, 0, 2 * pi)
      c.fill()
    },
    1024,
  )
  const g = group(o)
  for (let j = -10; j <= 10; j++) {
    const x = j * 1.93,
      y = Math.sin(x * 0.52) * 1.4
    ball(g, 0x509099, x, -1.21 + y, -17.5, 3.9, 2.78, 1.01)
    const home = group(g, x, -0.21 + y * 0.31, -14 + cos(x))
    box(home, [0xd45439, 0x188989, 0xffbe3d, 0xec7550][(j + 10) % 4], 0, 0, 0, 1.81, 1.69, 1)
    for (const i of [-1, 1]) {
      box(home, navy, i * 0.46, 1.01, 0, 1.18, 0.11, 1.17).rotation.z = -0.49 * i
      box(home, white, 0.47 * i, 0.31, 0.55, 0.46, 0.52, 0.04)
      box(home, pool, 0.47 * i, 0.31, 0.59, 0.36, 0.4, 0.03)
    }
    if (j % 3 === 0) {
      for (let i = -2; i <= 2; i++) {
        const radius = 0.888 - 0.221 * Math.abs(i)
        ball(
          g,
          white,
          x + 0.607 * i,
          3.046 + y + radius * 0.302,
          -18 + i * 0.032,
          radius,
          radius * 0.62,
          0.296,
        )
      }
    }
  }
  box(g, 0x207891, 0, -0.59, -12, 45, 0.18, 9)
  for (let j = 0; j < 56; j++) {
    box(g, j % 2 ? 0x58bfbe : 0xa7e1de, 11 * sin(j * 8.2), -0.49, -8.7 - (j % 4), 0.72, 0.04, 0.19)
  }
  pack(g)
}

function loft(o: Parent) {
  const g = group(o)
  box(g, black, 0, -0.12, 0, 23, 0.2, 17)
  for (let i = -11; i < 11; i++) {
    for (let j = -8; j < 8; j++) {
      const rubber = i < -3 || (j > -2 && i < 4)
      const color = rubber ? [0x2a4355, 0x2e465a, 0x30495b] : [0xb77448, 0xbe8052, 0xbf7c4b]
      box(g, color[(i * i + j * 5 + 48) % 3], i + 0.5, -0.014, j + 0.5, 0.986, 0.03, 0.986)
    }
  }
  for (const s of [-1, 1]) {
    box(g, navy, s * 11, 2.9, 0, 0.31, 6.3, 18)
    box(g, black, s * 10.831, 0.657, 0, 0.17, 1.32, 18)
    box(g, gold, s * 10.73, 1.28, 0, 0.07, 0.046, 18)
    for (let j = -4; j < 5; j++) {
      box(g, steel, s * 10.81, 3.36, j * 2.2, 0.16, 4.4, 0.14)
      box(g, 0x2e5569, s * 10.86, 3.36, j * 2.2 + 1.07, 0.13, 4.4, 1.85)
    }
    box(g, gold, s * 9.8, 0.008, 0, 0.08, 0.01, 16)
  }
  for (const x of [-2.78, 3.2]) {
    box(g, ink, x, 0.009, 0, 0.22, 0.012, 16)
    box(g, gold, x, 0.017, 0, 0.06, 0.009, 16)
  }
  box(g, navy, 0, 0.317, -8, 22, 0.65, 0.24)
  box(g, ink, 0, 0.659, -7.95, 22, 0.125, 0.388)
  box(g, navy, 0, 4.672, -8, 22, 2.36, 0.24)
  box(g, pool, 0, 3.521, -7.92, 22, 0.161, 0.34)
  for (let i = -6; i <= 2; i++) {
    box(g, ink, i * 1.68, 2.12, -7.94, 0.097, 2.93, 0.21)
    box(g, steel, i * 1.68 + 0.06, 2.12, -7.94, 0.038, 2.93, 0.12)
  }
  box(g, navy, -3.91, 2.51, -7.911, 14.51, 0.081, 0.13)
  box(g, 0x225069, 7.09, 2.07, -8, 7.49, 3.39, 0.4)
  for (let j = 0; j < 18; j++) box(g, 0x19374b, 3.57 + j * 0.432, 1.994, -7.796, 0.018, 3.021, 0.027)
  for (const x of [-10.26, -6.93, -3.36, 3.36, 9.73]) {
    box(g, ink, x, 2.838, -7.743, 0.231, 5.65, 0.235)
    box(g, coral, x, 0.863, -7.605, 0.124, 1.73, 0.034)
    box(g, gold, x, 1.783, -7.605, 0.124, 0.042, 0.037)
  }
  // Exposed trusses and a strip of clerestory glass above the weight room.
  box(g, 0x20394a, 0, 5.944, 0, 23, 0.173, 19)
  for (let i = -22; i <= 22; i++) {
    box(g, 0x305266, i * 0.5, 5.805, 0, 0.427, 0.118, 18)
  }
  box(g, 0x74bdcc, 0.946, 5.72, 0, 3.67, 0.065, 18)
  for (let j = -2; j <= 2; j++) box(g, navy, 0.946 + j * 0.911, 5.668, 0, 0.067, 0.126, 18)
  for (let j = -3; j <= 3; j++) {
    const z = 2.6 * j
    box(g, ink, 0, 5.169, z, 22.4, 0.187, 0.134)
    box(g, coral, 0, 5.06, z, 22.4, 0.051, 0.226)
    box(g, navy, 0, 5.65, z, 22.4, 0.137, 0.169)
    for (let i = 0; i < 22; i++) {
      box(g, steel, i - 10.5, 5.4, z, 1.15, 0.071, 0.087).rotation.z = i % 2 ? -0.459 : 0.459
    }
    for (const x of [-8.5, -4.6, -1.33, 3.24, 6.3, 9.6]) {
      box(g, steel, x, 4.97, z, 1.59, 0.106, 0.42)
      box(g, 0xfffeed, x, 4.886, z, 1.46, 0.073, 0.34)
    }
  }
  for (const x of [-9.1, -2.11, 4.46]) {
    tube(g, metal, x, 4.752, 0, 0.268, 17).rotation.x = pi / 2
    for (let z = -7; z <= 7; z++) tube(g, navy, x, 4.752, z, 0.29, 0.057).rotation.x = pi / 2
  }
  pack(g)
  plaque(o, 0, 4.147, -7.391, 6.216)
  for (const [x, msg] of [
    [-6.5, '01   /   BOX'],
    [6.48, '04   /   THROW'],
  ] as const)
    sign(o, msg, x, 4.093, -7.429, 3.118, 0.58, '#ffdb71', '#143449')
}

function boxingRing(o: Parent) {
  const g = group(o, -6.38, 0, -5.16)
  box(g, black, 0, 0.225, 0, 5.01, 0.45, 4.02)
  box(g, 0x38708a, 0, 0.474, 0, 5.073, 0.07, 4.08)
  for (const x of [-2.362, 2.362]) {
    for (const z of [-1.907, 1.907]) {
      tube(g, metal, x, 1.13, z, 0.077, 1.781)
      box(g, x < 0 ? coral : teal, x, 1.428, z, 0.32, 1.09, 0.301, 1)
      box(g, white, x, 1.642, z, 0.328, 0.103, 0.31, 1)
    }
  }
  for (let j = 0; j < 4; j++) {
    const y = 0.826 + j * 0.291,
      color = [red, white, 0x20799f, red][j]
    for (const s of [-1, 1]) {
      wheel(g, color, 0, y, s * 1.907, 0.035, 4.722)
      tube(g, color, s * 2.362, y, 0, 0.035, 3.807).rotation.x = pi / 2
    }
  }
  for (const x of [-1.181, 1.181]) box(g, ink, x, 1.25, 1.907, 0.087, 0.95, 0.09)
  pack(g)
  plaque(o, -6.38, 0.246, -3.139, 1.81)
  shade(o, -6.38, -5.16, 3.21, 2.95)
}

function storage(o: Parent, x: number, z: number, yaw: number) {
  const g = group(o, x, 0, z)
  g.rotation.y = yaw
  for (const s of [-1, 1]) {
    line(g, black, [s * 1.052, 0, 0.21], [s * 1.052, 1.144, -0.132], 0.048)
    box(g, steel, s * 1.052, 0.087, 0.032, 0.13, 0.125, 0.64)
  }
  for (let k = 0; k < 3; k++) {
    const y = k * 0.318 + 0.312,
      z = (2 - k) * 0.104
    box(g, ink, 0, y, z, 2.327, 0.089, 0.351)
    box(g, k === 2 ? gold : coral, 0, y, z + 0.178, 2.31, 0.029, 0.018)
    for (let j = 0; j < 6; j++) {
      const x = j * 0.358 - 0.902
      tube(g, ice, x, y + 0.151, z, 0.031, 0.441).rotation.x = pi / 2
      for (const s of [-1, 1]) {
        const r = 0.122 - k * 0.018
        tube(g, black, x, y + 0.151, z + s * 0.157, r, 0.113).rotation.x = pi / 2
        tube(g, [coral, teal, gold][k], x, y + 0.151, z + s * 0.214, r * 0.691, 0.022).rotation.x = pi / 2
      }
    }
  }
  pack(g)
  shade(o, x, z, 1.72, 0.714)
}

function lockers(o: Parent) {
  const g = group(o, 9.034, 0, -5.083)
  for (let j = -1; j <= 1; j++) {
    const x = j * 0.488
    box(g, ink, x, 1.017, 0, 0.494, 2.036, 0.619)
    box(g, j ? 0x23576b : 0xb73a35, x, 1.031, 0.325, 0.462, 1.938, 0.051, 1)
    for (let k = 0; k < 4; k++) {
      box(g, ink, x, 1.723 + k * 0.043, 0.353, 0.273, 0.022, 0.017)
      box(g, ink, x, 0.184 + k * 0.043, 0.353, 0.273, 0.022, 0.017)
    }
    box(g, metal, x - 0.131, 1.024, 0.361, 0.058, 0.151, 0.041)
    box(g, white, x, 1.565, 0.354, 0.192, 0.07, 0.016)
  }
  for (const x of [-0.65, 0.65]) box(g, ink, x, 0.221, 1.129, 0.068, 0.44, 0.432)
  box(g, 0xd78643, 0, 0.489, 1.129, 1.9, 0.111, 0.43, 1)
  for (let j = 0; j < 3; j++)
    box(g, j % 2 ? teal : white, 0.412, 0.594 + j * 0.075, 1.129, 0.43, 0.083, 0.357, 1)
  tube(g, coral, -0.582, 0.7, 1.147, 0.053, 0.315)
  tube(g, white, -0.582, 0.873, 1.147, 0.044, 0.059)
  pack(g)
  shade(o, 9.034, -4.41, 1.447, 1.221)
}

export function loftInterior(scene: T.Scene) {
  wharf(scene)
  loft(scene)
  boxingRing(scene)
  lockers(scene)
  storage(scene, 4.071, -1.621, -0.337)
  storage(scene, -3.489, 1.37, 0.48)
  storage(scene, 9.19, -6.816, -0.02)
  for (const s of [-1, 1]) {
    const g = group(scene, s * 2.475, 0, -6.876)
    for (let j = 0; j < 3; j++) {
      const x = (j - 1) * 0.42
      ball(g, [teal, coral, gold][j], x, 0.169, 0, 0.169, 0.154, 0.151)
      ring(g, ink, x, 0.342, 0, 0.102, 0.028)
      tube(g, ink, x, 0.049, 0, 0.123, 0.062)
    }
    pack(g)
    shade(scene, g.position.x, g.position.z, 0.754, 0.47)
  }
}
