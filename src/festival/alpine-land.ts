import * as T from 'three'
import {
  altitude,
  bend,
  clamp,
  curve,
  flight,
  heading,
  powder,
  sample,
  snow,
  surface,
  foamLine,
  curlAt,
  towDistance,
  towLead,
  wakeRidge,
  water,
  type Run,
} from '../../shared/festival/alpine-course'
import type { Rider } from '../../shared/festival/alpine'
import { fjordFloor } from '../../shared/festival/alpine-flight'
export { fjordFloor }
import { group } from '../art'
import { ModelKit } from './kit'

const { cos, sin, PI, max, min, abs } = Math
const tau = PI * 2
export function track(r: Run, s: number, x: number, y = 0, t = 0) {
  return new T.Vector3(bend(r, s) + x, surface(r, s, x, t) + y, -s)
}
export function place(g: T.Object3D, r: Run, s: number, x: number, y = 0, t = 0) {
  g.position.copy(track(r, s, x, y, t))
  g.rotation.y = -heading(r, s)
}
export const coral = 0xf04a35,
  sunny = 0xffb51c,
  ice = 0xd7f6ff,
  ink = 0x102c46,
  cream = 0xfff4d3,
  mint = 0x16d9be

// Repeated landscape details share buffers and draw calls, including their
// colours. A single slalom run can have several thousand trees and markers.
class Grove {
  pin = new T.Object3D()
  parts: { matrix: T.Matrix4; color: T.Color }[][] = [[], [], [], [], []]
  add(
    kind: number,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    turn = 0,
    pitch = 0,
    roll = 0,
  ) {
    const g = this.pin
    g.position.set(x, y, z)
    g.scale.set(w, h, d)
    g.rotation.set(pitch, turn, roll, 'YXZ')
    g.updateMatrix()
    this.parts[kind].push({ matrix: g.matrix.clone(), color: new T.Color(color) })
  }
  box(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    turn = 0,
    pitch = 0,
    roll = 0,
  ) {
    this.add(0, c, x, y, z, w, h, d, turn, pitch, roll)
  }
  rock(c: number, x: number, y: number, z: number, w: number, h: number, d: number, turn = 0) {
    this.add(2, c, x, y, z, w, h, d, turn)
  }
  cone(c: number, x: number, y: number, z: number, w: number, h: number, d: number, turn = 0) {
    this.add(1, c, x, y, z, w, h, d, turn)
  }
  fir(x: number, y: number, z: number, h: number, cold: boolean, u: number) {
    this.box(0x553833, x, y + h * 0.25, z, 0.076 * h, h * 0.52, h * 0.076)
    const green = u < 0.45 ? 0x143f4a : u < 0.7 ? 0x1c5654 : 0x207267
    this.cone(green, x, y + h * 0.48, z, h * 0.238, h * 0.58, h * 0.23, u)
    this.cone(cold ? 0xc6dcee : 0x429063, x, y + h * 0.548, z, h * 0.215, h * 0.48, h * 0.21, u)
    this.cone(green, x, y + h * 0.722, z, h * 0.17, h * 0.56, h * 0.16, u)
    this.cone(cold ? 0xfff8ed : 0x429366, x, y + h * 0.813, z, h * 0.134, h * 0.398, h * 0.13, u)
  }
  house(x: number, y: number, z: number, u: number, w: number, cold = false) {
    const tint = [0xa73233, 0xdc5b36, 0x169891, 0x3e6fb3, 0xe1a438, 0xcb536d][Math.floor(u * 6)]
    this.box(tint, x, y + w * 0.38, z, w, w * 0.78, w * 0.86)
    this.box(cold ? 0xf7f9ff : 0x233546, x, y + w * 0.842, z, w * 1.1, w * 0.625, w * 0.625, 0, PI * 0.25)
    this.box(0x803929, x - w * 0.31, y + w * 1.104, z, w * 0.114, w * 0.42, w * 0.13)
    this.box(cream, x, y + w * 0.728, z, w * 1.02, w * 0.068, w * 0.885)
    for (const side of [-1, 1]) {
      this.box(0xffdf90, x + side * w * 0.286, y + w * 0.428, z + w * 0.436, w * 0.19, w * 0.195, 0.085)
      this.box(0xffe2a3, x + side * w * 0.505, y + w * 0.437, z, w * 0.05, w * 0.22, w * 0.23)
    }
    this.box(0x412f3b, x, y + w * 0.238, z + w * 0.437, w * 0.183, w * 0.49, 0.104)
  }
  trawler(x: number, z: number, color: number) {
    this.box(ink, x, 0.33, z, 2.66, 0.952, 5.72)
    this.box(color, x, 0.53, z, 2.74, 0.46, 5.88)
    this.box(cream, x, 0.83, z, 2.81, 0.163, 5.93)
    this.box(cream, x, 1.343, z - 0.37, 2.21, 0.994, 2.593)
    this.box(0x164567, x, 1.789, z - 0.41, 2.24, 0.585, 2.661)
    this.box(cream, x, 2.14, z - 0.415, 2.52, 0.182, 2.97)
    this.box(ink, x, 3.007, z - 0.73, 0.108, 1.67, 0.114)
    this.box(coral, x + 0.447, 3.588, z - 0.73, 0.848, 0.524, 0.078)
    for (const side of [-1, 1]) {
      this.box(cream, x + side * 0.7, 1.72, z + 0.923, 0.077, 0.78, 0.084)
      this.add(3, coral, x + side * 1.34, 0.794, z + 1.58, 0.192, 0.801, 0.192)
    }
  }
  lighthouse(x: number, y: number, z: number, h: number) {
    this.add(3, cream, x, y + h * 0.44, z, h * 0.117, h * 0.88, h * 0.117)
    for (const f of [0.31, 0.63]) {
      const radius = h * (0.125 - f * 0.039)
      this.add(3, coral, x, y + h * f, z, radius, h * 0.143, radius)
    }
    this.add(3, ink, x, y + h * 0.873, z, h * 0.148, h * 0.063, h * 0.148)
    this.add(3, 0xffd97c, x, y + h * 0.97, z, h * 0.097, h * 0.158, h * 0.097)
    this.cone(coral, x, y + h * 1.108, z, h * 0.14, h * 0.16, h * 0.14)
    for (const s of [-1, 1])
      this.box(ink, x + s * h * 0.077, y + h * 0.969, z + h * 0.059, h * 0.017, h * 0.17, h * 0.023)
    this.box(ink, x, y + h * 1.22, z, h * 0.013, h * 0.11, h * 0.013)
  }
  build(kit: ModelKit, root: T.Object3D, span = 0) {
    const slices: { cloud: T.InstancedMesh; s: number }[] = []
    const mat = kit.keep(new T.MeshStandardMaterial({ roughness: 0.93, flatShading: true }))
    const shapes = [
      new T.BoxGeometry(),
      new T.ConeGeometry(1, 1, 7),
      new T.DodecahedronGeometry(1),
      new T.CylinderGeometry(0.7, 1, 1, 12),
      new T.IcosahedronGeometry(1, 0),
    ]
    shapes.forEach((shape, index) => {
      const entries = this.parts[index]
      kit.keep(shape)
      if (!entries.length) return
      const chunks = new Map<number, typeof entries>()
      for (const entry of entries) {
        const key = span ? Math.floor(-entry.matrix.elements[14] / span) : 0
        const bucket = chunks.get(key) ?? []
        bucket.push(entry)
        chunks.set(key, bucket)
      }
      for (const [key, bucket] of chunks) {
        const cloud = kit.keep(new T.InstancedMesh(shape, mat, bucket.length))
        bucket.forEach((q, j) => {
          cloud.setMatrixAt(j, q.matrix)
          cloud.setColorAt(j, q.color)
        })
        root.add(cloud)
        slices.push({ cloud, s: key * span })
      }
    })
    return (s: number) => {
      for (const slice of slices) slice.cloud.visible = slice.s + span > s - 26 && slice.s < s + span * 2.72
    }
  }
}

