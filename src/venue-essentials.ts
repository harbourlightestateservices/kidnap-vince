import * as T from 'three'
import { shops } from '../shared/city'
import { stockAt, type Product } from '../shared/commerce'
import { box, tube, group } from './art'
import { bud } from './venue-furnishings'
import type { ModelKit } from './festival/kit'

const iron = 0x253448,
  teal = 0x127368,
  trim = 0xedeacb,
  aqua = 0x85d5eb,
  mint = 0xa5ece9,
  gold = 0xe3a048,
  oak = 0x76432a
const sides = [-1, 1]
export function essentials(k: number) {
  const i = shops.indexOf(k)
  return i >= 0 && i % 6 < 2
}

function ticket(kit: ModelKit, parent: T.Group, x: number, product: Product, rx: boolean) {
  const tex = kit.paint(560, 116, (c) => {
    c.fillStyle = rx ? '#135b5d' : '#562f28'
    c.fillRect(0, 0, 560, 116)
    c.lineWidth = 4
    c.strokeStyle = rx ? '#94ded5' : '#f3c96b'
    c.strokeRect(6, 6, 548, 104)
    c.fillStyle = rx ? '#a0f2d7' : '#ffc468'
    c.fillRect(397, 7, 154, 102)
    c.font = '900 62px "Barlow Condensed",sans-serif'
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    c.fillStyle = '#fff0cb'
    c.fillText(product.name.toUpperCase(), 201, 54, 354)
    c.fillStyle = '#132f3b'
    c.fillText('$' + product.price, 474, 54, 112)
  })
  // Repeat the ticket on the near counter. A portrait player faces the
  // till from three metres, with both side aisles outside the camera.
  const m = kit.keep(
    new T.InstancedMesh(kit.keep(new T.PlaneGeometry()), kit.keep(new T.MeshBasicMaterial({ map: tex })), 2),
  )
  const pose = new T.Matrix4().makeScale(3.212, 0.665, 1)
  m.setMatrixAt(0, pose.setPosition(x, 2.918, -4.284))
  pose.makeScale(0.757, 0.157, 1)
  m.setMatrixAt(1, pose.setPosition(Math.sign(x) * 0.684, 1.196, -2.081))
  parent.add(m)
  m.name = 'price-board'
  m.userData.product = product.key
  m.userData.price = product.price
}

function atTill(g: T.Group, rx: boolean) {
  for (const side of sides) {
    const x = side * 0.684
    box(g, iron, x, 1.199, -2.112, 0.788, 0.193, 0.046)
    box(g, rx ? mint : gold, x, 1.289, -2.104, 0.786, 0.021, 0.089)
    box(g, rx ? teal : oak, x, 1.147, -2.414, 0.685, 0.091, 0.556)
  }
  for (const side of sides) {
    const x = -0.676 + side * 0.108
    tube(g, aqua, x, 1.359, -2.439, 0.092, 0.341, 1.02)
    tube(g, trim, x, 1.36, -2.439, 0.096, 0.132)
    tube(g, 0x297da5, x, 1.399, -2.439, 0.098, 0.026)
    tube(g, aqua, x, 1.56, -2.439, 0.092, 0.062, 0.48)
    tube(g, 0x217298, x, 1.612, -2.439, 0.048, 0.052)
    if (rx) {
      for (let i = 0; i < 3; i++) {
        const xx = 0.674 + side * 0.119
        const z = -2.254 - i * 0.136,
          y = 1.343 + i * 0.041
        box(g, 0x177263, xx, y, z, 0.21, 0.302, 0.112)
        box(g, trim, xx, y + 0.046, z + 0.061, 0.207, 0.104, 0.019)
        box(g, mint, xx, y + 0.043, z + 0.071, 0.066, 0.068, 0.014).rotation.z = 0.72
        box(g, mint, xx, y + 0.129, z + 0.058, 0.207, 0.027, 0.028)
      }
    } else {
      const xx = 0.685 + side * 0.12
      tube(g, 0x683521, xx, 1.371, -2.429, 0.097, 0.354)
      tube(g, trim, xx, 1.379, -2.429, 0.099, 0.159)
      tube(g, 0x9b3c32, xx, 1.409, -2.429, 0.101, 0.04)
      tube(g, 0x683521, xx, 1.598, -2.429, 0.098, 0.117, 0.49)
      tube(g, 0x5d3324, xx, 1.704, -2.429, 0.046, 0.142)
      tube(g, gold, xx, 1.782, -2.429, 0.053, 0.043)
    }
  }
}

