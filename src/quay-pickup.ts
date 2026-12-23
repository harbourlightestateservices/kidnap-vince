import * as T from 'three'
import { scenes } from '../shared/data'
import { errandPoint, pickupSites } from '../shared/hunt'
import type { World } from '../shared/sim'
import { group, box, ball, tube, line, ring } from './art'
import { finish, plate, metal, amber, cream, red } from './town'

const pine = 0x176560,
  ice = 0x63dce0,
  oak = 0x9b5c36
const pi = Math.PI

// Dress the open face of the block. Keep the pavement and the whole
// chase lane clear. The structural posts sit along the storefront line.
function frontage(parent: T.Group, scene: number) {
  const site = pickupSites[scene]
  const g = group(parent, 0, 0, site.z)
  g.name = 'West Quay / ' + scenes[scene]
  const color = [pine, red, 0x327975, 0xbf4932, 0x30659c][scene]
  for (const z of [-3.36, 3.36]) {
    tube(g, metal, 6.92, 1.59, z, 0.068, 3)
    ball(g, amber, 6.92, 3.13, z, 0.102)
  }
  if (scene === 0) {
    for (let i = 0; i < 28; i++) {
      const z = (i - 13.5) * 0.268
      box(g, i % 3 === 0 ? 0xab7950 : 0xbd905c, 5.26, 0.153, z, 3.55, 0.021, 0.257)
      for (const x of [3.68, 6.81]) tube(g, metal, x, 0.167, z, 0.021, 0.01)
    }
    for (let k = -3; k <= 3; k++) {
      tube(g, oak, 6.85, 0.54, k, 0.115, 0.92)
      tube(g, cream, 6.85, 0.95, k, 0.126, 0.15)
      if (k < 3) {
        line(g, 0xe3ae6f, [6.85, 0.86, k], [6.85, 0.74, k + 0.5], 0.027)
        line(g, 0xe3ae6f, [6.85, 0.74, k + 0.5], [6.85, 0.86, k + 1], 0.027)
      }
    }
    for (const z of [-2.2, 2.2]) {
      ring(g, 0xee5626, 6.68, 1.42, z, 0.357, 0.103).rotation.y = pi / 2
      for (const d of [-1, 1]) {
        box(g, cream, 6.68, 1.42 + d * 0.355, z, 0.213, 0.212, 0.132)
        box(g, cream, 6.68, 1.42, z + d * 0.355, 0.213, 0.132, 0.212)
      }
    }
  } else if (scene === 1) {
    for (let j = -6; j <= 6; j++) {
      const tint = j % 2 ? cream : 0x9b3125
      box(g, tint, 5.78, 3.04, j * 0.523, 2.56, 0.075, 0.523).rotation.z = 0.171
      box(g, tint, 4.54, 2.72, j * 0.523, 0.085, 0.29, 0.523)
    }
    box(g, metal, 6.98, 0.864, 0, 0.34, 1.41, 5.81)
    box(g, oak, 6.83, 1.21, 0, 0.49, 0.08, 5.81)
    for (const z of [-2.5, -2, 2, 2.5]) {
      tube(g, cream, 6.77, 1.39, z, 0.075, 0.28, 1.2)
      tube(g, red, 6.77, 1.47, z, 0.086, 0.04)
    }
  } else if (scene === 2 || scene === 3) {
    tube(g, color, 5.41, 3.16, 0, 3.49, 0.95, 0.07)
    tube(g, cream, 5.41, 2.65, 0, 3.52, 0.117)
    tube(g, 0x254131, 5.41, 2.584, 0, 3.42, 0.073)
    for (let n = 0; n < 22; n++) {
      const a = (n * 2 * pi) / 22
      ball(g, n % 2 ? amber : cream, 5.41 + 3.41 * Math.cos(a), 2.52, 3.41 * Math.sin(a), 0.069)
    }
    if (scene === 2) {
      for (const d of [-1, 1]) {
        box(g, metal, 6.86, 0.86, d * 2.91, 0.39, 1.4, 0.78)
        for (const y of [0.59, 1.14]) {
          tube(g, 0x0e1820, 6.64, y, d * 2.91, 0.26, 0.084).rotation.z = pi / 2
          tube(g, amber, 6.59, y, d * 2.91, 0.09, 0.09).rotation.z = pi / 2
        }
      }
    } else {
      for (const d of [-1, 1]) {
        const z = d * 2.34
        for (const e of [-1, 1]) box(g, oak, 6.9, 0.61, z + 0.56 * e, 0.19, 0.98, 0.113).rotation.x = 0.17 * e
        box(g, 0xbe7942, 6.83, 1.06, z, 0.47, 0.108, 1.73)
        tube(g, metal, 6.81, 1.16, z, 0.13, 0.13)
        tube(g, amber, 6.81, 1.37, z, 0.108, 0.29)
        tube(g, 0x9c3f32, 6.81, 1.58, z, 0.148, 0.14, 0.46)
      }
    }
  } else {
    box(g, 0xc6dce9, 5.21, 0.151, 0, 3.42, 0.017, 7.88)
    for (let i = -1; i <= 1; i++) box(g, i ? 0x3e7fad : red, 5.21, 0.165, i * 2.8, 3.42, 0.008, 0.08)
    ring(g, red, 5.27, 0.165, 0, 1.01, 0.024).rotation.x = -pi / 2
    for (const d of [-1, 1]) {
      box(g, cream, 6.98, 0.688, d * 2.52, 0.12, 1.09, 2.9)
      box(g, amber, 6.98, 0.233, d * 2.52, 0.132, 0.134, 2.9)
      box(g, color, 6.98, 1.2, d * 2.52, 0.145, 0.085, 2.9)
      tube(g, red, 6.76, 0.703, d * 1.05, 0.047, 1.12)
    }
    box(g, red, 6.76, 1.268, 0, 0.086, 0.09, 2.175)
    for (let i = -10; i <= 10; i++) box(g, cream, 6.96, 0.708, i * 0.1, 0.015, 1.09, 0.011)
    for (let i = 0; i < 11; i++) box(g, cream, 6.96, 0.18 + 0.101 * i, 0, 0.015, 0.011, 2.086)
  }
  finish(g, false)
  plate(g, scenes[scene].toUpperCase(), 6.62, 2.05, 0, 3.94, 0.57, -pi / 2, '#133c43')
}

