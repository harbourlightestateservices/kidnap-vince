import * as T from 'three'
import { clamp, pi, type World } from '../shared/sim'
import {
  beamLength,
  breaker,
  cabinets,
  cellDoor,
  contact,
  halfCone,
  jailTurn,
  keyRacks,
  visitorLine,
  type Jailer,
} from '../shared/jail'
import { prefs } from './audio'
import { box, ball, group, ring, tube, pools } from './art'
import { plate, finish, metal, cream, amber, glass } from './town'
import { StreetPerson } from './street-people'
import { deliveryFixtures, pickupFrontage } from './jail-delivery'

const teal = 0x317578,
  navy = 0x21374a,
  mint = 0x83ffda,
  orange = 0xff7740
function roadside(scene: T.Scene) {
  const root = group(scene),
    g = group(root)
  box(g, 0x51616c, 0, 0.18, -1.85, 8, 0.22, 4)
  box(g, navy, 0, 1.8, -3, 7.65, 3.4, 1.35)
  box(g, teal, 0, 3.67, -3, 8, 0.3, 2.35)
  for (const sign of [-1, 1]) {
    box(g, 0x7ea6ac, sign * 2.51, 1.93, -2.25, 1.8, 1.34, 0.12)
    for (let x = -0.9; x <= 0.91; x += 0.3) box(g, metal, sign * 2.51 + x, 1.93, -2.16, 0.055, 1.42, 0.08)
    tube(g, metal, sign * 1.78, 1.05, -0.26, 0.085, 1.68)
    ball(g, sign < 0 ? orange : mint, sign * 1.78, 1.91, -0.26, 0.125)
    box(g, glass, sign * 0.68, 1.51, -2.16, 1.28, 2.51, 0.19)
    box(g, cream, sign * 0.18, 1.46, -2.04, 0.06, 0.4, 0.1)
  }
  for (let n = -5; n <= 5; n++) box(g, n % 2 ? orange : cream, n * 0.31, 1.22, -0.25, 0.31, 0.23, 0.11)
  finish(g)
  plate(root, 'DISTRICT JAIL', 0, 3.15, -2.1, 4.25, 0.58, 0, '#173249', '#a7ffdc')
  const sign = group(root, -2.81, 0, -0.63)
  sign.rotation.y = -1.08
  tube(sign, metal, 0, 1.85, 0, 0.08, 3.7)
  plate(sign, '←  JAIL', 0, 3.36, 0.1, 3.55, 1.07, 0, '#ffb545', '#122536')
  return root
}

function bars(parent: T.Group, x: number, z: number, width: number, yaw = 0) {
  const g = group(parent, x, 0, z)
  g.rotation.y = yaw
  for (let k = 0; k <= Math.round(width * 5); k++) tube(g, metal, -width / 2 + k / 5, 1.77, 0, 0.038, 3.49)
  for (const y of [0.21, 1.1, 2.64, 3.49]) box(g, metal, 0, y, 0, width, 0.089, 0.101)
}

