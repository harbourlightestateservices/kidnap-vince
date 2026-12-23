import { JobClerks, weddingStand } from './job-kiosks'
import { frontage } from './frontages-new'
import { masonry, curb, shopfront, harbourStart } from './frontages'
import { fishHouse, mountainCabin, regatta, warehouse } from './frontages-harbour'
import { breakEmblem, shopPavement, stormDrain } from './frontages-sidewalk'
import { essentialStore } from './frontages-essential'
import { dressParade } from './parade'
import { streetTarget } from '../shared/streetActs'
import { districtLights } from './lighting'
import { festoon, finishes } from './ambience-surfaces'
import * as T from 'three'
import { group } from './art'
import { plate, asphalt, cream, metal, red, amber, glass } from './town'
import {
  serviceYards,
  atYard,
  crossRoads,
  crossWidth,
  crossDistance,
  west,
  east,
  summitZ,
  ridgeZ,
  passZ,
  rise,
  slope,
  nearestRow,
  crossNames,
  roadNames,
  marketZ,
  streets,
} from '../shared/blocks'
import { roadZ } from '../shared/road'
import { fixtureSeed } from '../shared/footing'
import { available, place, places, precinct, type Place } from '../shared/city'
import { dist, type Point, type World } from '../shared/sim'

const PI = Math.PI
const shapes = [
  new T.BoxGeometry(),
  new T.CylinderGeometry(1, 1, 1, 10),
  new T.IcosahedronGeometry(1, 0),
  new T.CylinderGeometry(0.12, 1, 1, 9),
]
const paint = new T.MeshStandardMaterial({ roughness: 0.86 })
districtLights(paint)
const stone = 0xbfb5a0,
  warm = 0xffdd88,
  navy = 0x132d3e,
  leaf = 0x4b8869,
  brick = 0xb4513e
const frontages = [0x873f40, 0x3f8591, 0xc86044, 0xe4ae50, 0x497385, 0x6d8995, 0xb86452, 0xc7956a, 0x45655f]
const windows = [0x1b3745, 0x385a69, 0x518293, 0xe2af71, 0x75a0a4]
const unit = new T.Object3D()
/** Stream each block when the player can first see past the fog. Static
 * props, street markings, roof details and lit windows share four draws. */
