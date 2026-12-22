import type { Group } from 'three'
import type { Block } from './districts'
import type { Place } from '../shared/city'
import { jobStops, place } from '../shared/city'
import { clamp, dist, type Point } from '../shared/sim'
import { jobs } from '../shared/commerce'
import { StreetPerson } from './street-people'

const cream = 0xffebc0,
  navy = 0x14283e,
  gold = 0xffbf3a,
  mint = 0x3ceaaf,
  pink = 0xff7073,
  wood = 0x9d5431
const colors = [0x19706b, 0xb74646, 0xc85d7b, 0xc65923, 0x41488a, 0x306280]
const paint = ['#13554c', '#ad4040', '#a84467', '#8c391b', '#30336a', '#204562']
const faces = [0, 1, 6, 2, 5, 3]
export const clerkAt = (q: Place) => ({ x: q.x - 0.55, z: q.z - 1.71 })

// Window displays are part of the same set of instanced meshes as the block.
export function weddingStand(b: Block, q: Place) {
  const k = jobStops.indexOf(q.id),
    primary = colors[k]
  const box = (c: number, x: number, y: number, z: number, w: number, h: number, d: number, roll = 0) =>
    b.box(c, q.x + x, y, q.z + z, w, h, d, 0, 0, roll)
  const cyl = (c: number, x: number, y: number, z: number, r: number, h: number, front = false) =>
    b.shape(1, c, q.x + x, y, q.z + z, r, h, r, 0, front ? Math.PI / 2 : 0)
  const ball = (c: number, x: number, y: number, z: number, r: number) =>
    b.shape(2, c, q.x + x, y, q.z + z, r, r, r)
  const sign = (
    s: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    bg = paint[k],
    fg = '#fff0cb',
  ) => b.sign(s, q.x + x, y, q.z + z, w, h, 0, bg, fg)
  box(primary, 0, 1.7, -6.82, 8.6, 3.4, 8.46)
  box(navy, 0, 1.56, -2.59, 7.87, 2.95, 0.11)
  box(wood, 0, 0.43, -1.61, 8.22, 0.86, 1.03)
  box(cream, 0, 0.91, -1.57, 8.46, 0.12, 1.23)
  box(primary, 0, 0.5, -1.07, 8.3, 0.63, 0.1)
  box(navy, 0, 0.11, -1.01, 8.34, 0.21, 0.14)
  for (const d of [-1, 1]) {
    box(primary, d * 4.08, 1.66, -1.91, 0.42, 3.32, 1.83)
    box(cream, d * 3.9, 1.67, -1.23, 0.11, 3.31, 0.46)
    box(navy, d * 2.85, 1.02, -1.61, 1.84, 0.12, 0.93)
    box(primary, d * 2.88, 1.91, -2.43, 1.8, 1.63, 0.14)
    for (let j = 0; j < 5; j++) box(cream, d * (2.24 + j * 0.324), 2.08, -2.35, 0.023, 1.42, 0.03)
  }
  box(cream, 0, 3.11, -6, 8.97, 0.22, 10.6)
  // Recessed display case and a row of tucked-in fairy lights.
  box(0x436979, 0, 1.86, -2.482, 3.57, 1.74, 0.064)
  box(0xe19d65, 0, 2.432, -2.411, 3.7, 0.076, 0.116)
  for (let i = -4; i <= 4; i++) ball(i % 2 ? gold : cream, i * 0.4, 2.313, -2.402, 0.053)
  for (let n = 0; n < 3; n++) box(navy, 1.27 + 0.145 * n, 1.671, -2.405, 0.061, 0.92 + 0.17 * n, 0.062)
  box(navy, 0, 3.69, -0.55, 8.4, 1.13, 0.45)
  box(primary, 0, 4.29, -0.57, 8.84, 0.16, 0.64)
  sign(q.name.toUpperCase(), 0, 3.65, -0.31, 6.8, 0.93)
  // A blade faces drivers approaching from either direction.
  box(navy, -3.94, 3.96, 0.427, 0.24, 1.34, 1.58)
  for (const d of [-1, 1])
    b.sign('$', q.x - 3.94 + 0.132 * d, 3.96, q.z + 0.427, 1.48, 1.23, (d * Math.PI) / 2, paint[k], '#ffd35a')
  for (let j = 0; j < 19; j++) {
    const x = (j - 9) * 0.469,
      c = j % 2 ? cream : primary
    box(c, x, 2.99, -1.11, 0.468, 0.16, 1.48)
    box(c, x, 2.83, -0.411, 0.468, 0.23, 0.11)
    if (j % 2) ball(gold, x, 2.61, -0.64, 0.068)
  }
  sign(jobs[k].clerk.toUpperCase(), -0.55, 0.49, -1.006, 1.57, 0.39, '#132838')
  // A small desk bell and a book of orders.
  cyl(navy, -1.16, 1.011, -1.25, 0.106, 0.08)
  ball(gold, -1.16, 1.082, -1.25, 0.079)
  box(cream, -0.41, 1.009, -1.17, 0.41, 0.061, 0.25)
  box(navy, -0.44, 1.05, -1.19, 0.22, 0.025, 0.025, 0.07)
  if (k === 0) {
    for (const x of [-2.94, 0.82, 2.71]) {
      const r = x === 0.82 ? 1 : 0.76
      box(0x8a2e4c, x, 1.092, -1.42, 0.76 * r, 0.22, 0.57)
      box(pink, x, 1.185, -1.42, 0.692 * r, 0.07, 0.48)
      box(0x6c153d, x, 1.435, -1.68, 0.74 * r, 0.53, 0.09)
      box(cream, x, 1.447, -1.627, 0.66 * r, 0.47, 0.02)
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6
        box(
          gold,
          x + 0.151 * r * Math.cos(a),
          1.38 + 0.151 * r * Math.sin(a),
          -1.272,
          0.1,
          0.046,
          0.087,
          a + Math.PI / 2,
        )
      }
      ball(0x99faff, x, 1.38 + 0.186 * r, -1.278, 0.103)
      ball(0xffffff, x - 0.03, 1.421 + 0.185 * r, -1.226, 0.052)
    }
  } else if (k === 1) {
    for (const x of [-2.88, 0.79, 2.67]) {
      const c = x < 0 ? pink : x < 1 ? gold : mint
      box(0xdda761, x, 1.284, -1.53, 0.88, 0.58, 0.61)
      box(cream, x, 1.522, -1.53, 0.93, 0.14, 0.68)
      box(c, x, 1.318, -1.53, 0.11, 0.59, 0.72)
      for (const d of [-1, 1]) box(c, x + d * 0.099, 1.668, -1.53, 0.248, 0.094, 0.155, d * 0.52)
    }
  } else if (k === 2) {
    for (const [x, n] of [
      [-2.87, 1],
      [0.94, 3],
      [2.92, 2],
    ]) {
      cyl(cream, x, 1.086, -1.56, 0.71, 0.055)
      for (let j = 0; j < n; j++) {
        const y = 1.258 + j * 0.319,
          r = 0.595 - 0.12 * j
        cyl(j === 1 ? 0xf39d87 : cream, x, y, -1.56, r, 0.32)
        cyl(pink, x, y - 0.088, -1.56, r + 0.025, 0.054)
        for (let m = 0; m < 8; m++) {
          const a = (m * Math.PI) / 4
          ball(
            j === 1 ? cream : 0xe24f5e,
            x + Math.sin(a) * r * 0.91,
            y + 0.16,
            -1.56 + Math.cos(a) * r * 0.91,
            0.049,
          )
        }
      }
      for (const d of [-1, 1]) {
        const y = 1.224 + n * 0.32
        box(d < 0 ? navy : 0xffffff, x + d * 0.103, y, -1.55, 0.14, 0.203, 0.118)
        ball(0xc77b57, x + d * 0.103, y + 0.16, -1.55, 0.078)
      }
    }
  } else if (k === 3) {
    for (const x of [-2.86, 0.89, 2.77]) {
      const c = x < 0 ? 0x792b38 : x < 1 ? 0x2c867e : 0xbf7231
      box(c, x, 1.412, -1.58, 0.92, 0.71, 0.44)
      for (const d of [-1, 1]) {
        box(wood, x + d * 0.15, 1.846, -1.58, 0.05, 0.148, 0.08)
        box(gold, x + 0.32 * d, 1.421, -1.34, 0.071, 0.73, 0.045)
        cyl(navy, x + 0.302 * d, 1.03, -1.566, 0.069, 0.198, true)
      }
      box(navy, x, 1.91, -1.58, 0.389, 0.061, 0.07)
      box(cream, x + 0.21, 1.546, -1.306, 0.257, 0.128, 0.031, -0.56)
    }
  } else if (k === 4) {
    for (const d of [-1, 1]) {
      const x = 2.93 * d
      box(0x241e33, x, 1.755, -1.78, 1.13, 1.42, 0.65)
      for (const y of [1.517, 2.118]) {
        const r = y < 2 ? 0.406 : 0.168
        cyl(y < 2 ? mint : gold, x, y, -1.442, r, 0.07, true)
        cyl(navy, x, y, -1.402, r * 0.87, 0.044, true)
        cyl(pink, x, y, -1.364, r * 0.29, 0.054, true)
      }
      cyl(navy, 0.937 + d * 0.362, 1.067, -1.46, 0.321, 0.078)
      cyl(gold, 0.937 + d * 0.362, 1.127, -1.46, 0.091, 0.045)
    }
    for (let j = 0; j < 13; j++) {
      const height = 0.22 + 0.63 * (0.5 + 0.5 * Math.sin(j * 1.23))
      box([mint, pink, gold][j % 3], 0.16 + j * 0.124, 1.433 + height * 0.5, -2.493, 0.086, height, 0.047)
    }
  } else {
    for (const x of [-2.91, 0.89, 2.78]) {
      const c = x > 2 ? pink : x < 0 ? 0x21a486 : 0x694374
      cyl(cream, x, 1.309, -1.625, 0.31, 0.542)
      cyl(navy, x, 1.621, -1.63, 0.52, 0.094)
      cyl(c, x, 1.878, -1.63, 0.34, 0.47)
      cyl(gold, x, 1.728, -1.63, 0.35, 0.093)
      for (const d of [-1, 1]) cyl(navy, x + 0.14 * d, 1.432, -1.303, 0.102, 0.083, true)
      box(navy, x, 1.469, -1.283, 0.347, 0.052, 0.08)
    }
  }
}

