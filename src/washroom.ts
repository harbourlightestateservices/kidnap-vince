import * as T from 'three'
import { ball, box, group, line, ring, tube } from './art'
import { plaque } from './venueArt'
import type { ModelKit } from './festival/kit'
import { angle, clamp } from '../shared/sim'
import { stallX, stallZ, flushTime, type Visit } from '../shared/visits'
import { place } from '../shared/city'
import { sound } from './audio'

const porcelain = 0xfbf9ef,
  metal = 0xafc7d4,
  ink = 0x142e44,
  dark = 0x174850,
  tile = 0x42777a
const green = 0x7ad897,
  brass = 0xe9ab44,
  mint = 0x69d9c4,
  blue = 0x509fae
const smooth = (x: number) => {
  const t = clamp(x, 0, 1)
  return t * t * (3 - 2 * t)
}
function mirror(g: T.Group, x: number, y: number, z: number, width: number, height: number) {
  box(g, dark, x, y, z, width + 0.104, height + 0.104, 0.066, 1)
  box(g, 0xb5d6d9, x, y, z + 0.055, width, height, 0.039, 1)
  for (const k of [-1, 1]) {
    const w = width / 2
    box(g, 0xe3f3f1, x + k * (w - 0.23), y, z + 0.082, 0.08, height * 0.77, 0.009).rotation.z = -0.26
  }
  box(g, porcelain, x, y + height * 0.5 + 0.165, z + 0.132, width * 0.91, 0.09, 0.09, 1)
}
function sink(g: T.Group, x: number, y: number, z: number) {
  const root = group(g, x, y, z)
  const basin = tube(root, porcelain, 0, 0.047, 0, 0.303, 0.158, 1.27)
  basin.scale.z *= 0.81
  ball(root, 0x8cbbbf, 0, 0.123, 0.015, 0.32, 0.022, 0.238)
  ball(root, ink, 0, 0.147, 0.035, 0.05, 0.007, 0.042)
  line(root, metal, [0, 0, -0.36], [0, 0.34, -0.36], 0.038)
  line(root, metal, [0, 0.34, -0.36], [0, 0.34, 0.016], 0.037)
  tube(root, metal, 0, 0.305, 0.016, 0.039, 0.069)
  for (const s of [-1, 1]) {
    tube(root, metal, s * 0.158, 0.068, -0.344, 0.047, 0.116)
    tube(root, s === 1 ? 0x4e91ef : 0xe96657, s * 0.158, 0.134, -0.344, 0.041, 0.021)
  }
}
function sign(
  kit: ModelKit,
  s: T.Scene,
  txt: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  yaw = 0,
) {
  return plaque(kit, s, txt, x, y, z, w, h, '#ffeec7', '#173647', yaw)
}
function porcelainSet(kit: ModelKit, scene: T.Scene, staticParts: T.Group, side: number) {
  const x = side * stallX,
    z = -4.36
  const bowl = group(staticParts, x, 0, z)
  box(bowl, 0x727c7c, 0, 0.019, 0, 0.61, 0.019, 0.78, 1)
  box(bowl, porcelain, 0, 0.199, -0.154, 0.553, 0.36, 0.715, 1)
  tube(bowl, porcelain, 0, 0.17, 0.049, 0.213, 0.279, 1.14).scale.z *= 1.31
  tube(bowl, porcelain, 0, 0.359, 0.051, 0.259, 0.259, 1.53).scale.z *= 1.225
  box(bowl, porcelain, 0, 0.734, -0.494, 0.837, 0.72, 0.352, 1)
  box(bowl, 0xc9d9d9, 0, 1.085, -0.494, 0.858, 0.028, 0.375)
  box(bowl, porcelain, 0, 1.121, -0.494, 0.891, 0.085, 0.405, 1)
  tube(bowl, metal, 0, 1.178, -0.465, 0.085, 0.035)
  box(bowl, metal, 0.208, 0.523, -0.396, 0.129, 0.09, 0.143, 1)
  box(bowl, metal, -0.208, 0.523, -0.396, 0.129, 0.09, 0.143, 1)
  const seat = ring(bowl, porcelain, 0, 0.513, 0.047, 0.323, 0.069)
  seat.rotation.x = Math.PI / 2
  seat.scale.y *= 1.281
  ball(bowl, 0x97bfc8, 0, 0.49, 0.051, 0.283, 0.025, 0.369)
  const fluid = group(scene, x, 0.514, z + 0.039)
  ball(fluid, blue, 0, 0.008, 0, 0.249, 0.011, 0.312)
  for (let j = 0; j < 10; j++) {
    const a = 2.4 * j,
      r = 0.093 + 0.01 * j
    ball(fluid, j % 2 ? 0xc6f8ff : 0x87dae2, r * Math.sin(a), 0.017, r * Math.cos(a), 0.015, 0.005, 0.024)
  }
  kit.pack(fluid)
  const cover = group(scene, x, 0.573, z - 0.373)
  ball(cover, porcelain, 0, 0.006, 0.413, 0.399, 0.051, 0.475)
  ball(cover, 0xe0e8e4, 0, -0.021, 0.417, 0.367, 0.063, 0.441)
  kit.pack(cover)
  const lever = group(scene, x - 0.24, 0.991, z - 0.273)
  box(lever, metal, -0.057, 0, 0, 0.199, 0.056, 0.06, 1)
  kit.pack(lever)
  // Grab bar, working lock and a wall-mounted paper roll.
  const barX = side * 0.986
  for (const h of [-0.33, 0.77]) line(bowl, metal, [barX, 0.898, h], [barX * 0.85, 0.898, h], 0.028)
  line(bowl, metal, [barX * 0.85, 0.898, -0.33], [barX * 0.85, 0.898, 0.77], 0.028)
  box(bowl, ink, -barX, 0.776, 0.551, 0.135, 0.337, 0.363, 1)
  tube(bowl, porcelain, -barX * 0.862, 0.774, 0.535, 0.138, 0.198).rotation.z = Math.PI / 2
  tube(bowl, 0x876044, -barX * 0.862, 0.774, 0.535, 0.055, 0.205).rotation.z = Math.PI / 2
  box(bowl, porcelain, -barX * 0.726, 0.646, 0.535, 0.012, 0.282, 0.194)
  // Stall partitions with a gap at the floor and an indicator above the hinge.
  for (const s of [-1, 1]) {
    box(bowl, tile, s * 1.081, 1.325, 0.482, 0.117, 2.331, 3.162)
    box(bowl, ink, s * 1.081, 2.508, 0.482, 0.121, 0.062, 3.2)
    for (const h of [-0.728, 1.988]) box(bowl, metal, s * 1.081, 0.094, h, 0.121, 0.213, 0.126)
    box(bowl, dark, s * 0.946, 1.317, 2.071, 0.365, 2.414, 0.106)
  }
  box(bowl, ink, 0, 2.536, 2.088, 2.304, 0.095, 0.182)
  const light = ball(bowl, porcelain, side * 0.951, 1.64, 2.142, 0.107, 0.107, 0.037)
  light.position.z += 0.02
  const free = plaque(kit, scene, 'Open', x, 2.786, stallZ + 0.064, 1.92, 0.393, '#133c43', '#7de4c8')
  const busy = plaque(kit, scene, 'Occupied', x, 2.786, stallZ + 0.065, 1.92, 0.393, '#fff5d8', '#ae3542')
  const hinge = group(scene, x + 0.753 * side, 0.185, stallZ + 0.017)
  box(hinge, 0x327073, -0.751 * side, 1.101, 0, 1.496, 2.224, 0.107, 1)
  for (let j = 0; j < 5; j++) box(hinge, dark, -0.749 * side, 0.312 + 0.069 * j, 0.055, 0.736, 0.044, 0.02)
  for (const s of [-1, 1]) {
    box(hinge, metal, -1.286 * side, 1.11, s * 0.082, 0.159, 0.19, 0.074, 1)
    ball(hinge, brass, -1.286 * side, 1.11, s * 0.148, 0.063)
  }
  kit.pack(hinge)
  const indicator = ball(scene, green, x + side * 0.951, 1.64, stallZ + 0.101, 0.072, 0.072, 0.047)
  const inUse = ball(scene, 0xfe5558, x + side * 0.951, 1.64, stallZ + 0.101, 0.072, 0.072, 0.047)
  return (v: Visit | undefined, reduced: boolean) => {
    const st = v?.stall,
      ms = st?.elapsed ?? 0,
      f = st?.flush === undefined ? -1 : ms - st.flush
    const close = st ? smooth((ms - 725) / 338) * (1 - smooth((f - 686) / 393)) : 0
    hinge.rotation.y = -side * 1.49 * (1 - close)
    cover.rotation.x = -1.411 * (0.86 + 0.14 * smooth(ms / 410))
    inUse.visible = busy.visible = !!st
    indicator.visible = free.visible = !st
    lever.rotation.z = 0.72 * Math.sin(Math.PI * clamp(f / 380, 0, 1))
    const swirl = f < 0 ? 0 : smooth(f / 427) * (1 - smooth((f - 560) / 282))
    fluid.rotation.y = reduced ? 0 : smooth(f / 916) * 8.1
    fluid.scale.set(1 - 0.46 * swirl, 1, 1 - 0.46 * swirl)
    fluid.position.y = 0.514 + 0.027 * swirl
  }
}