export class Block {
  private panels: { first: number; x: number; z: number; side: number; rest: number[]; offset: number }[] = []
  private boxes?: T.InstancedMesh
  parts: { pose: T.Matrix4; tint: number }[][] = shapes.map(() => [])
  root: T.Group
  signs: T.Object3D[] = []
  constructor(scene: T.Group) {
    this.root = group(scene)
  }
  panel(first: number, x: number, z: number, side: number) {
    const rest = this.parts[0].slice(first).map((m) => m.pose.elements[12])
    this.panels.push({ first, x, z, side, rest, offset: 0 })
  }
  approach(p: Point, reduced: boolean, customers?: readonly Point[]) {
    if (!this.boxes) return
    const buffer = this.boxes.instanceMatrix
    for (const panel of this.panels) {
      const { first, x, z, side, rest } = panel
      let amount = reduced ? 1 : 1 - T.MathUtils.smoothstep(Math.hypot(x - p.x, z - p.z), 4.42, 9.26)
      if (customers && !reduced) for (const visitor of customers) {
        if (Math.abs(visitor.x - x) > 5) continue
        amount = Math.max(amount, 1 - T.MathUtils.smoothstep(Math.hypot(x - visitor.x, z - visitor.z), 1.91, 3.42))
      }
      const offset = side * 0.979 * amount
      if (Math.abs(panel.offset - offset) < 0.001) continue
      panel.offset = offset
      for (let i = 0; i < rest.length; i++) buffer.array[(first + i) * 16 + 12] = rest[i] + offset
      if (!buffer.updateRanges.some((range) => range.start === first * 16))
        buffer.addUpdateRange(first * 16, rest.length * 16)
      buffer.needsUpdate = true
    }
  }
  shape(
    id: number,
    color: number,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    yaw = 0,
    pitch = 0,
    roll = 0,
  ) {
    unit.position.set(x, y + rise(z), z)
    unit.rotation.set(pitch, yaw, roll, 'YXZ')
    unit.scale.set(sx, sy, sz)
    unit.updateMatrix()
    this.parts[id].push({ pose: unit.matrix.clone(), tint: color })
  }
  box(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    yaw = 0,
    pitch = 0,
    roll = 0,
  ) {
    this.shape(0, c, x, y, z, w, h, d, yaw, pitch, roll)
  }
  sign(
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    yaw: number,
    bg: string,
    fg = '#fff1cc',
  ) {
    const pixels = text.length < 4 ? 112 : w < 3 ? 224 : 480
    const mesh = plate(this.root, text, x, y + rise(z), z, w, h, yaw, bg, fg, pixels)
    this.signs.push(mesh)
    return mesh
  }
  release() {
    for (const m of this.root.children) {
      if (m instanceof T.InstancedMesh) {
        m.dispose()
        m.geometry.dispose()
      } else if (m instanceof T.Mesh) {
        m.material.map?.dispose()
        m.geometry.dispose()
        m.material.dispose()
      }
    }
    this.root.removeFromParent()
  }
  finish() {
    const color = new T.Color()
    this.parts.forEach((parts, id) => {
      if (!parts.length) return
      const geometry = shapes[id].clone()
      geometry.setAttribute('surface', finishes(id, parts))
      const m = new T.InstancedMesh(geometry, paint, parts.length)
      if (id === 0 && this.panels.length) {
        this.boxes = m
        m.instanceMatrix.setUsage(T.DynamicDrawUsage)
      }
      parts.forEach((p, i) => {
        m.setMatrixAt(i, p.pose)
        m.setColorAt(i, color.setHex(p.tint))
      })
      m.receiveShadow = true
      m.castShadow = true
      m.computeBoundingSphere()
      this.root.add(m)
    })
    this.parts = []
  }
}
function tree(b: Block, x: number, z: number, k: number) {
  const r = 0.93 + Math.abs(Math.cos(x + z)) * 0.64
  b.box(0x725340, x, 1.6, z, 0.29, 3.2, 0.27)
  for (let j = 0; j < 3; j++) {
    const c = k % 4 === 2 ? (j === 0 ? 0x994c3b : 0xe59743) : j === 0 ? 0x315e4f : j === 1 ? leaf : 0x81a459
    if (k % 3 === 0) b.shape(3, c, x, 2.28 + j * 0.98, z, r - j * 0.17, 2.8, r - j * 0.17)
    else
      b.shape(
        2,
        c,
        x + Math.sin(j * 3.84) * 0.64,
        3.3 + 0.6 * j,
        z + Math.cos(j * 2.14) * 0.54,
        r,
        r * 1.16,
        r,
      )
  }
}
function lamp(b: Block, x: number, z: number, d: number) {
  b.shape(1, metal, x, 2.45, z, 0.082, 4.9, 0.082)
  b.shape(1, metal, x, 0.55, z, 0.134, 0.9, 0.134)
  b.box(metal, x, 4.89, z - 0.47 * d, 0.135, 0.145, 1.28)
  b.box(0xfff2c9, x, 4.8, z - d, 0.36, 0.12, 0.62)
  b.box(metal, x, 4.91, z - d, 0.42, 0.12, 0.73)
  b.box(d === 1 ? 0xbd4943 : 0x278883, x + 0.47, 3.38, z, 0.71, 1.66, 0.054)
  b.box(cream, x + 0.47, 3.81, z, 0.56, 0.15, 0.065)
  b.box(cream, x + 0.47, 3.02, z, 0.33, 0.28, 0.072, 0, 0, 0.79)
}