// Every stand has a matching floor mark, station label and moving component.
// Keep the steelwork and paint in one batch. Signs need their own textures.
function fittings(root: T.Group, g: T.Group) {
  const blue = 0x51768a,
    yellow = 0xffc357,
    graphite = 0x243a4c
  for (const [x, z, width, tint] of [
    [8, -135.35, 2.8, orange],
    [16, -135.35, 3.6, mint],
    ...keyRacks.map((q) => [q.x, -146.82, 2.08, yellow]),
    [16, -146.82, 2.4, 0x8dcdff],
    [23, -143.48, 2.8, yellow],
  ]) {
    box(g, graphite, x, 0.009, z, width, 0.012, 1.54)
    for (const d of [-1, 1]) {
      box(g, tint, x, 0.019, z + d * 0.72, width - 0.1, 0.01, 0.05)
      box(g, tint, x + d * (width / 2 - 0.055), 0.019, z, 0.05, 0.01, 1.44)
    }
    for (let j = -2; j <= 2; j++) box(g, tint, x + j * 0.28, 0.019, z, 0.13, 0.012, 0.59).rotation.y = -0.54
  }
  // Paint runs around the outside aisles and stops at each station.
  for (const d of [-1, 1]) {
    box(g, graphite, 16 + d * 8.65, 0.011, -141, 0.28, 0.016, 13.9)
    box(g, cream, 16 + d * 8.65, 0.02, -141, 0.045, 0.012, 13.9)
    box(g, graphite, 16, 0.01, -141 + d * 6.68, 17.6, 0.015, 0.21)
    for (let k = 0; k < 6; k++) {
      box(g, blue, 16 + d * 9.93, 1.13, -135.3 - 2.18 * k, 0.16, 0.13, 2.13)
      box(g, metal, 16 + d * 9.8, 1.1, -135.3 - 2.18 * k, 0.16, 0.15, 0.05)
    }
    tube(g, cream, 16 + d * 9.72, 1.14, -141, 0.047, 13.78).rotation.x = pi / 2
    for (const z of [-143.5, -138.5]) {
      const alarm = group(g, 16 + d * 9.8, 2.39, z)
      alarm.rotation.y = (-d * pi) / 2
      box(alarm, graphite, 0, 0, 0, 0.9, 0.58, 0.19)
      box(alarm, orange, 0, 0, 0.09, 0.79, 0.46, 0.03)
      for (let k = -2; k < 3; k++) box(alarm, metal, 0, k * 0.073, 0.112, 0.64, 0.026, 0.014)
      tube(alarm, metal, 0, 0.83, 0, 0.041, 1.16)
    }
  }
  for (const [k, c] of cabinets.entries()) {
    for (const d of [-1, 1]) {
      const z = c.z + d * (c.d / 2 + 0.07)
      for (let n = -1; n <= 1; n++) {
        const x = c.x + (n * c.w) / 3
        box(g, graphite, x, 1.478, z, 0.173, 0.034, 0.026)
        box(g, k === 0 ? orange : k === 1 ? yellow : mint, x + 0.18, 1.48, z, 0.052, 0.11, 0.026)
      }
    }
    box(g, metal, c.x, 2.06, c.z, c.w + 0.085, 0.065, c.d + 0.09)
    for (let k = 0; k < 2; k++) {
      const x = c.x + c.w * (k - 0.5) * 0.29,
        h = 0.24 + 0.055 * k
      box(g, 0x927e66, x, 2.09 + h / 2, c.z, 0.56, h, 0.69)
      box(g, cream, x, 2.112 + h, c.z, 0.59, 0.055, 0.71)
      for (const d of [-1, 1]) box(g, graphite, x, 2.09 + h / 2, c.z + d * 0.345, 0.18, 0.038, 0.015)
    }
  }
  // Radio handpiece, coiled cord, call button and wall conduit.
  tube(g, metal, 8, 2.84, -134.16, 0.053, 1.6)
  box(g, metal, 8.32, 1.39, -134.36, 0.09, 0.57, 0.12)
  for (const y of [1.13, 1.65]) box(g, graphite, 8.32, y, -134.39, 0.18, 0.17, 0.18)
  for (let k = 0; k < 12; k++) ring(g, metal, 8.32, 1 - k * 0.044, -134.37, 0.052, 0.014).rotation.x = 1.22
  for (const x of [7.64, 8.36])
    for (const y of [0.86, 2]) tube(g, cream, x, y, -134.32, 0.027, 0.028).rotation.x = pi / 2
  const button = tube(root, mint, 8, 1.18, -134.394, 0.159, 0.057)
  button.rotation.x = pi / 2
  box(g, graphite, 16, 1.45, -147.78, 1.55, 1.89, 0.31)
  box(g, blue, 16, 1.45, -147.6, 1.39, 1.73, 0.06)
  box(g, metal, 16, 1.5, -147.55, 0.63, 0.97, 0.087)
  for (const d of [-1, 1]) {
    tube(g, metal, 16 + d * 0.36, 2.93, -147.75, 0.066, 1.48)
    for (let k = -1; k < 2; k++)
      box(g, k === 1 ? orange : cream, 16 + d * 0.53, 1.47 + k * 0.26, -147.53, 0.11, 0.08, 0.16)
  }
  const lever = group(root, breaker.x, 1.46, -147.48)
  for (const d of [-1, 1]) box(lever, cream, d * 0.17, 0, 0.19, 0.06, 0.067, 0.42)
  tube(lever, yellow, 0, 0, 0.39, 0.09, 0.58).rotation.z = pi / 2
  finish(lever, false)
  plate(root, 'LIGHTS   /   8 s', 16, 2.65, -147.59, 2.34, 0.41, 0, '#19344a', '#bceaff')
  // Cells have a conspicuous orange pipe that captive players can rattle.
  tube(g, orange, 24.85, 1.7, -147.81, 0.096, 3.46)
  tube(g, orange, 22.47, 2.31, -147.84, 0.081, 5.1).rotation.z = pi / 2
  for (const y of [0.69, 1.21, 2.1, 2.51, 3.06]) tube(g, graphite, 24.85, y, -147.81, 0.139, 0.099)
  for (let k = 0; k < 5; k++) {
    const x = 21 + k * 0.96
    box(g, 0x694738, x, 0.511, -147.31, 0.93, 0.07, 0.59)
    for (const z of [-147.07, -147.58]) box(g, cream, x, 0.55, z, 0.077, 0.025, 0.048)
  }
  plate(root, 'C', 22.2, 1.92, -147.84, 1.23, 1.21, 0, '#24485e', '#ffd479')
  plate(root, 'HOLDING', 23.68, 1.92, -147.84, 1.54, 0.39, 0, '#24485e', '#ffd479')
  plate(root, '01    DISPATCH    ›', 6.27, 1.45, -138.8, 2.9, 0.43, pi / 2, '#ff9949', '#132b40')
  plate(root, '‹    KEY CONTROL', 6.27, 1.45, -143.65, 2.9, 0.43, pi / 2, '#19344a', '#ffe5a0')
  plate(root, '‹    EXIT', 25.73, 1.45, -136.92, 2.41, 0.43, -pi / 2, '#17534c', '#baffdf')
  plate(root, 'BLOCK    C    ›', 25.73, 1.45, -143.5, 2.9, 0.43, -pi / 2, '#f2b957', '#152b40')
  // Layered duty board, roster, hanging key checklist, analog clock.
  box(g, graphite, 11.6, 1.87, -134.09, 3.16, 1.9, 0.17)
  box(g, 0x996e4d, 11.6, 1.87, -134.2, 3.01, 1.78, 0.055)
  for (let k = 0; k < 4; k++) {
    const o = group(g, 10.62 + k * 0.65, 1.72 + (k % 2) * 0.09, -134.27)
    o.rotation.z = (k - 1.5) * 0.072
    box(o, k === 1 ? 0xebe389 : cream, 0, 0, 0, 0.54, 0.89, 0.03)
    for (let n = 0; n < 6; n++)
      box(o, graphite, 0.015, -0.31 + n * 0.11, -0.021, 0.38 - (n % 3) * 0.041, 0.02, 0.01)
    ball(o, k % 2 ? orange : blue, 0, 0.375, -0.03, 0.036)
  }
  plate(root, 'NIGHT SHIFT    /    C', 11.6, 2.56, -134.28, 2.89, 0.36, pi, '#19344a', '#fff1c9')
  tube(g, graphite, 19.75, 2.47, -134.14, 0.596, 0.18).rotation.x = pi / 2
  tube(g, cream, 19.75, 2.47, -134.26, 0.529, 0.083).rotation.x = pi / 2
  const clock = group(root, 19.75, 2.47, -134.34)
  box(clock, orange, 0, 0.19, 0, 0.035, 0.43, 0.034)
  for (let k = 0; k < 12; k++) {
    const hand = group(g, 19.75, 2.47, -134.31)
    hand.rotation.z = (k * pi) / 6
    box(hand, graphite, 0, 0.425, 0, 0.04, 0.101, 0.017)
    if (k === 3 || k === 11) box(hand, metal, 0, 0.153, 0, 0.044, 0.306, 0.022)
  }
  return { lever, button, clock }
}

