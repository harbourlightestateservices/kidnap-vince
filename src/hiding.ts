import * as T from 'three'
import { prop } from './venues'
import { disposeMs } from '../shared/incident'
import { box, ball, tube, ring, group, batch, softMask, shade } from './art'
import { enclosed, guarded, hideFrame, landmarks, occupant, spotKey, type Spot } from '../shared/hiding'
import { dist, pavement, type World } from '../shared/sim'

function build(kind: Spot['kind']) {
  const root = new T.Group(),
    m = group(root)
  const pivots: T.Group[] = []
  const ink = 0x193338,
    steel = 0x7a9396
  if (kind === 'Bush') {
    for (let n = 0; n < 12; n++) {
      const a = n * 2.4
      ball(
        m,
        [0x215940, 0x428858, 0x649947][n % 3],
        0.67 * Math.sin(a),
        0.65 + 0.25 * Math.cos(a),
        0.25 * Math.cos(a),
        0.58,
        0.64,
        0.48,
      )
    }
    for (let n = 0; n < 7; n++)
      ball(m, 0xffcc54, Math.sin(n * 5), 1.17 + 0.15 * Math.cos(n), 0.37 * Math.cos(n * 4), 0.055)
  } else if (kind === 'Closet') {
    // Hollow carcass. Each panel rotates about its own outside edge.
    box(m, 0x382a29, 0, 1.03, 0.51, 2.08, 2.06, 0.08)
    box(m, 0x8b5134, 0, 0.064, 0, 2.1, 0.13, 1.12)
    box(m, 0x4b352f, 0, 2.14, 0, 2.21, 0.12, 1.19)
    box(m, 0xb17b4d, 0, 2.065, 0, 2.13, 0.055, 1.14)
    for (const d of [-1, 1]) {
      box(m, 0x683d2d, d * 1, 1.04, 0, 0.1, 2.06, 1.08)
      const door = group(root, d * 0.99, 0, -0.54)
      door.name = d < 0 ? 'Left door' : 'Right door'
      pivots.push(door)
      box(door, 0x955339, -d * 0.49, 1.08, 0, 0.968, 1.94, 0.09)
      for (const y of [0.55, 1.56]) {
        box(door, 0x683d2d, -d * 0.49, y, -0.05, 0.76, 0.69, 0.04)
        box(door, 0xb7794d, -d * 0.49, y, -0.074, 0.68, 0.61, 0.04)
      }
      for (const y of [0.29, 1.84]) tube(door, 0xd6a35c, 0, y, -0.04, 0.027, 0.19)
      ball(door, 0xfac367, -d * 0.885, 1.05, -0.107, 0.067)
      batch(door)
    }
  } else if (kind === 'Recycling bin' || kind === 'Dumpster') {
    const bin = kind === 'Recycling bin'
    const width = bin ? 0.93 : 2.15,
      height = bin ? 1.19 : 1.33,
      depth = bin ? 0.98 : 1.15
    for (const x of bin ? [-0.49, 0.49] : [0]) {
      const paint = bin ? (x > 0 ? 0x317eab : 0x368462) : 0x286658
      box(m, ink, x, 0.18, 0, width, 0.08, depth)
      for (const d of [-1, 1]) {
        box(m, paint, x, height / 2 + 0.08, d * (depth / 2 - 0.04), width, height - 0.17, 0.08)
        box(m, paint, x + d * (width / 2 - 0.04), height / 2 + 0.08, 0, 0.08, height - 0.17, depth)
        for (const j of [-1, 1])
          tube(m, ink, x + j * (width / 2 - 0.12), 0.13, d * (depth / 2 - 0.13), 0.13, 0.12).rotation.z =
            Math.PI / 2
        if (bin) ring(m, 0xe2f7ea, x, 0.74, d * (depth / 2 + 0.014), 0.155, 0.031)
        else {
          for (const dx of [-0.85, -0.42, 0, 0.42, 0.85])
            box(m, 0x418477, dx, 0.68, d * 0.58, 0.07, 0.9, 0.055)
          box(m, steel, 0, 1.14, d * 0.61, 0.54, 0.08, 0.06)
        }
      }
      const lid = group(root, x, height, depth / 2)
      pivots.push(lid)
      lid.name = 'Hinged lid'
      box(lid, ink, 0, 0, -depth / 2, width + 0.046, 0.1, depth + 0.06, 1)
      for (const d of [-1, 0, 1])
        box(lid, 0x35545a, width * d * 0.3, 0.061, -depth / 2, 0.056, 0.036, depth * 0.81)
      box(lid, steel, 0, -0.015, -depth - 0.046, 0.31, 0.076, 0.078)
      batch(lid)
    }
  } else if (kind === 'Tires') {
    for (const d of [-1, 1])
      for (let j = 0; j < 4; j++)
        ring(m, j === 2 ? 0xf5ab31 : 0x202739, d * 0.54, 0.145 + j * 0.283, 0, 0.38, 0.147).rotation.x =
          Math.PI / 2
  }
  if (m.children.length) {
    batch(m)
    shade(root, 0, 0, 1.7, 1.07)
  }
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: softMask(),
      color: 0x51ffdb,
      blending: T.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    }),
  )
  glow.position.y = kind === 'Closet' ? 2.04 : 1.35
  root.add(glow)
  const pin = group(root, 0, glow.position.y + 0.42, 0)
  for (const d of [-1, 1]) box(pin, 0x72ffe2, 0.105 * d, 0, 0, 0.28, 0.087, 0.078).rotation.z = d * 0.62
  const pill = kind === 'Closet' || kind === 'Dumpster' ? group(root) : undefined
  return { root, glow, pin, pivots, pill }
}
export class Scenery {
  private models = new Map<Spot['kind'], ReturnType<typeof build>[]>()
  constructor(private scene: T.Group) {}
  update(w: World, cam: T.Camera, now: number, reduced: boolean) {
    const counts = new Map<Spot['kind'], number>()
    for (const models of this.models.values()) for (const m of models) m.root.visible = false
    for (const c of landmarks()) {
      if (Math.abs(cam.position.x - c.x) > 63 || dist(c, cam.position) > 63) continue
      const idx = counts.get(c.kind) || 0
      counts.set(c.kind, idx + 1)
      if (!this.models.has(c.kind)) this.models.set(c.kind, [])
      const group = this.models.get(c.kind)!
      const { root, glow, pin, pivots, pill } = (group[idx] ??= build(c.kind))
      if (!root.parent) this.scene.add(root)
      root.position.set(c.x, pavement(c) ? 0.145 : 0.015, c.z)
      root.visible = true
      root.rotation.y = -(c.facing || 0)
      const h = enclosed(c) ? occupant(w, c) : undefined
      const q = w.incident
      const bin = q?.phase === 'dispose' && q.bin?.x === c.x && q.bin.z === c.z
      const age = bin ? now - q.until + disposeMs : 0
      const searched = pill && w.searches?.[spotKey(c)]
      const elapsed = searched ? now - searched.at : -1
      const open = h
        ? hideFrame(h, now).open
        : bin
          ? T.MathUtils.smoothstep(age, 0, 340) *
            (1 - T.MathUtils.smoothstep(age, disposeMs - 250, disposeMs))
          : elapsed >= 0 && elapsed < 1500
            ? T.MathUtils.smoothstep(elapsed, 0, 330) * (1 - T.MathUtils.smoothstep(elapsed, 1090, 1500))
            : 0
      if (pill) {
        // Reused scenery must never carry a pill over to a different stop.
        pill.visible = !!searched && searched.state !== 'empty' && !h && !bin && open > 0
        if (pill.visible) {
          if (!pill.children.length) prop(pill, 35)
          const lift = reduced ? 1 : T.MathUtils.smoothstep(elapsed, 120, 480)
          pill.position.set(0, (c.kind === 'Closet' ? 0.86 : 1.16) + lift * 0.42, -0.18)
          pill.rotation.y = reduced ? 0 : Math.sin(elapsed / 260) * 0.5
          pill.scale.setScalar(open)
        }
      }
      for (const [i, hinge] of pivots.entries()) {
        if (c.kind === 'Closet') hinge.rotation.y = (i === 0 ? 1 : -1) * open * 1.81
        else hinge.rotation.x = c.kind === 'Recycling bin' && i === 0 ? 0 : open * 1.96
      }
      pin.visible = glow.visible =
        (q?.phase === 'body' && !!q.carrying && c.kind === 'Dumpster' && dist(c, cam.position) < 42) ||
        (!h && !!w.raid && !w.raid.pursuit && w.zone !== 3 && dist(c, cam.position) < 24 && !guarded(w, c))
      if (!pin.visible) continue
      const k = reduced ? 0 : Math.sin(now * 0.004 + c.x)
      pin.quaternion.copy(cam.quaternion)
      glow.scale.setScalar(2.5 + k * 0.38)
      glow.material.opacity = 0.66 + k * 0.14
    }
  }
}

