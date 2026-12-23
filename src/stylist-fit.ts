import * as T from 'three'
import type { PersonalStyle } from '../shared/style'

const { lerp, smoothstep, clamp } = T.MathUtils
const originals = new WeakMap<T.BufferGeometry, { key: number; xz: Float32Array }>()

// Change the cross-sections in bind space. Both layers use the same profile.
// Feet, grip points, neck and head stay on the authored skeleton. No bone
// scales leak into contact solving, first-person cameras or collision tests.
export function shapeFit(
  geometry: T.BufferGeometry,
  skeleton: T.Skeleton,
  { build, fit }: PersonalStyle,
  bodyCount?: number,
) {
  const key = build * 10 + fit
  const p = geometry.getAttribute('position'), joints = geometry.getAttribute('skinIndex')
  const count = bodyCount ?? p.count
  let rest = originals.get(geometry)
  if (key === (rest?.key ?? 0)) return
  // Garments are rebuilt for a new look. Only the body needs its original
  // cross-sections, and only while the player has changed their silhouette.
  if (bodyCount && !rest) {
    const xz = new Float32Array(count * 2)
    for (let i = 0; i < count; i++) {
      xz[i * 2] = p.getX(i)
      xz[i * 2 + 1] = p.getZ(i)
    }
    rest = { key, xz }
    originals.set(geometry, rest)
  }
  if (rest) {
    rest.key = key
    if (!key) originals.delete(geometry)
  }
  const height = (i: number) => -skeleton.boneInverses[i].elements[13]
  const hip = height(0), shoulder = height(12), elbow = height(13)
  const seat = [0, -0.105, -0.046, 0.152][build]
  const chest = [0, -0.069, 0.137, 0.079][build]
  const ease = [0, -0.06, 0.064, 0.127][fit]
  const leg = [0, -0.122, 0.097, 0.234][fit] + [0, -0.056, 0.096, 0.08][build]
  for (let i = 0; i < count; i++) {
    let x = rest ? rest.xz[2 * i] : p.getX(i)
    let z = rest ? rest.xz[2 * i + 1] : p.getZ(i)
    const y = p.getY(i), joint = joints.getX(i)
    if (key && y > 0.154) {
      const t = (y - hip) / (shoulder - hip)
      const upper = smoothstep(t, 0.31, 0.781)
      const bias = lerp(seat + ease, chest + ease * 0.51, upper)
      const width = clamp(bias, -0.174, 0.214) * (1 - smoothstep(t, 0.939, 1.147))
      if (joint === 8 || joint === 9 || joint === 16 || joint === 17) {
        // Expand each trouser leg around its own axis, blending back into
        // the seat above the thigh pockets and the original hem at the shoe.
        const centre = Math.sign(x) * lerp(0.123, 0.089, smoothstep(y, 0.22, hip))
        const cuff = smoothstep(y, 0.154, 0.328)
        const mix = smoothstep(t, -0.453, -0.071)
        const amount = leg * cuff * (1 - mix)
        x += amount * (x - centre) + x * width * mix
        z += z * (amount + width * mix)
      } else if (joint === 12 || joint === 13 || joint === 20 || joint === 21) {
        const sleeve = smoothstep(y, elbow - 0.106, shoulder)
        x += x * width * 0.77 * sleeve
        z += z * width * sleeve
      } else if (joint < 4 || joint === 7 || joint === 15) {
        x += x * width
        z += z * width
      }
    }
    p.setX(i, x)
    p.setZ(i, z)
  }
  p.needsUpdate = true
}
