import type { Block } from './districts'
import { festoon } from './ambience-surfaces'
const sides = [-1, 1]
const iron = 0x1c3541,
  teak = 0x7e432e,
  linen = 0xffebca,
  amber = 0xf8b849,
  leaf = 0x14876e

/** Replace the opaque centre of the shell with a small recessed shop
 * floor. Near the interaction point the two panels retract into pockets
 * behind the display windows. The service counter is visible from outside. */
export function essentialStore(
  b: Block,
  x: number,
  z: number,
  d: number,
  h: number,
  tint: number,
  accent: number,
  kind: number,
) {
  const depth = (n: number) => z + n * d
  const pharmacy = kind === 0
  const casing = [0x215450, teak, 0x1c4860, 0x673447, 0x472523, 0x204538][kind]
  const trim = kind === 1 || kind === 4 ? amber : linen
  const plaque = ['#125646', '#842e22', '#194160', '#833250', '#622e22', '#244d42'][kind]
  const bg = [0x66978d, 0x73392b, 0x426078, 0x91536a, 0x814a39, 0x628158][kind]
  b.box(tint, x, (h + 3.49) * 0.5, depth(6), 13, h - 3.49, 12)
  b.box(tint, x, 1.752, depth(8.058), 3.124, 3.512, 7.884)
  b.box(bg, x, 1.667, depth(4.018), 3.01, 3.426, 0.188)
  b.box(0xead5ac, x, 0.075, depth(2.13), 3.106, 0.164, 4.41)
  b.box(iron, x, 3.255, depth(1.76), 3.126, 0.371, 4.84)
  b.box(casing, x, 0.611, depth(2.677), 2.301, 0.922, 0.632)
  b.box(trim, x, 1.095, depth(2.677), 2.412, 0.103, 0.683)
  b.box(iron, x + 0.686, 1.323, depth(2.65), 0.388, 0.343, 0.119)
  for (let j = -1; j <= 1; j++) {
    const xx = x + j * 0.736
    b.box(iron, xx, 2.859, depth(1.758), 0.024, 0.528, 0.022)
    b.shape(2, festoon, xx, 2.527, depth(1.758), 0.152, 0.17, 0.143)
    for (let row = 0; row < 3; row++) {
      const y = 1.217 + row * 0.411
      b.box(casing, xx, y, depth(3.691), 0.74, 0.062, 0.337)
      for (const s of sides) {
        const cx = xx + 0.176 * s
        const c = pharmacy ? (row % 2 ? linen : leaf) : kind === 1 ? (s === 1 ? 0x254939 : 0x84432c) : s === 1 ? tint : accent
        if (kind === 3 || kind === 5) {
          b.shape(1, kind === 3 ? leaf : teak, cx, y + 0.106, depth(3.666), 0.107, 0.155, 0.107)
          b.shape(2, row % 2 ? amber : c, cx, y + 0.227, depth(3.666), 0.126, 0.123, 0.126)
        } else {
          b.box(c, cx, y + 0.175, depth(3.666), kind === 4 ? 0.292 : 0.177, 0.278, 0.183)
          b.box(kind === 2 ? 0x7af1e9 : trim, cx, y + 0.192, depth(3.561), 0.18, kind === 2 ? 0.164 : 0.068, 0.033)
        }
      }
    }
  }
  for (const s of sides) {
    b.box(tint, x + 4.01 * s, 1.718, depth(6), 4.976, 3.543, 12)
    b.box(0x26323a, x + s * 3.946, 1.936, z, 4.874, 3.459, 0.162)
    b.box(casing, x + s * 1.492, 1.559, depth(1.838), 0.119, 3.093, 3.932)
    const first = b.parts[0].length,
      xx = x + 0.68 * s
    // These pieces stay in the existing box draw when the door moves.
    b.box(iron, xx, 1.546, depth(-0.102), 1.371, 2.813, 0.061)
    b.box(0x467484, xx, 1.712, depth(-0.155), 1.223, 2.226, 0.067)
    b.box(0x97b9bb, xx, 2.526, depth(-0.197), 1.212, 0.447, 0.028)
    b.box(casing, xx, 2.282, depth(-0.224), 1.225, 0.067, 0.024)
    b.box(accent, xx, 0.374, depth(-0.197), 1.201, 0.228, 0.051)
    b.box(trim, x + s * 0.164, 1.421, depth(-0.283), 0.083, 0.602, 0.089)
    for (const y of [1.142, 1.702]) b.box(iron, x + s * 0.164, y, depth(-0.235), 0.118, 0.074, 0.173)
    b.panel(first, x, z, s)
    b.box(iron, x + s * 1.342, 1.581, depth(-0.339), 0.143, 3.056, 0.209)
    b.box(festoon, x + s * 1.307, 1.644, depth(-0.481), 0.049, 2.849, 0.081)
    b.box(iron, x + s * 0.718, 3.206, depth(-0.418), 0.042, 0.067, 0.811)
    b.box(trim, x + s * 1.341, 3.339, depth(-0.821), 0.092, 0.656, 0.181)
  }
  b.box(iron, x, 3.317, depth(-0.724), 2.802, 0.744, 0.284)
  const text = ['OPEN', 'OPEN   •   LIQUOR', 'TECH   •   OPEN', 'FRESH CUT', 'TRUFFLES', 'LOCAL FOOD'][kind]
  b.sign(text, x, 3.326, depth(-0.891), 2.599, 0.611, d === 1 ? Math.PI : 0, plaque, '#fff3c1')
  for (const s of sides) b.box(festoon, x, 3.323 + s * 0.327, depth(-0.874), 2.684, 0.042, 0.041)
  b.box(iron, x, 0.153, depth(-0.989), 2.579, 0.028, 1.847)
  b.box(accent, x, 0.173, depth(-0.989), 2.382, 0.022, 1.695)
  if (pharmacy) {
    b.box(linen, x, 0.189, depth(-1.086), 0.694, 0.019, 0.202)
    b.box(linen, x, 0.189, depth(-1.086), 0.198, 0.02, 0.711)
  } else {
    for (const s of sides) b.box(linen, x + s * 0.19, 0.192, depth(-1.029), 0.52, 0.019, 0.109, s * d * 0.672)
  }
}
