import * as T from 'three'
import { group, box, tube, line, ring, shade, ball, pools } from './art'
import { plate, finish, paving, metal, amber, cream, red } from './town'
import { track, loop, gates, boostPads, pi } from '../shared/sim'
const rubber = 0x1b2025
export function circuit(root: T.Group) {
  const set = group(root),
    a = group(set),
    signs = group(set)
  paving(set, 0x393e45, 47, 0.023, 1.68, 65.91, 48.4)
  for (let z = -22; z <= 25; z += 6) {
    box(a, metal, 47, 7.86, z, 65.96, 0.27, 0.275)
    for (let x = 16; x < 79; x += 6.2) {
      box(a, 0x92a0a6, x, 7.949, z, 4.95, 0.27, 0.655)
      box(a, 0xffffff, x, 7.773, z, 4.75, 0.095, 0.531)
      line(a, metal, [x, 7.92, z], [x + 3, 8.96, z], 0.061)
      line(a, metal, [x + 3, 8.96, z], [x + 6, 7.92, z], 0.061)
    }
    for (let x of [15, 80]) box(a, metal, x, 4, z, 0.34, 8, 0.34)
  }
  const bays: number[][] = [],
    edges: number[][] = []
  for (let x = 20; x < 80; x += 11.8) for (let z = -17; z < 25; z += 12) bays.push([x, 0.03, z, 8.46, 7.45])
  pools(set, 0xc1dcf8, 0.105, bays)
  for (const side of [1, -1]) {
    for (let k = 0; k < 160; k++) {
      const t = (loop * k) / 160,
        q = track(t, 11 + side * 4.875)
      if (side === 1 && q.z < -19 && q.x > 29.5 && q.x < 42.41) continue
      if (k % 2 === 0) edges.push([q.x, 0.039, q.z, 1.22, 2.449, -q.yaw])
      const d = group(a, q.x, 0, q.z)
      d.rotation.y = -q.yaw
      box(d, k % 8 < 4 ? 0xd64934 : 0xf0eee6, 0, 0.314, 0, 0.52, 0.577, side === 1 ? 1.51 : 1.04)
      box(d, rubber, 0, 0.635, 0, 0.541, 0.105, side === 1 ? 1.51 : 1.04)
      box(d, 0xf9be26, -side * 0.402, 0.045, 0, 0.105, 0.024, 1.46)
    }
  }
  pools(set, 0x0f171f, 0.5, edges)
  for (let j = 0; j < 6; j++) {
    const x = 40.7 - Math.floor(j / 2) * 2.85,
      z = j % 2 ? -14.26 : -17.74
    for (const d of [-1, 1]) box(a, cream, x, 0.052, z + d * 0.95, 2.154, 0.019, 0.085)
    box(a, cream, x + 1.071, 0.052, z, 0.086, 0.019, 1.981)
  }
  const bulbs = new T.MeshBasicMaterial({ color: 0x363c45 })
  for (let j = 0; j < 5; j++) {
    const z = -17.31 + j * 0.65
    box(a, rubber, 43.804, 3.022, z, 0.276, 0.542, 0.543)
    const lens = tube(set, rubber, 43.643, 3.022, z, 0.172, 0.061)
    lens.rotation.z = pi / 2
    lens.material = bulbs
  }
  for (let x = 15.8; x < 79; x += 4) {
    box(a, 0x8a302b, x, 1.41, 26.139, 4.011, 1.423, 0.125)
    box(a, 0xd9432b, x, 4.29, 26.155, 4.011, 0.449, 0.155)
    for (let z of [-1, 8]) if (x > 32 && x < 63) box(a, 0x36526c, x, 0.826, z, 2.809, 1.54, 0.725)
  }
  for (let x of [17.5, 77.5])
    for (let z of [-9, 1, 11]) {
      const k = x > 50 ? -1 : 1
      plate(signs, '»   »   »', x, 1.941, z, 5.073, 1.044, (k * pi) / 2, '#d23c25')
    }
  for (let x of [28, 47, 65])
    plate(signs, 'HARBOUR   MOTOR   CLUB', x, 3.15, 26.01, 14.5, 1.767, pi, '#162937')
  for (let j = 0; j < 24; j++)
    for (let k = 0; k < 3; k++)
      box(a, (j + k) % 2 ? cream : rubber, 44 + 0.379 * k, 0.063, -20.431 + j * 0.384, 0.38, 0.02, 0.385)
  for (const z of [-20.96, -11.02]) box(a, metal, 44, 2.168, z, 0.342, 4.355, 0.345)
  box(a, metal, 44, 4.181, -16, 0.453, 1.441, 10.38)
  plate(signs, 'START     /     FINISH', 43.732, 4.141, -16, 9.83, 1.286, -pi / 2, '#173344')
  for (let j = 0; j < gates; j++) {
    const q = track((loop * j) / gates),
      m = group(a, q.x, 0, q.z)
    m.rotation.y = -q.yaw
    if (j > 0)
      for (const d of [-1, 1]) {
        const c = track((loop * j) / gates, 11 + 4.38 * d)
        tube(a, amber, c.x, 0.706, c.z, 0.079, 1.312)
        ball(a, cream, c.x, 1.381, c.z, 0.119)
      }
    for (let d of [-1, 1]) box(m, amber, d * 0.28, 0.069, -1, 0.175, 0.014, 0.897).rotation.y = d * 0.754
  }
  for (const pad of boostPads) {
    const q = track(pad.t, pad.r),
      m = group(a, q.x, 0, q.z)
    m.rotation.y = -q.yaw
    box(m, 0x1168b3, 0, 0.086, 0, 2.75, 0.023, 3.56)
    for (const d of [-1, 1]) {
      box(m, 0x37f0ff, d * 1.32, 0.104, 0, 0.104, 0.019, 3.56)
      for (const z of [-1, 0, 1])
        box(m, 0xc2ffff, d * 0.513, 0.111, z, 1.237, 0.021, 0.242).rotation.y = -d * 0.537
    }
  }
  for (let j = 0; j < 7; j++) box(a, 0x657480, 33 + j * 4, 3.5, 2, 0.56, 7, 0.56)
  finish(a)
  return bulbs
}
export function kart(root: T.Group, k: number) {
  const kart = group(root),
    a = group(kart),
    color = [0xc73a27, 0x236ab0, 0xe6a623, 0x169d7b, 0x774abe, 0xd1568b][k]
  box(a, rubber, 0, 0.231, 0, 1.192, 0.203, 1.72, 1)
  box(a, color, 0, 0.321, -0.741, 1.253, 0.29, 0.423, 1)
  box(a, color, 0, 0.402, 0.623, 1.123, 0.232, 0.402, 1)
  box(a, metal, 0, 0.338, 0.041, 0.589, 0.154, 0.746, 1)
  box(a, metal, 0, 0.57, 0.374, 0.56, 0.56, 0.124, 1)
  for (const d of [-1, 1]) {
    box(a, color, 0.509 * d, 0.342, 0.073, 0.185, 0.246, 0.726, 1)
    for (const k of [-1, 1]) {
      tube(a, rubber, 0.543 * d, 0.223, k * 0.591, 0.224, 0.241).rotation.z = pi / 2
      tube(a, 0x848b93, 0.548 * d, 0.223, k * 0.591, 0.117, 0.265).rotation.z = pi / 2
    }
  }
  line(a, metal, [0, 0.387, -0.635], [0, 0.773, -0.476], 0.036)
  ring(a, rubber, 0, 0.753, -0.453, 0.193, 0.026).rotation.x = -0.42
  box(a, metal, 0, 0.74, -0.451, 0.342, 0.067, 0.033)
  ball(a, color, 0, 0.741, -0.422, 0.065, 0.065, 0.035)
  finish(a)
  shade(kart, 0, 0, 0.91, 1.148, 0.072)
  plate(kart, '0' + (k + 1), 0, 0.42, 0.846, 0.44, 0.2, 0, '#18212f')
  return kart
}
