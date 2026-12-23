import * as T from 'three'
import { rise, slope } from '../shared/blocks'
import { blockHalfWidth } from '../shared/getaway'
import { searchBeam, type RaidState } from '../shared/raid'
import { clamp, dist, pavement, pi, type Point, type World } from '../shared/sim'
import { batch, box, group, softMask } from './art'

const up = new T.Vector3(0, 1, 0)
const east = new T.Vector3(1, 0, 0)

function lamp(parent: T.Group) {
  const beam = new T.Mesh(
    new T.ConeGeometry(1, 1, 16, 1, true),
    new T.MeshBasicMaterial({
      color: 0xffefbf,
      opacity: 0.072,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      forceSinglePass: true,
    }),
  )
  const pool = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.MeshBasicMaterial({
      color: 0xffea95,
      map: softMask(),
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  pool.name = 'SWAT search pool'
  beam.userData.onRoad = pool.userData.onRoad = true
  pool.rotation.x = -pi / 2
  parent.add(beam, pool)
  return { beam, pool }
}

function gate(parent: T.Group) {
  const root = group(parent)
  root.name = 'SWAT roadblock'
  root.userData.onRoad = true
  const bars = group(root)
  for (const side of [-1, 1]) {
    const x = (blockHalfWidth - 0.27) * side
    box(bars, 0x152238, x, 0.09, 0, 0.46, 0.17, 0.81)
    box(bars, 0x434e55, x, 0.71, 0, 0.11, 1.32, 0.11)
    box(bars, 0x102436, x, 1.4, 0, 0.31, 0.13, 0.24)
    box(bars, 0xffba28, x, 1.55, 0, 0.24, 0.2, 0.2)
  }
  box(bars, 0xfff2ce, 0, 0.47, 0.09, blockHalfWidth * 2, 0.32, 0.13)
  for (let j = -5; j <= 5; j++) {
    box(bars, 0xd53724, j * 0.41, 0.47, 0.09, 0.2, 0.333, 0.144).rotation.z = -0.51
  }
  box(bars, 0x102436, 0, 1.06, 0.09, blockHalfWidth * 2, 0.61, 0.14)
  // The sloping bars point toward the free half of the road.
  for (let j = -3; j <= 3; j++)
    for (const side of [-1, 1])
      box(bars, 0xffc334, j * 0.61, 1.06 + side * 0.101, 0.092, 0.35, 0.108, 0.153).rotation.z = side * 0.78
  batch(bars)
  return root
}

function trackLayer(parent: T.Group) {
  const sole = new T.Shape()
  sole.moveTo(-0.071, -0.18)
  sole.quadraticCurveTo(-0.089, 0.02, -0.093, 0.145)
  sole.bezierCurveTo(-0.083, 0.255, 0.09, 0.235, 0.094, 0.12)
  sole.lineTo(0.054, -0.18)
  sole.quadraticCurveTo(0, -0.24, -0.071, -0.18)
  const layer = new T.InstancedMesh(
    new T.ShapeGeometry(sole, 5),
    new T.MeshBasicMaterial({ color: 0xffc052, opacity: 0.87, transparent: true, depthWrite: false }),
    12,
  )
  layer.instanceMatrix.setUsage(T.DynamicDrawUsage)
  layer.frustumCulled = false
  layer.count = 0
  layer.name = 'SWAT trail'
  parent.add(layer)
  return layer
}

// Share the existing scene root so the mountain pass can tilt each mobile
// marker. The footprint layer has world matrices, so it applies its own grade.
export class RaidSignals {
  private lights: ReturnType<typeof lamp>[] = []
  private blocks: T.Group[] = []
  private trail?: ReturnType<typeof trackLayer>
  private frame = new T.Object3D()
  private direction = new T.Vector3()
  private tilt = new T.Quaternion()
  constructor(private parent: T.Group) {}

  // These two materials have their own programs (two-sided beam and
  // instanced prints). Compile one hidden example of each with the street,
  // before all six mirrors see a searchlight on the very same frame.
  prepare() {
    if (!this.lights.length) {
      const first = lamp(this.parent)
      first.beam.visible = first.pool.visible = false
      this.lights.push(first)
    }
    if (!this.trail) {
      this.trail = trackLayer(this.parent)
      this.trail.visible = false
    }
  }

  update(w: World, r: RaidState, now: number, eye: Point, reduced: boolean, finished: boolean) {
    for (const l of this.lights) l.beam.visible = l.pool.visible = false
    for (const b of this.blocks) b.visible = false
    if (this.trail) {
      this.trail.count = 0
      this.trail.visible = false
    }
    if (finished) return
    const count = r.mode === 'helicopter' ? 1 : (r.pursuit?.police.length ?? 0)
    let shown = 0
    for (let j = 0; j < count; j++) {
      const light = searchBeam(w, r, now, j)
      if (!light || dist(eye, light) > 65) continue
      // Adjacent convoy units use the same launch lane and light until they split.
      if (r.pursuit?.kind === 'road' && r.pursuit.police.some((q, i, all) => i < j && dist(q, all[j]) < 5.95))
        continue
      const { beam, pool } = (this.lights[shown++] ??= lamp(this.parent))
      const { x, y, z, aim, radius } = light
      const floor = r.mode === 'boat' ? 0.17 : pavement(aim) ? 0.16 : 0.034
      const delta = this.direction.set(x - aim.x, y - floor, z - aim.z)
      beam.visible = pool.visible = true
      beam.position.set((x + aim.x) / 2, (y + floor) / 2, (z + aim.z) / 2)
      beam.scale.set(radius, delta.length(), radius)
      beam.quaternion.setFromUnitVectors(up, delta.normalize())
      beam.material.opacity = reduced ? 0.04 : r.mode === 'helicopter' ? 0.082 : 0.058
      pool.position.set(aim.x, floor, aim.z)
      pool.scale.set(radius * 1.35, radius * 1.35, 1)
    }
    let used = 0
    for (const b of r.pursuit?.blocks ?? []) {
      if (now >= b.until || dist(b, eye) > 95 || (reduced && b.hit !== undefined)) continue
      const root = (this.blocks[used++] ??= gate(this.parent))
      root.visible = true
      root.position.set(b.x, 0.018, b.z)
      const fall = b.hit === undefined ? 0 : clamp((now - b.hit) / 340, 0, 1)
      root.rotation.set(-1.54 * (1 - (1 - fall) ** 2), -b.yaw, 0, 'YXZ')
    }
    if (!r.tracks) return
    const frame = this.frame
    for (const t of Object.values(r.tracks)) {
      if (t.until <= now || dist(eye, t) > 21) continue
      const layer = (this.trail ??= trackLayer(this.parent))
      const fade = reduced ? 1 : clamp((t.until - now) / 550, 0, 1)
      frame.scale.setScalar(fade)
      for (const side of [-1, 1]) {
        const a = t.yaw
        const x = t.x + side * (0.132 * Math.cos(a) + 0.264 * Math.sin(a))
        const z = t.z + side * (0.132 * Math.sin(a) - 0.264 * Math.cos(a))
        frame.position.set(x, rise(z) + (pavement(t) ? 0.175 : 0.043), z)
        frame.rotation.set(-pi / 2, -a - side * 0.12, 0, 'YXZ')
        frame.quaternion.premultiply(this.tilt.setFromAxisAngle(east, -slope(z)))
        frame.updateMatrix()
        layer.setMatrixAt(layer.count++, frame.matrix)
      }
      layer.visible = true
      layer.instanceMatrix.needsUpdate = true
    }
  }
}