// A camera-centred, hand-coloured dome gives the fog a matching horizon.
// All closer peaks, trees, houses and cliffs have genuine depth and parallax.
function sky(kit: ModelKit, scene: T.Scene, r: Run, seed: number) {
  const root = group(scene)
  const sunset = r.stop === 54 || r.stop === 56 || r.stop === 58
  const horizon = sunset ? 0xffd299 : snow(r) ? 0xe1f3ff : 0xffeed2
  const zenith = sunset ? 0x435396 : snow(r) ? 0x227db3 : 0x057ca7
  const middle = sunset ? 0xed9085 : 0x69caef
  scene.background = new T.Color(horizon)
  scene.fog = new T.FogExp2(horizon, flight(r) ? 0.0042 : water(r) ? 0.008 : 0.0089)
  const geo = new T.SphereGeometry(550, 50, 50)
  const arr: number[] = []
  const pos = geo.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const height = pos.getY(i) / 550
    const c = new T.Color(horizon)
      .lerp(new T.Color(middle), curve(height / 0.31))
      .lerp(new T.Color(zenith), curve((height - 0.184) / 0.53))
    c.toArray(arr, i * 3)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(arr, 3))
  kit.mesh(
    root,
    geo,
    new T.MeshBasicMaterial({ fog: false, side: T.BackSide, vertexColors: true, depthWrite: false }),
  ).renderOrder = -10
  const tex = kit.paint(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128)
    g.addColorStop(0, '#fffef5')
    g.addColorStop(0.225, '#ffffe0')
    g.addColorStop(0.24, '#ffdd85a5')
    g.addColorStop(0.43, '#ffe58f4e')
    g.addColorStop(1, '#ffbf6b00')
    c.fillStyle = g
    c.fillRect(0, 0, 256, 256)
  })
  const sun = new T.Sprite(
    kit.keep(new T.SpriteMaterial({ map: tex, transparent: true, fog: false, depthWrite: false })),
  )
  sun.position.set(sunset ? -97 : 124, sunset ? 62 : 103, -363)
  sun.scale.setScalar(173)
  root.add(sun)
  for (let layer = 0; layer < 3; layer++) {
    const a: number[] = [],
      c: number[] = []
    const distance = 330 - layer * 37
    const top = (j: number) => {
      const turn = (j * tau) / 88
      const y =
        distance *
        (0.128 + 0.09 * sin(turn * 4 + layer) + 0.24 * sample(seed + layer, j % 88) - layer * 0.144)
      const height = water(r) ? y * 0.36 : snow(r) ? y * 0.79 - distance * 0.055 : y * 0.91
      return new T.Vector3(sin(turn) * distance, height, cos(turn) * distance)
    }
    const color = new T.Color(sunset ? 0x673d68 : 0x356393).lerp(new T.Color(horizon), 0.734 - layer * 0.157)
    for (let j = 0; j < 88; j++) {
      const q = top(j),
        p = top(j + 1)
      const b = color.clone().multiplyScalar(0.91 + 0.2 * sample(seed, j + 490))
      const toe = new T.Color(horizon).lerp(color, 0.28)
      const cap = water(r) ? b : new T.Color(0xfffaf4).lerp(b, layer === 0 ? 0.173 : 0.42)
      const face = (x: T.Vector3, y: T.Vector3, z: T.Vector3, u: T.Color, v: T.Color, w: T.Color) => {
        a.push(x.x, x.y, x.z, y.x, y.y, y.z, z.x, z.y, z.z)
        c.push(u.r, u.g, u.b, v.r, v.g, v.b, w.r, w.g, w.b)
      }
      const left = q.clone()
      left.y -= 32 + sample(seed, (j % 88) + 1409) * 32
      const right = p.clone()
      right.y -= 32 + sample(seed, ((j + 1) % 88) + 1409) * 32
      const mid = q.clone().lerp(p, 0.47)
      mid.y -= 14 + sample(seed, j + 1452) * 18
      const snowcap = !water(r) && layer < 2 && max(q.y, p.y) > 2
      face(q, p, mid, snowcap ? cap : b, snowcap ? cap : b, snowcap ? cap : b)
      face(q, left, mid, b, toe, b)
      face(mid, right, p, b, toe, b)
      face(left, mid, right, toe, b, toe)
      const lo = q.clone(),
        hi = p.clone()
      lo.y = hi.y = -280
      const deep = color.clone().lerp(toe, 0.6)
      face(left, right, lo, toe, toe, deep)
      face(right, hi, lo, toe, deep, deep)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(a, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3))
    kit.mesh(
      root,
      g,
      new T.MeshBasicMaterial({ fog: false, vertexColors: true, side: T.DoubleSide, depthWrite: false }),
    ).renderOrder = -6 + layer
  }
  const cloudMat = kit.keep(
    new T.MeshBasicMaterial({
      color: sunset ? 0xffddbc : 0xfffaf3,
      fog: false,
      transparent: true,
      opacity: 0.61,
      depthWrite: false,
    }),
  )
  const cloud = kit.keep(new T.InstancedMesh(kit.keep(new T.IcosahedronGeometry(1, 1)), cloudMat, 98))
  const pin = new T.Object3D()
  for (let i = 0; i < 98; i++) {
    const j = Math.floor(i / 7),
      n = i % 7
    pin.position.set(
      -413 + j * 65 + n * 9,
      46 + sample(seed, 300 + j) * 95 + sample(seed, i + 120) * 10,
      -260 - sample(seed, j) * 24,
    )
    pin.scale.set(24, 1 + 9 * sin((n * PI) / 7), 18)
    pin.updateMatrix()
    cloud.setMatrixAt(i, pin.matrix)
  }
  root.add(cloud)
  scene.add(new T.HemisphereLight(sunset ? 0xfff0e2 : 0xdcf4ff, water(r) ? 0x7ea69e : 0x91adc3, 1.72))
  const light = new T.DirectionalLight(sunset ? 0xffd5ac : 0xffedc9, 2.26)
  light.position.set(sunset ? -6 : 4, 7, 5)
  scene.add(light)
  return root
}

