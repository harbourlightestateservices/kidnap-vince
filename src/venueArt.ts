import * as T from 'three'
import { box, tube, ring, ball, line, group } from './art'
import { ModelKit } from './festival/kit'
import { attendant, roomTheme, deskLabels } from '../shared/visits'
import { place } from '../shared/city'
import { roomDetails, roomSurfaces } from './venue-rooms'
import { stock } from './venue-stock'
import { slidingEntry, threshold, windowBank, type Pane } from './venue-entry'
import { cooler, essentials, priceBoards } from './venue-essentials'

const navy = 0x142c3c,
  brass = 0xf2b94d,
  cream = 0xfff1ce,
  sea = 0x56d4c1,
  red = 0xe95751,
  walnut = 0x784638
type Palette = [number, number, number, number] // walls, trim, counter, floor
const palettes: Record<string, Palette> = {
  vault: [0x214245, 0xe9ba69, 0x4f3026, 0xbaaea1],
  terminal: [0x386481, 0xffaf37, 0x224059, 0x8ba2ac],
  clinic: [0x82c8ca, 0xfff4df, 0x236980, 0xc4d0c8],
  market: [0x854329, 0xf3cd6e, 0x307361, 0xba7955],
  wash: [0xacc9d2, 0xe4eee8, 0x326780, 0xc3bcb9],
  lodge: [0x813f2d, 0xfec669, 0x3b5456, 0x916747],
  surf: [0x1c96a1, 0xfcdd81, 0xe1694b, 0xd2af76],
  stage: [0x4a2547, 0xee8fc8, 0x682c65, 0x593755],
  studio: [0x884362, 0xffe2a8, 0x42365e, 0x773746],
  flower: [0x536a47, 0xffdaa0, 0xa55255, 0xd09d7c],
  cocoa: [0x692d35, 0xf6bb7b, 0x613343, 0xbd785b],
  coffee: [0x285448, 0xffbb73, 0x864e32, 0xb78350],
  cake: [0x94412f, 0xf8b676, 0x7c4a37, 0xc5996f],
  pub: [0x2f5240, 0xf6b34b, 0x7e4132, 0xac7044],
  bottle: [0x45614b, 0xf7c46a, 0x8c4330, 0xb4865a],
  diner: [0x9c402f, 0xffe19d, 0x553638, 0xc7b7a4],
  spa: [0x3e6b6b, 0xd7edad, 0x285c65, 0xbd996a],
  smoke: [0x4c3028, 0xf3c378, 0x4a2d24, 0x916847],
  sundae: [0xac637c, 0xffedb9, 0x4b999f, 0xc2b5ae],
  tech: [0x233663, 0x75e1de, 0x1d2f48, 0x617c8b],
  cards: [0x12354b, 0xe4ac49, 0x9c4330, 0x9c6241],
  club: [0x325064, 0xf18d49, 0x193547, 0xc88a5c],
  taxi: [0x664934, 0xf2bb44, 0x303c4e, 0xa79e8b],
}
export const colours = (k: number) =>
  palettes[roomTheme(k)] ?? ([0x376265, 0xe8bd75, 0x98492d, 0x9d684d] as Palette)
