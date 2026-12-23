import type * as T from 'three'
import { box } from './art'
import { bud } from './venue-furnishings'
const brass = 0xefaf46,
  cream = 0xffefd2,
  navy = 0x193747,
  cherry = 0xc34c40,
  pine = 0x2e665e
const palette = [0xdd7240, 0x3c8a79, 0xad354a, 0x3f7096, 0xe6aa45, 0x924c77]
const glass = [0x733727, 0x245f4a, 0x574332, 0xa66122, 0x275469, 0x5f2c33]
const sides = [-1, 1]

function books(g: T.Group, x: number, y: number, i: number) {
  const height = 0.259 + (i % 7) * 0.032,
    c = palette[i % 6]
  box(g, c, x, y + height / 2, 0.117, 0.187, height, 0.329)
  for (const h of [height * 0.21, height * 0.82]) box(g, brass, x, y + h, 0.289, 0.172, 0.015, 0.021)
  box(g, cream, x, y + height * 0.594, 0.292, 0.113, 0.058, 0.024)
}

function parcel(g: T.Group, x: number, y: number, i: number, wide = false) {
  const c = palette[i % 6],
    w = wide ? 0.573 : 0.369,
    h = wide ? 0.33 : 0.421
  box(g, c, x, y + 0.5 * h, 0.069, w, h, 0.412)
  box(g, cream, x, y + 0.53 * h, 0.283, w * 0.647, h * 0.367, 0.016)
  box(g, navy, x, y + 0.51 * h, 0.297, w * 0.39, h * 0.086, 0.012)
  box(g, brass, x, y + 0.93 * h, 0.289, w * 0.99, 0.013, 0.012)
}

function marketCrate(g: T.Group, x: number, y: number, i: number, bread: boolean) {
  const c = bread
    ? [0xc57b3e, 0xeaae5e, 0xb65f2c][i % 3]
    : [0xdb513c, 0xa6c54c, 0xedb53c, 0xeba291, 0x68aa5e][i % 5]
  box(g, 0xad6e42, x, y + 0.083, 0.042, 0.808, 0.166, 0.56)
  box(g, 0xe0a066, x, y + 0.171, 0.333, 0.812, 0.082, 0.061)
  for (let j = 0; j < 5; j++) {
    const xx = x + ((j % 3) - 1) * 0.239 + (j >= 3 ? 0.12 : 0)
    const z = j < 3 ? 0.182 : -0.019
    bud(g, c, xx, y + 0.259, z, 0.148, bread ? 0.129 : 0.156, bread ? 0.224 : 0.149)
    if (!bread && j < 3) bud(g, pine, xx + 0.023, y + 0.388, z, 0.076, 0.028, 0.046).rotation.z = 0.63
  }
  box(g, cream, x + 0.16, y + 0.113, 0.373, 0.241, 0.118, 0.019)
}

function vase(g: T.Group, x: number, y: number, i: number) {
  const paint = palette[i % 6]
  bud(g, paint, x, y + 0.194, 0.068, 0.206, 0.216, 0.171)
  box(g, paint, x, y + 0.351, 0.069, 0.17, 0.195, 0.169)
  box(g, cream, x, y + 0.419, 0.077, 0.228, 0.066, 0.196)
  box(g, brass, x, y + 0.204, 0.222, 0.218, 0.047, 0.023)
}

function bouquet(g: T.Group, x: number, y: number, i: number) {
  const paint = [0xd85551, 0xe5857b, 0xfcda86, 0xf3c0bc, 0xf6eecc, 0xab6d9e]
  const h = 0.243 + 0.019 * (i % 4)
  bud(g, i % 2 ? cream : 0xb9674c, x, y + 0.119, 0.082, 0.222, 0.166, 0.183)
  box(g, brass, x, y + 0.191, 0.238, 0.201, 0.048, 0.026)
  for (let j = -1; j <= 1; j++) {
    bud(g, j ? pine : 0x67955c, x + j * 0.109, y + h + 0.022, 0.124, 0.079, 0.189, 0.051).rotation.z =
      -j * 0.69
    const xx = x + 0.127 * j,
      yy = y + h + 0.167 - 0.054 * Math.abs(j)
    const c = paint[(i + 6 + j) % 6]
    bud(g, c, xx, yy, 0.096, 0.105, 0.116, 0.132)
    bud(g, brass, xx, yy + 0.029, 0.186, 0.052)
  }
}

