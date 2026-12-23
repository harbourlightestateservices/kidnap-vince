import { place } from '../shared/city'
import { paradeBlock, parades, type Fair } from '../shared/fair'
import type { Block } from './districts'

// The fair streams with the district. Decorative pieces are instances of
// the same four meshes as a regular block. Only the lettering uses plates.
export function dressParade(b: Block, fair: Fair) {
  const { title, accent, color } = parades[fair.season]
  const host = place(fair.site)
  const x = host.x, z = host.road + 6.33
  const cream = 0xfff4d6, ink = 0x142e45
  const bright = fair.result === 'encore'
  const palette = [cream, color, accent]
  const banner = '#' + color.toString(16).padStart(6, '0')
  const label = !fair.result ? 'ASK INSIDE' : bright ? 'ENCORE!' : fair.result === 'quiet' ? 'THANK YOU' : 'CLOSED'
  for (const side of [-1, 1]) {
    const px = x + side * 5.45
    b.box(ink, px, 0.39, z, 0.43, 0.6, 0.43)
    b.shape(1, cream, px, 3.23, z, 0.09, 6.32, 0.09)
    b.shape(2, accent, px, 6.44, z, 0.21, 0.28, 0.21)
    b.box(color, px, 3.15, z, 0.58, 1.38, 0.13)
    b.box(accent, px, 3.24, z - 0.09, 0.32, 0.32, 0.08, 0, 0, Math.PI / 4)
    if (bright) for (let n = 0; n < 5; n++) {
      const dx = side * (n - 2) * 0.3
      const height = 4.6 - Math.abs(n - 2) * 0.41
      b.box(cream, px + dx / 2, height - 0.68, z - 0.41, 0.024, 1.43, 0.024, 0, 0, -dx * 0.7)
      b.shape(2, palette[n % 3], px + dx, height, z - 0.41, 0.29, 0.41, 0.29)
    }
  }
  b.box(accent, x, 5.7, z, 10.97, 1.04, 0.15)
  b.sign(title.toUpperCase() + '   •   ' + label, x, 5.7, z - 0.09, 10.7, 0.86, Math.PI, banner)
  for (let n = -7; n <= 7; n++) {
    const px = x + 0.67 * n, py = 4.56 + 0.37 * (n / 7) ** 2
    const tint = palette[(n + 7) % 3]
    b.box(ink, px, py + 0.28, z, 0.71, 0.028, 0.048, 0, 0, n * 0.021)
    if (fair.season === 0) b.shape(3, tint, px, py, z, 0.27, 0.56, 0.13, 0, Math.PI)
    if (fair.season === 1) {
      b.shape(2, tint, px, py, z, 0.27, 0.32, 0.27)
      b.shape(1, ink, px, py - 0.29, z, 0.11, 0.08, 0.11)
    }
    if (fair.season === 2) {
      for (let k = 0; k < 3; k++) b.box(tint, px, py, z, 0.08, 0.55, 0.12, 0, 0, k * Math.PI / 3)
    }
    if (fair.season === 3) {
      for (let k = 0; k < 5; k++) {
        const a = k * 2 * Math.PI / 5
        b.shape(2, tint, px + Math.sin(a) * 0.16, py + Math.cos(a) * 0.16, z, 0.126, 0.126, 0.1)
      }
      b.shape(2, accent, px, py, z - 0.08, 0.115, 0.115, 0.115)
    }
  }
  if (fair.result) return
  const cross = fair.cross
  for (const y of [paradeBlock.start, paradeBlock.end]) {
    const front = y === paradeBlock.start ? -1 : 1
    for (const d of [-1, 1]) {
      b.box(ink, cross + d * 7.42, 2.8, y, 0.17, 5.6, 0.17)
      b.box(color, cross + d * 7.42, 3.6, y, 0.88, 2.13, 0.15)
      b.shape(2, accent, cross + d * 7.42, 5.98, y, 0.37, 0.45, 0.37)
    }
    b.box(color, cross, 5.32, y, 15.6, 0.32, 0.14)
    b.box(ink, cross, 5.34, y, 7.46, 1.27, 0.18)
    b.sign('PARADE    •    SLOW  15', cross, 5.34, y + 0.12 * front, 7.25, 1.1,
      front === -1 ? Math.PI : 0, '#ffc057', '#172d42')
    for (const d of [-1, 1]) for (let n = 0; n < 4; n++) {
      const px = cross + (4.2 + n * 0.88) * d
      b.shape(3, palette[n % 3], px, 4.78, y, 0.38, 0.79, 0.18, 0, Math.PI)
    }
  }
  for (let y = paradeBlock.start + 4; y < paradeBlock.end - 1; y += 5) {
    for (const d of [-1, 1]) {
      const px = cross + d * 7.31
      b.box(ink, px, 0.19, y, 0.54, 0.14, 0.56)
      b.shape(3, 0xe55527, px, 0.57, y, 0.26, 0.73, 0.26)
      b.shape(1, cream, px, 0.59, y, 0.156, 0.14, 0.156)
    }
  }
}