function flats(b: Block, x: number, z: number, w: number, d: number, seed: number) {
  const h = 7 + ((seed * 337) % 11),
    tint = frontages[seed % frontages.length]
  b.box(tint, x, h / 2, z + d * 7, w, h, 14)
  masonry(b, x, z, w, h, d, seed)
  b.box(0x434c52, x, h + 0.34, z + d * 7, w + 0.33, 0.55, 14.56)
  b.box(0x6c7276, x + 2, h + 0.96, z + d * 6, 2.23, 0.93, 3.1)
  b.box(0x322e26, x, h - 0.26, z - 0.22 * d, w + 0.18, 0.27, 0.45)
  b.box(cream, x, 3.6, z - 0.22 * d, w, 0.16, 0.55)
  b.box(0x243d43, x, 1.87, z, w - 0.65, 2.85, 0.14)
  for (const side of [-1, 1]) {
    b.box(metal, x + (w * 0.5 - 0.41) * side, 1.94, z - 0.17 * d, 0.38, 3.33, 0.48)
    b.box(glass, x + side * w * 0.226, 1.92, z - 0.16 * d, w * 0.32, 2.32, 0.12)
    for (let j = 0; j < 3; j++)
      b.box(j % 2 ? cream : amber, x + side * w * 0.226, 1.08 + j * 0.38, z - 0.22 * d, w * 0.26, 0.14, 0.05)
  }
  b.box(metal, x, 1.48, z - 0.18 * d, 1.91, 2.78, 0.17)
  b.box(glass, x, 1.57, z - 0.29 * d, 1.63, 2.4, 0.12)
  b.box(cream, x, 1.37, z - 0.35 * d, 0.1, 2.34, 0.06)
  if (seed % 2 === 0)
    b.box(seed % 3 ? 0x983f36 : 0x205256, x, 3.12, z - 0.77 * d, w - 0.58, 0.24, 1.69, 0, -d * 0.29)
  for (let yy = 5.28; yy < h - 0.9; yy += 3) {
    for (let k = -1; k <= 1; k++) {
      const xx = x + w * k * 0.29
      b.box(cream, xx, yy, z - 0.15 * d, w * 0.18, 1.9, 0.2)
      b.box(
        windows[(seed + Math.floor(yy) + k) % windows.length],
        xx,
        yy,
        z - 0.28 * d,
        w * 0.164,
        1.73,
        0.09,
      )
      b.box(cream, xx, yy, z - 0.35 * d, 0.065, 1.73, 0.07)
      b.box(cream, xx, yy - 0.95, z - 0.24 * d, w * 0.21, 0.145, 0.54)
    }
  }
}
function venue(b: Block, q: Place) {
  if (q.kind === 'job') return weddingStand(b, q)
  if (q.id >= 47 && frontage(b, q)) return
  const x = q.x,
    d = q.z < q.road ? -1 : 1,
    z = q.road + 11.55 * d
  const shop = q.kind === 'shop'
  const w = shop ? 13 : 22
  const h = shop ? 7.1 : 10.8
  const shopType = (q.id - 22) % 6
  const tint = shop
    ? [0x85beae, 0x875341, 0x46607c, 0xf0b090, 0xb2755d, 0x6e9970][shopType]
    : frontages[(q.id * 7) % frontages.length]
  const yaw = d > 0 ? PI : 0,
    accent = shop
      ? [0x338373, 0xd0513e, 0x26a5b2, 0xdd6788, 0x763542, 0x769c49][shopType]
      : q.kind === 'event'
        ? 0xffc547
        : 0x48ccba
  const bg = shop
    ? ['#186651', '#a53733', '#1d4667', '#9d385f', '#5a2d2f', '#335938'][shopType]
    : q.kind === 'event'
      ? '#12304a'
      : '#185951'
  const text = shop ? '#fff1d2' : q.kind === 'event' ? '#ffcf41' : '#7bf5cb'
  if (shop) essentialStore(b, x, z, d, h, tint, accent, shopType)
  else b.box(tint, x, h / 2, z + d * 6, w, h, 12)
  b.box(metal, x, h + 0.07, z + d * 6, w + 0.55, 0.3, 12.65)
  b.box(accent, x, h - 0.17, z, w + 0.23, 0.14, 0.38)
  if (!shop) {
    b.box(0x26323a, x, 1.93, z, w - 0.22, 3.46, 0.16)
    b.box(0x326070, x, 1.59, z - 0.26 * d, 2.71, 2.85, 0.17)
    b.box(cream, x, 1.51, z - 0.37 * d, 0.098, 2.69, 0.13)
    b.box(accent, x, 0.26, z - 0.89 * d, 3.12, 0.12, 1.36)
  }
  for (const s of [-1, 1]) {
    const dx = w * 0.278 * s
    b.box(0x426577, x + dx, 1.72, z - 0.17 * d, w * 0.31, 2.46, 0.21)
    b.box(0x172e39, x + dx, 0.73, z - 0.28 * d, w * 0.31, 0.24, 0.16)
    if (!shop)
      for (let j = 0; j < 4; j++) {
        b.box(
          j === 0 ? accent : j % 2 ? warm : tint,
          x + dx + (j - 1.5) * w * 0.055,
          1.12,
          z - 0.31 * d,
          w * 0.039,
          0.55 + 0.17 * (j % 3),
          0.14,
        )
      }
    b.box(accent, x + s * 1.47, 1.86, z - 0.32 * d, 0.19, 3.56, 0.32)
    if (!shop) b.box(cream, x + s * 0.19, 1.47, z - 0.42 * d, 0.08, 0.58, 0.11)
    b.box(0x424942, x + s * (w / 2 - 0.36), 2.3, z - 0.2 * d, 0.51, 4.48, 0.5)
    {
      b.box(0x2d3738, x + s * w * 0.28, 3.6, z - 0.95 * d, w * 0.37, 0.2, 1.88, 0, -d * 0.25)
      for (let j = 0; j < 8; j++)
        b.box(
          j % 2 ? accent : cream,
          x + s * w * 0.28 + (j - 3.5) * w * 0.046,
          3.49,
          z - 0.98 * d,
          w * 0.045,
          0.18,
          1.97,
          0,
          -d * 0.25,
        )
      if (!shop)
        for (let j = 0; j < 4; j++)
          b.box(j === 2 ? warm : glass, x + s * (2.6 + j * 2), 8.2, z - 0.08 * d, 1.38, 1.93, 0.12)
    }
  }
  b.box(navy, x, 4.82, z - 0.43 * d, w * 0.93, 1.68, 0.51)
  b.sign(q.name.toUpperCase(), x, 4.82, z - 0.701 * d, w * 0.89, 1.5, yaw, bg, text)
  // A projecting blade is readable from a moving car in either direction.
  const xx = x - w * 0.37
  const blade = z - 1.76 * d
  for (const side of [-1, 1]) {
    b.box(metal, xx, 4.44 + 0.69 * side, z - 1.42 * d, 0.154, 0.103, 2.748)
    b.box(metal, xx, 4.44, blade + 0.979 * side, 0.154, 1.376, 0.13)
  }
  b.sign(shop && shopType === 1 ? 'LIQUOR' : q.mark, xx, 4.44, blade, 1.84, 1.31, PI * 0.5, bg, text)
  for (let j = -4; j <= 4; j++) b.shape(2, festoon, x + j * w * 0.097, 5.82, z - 0.41 * d, 0.123, 0.142, 0.12)
  if (shop) {
    shopfront(b, q, z, d)
    shopPavement(b, x, z, d, shopType, accent)
    return
  }
  const cy = h + 1.95,
    cz = z + d * 1.32
  if (q.id === 10) {
    for (let j = -1; j <= 1; j++) {
      b.box(
        cream,
        x + j * 2.13,
        cy - 0.47 * Math.abs(j),
        cz + 0.45 * j * d,
        2.59,
        3.81,
        0.26,
        0,
        0,
        -0.33 * j,
      )
      b.box(
        j === 1 ? navy : red,
        x + j * 2.13,
        cy - 0.47 * Math.abs(j),
        cz + 0.45 * j * d - 0.16 * d,
        0.92,
        0.92,
        0.07,
        0,
        0,
        0.75,
      )
    }
  } else if (q.id === 11) {
    b.shape(2, 0xca6a46, x, cy - 0.28, cz, 2.18, 2.25, 2.02)
    b.shape(1, 0xd38354, x, cy + 1.48, cz, 1.18, 1.34, 1.18)
    b.shape(1, warm, x, cy + 2.1, cz, 1.5, 0.3, 1.5)
  } else if (q.id === 12 || q.id === 15) {
    b.box(q.id === 12 ? navy : red, x, cy - 0.15, cz, 7, 2.42, 1.88)
    for (const s of [-1, 1]) {
      b.shape(1, navy, x + s * 2.14, cy - 0.84, cz, 1.25, 2.12, 1.25, 0, PI / 2)
      b.shape(1, amber, x + s * 2.14, cy - 0.84, cz, 0.59, 2.29, 0.59, 0, PI / 2)
    }
    if (q.id === 12) {
      b.box(cream, x - 1.97, cy + 0.22, cz - d * 1.22, 1.54, 0.41, 0.38)
      b.box(cream, x - 1.97, cy + 0.22, cz - d * 1.22, 0.41, 1.54, 0.38)
      for (const s of [-1, 1])
        b.shape(
          1,
          s === -1 ? red : leaf,
          x + 2 + s * 0.53,
          cy + 0.14 + s * 0.28,
          cz - d * 1.29,
          0.33,
          0.32,
          0.33,
          0,
          PI / 2,
        )
    }
  } else if (q.id === 13) {
    b.shape(2, 0xf8fff4, x, cy - 0.1, cz, 2.35, 2.35, 2.35)
    b.box(cream, x + 3, cy, cz, 0.14, 6, 0.14)
    b.box(red, x + 4, cy + 2.6, cz, 2, 1, 0.24)
  } else if (q.id === 14) {
    b.box(cream, x, cy, cz, 10, 0.28, 1.42)
    b.box(red, x, cy + 0.45, cz, 1.24, 1.17, 4)
    b.box(glass, x, cy + 0.88, cz + 0.48, 1.02, 0.91, 1.7)
  } else breakEmblem(b, q.id, x, cy, cz, d)
}
// A real service yard with two openings, a workshop and a back lane.
// All the markings fit into the same instanced draw as the road.
function serviceYard(b: Block, x: number, road: number) {
  const z = road - 6,
    teal = 0x5cead0
  b.box(0x44535c, x, 0.055, z - 9.6, 43, 0.21, 19.2)
  b.box(navy, x, 1.06, z - 19.1, 43, 2.1, 0.28)
  b.box(amber, x, 2.17, z - 19.1, 43, 0.12, 0.34)
  b.box(road === marketZ ? 0x9d4d3f : 0x36686e, x, 2.34, z - 3.7, 14, 4.7, 6.5)
  b.box(navy, x, 4.68, z - 3.7, 14.5, 0.35, 6.92)
  b.box(0x67737c, x + 3, 5.28, z - 4, 2.33, 0.78, 1.98)
  b.sign('SERVICE   /   ' + x, x, 4.04, z - 0.27, 6.7, 0.68, 0, '#1c2938', '#ffcf6c')
  for (const d of [-1, 1]) {
    b.box(navy, x + d * 21.45, 1.04, z - 9.6, 0.27, 2, 19.2)
    b.box(amber, x + d * 21.45, 2.05, z - 9.6, 0.34, 0.11, 19.25)
    for (const side of [-1, 1]) {
      b.box(navy, x + d * 3.43, 1.84, z - 3.7 + side * 3.33, 5.86, 3.63, 0.09)
      for (let h = 0; h < 10; h++)
        b.box(0x697c87, x + d * 3.43, 0.4 + h * 0.31, z - 3.7 + side * 3.39, 5.46, 0.25, 0.06)
      b.box(warm, x + d * 3.43, 3.58, z - 3.7 + side * 3.48, 3.33, 0.12, 0.16)
      const dx = x + d * 15 + side * 5.6
      b.box(navy, dx, 1.68, z - 1.2, 0.26, 3.47, 0.34)
      b.box(teal, dx, 2.57, z - 1, 0.19, 1.8, 0.17)
      for (let h = 0; h < 3; h++) {
        b.box(amber, dx, 0.52 + 0.38 * h, z - 1, 0.32, 0.17, 0.28)
        b.box(teal, x + d * 15 + 0.76 * side, 0.194, z - 1.7 - 2 * h, 1.93, 0.035, 0.35, -side * 0.55)
      }
    }
    b.box(navy, x + d * 15, 3.51, z - 1.18, 11.51, 0.19, 0.14)
    b.sign('ALLEY', x + d * 15, 3.61, z - 1, 4.55, 1.04, 0, '#0b343b', '#61ffdf')
    b.sign('EXIT', x + d * 15, 3.61, z - 1.32, 4.55, 1.04, PI, '#0b343b', '#61ffdf')
    for (let j = 0; j < 6; j++)
      b.box(amber, x + d * (0.6 + j * 1.74), 0.18, z - 8.22, 0.68, 0.032, 1.35, 0.44)
  }
}
function fir(b: Block, x: number, z: number, k: number) {
  const h = 4 + k
  b.box(0x584436, x, 0.75, z, 0.35, 1.8, 0.35)
  for (let j = 0; j < 3; j++) {
    const w = h * (0.245 - j * 0.042)
    b.shape(3, [0x1a4947, 0x29594d, 0x3a745b][j], x, h * (0.37 + j * 0.213), z, w, h * 0.44, w)
    if (z < passZ + 7) b.shape(3, 0xedf5f9, x, h * (0.475 + j * 0.213), z, w * 0.76, h * 0.344, w * 0.76)
  }
}
function avenueEnd(b: Block, x: number, z: number, side: number) {
  // The chassis stops at this line. Keep the sidewalks open at either end.
  b.box(metal, x, 0.39, z, 0.16, 0.22, 13.76)
  b.box(navy, x, 0.966, z, 0.16, 0.53, 13.76)
  for (let i = -3; i <= 3; i++) {
    b.box(metal, x - side * 0.145, 0.619, z + i * 2.15, 0.157, 1.238, 0.16)
    b.box(cream, x, 1.26, z + i * 2.15, 0.19, 0.087, 0.186)
    const xx = x - side * (8.1 + (i % 3) * 1.32)
    if (z <= passZ) fir(b, xx, z + i * 3.9, Math.abs(i))
    else tree(b, xx, z + i * 3.9, Math.abs(i))
  }
  for (let i = -10; i <= 10; i++)
    b.box(amber, x + 0.086 * side, 0.966, z + i * 0.651, 0.02, 0.448, 0.27, 0, side * 0.535)
  b.box(metal, x - side * 0.125, 1.528, z, 0.101, 0.78, 0.118)
  b.shape(1, cream, x - side * 0.03, 1.872, z, 0.473, 0.067, 0.473, 0, 0, PI / 2)
  b.shape(1, red, x, 1.872, z, 0.413, 0.075, 0.413, 0, 0, PI / 2)
  b.box(cream, x + side * 0.044, 1.872, z, 0.018, 0.146, 0.559)
}