function beverage(g: T.Group, x: number, y: number, i: number) {
  const tint = glass[i % 6],
    h = (i % 5) * 0.003
  box(g, tint, x, y + 0.154 + h * 0.5, 0.158, 0.184, 0.308 + h, 0.173)
  bud(g, tint, x, y + 0.302 + h, 0.158, 0.114, 0.09, 0.104)
  box(g, tint, x, y + 0.393 + h, 0.159, 0.074, 0.139, 0.074)
  box(g, brass, x, y + 0.447 + h, 0.159, 0.083, 0.046, 0.081)
  box(g, i % 3 ? cream : cherry, x, y + 0.169, 0.249, 0.154, 0.13, 0.016)
  box(g, tint, x, y + 0.171, 0.262, 0.089, 0.03, 0.012)
}

function luggage(g: T.Group, x: number, y: number, i: number) {
  const h = 0.303 + (i % 3) * 0.042
  box(g, palette[i % 6], x, y + h * 0.5 + 0.046, 0.095, 0.452, h, 0.367)
  box(g, brass, x, y + h + 0.114, 0.097, 0.184, 0.043, 0.042)
  for (const s of sides) {
    box(g, navy, x + 0.126 * s, y + h * 0.5 + 0.036, 0.288, 0.029, h, 0.031)
    box(g, navy, x + 0.067 * s, y + h + 0.065, 0.093, 0.038, 0.089, 0.039)
    bud(g, navy, x + 0.143 * s, y + 0.039, 0.173, 0.049)
  }
  box(g, cream, x + 0.081, y + h * 0.669, 0.303, 0.089, 0.114, 0.016).rotation.z = 0.189
}

function screen(g: T.Group, x: number, y: number, i: number) {
  const tint = [0x4bc5c1, 0x4fa1dd, 0xf6a354, 0xf05e85][i % 4]
  box(g, navy, x, y + 0.268, 0.103, 0.646, 0.469, 0.268)
  box(g, tint, x, y + 0.299, 0.241, 0.58, 0.343, 0.019)
  box(g, navy, x, y + 0.305, 0.253, 0.535, 0.299, 0.015)
  for (let j = 0; j < 3; j++)
    box(g, tint, x - 0.181 + j * 0.143, y + 0.199 + 0.044 * j, 0.269, 0.102, 0.081 + 0.087 * j, 0.016)
  box(g, cream, x + 0.174, y + 0.382, 0.266, 0.099, 0.042, 0.014)
  box(g, brass, x, y + 0.081, 0.241, 0.137, 0.033, 0.021)
}

function boutique(g: T.Group, x: number, y: number, i: number, kind: string) {
  const c = palette[i % 6]
  for (let j = 0; j < (i % 3) + 1; j++) {
    const h = y + 0.069 + j * 0.136
    const hue = kind === 'cocoa' ? (i % 2 ? 0x9c3642 : 0x643330) : kind === 'smoke' ? 0x925636 : c
    box(g, hue, x, h, 0.066, 0.565, 0.127, 0.391)
    box(g, kind === 'cards' ? cream : brass, x, h + 0.047, 0.066, 0.568, 0.023, 0.397)
    box(g, cream, x, h, 0.269, 0.16, 0.061, 0.018)
    if (kind === 'cocoa') box(g, brass, x + 0.137, h, 0.067, 0.056, 0.136, 0.415)
  }
}

function firstAid(g: T.Group, x: number, y: number, i: number) {
  const tint = [pine, 0x2791a7, 0x335076, cherry][i % 4]
  box(g, cream, x, y + 0.181, 0.119, 0.339, 0.35, 0.303)
  box(g, tint, x, y + 0.052, 0.268, 0.337, 0.076, 0.027)
  if (i % 3) {
    box(g, tint, x, y + 0.226, 0.283, 0.185, 0.052, 0.022)
    box(g, tint, x, y + 0.226, 0.283, 0.052, 0.182, 0.022)
  } else {
    box(g, tint, x, y + 0.381, 0.111, 0.377, 0.064, 0.339)
    box(g, brass, x, y + 0.196, 0.286, 0.216, 0.043, 0.021)
  }
}

function sport(g: T.Group, k: number, x: number, y: number, i: number) {
  const c = palette[i % 6]
  if (k === 52) {
    box(g, 0xc8d2d5, x, y + 0.196, 0.199, 0.679, 0.062, 0.055)
    for (const s of sides) {
      box(g, navy, x + 0.212 * s, y + 0.184, 0.112, 0.122, 0.386, 0.359)
      box(g, c, x + 0.319 * s, y + 0.187, 0.112, 0.071, 0.261, 0.246)
    }
  } else if (k === 51) {
    bud(g, i % 3 ? 0xd67834 : 0xd4b388, x, y + 0.235, 0.082, 0.262)
    box(g, navy, x, y + 0.231, 0.308, 0.244, 0.023, 0.034)
    box(g, navy, x, y + 0.231, 0.308, 0.025, 0.271, 0.046)
  } else {
    // Visored ski/bike helmets and hard cases on alternate shelves.
    bud(g, c, x, y + 0.229, 0.082, 0.302, 0.271, 0.274)
    box(g, navy, x, y + 0.189, 0.282, 0.489, 0.179, 0.201)
    box(g, 0x86c3d4, x - 0.058, y + 0.219, 0.389, 0.29, 0.074, 0.024)
    box(g, cream, x, y + 0.076, 0.23, 0.499, 0.042, 0.162)
  }
}

