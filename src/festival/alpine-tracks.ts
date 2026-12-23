import * as T from 'three'
import { bend, clamp, surface, type Run } from '../../shared/festival/alpine-course'
import type { Rider } from '../../shared/festival/alpine'
import type { ModelKit } from './kit'

const capacity = 38
const { abs, max } = Math

// One short strip of darkened snow per runner. Each stamp follows the
// actual edge history, including linked turns. A takeoff breaks the strip.
export class Tracks {
  private path = new Float32Array(capacity * 4)
  private head = 0
  private count = 0
  private rider = -1
  private mesh: T.Mesh
  private positions: T.BufferAttribute
  private runners: number[]

  constructor(
    kit: ModelKit,
    scene: T.Scene,
    private r: Run,
  ) {
    this.runners = r.stop === 55 ? [-0.216, 0.216] : r.stop === 56 ? [0] : [-0.272, 0.272]
    const geo = new T.BufferGeometry()
    const count = capacity * this.runners.length
    this.positions = new T.BufferAttribute(new Float32Array(12 * count), 3).setUsage(T.DynamicDrawUsage)
    geo.setAttribute('position', this.positions)
    const indices: number[] = []
    for (let i = 0; i < 4 * count; i += 4) indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
    geo.setIndex(indices)
    this.mesh = kit.mesh(
      scene,
      geo,
      new T.MeshBasicMaterial({
        color: 0x527997,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        side: T.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    )
    this.mesh.name = 'Runner tracks'
    this.mesh.frustumCulled = false
    geo.setDrawRange(0, 0)
  }

  draw(p: Rider, index: number, first: boolean) {
    const { path, r } = this
    const last = path[4 * this.head]
    if (index !== this.rider || last > p.s || p.s - last > 3.8 || p.s < 0.15) {
      this.rider = index
      this.count = 0
      this.mesh.geometry.setDrawRange(0, 0)
    }
    const changed = !this.mesh.visible && !first
    this.mesh.visible = !first
    if (this.count && p.s - last < 0.18) {
      if (!changed) return
    } else {
      this.head = (this.head + 1) % capacity
      const j = 4 * this.head
      const lean = clamp(p.vx / r.steer)
      path[j] = p.s
      path[j + 1] = p.x
      path[j + 2] = p.y < 0.11 ? 1 : 0
      path[j + 3] = r.stop === 56 ? 0.062 + 0.101 * abs(lean) : 0.04 + 0.041 * abs(lean)
      if (this.count < capacity) this.count++
    }
    if (first) return
    let cursor = 0,
      a = 4 * this.head
    for (let i = 1; i < this.count; i++) {
      const b = a > 0 ? a - 4 : 4 * (capacity - 1)
      if (p.s - path[b] > 6.5) break
      if (path[a + 2] && path[b + 2]) {
        for (const dx of this.runners) {
          cursor = this.stamp(a, dx, cursor)
          cursor = this.stamp(b, dx, cursor)
        }
      }
      a = b
    }
    this.mesh.geometry.setDrawRange(0, cursor * 1.5)
    this.positions.needsUpdate = true
  }

  private stamp(i: number, dx: number, cursor: number) {
    const { path, r } = this
    const s = max(0, path[i])
    const centre = path[i + 1] + dx
    const half = path[i + 3]
    const x = bend(r, s) + centre
    this.positions.setXYZ(cursor++, x - half, surface(r, s, centre - half, 0) + 0.029, -s)
    this.positions.setXYZ(cursor++, x + half, surface(r, s, centre + half, 0) + 0.029, -s)
    return cursor
  }
}
