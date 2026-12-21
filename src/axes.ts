import * as T from 'three'
import { boardHeight, targetZ } from '../shared/activities'
import { clamp, pi, type Driver } from '../shared/sim'
import { box, group, tube, batch } from './art'

export function axeModel(a: T.Group) {
  box(a, 0x96603b, 0, 0, 0, 0.039, 0.59, 0.041)
  box(a, 0x697681, 0.019, 0.241, 0, 0.18, 0.119, 0.086)
  box(a, 0xe4ded0, 0.112, 0.241, 0, 0.022, 0.144, 0.07)
  for (const y of [-0.247, -0.218, -0.189]) tube(a, 0x513525, 0, y, 0, 0.032, 0.019)
}

let blade: T.Group | undefined
const origin = new T.Vector3()

// Put the cutting edge at the pivot. A thrown axe and the one in the board
// are the same object, attached to the moving target in its local space.
export function showAxes(target: T.Group, p: Driver, seconds: number) {
  const shots = p.throws || []
  const axes: T.Group[] = (target.userData.axes ??= [])
  target.position.y = seconds < 0 ? 1.65 : boardHeight(p, seconds)
  for (let j = 0; j < Math.max(shots.length, axes.length); j++) {
    if (!axes[j]) {
      if (!blade) {
        blade = new T.Group()
        axeModel(group(blade, -0.123, -0.241, 0))
        batch(blade)
      }
      axes[j] = blade.clone()
      target.add(axes[j])
    }
    const a = axes[j], shot = shots[j]
    a.visible = !!shot && seconds >= 0 && (seconds < shot.landing || shot.points > 0)
    if (!a.visible) continue
    const f = clamp(1 + (seconds - shot.landing) / shot.flight, 0, 1)
    a.rotation.set(2 * pi * f, -pi / 2, 0)
    if (f === 1) {
      a.position.set(shot.dx, shot.dy, 0.004)
    } else {
      const start = p.x - target.getWorldPosition(origin).x
      const height = 1.68 + (shot.height - 1.68) * f + 4.9 * shot.flight ** 2 * f * (1 - f)
      a.position.set(start + (shot.dx - start) * f, height - target.position.y, (p.z - targetZ) * (1 - f))
    }
  }
}