function avenue(root: T.Group, start: number, end: number, road: number) {
  const b = new Block(root),
    x = (start + end) / 2,
    w = end - start
  b.box(asphalt, x, -0.067, road, w, 0.134, 13.96)
  if (start === west) avenueEnd(b, west, road, 1)
  if (end === east) avenueEnd(b, east, road, -1)
  if (road === marketZ && crossDistance(x) > 17 && !atYard(x, road, 2)) regatta(b, x, road, 7.75)
  for (const yard of serviceYards)
    if (yard.road === road && yard.x >= start && yard.x < end) serviceYard(b, yard.x, road)
  for (let xx = start + 1.8; xx < end; xx += 3.75) {
    if (crossDistance(xx) < 8.6) continue
    for (const d of [-1, 1]) {
      b.box(amber, xx, 0.016, road + 0.112 * d, 2.55, 0.024, 0.077)
      b.box(cream, xx, 0.023, road + d * 6.45, 3.8, 0.021, 0.09)
      b.box(stone, xx, 0.041, road + d * 9.29, 3.75, 0.19, 4.7)
      b.box(cream, xx, 0.137, road + d * 7.02, 3.72, 0.02, 0.22)
      b.box(0xa29885, xx, 0.14, road + d * 9.3, 0.032, 0.011, 4.55)
    }
  }
  for (const d of [-1, 1]) {
    const buildings = places.filter((q) => q.road === road && Math.sign(q.z - q.road) === d)
    for (const q of buildings) if (q.id !== precinct && q.x >= start && q.x < end) venue(b, q)
    for (let xx = start + 7.5; xx < end; xx += 15) {
      const j = Math.abs(Math.floor(xx * 3.5 + road * 11))
      if (
        (d < 0 && atYard(xx, road, 7.1)) ||
        crossDistance(xx) < 15 ||
        buildings.some((q) => Math.abs(q.x - xx) < (q.id === precinct ? 28 : 20))
      )
        continue
      if (road <= passZ) {
        fir(b, xx - 2, road + 14.3 * d, j % 5)
        fir(b, xx + 3, road + 20 * d, (j + 3) % 5)
        if (j % 3 === 0) mountainCabin(b, xx + 4, road + 15.8 * d, d)
        continue
      }
      if (j % 5 !== 1) flats(b, xx, road + 12.04 * d, 13.57, d, j)
      else {
        tree(b, xx - 4, road + 14 * d, j)
        tree(b, xx + 4, road + 15 * d, j + 1)
        b.box(leaf, xx, 0.13, road + 17 * d, 13.8, 0.22, 11)
        b.box(0x774333, xx, 0.58, road + 11.78 * d, 2.88, 0.17, 0.65)
        b.box(0x774333, xx, 0.83, road + 12 * d, 2.88, 0.77, 0.19)
      }
    }
    for (let xx = start + 10; xx < end; xx += 24) {
      const seed = fixtureSeed(xx, road, d)
      if (seed === undefined) continue
      lamp(b, xx, road + 7.49 * d, d)
      stormDrain(b, xx, road, d)
      curb(b, xx, road + 10.85 * d, d, seed)
    }
    for (let xx = start + 17; xx < end; xx += 32) {
      if (crossDistance(xx) < 23 || (d < 0 && road === marketZ) || road <= ridgeZ) continue
      const h = 9 + Math.abs((xx * 1023) % 24),
        z = road + d * 39
      b.box(0x5f737f, xx, h / 2, z, 23, h, 18)
      for (let yy = 5; yy < h; yy += 3.7) b.box(0x384e63, xx, yy, z - d * 9.1, 21, 1.35, 0.23)
    }
  }
  b.finish()
  return b
}
function junction(b: Block, x: number, z: number, coast: boolean) {
  // Cover both corners where the curved coastal pavement meets the
  // straight connector. Keep this patch just below the road markings.
  if (coast) b.box(asphalt, x, -0.174, z - 6.5, 19.61, 0.27, 9)
  for (let j = -4; j <= 4; j++) {
    b.box(cream, x + j * 1.32, 0.029, z - 9.4, 0.71, 0.018, 1.87)
    if (!coast) b.box(cream, x + j * 1.32, 0.029, z + 9.4, 0.71, 0.018, 1.87)
    for (const s of [-1, 1]) {
      const xx = x + s * 9.3
      b.box(cream, xx, 0.032, (coast ? roadZ(xx) : z) + j * 1.23, 1.55, 0.022, 0.56)
    }
  }
  for (const side of [-1, 1]) {
    const xx = x + side * 8.25,
      zz = (coast ? roadZ(xx) : z) - (coast ? 8.27 : side * 8.27)
    b.shape(1, metal, xx, 1.64, zz, 0.111, 3.28, 0.111)
    b.shape(1, metal, xx, 4.8, zz, 0.111, 1.76, 0.111)
    b.box(metal, xx - side * 2, 5.52, zz, 4, 0.13, 0.13)
    b.box(navy, xx - side * 3.9, 4.86, zz, 0.69, 1.56, 0.37)
    for (const n of [-1, 0, 1])
      b.shape(
        1,
        n === 1 ? 0x9c4a43 : n === 0 ? 0xffb524 : 0x6ef1a5,
        xx - side * 3.9,
        4.89 + n * 0.44,
        zz,
        0.17,
        0.428,
        0.17,
        0,
        PI / 2,
      )
    const cross = crossNames[crossRoads.indexOf(x)]
    const name = coast ? cross : roadNames[1 + streets.indexOf(z)]
    b.sign(name, xx, 3.61, zz, 3.73, 0.56, (-side * PI) / 2, '#176344')
    for (const s of [-1, 1]) {
      b.box(navy, xx, 3.61 + 0.31 * s, zz, 0.16, 0.071, 3.91)
      b.box(navy, xx, 3.61, zz + 1.91 * s, 0.16, 0.56, 0.101)
    }
    if (!coast) {
      b.box(metal, xx, 3.035, zz, 3.74, 0.535, 0.14)
      b.sign(cross, xx, 3.035, zz + side * 0.081, 3.65, 0.48, side > 0 ? 0 : PI, '#1b5272')
    }
  }
}
function connector(root: T.Group, x: number, centre: number, reach: number) {
  const b = new Block(root)
  const tip = roadZ(x)
  for (let zz = summitZ - 1.7; zz < tip + 1; zz += 3.35) {
    const end = Math.min(zz + 3.35, tip + 1)
    if (Math.abs(zz - centre) > reach + 4) continue
    const mid = (zz + end) / 2,
      theta = -slope(mid),
      len = (end - zz) / Math.cos(theta)
    b.box(asphalt, x, -0.118, mid, crossWidth * 2 + 0.08, 0.214, len + 0.09, 0, theta)
    if (Math.abs(mid - nearestRow(mid)) < 9.15 || mid > tip - 7) continue
    for (const d of [-1, 1]) {
      b.box(amber, x + 0.115 * d, 0.019, mid, 0.067, 0.02, len * 0.813, 0, theta)
      b.box(cream, x + 6.37 * d, 0.022, mid, 0.076, 0.02, len + 0.026, 0, theta)
      b.box(stone, x + 9.048 * d, 0.041, mid, 4.56, 0.19, len + 0.033, 0, theta)
      b.box(cream, x + 6.93 * d, 0.14, mid, 0.19, 0.015, len + 0.012, 0, theta)
      if (mid < ridgeZ - 8) {
        b.box(0x607487, x + d * 10.89, 0.739, mid, 0.13, 0.32, len + 0.029, 0, theta)
        b.box(metal, x + d * 10.89, 0.4, mid, 0.147, 0.84, 0.195)
        b.box(amber, x + d * 10.8, 0.78, mid, 0.034, 0.084, 0.246)
      }
    }
  }
  for (const zz of [...streets, tip]) if (Math.abs(zz - centre) <= reach + 14) junction(b, x, zz, zz === tip)
  for (let zz = summitZ + 32; zz < tip - 22; zz += 14) {
    if (Math.abs(zz - centre) > reach + 18) continue
    if (Math.abs(zz - nearestRow(zz)) < 26) continue
    for (const d of [-1, 1]) {
      const xx = x + d * 14.2
      if (zz < ridgeZ) {
        fir(b, xx + d * 2, zz, Math.abs(zz) % 5)
        fir(b, xx + d * 7, zz + 3, Math.abs(x + zz) % 5)
        continue
      }
      tree(b, xx, zz, Math.abs(Math.floor(x + zz)))
      if ((zz + x) % 3 !== 0) {
        const h = 5 + (Math.abs(zz * x) % 7)
        const house = xx + d * 9.4
        if (x === crossRoads[0] && d < 0 && zz === -61) fishHouse(b, house, zz)
        else warehouse(b, house, zz, d, h, frontages[Math.abs(zz + x) % frontages.length])
      }
    }
  }
  // End markers keep the north edge readable, even in heavy fog.
  if (Math.abs(summitZ - centre) <= reach + 16) {
    b.box(0xa4a18f, x, 1.21, summitZ - 15.5, 23.4, 2.4, 1.02)
    b.sign('←   SUMMIT     •     LOOKOUT   →', x, 2.58, summitZ - 14.96, 8.9, 0.99, 0, '#145047')
  }
  b.finish()
  return b
}
export class Districts {
  root: T.Group
  private blocks = new Map<string, Block>()
  private paradeKey = ''
  private clerks: JobClerks
  private marker: T.Group
  private lastX = -1000
  private lastZ = -1000
  constructor(scene: T.Scene) {
    this.root = group(scene)
    this.clerks = new JobClerks(this.root)
    const land = new Block(this.root)
    // Main roads are level. Climbing connectors and the terrain under
    // them use the same grade, including the intermediate village.
    land.box(0x7e9b71, (west + east) * 0.5, -0.55, -279, east - west + 194, 1, 454)
    for (let z = summitZ - 99; z < -497; z += 4) {
      const pitch = -slope(z)
      land.box(
        z < passZ + 7 ? 0xd6e5e8 : 0x62895c,
        (west + east) * 0.5,
        -0.535,
        z,
        east - west + 264,
        0.91,
        4.14 / Math.cos(pitch),
        0,
        pitch,
      )
    }
    for (let i = -2; i <= 47; i++) {
      const x = 39 * i,
        z = summitZ - 48 - Math.abs(Math.sin(i * 5.477)) * 34,
        r = 24 + Math.sin(i * 22.35) * 12
      land.shape(3, 0xaec3d3, x, r * 0.7, z, 42, r * 1.8, 38)
      land.shape(3, 0xfcfcff, x, r * 1.25, z, 18, r * 0.83, 16)
    }
    land.finish()
    this.marker = group(this.root)
    for (const d of [-1, 1]) {
      const a = new T.Mesh(shapes[0], new T.MeshBasicMaterial({ color: amber }))
      a.position.x = d * 0.44
      a.scale.set(1.25, 0.32, 0.24)
      a.rotation.z = d * 0.62
      this.marker.add(a)
    }
  }
  update(w: World, p: Point, low: boolean, time: number, framing = false) {
    this.root.visible = !!w.city && !w.jail && w.step !== 'house' && p.z < 30
    if (!this.root.visible) return
    const fair = w.city!.fair
    const paradeKey = fair ? 'parade/' + fair.site + '/' + fair.season + '/' + (fair.result || 'open') : ''
    if (this.paradeKey !== paradeKey || Math.hypot(p.x - this.lastX, p.z - this.lastZ) > 5) {
      this.paradeKey = paradeKey
      this.lastX = p.x
      this.lastZ = p.z
      for (const b of this.blocks.values()) b.root.visible = false
      const radius = low ? 131 : 172
      const maybe = (id: string, make: () => Block) => {
        let b = this.blocks.get(id)
        if (!b) b = make()
        else this.blocks.delete(id)
        this.blocks.set(id, b)
        b.root.visible = true
      }
      if (fair && Math.abs(p.x - fair.cross) < radius + 45 && p.z > -radius - 126) {
        maybe(paradeKey, () => {
          const b = new Block(this.root)
          dressParade(b, fair)
          b.finish()
          return b
        })
      }
      for (const k of [53, 54]) {
        const q = place(k)
        if (Math.hypot(p.x - q.x, p.z - q.z) < radius + 16)
          maybe('pier' + k, () => {
            const b = new Block(this.root)
            venue(b, q)
            b.finish()
            return b
          })
      }
      if (p.x < radius + 89 && p.z > -radius - 85)
        maybe('start', () => {
          const b = new Block(this.root)
          harbourStart(b)
          b.finish()
          return b
        })
      // A full connector runs from the quay to the summit. Reuse a
      // moving section large enough to cover the fog radius even at
      // the edge of the cell, with a little room for the movement gate.
      const centre = Math.round(p.z / 128) * 128
      for (const x of crossRoads)
        if (Math.abs(x - p.x) < radius + 16 && p.z < roadZ(x) + radius)
          maybe('C' + x + '/' + centre + '/' + radius, () => connector(this.root, x, centre, radius + 76))
      for (const road of streets)
        if (Math.abs(road - p.z) < radius + 28)
          for (let left = west; left < east; left += 120) {
            if (left - p.x > radius || p.x - left > radius + 120) continue
            maybe(road + '/' + left, () => avenue(this.root, left, Math.min(east, left + 120), road))
          }
      // Keep a little room for turning around, but don't let a full tour
      // leave every sign texture and instance buffer in a phone's GPU.
      if (this.blocks.size > (low ? 15 : 22))
        for (const [id, b] of this.blocks) {
          if (b.root.visible) continue
          b.release()
          this.blocks.delete(id)
          if (this.blocks.size <= (low ? 15 : 22)) break
        }
    }
    const customers = w.crossings?.filter(a => a.order !== undefined)
    for (const b of this.blocks.values()) if (b.root.visible) b.approach(p, time === 0, customers)
    const q = place(w.city!.pin)
    this.clerks.update(p, time)
    const pins = w.city!.streetPins
    const person = pins && streetTarget(w, Number(Object.keys(pins)[0]))
    const target = person?.venue === q.id ? person : q
    const distance = dist(p, target)
    this.marker.visible =
      w.step === 'road' && !w.raid && !w.incident && distance > (framing ? 23 : 5.6) && distance < 118 && (!!person || available(w, q.id))
    if (this.marker.visible) {
      this.marker.position.set(
        target.x,
        (q.kind === 'job' ? 5.52 : q.id >= 47 ? 2.65 : 3.3) + Math.sin(time / 310) * 0.19 + rise(target.z),
        target.z,
      )
      this.marker.rotation.y = Math.atan2(p.x - target.x, p.z - target.z)
    }
  }
}