export function skiHeight(i: number, now: number, reduced: boolean) {
  return reduced ? 0.04 : 0.04 + 0.043 * Math.sin(now * 0.006 + i)
}

export function jetSki(i: number) {
  const root = new T.Group()
  const body = group(root),
    color = [0x20b89d, 0x4495f6, 0xff5733, 0x9b6ad7, 0xff8a41, 0xffc123][i]
  ball(body, 0x14253d, 0, 0.13, 0, 0.61, 0.3, 1.53)
  ball(body, color, 0, 0.315, -0.24, 0.605, 0.245, 1.32)
  box(body, 0x203344, 0, 0.434, 0.26, 0.65, 0.22, 1.36, 1)
  ball(body, 0x293b46, 0, 0.587, 0.34, 0.315, 0.178, 0.74)
  box(body, color, 0, 0.603, -0.69, 0.74, 0.465, 0.67, 1).rotation.x = -0.27
  box(body, 0x9fd9e3, 0, 0.855, -0.756, 0.62, 0.224, 0.12, 1).rotation.x = -0.42
  box(body, 0x243745, 0, 0.89, -0.49, 1.09, 0.069, 0.092, 1)
  for (const d of [-1, 1]) {
    box(body, 0xe4fdff, d * 0.54, 0.4, -0.3, 0.071, 0.074, 1.19)
    box(body, 0x102131, d * 0.43, 0.89, -0.49, 0.287, 0.106, 0.112)
  }
  batch(body)
  const wake = group(root, 0, 0.109, 1)
  for (const d of [-1, 1])
    for (let j = 0; j < 8; j++)
      ball(
        wake,
        j % 2 ? 0xb6e4df : 0xeafaff,
        d * (0.39 + 0.13 * j),
        0,
        j * 0.53,
        0.14 + j * 0.042,
        0.052,
        0.4,
      )
  return { root, wake }
}