function buildBlock(scene: T.Scene) {
  const root = group(scene, 0, 0.14),
    g = group(root),
    lights = group(root),
    backup = group(root)
  // Two-tone concrete, floor tile joints, conduit and fluorescent strips.
  box(g, 0x899aa2, 16, -0.074, -141, 20, 0.14, 14)
  for (let i = 0; i < 20; i++) box(g, 0x617887, 6 + i, 0.003, -141, 0.015, 0.008, 14)
  for (let i = 0; i < 14; i++) box(g, 0x757f88, 16, 0.003, -134 - i, 20, 0.008, 0.015)
  box(g, 0x394550, 16, 3.9, -141, 20.5, 0.3, 14.5)
  for (const d of [-1, 1]) {
    for (const [y, h, col] of [
      [1.85, 3.82, 0xb4c6be],
      [0.82, 1.64, teal],
      [1.67, 0.09, amber],
      [0.08, 0.16, navy],
    ]) {
      box(g, col, 16, y, -141 + d * 7.08, 20.1, h, h > 3 ? 0.18 : 0.21)
      box(g, col, 16 + d * 10.08, y, -141, h > 3 ? 0.18 : 0.21, h, 14.1)
    }
    for (const y of [3.42, 3.62]) tube(g, metal, 16 + d * 9.79, y, -141, 0.069, 14).rotation.x = pi / 2
    for (const z of [-146, -141, -136]) {
      if (d === 1 && z === -141) continue
      box(g, navy, 16 + d * 9.93, 2.54, z, 0.145, 1.26, 3.16)
      box(g, 0x6387a1, 16 + d * 9.83, 2.54, z, 0.081, 1.06, 2.96)
      for (let m = 0; m < 6; m++) {
        const h = 0.18 + ((m * 13 + z + 150) % 4) * 0.116,
          zz = z - 1.23 + m * 0.49
        box(g, 0x405c78, 16 + d * 9.78, 2.01 + h / 2, zz, 0.033, h, 0.47)
        for (let n = 0; n < 2; n++)
          if (n * 0.12 < h - 0.116)
            box(g, (m + n) % 2 ? 0xffce73 : 0x7ebadd, 16 + d * 9.755, 2.08 + n * 0.13, zz, 0.025, 0.052, 0.12)
      }
      for (let l = -1.44; l <= 1.5; l += 0.32) box(g, metal, 16 + d * 9.73, 2.54, z + l, 0.06, 1.15, 0.044)
    }
  }
  for (const x of [8.5, 13.5, 18.5, 23.5]) {
    for (const z of [-144, -137.5]) {
      box(g, metal, x, 3.61, z, 2.44, 0.2, 0.56)
      box(backup, orange, x, 3.51, z, 0.82, 0.095, 0.279)
      for (const d of [-1, 1]) box(lights, 0xe1fff7, x, 3.493, z + 0.14 * d, 2.34, 0.054, 0.097)
    }
  }
  // Metal archive stacks provide full-height cover on both sides.
  for (const { x, z, w, d } of cabinets) {
    box(g, navy, x, 1.02, z, w, 2.04, d)
    for (const sign of [-1, 1]) {
      const face = z + (sign * d) / 2
      for (let k = -1; k <= 1; k++) {
        const cx = x + (k * w) / 3
        box(g, 0x536d7e, cx, 1.04, face, w / 3 - 0.045, 1.94, 0.05)
        for (const y of [1.75, 1.81, 1.87]) box(g, metal, cx, y, face + 0.03 * sign, w * 0.2, 0.025, 0.04)
        box(g, cream, cx, 1.48, face + 0.03 * sign, 0.27, 0.115, 0.04)
        box(g, metal, cx - 0.21, 0.93, face + 0.046 * sign, 0.056, 0.261, 0.076)
      }
    }
  }
  bars(g, 21, cellDoor.z, 2)
  bars(g, 25, cellDoor.z, 2)
  bars(g, 20, -146.23, 3.4, pi / 2)
  box(g, navy, 23, 3.48, -144.5, 6, 0.66, 0.33)
  box(g, 0x856545, 23, 0.42, -147.35, 5.5, 0.14, 0.66)
  for (const x of [20.55, 25.45]) box(g, metal, x, 0.2, -147.35, 0.12, 0.4, 0.58)
  for (const rack of keyRacks) {
    box(g, navy, rack.x, 1.44, -147.8, 1.63, 1.97, 0.3)
    box(g, 0x668192, rack.x, 1.45, -147.64, 1.47, 1.65, 0.057)
    for (const dx of [-0.54, -0.27, 0, 0.27, 0.54])
      for (const y of [0.9, 1.51, 2]) box(g, cream, rack.x + dx, y, -147.57, 0.056, 0.09, 0.09)
  }
  box(g, navy, 8, 1.43, -134.13, 1.12, 1.48, 0.21)
  box(g, orange, 8, 1.43, -134.26, 1, 1.34, 0.088)
  for (let i = 0; i < 5; i++) box(g, navy, 8, 1.59 + i * 0.07, -134.31, 0.67, 0.034, 0.03)
  tube(g, cream, 8, 1.18, -134.33, 0.199, 0.11).rotation.x = pi / 2
  for (const d of [-1, 1]) {
    box(g, navy, 16 + d * 0.77, 1.43, -134.1, 1.55, 2.86, 0.17)
    box(g, teal, 16 + d * 0.77, 1.41, -134.23, 1.44, 2.75, 0.14)
    box(g, 0x93b9c3, 16 + d * 0.77, 2, -134.32, 0.85, 0.81, 0.06)
    box(g, cream, 16 + d * 0.77, 1.2, -134.42, 1.18, 0.09, 0.15)
  }
  const fittingsSet = fittings(root, g)
  box(g, mint, 16, 0.027, visitorLine, 19.4, 0.012, 0.07)
  plate(root, 'VISITORS', 12.05, 0.037, visitorLine + 0.5, 2.32, .52, 0, '#155b57', '#d1fff6').rotation.x = -pi/2
  plate(root, 'VISITORS', 19.1, 0.037, visitorLine + 0.5, 2.32, .52, 0, '#155b57', '#d1fff6').rotation.x = -pi/2
  const delivery = deliveryFixtures(root, g)
  finish(g, false)
  finish(lights, false)
  finish(backup, false)
  const shell = (g.children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>).material
  const lamps = (lights.children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>).material
  lamps.emissive.setHex(0xbceeff)
  const emergency = (backup.children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>).material
  emergency.emissive.setHex(0xf98342)
  pools(
    lights,
    0xc6f6ff,
    0.39,
    [8.5, 13.5, 18.5, 23.5].flatMap((x) => [-144, -137.5].map((z) => [x, 0.028, z, 3.35, 3.01])),
  )
  pools(
    backup,
    orange,
    0.57,
    [8.5, 13.5, 18.5, 23.5].flatMap((x) => [-144, -137.5].map((z) => [x, 0.028, z, 2.57, 2.33])),
  )
  pools(
    root,
    0x172434,
    0.65,
    cabinets.map((c) => [c.x, 0.018, c.z, c.w * 0.74, c.d * 1.14]),
  )
  pools(root, 0x9fffe2, 0.55, [
    [8, 0.019, -134.61, 1.76, 1.65],
    [16, 0.019, -134.61, 2.09, 1.65],
  ])
  plate(root, 'C  /  HOLDING', 23, 3.47, -144.32, 5.84, 0.52, 0, '#183245', '#ffbc4c')
  plate(root, 'EXIT', 16, 3.11, -134.19, 2.1, 0.49, pi, '#186053', '#bcffe3')
  for (const side of [-1,1])
    plate(root, 'PUSH', 16+side*.227, 1.51, -134.394, .345, .149, pi, '#17384a', '#bbffe4', 192)
  plate(root, 'INTERCOM', 8, 2.42, -134.26, 2.36, 0.43, pi, '#f9a24a', '#152936')
  plate(root, 'INTERCOM', 8, 2.96, -134.97, 1.82, 0.41, pi / 2, '#f9a24a', '#152937')
  keyRacks.forEach((q, i) => plate(root, 'RACK   /   ' + 'ABC'[i], q.x, 2.7, -147.59, 2, 0.43))
  const key = group(root)
  ring(key, amber, 0, 0.14, 0, 0.136, 0.04)
  box(key, amber, 0, -0.2, 0, 0.068, 0.46, 0.086)
  for (const dy of [-0.3, -0.415]) box(key, amber, 0.059, dy, 0, 0.17, 0.061, 0.08)
  plate(key, 'CELL', 0.325, 0.14, 0, 0.35, 0.14, 0, '#ffc44e', '#152937')
  const slider = group(root, cellDoor.x, 0, cellDoor.z + 0.08)
  bars(slider, 0, 0, 2)
  box(slider, amber, -0.84, 1.14, 0.063, 0.31, 0.38, 0.115)
  box(slider, navy, -0.84, 1.14, 0.13, 0.047, 0.1, 0.02)
  finish(slider, false)
  const lock = ring(root, amber, 0, 0, 0, 0.347, 0.042)
  const status = box(root, mint, 8, 2.108, -134.35, 0.671, 0.062, 0.062)
  const openLight = box(root, mint, 23, 3.096, -144.26, 1.85, 0.078, 0.092)
  return {
    ...fittingsSet,
    delivery,
    lights,
    backup,
    shell,
    lock,
    status,
    openLight,
    root,
    key,
    slider,
    guards: [0, 1].map((i) => guard(root, i)),
  }
}