export function plaque(
  kit: ModelKit,
  parent: T.Object3D,
  text: string,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  fg = '#fef0ca',
  bg = '#142e40',
  yaw = 0,
  tiny = '',
) {
  const tw = Math.min(1280, Math.max(256, Math.round(width * 202))),
    th = Math.ceil((tw * height) / width)
  const texture = kit.paint(tw, th, (c) => {
    c.fillStyle = bg
    c.fillRect(0, 0, tw, th)
    c.lineWidth = Math.max(2, th * 0.025)
    c.strokeStyle = fg
    c.strokeRect(5, 5, tw - 10, th - 10)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '900 ' + Math.round(th * (tiny ? 0.5 : 0.61)) + 'px "Barlow Condensed",Impact,sans-serif'
    c.fillStyle = fg
    c.fillText(text.toUpperCase(), tw / 2, th * (tiny ? 0.408 : 0.52), tw * 0.91)
    if (tiny) {
      c.font = '900 ' + Math.round(th * 0.16) + 'px "Nunito Sans",sans-serif'
      c.fillText(tiny.toUpperCase(), tw / 2, th * 0.795, tw * 0.88)
    }
  })
  const sign = kit.mesh(parent, new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({ map: texture }))
  sign.position.set(x, y, z)
  sign.rotation.y = yaw
  return sign
}
function lamp(b: T.Group, x: number, y: number, z: number) {
  tube(b, navy, x, (y + 4.55) / 2, z, 0.021, 4.55 - y)
  tube(b, brass, x, y, z, 0.29, 0.26, 0.42)
  ball(b, cream, x, y - 0.12, z, 0.238, 0.092, 0.238)
}
function pot(b: T.Group, x: number, y: number, z: number, flowers = false) {
  tube(b, 0xca6640, x, y + 0.17, z, 0.225, 0.34, 1.22)
  tube(b, 0x8c482e, x, y + 0.34, z, 0.25, 0.064)
  for (let j = 0; j < 8; j++) {
    const rad = j * 2.4,
      ox = Math.cos(rad) * 0.236,
      oz = Math.sin(rad) * 0.224
    const height = y + 0.54 + 0.098 * Math.sin(j * 97)
    const leaf = ball(b, [0x477854, 0x6c9848, 0x2b6543][j % 3], x + ox, height, z + oz, 0.08, 0.29, 0.087)
    leaf.rotation.z = -ox * 3
    leaf.rotation.x = oz * 2.7
    if (flowers)
      ball(b, [0xff9467, 0xffcdc9, 0xffdeb4][j % 3], x + ox * 1.27, height + 0.21, z + oz, 0.117, 0.12, 0.12)
  }
}
export function bottle(b: T.Group, x: number, y: number, z: number, c: number) {
  tube(b, c, x, y + 0.155, z, 0.088, 0.31)
  tube(b, c, x, y + 0.336, z, 0.085, 0.061, 0.56)
  tube(b, c, x, y + 0.413, z, 0.043, 0.127)
  tube(b, brass, x, y + 0.478, z, 0.049, 0.035)
  tube(b, cream, x, y + 0.155, z, 0.09, 0.114)
}
function shelf(b: T.Group, kind: string, accent: number, seed: number) {
  box(b, 0x172d36, 0, 1.18, -0.38, 3.77, 2.34, 0.18)
  for (let j = -1; j <= 1; j += 2) box(b, accent, j * 1.853, 1.2, 0, 0.088, 2.38, 0.89)
  for (let j = 0; j < 4; j++) {
    const y = 0.195 + j * 0.611
    box(b, 0x573d2d, 0, y, 0, 3.68, 0.09, 0.84)
    box(b, accent, 0, y, 0.423, 3.71, 0.053, 0.02)
    for (let l = 0; l < 10; l++) {
      const i = seed + j * 43 + l * 17,
        x = (l - 4.5) * 0.35,
        c = [0xde7c42, 0x449486, 0xbd414f, 0x4773ac, 0xf5ce58, 0x8b5088][i % 6]
      if (['bottle', 'pub', 'coffee', 'spa'].includes(kind)) {
        bottle(b, x, y + 0.047, 0.085, c)
      } else if (['flower', 'market', 'diner', 'cake', 'sundae'].includes(kind)) {
        const n = i % 4
        if (kind === 'flower') {
          if (l % 3 === 0)
            for (let m = 0; m < 3; m++) {
              const xx = x + 0.25 + 0.15 * (m - 1)
              tube(b, 0x6d9774, xx, y + 0.22, 0.13, 0.018, 0.32)
              ball(b, [0xe76263, 0xf7dfa1, 0xf49281][(m + n) % 3], xx, y + 0.38, 0.13, 0.118, 0.128, 0.117)
              if (m === 1) tube(b, cream, xx, y + 0.117, 0.1, 0.2, 0.18)
            }
        } else {
          const col = kind === 'diner' || kind === 'cake' ? [0xd7803a, 0xffba59, 0xea8d36, 0xfac981][n] : c
          ball(b, col, x, y + 0.213, 0, 0.158, 0.149, 0.146)
          ball(b, col, x + 0.078, y + 0.18, 0.204, 0.142, 0.143, 0.128)
          if (kind === 'market') tube(b, 0x426e46, x, y + 0.356, 0, 0.019, 0.078)
        }
      } else if (kind === 'clinic' || kind === 'wash') {
        tube(b, cream, x, y + 0.194, 0.16, 0.114, 0.294)
        tube(b, c, x, y + 0.338, 0.16, 0.113, 0.075)
        tube(b, c, x, y + 0.21, 0.16, 0.116, 0.076)
      } else {
        const h = 0.212 + (i % 9) * 0.03
        box(b, c, x, y + 0.051 + h / 2, 0.106, 0.3, h, 0.38)
        box(b, cream, x, y + 0.051 + h * 0.66, 0.302, 0.194, 0.063, 0.013)
        box(b, navy, x, y + 0.055 + h * 0.37, 0.302, 0.137, 0.027, 0.014)
      }
    }
  }
}
// A hand-built skyline, painted on a recessed window behind the counter.
function picture(kit: ModelKit, root: T.Group, k: number, panes: Pane[], active: boolean) {
  const kind = roomTheme(k)
  const img = kit.paint(768, 366, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 366)
    g.addColorStop(0, '#49a3c6')
    g.addColorStop(0.68, '#fff3d0')
    g.addColorStop(1, '#e69a6b')
    c.fillStyle = g
    c.fillRect(0, 0, 768, 366)
    c.fillStyle = '#ffdf80'
    c.beginPath()
    c.arc(544, 91, 54, 0, Math.PI * 2)
    c.fill()
    for (let i = 0; i < 7; i++) {
      c.fillStyle = '#fff3d9'
      c.beginPath()
      c.ellipse(i * 121, ((i * 93) % 72) + 32, 56, 7, 0, 0, Math.PI * 2)
      c.fill()
    }
    for (let i = 0; i < 3; i++) {
      c.beginPath()
      c.moveTo(0, 366)
      for (let j = 0; j <= 30; j++) {
        const x = j * 26,
          y = 201 + Math.sin(j * 0.86 + i) * 51 + i * 42 + Math.sin(j * 2.9) * 19
        c.lineTo(x, y)
      }
      c.lineTo(768, 366)
      c.fillStyle = ['#88abb1', '#436c7f', '#285266'][i]
      c.fill()
    }
    if (kind === 'surf' || kind === 'terminal') {
      c.fillStyle = kind === 'surf' ? '#297da1' : '#536473'
      c.fillRect(0, 262, 768, 104)
      for (let j = 0; j < 20; j++) {
        c.fillStyle = '#def7e7'
        c.fillRect((j * 153) % 742, 266 + ((j * 77) % 98), 68, 3)
      }
    } else if (kind === 'lodge') {
      for (let j = 0; j < 22; j++) {
        const x = j * 37,
          y = 219 + Math.sin(j) * 42
        c.fillStyle = '#234554'
        c.beginPath()
        c.moveTo(x - 40, 360)
        c.lineTo(x, y)
        c.lineTo(x + 40, 360)
        c.fill()
      }
      c.fillStyle = '#dcefed'
      c.fillRect(0, 333, 768, 32)
    } else {
      for (let j = 0; j < 17; j++) {
        const x = j * 47,
          y = 178 + ((j * 71) % 103)
        c.fillStyle = ['#dc9c5c', '#ba5650', '#3b6682', '#397a7a'][j % 4]
        c.fillRect(x, y, 46, 200)
        c.fillStyle = '#293c4b'
        c.fillRect(x, y - 7, 45, 10)
        c.fillStyle = '#ffe5a4'
        for (let l = 0; l < 5; l++) {
          c.fillRect(x + 7, y + 14 + l * 23, 11, 12)
          c.fillRect(x + 26, y + 14 + l * 23, 11, 12)
        }
      }
    }
  })
  if (!active) return windowBank(kit, root, img, panes)
  for (const [x, y, z, w, h, yaw] of panes) {
    const m = kit.mesh(root, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: img }))
    m.position.set(x, y, z)
    m.rotation.y = yaw
  }
}