export class JobClerks {
  private actors = new Map<number, StreetPerson>()
  private focus = -1
  private start = 0
  constructor(private root: Group) {}
  update(p: Point, now: number) {
    let near = -1
    for (let n = 0; n < jobStops.length; n++) {
      const q = place(jobStops[n])
      if (Math.abs(q.x - p.x) > 36 || dist(p, q) > 36) continue
      near = n
      let actor = this.actors.get(n)
      if (!actor) {
        actor = new StreetPerson('walker', faces[n], true)
        const { x, z } = clerkAt(q)
        actor.root.scale.multiplyScalar(1.11)
        actor.root.position.set(x, 0.072, z)
        this.actors.set(n, actor)
        this.root.add(actor.root)
      }
      const r = actor.root
      r.visible = true
      const turn = Math.atan2(p.x - r.position.x, p.z - r.position.z)
      const talking = dist(p, q) < 5.7
      if (talking && this.focus !== n) this.start = now
      this.focus = talking ? n : -1
      const wave =
        talking && now && now - this.start < 1770 ? Math.sin((Math.PI * (now - this.start)) / 1770) : 0
      r.rotation.y = clamp(turn * 0.53, -0.7, 0.7)
      actor.pose(now * 0.0032, 0, 0, clamp(turn * 0.47, -0.55, 0.55), 0, 0, wave)
      break
    }
    for (const [n, actor] of this.actors) actor.root.visible = n === near
    if (near < 0) this.focus = -1
  }
}
