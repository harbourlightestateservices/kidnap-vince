import * as T from 'three'
import { ball, box, ring, line, tube, gold, snow, rust, teal, pink, ink } from './art'
const palette = [
  0x05978c, 0x15192f, 0xffe4ca, 0x3d60b9, 0xc62e49, 0x191a23, 0xffcc21, 0xb05b35, 0xf5764c, 0x58aeee,
]
const sides = [-1, 1]
const original = new WeakMap<T.BufferGeometry, T.BufferAttribute>()
// Dress the moving shirt vertices themselves so the original seam, build and hands survive bending.
export function dress(model: T.Object3D, style: number, height: number) {
  model.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh)) return
    const g = o.geometry as T.BufferGeometry,
      base = original.get(g) || (g.getAttribute('color') as T.BufferAttribute)
    if (!base) return
    original.set(g, base)
    if (style < 0) {
      g.setAttribute('color', base)
      return
    }
    const col = base.clone(),
      pos = g.getAttribute('position'),
      main = new T.Color(palette[style]),
      white = new T.Color(snow),
      dark = new T.Color(ink),
      yellow = new T.Color(gold)
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        w = Math.abs(x),
        z = pos.getZ(i),
        h = pos.getY(i) / height,
        v = (0.84 - h) / 0.335
      if (v < 0 || v > 1 || (w < 0.102 && v < 0.07) || (w > 0.208 && v > 0.46)) continue
      if (
        w > 0.185 &&
        base.getX(i) > 0.27 &&
        base.getY(i) < base.getX(i) * 0.66 &&
        base.getZ(i) < base.getX(i) * 0.6 &&
        style !== 7
      )
        continue
      let c = main
      if (style === 0 || style === 8) {
        const xx = ((x + 1 + (Math.floor(v * 5) % 2) * 0.057) % 0.115) - 0.057,
          yy = (((v * 5) % 1) - 0.5) * 0.118
        const r = Math.hypot(xx, yy)
        if (r < 0.032 + 0.01 * Math.cos(5 * Math.atan2(yy, xx))) c = r < 0.013 ? yellow : white
      }
      if (style === 1 && w < 0.11 - 0.255 * v) c = white
      if (style === 2 && (Math.abs(x + 0.076 - 0.29 * v) < 0.023 || Math.abs(v - 0.74) < 0.049)) c = dark
      if (style === 3 && (w > 0.238 || w < 0.009 || Math.abs(w - 0.175) < 0.009)) c = white
      if (style === 4 && ((v > 0.78 && v < 0.9) || (v > 0.18 && v < 0.258))) c = white
      if (style === 5 && Math.floor(x * 25) % 2 === 0) c = white
      if (style === 9 && Math.floor(v * 12) % 3 === 0) c = white
      const light = 0.81 + 0.165 * Math.sin(v * 22 + z * 7) + 0.052 * Math.cos(x * 23)
      col.setXYZ(i, c.r * light, c.g * light, c.b * light)
    }
    g.setAttribute('color', col)
  })
}
export function costume(a: T.Object3D, head: T.Object3D, i: number) {
  switch (i) {
    case 1:
      for (let d of sides) ball(a, ink, 0.045 * d, 0.13, 0.166, 0.054, 0.038, 0.024)
      ball(a, rust, 0, 0.13, 0.178, 0.023)
      break
    case 2:
      ring(a, 0xa56f61, 0, -0.29, 0, 0.215, 0.021).rotation.x = 1.57
      break
    case 4:
      ball(a, ink, 0, -0.03, 0.175, 0.083, 0.09, 0.018)
      box(a, snow, 0, -0.03, 0.197, 0.027, 0.096, 0.013)
      break
    case 5:
      line(a, ink, [-0.09, 0.17, 0.117], [0, -0.1, 0.188], 0.008)
      line(a, ink, [0.09, 0.17, 0.117], [0, -0.1, 0.188], 0.008)
      box(a, gold, 0, -0.105, 0.185, 0.065, 0.035, 0.041)
      break
    case 6:
      for (const d of sides) ball(a, gold, d * 0.215, -0.081, -0.089, 0.097, 0.39, 0.145)
      ball(head, gold, 0, 0.162, -0.028, 0.13, 0.124, 0.125)
      tube(head, 0x593620, 0.03, 0.295, 0, 0.029, 0.074).rotation.z = -0.35
      break
    case 7:
      for (const d of sides) {
        ball(head, 0x763722, d * 0.113, 0.155, -0.03, 0.067)
        ball(head, pink, d * 0.113, 0.16, 0.017, 0.036)
      }
      ball(a, 0xffda93, 0, -0.161, 0.14, 0.121, 0.17, 0.05)
      break
    case 8:
      for (const d of sides) {
        const lens = ring(head, ink, d * 0.049, 0.022, 0.14, 0.042, 0.006)
        lens.scale.y *= 0.72
        line(head, ink, [d * 0.091, 0.023, 0.14], [d * 0.114, 0.032, 0.014], 0.005)
      }
      line(head, ink, [-0.012, 0.024, 0.14], [0.012, 0.024, 0.14], 0.006)
      break
    case 9:
      ball(head, 0xe33941, 0, 0.123, -0.013, 0.141, 0.091, 0.131)
      ball(head, snow, 0, 0.235, -0.013, 0.045)
      ring(a, rust, 0, 0.164, 0, 0.159, 0.044).rotation.x = 1.57
      break
  }
}
export function extras(g: T.Object3D, i: number, c: number) {
  switch (i) {
    case 12:
      for (const d of sides) ball(g, pink, d * 0.112, -0.149, 0, 0.054, 0.079, 0.071)
      ring(g, ink, 0, -0.1, 0, 0.114, 0.012)
      break
    case 13:
    case 37:
      for (let d of sides) line(g, rust, [0.089 * d, 0.022, 0.06], [0, -0.21, 0.224], 0.011)
      if (i === 13) ball(g, gold, 0, -0.208, 0.221, 0.069, 0.069, 0.026)
      else {
        tube(g, snow, 0, -0.237, 0.218, 0.036, 0.094)
        box(g, ink, 0, -0.243, 0.25, 0.023, 0.013, 0.027)
      }
      break
    case 14:
      for (let d of sides)
        box(g, 0x53ff80, d * 0.147, -0.077, 0.377, 0.038, 0.547, 0.026).rotation.z = -0.111 * d
      break
    case 15:
    case 29:
    case 23:
      for (let d of sides) {
        const rim = ring(g, i === 15 ? teal : i === 23 ? pink : gold, d * 0.05, 0, 0, 0.045, 0.007)
        rim.scale.y *= 0.86
        if (i === 23)
          for (let k of sides)
            ball(g, pink, d * 0.085 + k * 0.008, 0.03, 0.009, 0.01, 0.017, 0.009).rotation.z = k * -0.64
      }
      box(g, i === 15 ? teal : i === 23 ? pink : gold, 0, 0, 0, 0.018, 0.009, 0.012)
      if (i === 15) line(g, teal, [0.107, -0.065, 0], [0.138, 0.156, -0.062], 0.014)
      break
    case 16:
      for (let d of sides) ball(g, 0xde832e, d * 0.089, 0.01, 0, 0.108, 0.116, 0.055)
      line(g, 0x584039, [0, 0, 0], [0.44, 0.346, 0.017], 0.041)
      break
    case 17:
      ball(g, ink, 0, 0.073, 0.023, 0.083, 0.094, 0.034)
      ball(g, snow, 0, 0.074, 0.049, 0.064, 0.064, 0.013)
      line(g, rust, [0, 0.074, 0.065], [0.01, 0.12, 0.065], 0.005)
      break
    case 18:
      ring(g, teal, 0, 0, 0, 0.324, 0.089).rotation.x = 1.57
      for (let k = 0; k < 6; k++)
        ball(g, snow, 0.34 * Math.sin(k * 1.047), 0, 0.34 * Math.cos(k * 1.047), 0.09)
      break
    case 19:
    case 33:
      for (let j = 0; j < 20; j++) {
        const q = (j * Math.PI) / 10,
          r = i === 19 ? 0.195 : 0.27
        ball(
          g,
          [gold, teal, pink, rust][j % 4],
          r * Math.cos(q),
          i === 19 ? -0.125 - 0.11 * Math.sin(q) : 0,
          r * Math.sin(q),
          i === 19 ? 0.041 : 0.055,
        )
      }
      break
    case 20:
      for (let j = 0; j < 10; j++)
        ball(
          g,
          j % 2 ? teal : gold,
          0.091 * Math.cos(j * 0.63),
          0.046,
          0.087 * Math.sin(j * 0.63),
          0.032,
          0.076,
          0.035,
        )
      break
    case 21:
      ball(g, pink, 0, 0, 0.016, 0.098, 0.075, 0.212)
      for (let d of sides) ball(g, snow, 0.03 * d, 0.037, 0.178, 0.022)
      break
    case 22:
      for (let d of sides) ring(g, gold, d * 0.127, -0.21, 0, 0.051, 0.013)
      break
    case 24:
      tube(g, 0x703fd8, 0, 0.017, 0, 0.138, 0.067)
      ball(g, pink, 0, 0.007, 0.106, 0.159, 0.023, 0.121)
      break
    case 25:
      box(g, teal, 0, -0.094, 0.393, 0.106, 0.706, 0.026).rotation.z = 0.6
      ball(g, pink, 0.155, -0.305, 0.429, 0.07)
      break
    case 26:
      tube(g, ink, 0, 0.065, 0, 0.067, 0.132)
      tube(g, ink, 0, 0, 0, 0.109, 0.018)
      tube(g, rust, 0, 0.045, 0, 0.068, 0.031)
      break
    case 27:
      box(g, rust, 0, -0.216, 0.221, 0.064, 0.393, 0.021, 1)
      for (let j = 0; j < 7; j++) ball(g, snow, j % 2 ? 0.012 : -0.012, -0.045 - 0.053 * j, 0.233, 0.011)
      break
    case 28:
      box(g, rust, 0, -0.297, -0.09, 0.58, 0.96, 0.046, 1).rotation.x = 0.173
      break
    case 30:
      ball(g, c, 0, 0, 0, 0.094, 0.129, 0.098)
      ball(g, snow, 0.075, 0.03, 0.046, 0.063)
      break
    case 31:
      for (const d of sides) box(g, 0x663822, d * 0.104, -0.035, -0.092, 0.039, 0.16, 0.045, 1)
      break
    case 32:
      tube(g, gold, 0, 0.043, 0, 0.131, 0.098)
      for (let j = 0; j < 8; j++)
        ball(g, j % 2 ? pink : teal, 0.115 * Math.sin(j * 0.785), 0.11, 0.115 * Math.cos(j * 0.785), 0.03)
      break
    case 34:
      for (const d of sides) {
        ball(g, ink, d * 0.036, -0.065, 0, 0.045, 0.012, 0.012)
        ring(g, ink, d * 0.083, -0.052, 0, 0.014, 0.006)
      }
      break
    case 35:
      ring(g, ink, 0, 0, 0, 0.224, 0.057).rotation.x = 1.57
      box(g, gold, 0, 0, 0.258, 0.254, 0.162, 0.048, 1)
      ball(g, rust, 0, 0, 0.294, 0.058)
      break
    case 36:
      ball(g, gold, 0.237, 0.201, 0.162, 0.087)
      ball(g, gold, 0.238, 0.289, 0.221, 0.063)
      ball(g, rust, 0.239, 0.277, 0.281, 0.047, 0.022, 0.036)
      for (let d of sides) ball(g, ink, 0.239 + d * 0.028, 0.302, 0.266, 0.01)
      break
    case 38:
      for (let d of sides) {
        ball(g, snow, d * 0.087, 0.13, 0, 0.062, 0.163, 0.043).rotation.z = -d * 0.24
        ball(g, pink, d * 0.09, 0.142, 0.036, 0.031, 0.125, 0.017).rotation.z = -d * 0.24
      }
      break
    case 39:
      for (let d of sides) ball(g, rust, d * 0.121, 0, 0, 0.139, 0.108, 0.05)
      ball(g, gold, 0, 0, 0.026, 0.068)
      break
  }
}