// Sample the actual clipped beam; a cone drawn through cover would mislead runners.
const segments = 48
function guard(root: T.Group, id: number) {
  const actor = new StreetPerson('officer', id)
  root.add(actor.root)
  const shape = new T.BufferGeometry()
  const points = new T.BufferAttribute(new Float32Array((segments + 2) * 3), 3)
  shape.setAttribute('position', points)
  shape.setIndex(Array.from({ length: segments }, (_, i) => [0, i + 1, i + 2]).flat())
  const beam = new T.Mesh(
    shape,
    new T.MeshBasicMaterial({
      color: orange,
      opacity: 0.44,
      transparent: true,
      side: T.DoubleSide,
      forceSinglePass: true,
      depthWrite: false,
    }),
  )
  beam.frustumCulled = false
  root.add(beam)
  const circle = new T.Mesh(
    new T.RingGeometry(contact - 0.07, contact, 36),
    new T.MeshBasicMaterial({ color: 0xec493b, opacity: 0.87, transparent: true, depthWrite: false }),
  )
  circle.rotation.x = -pi / 2
  root.add(circle)
  let stride = 0,
    previous = 0,
    phase = 0
  return (g: Jailer, t: number, diverted: boolean) => {
    actor.root.position.set(g.x, 0, g.z)
    actor.root.rotation.y = pi - g.yaw
    circle.position.set(g.x, 0.041, g.z)
    const elapsed = clamp(t - previous, 0, 100)
    previous = t
    stride += ((g.moving ? 0.68 : 0) - stride) * Math.min(1, elapsed / 110)
    phase += elapsed * (diverted ? 0.0095 : 0.007) * stride
    const answering = diverted && !g.moving ? 1 : 0
    actor.pose(phase + id, stride, answering, 0.09 * Math.sin(t * 0.003 + id), answering)
    beam.material.color.setHex(diverted ? 0xffb44e : 0xff523a)
    beam.position.set(g.x, 0.029, g.z)
    for (let i = 0; i <= segments; i++) {
      const a = g.yaw + halfCone * ((2 * i) / segments - 1),
        d = beamLength(g, a)
      points.setXYZ(i + 1, d * Math.sin(a), 0, -d * Math.cos(a))
    }
    points.needsUpdate = true
  }
}

