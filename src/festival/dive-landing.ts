import * as T from 'three'
import { ball, box, group, line, ring, tube } from '../art'
import { bake, cream, gold, ink, mint, navy, orange, own, red, sea, tile, white } from './dive-art'
import { tau } from '../../shared/festival/dive-course'

const { PI, sin, cos } = Math
// The landing strip is visible through the open rear ramp, between clouds in
// free fall, and again from just under the canopy on final approach.
export function landingStrip(islands: T.Group) {
  const g = group(islands)
  for (const [y, w, d, tint] of [
    [-1.27, 21, 31, 0x76d1c0],
    [-1.173, 18.63, 28, 0xf5db9a],
    [-1.04, 16.94, 26.4, 0x8bc366],
  ]) {
    ball(g, tint, 0, y, 2, w, 0.75, d)
  }
  tube(g, 0x689c58, 0, -0.421, 0, 14, 0.818, 0.94)
  for (let j = -6; j <= 6; j++) {
    const span = Math.sqrt(168 - 4 * j * j)
    box(g, j % 2 ? 0x76ab4b : 0x7fb550, j * 2, -0.066, 0, 2, 0.119, span * 2)
  }
  for (let i = 0; i < 4; i++) {
    const r = [5.4, 4.75, 3.43, 2.066][i]
    tube(g, [ink, cream, orange, cream][i], 0, 0.006 + i * 0.01, 0, r, 0.017)
  }
  const cross = group(g, 0, 0.048, 0)
  for (let j = 0; j < 2; j++) box(cross, red, 0, 0, 0, 0.499, 0.012, 2.967).rotation.y = (j - 0.5) * PI * 0.5
  for (let j = 0; j < 5; j++) {
    const z = 6.4 + j * 2.016
    for (const d of [-1, 1]) box(g, cream, d * 0.564, 0.014, z, 0.201, 0.014, 1.486).rotation.y = d * 0.87
  }
  // A sweeping sea wall and beach huts surround the clear touchdown zone.
  for (let j = 0; j < 88; j++) {
    const a = (tau * j) / 88
    const x = 15.868 * cos(a),
      z = 23.591 * sin(a) + 2
    box(g, j % 3 === 0 ? 0xdec788 : 0xf4d69a, x, -0.92, z, 1.26, 0.278, 1.73).rotation.y = -a
  }
  for (let i = 0; i < 19; i++) {
    const a = i * 0.553
    const d = 8.25 + 2.769 * (1 + cos(i * 27.114))
    if (i % 3 === 0) continue
    const x = cos(a) * d,
      z = sin(a) * d
    if (Math.abs(x) < 6 && z > 0) continue
    const height = 2 + 1.86 * (0.5 + 0.5 * sin(9.11 * i))
    tube(g, 0x9a603a, x, 0.179, z, 0.117, height * 0.56)
    for (let k = 0; k < 3; k++)
      tube(
        g,
        [0x235e4e, 0x2f7761, 0x409557][k],
        x,
        height * (0.44 + k * 0.221),
        z,
        1.032 - k * 0.189,
        height * 0.516,
        0.126,
      )
  }
  for (let i = 0; i < 7; i++) {
    const hut = group(g, -10.4 + i * 3.52, -0.344, -14.6 - 3.57 * sin(i * 0.542))
    hut.rotation.y = 0.198 * cos(i)
    box(hut, tile[i % 6], 0, 1.217, 0, 3.34, 2.683, 3.884)
    for (const side of [-1, 1]) {
      box(hut, i % 2 ? red : navy, side * 0.93, 2.844, 0, 2.13, 0.146, 4.574).rotation.z = -0.396 * side
      box(hut, cream, side * 0.997, 1.267, 1.955, 0.742, 0.922, 0.08)
      box(hut, navy, side * 0.997, 1.267, 2.005, 0.608, 0.809, 0.049)
      box(hut, cream, side * 1.62, 1.278, 1.954, 0.096, 2.697, 0.124)
    }
    box(hut, cream, 0, 0.795, 1.997, 0.88, 1.994, 0.085)
  }
  for (let i = 0; i < 26; i++) {
    const a = (i * tau) / 26 + PI * 0.06
    if (sin(a) > 0.67) continue
    const x = 6.674 * cos(a),
      z = 6.674 * sin(a)
    tube(g, i % 2 ? red : gold, x, 0.252, z, 0.17, 0.485, 0.22)
    box(g, ink, x, 0.035, z, 0.496, 0.074, 0.496)
  }
  const top = (x: number) => 4.6 + 1.661 * (x / 11) ** 2
  for (const d of [-1, 1]) {
    tube(g, cream, d * 11, 3.071, -8.297, 0.103, 6.41)
    ball(g, gold, d * 11, 6.31, -8.297, 0.191)
  }
  ball(g, 0xe4ca95, 0, -1.277, -61, 83, 1.271, 20)
  ball(g, 0x72ac73, 0, -1.173, -64, 81, 1.366, 21)
  for (let j = 0; j < 23; j++) {
    const x = -115 + 10 * j
    const h = 8.415 + 9.456 * (1.014 + sin(j * 3.1477) * 0.561 + cos(j * 2.41) * 0.82)
    ball(g, j % 2 ? 0x4d9286 : 0x578c81, x, -1.241, -108 + 23 * sin(j * 2.149), 16.76, h, 23.3)
  }
  for (let i = 0; i < 32; i++) {
    const x = i * 0.6875 - 11
    line(g, ink, [x, top(x), -8.3], [x + 0.688, top(x + 0.688), -8.3], 0.024)
    const flag = group(g, x + 0.344, top(x + 0.344) - 0.231, -8.29)
    flag.rotation.z = -0.12 + 0.142 * sin(i)
    tube(flag, [red, gold, sea, cream][i % 4], 0, 0, 0, 0.019, 0.461, 15.7).scale.z = 0.028
  }
  const tower = group(g, 13.72, -0.638, -6.797)
  for (let j = 0; j < 4; j++)
    tube(tower, j % 2 ? red : cream, 0, 1.136 + 2.19 * j, 0, 2.073 - 0.245 * j, 2.222, 0.881)
  tube(tower, navy, 0, 8.681, 0, 1.627, 0.336)
  tube(tower, 0xffcd62, 0, 9.566, 0, 1.008, 1.836)
  for (let i = 0; i < 10; i++) tube(tower, ink, cos((i * tau) / 10), 9.566, sin((i * tau) / 10), 0.057, 1.878)
  tube(tower, red, 0, 11.04, 0, 1.585, 1.336, 0.172)
  ball(tower, gold, 0, 11.79, 0, 0.255)
  // A little corner of the airfield with an orange windsock and a hangar.
  const pole = group(g, -5.811, 0, -5.512)
  tube(pole, cream, 0, 2.619, 0, 0.058, 5.271)
  ring(pole, ink, 0.316, 5.152, 0, 0.371, 0.042).rotation.y = PI * 0.5
  for (let k = 0; k < 5; k++) {
    const part = tube(
      pole,
      k % 2 ? cream : orange,
      0.591 + k * 0.449,
      5.152 - k * 0.085,
      0,
      0.35 - 0.043 * k,
      0.5,
      0.872,
    )
    part.rotation.z = -1.757
  }
  for (let i = 0; i < 32; i++) {
    const x = sin(i * 21.23) * 64,
      z = -53 - i * 0.313
    const h = 5.51 + 11.43 * (0.5 + 0.5 * sin(i * 5.631))
    box(g, tile[i % 6], x, h * 0.5 - 1.4, z, 4.88, h, 5.84)
    box(g, navy, x, h - 1.376, z, 5.065, 0.353, 6.11)
    for (let j = 1; j < h * 0.51; j++) box(g, 0x2a536d, x, j * 1.83 - 1.011, z + 3, 3.672, 0.721, 0.156)
  }
  return bake(g)
}

