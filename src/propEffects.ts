import * as T from 'three'
import { softMask, group, box, ring, ball } from './art'
import { family } from '../shared/party'
import { clamp, type World } from '../shared/sim'
import { prop } from './venues'
import { prefs } from './audio'

function emitter(parent: T.Scene) {
  const root = group(parent)
  const mist = Array.from({ length: 20 }, () => {
    const cloud = new T.Sprite(
      new T.SpriteMaterial({ map: softMask(), transparent: true, depthWrite: false, opacity: 0 }),
    )
    root.add(cloud)
    return cloud
  })
  const bits = group(root),
    bubbles = group(root),
    decoy = group(root)
  const palette = [0xffb11c, 0x36d9cd, 0xff6272, 0xacc9ff, 0xfffdda]
  // Animate a wrapper so scaling the burst never overwrites the mesh dimensions.
  for (let n = 0; n < 16; n++) {
    box(group(bits), palette[n % 5], 0, 0, 0, 0.07, 0.15, 0.027)
    ring(group(bubbles), palette[(n + 1) % 5], 0, 0, 0, 0.09, 0.012)
  }
  const can = group(root)
  prop(can, 28)
  const pulse = ring(root, 0x7be4cc, 0, 0.1, 0, 1, 0.023)
  pulse.rotation.x = -Math.PI / 2
  ball(can, 0xf5b450, 0, 0.25, 0, 0.038)
  return { root, mist, bits, bubbles, can, decoy, pulse }
}
export class PropEffects {
  private pool: ReturnType<typeof emitter>[] = []
  private eye = new T.Vector3()
  update(scene: T.Scene, w: World, now: number, camera: T.Camera) {
    for (const e of this.pool) e.root.visible = false
    w.effects?.forEach((fx, i) => {
      const { root, mist, bits, bubbles, can, decoy, pulse } = (this.pool[i] ??= emitter(scene))
      const u = clamp((now - fx.start) / (fx.end - fx.start), 0, 1)
      if (u >= 1) return
      root.visible = true
      const type = family(fx.id),
        smoke = fx.id === 28
      root.position.set(fx.x, w.stop === 6 && fx.z > -14 ? 0.65 : 0.08, fx.z)
      this.eye.subVectors(camera.position, root.position)
      const t = (now - fx.start) * 0.001
      can.visible = smoke
      can.position.y = 0.14
      can.rotation.z = 1.52
      bits.visible = !smoke && type !== 'decoy' && fx.id !== 7 && fx.id !== 32
      bubbles.visible = fx.id === 7 || fx.id === 32
      decoy.visible = type === 'decoy'
      if (decoy.visible) {
        if (decoy.userData.id !== fx.id) {
          decoy.clear()
          prop(decoy, fx.id)
          decoy.userData.id = fx.id
        }
        decoy.position.y = 0.38 + (prefs.motion ? 0 : Math.abs(Math.sin(t * 7)) * 0.23)
        decoy.rotation.y = t
        decoy.scale.setScalar(1.4)
      }
      pulse.visible = !smoke && u < 0.72
      pulse.scale.setScalar(0.22 + 2.2 * ((u * 2) % 1))
      const scale = clamp((1 - u) * 3, 0, 1)
      if (!smoke)
        (bits.visible ? bits : bubbles).children.forEach((q, n) => {
          const a = n * 2.4,
            r = (0.22 + u * 1.7) * (1 + (n % 3) * 0.21)
          q.position.set(
            Math.cos(a) * r,
            0.45 + (bubbles.visible ? u * 2.2 : Math.sin(u * Math.PI) * 1.6) + (n % 5) * 0.09,
            Math.sin(a) * r,
          )
          q.rotation.set(n + t * 3, n + t * 1.5, n + 0.4)
          // Keep the celebration from blocking the first-person camera.
          q.scale.setScalar(scale * T.MathUtils.smoothstep(q.position.distanceTo(this.eye), 0.34, 0.8))
        })
      mist.forEach((q, n) => {
        q.visible = smoke && (!prefs.low || n < 12)
        if (!q.visible) return
        const a = n * 2.4,
          rise = (t * 0.32 + n * 0.183) % 1
        const radius = (n % 6) * 0.41 * clamp(t * 1.5, 0, 1)
        q.position.set(Math.sin(a) * radius + 0.33 * rise, 0.18 + rise * 2.3, Math.cos(a) * radius)
        q.scale.setScalar((2.4 + 2 * rise) * clamp(t * 3, 0, 1))
        q.material.color.setHex(n % 3 === 0 ? 0xb1bdc8 : 0xe3e6e6)
        q.material.opacity =
          (prefs.low ? 0.46 : 0.31) * Math.sin(Math.PI * rise) * clamp((fx.end - now) / 910, 0, 1)
        q.material.rotation = n + (prefs.motion ? 0 : t * 0.13)
      })
    })
  }
}
