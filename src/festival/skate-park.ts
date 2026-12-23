import { skateClub } from './skate-club'
import * as T from 'three'
import { box, ball, line, tube, group } from '../art'
import { spots } from '../../shared/festival/skate-line'
import {
  dropInHeight,
  plazaWalls,
  sidePipes,
  extraPipes,
  sideStairs,
  streetBoxes,
  groundAt,
} from '../../shared/festival/park-layout'
import { sample } from '../../shared/festival/sports-rules'
import {
  sky,
  card,
  sign,
  pack,
  teal,
  navy,
  ink,
  white,
  mint,
  gold,
  coral,
  metal,
  orange,
  pi,
  type Arena,
} from './sports-art'
import { lamp, fence } from './sports-shore'
import { obstacle, block, rail, halfPipe, stairs, slab } from './skate-obstacles'

const slate = 0x536176,
  lilac = 0x69549c,
  pink = 0xef486c,
  slabBlue = 0x86a1ad
const palette = [teal, coral, gold, lilac, navy]

function mural(
  scene: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  angle: number,
  title: string,
  id: number,
) {
  const wall = card(
    scene,
    x,
    y,
    z,
    w,
    h,
    (c, a, b) => {
      const colors = ['#132e4b', '#f69733', '#f45763', '#1da59d', '#26364a', '#8366c3']
      c.fillStyle = colors[id % 6]
      c.fillRect(0, 0, a, b)
      for (let j = 0; j < 21; j++) {
        c.fillStyle = colors[(id + j + 1) % 6]
        c.beginPath()
        c.moveTo(a * 0.301, b * 0.551)
        c.lineTo(a * 0.301 + a * Math.sin(j * 0.314), b * 0.55 + a * Math.cos(j * 0.314))
        c.lineTo(a * 0.301 + a * Math.sin(j * 0.314 + 0.154), b * 0.55 + a * Math.cos(j * 0.314 + 0.154))
        c.fill()
      }
      c.lineJoin = 'round'
      c.lineWidth = b * 0.09
      c.strokeStyle = '#152840'
      c.fillStyle = '#fff2c6'
      c.font = 'italic 900 ' + Math.floor(b * 0.89) + 'px "Barlow Condensed", sans-serif'
      c.textBaseline = 'middle'
      c.textAlign = 'center'
      c.strokeText(title, a * 0.5, b * 0.51, a * 0.91)
      c.fillText(title, a * 0.5, b * 0.51, a * 0.91)
      c.fillStyle = '#fff4df'
      for (const s of [0.08, 0.92])
        for (let k = 0; k < 17; k++) c.fillRect(a * s + k * 3 - 24, b * (0.16 + 0.74 * sample(55, k)), 4, 4)
    },
    768,
  )
  wall.rotation.y = angle
  return wall
}
function warehouse(g: T.Group, x: number, z: number, yaw: number, w: number, col: number) {
  const a = group(g, x, 0, z)
  a.rotation.y = yaw
  box(a, slate, 0, 2.4, 0, w, 4.8, 3.2)
  for (let i = 0; i < 32; i++) box(a, col, ((i + 0.5) / 32 - 0.5) * w, 2.36, 1.61, w / 34, 4.68, 0.07)
  box(a, ink, 0, 4.79, 0, w + 0.21, 0.3, 3.72)
  for (const s of [-1, 1]) box(a, metal, s * (w / 2 - 0.091), 2.31, 1.642, 0.207, 4.72, 0.14)
  return a
}
function crane(g: T.Group, x: number, z: number, angle: number) {
  const o = group(g, x, 0, z)
  o.rotation.y = angle
  for (const s of [-1, 1]) {
    line(o, orange, [s * 2.71, 0, 0], [s * 0.693, 14, 0], 0.42)
    line(o, navy, [s * 2.71, 0, 0], [-s * 1.48, 8, 0], 0.179)
  }
  box(o, gold, 1.15, 12.8, 0, 18.3, 0.57, 1.03)
  box(o, navy, -6.3, 13.14, 0, 3.572, 1.649, 2.43)
  box(o, white, 1.57, 11.74, 0, 2.03, 2.13, 1.878)
  box(o, navy, 1.58, 12.067, 0, 2.084, 0.906, 1.998)
  box(o, orange, 0, 16.1, 0, 0.653, 6.16, 0.784)
  line(o, ink, [0, 19, 0], [10, 13.1, 0], 0.078)
  line(o, ink, [0, 19, 0], [-6, 13.1, 0], 0.078)
  tube(o, navy, 8.68, 10, 0, 0.041, 5.387)
  box(o, gold, 8.68, 7.32, 0, 0.468, 0.619, 0.588)
}
function palm(parent: T.Group, x: number, z: number, height: number) {
  const g = group(parent, x, 0, z)
  g.rotation.z = 0.06 * Math.cos(x)
  tube(g, 0x90553a, 0, height / 2, 0, 0.209, height, 0.72)
  for (let i = 0; i < 7; i++) {
    const frond = group(g, 0, height, 0)
    frond.rotation.y = i * 2.399
    const c = i % 2 ? 0x278a6f : 0x47af74
    ball(frond, c, 0.743, 0.36, 0, 1.176, 0.159, 0.452).rotation.z = 0.317
    ball(frond, c, 1.877, 0.31, 0, 0.804, 0.134, 0.301).rotation.z = -0.633
  }
}
function plaza(stage: Arena) {
  const g = group(stage.scene)
  box(g, 0x225372, 0, -0.86, 0, 198, 0.77, 197)
  box(g, slabBlue, 0, -0.21, -1, 89, 0.399, 129)
  for (let j = 0; j < 21; j++) box(g, 0x728b9b, 0, -0.008, 60 - 6 * j, 89, 0.011, 0.026)
  for (let j = 0; j < 14; j++) box(g, 0x788da0, -42 + 6 * j, -0.008, -1, 0.031, 0.012, 129)
  for (const s of [-1, 1]) {
    const a = group(g, s * 44, 0, -1)
    a.rotation.y = pi / 2
    fence(a, 0, 0, 127, 1.31)
    fence(g, 0, -1 + 64 * s, 88, 1.31)
    for (let i = 0; i < 6; i++) {
      lamp(g, s * 38.7, 51 - i * 21, 8.5)
      palm(g, s * 42, 47 - i * 19, 6.4 + 1.5 * Math.cos(i))
    }
    for (let i = 0; i < 10; i++) {
      const h = 3 + sample(31 + s, i) * 13
      const x = (i - 4.5) * 13.14,
        z = s * (79 + sample(121 + s, i) * 6)
      box(g, i % 2 ? 0x596384 : 0x8a7387, x, h / 2, z, 10.3, h, 6.52)
      box(g, 0x484c6b, x, h, z, 10.48, 0.551, 6.94)
      for (let k = 0; k < 3; k++)
        box(g, 0x364773, x - 1.5 + k * 1.6, h * 0.75, z - s * 3.315, 0.78, h * 0.312, 0.13)
    }
    crane(g, s * 49, -26, s * 0.47)
    crane(g, s * 21, 69, -s * 0.732)
  }
  crane(g, -14, -68, 0.183)
  for (const [i, [x, z, angle, w, label]] of plazaWalls.entries()) {
    const warehouseBody = warehouse(g, x, z, angle, w, palette[i % 5])
    const reverse = group(warehouseBody)
    reverse.rotation.y = pi
    for (let j = 0; j < 4; j++) {
      const u = (j - 1.5) * w * 0.216
      box(reverse, palette[(i + 2) % 5], u, 2.044, 1.62, w * 0.212, 3.745, 0.133)
      box(reverse, ink, u, 2.938, 1.727, w * 0.167, 1.222, 0.091)
      for (let f = 0; f < 3; f++)
        box(
          reverse,
          j === i % 4 ? 0xffd291 : 0x497c8c,
          u + (f - 1) * w * 0.051,
          2.936,
          1.785,
          w * 0.045,
          1.045,
          0.054,
        )
      for (let f = 0; f < 5; f++) box(reverse, navy, u, 0.511 + 0.312 * f, 1.722, w * 0.172, 0.046, 0.108)
    }
    mural(
      stage.scene,
      x + Math.sin(angle) * 1.712,
      2.49,
      z + Math.cos(angle) * 1.712,
      w - 0.72,
      3.781,
      angle,
      label,
      i,
    )
  }
  // Quarter pipes on the sides, street ledges and matching handrails.
  for (const [i, { x, z, yaw, height: h }] of sidePipes.entries()) {
    const pipe = group(g, x, 0, z)
    pipe.rotation.y = yaw
    const y = (v: number) => h * (1 - Math.cos(((v + 4) * pi) / 8))
    slab(pipe, 9.5, -4, 0, y, i % 2 ? teal : lilac, 14)
    block(pipe, 0, 0, 1.71, h, 9.7, coral)
    line(pipe, white, [-4.721, h + 0.031, 0], [4.721, h + 0.031, 0], 0.078)
    for (const j of [-1, 1]) box(pipe, gold, 4.61 * j, h, 0.007, 0.18, 0.28, 0.414)
  }
  for (const [x, z, yaw, height, width, scale] of extraPipes) {
    const pipe = group(g, x, 0, z)
    pipe.rotation.y = yaw
    pipe.scale.z = scale
    halfPipe(pipe, { ...spots[6], height }, width)
  }
  const steps = group(g, sideStairs.x, 0, sideStairs.z)
  steps.rotation.y = sideStairs.yaw
  stairs(steps, sideStairs)
  for (const [i, [x, z]] of streetBoxes.entries()) {
    const o = group(g, x, 0, z)
    o.rotation.y = Math.sin(i) * 0.54
    block(o, 0, -2.98, 2.98, i % 2 ? 0.46 : 0.73, 1.58, palette[i % 5])
    rail(o, 1.49, -2.671, 2.671, 0.507, 0.507, 0.507, ink)
  }
  pack(g)
}
function start(stage: Arena) {
  const o = group(stage.scene, -28, 0, 29)
  const apron = dropInHeight
  slab(o, 7.212, -21.1, -12.1, apron, 0x506789, 24)
  block(o, 0, -27, -21, 2.7, 7.211, lilac)
  for (const s of [-1, 1]) {
    rail(o, s * 3.412, -26.9, -21.343, 3.62, 3.62, 0.92)
    for (let i = 0; i < 17; i++) {
      const x = -21.08 + i * 0.519
      const a = apron(x),
        b = apron(x + 0.519)
      box(
        o,
        s === 1 ? gold : mint,
        s * 2.94,
        0.047 + (a + b) * 0.5,
        -x - 0.26,
        0.52,
        0.022,
        Math.hypot(0.53, b - a),
      ).rotation.x = Math.atan2(b - a, 0.519)
    }
  }
  pack(o)
}
export function buildPark(stage: Arena, low: boolean) {
  sky(stage.scene, ['#2858a0', '#9098d0', '#ffb697', '#ffe3a9'], 28, 19)
  stage.scene.fog = new T.FogExp2(0xf5b293, 0.0148)
  plaza(stage)
  skateClub(stage.scene, low)
  start(stage)
  for (const [i, q] of spots.entries()) {
    const a = group(stage.scene, q.x, 0, q.z)
    a.rotation.y = q.yaw
    const g = group(a)
    obstacle(g, q)
    const x = (i % 2 ? 1 : -1) * (q.kind === 'pipe' ? 6.2 : 5.1)
    const level = q.kind === 'pipe' ? q.height : 0
    const t = group(g, x, 0, 1.76)
    tube(t, navy, 0, (level + 1.59) / 2, 0, 0.065, level + 1.59)
    box(t, ink, 0, level + 1.67, 0, 1.33, 1.33, 0.16)
    box(t, gold, 0, level + 0.94, 0, 1.35, 0.124, 0.17)
    sign(a, String(q.marker).padStart(2, '0'), x, level + 1.704, 1.861, 1.116, 1.007, '#ffce45')
    pack(g)
  }
  const paint = group(stage.scene)
  for (const q of spots) {
    for (const length of [1.6, 0, -1.6]) {
      const offset =
        (q.kind === 'pipe'
          ? 19
          : q.kind === 'stairs'
            ? 12
            : q.kind === 'rail' || q.kind === 'ledge'
              ? 4
              : 8) + length
      const yaw = q.yaw,
        x = q.x + Math.sin(yaw) * offset,
        z = q.z + Math.cos(yaw) * offset
      if (groundAt(x, z).h > 0.04) continue
      const g = group(paint, x, 0.004, z)
      g.rotation.y = yaw
      for (const s of [-1, 1])
        box(g, length === 0 ? white : gold, s * 0.302, 0, 0, 0.799, 0.012, 0.182).rotation.y = -s * 0.54
    }
  }
  pack(paint)
}