export class JailView {
  private frontage: T.Group
  private block?: ReturnType<typeof buildBlock>
  private bay?: T.Group
  constructor(private scene: T.Scene) {
    this.frontage = roadside(scene)
  }
  update(w: World, now: number, actors?: T.Group[]) {
    const j = w.jail,
      at = jailTurn(w)
    if (w.city && !this.bay) this.bay = pickupFrontage(this.frontage)
    if (this.bay) this.bay.visible = !!w.city
    this.frontage.visible = !j
    this.frontage.position.set(at.x, 0, at.z - 6.48)
    if (this.block) this.block.root.visible = !!j
    if (!j) return
    const block = (this.block ??= buildBlock(this.scene))
    block.delivery(w, j, now, actors, prefs.motion)
    const time = prefs.motion ? 0 : now - j.started
    const dark = j.darkUntil > now
    block.shell.color.setHex(dark ? 0x7895b9 : 0xffffff)
    block.lights.visible = !dark
    block.backup.visible = dark
    block.lever.rotation.x = j.darkUntil ? 0.88 : -0.88
    block.button.position.z = j.radioUntil ? -134.356 : -134.394
    block.status.visible = !j.rearm
    block.openLight.visible = j.opened
    block.clock.rotation.z = (time * 0.001 * pi) / 30
    block.key.visible = j.carrier < 0
    block.key.position.set(
      j.key.x,
      (j.dropped ? 0.61 : 1.55) + Math.sin(time * 0.0035) * 0.044,
      j.key.z + (j.dropped ? 0 : 0.16),
    )
    block.key.rotation.y = j.dropped ? time * 0.002 : Math.sin(time * 0.0025) * 0.29
    block.lock.visible = block.key.visible && j.dropped
    block.lock.position.copy(block.key.position)
    block.lock.position.y -= 0.045
    block.lock.rotation.y = block.key.rotation.y
    const slide = j.opened ? (prefs.motion ? 1 : T.MathUtils.smoothstep(now - j.openedAt, 0, 470)) : 0
    block.slider.position.x = cellDoor.x + 2 * slide
    block.guards.forEach((move, i) => move(j.guards[i], now - j.started, !!j.radioUntil))
  }
}