export class Washroom {
  private stalls: ReturnType<typeof porcelainSet>[] = []
  private flushed = false
  constructor(kit: ModelKit, scene: T.Scene, id: number) {
    const g = group(scene)
    // Only the two cubicles and sink counter project into the rear wall.
    box(g, ink, 0, -0.093, 0.25, 14.2, 0.15, 11.82)
    for (let j = -7; j <= 7; j++)
      for (let k = -6; k <= 6; k++)
        box(g, (j + k) % 2 ? 0xc6dbd7 : 0xbcd0cf, 0.927 * j, -0.026, 0.25 + k * 0.89, 0.919, 0.052, 0.882)
    box(g, 0x25545b, 0, 2.222, -5.36, 14.2, 4.78, 0.171)
    box(g, 0xf4eddf, 0, 4.673, 0.25, 14.17, 0.163, 11.85)
    for (let j = -11; j <= 11; j++)
      for (let k = 0; k < 8; k++) {
        box(
          g,
          k === 4 ? mint : k < 4 ? 0x367478 : 0xeee6d4,
          0.61 * j,
          0.288 + k * 0.575,
          -5.244,
          0.599,
          0.561,
          0.083,
        )
      }
    for (const a of [-1, 1]) {
      box(g, 0xd8e2d6, a * 7, 2.24, 0.25, 0.196, 4.68, 11.67)
      for (let j = -8; j <= 8; j++) {
        box(g, 0x47777e, a * 6.882, 0.611, 0.232 + j * 0.672, 0.08, 1.227, 0.657)
      }
      box(g, ink, a * 6.85, 1.269, 0.239, 0.08, 0.118, 11.617)
      box(g, 0x68908c, a * 4.28, 2.24, 5.927, 5.533, 4.75, 0.142)
      box(g, dark, a * 0.775, 2.248, 5.9, 1.539, 4.68, 0.154)
      box(g, 0x8cb5b4, a * 0.762, 1.787, 5.82, 1.281, 1.69, 0.095, 1)
      box(g, brass, a * 0.151, 1.184, 5.746, 0.076, 0.47, 0.051, 1)
      box(g, metal, a * 2.087, 4.51, -0.533, 0.416, 0.094, 5.456, 1)
      box(g, porcelain, a * 2.087, 4.442, -0.533, 0.318, 0.064, 5.396, 1)
      box(g, porcelain, a * 3.5, 3.606, -2.943, 2.125, 0.072, 0.318, 1)
      box(g, ink, a * stallX, 0.009, -1.516, 1.581, 0.018, 0.91, 1)
      for (let n = -5; n <= 5; n++) box(g, dark, a * stallX + n * 0.122, 0.021, -1.516, 0.036, 0.018, 0.789)
      // Floor arrows point down the two lanes.
      for (let n = 0; n < 3; n++) {
        const x = a * (1.4 + n * 0.685),
          z = 2.44 - n * 0.95
        const arrow = group(g, x, 0.019, z)
        arrow.rotation.y = -a * 0.63
        for (const h of [-1, 1]) box(arrow, tile, h * 0.112, 0, 0, 0.309, 0.012, 0.093).rotation.y = -h * 0.64
      }
      this.stalls.push(porcelainSet(kit, scene, g, a))
    }
    // A coherent central pair of basins, soap dispensers and splashbacks.
    box(g, dark, 0, 1.196, -3.145, 4.211, 2.39, 0.169)
    box(g, 0x2b666c, 0, 0.481, -2.62, 4.327, 0.925, 1.137, 1)
    box(g, porcelain, 0, 0.926, -2.604, 4.44, 0.124, 1.229, 1)
    for (const a of [-1, 1]) {
      mirror(g, a * 1.032, 1.87, -3.015, 1.779, 1.032)
      sink(g, a * 1.032, 0.983, -2.53)
      const x = a * 1.71
      tube(g, 0xffb95d, x, 1.122, -2.612, 0.098, 0.28, 0.79)
      tube(g, ink, x, 1.292, -2.612, 0.041, 0.062)
      box(g, ink, x, 1.33, -2.562, 0.046, 0.029, 0.143)
    }
    sign(kit, scene, 'Wash hands', 0, 0.63, -2.034, 2.58, 0.419)
    plaque(
      kit,
      scene,
      'Public toilets',
      0,
      3.421,
      -4.996,
      4.424,
      0.853,
      '#ffdc73',
      '#173946',
      0,
      place(id).name,
    )
    sign(kit, scene, 'Exit', 0, 3.27, 5.726, 1.711, 0.437, Math.PI)
    // Wall-mounted mirror and lockers. Matching positions on the server.
    const mirrorWall = group(g, 5.902, 0, -0.75)
    mirrorWall.rotation.y = -Math.PI / 2
    box(mirrorWall, dark, 0, 1.27, 0, 3.736, 2.57, 0.627)
    mirror(mirrorWall, 0, 1.611, 0.358, 3.1, 1.351)
    sign(kit, scene, 'Mirror', 5.321, 2.706, -0.75, 2.395, 0.51, -Math.PI / 2)
    const lockers = group(g, -5.891, 0, 0)
    lockers.rotation.y = Math.PI / 2
    for (let j = -2; j <= 2; j++) {
      box(lockers, dark, j * 0.714, 1.08, 0, 0.703, 2.161, 1.021)
      for (let s = 0; s < 2; s++) {
        box(lockers, j % 2 ? 0x559f98 : 0x508786, j * 0.714, 0.556 + s * 1.046, 0.545, 0.669, 0.99, 0.057, 1)
        box(lockers, brass, j * 0.714 + 0.193, 0.532 + s * 1.046, 0.601, 0.06, 0.128, 0.076, 1)
        for (let k = 0; k < 3; k++)
          box(lockers, ink, j * 0.714, 0.801 + s * 1.046 + k * 0.062, 0.583, 0.358, 0.024, 0.026)
      }
    }
    sign(kit, scene, 'Lost and found', -5.296, 2.496, 0, 3.616, 0.548, Math.PI / 2)
    kit.pack(g)
  }
  update(cam: T.PerspectiveCamera, v: Visit, all: Record<number, Visit>, reduced: boolean) {
    for (let j = 0; j < 2; j++)
      this.stalls[j](
        Object.values(all).find((a) => a.place === v.place && a.stall?.side === (j ? 1 : -1)),
        reduced,
      )
    const st = v.stall
    if (!st) {
      this.flushed = false
      return
    }
    const f = st.flush === undefined ? -1 : st.elapsed - st.flush
    if (f >= 0 && !this.flushed) {
      this.flushed = true
      if (f < 330) sound('splash')
    }
    const approach = smooth(st.elapsed / 806) * (1 - smooth((f - 860) / (flushTime - 860)))
    const inside = reduced ? (st.elapsed < 140 || f > 1480 ? 0 : 1) : approach
    cam.position.x = v.x + (stallX * st.side - v.x) * inside
    cam.position.z = v.z + (-3.02 - v.z) * inside
    cam.position.y = 1.62 - 0.176 * inside
    cam.rotation.x += (-0.56 - cam.rotation.x) * inside
    cam.rotation.y = angle(cam.rotation.y) * (1 - inside)
  }
}
