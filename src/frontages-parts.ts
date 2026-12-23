import type { Block } from './districts'
import type { Place } from '../shared/city'
import { rise } from '../shared/blocks'
import { roadZ } from '../shared/road'

export const ink = 0x192f40,
  iron = 0x334452,
  glass = 0x365f73,
  pane = 0x6798a5,
  brass = 0xf3ae46,
  ivory = 0xffebc8,
  lamp = 0xfff2c9,
  warm = 0xe2af71,
  red = 0xd84439,
  teal = 0x208882,
  pine = 0x39724c,
  spruce = 0x1b5147,
  snow = 0xe8f1f2,
  wood = 0xad673b,
  oak = 0x6e422e,
  stone = 0xb6aca1
export const sides = [-1, 1]
const { PI } = Math
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0')

/**
 * Each lot faces the camera from the road. Positive x is right as seen from
 * that side, positive depth recedes away from the street. Keep one level
 * foundation even where the hill starts rising behind the entrance.
 */
export class Lot {
  private x: number
  private y: number
  private z: number
  private yaw: number
  private sin: number
  private cos: number
  constructor(
    private b: Block,
    readonly q: Place,
    quay = false,
  ) {
    const face = Math.sign(q.road - q.z)
    this.x = q.x
    this.y = rise(q.z)
    this.z = q.road - face * 11.55
    this.yaw = face > 0 ? 0 : PI
    // Follow the curved kerb at the two pier gates.
    if (quay) this.yaw -= Math.atan((roadZ(q.x + 2) - roadZ(q.x - 2)) / 4)
    this.cos = Math.cos(this.yaw)
    this.sin = Math.sin(this.yaw)
  }
  shape(
    id: number,
    c: number,
    x: number,
    y: number,
    d: number,
    w: number,
    h: number,
    l: number,
    yaw = 0,
    pitch = 0,
    roll = 0,
  ) {
    const z = this.z - x * this.sin - d * this.cos
    this.b.shape(
      id,
      c,
      this.x + x * this.cos - d * this.sin,
      this.y + y - rise(z),
      z,
      w,
      h,
      l,
      this.yaw + yaw,
      pitch,
      roll,
    )
  }
  box(
    c: number,
    x: number,
    y: number,
    d: number,
    w: number,
    h: number,
    l: number,
    yaw = 0,
    pitch = 0,
    roll = 0,
  ) {
    this.shape(0, c, x, y, d, w, h, l, yaw, pitch, roll)
  }
  post(c: number, x: number, y: number, d: number, r: number, height: number) {
    this.shape(1, c, x, y, d, r, height, r)
  }
  disk(c: number, x: number, y: number, d: number, r: number, thickness: number) {
    this.shape(1, c, x, y, d, r, thickness, r, 0, PI / 2)
  }
  oval(c: number, x: number, y: number, d: number, rx: number, ry: number, thickness: number, tilt: number) {
    this.shape(1, c, x, y, d, rx, thickness, ry, PI / 2, PI / 2 - tilt, PI / 2)
  }
  gem(c: number, x: number, y: number, d: number, r: number, h = r, l = r) {
    this.shape(2, c, x, y, d, r, h, l)
  }
  // Box-section struts, canopy ribs, cables and railings between two points.
  beam(c: number, x: number, y: number, d: number, xx: number, yy: number, dd: number, r: number) {
    const dx = xx - x,
      dy = yy - y,
      dz = d - dd
    this.box(
      c,
      (x + xx) / 2,
      (y + yy) / 2,
      (d + dd) / 2,
      r,
      r,
      Math.hypot(dx, dy, dz),
      Math.atan2(dx, dz),
      -Math.atan2(dy, Math.hypot(dx, dz)),
    )
  }
  private label(
    text: string,
    x: number,
    y: number,
    d: number,
    w: number,
    h: number,
    bg: number,
    fg: number,
    turn = 0,
  ) {
    const z = this.z - x * this.sin - d * this.cos
    this.b.sign(
      text,
      this.x + x * this.cos - d * this.sin,
      y + this.y - rise(z),
      z,
      w,
      h,
      this.yaw + turn,
      hex(bg),
      hex(fg),
    )
  }
  sign(
    w: number,
    h: number,
    y: number,
    d: number,
    bg: number,
    fg = ivory,
    text = this.q.name.toUpperCase(),
    x = 0,
  ) {
    this.box(ink, x, y, d + 0.13, w + 0.22, h + 0.18, 0.28)
    this.label(text, x, y, d - 0.025, w, h, bg, fg)
  }
  // A vertical sign for drivers approaching from either end of the block.
  blade(x: number, y: number, bg: number, fg = ivory) {
    this.box(iron, x, y + 0.69, -1.33, 0.14, 0.16, 2.94)
    this.box(bg, x, y, -1.73, 0.216, 1.26, 1.89)
    this.box(lamp, x, y - 0.615, -1.73, 0.23, 0.088, 1.89)
    for (const s of sides) this.label(this.q.mark, x + s * 0.123, y, -1.73, 1.86, 1.1, bg, fg, (s * PI) / 2)
  }
  // Public entrance, visible from the visit radius. Keep the player and
  // navigator chevron clear of the jambs, awnings and overhead signs.
  entry(accent: number, open = false) {
    this.box(iron, 0, 0.163, -0.814, 3.24, 0.062, 1.68)
    this.box(accent, 0, 0.199, -0.835, 3.14, 0.023, 1.47)
    this.box(lamp, 0, 0.217, -1.389, 1.62, 0.019, 0.071)
    this.box(ink, 0, 3.025, -0.16, 3.35, 0.23, 0.38)
    this.box(lamp, 0, 2.892, -0.22, 2.7, 0.069, 0.21)
    if (!open) this.box(0x846044, 0, 1.53, -0.077, 3, 2.8, 0.16)
    for (const s of sides) {
      this.box(accent, s * 1.504, 1.56, -0.18, 0.17, 3.1, 0.348)
      if (open) continue
      const first = this.b.parts[0].length
      this.box(glass, s * 0.7, 1.526, -0.172, 1.31, 2.52, 0.062)
      this.box(pane, s * 0.7, 2.48, -0.21, 1.27, 0.533, 0.023)
      this.box(iron, s * 0.7, 2.14, -0.223, 1.314, 0.081, 0.095)
      this.box(accent, s * 0.7, 0.62, -0.222, 1.314, 0.095, 0.073)
      this.box(ivory, s * 0.164, 1.432, -0.26, 0.074, 0.69, 0.118)
      this.b.panel(first, this.x, this.z, s * Math.sign(this.cos))
    }
  }
  windows(x: number, y: number, d: number, w: number, h: number, n: number, frame = ink) {
    this.box(frame, x, y, d, w + 0.21, h + 0.25, 0.16)
    const step = w / n
    for (let i = 0; i < n; i++) {
      const c = (i + Math.floor(x + y + this.q.id)) % 5
      this.box(
        c === 0 ? warm : c === 1 ? pane : glass,
        x + step * (i - (n - 1) / 2),
        y,
        d - 0.099,
        step - 0.086,
        h,
        0.095,
      )
    }
    this.box(frame, x, y + h * 0.19, d - 0.169, w, 0.068, 0.083)
  }
  flag(x: number, y: number, d: number, c: number) {
    this.post(iron, x, y + 1.57, d, 0.059, 3.14)
    this.box(c, x + 0.74, y + 2.53, d, 1.5, 0.91, 0.05)
    this.box(ivory, x + 0.36, y + 2.53, d - 0.029, 0.122, 0.91, 0.044)
    this.gem(brass, x, y + 3.16, d, 0.135)
  }
}
