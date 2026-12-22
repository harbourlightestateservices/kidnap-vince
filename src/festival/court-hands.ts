import * as T from 'three'
import { ball, group, line } from '../art'
import { pack } from './sports-art'

// Palm centre is above the wrist. Fingers run along +Y and cup towards -Z.
// Use the same geometry at both ends of the court so a raised hand reads as
// an open block and a dribbling hand can wrap the crown of the ball.
export function palm(parent: T.Object3D, s: number, skin: number, bent = false) {
  const root = group(parent)
  const knuckles = group(root)
  const lighter = new T.Color(skin).lerp(new T.Color(0xffe1bf), 0.13).getHex()
  ball(knuckles, skin, 0, 0.043, 0, 0.049, 0.066, 0.025)
  ball(knuckles, skin, 0, 0.068, 0, 0.048, 0.039, 0.025)
  ball(knuckles, skin, -s * 0.026, 0.039, -0.011, 0.027, 0.043, 0.022)
  for (let j = 0; j < 4; j++) {
    const x = s * (j - 1.46) * 0.022
    const len = [0.038, 0.04, 0.036, 0.029][j]
    const r = 0.0114 - j * 0.00056
    const base = 0.076 + (j === 1 ? 0.006 : j === 3 ? -0.003 : 0)
    const mid = base + len
    const tip = mid + len * (bent ? 0.78 : 0.94)
    const drift = s * (j - 1.2) * (bent ? 0.0031 : 0.0051)
    const dz = bent ? -0.039 : -0.012
    const a = [x, base, 0],
      b = [x + drift, mid, dz * 0.24],
      c = [x + 2 * drift, tip, dz]
    ball(knuckles, skin, x, base, -0.001, r * 1.18, r * 1.32, r * 1.59)
    line(knuckles, skin, a, b, r)
    ball(knuckles, skin, b[0], b[1], b[2], r)
    line(knuckles, skin, b, c, r * 0.91)
    ball(knuckles, skin, c[0], c[1], c[2], r * 0.92)
    ball(knuckles, lighter, c[0], c[1] + 0.001, c[2] + r * 0.77, r * 0.61, r * 0.64, r * 0.16).rotation.x =
      bent ? -0.63 : -0.24
  }
  const thumb = [s * -0.062, 0.058, -0.023],
    end = [s * (bent ? -0.068 : -0.077), 0.085, bent ? -0.054 : -0.035]
  line(knuckles, skin, [-s * 0.038, 0.027, -0.004], thumb, 0.016)
  ball(knuckles, skin, thumb[0], thumb[1], thumb[2], 0.016)
  line(knuckles, skin, thumb, end, 0.014)
  ball(knuckles, skin, end[0], end[1], end[2], 0.014)
  pack(knuckles)
  return root
}