function base(r: Run, s: number, x: number) {
  if (flight(r)) return fjordFloor(r, s, x)
  if (water(r)) return 0
  const d = abs(x)
  if (r.stop === 57) return altitude(r, s) + min(1.56, max(0, d - 2.9) ** 2 * 0.28) + max(0, d - 6) * 0.35
  if (r.stop === 56) return altitude(r, s) + min(3.88, max(0, d - 5) ** 2 * 0.15) + max(0, d - 10) * 0.21
  return surface(r, s, x, 0) + max(0, d - 10) * 0.29
}

function ground(kit: ModelKit, scene: T.Scene, r: Run, seed: number) {
  if (water(r)) return
  const air = flight(r)
  const far = r.length + 85
  const step = air ? 3.2 : 1.25
  const offsets = air
    ? [-145, -72, -39, -32, -28, -22, -17, -12, -8, -2, 0, 2, 8, 12, 17, 22, 28, 32, 39, 72, 145]
    : [
        -130,
        -56,
        -34,
        -24,
        -18,
        -15,
        -12,
        ...Array.from({ length: 45 }, (_, i) => i * 0.5 - 11),
        12,
        15,
        18,
        24,
        34,
        56,
        130,
      ]
  const rows = Math.ceil((far + 55) / step),
    cols = offsets.length
  const position: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  for (let j = 0; j <= rows; j++) {
    const s = -55 + j * step
    for (let k = 0; k < cols; k++) {
      const x = offsets[k],
        u = sample(seed, 471 + j * 43 + k)
      let y = base(r, s, x)
      const d = abs(x)
      if (d > r.edge + 2) y += min(8, (d - r.edge - 2) * 0.23) * (u - 0.48)
      const loose = powder(r, s, x)
      if (loose) y += (u - 0.65) * loose * 0.092
      position.push(bend(r, s) + x, y, -s)
      let shade = air ? 0x5d7e73 : 0xddeef9
      if (air) {
        if (y > altitude(r, 0) * 0.75) shade = 0xc2d9e0
        else if (y > 7) shade = d < 30 ? 0x565164 : 0x3a7566
        else shade = 0xcfa879
        if (s < 6) shade = d <= 11 ? 0xb2c694 : 0x769675
      } else {
        if (r.stop === 57 && d < 4.62) shade = 0x8dc9ea
        else if (d > r.edge) shade = 0xa6c9e4
        else if (k % 4 < 2) shade = 0xc0dfef
        if (!air && d > r.edge + 15) shade = 0x6c8999
      }
      const c = new T.Color(shade).multiplyScalar(0.92 + u * 0.1)
      if (loose) c.lerp(new T.Color(u > 0.22 ? 0xf5fcff : 0xdae8ff), loose * 0.95)
      c.toArray(colors, colors.length)
      if (j && k) {
        const q = j * cols + k
        indices.push(q - cols - 1, q - cols, q, q - cols - 1, q, q - 1)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  kit.mesh(
    scene,
    g,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: T.DoubleSide, flatShading: air }),
  )
  const rowIndices = (cols - 1) * 6
  // The draw range moves in whole rows to keep geometry completely static.
  return (s: number) => {
    const first = max(0, Math.floor((s + 29) / step))
    const last = min(rows, Math.ceil((s + (air ? 577 : 306)) / step))
    g.setDrawRange(first * rowIndices, (last - first) * rowIndices)
  }
}

function coastline(kit: ModelKit, scene: T.Scene, r: Run, seed: number, low: boolean) {
  const g = new Grove()
  const iceRun = r.stop === 57,
    air = flight(r)
  const texture = (j: number) => sample(seed, j + 600)
  for (let j = 0; j < (r.length + 100) / 4; j++) {
    const s = j * 4 - 35,
      centre = bend(r, s)
    for (const side of [-1, 1]) {
      const k = j * 9 + (side > 0 ? 1182 : 0)
      const a = texture(k),
        b = texture(k + 1),
        u = texture(k + 2)
      if (water(r)) {
        const shore = side === 1
        const x = centre + side * (shore ? 23 + b * 3 : 38 + b * 17)
        if (shore || j % 10 < 5) {
          const h = shore ? 4 + a * 3 : 3 + 9 * a
          const color = shore ? 0x8e765b : 0x735c56
          g.rock(color, x, -0.8, -s, 8, h, 10, b * PI)
          g.rock(0x5c915c, x + 0.4, h * 0.6, -s, 6, h * 0.27, 7, b * PI)
          if (j % 4 === 1) g.fir(x + 2, h * 0.77, -s, 4 + b * 5, false, a)
          if (shore && j % 3 === 0 && a > 0.18) g.house(x, h * 0.73, -s, u, 4.7 + u * 2.3)
          if (shore && j % 6 === 0) g.fir(x + 4, h * 0.713, -s + 1, 6 + 4 * b, false, a)
          if (!shore && j % 14 === 2) g.trawler(centre - 18 - b * 5, -s, j % 4 ? 0xbd5342 : 0x39a0ab)
          if (j % 27 === 10) g.lighthouse(x - side * 3, h * 0.58, -s, 11 + a * 5)
          if (shore) {
            g.rock(j % 2 === 0 ? 0x727176 : 0x555465, x - 7, 0.38, -s, 2.8 + a, 1 + b * 2, 2.7, b * 6)
            if (j % 16 === 2) {
              g.box(0xa27953, x - 9, 1.2, -s, 10, 0.52, 3.5)
              if (j % 32 === 2) g.trawler(x - 9, -s + 5.4, 0x2f7fa5)
              for (let q = 0; q < 3; q++)
                for (const sign of [-1, 1])
                  g.box(0x634434, x - 13 + q * 3, 0, -s + sign * 1.45, 0.42, 3.7, 0.42)
            }
          }
        }
        continue
      }
      if (air) {
        if (s < 9 || s > r.length - 19) continue
        const x = side * (30 + 11 * a)
        const h = base(r, s, x),
          c = h > altitude(r, 0) * 0.63
        if (j % 3 === 0)
          g.rock(c ? 0xc9dfe3 : 0x645c64, centre + x, h - 7, -s, 6 + b * 7, 6 + a * 7, 9, u * 2)
        if (j % 2 === 0 || !low) g.fir(centre + x, h - 1, -s, 4.4 + b * 7, c, u)
        if (j % 16 === 8) g.house(centre + x, h - 1, -s, u, 6.8, c)
        if (j % 23 === 16) g.lighthouse(centre + x, h - 1, -s, 12)
        if (j % 24 === 12 && side === (j % 48 === 12 ? -1 : 1)) {
          // Follow the actual face of the ravine all the way to the inlet.
          for (let p = 0; p < 6; p++) {
            const at = s + p * 0.72 - 2
            let prevX = 8.5,
              prevY = 0.11
            const origin = bend(r, at)
            g.rock(0xd7f8ec, origin + side * prevX, 0.213, -at, 1.87, 0.656, 0.824)
            for (let n = 1; n <= 10; n++) {
              const x = 8.5 + n * 2.07
              const y = base(r, at, side * (x + 1.76)) + 0.614
              const dy = y - prevY
              const angle = -side * Math.atan2(x - prevX, dy)
              g.box(
                p % 2 ? 0x65b6d7 : 0x92dce6,
                origin + side * (prevX + x) * 0.5,
                (prevY + y) * 0.5,
                -at,
                0.56,
                Math.hypot(dy, x - prevX) + 0.47,
                0.787,
                0,
                0,
                angle,
              )
              prevX = x
              prevY = y
            }
          }
        }
        continue
      }
      const x = side * (r.edge + 3.7 + a * 7)
      const y = base(r, s, x)
      if (j % 16 === 6) g.house(centre + x, y - 1.25, -s, u, 6.6, true)
      else if (j % 4 === 0)
        g.rock(0x657786, centre + x, y - 0.3, -s, 1 + 2 * b, 1.1 + a * 2.8, 1.3 + b * 1.4, a * 4)
      else g.fir(centre + x, y - 0.69, -s, 4.4 + a * 6, true, u)
      for (let k = 0; k < (low ? 1 : 3); k++) {
        const d = side * (r.edge + 9 + texture(3400 + j * 5 + k) * 18)
        const q = s + texture(4604 + k * 4 + j) * 3
        g.fir(bend(r, q) + d, base(r, q, d) - 1, -q, 6 + a * 8, true, b)
      }
      const xx = side * (r.edge + 0.6)
      const yy = base(r, s, xx)
      if (iceRun) {
        const pitch = Math.atan((base(r, s + 2, xx) - base(r, s - 2, xx)) * 0.25)
        const scale = Math.hypot(4, bend(r, s + 2) - bend(r, s - 2)) / cos(pitch)
        const turn = -heading(r, s)
        g.box(
          j % 4 < 2 ? 0xc6404a : 0xf1fbff,
          centre + xx,
          yy + 0.44,
          -s,
          0.56,
          0.97,
          scale + 0.28,
          turn,
          pitch,
        )
        g.box(0x193757, centre + xx, yy + 0.96, -s, 0.59, 0.12, scale + 0.25, turn, pitch)
      } else if (j % 2 === 0) {
        g.box(coral, centre + xx, yy + 0.42, -s, 0.104, 1.23, 0.104)
        g.box(0xffefae, centre + xx, yy + 0.91, -s, 0.148, 0.3, 0.144)
      }
      const width = 1 + b * 2
      g.box(
        0x97c5df,
        centre + side * (r.edge - 1.34 * a),
        base(r, s, side * (r.edge - 1.34 * a)) + 0.052,
        -s,
        0.04 + u * 0.15,
        0.044,
        width,
        -heading(r, s),
        -0.24,
      )
    }
  }
  const goal = bend(r, r.length)
  if (air) {
    g.rock(0xeacc91, goal, -1.67, -r.length - 8, 44, 1.8, 30)
    for (const side of [-1, 1]) {
      g.house(goal + side * 23, 0.12, -r.length - 15, side === 1 ? 0.73 : 0.24, 7)
      g.fir(goal + side * 16, 0.16, -r.length - 11, 8, false, 0.52)
    }
    g.lighthouse(goal + 32, 0, -r.length - 22, 16)
    for (let j = 1; j < 4; j++) {
      const s = r.length * (j * 0.222 + 0.032),
        y = altitude(r, s) + 16,
        x = bend(r, s)
      if (r.stop === 59 && j !== 2) {
        // The flight corridor stays open beneath each natural rock span.
        for (let k = -8; k <= 8; k++) {
          const h = y + 8 - 6 * (k / 8) ** 2
          g.rock(k % 2 ? 0x6b6d81 : 0x747985, x + k * 4.11, h, -s, 5.412, 5.27, 5.4, texture(k + 80))
          g.rock(0xdfeaef, x + k * 4.11, h + 3.922, -s, 5.73, 1.61, 5.68, texture(k + 80))
          if (k % 3 === 1) g.fir(x + k * 4.11, h + 5, -s, 7, true, 0.4)
        }
        continue
      }
      // Tall viaducts frame the route without intruding on the flyable cross-section.
      g.box(0x994949, x, y, -s, 76, 1.18, 4)
      for (const side of [-1, 1]) {
        g.box(0x5b4752, x + side * 24, y * 0.5, -s, 2.89, y + 6, 4)
        for (let n = 0; n < 5; n++) g.box(0xd87253, x + side * n * 5, y + 1.38, -s, 0.32, 2.4, 3.6)
      }
      g.box(0xffce92, x, y + 2.63, -s, 75, 0.48, 4)
    }
  } else if (snow(r)) {
    const y = altitude(r, 0)
    g.box(0x344d63, -11.1, y + 0.1, 3, 10, 6, 11)
    g.box(0x8c3938, -11.1, y + 3.3, 3, 11, 0.53, 12)
    for (let i = 0; i < 4; i++) g.box(0xffe197, -6, y + 1.19, i * 2.2 - 1, 0.19, 1.45, 1.58)
    for (let j = 0; j < 7; j++) g.house(goal + (j - 3) * 8, -0.6, -r.length - 24, texture(j), 6.4, true)
  }
  return g.build(kit, scene, air ? 147 : 79)
}

// Cross-section from the back of the wave over the crest and down
// inside the hollow. Both ends tuck below the moving water sheet.
const lipProfile = [
  [-1.78, -0.22], [-1.57, 0.25], [-1.26, 0.79], [-0.93, 1.27],
  [-0.62, 1.52], [-0.31, 1.59], [0.017, 1.42], [0.18, 1.15],
  [0.24, 0.79], [0.12, 0.62], [-0.08, 0.88], [-0.26, 0.96],
  [-0.44, 0.86], [-0.53, 0.62], [-0.38, 0.31], [-0.04, -0.28],
] as const

function sheet(kit: ModelKit, root: T.Object3D, r: Run, scene: T.Scene, low: boolean, barrel = false) {
  const air = flight(r),
    wake = r.stop === 54
  const rows = air ? 1 : barrel ? low ? 108 : 152 : low ? 90 : 132
  const crestSpacing = 72 / rows
  const cols = air ? 1 : barrel ? lipProfile.length - 1 : low ? 52 : 78
  const count = (cols + 1) * (rows + 1)
  const positions = new T.BufferAttribute(new Float32Array(count * 3), 3)
  const uv = new T.BufferAttribute(new Float32Array(count * 2), 2)
  const indices: number[] = []
  for (let j = 0; j <= rows; j++)
    for (let k = 0; k <= cols; k++) {
      const q = j * (cols + 1) + k
      if (j && k) indices.push(q - cols - 2, q - cols - 1, q, q - cols - 2, q, q - 1)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', positions)
  geo.setAttribute('uv', uv)
  geo.setIndex(indices)
  const normals = new T.BufferAttribute(new Float32Array(count * 3), 3)
  geo.setAttribute('normal', normals)
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      clock: { value: 0 },
      progress: { value: 0 },
      towLength: { value: towDistance },
      board: { value: new T.Vector3() },
      ridgeBase: { value: wakeRidge(0) },
      ridgeSlope: { value: wakeRidge(1) - wakeRidge(0) },
      haze: { value: scene.fog!.color },
      coast: { value: new T.Color(wake ? 0x035572 : 0x06426f) },
      shallow: { value: new T.Color(wake ? 0x239fa9 : 0x2bd5c0) },
      sun: { value: new T.Color(wake ? 0xffcd96 : 0xa8eaff) },
    },
    defines: { WAKE: wake ? 1 : 0, BARREL: barrel ? 1 : 0, AIR: air ? 1 : 0 },
    vertexShader: `
      varying vec3 world,slope;
      varying vec2 local;
      void main(){
        slope=normal;
        world=position;
        local=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      uniform float clock,progress,towLength,ridgeBase,ridgeSlope;
      uniform vec3 coast,shallow,haze,sun;
      uniform vec3 board;
      varying vec3 world,slope;
      varying vec2 local;
      float grain(vec2 p) {
        vec3 q=fract(vec3(p.xyx)*vec3(.1073,.1099,.1131));
        q+=dot(q,q.yzx+31.17);
        return fract((q.x+q.y)*q.z);
      }
      float field(vec2 p) {
        vec2 c=floor(p),u=fract(p);
        u=u*u*(3.-2.*u);
        return mix(mix(grain(c),grain(c+vec2(1.,0.)),u.x),
                   mix(grain(c+vec2(0.,1.)),grain(c+1.),u.x),u.y);
      }
      void main(){
        vec3 n=normalize(slope);
        vec3 eye=normalize(cameraPosition-world);
        float t=clock, s=-world.z, x=local.x;
        float dist=length(cameraPosition-world);
        float fade=1.-smoothstep(18.,85.,dist);
        vec2 shore=vec2(x,s);
        float swell=field(shore*vec2(.39,.28)+vec2(t*.24,-t*.49));
        float detail=field(shore*vec2(1.53,2.58)+vec2(.62*t,swell*1.4-1.34*t));
        float fleck=field(shore*vec2(3.78,7.05)+vec2(1.62*t+detail,-2.13*t));
        float lace=detail*.64+fleck*.36;
        float light=.23+.22*swell+.13*detail;
        float foam=0.;
        float freshness=0.;
        #if AIR==1
          light=.27+.25*swell+.24*detail;
        #elif WAKE==1
          float trail=progress+towLength-s;
          float ridge=abs(abs(x)-(ridgeBase+max(trail,0.)*ridgeSlope));
          float side=(1.-smoothstep(.13,.91,ridge+.46*(detail-.5)))*
            smoothstep(1.,4.,trail)*(1.-smoothstep(22.,41.,trail));
          float wash=(1.-smoothstep(.63,1.95,abs(x)+.63*(detail-.5)))*
            smoothstep(1.41,3.31,trail)*(1.-smoothstep(5.,15.1,trail));
          light+=.26*side+.18*wash-.09*abs(n.x);
          foam=max(.93*side,wash);
          freshness=.52*side+.34*wash;
        #else
          float tide=smoothstep(.05,2.62,world.y);
          light+=.59*tide-.186;
          float crest=1.-smoothstep(.28,2.32,abs(x-local.y)+.84*(swell-.5)+.42*(detail-.5));
          foam=crest*(.43+.31*tide)*(.84+.16*sin(s*.43+t));
          freshness=.32*tide;
          // Both sides of the rolling lip meet the same foam field.
          // Only the raised, steep edge produces additional whitewater.
          #if BARREL==1
            float lip=smoothstep(.12,.8,abs(n.x));
            float roll=field(vec2(world.y*6.39+t*2.36+swell,s*4.82-t*1.83+detail));
            float bubbles=smoothstep(.32,.67,.53*roll+.28*fleck+.19*detail);
            float high=smoothstep(.26,1.,n.y);
            float over=smoothstep(-.13,.16,x-local.y+.28*(roll-.5));
            float hollow=smoothstep(.06,.73,-n.y)*(1.-over);
            lace=mix(lace,roll,.44*fade);
            foam=max(foam*.61,.14+.16*lip+.43*bubbles+.32*high+.18*over)*(1.-.67*hollow);
            light+=.12*high-.21*lip*(1.-bubbles)-.43*hollow;
            freshness+=.11*lip-.23*hollow;
          #endif
        #endif
        #if AIR==0 && BARREL==0
          float behind=progress-s;
          float tail=WAKE==1?.02:.49;
          float cut=abs((x-board.x+behind*board.y)*.99);
          float edge=(WAKE==1?.57:.21)+behind*.196;
          float streak=1.-smoothstep(.014,.18+.084*max(0.,behind),abs(edge-cut+.36*(detail-.5)));
          streak*=smoothstep(tail,tail+.42,behind)*(1.-smoothstep(1.58,5.45,behind))*board.z;
          foam=max(foam,streak*(.61+.49*lace));
          freshness+=streak*.52;
          light+=streak*.35;
        #endif
        vec3 c=mix(coast,shallow,clamp(light,0.,1.));
        // Wide, low-contrast reflections break up at the crest. Fade the
        // fine ripples before they become sub-pixel stripes in the distance.
        float glancing=1.-clamp(abs(dot(eye,n)),0.,1.);
        vec3 sky=mix(sun,haze,.48);
        c=mix(c,sky,.30*glancing*glancing);
        c+=vec3(.012,.045,.058)*(lace-.4)*fade;
        float sparkle=smoothstep(.72,.88,lace+.16*(swell-.5));
        c+=sun*sparkle*.43*fade;
        #if WAKE==1
          float path=abs(eye.x-.18+(.5-swell)*.11);
          c+=vec3(1.,.65,.28)*(.066+.54*sparkle)*exp(-path*path*33.);
        #endif
        float airy=smoothstep(.41,.75,lace);
        float froth=smoothstep(.28,.86,foam+.85*(lace-.41));
        c=mix(c,vec3(.89,.994,.98),clamp(froth*(.66+.34*airy)+freshness*.108,0.,.95));
        #if AIR==0 && BARREL==0
          // A projected plane cuts into the moving wave on one side and
          // hovers over the other. Shade the actual water under the rider.
          vec2 under=vec2(x-board.x+.072,behind);
          under*=WAKE==1 ? vec2(1.06,1.97) : vec2(2.,.86);
          c*=1.-.36*exp(-dot(under,under)*1.73);
        #endif
        c=mix(c,haze,1.-exp(-dist*dist*(AIR==1?.000015:.000067)));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const mesh = kit.mesh(root, geo, material)
  mesh.frustumCulled = false
  return (progress: number, t: number, p?: Rider) => {
    if (p)
      material.uniforms.board.value.set(
        p.x,
        (p.vx / max(5, p.speed)) * 0.894,
        (1 - curve(p.y / 0.28)) * curve(p.s / 3.6),
      )
    material.uniforms.clock.value = t
    material.uniforms.progress.value = progress
    const lead = wake && p ? towLead(r, progress, p.x, p.y) : towDistance
    material.uniforms.towLength.value = lead
    // Keep short breaking sections anchored in the water while the
    // character passes them, and taper out the far end beneath the sea.
    const start = Math.floor((progress - 13) / crestSpacing)
    for (let j = 0; j <= rows; j++) {
      const row = j / rows
      const s = air
        ? (r.length + 130) * row - 55
        : barrel ? (start + j) * crestSpacing : progress - 21 + row * 99 + row ** 5 * 123
      const origin = bend(r, s)
      const strength = r.stop === 53 ? curlAt(s, t) : 0
      const crest = r.stop === 53 ? foamLine(s, t, strength) : 0
      const curveAt = barrel ? (0.113 + 0.887 * strength) * curve((56 - s + progress) / 17) : 0
      const ripple = barrel ? 0.12 * sin(1.19 * s - 2.1 * t) + 0.077 * sin(2.43 * s + 2.4 * t) : 0
      const spill = barrel ? curve(0.34 + 0.54 * sin(1.74 * s - 2.53 * t) + 0.33 * sin(3.2 * s - 1.2 * t)) : 0
      for (let k = 0; k <= cols; k++) {
        const u = k / cols,
          q = j * (cols + 1) + k
        let x: number, y: number
        if (barrel) {
          const section = lipProfile[k]
          // As each tongue of whitewater spills down the face it fills
          // the hollow briefly. Leave the back of the swell intact.
          const drop = Math.max(0, 1 - Math.abs(k - 9) * 0.32) * spill
          x = crest + (section[0] + 0.38 * ripple - 0.16 * drop) * curveAt
          y = surface(r, s, x, t) - 0.168 + (section[1] * (1 + 0.85 * ripple) - 0.88 * drop) * curveAt
        } else {
          const dx = u * 2 - 1
          x = air ? dx * 200 : dx * 15 + dx ** 7 * 108
          y = air ? -0.192 : surface(r, s, x, t, progress + lead - s)
        }
        positions.setXYZ(q, origin + x, y, -s)
        uv.setXY(q, x, crest)
      }
    }
    // Use shared vertex normals for the moving sheet. Flat face
    // derivatives broke specular highlights into large triangular patches.
    const a = positions.array,
      stride = (cols + 1) * 3
    for (let j = 0; j <= rows; j++)
      for (let k = 0; k <= cols; k++) {
        const i = 3 * (j * (cols + 1) + k)
        const west = k ? i - 3 : i,
          east = k < cols ? i + 3 : i,
          near = j ? i - stride : i,
          far = j < rows ? i + stride : i
        const x = a[east] - a[west],
          y = a[east + 1] - a[west + 1]
        const v = a[far + 2] - a[near + 2],
          u = a[far] - a[near],
          h = a[far + 1] - a[near + 1]
        const nx = y * v,
          ny = -x * v,
          nz = x * h - y * u
        const f = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + 1e-12)
        normals.setXYZ(i / 3, nx * f, ny * f, nz * f)
      }
    normals.needsUpdate = positions.needsUpdate = uv.needsUpdate = true
  }
}

export class Landscape {
  private dome: T.Group
  private terrain?: (s: number) => void
  private scenery: (s: number) => void
  private sheets: ((progress: number, t: number, p?: Rider) => void)[] = []
  private birds: T.Group
  constructor(kit: ModelKit, scene: T.Scene, r: Run, seed: number, low: boolean) {
    this.dome = sky(kit, scene, r, seed)
    this.terrain = ground(kit, scene, r, seed)
    this.scenery = coastline(kit, scene, r, seed, low)
    if (!snow(r)) this.sheets.push(sheet(kit, scene, r, scene, low))
    if (r.stop === 53) this.sheets.push(sheet(kit, scene, r, scene, low, true))
    this.birds = group(scene)
    const birds = new Grove()
    for (let j = 0; j < 8; j++) {
      const x = (sample(seed, j + 391) - 0.53) * 26
      const y = 3 + sample(seed, j + 801) * 5
      for (const side of [-1, 1]) {
        birds.box(cream, x + side * 0.39, y, -j * 3, 0.88, 0.072, 0.26, 0, 0, side * 0.35)
        birds.box(ink, x + side * 0.93, y + 0.09, -j * 3, 0.45, 0.072, 0.23, 0, 0, -side * 0.23)
      }
    }
    birds.build(kit, this.birds)
  }
  draw(camera: T.Camera, s: number, t: number, p?: Rider) {
    this.terrain?.(s)
    this.scenery(s)
    this.dome.position.copy(camera.position)
    this.dome.rotation.y = 0.042 * sin(t * 0.09)
    for (const update of this.sheets) update(s, t, p)
    this.birds.position
      .copy(camera.position)
      .add(new T.Vector3(26 * sin(t * 0.24), 2 + sin(t * 0.52) * 1.17, -41))
    this.birds.rotation.z = sin(t * 0.73) * 0.16
  }
}