// A single refrigerated bay on the left, matching the pharmacist’s directions.
export function cooler(g: T.Group, rx: boolean) {
  const shell = rx ? teal : iron
  box(g, shell, 0, 1.188, 0, 3.773, 2.376, 0.816)
  box(g, 0x376381, 0, 1.252, 0.231, 3.541, 2.004, 0.369)
  for (let shelf = 0; shelf < 3; shelf++) {
    const y = 0.203 + shelf * 0.683
    box(g, mint, 0, y, 0.409, 3.594, 0.051, 0.373)
    for (let j = -4; j <= 4; j++) {
      const x = j * 0.389
      tube(g, aqua, x, y + 0.259, 0.435, 0.119, 0.44, 1.037)
      tube(g, shelf % 2 ? trim : 0x277294, x, y + 0.259, 0.435, 0.127, 0.14)
      bud(g, aqua, x, y + 0.451, 0.435, 0.126, 0.109, 0.122)
      tube(g, shelf % 2 ? teal : trim, x, y + 0.554, 0.435, 0.071, 0.079)
    }
  }
  for (const d of sides) {
    box(g, iron, d * 1.827, 1.276, 0.517, 0.124, 2.189, 0.316)
    box(g, mint, d * 1.781, 1.276, 0.671, 0.032, 2.139, 0.049)
    box(g, trim, d * 0.174, 1.261, 0.723, 0.053, 0.593, 0.057)
    box(g, shell, d * 0.09, 1.261, 0.653, 0.15, 2.156, 0.087)
  }
  box(g, iron, 0, 0.131, 0.509, 3.718, 0.229, 0.307)
  box(g, trim, 0, 2.287, 0.553, 3.754, 0.1, 0.283)
  for (let j = 0; j < 4; j++) box(g, 0x628298, 0, 0.049 + j * 0.043, 0.674, 3.402, 0.019, 0.023)
}

function counterPack(g: T.Group) {
  const caseBox = group(g, 1.956, 1.11, -2.677)
  caseBox.rotation.y = -0.2
  box(caseBox, oak, 0, 0.052, 0, 1.039, 0.099, 0.715)
  for (const d of sides) {
    box(caseBox, oak, d * 0.472, 0.246, 0, 0.103, 0.369, 0.707)
    for (let j = 0; j < 2; j++)
      box(caseBox, j === 0 ? oak : gold, 0, 0.158 + j * 0.149, 0.31 * d, 1.04, 0.117, 0.059)
    for (let i = -1; i <= 1; i++) {
      const x = i * 0.289,
        z = d * 0.142
      tube(caseBox, 0x683521, x, 0.328, z, 0.119, 0.458)
      tube(caseBox, trim, x, 0.386, z, 0.121, 0.173)
      tube(caseBox, 0x683521, x, 0.538, z, 0.119, 0.144, 0.49)
      tube(caseBox, 0x5d3324, x, 0.68, z, 0.056, 0.202)
      tube(caseBox, gold, x, 0.786, z, 0.064, 0.051)
    }
  }
  for (let i = 0; i < 5; i++)
    box(caseBox, trim, -0.317 + 0.153 * i, 0.213, 0.358, 0.041, 0.224, 0.024).rotation.z = 0.21
}

function dispensary(g: T.Group) {
  const unit = group(g, 1.432, 1.111, -2.56)
  box(unit, teal, 0, 0.059, 0, 0.437, 0.119, 0.376)
  for (let i = 0; i < 2; i++) {
    const x = i * 0.217 - 0.108
    tube(unit, gold, x, 0.268, 0, 0.091, 0.291)
    tube(unit, trim, x, 0.278, 0, 0.093, 0.167)
    tube(unit, teal, x, 0.424, 0, 0.099, 0.061)
  }
  for (let i = 0; i < 3; i++) {
    const x = -1.511 + 0.224 * i
    box(g, trim, x, 1.247, -2.634, 0.189, 0.275, 0.196)
    box(g, i === 2 ? gold : teal, x, 1.278, -2.528, 0.194, 0.092, 0.021)
  }
  for (const d of sides) {
    const x = d * 1.764
    box(g, teal, x, 1.714, -5.015, 1.347, 1.118, 0.102)
    box(g, mint, x, 1.714, -4.94, 0.77, 0.263, 0.063)
    box(g, mint, x, 1.714, -4.939, 0.262, 0.77, 0.07)
  }
}

export function priceBoards(kit: ModelKit, root: T.Group, g: T.Group, k: number) {
  const rx = shops.indexOf(k) % 6 === 0,
    goods = stockAt(k)
  const drinks = goods.find((p) => p.prop === 32)
  const feature = goods.find((p) => p.prop === (rx ? 33 : 30)) ?? goods.find((p) => p !== drinks)
  // Both the price and name are drawn from the current menu. Alternate
  // city branches use the same product keys.
  if (drinks) ticket(kit, root, -4.387, drinks, rx)
  if (feature) ticket(kit, root, 4.387, feature, rx)
  atTill(g, rx)
  for (const side of sides) {
    const x = side * 4.387
    box(g, iron, x, 2.917, -4.4, 3.38, 0.806, 0.189)
    for (const d of sides) box(g, rx ? mint : gold, x + d * 1.27, 3.817, -4.465, 0.043, 1.072, 0.041)
  }
  const panel = kit.mesh(
    root,
    new T.PlaneGeometry(3.446, 2.027),
    new T.MeshBasicMaterial({
      color: 0x9addf3,
      transparent: true,
      opacity: 0.134,
      depthWrite: false,
    }),
  )
  panel.position.set(-4.38, 1.241, -4.079)
  if (rx) dispensary(g)
  else counterPack(g)
}
