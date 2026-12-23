import * as T from 'three'
import { group, line, ring } from './art'
import type { Fish } from '../shared/charter'

type Point = [number, number, number]
type Paint = [number, number, number, number, number, number, number]

// Back, flank, belly, fin, body depth, thickness and tail span.
const profiles: Record<Fish, Paint> = {
  Mackerel: [0x14596b, 0x70b7c5, 0xedf5dd, 0x3398a0, 0.067, 0.047, 0.073],
  Cod:      [0x624938, 0xc49a60, 0xffdfad, 0x8a582c, 0.084, 0.057, 0.069],
  Halibut:  [0x4e4639, 0x94754f, 0xc5a475, 0x61462d, 0.119, 0.034, 0.063],
  Salmon:   [0x246062, 0xdf8171, 0xffebce, 0x754943, 0.078, 0.053, 0.088],
  Bluefin:  [0x112847, 0x2778a6, 0xc8e5e7, 0xf4bc30, 0.1, 0.079, 0.135],
}

// Every coloured facet goes into one of two reusable buffers. Only the
// tail has its own transform, including when the catch is in the net.
class Facets {
  pos: number[] = []
  rgb: number[] = []
  color = new T.Color()
  tri(paint: number, a: Point, b: Point, c: Point) {
    this.pos.push(...a, ...b, ...c)
    const { r, g, b: blue } = this.color.setHex(paint)
    this.rgb.push(r, g, blue, r, g, blue, r, g, blue)
  }
  disc(paint: number, x: number, y: number, z: number, r: number) {
    const at = (i: number): Point => [x + r * Math.cos(i * Math.PI / 5), y + r * Math.sin(i * Math.PI / 5), z]
    for (let j = 0; j < 10; j++) this.tri(paint, [x, y, z], at(j), at(j + 1))
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3))
    g.computeVertexNormals()
    return g
  }
}

function form(name: Fish) {
  const [back, flank, belly, fin, height, width, span] = profiles[name]
  const tuna = name === 'Bluefin', flat = name === 'Halibut', cod = name === 'Cod'
  const body = new Facets(), tail = new Facets()
  const outline = [
    [-0.182, 0.156], [-0.154, 0.274], [-0.124, 0.417], [-0.095, 0.601],
    [-0.067, 0.752], [-0.039, 0.87], [-0.01, 0.943], [0.02, 0.994],
    [0.05, 1], [0.081, 0.937], [0.115, 0.861], [0.147, 0.714],
    [0.174, 0.52], [0.196, 0.321], [0.216, 0.096], [0.221, 0],
  ]
  const point = (i: number, j: number): Point => {
    const [x, radius] = outline[i]
    const f = radius + (flat && i < 7 ? 0.193 * Math.sin(Math.PI * i / 7) : 0)
    const a = j * Math.PI / 8
    return [x, f * height * Math.sin(a), f * width * Math.cos(a)]
  }
  for (let i = 0; i < outline.length - 1; i++) {
    for (let j = 0; j < 16; j++) {
      const h = Math.sin((j + 0.5) * Math.PI / 8)
      let tint = h > 0.64 ? back : h < -0.24 ? belly : flank
      if (name === 'Mackerel' && h > 0.12 && i % 2 === 0 && i < 11) tint = 0x053948
      if (tuna && h < 0.22 && h > 0) tint = 0x83c7d7
      if ((cod || flat || name === 'Salmon') && i < 11 && h > (flat ? -0.66 : 0.16) && (i * 11 + j) % 5 === 1)
        tint = flat ? 0xb89a72 : cod ? 0x795330 : 0x334649
      const a = point(i, j), b = point(i + 1, j), c = point(i + 1, j + 1), d = point(i, j + 1)
      body.tri(tint, a, b, c)
      if (i < outline.length - 2) body.tri(tint, a, c, d)
    }
  }
  const lip = 0x211e28
  for (const s of [-1, 1]) {
    const z = s * width
    const r = tuna ? 0.017 : 0.013
    if (!flat || s > 0) {
      const eye = (x: number, y: number, depth: number) => {
        body.disc(0xffdc78, x, y, depth, r)
        body.disc(lip, x + 0.002, y, depth + s * 0.002, r * 0.72)
        body.disc(0xfff5d9, x + 0.006, y + 0.004, depth + s * 0.004, r * 0.23)
      }
      eye(0.153, height * 0.228, z * 0.768)
      if (flat) eye(0.121, height * 0.421, z * 0.829)
    }
    body.tri(lip, [0.139, -0.014, z * 0.792], [0.217, 0, z * 0.135], [0.169, -0.022, z * 0.578])
    body.tri(back, [0.104, 0.042, z * 0.807], [0.082, -0.021, z],
      [0.105, -0.045, z * 0.796])
    body.tri(fin, [0.078, 0, z], [tuna ? -0.036 : 0.003, -0.052, z * 1.43], [0.049, -0.026, z * 0.981])
    if (tuna) {
      for (let k = 0; k < 5; k++) {
        const x = -0.16 + k * 0.017, y = 0.024 + k * 0.01
        body.tri(fin, [x, s * y, 0], [x - 0.014, s * (y + 0.017), 0], [x + 0.016, s * (y + 0.009), 0])
      }
    }
    if (flat) {
      for (let n = 2; n < 12; n++) {
        const j = s > 0 ? 4 : 12
        const a = point(n, j), b = point(n + 1, j)
        body.tri(fin, a, b, [a[0] - 0.016, a[1] + 0.019 * s, 0])
      }
    }
    // The trailing edge forms a deep crescent on bluefin, a fan on cod.
    const edge: Point = [cod ? -0.084 : -0.124, s * span, 0]
    const centre: Point = [cod || flat ? -0.087 : tuna ? -0.036 : -0.056, 0, 0]
    const shoulder: Point = [-0.041, s * span * 0.584, 0]
    tail.tri(back, [0.014, 0, 0], shoulder, edge)
    tail.tri(tuna ? 0x256082 : fin, [0.014, 0, 0], edge, centre)
  }
  if (!flat) body.tri(back, [-0.049, height * 0.79, 0], [tuna ? -0.063 : -0.027, height * 1.51, 0],
    [0.057, height * 0.95, 0])
  if (cod) {
    body.tri(fin, [0.148, -0.054, 0], [0.159, -0.052, 0], [0.137, -0.089, 0])
    body.tri(back, [-0.125, 0.033, 0], [-0.094, 0.089, 0], [-0.052, 0.067, 0])
  }
  return { body: body.geometry(), tail: tail.geometry() }
}

