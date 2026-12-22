import { stands, parkTents } from '../../shared/festival/park-layout'
import * as T from 'three'
import { group, box, ball, tube, line } from '../art'
import { card, pack, white, navy, ink, teal, coral, gold, mint, pi } from './sports-art'
import { sample } from '../../shared/festival/sports-rules'
const palette = [0xf45062, 0x169f91, 0x613f85, 0xe97c33, 0x30385c]

// Little groups waiting for their turn on the deck. Board graphics and
// hat colours repeat around the park like a local crew's matching gear.
function locals(root: T.Group, x: number, z: number, yaw: number, seed: number, n: number) {
  const g = group(root, x, 0, z)
  g.rotation.y = yaw
  box(g, 0x55657e, 0, 0.203, -0.21, n * 0.981 + 1.32, 0.392, 0.944)
  box(g, white, 0, 0.387, -0.21, n * 0.981 + 1.36, 0.09, 0.992)
  for (let j = 0; j < n; j++) {
    const p = group(g, (j - (n - 1) / 2) * 1.027, 0.429, -0.089 + sample(seed, j) * 0.158)
    p.scale.setScalar(0.831 + sample(j, seed) * 0.162)
    const col = palette[(j + seed) % 5],
      skin = [0xd78d66, 0x995037, 0xf2bf8b, 0xc58765][(j + seed) % 4]
    const cap = palette[(j + seed + 2) % 5]
    tube(p, col, 0, 1.149, 0, 0.237, 0.653, 0.9)
    tube(p, white, 0, 0.88, 0, 0.243, 0.071)
    ball(p, skin, 0, 1.689, 0, 0.207, 0.253, 0.209)
    ball(p, cap, 0, 1.812, -0.019, 0.236, 0.166, 0.232)
    box(p, cap, 0, 1.805, 0.152, 0.383, 0.033, 0.338)
    box(p, ink, 0, 1.727, 0.185, 0.381, 0.067, 0.062)
    for (const s of [-1, 1]) {
      const a = s * 0.139
      line(p, navy, [a, 0.878, 0], [a * 1.319, 0.13, 0], 0.116)
      box(p, white, a * 1.319, 0.082, 0.058, 0.221, 0.155, 0.365)
      const y = j === 1 || (s < 0 && seed % 3 === 1) ? 1.93 : 0.967
      line(p, col, [s * 0.178, 1.399, 0], [s * 0.275, (y + 1.38) / 2, 0.04], 0.098)
      line(p, skin, [s * 0.275, (y + 1.38) / 2, 0.04], [s * 0.374, y, 0.13], 0.073)
      ball(p, skin, s * 0.381, y, 0.138, 0.082)
    }
  }
  const deck = group(g, 0.53 * n, 0.518, 0.448)
  deck.rotation.x = -0.388
  deck.rotation.z = 0.23
  box(deck, ink, 0, 0, 0, 0.293, 0.9, 0.04)
  box(deck, gold, 0, 0, 0.024, 0.26, 0.71, 0.02)
  for (const s of [-1, 1]) {
    box(deck, coral, 0, s * 0.196, 0.04, 0.253, 0.085, 0.021)
    line(deck, metal, [-0.18, s * 0.31, 0.086], [0.18, s * 0.31, 0.086], 0.031)
    for (const side of [-1, 1]) ball(deck, white, side * 0.127, s * 0.31, 0.081, 0.067)
  }
}
const metal = 0x9fa1b0
export function skateClub(scene: T.Scene, low: boolean) {
  const g = group(scene)
  for (const [i, [x, z, yaw, n]] of stands.entries()) {
    const fans = group(scene)
    locals(fans, x, z, yaw, i, Math.min(n, low ? 2 : 4))
    const hat = new T.SphereGeometry(1, 7, 5)
    const post = new T.CylinderGeometry(1, 1, 1, 6)
    fans.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      if (o.geometry.type === 'SphereGeometry') o.geometry = hat
      if (o.geometry.type === 'CylinderGeometry') o.geometry = post
    })
    // Each group has its own culling bounds. Avoid processing every
    // spectator on the far side of the park in the phone renderer.
    pack(fans)
    hat.dispose()
    post.dispose()
  }
  // Painted banks, safety cones and the little registration tent.
  for (const [x, z] of [
    [-22, 11],
    [-34, -27],
    [-7, -51],
    [7, 35],
    [22, 29],
    [34, 1],
    [4.8, -28],
    [-34, 41],
  ]) {
    for (let j = 0; j < 3; j++) {
      const u = group(g, x, 0, z + j * 0.964)
      box(u, ink, 0, 0.043, 0, 0.448, 0.081, 0.448)
      tube(u, 0xff5a25, 0, 0.34, 0, 0.171, 0.567, 0.196)
      tube(u, white, 0, 0.371, 0, 0.113, 0.142, 0.715)
    }
  }
  for (const [x, z, yaw] of parkTents) {
    const tent = group(g, x, 0, z)
    tent.rotation.y = yaw
    for (const s of [-1, 1]) {
      for (const u of [-1, 1]) tube(tent, ink, s * 2.27, 1.665, u * 1.547, 0.043, 3.314)
      box(tent, s > 0 ? teal : 0x117772, 0, 3.539, s * 0.873, 5.21, 0.082, 2.071).rotation.x = s * 0.445
    }
    box(tent, teal, 0, 3.016, 0, 5.19, 0.42, 3.77)
    box(tent, ink, 0, 0.576, 0.941, 3.74, 1.15, 0.932)
    box(tent, white, 0, 1.148, 0.941, 3.842, 0.096, 0.961)
    for (let j = 0; j < 6; j++) {
      const q = group(tent, 0.514 * j - 1.28, 1.816, 0.911)
      q.rotation.z = -0.214
      box(q, palette[j % 5], 0, 0, 0, 0.39, 1.234, 0.062)
      for (const s of [-1, 1]) {
        ball(q, palette[j % 5], 0, 0.578 * s, 0, 0.193, 0.171, 0.039)
        box(q, ink, 0, s * 0.392, 0.066, 0.373, 0.051, 0.081)
      }
    }
  }
  pack(g)
  const stamps = [
    [-28, 19, 3.2, 0],
    [-28, -7, 3.6, 0],
    [-28, -28, 2.85, 0],
    [-23, -52, 3, 0],
    [-0.1, -26, 2.8, pi],
    [0, 11, 3.7, pi],
    [10, 42, 2.1, -pi / 2],
    [28, 13, 3.5, 0],
    [28, -24, 4.8, 0],
  ]
  for (const [i, [x, z, r, yaw]] of stamps.entries()) {
    const disk = card(
      scene,
      x,
      0.016,
      z,
      r * 2,
      r * 2,
      (c, w, h) => {
        const col = ['#354465', '#e96743', '#0c8888', '#8455a8'][i % 4]
        c.translate(w / 2, h / 2)
        c.fillStyle = col
        c.beginPath()
        c.arc(0, 0, w * 0.488, 0, pi * 2)
        c.fill()
        c.strokeStyle = '#ffce48'
        c.lineWidth = 7
        c.beginPath()
        c.arc(0, 0, w * 0.432, 0, pi * 2)
        c.stroke()
        c.rotate(-0.178)
        c.fillStyle = '#fff7cb'
        c.textAlign = 'center'
        c.font = '900 111px "Barlow Condensed",sans-serif'
        c.fillText(['DRY', 'HIGH', 'SALT'][i % 3], 0, -2, w * 0.689)
        c.fillText(['DOCK', 'TIDE', 'AIR'][i % 3], 0, 87, w * 0.624)
        c.fillStyle = '#ffc633'
        for (let j = -1; j < 2; j++) c.fillRect(j * 43 - 11, 106, 22, 11)
      },
      384,
      true,
    )
    disk.rotation.set(-pi / 2, yaw, 0, 'YXZ')
  }
}
