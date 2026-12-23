import * as T from 'three'
import { group, box, ball, tube, line, ring, ink, snow, gold, softMask } from './art'
import {
  boatPoint,
  boatYaw,
  field,
  ground,
  buildings,
  bushes,
  ladders,
  type Block,
} from '../shared/last-call'
import { teamTone } from '../shared/paint'
import { venues } from '../shared/city'
const iron = 0x25344b,
  rail = 0x916041,
  coal = 0x141e34,
  peach = 0xffb355,
  rust = 0xa94730,
  straw = 0xebb778,
  neon = 0xff5590,
  glow = 0xffeb98
const shop = [
  0xd19845, 0xb6424b, 0x349386, 0xb65a73, 0xd9854a, 0x338c9c, 0xd2923b, 0x70a060, 0x765fa4, 0xc75b48,
  0x58a39c,
]
const lit = new Set([glow, neon, 0xff8361, 0x81f6ea, 0xffd485, 0xffb644, ...teamTone])
const black = 0x152137
export function randomSource(seed = 78) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
const rand = randomSource()
// Collapse thousands of repeated parts by shape; retain separate glowing paint and lamp glass.
export function compact(root: T.Group) {
  root.updateWorldMatrix(true, true)
  const inverse = root.matrixWorld.clone().invert(),
    tmp = new T.Matrix4(),
    meshes = new Map<string, T.Mesh[]>()
  root.traverse((a) => {
    if (!(a instanceof T.Mesh)) return
    const key = a.geometry.uuid + (lit.has(a.material.color.getHex()) ? 'L' : 'D')
    if (!meshes.has(key)) meshes.set(key, [])
    meshes.get(key)!.push(a)
  })
  root.clear()
  const regular = new T.MeshLambertMaterial(),
    litMat = new T.MeshBasicMaterial()
  for (const [key, list] of meshes) {
    const m = new T.InstancedMesh(list[0].geometry, key.endsWith('L') ? litMat : regular, list.length)
    list.forEach((a, i) => {
      m.setMatrixAt(i, tmp.multiplyMatrices(inverse, a.matrixWorld))
      m.setColorAt(i, (a.material as T.MeshStandardMaterial).color)
    })
    root.add(m)
  }
}
export function sign(
  root: T.Object3D,
  text: string,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  color = '#fff0ae',
  bg = '#13243a',
  size = 62,
) {
  const cv = document.createElement('canvas')
  cv.width = 512
  cv.height = 144
  const ctx = cv.getContext('2d')!
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 512, 144)
  ctx.strokeStyle = color
  ctx.lineWidth = 5
  ctx.strokeRect(7, 7, 498, 130)
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `900 ${size}px "Barlow Condensed", Impact, sans-serif`
  ctx.fillText(text.toUpperCase(), 256, 73, 470)
  const map = new T.CanvasTexture(cv)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const sign = new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({ map }))
  sign.position.set(x, y, z)
  root.add(sign)
  return sign
}
export function skyline(s: T.Scene) {
  s.fog = new T.FogExp2(0x6b708e, 0.0051)
  const data = document.createElement('canvas')
  data.width = 32
  data.height = 512
  const ctx = data.getContext('2d')!,
    color = ctx.createLinearGradient(0, 0, 0, 512)
  for (const [u, c] of [
    [0, '#0a1947'],
    [0.27, '#284385'],
    [0.418, '#656bb1'],
    [0.488, '#f19898'],
    [0.507, '#ffd7a0'],
    [0.57, '#555679'],
    [1, '#171c3c'],
  ] as const)
    color.addColorStop(u, c)
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 32, 512)
  const map = new T.CanvasTexture(data)
  map.colorSpace = T.SRGBColorSpace
  const sky = new T.Mesh(
    new T.SphereGeometry(202, 36, 35),
    new T.MeshBasicMaterial({ map, side: T.BackSide, fog: false, depthWrite: false }),
  )
  sky.renderOrder = -3
  s.add(sky, new T.HemisphereLight(0xf7e6ff, 0xffb79b, 1.69))
  const key = new T.DirectionalLight(0xffcf9b, 2.18)
  key.position.set(-19, 28, 9)
  s.add(key)
  const fill = new T.DirectionalLight(0x83bfff, 1.31)
  fill.position.set(18, 10, -32)
  s.add(fill)
  return sky
}
function asphalt(root: T.Scene) {
  const canvas = document.createElement('canvas')
  canvas.width = 2160
  canvas.height = 1320
  const ctx = canvas.getContext('2d')!
  ctx.scale(20, 20)
  ctx.translate(54, 33)
  ctx.fillStyle = '#454657'
  ctx.fillRect(-54, -33, 108, 66)
  for (let z = -33; z < 33; z += 0.78)
    for (let x = -55 + (Math.round(z / 0.78) % 2) * 0.81; x < 54; x += 1.62) {
      ctx.fillStyle = ['#59606b', '#505365', '#505764', '#555c65', '#616171'][Math.floor(rand() * 5)]
      if (z > 21 + 1.5 * Math.sin(x * 0.36))
        ctx.fillStyle = ['#938164', '#8c765a', '#9d8361'][Math.floor(rand() * 3)]
      ctx.fillRect(x, z, 1.6, 0.755)
    }
  ctx.lineWidth = 0.11
  ctx.strokeStyle = '#dab36c70'
  for (const k of [-1, 1]) {
    ctx.beginPath()
    ctx.arc(k * 36, -k * 9, 10, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([0.68, 0.56])
    ctx.strokeRect(-34, k * 15 - 1.2, 68, 4)
    ctx.setLineDash([])
  }
  function pool(x: number, z: number, rx: number, rz: number, c: string) {
    ctx.save()
    ctx.translate(x, z)
    ctx.scale(rx, rz)
    const gradient = ctx.createRadialGradient(0, 0, 0.045, 0, 0, 1)
    gradient.addColorStop(0, c)
    gradient.addColorStop(1, 'transparent')
    ctx.fillStyle = gradient
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  for (const b of field) {
    if (b.y > 3.31 || b.type === 'wall') continue
    ctx.save()
    ctx.translate(b.x, b.z)
    ctx.rotate(b.a)
    pool(0.48, -0.45, b.w * 0.93 + 1.2, b.d * 0.94 + 1.3, '#11122eac')
    ctx.fillStyle = b.type === 'deck' ? '#19183062' : '#181a3042'
    ctx.fillRect(-b.w * 0.5 + 0.5, -b.d * 0.5 - 0.43, b.w, b.d)
    ctx.restore()
  }
  for (const k of [-1, 1]) {
    for (const u of [-8, 8]) {
      const a = boatPoint(u, k * 7.55)
      pool(a.x, a.z, 7, 6.5, '#ffc36a9f')
    }
    for (let i = 0; i < 17; i++)
      pool(k * (35 + rand() * 11), -24 + rand() * 47, 4, 6, rand() < 0.65 ? '#ffae5574' : '#ff29787a')
  }
  for (const b of buildings) pool(b.x, b.z, 8, 10, '#ff975991')
  for (let i = 0; i < 650; i++) {
    const x = rand() * 106 - 53,
      z = rand() * 51 - 31
    const c = ['#24254a4d', '#7988a353', '#7cb7cd4a', '#19193347', '#efa68335', '#fedc7270', '#ff6d8733'][
      Math.floor(rand() * 7)
    ]
    ctx.fillStyle = c
    for (let k = 0; k < 13; k++)
      ctx.fillRect(x + rand() * 0.81, z + rand() * 2.1, rand() * 1.55, 0.035 + rand() * 0.16)
  }
  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = rand() < 0.5 ? '#ffe7be30' : '#1e1a382e'
    ctx.fillRect(rand() * 108 - 54, rand() * 66 - 33, rand() * 0.25, 0.075)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const geo = new T.PlaneGeometry(108, 66, 108, 100)
  geo.rotateX(-Math.PI / 2)
  const p = geo.attributes.position
  for (let j = 0; j < p.count; j++) p.setY(j, ground(p.getX(j), p.getZ(j)) - 0.005)
  geo.computeVertexNormals()
  root.add(new T.Mesh(geo, new T.MeshStandardMaterial({ map, roughness: 0.7 })))
}
const shape = new T.DodecahedronGeometry(1)
function stone(o: T.Object3D, c: number, x: number, y: number, z: number, w: number, h = w, d = w) {
  const m = box(o, c, x, y, z, w, h, d)
  m.geometry = shape
  return m
}
function bulbs(g: T.Group, x: number, z: number, u: number, v: number, h: number, drop = 1.6) {
  const n = Math.max(4, Math.floor(Math.hypot(x - u, z - v) * 0.72))
  let prior = [x, h, z]
  for (let k = 1; k <= n; k++) {
    const f = k / n,
      y = h - 4 * f * (1 - f) * drop
    const next = [x + (u - x) * f, y, z + (v - z) * f]
    line(g, iron, prior, next, 0.021)
    tube(g, coal, next[0], y - 0.077, next[2], 0.044, 0.14)
    ball(g, k % 3 === 1 ? 0xffb644 : glow, next[0], y - 0.206, next[2], 0.095, 0.115, 0.095)
    prior = next
  }
}
function wreckCar(g: T.Group, length: number, bus = false) {
  const tone = bus ? 0x497f8d : 0xb25840
  box(g, tone, 0, 0.63, 0, length, 0.68, bus ? 2.62 : 1.94)
  box(
    g,
    0x2a3647,
    0,
    bus ? 1.74 : 1.14,
    0,
    length * (bus ? 0.95 : 0.58),
    bus ? 1.49 : 0.58,
    bus ? 2.42 : 1.64,
  )
  box(g, bus ? 0xd3c2ad : rust, 0, bus ? 2.55 : 1.43, 0, length * (bus ? 1 : 0.56), 0.14, bus ? 2.55 : 1.65)
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      const u = b * length * 0.315,
        v = a * (bus ? 1.28 : 0.96)
      tube(g, 0x212234, u, 0.39, v, bus ? 0.51 : 0.4, 0.24).rotation.x = Math.PI / 2
      tube(g, 0x616479, u, 0.39, v + a * 0.125, bus ? 0.28 : 0.2, 0.25).rotation.x = Math.PI / 2
      box(g, snow, b * length * 0.5, 0.75, a * 0.66, 0.04, 0.17, 0.32)
    }
    box(g, iron, a * length * 0.5, 0.48, 0, 0.13, 0.18, 1.63)
    if (bus) {
      box(g, straw, 0, 1.085, a * 1.258, length, 0.39, 0.13)
      for (let j = -4; j <= 4; j++) box(g, tone, j, 1.73, a * 1.244, 0.11, 1.6, 0.11)
    } else box(g, tone, 0, 1.18, a * 0.82, 0.16, 0.5, 0.08)
  }
}
function wallArt(g: T.Group, b: Block) {
  const { w, h, d, type } = b
  if (type === 'stairs') {
    const n = Math.ceil(b.rise / 0.19),
      length = Math.hypot(w, b.rise)
    box(g, 0x664637, 0, b.rise / 2, 0, length, 0.18, d).rotation.z = Math.atan2(b.rise, w)
    for (let i = 0; i < n; i++) {
      const f = (i + 0.52) / n
      box(g, i % 2 ? rail : 0xb78b61, w * (f - 0.5), f * b.rise + 0.09, 0, w / n, 0.115, d)
    }
    for (const k of [-1, 1])
      box(g, straw, 0, b.rise / 2 + 0.07, k * (d / 2 - 0.08), length, 0.12, 0.14).rotation.z = Math.atan2(
        b.rise,
        w,
      )
    return
  }
  if (type === 'screen') {
    const horizontal = w > d,
      len = horizontal ? w : d
    if (!horizontal) g.rotation.y += Math.PI / 2
    const n = Math.ceil(h / 0.22)
    for (let i = 0; i < n; i++)
      box(
        g,
        [0xb37752, 0xb38061, 0x946047, 0x845742][(i + b.index) % 4],
        0,
        ((i + 0.5) * h) / n - h / 2,
        0,
        len,
        h / n - 0.013,
        0.145,
      )
    for (const k of [-1, 1]) {
      box(g, 0x744032, k * len * 0.395, 0, 0, 0.14, h, 0.31)
      const tone = teamTone[b.index % 2]
      for (let j = 0; j < 7; j++)
        stone(
          g,
          tone,
          rand() * 0.46 - 0.22,
          rand() * 0.54 - 0.27,
          k * 0.077,
          0.09 + rand() * 0.13,
          0.095 + rand() * 0.12,
          0.024,
        )
    }
    return
  }
  if (type === 'car' || type === 'bus') {
    g.position.y = 0
    wreckCar(g, w, type === 'bus')
    return
  }
  if (type === 'rock') {
    stone(g, 0x655e70, 0, 0, 0, w * 0.62, h * 0.6, d * 0.62).rotation.z = 0.3
    stone(g, 0x95847c, -0.09, h * 0.16, 0, w * 0.51, h * 0.44, d * 0.52)
    return
  }
  if (type === 'barrel') {
    tube(g, b.index % 3 ? rust : 0x2f657c, 0, 0, 0, w * 0.53, h)
    for (const y of [-0.46, -0.2, 0.2, 0.46]) tube(g, y === 0.2 ? straw : iron, 0, y * h, 0, w * 0.55, 0.049)
    tube(g, coal, 0.2, 0.505 * h, 0, 0.063, 0.018)
    return
  }
  if (type === 'crate' || type === 'engine') {
    box(g, type === 'engine' ? iron : rail, 0, 0, 0, w, h, d)
    for (const k of [-1, 1]) {
      for (const q of [-1, 1]) {
        box(g, straw, w * k * 0.413, 0, d * q * 0.505, 0.128, h, 0.05)
        box(g, iron, w * q * 0.502, h * k * 0.43, 0, 0.047, 0.106, d)
      }
      box(g, 0xd39a60, 0, 0, k * d * 0.506, w * 1.02, 0.126, 0.05).rotation.z = Math.atan2(h, w)
      box(g, 0xc98d53, 0, h * 0.505, d * k * 0.34, w, 0.04, 0.1)
    }
    return
  }
  if (type === 'hull') {
    box(g, 0x305680, 0, 0, 0, w, h, d)
    box(g, 0xa54730, 0, -h * 0.34, 0, w, h * 0.315, d + 0.06)
    box(g, 0xe7d4a3, 0, h * 0.44, 0, w, 0.18, d + 0.07)
    for (let k = 0; k < w; k += 1.86)
      for (const s of [-1, 1]) {
        const x = k - w / 2 + 0.7
        if (x > w / 2 - 0.3) continue
        const streak = rand() * 0.91 + 0.1
        box(g, 0x994730, x - 0.16, 0.61 - streak / 2, s * d * 0.528, 0.08 + rand() * 0.12, streak, 0.042)
        tube(g, straw, x, 0.73, s * d * 0.53, 0.206, 0.064).rotation.x = Math.PI / 2
        tube(g, 0x162435, x, 0.73, s * d * 0.63, 0.164, 0.054).rotation.x = Math.PI / 2
        box(g, 0x2c4763, x - 0.74, -0.135, s * d * 0.51, 0.046, h * 0.771, 0.045)
        for (let j = -2; j < 3; j++)
          box(g, 0x93a2a3, x - 0.74, j * 0.471, s * (d / 2 + 0.04), 0.057, 0.053, 0.024)
        for (let j = 0; j < 4; j++) {
          const run = rand() * 0.478 + 0.046
          box(
            g,
            j % 2 ? 0x703a34 : 0xcd7938,
            x - 0.19 + rand() * 0.32,
            0.626 - streak - run * 0.5,
            s * (d * 0.5 + 0.016),
            0.021 + rand() * 0.041,
            run,
            0.014,
          )
        }
        for (let j = 0; j < 3; j++)
          box(
            g,
            j % 2 ? 0xb3552f : 0x8e4535,
            x + 0.14 - rand() * 0.57,
            1.46 - rand() * 0.38,
            s * (d / 2 + 0.04),
            0.055 + rand() * 0.25,
            0.054 + rand() * 0.056,
            0.03,
          ).rotation.z = rand() * 0.36 - 0.18
      }
    return
  }
  if (type === 'cabinet') {
    const cab = group(g)
    cab.rotation.y = b.tone > 0 ? Math.PI / 2 : -Math.PI / 2
    box(cab, coal, 0, 0, 0, 0.91, 1.6, 0.64)
    box(cab, neon, 0, 0.696, 0.065, 0.96, 0.225, 0.67)
    box(cab, 0x81f6ea, 0, 0.29, 0.33, 0.71, 0.46, 0.04)
    box(cab, 0x864654, 0, -0.08, 0.38, 0.78, 0.22, 0.39)
    tube(cab, iron, 0.18, 0.062, 0.439, 0.015, 0.145)
    ball(cab, neon, 0.18, 0.131, 0.439, 0.047)
    return
  }
  if (type === 'pole') {
    tube(g, iron, 0, 0, 0, 0.094, h)
    return
  }
  if (type === 'mast') {
    if (w > 1) {
      tube(g, 0xd1b78a, 0, 0, 0, 1.09, h)
      tube(g, 0x992f26, 0, 0.88, 0, 1.098, h * 0.45)
      tube(g, coal, 0, h * 0.43, 0, 1.12, 0.95)
      tube(g, 0x110f1b, 0, h * 0.505, 0, 0.92, 0.04)
    } else {
      tube(g, rail, 0, 0, 0, 0.18, h)
      box(g, straw, 0, 2.4, 0, 0.16, 0.18, 6)
      box(g, 0xb83630, 0, 3.45, 1.1, 0.075, 0.94, 2.2)
      box(g, glow, 0, 3.5, 0.88, 0.1, 0.24, 0.85)
    }
    return
  }
  if (type === 'wall') {
    box(g, 0x515563, 0, 0, 0, w, h, d)
    box(g, 0x948680, 0, h * 0.5, 0, w + 0.19, 0.18, d + 0.19)
    for (let x = -w / 2; x < w / 2; x += 3.7) box(g, 0x69606a, x, 0, 0, 0.38, h + 0.15, 0.48)
    return
  }
  if (type === 'shell') {
    const col = shop[b.tone]
    box(g, col, 0, 0, 0, w, h, d)
    const along = w > d,
      n = along ? d : w
    for (const k of [-1, 1])
      box(
        g,
        0xffc67f,
        along ? w * 0.47 * k : 0,
        0,
        along ? 0 : d * 0.47 * k,
        along ? 0.14 : n + 0.11,
        h,
        along ? n + 0.11 : 0.14,
      )
    if (h > 2) for (let y = 0; y < 5; y++) box(g, 0x221a35, 0, -2.4 + y, 0, w + 0.036, 0.022, d + 0.036)
    return
  }
  if (type === 'cabin') {
    box(g, 0xf3d5a4, 0, 0, 0, w, h, d)
    if (h > 2) box(g, iron, 0, 0.43, 0, w + 0.02, 0.82, d + 0.02)
    box(g, 0x932d29, 0, -h * 0.39, 0, w + 0.055, 0.15, d + 0.055)
    return
  }
  if (type === 'rail') {
    box(g, 0x6f4537, 0, 0, 0, w, h, d)
    box(g, 0xffce77, 0, h / 2, 0, w + 0.02, 0.08, d + 0.02)
    return
  }
  box(g, type === 'roof' ? 0x485467 : type === 'deck' ? 0x79534b : 0xaa744f, 0, 0, 0, w, h, d)
  if (h < 0.4) {
    for (let z = -d / 2 + 0.49; z < d / 2; z += 0.56) box(g, 0x4d3c40, 0, h / 2 + 0.005, z, w, 0.014, 0.02)
  }
}
function ferry(g: T.Group, labels: T.Group) {
  const o = group(g)
  o.rotation.y = -boatYaw
  for (const k of [-1, 1]) {
    // Painted racing stripes, boarding arrows, patch plates and welded seams.
    for (const x of [-13.7, 13.7])
      for (let j = 0; j < 3; j++)
        box(o, j === 0 ? 0xdc693d : straw, x + j * 0.46, 1.44, k * 7.238, 0.267, 2.77, 0.06).rotation.z =
          -0.42
    for (const x of [-19, -5, 5, 18]) {
      const a = group(o, x, 1.32, k * 7.311)
      box(a, iron, 0, 0, 0, 1.02, 0.67, 0.071)
      for (const q of [-1, 1])
        box(a, glow, Math.sign(x) * 0.08, 0.116 * q, 0, 0.544, 0.115, 0.089).rotation.z =
          -q * Math.sign(x) * 0.51
    }
    for (const x of [-8, 8]) {
      box(o, 0xd7ac7c, x, 3.17, k * 7, 3.84, 0.37, 0.56)
      box(o, glow, x, 2.927, k * 7.2, 1.52, 0.103, 0.21)
      for (const a of [-1, 1]) {
        box(o, rust, x + a * 1.77, 1.55, k * 7, 0.17, 3.1, 0.61)
        for (let i = 0; i < 5; i++)
          box(o, 0xffbf60, x + a * 1.78, 0.62 + i * 0.46, k * 7, 0.196, 0.18, 0.64).rotation.z = 0.33
      }
    }
    for (let x = -21; x < 21; x += 3.2) {
      if (Math.abs(x + 15 * k) < 3.1) continue
      tube(o, 0xdec495, x, 4, k * 6.82, 0.046, 0.92)
      if (Math.abs(x + 1.6 + 15 * k) > 2.8 && x + 3 < 20)
        box(o, 0xffc15c, x + 1.6, 4.44, k * 6.82, 3.24, 0.072, 0.07)
    }
    for (let x = -21; x <= 15; x += 6) {
      box(o, glow, x, 3.21, k * 3, 1.1, 0.14, 0.19)
      box(o, 0xcc7d45, x, 3.22, k * 4.8, 2.6, 0.12, 0.14)
    }
    for (const x of [-18, 2, 16]) {
      const hoop = group(o, x, 1.93, k * 7.28)
      ring(hoop, 0xf1582a, 0, 0, 0, 0.395, 0.093)
      for (let j = 0; j < 4; j++)
        box(
          hoop,
          snow,
          Math.sin((j * Math.PI) / 2) * 0.39,
          Math.cos((j * Math.PI) / 2) * 0.39,
          0,
          0.17,
          0.17,
          0.17,
        )
    }
    if (k === 1) bulbs(o, -12, -0.9, 12, 0.1, 9.3, 1.9)
    for (let j = 0; j <= 11; j++) {
      const u = -12 + 2 * j
      const f = j / 11
      const dh = 7.85 - f * 1.46 - 4 * f * (1 - f) * 0.8
      if (j > 0)
        line(
          o,
          iron,
          [
            u - 2,
            7.85 - (f - 1 / 11) * 1.46 - 4 * (f - 1 / 11) * (1 - f + 1 / 11) * 0.8,
            k * (f - 1 / 11) * 6.85,
          ],
          [u, dh, k * f * 6.85],
          0.018,
        )
      tube(o, [0xcb3e36, straw, 0x4985a2][j % 3], u, dh - 0.29, k * f * 6.85, 0.308, 0.61, 0.035).rotation.z =
        Math.PI
    }
    tube(o, iron, 10, 5, k * 6.85, 0.047, 2.91)
    const lab = group(labels)
    lab.rotation.y = -boatYaw
    sign(lab, 'LAST CALL', 0, 1.19, k * 7.26, 4.6, 0.97, '#f8cd8b', '#1a334f', 87).rotation.y =
      k > 0 ? 0 : Math.PI
  }
  for (let x = -20; x < 19; x += 3.2) box(o, 0x314461, x, 3.17, 0, 0.12, 0.27, 13.6)
  for (const k of [-1, 1])
    for (let j = 0; j < 6; j++) {
      const p = group(o, -17 + j * 5.2, 3.65, k * 6.5)
      for (let n = 0; n < 3; n++) box(p, 0x434666, rand() * 0.7, 0.01, rand() * 0.5, 0.45, 0.019, 0.13)
    }
  for (let i = 0; i < 5; i++) {
    box(o, i % 2 ? 0xdfb481 : 0x925440, 0, 1.36, -1.6 + i * 0.8, 5.3, 0.28, 0.24)
  }
}
// Each silhouette is readable from the opposite end of the yard.
function landmark(h: T.Group, id: number, front: number) {
  const o = group(h, 0, 7.32, front - 0.5)
  if (id === 0) {
    // A broken finish-line arch.
    for (const k of [-1, 1]) {
      tube(o, iron, 3.3 * k, 0.24, 0, 0.111, 3.4)
      ring(o, coal, k * 3.3, 1.99, 0, 0.46, 0.22)
    }
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 3; j++)
        box(o, (i + j) % 2 ? coal : snow, (i - 4.5) * 0.61, 0.76 + j * 0.59, 0.05, 0.619, 0.6, 0.14)
  } else if (id === 4) {
    for (const k of [-1, 1]) {
      const tool = group(o)
      tool.rotation.z = k * 0.86
      box(tool, rail, 0, 1, 0, 0.28, 5.6, 0.31)
      box(tool, straw, 0, 0.1, 0.17, 0.16, 3.86, 0.04)
      box(tool, 0xb74029, 0, 3.18, 0, 1.35, 0.87, 0.58)
      box(tool, snow, -k * 0.82, 3.18, 0, 0.41, 1.09, 0.43)
    }
    ring(o, glow, 0, 1.16, -0.24, 1.25, 0.09)
  } else if (id === 6) {
    const fish = group(o, 0, 1.32, 0)
    fish.rotation.z = 0.22
    stone(fish, 0x4689a6, 0, 0, 0, 2.56, 1.22, 0.86)
    stone(fish, 0xace6db, 0.25, -0.23, 0.48, 2.29, 0.84, 0.43)
    for (const k of [-1, 1])
      stone(fish, 0xe7724f, -2.54, k * 0.45, 0, 1.14, 0.41, 0.28).rotation.z = -k * 0.77
    for (const d of [-1, 1]) {
      ball(fish, snow, 1.46, 0.23, d * 0.68, 0.4, 0.4, 0.22)
      ball(fish, coal, 1.55, 0.23, d * 0.84, 0.23, 0.23, 0.11)
    }
    line(o, straw, [2.3, 1.4, 0], [3.94, 3.23, 0], 0.055)
  } else if (id === 8) {
    stone(o, rail, 0, 1.15, 0, 1.39, 1.48, 1)
    for (const k of [-1, 1]) {
      line(o, snow, [k * 0.82, 1.73, 0], [k * 2.86, 1.93, 0], 0.314)
      line(o, snow, [k * 2.86, 1.93, 0], [k * 3.31, 3.15, 0], 0.185)
      box(o, coal, k * 0.46, 1.22, 0.87, 0.48, 0.13, 0.16).rotation.z = k * 0.31
    }
    stone(o, straw, 0, 0.43, 0.8, 0.92, 0.69, 0.54)
    ring(o, gold, 0, 0.2, 1.25, 0.43, 0.12)
  } else if (id === 11) {
    tube(o, rail, 0, 0.42, 0, 0.64, 1.7, 1.27)
    ball(o, 0xd77849, 0, 1.67, 0, 1.45, 1.55, 1.45)
    tube(o, peach, 0, 3.05, 0, 0.92, 0.75, 0.72)
    for (const k of [-1, 1]) ring(o, straw, k * 1.43, 1.89, 0, 0.64, 0.156)
    for (let i = 0; i < 3; i++) tube(o, i === 1 ? 0x395470 : glow, 0, 1.3 + i * 0.19, 0, 1.46, 0.133)
  } else if (id === 12) {
    // The bent marquee still has a joystick.
    box(o, coal, 0, 0.52, 0, 4.2, 0.61, 1.46)
    line(o, 0x97b3ce, [-1, 0.83, 0], [-1.51, 2.16, 0], 0.16)
    ball(o, neon, -1.51, 2.16, 0, 0.61, 0.61, 0.61)
    for (let i = 0; i < 2; i++) tube(o, i ? glow : 0x81f6ea, 0.55 + i * 0.88, 0.95, 0, 0.348, 0.27)
  } else if (id === 14) {
    for (let i = -2; i <= 2; i++) {
      const y = 2.35 - 0.21 * i * i
      stone(o, i % 2 ? 0xe86142 : snow, 1.13 * i, y, 0, 0.96, 0.7, 1.3)
      line(o, straw, [1.13 * i, y, 0], [0, -0.12, 0], 0.035)
    }
  } else if (id === 15) {
    for (const k of [-1, 1]) {
      const car = group(o, 1.91 * k, 0.86, 0)
      car.rotation.z = k * 0.37
      car.scale.setScalar(0.74)
      wreckCar(car, 4.4)
      box(car, k > 0 ? neon : 0x81f6ea, 0, 0.57, 0, 4.62, 0.316, 2.08)
      tube(car, iron, k * 1.17, 2, 0, 0.092, 2.58)
      ball(car, glow, k * 1.17, 3.27, 0, 0.21, 0.21, 0.21)
    }
  }
}
function fronts(g: T.Group, labels: T.Group) {
  for (const [i, b] of buildings.entries()) {
    const x = b.x,
      z = b.z
    const side = Math.abs(x) > 40
    const a = side ? Math.sign(x) * Math.PI * 0.5 : 0
    const h = group(g, x, 0, z),
      text = group(labels, x, 0, z)
    text.rotation.y = h.rotation.y = -a - b.angle
    const w = side ? b.d : b.w,
      front = (side ? b.w : b.d) / 2 + 0.11
    box(h, iron, 0, 5.89, front, w, 0.24, 0.26)
    box(h, peach, 0, 2.85, front, w, 0.24, 0.24)
    for (const k of [-1, 1]) {
      box(h, iron, k * 1.63, 1.39, front, 0.24, 2.82, 0.22)
      box(h, glow, k * 1.55, 1.39, front + 0.13, 0.067, 2.79, 0.067)
      for (let j = 0; j < 4; j++)
        box(
          h,
          j % 2 ? shop[i] : 0xffebca,
          k * (1.71 + j * 0.63),
          2.61,
          front + 0.56,
          0.65,
          0.14,
          1.15,
        ).rotation.x = 0.32
      for (const y of [1.47, 4.57]) {
        // Leave the blown-out corner open. Window glass always has a solid backing.
        if (!side && k < 0) continue
        box(h, 0x20324b, k * w * 0.319, y, front, 1.73, 1.24, 0.14)
        box(
          h,
          i % 3 === 0 ? neon : i % 3 === 1 ? glow : 0x81f6ea,
          k * w * 0.319,
          y,
          front + 0.089,
          1.4,
          0.91,
          0.04,
        )
        box(h, iron, k * w * 0.319, y, front + 0.113, 0.09, 1.1, 0.06)
        if ((i + k + (y > 3 ? 1 : 0)) % 3 === 0) {
          for (let j = 0; j < 2; j++)
            box(
              h,
              j ? rail : 0x956b44,
              k * w * 0.319,
              y - 0.23 + 0.416 * j,
              front + 0.173,
              1.98,
              0.194,
              0.091,
            ).rotation.z = k * (j ? 0.161 : -0.234)
        }
        box(h, straw, k * w * 0.319, y - 0.65, front + 0.12, 1.98, 0.09, 0.22)
      }
      // Broken neon and weather stains along window sills.
      for (let j = 0; j < 8; j++) {
        const z = front + 0.211
        box(h, j === i % 8 ? iron : glow, k * (0.38 + j * 0.589), 5.4, z, 0.131, 0.116, 0.115)
      }
      for (const y of [2.77, 5.58]) box(h, 0xffb644, 0, y, k * 2.7, 1.44, 0.096, 0.23)
    }
    // Broken pitched rooflines, torn battens and venue-specific silhouettes.
    for (const k of [-1, 1]) {
      line(h, straw, [0, 7.45, front], [w * 0.51 * k, 5.9, front], 0.13)
      for (let j = 0; j < 4; j++) {
        const length = 1.5 + rand() * 2
        box(
          h,
          j % 2 ? 0x565472 : shop[i],
          k * w * 0.25,
          6.66,
          front - j * 1.07,
          w * 0.52,
          0.12,
          j === 2 ? 0.34 : 1.1,
        ).rotation.z = -k * 0.275
        box(h, rail, k * (0.55 + j * 0.75), 7.32 - j * 0.212, front - length * 0.55, 0.102, 0.15, length)
      }
    }
    sign(
      text,
      venues[b.stop],
      0,
      6.2,
      front + 0.23,
      Math.min(w * 0.85, 7.8),
      1.34,
      i % 3 === 0 ? '#ffdc77' : i % 3 === 1 ? '#ff91b7' : '#80ffee',
      '#18243a',
      75,
    )
    landmark(h, b.stop, front)
    if (b.stop === 10)
      for (let j = -1; j <= 1; j++) {
        const card = group(h, j * 1.38, 7.7, front)
        card.rotation.z = -j * 0.35
        box(card, snow, 0, 0, 0, 1.53, 1.96, 0.15)
        box(card, j ? coal : rust, 0, 0.2, 0.12, 0.61, 0.61, 0.04).rotation.z = 0.785
      }
    if (b.stop === 2) {
      tube(h, 0x4e6789, 0, 8, 0, 0.65, 5)
      ball(h, 0x6c5997, 0, 11, 0, 2.31, 1.74, 2.31)
      for (let j = 0; j < 3; j++) ring(h, neon, 0, 10.45 + j * 0.49, 0, 2.36, 0.086).rotation.x = 1.571
    }
    if (b.stop === 13) {
      tube(h, 0xffe5ab, 0, 7.72, 0, 1.16, 3.5, 0.7)
      tube(h, rust, 0, 10.1, 0, 1.16, 1.9, 0.06)
      for (let j = 0; j < 4; j++) {
        const arm = group(h, 0, 9, 1.35)
        arm.rotation.z = (Math.PI * j) / 2 + 0.55
        box(arm, rail, 0, 1.79, 0, 0.135, 3.58, 0.13)
        box(arm, snow, 0.29, 2.31, 0, 0.59, 2.47, 0.09)
      }
    }
    const back = group(text, 0, 0, -front + 0.35)
    for (const k of [-1, 1])
      sign(
        back,
        [
          'REPLAY',
          'ALL IN',
          'CLAY CLUB',
          'PIT LANE',
          'AXES',
          'BAIT',
          '8 SECONDS',
          'HOLE 9',
          'PEW PEW',
          'DODGEMS',
          'EXIT 9',
        ][i],
        k * 3.22,
        1.76,
        0,
        2.4,
        0.91,
        '#f5ce89',
        '#412634',
        75,
      )
  }
}
export function createYard() {
  const s = new T.Scene(),
    g = group(s),
    labels = group(s)
  const sky = skyline(s)
  asphalt(s)
  for (const b of field) {
    const o = group(g, b.x, b.y + b.h * 0.5, b.z)
    o.rotation.y = -b.a
    wallArt(o, b)
  }
  for (const a of ladders) {
    for (const q of [-1, 1]) tube(g, gold, a.x + 0.46 * q, 2.55, a.z - 0.62, 0.079, 5.1)
    for (let y = 0.3; y < 4.7; y += 0.34) box(g, gold, a.x, y, a.z - 0.62, 1, 0.062, 0.093)
  }
  ferry(g, labels)
  fronts(g, labels)
  for (const [x, z] of bushes)
    for (let i = 0; i < 7; i++) {
      const u = x + rand() * 2 - 1,
        v = z + rand() * 1.6 - 0.8
      stone(g, i % 2 ? 0x426c52 : 0x6a8151, u, ground(u, v) + 0.38, v, 0.5, 0.49 + rand() * 0.53, 0.51)
    }
  for (const d of [-1, 1]) {
    const sw = d > 0 ? 1 : 0,
      c = teamTone[sw]
    box(g, c, 44.46 * d, 3.18, -18 * d, 0.05, 0.18, 9.71)
    for (const k of [-1, 1]) {
      box(g, c, 44.46 * d, 1.18, -18 * d + k * 4.84, 0.08, 2.7, 0.15)
      const text = group(labels, 44.96 * d, 1.71, -18 * d + k * 3.25)
      text.rotation.y = d * 1.571
      sign(
        text,
        k * d > 0 ? 'HULL  ›' : '‹  FLANK',
        0,
        0,
        0,
        2.66,
        0.92,
        d < 0 ? '#52f6ce' : '#ff8261',
        '#142036',
        93,
      )
    }
    sign(labels, 'LAST CALL', 45 * d, 2.21, -18 * d, 3.47, 0.89, '#ffdb73', '#142036', 89).rotation.y =
      d * 1.571
    for (const dz of [-1, 1]) tube(g, iron, 53 * d, 4, dz * 31, 0.14, 8)
    box(g, 0x2e4259, 49.5 * d, 4.04, -18 * d, 9, 0.23, 10)
    for (let j = 0; j < 11; j++) box(g, c, 49.5 * d, 3.89, -18 * d + (j - 5) * 0.8, 8.96, 0.06, 0.14)
    bulbs(g, -39, 10 * d, -14, 19 * d, 7.1)
    bulbs(g, 39, 10 * d, 14, 19 * d, 7.1)

    bulbs(g, -14, 19 * d, 14, 19 * d, 7.1, 1.12)
  }
  // Beyond the fence: the harbour, a working pier and the old fairground wheel.
  box(g, 0x325878, 0, -1.22, 0, 340, 0.65, 320)
  for (let i = 0; i < 115; i++) {
    const a = rand() * Math.PI * 2,
      r = 95 + rand() * 48,
      y = rand() * 21 + 3
    stone(g, rand() < 0.55 ? 0x33466d : 0x3b5973, r * Math.cos(a), -2, r * Math.sin(a), 18, y, 21)
  }
  for (let i = 0; i < 135; i++)
    box(
      g,
      i % 2 ? 0xa9a8c4 : 0x688bb2,
      rand() * 150 - 75,
      -0.865,
      -34 - rand() * 62,
      rand() * 11,
      0.055,
      0.29,
    )
  for (let i = 0; i < 21; i++) {
    const x = -48 + rand() * 100,
      z = 39 + rand() * 26,
      h = 4 + rand() * 6
    tube(g, 0x344f55, x, h * 0.43, z, h * 0.24, h, 0.12)
    tube(g, 0x355344, x, h * 0.72, z, h * 0.19, h * 0.72, 0.04)
  }
  box(g, rail, -35, -0.2, -45, 5.5, 0.64, 22)
  for (let j = 0; j < 7; j++)
    for (const k of [-1, 1]) tube(g, rail, -35 + k * 2.52, 0.03, -35 - j * 3, 0.22, 3.5)
  const lighthouse = group(g, -10, 0, -76)
  tube(lighthouse, snow, 0, 7, 0, 2.35, 15, 0.61)
  tube(lighthouse, rust, 0, 9, 0, 1.9, 2, 0.91)
  tube(lighthouse, iron, 0, 14, 0, 2.16, 0.8)
  tube(lighthouse, glow, 0, 15.5, 0, 1.32, 2.48)
  tube(lighthouse, rust, 0, 17.2, 0, 1.72, 1.62, 0.08)
  const base = group(g, 48, 14.8, -37.1)
  base.rotation.y = -0.58
  for (const k of [-1, 1]) line(base, iron, [0, 0, 0], [k * 6.5, -16, 0], 0.27)
  for (const radius of [12.5, 10.6, 4.6]) ring(base, rust, 0, 0, 0, radius, 0.23)
  ring(base, 0xff8361, 0, 0, 0.25, 12.5, 0.079)
  const wheel = group(s, 48, 14.8, -37.1)
  wheel.rotation.y = -0.58
  const spins = group(wheel)
  for (let j = 0; j < 18; j++) {
    const a = (j * Math.PI) / 9,
      x = Math.cos(a) * 12.5,
      y = Math.sin(a) * 12.5
    line(spins, straw, [0, 0, 0], [x, y, 0], 0.085)
    box(spins, j % 2 ? 0xa9373f : 0x356dab, x, y, 0, 1.79, 1.23, 1.65)
    box(spins, glow, x, y, 0.83, 1.46, 0.54, 0.02)
  }
  compact(spins)
  compact(g)
  return { s, sky, spins }
}
