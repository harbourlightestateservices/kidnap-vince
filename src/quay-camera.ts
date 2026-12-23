import * as T from 'three'
import { dist, type World } from '../shared/sim'

// The camera never locks the simulation. A call, a raid, boarding or
// stepping away all take precedence. Remote onlookers keep their own view.
export function surpriseShot(w: World, subject: number, now: number, reduced: boolean) {
  const c = w.surprise
  if (
    !c ||
    reduced ||
    w.step !== 'meet' ||
    !w.join ||
    w.raid ||
    w.incident ||
    (subject !== 5 && subject !== c.lead)
  )
    return
  const t = (now - c.at) / 1670
  if (t < 0 || t >= 1) return
  const v = w.people[5],
    p = w.people[c.lead]
  if (!v || !p || v.seat >= 0 || p.seat >= 0 || dist(v, c) > 0.62 || dist(p, c.from) > 0.62) return
  const q = w.people[subject]
  if (q.ring || q.phone?.state === 'call' || q.phone?.state === 'talking' || q.stance || q.lift) return
  const x = (c.x + c.from.x) / 2,
    z = (c.z + c.from.z) / 2
  const bearing = Math.atan2(c.z - c.from.z, c.from.x - c.x)
  // Choose the side with a clear line of sight, away from shops, the van
  // and intervening friends. Score the original contact line once per shot.
  const score = (a: number) => {
    const dx = Math.sin(a),
      dz = Math.cos(a)
    const edge = x + 3.6 * dx
    let points = edge > 6.6 ? -100 : edge < 1.9 ? -6 : 3
    for (const [i, b] of w.people.entries()) {
      if (i === 5 || i === c.lead || b.seat >= 0) continue
      const u = (b.x - x) * dx + (b.z - z) * dz
      if (u > 0.05 && u < 4.1 && Math.abs((b.z - z) * dx - (b.x - x) * dz) < 0.76) points -= 8
    }
    return points
  }
  const aim = score(bearing) >= score(bearing + Math.PI) ? bearing : bearing + Math.PI
  return { lead: c.lead, t, x, z, aim }
}
type Shot = NonNullable<ReturnType<typeof surpriseShot>>

export class SurpriseCamera {
  private readonly confetti: T.InstancedMesh
  private readonly scrap = new T.Object3D()
  private cut = -1
  private angle = 0
  constructor(scene: T.Scene) {
    this.confetti = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), 58)
    this.confetti.visible = false
    this.confetti.frustumCulled = false
    const colors = [0xffc231, 0xed5256, 0x1aceb3, 0xffebc0, 0xff7a34].map((c) => new T.Color(c))
    for (let j = 0; j < this.confetti.count; j++) this.confetti.setColorAt(j, colors[j % colors.length])
    scene.add(this.confetti)
  }
  frame(cam: T.PerspectiveCamera, shot: Shot | undefined, cut?: number) {
    this.confetti.visible = !!shot
    if (!shot) return
    if (cut !== this.cut) {
      this.cut = cut ?? 0
      this.angle = shot.aim
    }
    const { x, z, t } = shot,
      e = 1 - (1 - t) ** 3
    const d = (cam.aspect < 0.85 ? 3.53 : 2.45) + 0.46 * e
    const a = this.angle - 0.145 + 0.287 * e
    cam.position.set(Math.min(6.62, x + d * Math.sin(a)), 2.08 + 0.34 * e, z + d * Math.cos(a))
    cam.lookAt(x, 1.535 - 0.2 * e, z)
    const o = this.scrap
    for (let j = 0; j < this.confetti.count; j++) {
      const u = Math.max(0, t * 1.67 - (j % 6) * 0.033)
      const phi = j * 2.399963,
        h = (4.54 + ((j * 11) % 15) * 0.13) * u - 4.04 * u * u
      const spread = (0.83 + (j % 9) * 0.285) * (1 - Math.exp(-2.18 * u))
      o.position.set(x + Math.sin(phi) * spread, 1.39 + h, z + Math.cos(phi) * spread)
      o.rotation.set(phi + 7 * u, j * 0.33 + 4 * u, 11 * u + phi)
      const size = Math.min(1, 16 * u, Math.max(0, 6 * (1 - t)))
      o.scale.set(0.089 * size, 0.041 * size, 0.008 * size)
      o.updateMatrix()
      this.confetti.setMatrixAt(j, o.matrix)
    }
    this.confetti.instanceMatrix.needsUpdate = true
  }
}
