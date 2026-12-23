import { SphereGeometry, type Object3D } from 'three'
import type { PersonalStyle } from '../shared/style'
import { ball, box, tube } from './art'
import { part } from './street-people'
import { swatches } from './stylist-colors'

// Bake each metal/fabric variant just once and reuse it on the hand rig,
// steering wheel and world model. Even the bead bracelet is one draw.
export function wristPiece(parent: Object3D, s: PersonalStyle, radius: number) {
  const metal = swatches.metal[s.metal], hat = swatches.hatColor[s.hatColor] || 0x204574
  const key = 'Wrist ' + s.wrist + '/' + (s.wrist === 3 ? hat : metal)
  const mesh = part(parent, key, g => {
    const r = 0.046
    if (s.wrist === 4) {
      const bead = new SphereGeometry(1, 8, 6)
      for (let j = 0; j < 16; j++) {
        const a = Math.PI * j / 8
        ball(g, j % 4 ? 0x21293c : metal, r * Math.sin(a), 0, r * Math.cos(a), j % 4 ? 0.01 : 0.012).geometry = bead
      }
      return
    }
    tube(g, s.wrist === 3 ? hat : s.wrist === 2 ? metal : 0x302731,
      0, 0, 0, r, s.wrist === 3 ? 0.077 : 0.036)
    if (s.wrist === 1) {
      box(g, metal, 0, 0, r, 0.062, 0.069, 0.021, 1)
      box(g, 0x143c45, 0, 0, r + 0.012, 0.048, 0.054, 0.009, 1)
      box(g, 0x85eed1, 0, 0.008, r + 0.017, 0.03, 0.006, 0.003)
    } else {
      for (const side of [-1, 1]) tube(g, s.wrist === 3 ? 0xfff2d8 : 0x383143,
        0, side * (s.wrist === 3 ? 0.02 : 0.009), 0, r + 0.001, 0.006)
    }
  })
  mesh.castShadow = mesh.receiveShadow = false
  mesh.name = 'Player wristband'
  mesh.scale.set(radius / 0.046, 1, radius / 0.046)
  return mesh
}