function displayCount(k: number, kind: string) {
  if (kind === 'bottle' || kind === 'pub') return 9
  if (kind === 'clinic' || kind === 'tech') return 8
  if (kind === 'flower' || kind === 'terminal' || kind === 'cocoa' || kind === 'cards' || kind === 'smoke')
    return 6
  if (kind === 'club' && k === 11) return 7
  return 4
}

function item(g: T.Group, x: number, y: number, k: number, kind: string, i: number, row: number) {
  switch (kind) {
    case 'flower':
      return bouquet(g, x, y, i)
    case 'cake':
    case 'diner':
    case 'market':
      return marketCrate(g, x, y, i, kind !== 'market')
    case 'bottle':
    case 'pub':
      return beverage(g, x, y, i)
    case 'terminal':
    case 'taxi':
      return luggage(g, x, y, i)
    case 'tech':
      return parcel(g, x, y, i)
    case 'clinic':
      return i % 3 === 1 ? parcel(g, x, y, i) : firstAid(g, x, y, i)
    case 'smoke':
    case 'cards':
    case 'cocoa':
      return boutique(g, x, y, i, kind)
    case 'studio':
    case 'stage':
      return screen(g, x, y, i)
    case 'surf':
    case 'lodge':
      return row % 2 ? sport(g, k, x, y, i) : boutique(g, x, y, i, 'wool')
    case 'spa':
      return row % 2 ? vase(g, x, y, i) : boutique(g, x, y, i, 'linen')
    case 'sundae':
      return marketCrate(g, x, y, i, false)
    case 'coffee':
      return row % 2 ? parcel(g, x, y, i, true) : marketCrate(g, x, y, i, true)
    case 'vault': {
      box(g, 0x849294, x, y + 0.245, 0.087, 0.83, 0.47, 0.426)
      box(g, navy, x, y + 0.225, 0.311, 0.233, 0.086, 0.027)
      bud(g, brass, x + 0.274, y + 0.281, 0.341, 0.047)
      return
    }
  }
  if (k === 11) return vase(g, x, y, i)
  if (k === 12) return screen(g, x, y, i)
  if (k === 10 || k === 19) return boutique(g, x, y, i, 'cards')
  if (k === 13 || k === 67) return parcel(g, x, y, i, true)
  return sport(g, k, x, y, i)
}

// Each shelf shares the collision footprint of the original bookcase.
// Rows leave headroom and the top row stays below the location sign.
export function stock(g: T.Group, k: number, kind: string, accent: number, seed: number) {
  const rim = kind === 'flower' || kind === 'market' ? 0x916044 : 0x253d49
  box(g, 0x19313a, 0, 1.169, -0.33, 3.791, 2.34, 0.183)
  for (const s of sides) {
    box(g, rim, s * 1.851, 1.175, 0, 0.106, 2.332, 0.868)
    box(g, accent, s * 1.851, 1.161, 0.436, 0.062, 2.294, 0.029)
    for (const h of [0.151, 2.267]) bud(g, brass, s * 1.851, h, 0.468, 0.046)
  }
  for (let j = 0; j < 4; j++) {
    const y = 0.131 + j * 0.562
    box(g, rim, 0, y, 0.067, 3.693, 0.079, 0.758)
    box(g, accent, 0, y, 0.45, 3.724, 0.033, 0.032)
    const booksRow = j === 2 && (kind === 'cards' || kind === 'smoke' || kind === 'studio' || kind === 'taxi')
    if (booksRow) {
      for (let m = -8; m <= 8; m++) books(g, m * 0.201, y + 0.04, seed + m + 8)
      continue
    }
    const monitors = kind === 'tech' && j % 2 === 1
    const count = monitors ? 4 : displayCount(k, kind)
    for (let m = 0; m < count; m++) {
      const x = ((m - (count - 1) * 0.5) * 3.516) / count
      const i = seed + j * 13 + Math.floor(m * 0.5) * 7
      if (monitors) screen(g, x, y + 0.041, i)
      else item(g, x, y + 0.041, k, kind, i, j)
    }
  }
  box(g, rim, 0, 2.371, 0, 3.917, 0.081, 0.902)
  box(g, brass, 0, 2.383, 0.479, 3.929, 0.026, 0.051)
}
