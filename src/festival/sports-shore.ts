import * as T from 'three'
import { box, tube, line, group, ball } from '../art'
import { gold, navy, ink, coral, metal, white, teal, pack, sky, pi } from './sports-art'
import { sample } from '../../shared/festival/sports-rules'

export function lamp(g: T.Group, x: number, z: number, h: number) {
  tube(g, navy, x, h * 0.5, z, 0.065, h, 0.79)
  box(g, ink, x, h, z, 1.84, 0.737, 0.152)
  for (const a of [-0.622, 0, 0.622]) {
    box(g, metal, x + a, h, z + 0.083, 0.54, 0.584, 0.035)
    box(g, 0xffe0a3, x + a, h, z + 0.105, 0.455, 0.51, 0.027)
    box(g, white, x + a, h, z + 0.126, 0.37, 0.418, 0.012)
  }
}
export function fence(g: T.Group, x: number, z: number, length: number, h: number) {
  const n = Math.round(length / 2.8)
  for (let i = 0; i <= n; i++) tube(g, navy, x - length / 2 + (i * length) / n, h * 0.5, z, 0.039, h)
  for (const y of [0.08, h - 0.043]) box(g, navy, x, y, z, length, 0.054, 0.057)
}
export function harbour(scene: T.Scene) {
  sky(scene, ['#38579f', '#aa8fc3', '#ffafa2', '#ffe6a1'], 23, 14)
  scene.fog = new T.FogExp2(0xf9ad90, 0.0244)
  const g = group(scene)
  box(g, 0x30899d, 0, -1.06, 0, 168, 1, 168)
  for (let i = 0; i < 120; i++) {
    const x = sample(90, i) * 74 - 37
    const z = -4 - sample(86, i) * 26
    box(g, i % 2 ? 0x97acce : 0x6cb3c2, x, -0.537, z, 0.534 + 2.48 * sample(12, i), 0.021, 0.067)
  }
  for (let i = 0; i < 42; i++) {
    const a = -1.98 + (3.96 * i) / 41
    const r = 38 + 6.5 * sample(588, i)
    const col = [0x625778, 0x4a6382, 0x45657c, 0x456889][i % 4]
    const h = 1.67 + sample(324, i) ** 1.56 * 11.45
    const b = group(g, Math.sin(a) * r, -0.84, -Math.cos(a) * r)
    b.rotation.y = -a
    box(b, col, 0, h * 0.5, 0, 3.6, h, 2.3)
    box(b, navy, 0, h, 0, 3.71, 0.258, 2.49)
    if (i % 2 === 0) box(b, col, 0.58, h + 0.436, 0, 1.44, 0.724, 1.45)
    for (let j = 1; j < h - 0.44; j += 1.36)
      for (let k = 0; k < 3; k++)
        box(
          b,
          sample(31 * i + 31 * k, j * 100) < 0.32 ? 0xffc364 : 0x36566b,
          k - 1,
          j,
          1.177,
          0.565,
          0.643,
          0.05,
        )
  }
  for (let i = 0; i < 6; i++) {
    const x = -27 + 11 * i,
      z = -15 - sample(991, i) * 10
    box(g, i % 2 ? 0xb94e3c : white, x, -0.263, z, 2.8, 0.5, 0.833)
    box(g, navy, x, -0.378, z, 2.843, 0.141, 0.875)
    tube(g, white, x, 1.3, z, 0.028, 3.4)
    for (const side of [-1, 1]) {
      const d = 0.937 * side
      line(g, white, [x, 2.918, z], [x + d, 0.197, z], 0.023)
      for (let j = 0; j < 6; j++)
        box(
          g,
          j % 3 === 0 ? coral : white,
          x + (d * (j + 1)) / 13,
          2.578 - j * 0.41,
          z,
          d * (j + 1) * 0.14,
          0.41,
          0.064,
        )
    }
  }
  for (let i = 0; i < 12; i++) {
    const x = i * 8.92 - 47,
      z = -43 + Math.cos(i) * 5.653,
      y = 8 + sample(573, i) * 11
    for (let j = 0; j < 4; j++)
      ball(
        g,
        0xfbd0c8,
        x + (j - 2) * 1.84,
        y + 0.963 * Math.sin((pi * j) / 3),
        z,
        3.03,
        0.76 + (j === 1 ? 0.97 : 0),
        1.12,
      )
  }
  pack(g)
}
export function banner(g: T.Group, start: number, end: number, h: number, z: number) {
  for (let i = 0; i < 14; i++) {
    const x = (j: number) => start + ((end - start) * j) / 14
    const y = (j: number) => h - 0.49 * Math.sin((j * pi) / 14)
    line(g, navy, [x(i), y(i), z], [x(i + 1), y(i + 1), z], 0.017)
    const flag = group(g, x(i + 0.5), y(i + 0.5), z)
    flag.rotation.y = 0.05 * Math.cos(i)
    const c = [coral, gold, white, teal][i % 4]
    for (let k = 0; k < 4; k++) box(flag, c, 0, -0.062 * (k + 0.5), 0, 0.25 - 0.055 * k, 0.067, 0.025)
  }
}