function showcase(g: T.Group, k: number, active: boolean) {
  const theme = roomTheme(k)
  const b = group(g, 0, 1.108, -2.62)
  if (theme === 'vault') {
    const vault = group(g, 4.3, 1.52, -5)
    box(vault, 0x5b7180, 0, -0.13, -0.04, 3.21, 3.04, 0.4)
    for (let j = 0; j < 3; j++) ring(vault, [navy, brass, cream][j], 0, 0, 0.16, 1.23 - j * 0.1, 0.072)
    tube(vault, 0x283e4d, 0, 0, 0.22, 1.008, 0.1).rotation.x = Math.PI / 2
    for (let i = 0; i < 12; i++) {
      const p = group(vault, 0, 0, 0.32)
      p.rotation.z = (Math.PI * i) / 6
      box(p, brass, 0, 0.88, 0, 0.056, 0.165, 0.053)
      if (i % 2 === 0) box(p, cream, 0, 0.325, 0, 0.071, 0.555, 0.068)
    }
    ring(vault, brass, 0, 0, 0.34, 0.5, 0.061)
    for (let i = 0; i < 5; i++) {
      box(b, 0xd99e3d, 1.69 + 0.27 * (i % 2), 0.08 + Math.floor(i / 2) * 0.14, 0.12, 0.254, 0.134, 0.37, 1)
      box(b, 0x87ac86, -2.1 + 0.27 * (i % 3), 0.056 + Math.floor(i / 3) * 0.103, 0.15, 0.234, 0.106, 0.35)
    }
    return
  }
  if (theme === 'terminal') {
    if (active) {
      const jet = group(g, 2.65, 2.58, -4.13)
      jet.rotation.set(0.12, 0.36, -0.19)
      ball(jet, cream, 0, 0, 0, 1.28, 0.132, 0.139)
      box(jet, 0x557486, 0, -0.014, 0, 0.32, 0.056, 2.38)
      for (const d of [-1, 1]) {
        line(jet, cream, [0.24, -0.016, 0], [-0.15, -0.03, d * 1.17], 0.065)
        tube(jet, 0x2d5688, 0.09, -0.137, 0.643 * d, 0.111, 0.45).rotation.z = Math.PI / 2
        box(jet, red, -1.05, 0.055, d * 0.25, 0.22, 0.04, 0.48)
      }
      box(jet, red, -1.063, 0.178, 0, 0.298, 0.354, 0.026).rotation.z = 0.29
      for (let i = 0; i < 7; i++) {
        box(jet, navy, 0.66 - i * 0.206, 0.03, 0.134, 0.095, 0.057, 0.021, 1)
      }
    }
    for (let i = 0; i < 3; i++) {
      const x = -2.25 + i * 0.38
      box(b, [red, navy, brass][i], x, 0.24, 0.09, 0.33, 0.49, 0.39, 1)
      ring(b, brass, x, 0.49, 0.09, 0.062, 0.017)
    }
    return
  }
  if (theme === 'wash' || theme === 'clinic') {
    for (const x of [-1.94, 1.94]) {
      if (theme === 'wash') {
        tube(b, cream, x, 0.048, 0.03, 0.406, 0.128, 0.91)
        tube(b, 0x8ac7c9, x, 0.118, 0.03, 0.302, 0.016)
        line(b, 0x9faeb5, [x, 0, -0.38], [x, 0.46, -0.38], 0.038)
        line(b, 0x9faeb5, [x, 0.46, -0.39], [x, 0.46, 0.01], 0.039)
      } else {
        box(b, cream, x, 0.213, 0.049, 0.56, 0.42, 0.212, 1)
        box(b, red, x, 0.213, 0.16, 0.25, 0.084, 0.014)
        box(b, red, x, 0.213, 0.16, 0.084, 0.25, 0.016)
      }
    }
    return
  }
  if ((theme === 'lodge' && (k !== 61 || active)) || theme === 'surf') {
    for (const d of [-1, 1])
      for (let j = 0; j < 3; j++) {
        const gear = group(g, d * (4 + j * 0.62), 1.47, -4.81)
        gear.rotation.z = -0.17 * d
        const r = theme === 'lodge' ? 0.185 : 0.29
        ball(gear, [red, sea, brass][j], 0, 0, 0, r, 1.42, 0.062)
        box(gear, cream, 0, 0.034, 0.057, 0.035, 2.17, 0.013)
        if (k === 55 || k === 56)
          for (const a of [-0.24, 0.24]) box(gear, navy, 0, a, 0.081, 0.269, 0.14, 0.135, 1)
        else box(gear, navy, 0, -0.743, 0.073, 0.047, 0.51, 0.111)
        box(gear, cream, 0, 0.675, 0.043, r * 1.73, 0.105, 0.031)
      }
    return
  }
  if (k === 51) {
    for (let j = 0; j < 3; j++) {
      const x = -2.25 + j * 0.47
      ball(b, 0xe67329, x, 0.23, 0.056, 0.229)
      for (let a = 0; a < 4; a++) ring(b, navy, x, 0.23, 0.056, 0.23, 0.009).rotation.y = (a * Math.PI) / 4
    }
    return
  }
  if (k === 52 || k === 61 || k === 63) {
    for (let i = 0; i < 3; i++) {
      const x = -2.17 + i * 0.54
      if (k === 52) {
        line(b, 0xc5c5bd, [x, 0.15, -0.24], [x, 0.15, 0.24], 0.039)
        for (let d of [-1, 1])
          tube(b, [navy, red, sea][i], x, 0.15, 0.23 * d, 0.15, 0.12).rotation.x = Math.PI / 2
      } else if (k === 63) {
        const skate = group(g, 3.74 + i * 0.7, 1.842, -4.86)
        skate.rotation.z = -0.32
        box(skate, [red, sea, brass][i], 0, 0, 0, 0.48, 1.645, 0.068, 1)
        for (const d of [-1, 1])
          for (const j of [-1, 1])
            tube(skate, cream, d * 0.199, j * 0.51, 0.161, 0.096, 0.114).rotation.z = Math.PI / 2
      } else
        for (let j = 0; j < 6; j++)
          ring(b, [red, brass, sea][i], x, 0.056 + j * 0.057, 0.067, 0.222, 0.033).rotation.x = Math.PI / 2
    }
    return
  }
  if (theme === 'stage' || theme === 'studio') {
    for (let i = 0; i < 2; i++) {
      const x = 1.55 + 0.56 * i
      tube(b, navy, x, 0.037, 0, 0.188, 0.065)
      tube(b, brass, x, 0.277, 0, 0.032, 0.544)
      if (theme === 'stage') ball(b, navy, x, 0.554, 0, 0.096, 0.137, 0.097)
      else {
        box(b, navy, x, 0.534, 0, 0.362, 0.252, 0.195, 1)
        tube(b, 0x75afbb, x, 0.532, 0.127, 0.105, 0.142).rotation.x = Math.PI / 2
      }
    }
    for (let i = 0; i < 16; i++) {
      const x = 4.23 + (i % 4) * 0.38
      ball(g, [sea, brass, red, cream][i % 4], x, 1.04 + Math.floor(i / 4) * 0.38, -4.993, 0.111)
    }
    return
  }
  if (theme === 'flower') {
    pot(b, -2.007, 0, 0, true)
    pot(b, 2.007, 0, 0, true)
    return
  }
  if (theme === 'coffee' || theme === 'pub' || theme === 'bottle') {
    for (const d of [-2, -1.6, -1.2]) bottle(b, d, 0, 0, d === -2 ? 0x579477 : wood)
    if (theme === 'coffee') {
      box(b, navy, 1.86, 0.41, 0.049, 1.32, 0.81, 0.662, 1)
      box(b, 0xb6c3c4, 1.86, 0.505, 0.408, 1.167, 0.345, 0.177)
      for (const x of [1.58, 2.11]) {
        tube(b, 0x513025, x, 0.303, 0.446, 0.059, 0.079)
        tube(b, cream, x, 0.112, 0.423, 0.104, 0.21)
      }
    }
    return
  }
  if (theme === 'market' || theme === 'diner') {
    for (let j = 0; j < 15; j++)
      box(g, j % 2 ? cream : red, (j - 7) * 0.437, 2.774, -2.727, 0.443, 0.141, 1.37).rotation.x = 0.27
    for (let j = 0; j < 15; j++)
      box(g, j % 2 ? cream : red, (j - 7) * 0.437, 2.488, -2.08, 0.444, 0.195, 0.14)
    for (const sign of [-1, 1]) {
      box(b, walnut, sign * 1.811, 0.113, 0, 1.213, 0.226, 0.789)
      for (let j = 0; j < 12; j++)
        ball(
          b,
          [red, brass, 0x79a947][j % 3],
          sign * (1.39 + (j % 4) * 0.27),
          0.295,
          Math.floor(j / 4) * 0.253 - 0.249,
          0.143,
        )
    }
    return
  }
  for (let i = 0; i < 5; i++) {
    const x = -2.42 + i * 0.323,
      y = 0.202
    box(b, [red, sea, cream, brass, 0x74a43c][i], x, y, 0.063, 0.273, 0.398, 0.202, 1)
    box(b, navy, x, y, 0.17, 0.167, 0.056, 0.029)
  }
}
const wood = 0x895136
export function venueSet(kit: ModelKit, parent: T.Object3D, k: number, active = false) {
  const root = group(parent),
    g = group(root),
    q = place(k),
    theme = roomTheme(k),
    [wall, accent, trim, floor] = colours(k)
  const title = '#' + accent.toString(16).padStart(6, '0')
  const tile = ['clinic', 'wash', 'diner', 'vault', 'terminal', 'sundae'].includes(theme)
  const panes: Pane[] = []
  box(g, 0x583628, 0, -0.075, 0.24, 14.1, 0.13, 11.55)
  for (let j = 0; j < 14; j++) {
    const z = 0.24 + (j - 6.5) * 0.824
    if (tile) {
      for (let l = 0; l < 17; l++)
        box(g, (j + l) % 2 ? floor : 0xe2dad0, (l - 8) * 0.828, -0.029, z, 0.822, 0.058, 0.813)
    } else {
      box(g, j % 4 ? floor : 0x955d39, 0, -0.028, z, 14, 0.056, 0.816)
    }
  }
  box(g, wall, 0, 2.26, -5.36, 14.18, 4.58, 0.18)
  box(g, 0x273338, 0, 4.618, 0, 14.5, 0.2, 12.5)
  for (let j = 0; j < 8; j++) box(g, trim, 0, 4.45, -5.08 + j * 1.511, 14, 0.168, 0.258)
  for (const d of [-1, 1]) {
    box(g, wall, d * 7, 2.26, 0.25, 0.22, 4.61, 11.7)
    box(g, trim, d * 6.887, 0.568, 0.25, 0.12, 1.142, 11.7)
    box(g, accent, d * 6.785, 1.139, 0.25, 0.17, 0.073, 11.7)
    box(g, wall, d * 4.38, 2.26, 5.91, 5.52, 4.61, 0.21)
    if (active) {
      box(g, navy, d * 0.77, 1.43, 5.88, 1.53, 2.864, 0.178)
      box(g, 0x90c4ce, d * 0.77, 1.63, 5.76, 1.35, 2.18, 0.031)
      box(g, accent, d * 0.174, 1.21, 5.732, 0.056, 0.581, 0.063)
    } else slidingEntry(kit, root, g, d, accent)
    for (const z of [-3.98, 3.911]) {
      const x = d * 6.87
      box(g, navy, x, 2.28, z, 0.128, 2.25, 3.25)
      panes.push([x - d * 0.079, 2.28, z, 3.095, 2.089, (-d * Math.PI) / 2])
      box(g, navy, x - d * 0.097, 2.28, z, 0.04, 2.089, 0.056)
      box(g, navy, x - d * 0.097, 2.75, z, 0.044, 0.082, 3.13)
    }
    pot(g, d * 5.6, 0, 4.62, theme === 'flower')
    pot(g, d * 3.16, 0, -2.59, theme === 'flower' || theme === 'spa')
    const z = d === -1 ? 0 : -0.75,
      sg = group(g, 5.98 * d, 0, z)
    sg.rotation.y = (-d * Math.PI) / 2
    if (active) shelf(sg, theme, accent, k + (d === 1 ? 5 : 0))
    else stock(sg, k, theme, accent, k + (d === 1 ? 5 : 0))
    const label = deskLabels(k)[d === 1 ? 2 : 1]
    plaque(kit, root, label, d * 5.9, 2.66, z, 3.62, 0.546, title, '#122939', sg.rotation.y)
    lamp(g, 4.61 * d, 3.173, z)
    if (
      !['lodge', 'surf', 'terminal', 'stage', 'studio'].includes(theme) &&
      !(d === 1 && (theme === 'vault' || (!active && k === 63)))
    ) {
      const unit = group(g, d * 4.38, 0, -4.767)
      if (active) shelf(unit, theme, accent, k + 8 + (d > 0 ? 2 : 0))
      else if (d === -1 && essentials(k)) cooler(unit, theme === 'clinic')
      else stock(unit, k, theme, accent, k + 8 + (d > 0 ? 2 : 0))
    }
  }
  box(g, wall, 0, 3.767, 5.89, 3.276, 1.9, 0.18)
  if (!active) threshold(g, panes, accent)
  picture(kit, root, k, panes, active)
  plaque(kit, root, 'Exit', 0, 3.19, 5.73, 1.593, 0.485, '#eeffe8', '#236549', Math.PI)
  for (const x of [-2.83, 2.83]) lamp(g, x, 3.12, -1.56)
  box(g, trim, 0, 0.526, -2.62, 5.57, 1.052, 1.059)
  for (let j = 0; j < 27; j++) box(g, j % 2 ? trim : navy, (j - 13) * 0.2, 0.544, -2.082, 0.158, 0.925, 0.051)
  box(g, accent, 0, 0.966, -2.031, 5.65, 0.036, 0.1)
  box(g, navy, 0, 0.125, -2.031, 5.65, 0.081, 0.1)
  box(g, tile ? cream : walnut, 0, 1.055, -2.62, 5.812, 0.096, 1.235)
  showcase(group(g), k, active)
  // Only keep the small nameplate at the desk. The wall carries the full address.
  const [name, role] = attendant(k)
  plaque(kit, root, name, 0, 0.569, active ? -2.037 : -1.907, 1.28, 0.48, title, '#142634', 0, role)
  if (active) {
    for (let d of [-1, 1]) box(g, accent, 0, 2.38 + d * 0.053, -5.22, 5.37, 0.031, 0.07)
  } else {
    // The grocer's awning projects three metres into the room. A scaled
    // hanging sign below it keeps the whole name in the portrait view.
    const awning = theme === 'market' || theme === 'diner'
    plaque(
      kit,
      root,
      q.name,
      0,
      awning ? 2.451 : 2.91,
      awning ? -1.974 : -5.245,
      awning ? 2.184 : 5.31,
      awning ? 0.541 : 1.015,
      title,
      '#142634',
      0,
      q.area,
    ).name = 'venue-name'
  }
  for (let i = 0; i < 3; i++) box(g, accent, 0, 0.007, 1.57 + i * 1.23, 0.081, 0.014, 0.54)
  for (const d of [-1, 1]) box(g, accent, 0.134 * d, 0.012, 1.17, 0.08, 0.016, 0.44).rotation.y = d * 0.761
  if (!active) roomDetails(kit, root, g, k, theme, accent, trim, tile)
  if (!active && essentials(k)) priceBoards(kit, root, g, k)
  kit.pack(g)
  if (!active) roomSurfaces(g, tile)
  return root
}