function token(parent: T.Group, scene: number, j: number) {
  const { x, z } = errandPoint(scene, j)
  const g = group(parent, x, 0.81, z)
  g.name = 'Quay errand ' + j
  switch (scene) {
    case 0:
      tube(g, 0xf45320, 0, 0, 0, 0.227, 0.429, 0.72)
      tube(g, cream, 0, 0.036, 0, 0.211, 0.106, 0.92)
      ball(g, metal, 0, 0.237, 0, 0.094, 0.074, 0.094)
      ring(g, amber, 0, 0.312, 0, 0.075, 0.017)
      break
    case 1:
      tube(g, cream, 0, 0, 0, 0.147, 0.451, 1.27)
      tube(g, pine, 0, -0.009, 0, 0.167, 0.195, 1.11)
      tube(g, metal, 0, 0.239, 0, 0.204, 0.058)
      tube(g, metal, 0, 0.287, 0, 0.179, 0.039)
      break
    case 2:
      for (const d of [-1, 1]) {
        ball(g, amber, d * 0.158, -0.17 + d * 0.056, 0, 0.143, 0.106, 0.089).rotation.z = 0.33
        box(g, amber, d * 0.158 + 0.107, 0.084 + d * 0.056, 0, 0.071, 0.531, 0.074)
      }
      box(g, amber, 0.107, 0.31, 0, 0.399, 0.117, 0.074).rotation.z = 0.337
      break
    case 3:
      for (const [x, y] of [
        [-0.129, -0.065],
        [0.129, -0.065],
        [0, 0.137],
      ]) {
        tube(g, oak, x, y, 0, 0.125, 0.618).rotation.x = pi / 2
        for (const d of [-1, 1]) tube(g, 0xffc075, x, y, 0.314 * d, 0.095, 0.014).rotation.x = pi / 2
      }
      ring(g, cream, 0, 0, 0, 0.249, 0.024)
      break
    default:
      tube(g, 0x0e1922, 0, 0, 0, 0.249, 0.14)
      tube(g, red, 0, 0, 0, 0.252, 0.029)
      ring(g, cream, 0, 0.072, 0, 0.148, 0.018).rotation.x = pi / 2
  }
  finish(g, false)
  return g
}

export class QuayPickup {
  private tokens: T.Group[]
  private halo: T.Group
  constructor(
    parent: T.Group,
    private scene: number,
  ) {
    frontage(parent, scene)
    this.tokens = [0, 1, 2].map((j) => token(parent, scene, j))
    const halo = (this.halo = group(parent))
    ring(halo, amber, 0, 0.211, 0, 0.524, 0.046).rotation.x = pi / 2
    ring(halo, cream, 0, 0.202, 0, 0.611, 0.016).rotation.x = pi / 2
    tube(halo, amber, 0, 1.429, 0, 0.147, 0.233, 0.03).rotation.z = pi
    finish(halo, false)
  }
  update(w: World, now: number, guide: boolean) {
    const h = w.step === 'hunt' && !w.raid && !w.incident ? w.hunt : undefined
    const left = h && !h.closed && !h.parked[0] ? h.collected : undefined
    this.halo.visible = false
    for (const [j, g] of this.tokens.entries()) {
      g.visible = left !== undefined && j >= left
      if (!g.visible) continue
      const music = this.scene === 2
      g.rotation.y = (music ? now * 0.001 : 0) + j * 1.62
      g.rotation.z = music ? 0.16 * Math.sin(now * 0.003 + 0.456 * j) : 0
      g.position.y = music
        ? 0.82 + 0.041 * Math.sin(now * 0.003 + j)
        : [0.383, 0.363, 0, 0.433, 0.244][this.scene]
      if (guide && left === j) {
        this.halo.visible = true
        this.halo.position.set(g.position.x, 0, g.position.z)
      }
    }
  }
}