export function landingConfetti(scene: T.Scene) {
  const pieces = group(scene)
  for (let i = 0; i < 108; i++) {
    const x = sin(i * 22.942) * 6,
      z = -3.6 + cos(i * 15.113) * 2.207
    const fall = 3.327 * sin(i * 8.91)
    const s = box(pieces, [cream, gold, mint, red][i % 4], x, fall, z, 0.131, 0.069, 0.012)
    s.rotation.set(i * 0.814, i * 2.91, i * 4.613)
  }
  bake(pieces)
  return (ms: number, reduced: boolean) => {
    pieces.visible = !reduced && ms > 3430
    if (!pieces.visible) return
    const u = (ms - 3430) * 0.001
    pieces.position.set(0.196 * cos(u * 5), 4.279 - u * 4.249, 0)
    pieces.rotation.z = 0.062 * sin(u * 7)
  }
}

// Three fans of ribbon fired from the edge of the target. Give every
// streamer its own ballistic arc, but keep the whole salute in one draw.
export function landingSalute(island: T.Group) {
  const sparks = 108
  const geometry = new T.BufferGeometry()
  const points = new T.BufferAttribute(new Float32Array(sparks * 18), 3).setUsage(T.DynamicDrawUsage)
  const colors = new Float32Array(sparks * 18)
  const tint = new T.Color()
  for (let i = 0; i < sparks; i++) {
    tint.setHex([gold, red, mint, white, orange][i % 5])
    for (let j = 0; j < 6; j++) tint.toArray(colors, i * 18 + j * 3)
  }
  geometry.setAttribute('position', points)
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
  const ribbons = own(new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })))
  ribbons.frustumCulled = false
  island.add(ribbons)
  return (age: number, reduced: boolean) => {
    ribbons.visible = !reduced && age >= 2330
    if (!ribbons.visible) return
    for (let i = 0; i < sparks; i++) {
      const fan = i % 3
      const t = Math.max(0, (age - 2330 - 337 * fan - 16 * (i % 13)) * 0.001)
      const x = [-6.71, 6.71, 0][fan]
      const vx = 4.92 * sin(2.4 * i), vy = 10.3 + 2.16 * cos(17.51 * i), vz = 3.1 * cos(i * 2.4)
      const width = 0.058 * Math.min(1, 10 * t)
      const near = Math.max(0, t - 0.076)
      const place = (j: number, sec: number, side: number) =>
        points.setXYZ(i * 6 + j, x + vx * sec + side * width, sec * (vy - 5.7 * sec), -7.62 + vz * sec)
      place(0, near, -1)
      place(1, near, 1)
      place(2, t, 1)
      place(3, t, 1)
      place(4, t, -1)
      place(5, near, -1)
    }
    points.needsUpdate = true
  }
}