export class CatchModel {
  root: T.Group
  tail: T.Mesh
  private body: T.Mesh
  private material = new T.MeshStandardMaterial({
    vertexColors: true, side: T.DoubleSide, roughness: 0.49, metalness: 0.12,
  })
  private shapes = new Map<Fish, ReturnType<typeof form>>()
  constructor(parent: T.Group) {
    this.root = group(parent)
    this.body = new T.Mesh(undefined, this.material)
    this.tail = new T.Mesh(undefined, this.material)
    this.tail.position.x = -0.18
    this.root.add(this.body, this.tail)
    this.root.visible = false
  }
  show(name: Fish) {
    let shape = this.shapes.get(name)
    if (!shape) {
      shape = form(name)
      this.shapes.set(name, shape)
    }
    this.body.geometry = shape.body
    this.tail.geometry = shape.tail
    this.root.visible = true
  }
  dispose() {
    this.root.removeFromParent()
    for (const pair of this.shapes.values()) {
      pair.body.dispose()
      pair.tail.dispose()
    }
    this.shapes.clear()
    this.material.dispose()
  }
}

// Clip both sets of diagonal cords to the rim and bow them back into a
// shallow basket. The handle is also the target for the free hand.
export function landingNet(parent: T.Group) {
  const root = group(parent)
  root.name = 'Landing net'
  const rim = ring(root, 0xefd399, 0, 0, 0, 1, 0.035)
  rim.scale.y *= 0.616
  line(root, 0x1c3849, [-0.68, -0.434, 0], [-1.35, -1.24, 1.15], 0.055)
  line(root, 0xdc8a3d, [-0.796, -0.58, 0.17], [-1.21, -1.074, 0.91], 0.068)
  const mesh: number[] = []
  for (let j = -7; j <= 7; j++) {
    const u = j / 8, end = Math.sqrt(1 - u * u)
    for (const d of [-1, 1]) {
      const point = (n: number) => {
        const v = end * (n / 3 - 1)
        mesh.push(0.707 * (u + v), d * 0.435 * (u - v), -0.42 * (1 - u * u - v * v))
      }
      for (let n = 0; n < 6; n++) {
        point(n)
        point(n + 1)
      }
    }
  }
  const cords = new T.BufferGeometry()
  cords.setAttribute('position', new T.Float32BufferAttribute(mesh, 3))
  const twine = new T.LineBasicMaterial({ color: 0x89babb })
  root.add(new T.LineSegments(cords, twine))
  root.visible = false
  return {
    root,
    dispose() {
      root.removeFromParent()
      cords.dispose()
      twine.dispose()
    },
  }
}
