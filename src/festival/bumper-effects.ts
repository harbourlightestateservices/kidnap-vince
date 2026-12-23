import * as T from 'three'
import { sliding, type BumpEvent, type BumperKart } from '../../shared/festival/bumper'
import { amber, clamp, cyan, red, shell } from './bumper-art'
import type { ModelKit } from './kit'

// Slip relative to the chassis, so the weight transfer follows the
// drifting rear axle even if the driver is already countersteering.
export function tireSlip(car: BumperKart, time: number) {
  if (!sliding(car, time)) return 0
  const side = car.vx * Math.cos(car.yaw) + car.vz * Math.sin(car.yaw)
  return clamp(-side / 4, -1, 1) * clamp((car.slide! - time) / 93)
}

// One draw for every spark on the deck. Position is reconstructed from
// the public impact record, including when a spectator joins mid-burst.
const perStrike = 10
export class StrikeSparks {
  private mesh: T.InstancedMesh
  private shard = new T.Object3D()
  private tint = new T.Color()
  constructor(scene: T.Scene, kit: ModelKit) {
    const shape = kit.keep(new T.OctahedronGeometry(1))
    const light = kit.keep(new T.MeshBasicMaterial({ toneMapped: false }))
    this.mesh = kit.keep(new T.InstancedMesh(shape, light, perStrike * 8))
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    scene.add(this.mesh)
  }
  draw(events: BumpEvent[], time: number, reduced: boolean, low: boolean) {
    const { mesh, shard, tint } = this
    mesh.visible = false
    mesh.count = 0
    if (reduced) return
    for (const e of events) {
      const age = (time - e.at) / 1000
      const life = e.kind === 'out' ? 0.56 : e.kind === 'clash' ? 0.28 : 0.43
      if (age < 0 || age >= life) continue
      const guarded = e.kind === 'block' || e.kind === 'shield' || e.kind === 'tide'
      const glow = guarded ? cyan : e.kind === 'ram' || e.kind === 'out' ? red : amber
      const scale = (1 - (age / life) ** 2) * (e.perfect || e.kind === 'out' ? 1.2 : 0.91)
      const count = low ? 5 : perStrike
      for (let i = 0; i < count && mesh.count < mesh.instanceMatrix.count; i++) {
        const angle = i * 2.4 + e.id * 1.32
        const reach = age * (2.9 + 1.28 * Math.sin(i * 4.8))
        const y = e.kind === 'charge' ? 0.096 : 0.57
        const rise = 3.7 + Math.cos(i * 1.81) * 1.35
        shard.position.set(
          e.x + reach * Math.sin(angle),
          y + rise * age - 4.905 * age ** 2,
          e.z + reach * Math.cos(angle),
        )
        shard.rotation.set(age * 6.81, angle, angle + age * 2.17)
        shard.scale.set(0.043 * scale, 0.129 * scale, 0.034 * scale)
        shard.updateMatrix()
        mesh.setMatrixAt(mesh.count, shard.matrix)
        mesh.setColorAt(mesh.count, tint.setHex(i % 3 ? glow : shell))
        mesh.count++
      }
    }
    if (mesh.count) {
      mesh.visible = true
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.needsUpdate = true
    }
  }
}
