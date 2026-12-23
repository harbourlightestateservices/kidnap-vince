import * as T from 'three'
import { depth, rim, three, width } from '../../shared/festival/court-rules'
import { ball, box, group, line, ring, shade, tube } from '../art'
import { card, gold, ink, navy, orange, own, pack, pi, sign, tau, white } from './sports-art'
import { banner, fence, harbour, lamp } from './sports-shore'

const red = 0xe95346,
  sea = 0x058c90
const strokes = ['#ff8054', '#ffb84e', '#ffe68a']
type Brush = CanvasRenderingContext2D

function sunset(c: Brush, x: number, y: number, r: number) {
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  c.beginPath()
  c.arc(0, 0, 1, 0, tau)
  c.clip()
  for (let j = 0; j < 3; j++) {
    c.fillStyle = strokes[2 - j]
    c.fillRect(-1, -1 + 0.385 * j, 2, 0.35)
  }
  for (let j = 0; j < 3; j++) {
    c.beginPath()
    c.moveTo(-1.2, 0.22 + j * 0.24)
    c.bezierCurveTo(-0.35, 0.61 + j * 0.24, 0.35, -0.14 + j * 0.24, 1.2, 0.24 + j * 0.24)
    c.strokeStyle = ['#fff4d8', '#6cffee', '#32aaba'][j]
    c.lineWidth = 0.187
    c.stroke()
  }
  c.restore()
}

function surface(scene: T.Scene, n: number, low: boolean) {
  const w = 2 * (width(n) + 0.43),
    h = depth(n) + 1.84
  const floor = card(
    scene,
    0,
    0.004,
    h / 2 - 1.39,
    w,
    h,
    (c, cw, ch) => {
      c.scale(cw / w, ch / h)
      c.translate(w / 2, 1.39)
      const bg = c.createLinearGradient(-w * 0.5, -1, w * 0.5, h * 0.88)
      bg.addColorStop(0, '#308b91')
      bg.addColorStop(1, '#16586c')
      c.fillStyle = bg
      c.fillRect(-w / 2, -1.39, w, h)
      c.fillStyle = '#237c80'
      c.beginPath()
      c.arc(0, 0, three, 0, pi)
      c.lineTo(-three, -1.39)
      c.lineTo(three, -1.39)
      c.fill()
      c.fillStyle = '#c55744'
      c.fillRect(-2.45, -1.39, 4.9, 5.86)
      c.fillStyle = '#e3704c'
      c.beginPath()
      c.arc(0, 4.47, 1.79, 0, tau)
      c.fill()
      // Faded surface joints and granules sit under the fresh line paint.
      c.fillStyle = '#08394720'
      for (let i = -10; i <= 10; i++) {
        c.fillRect(i * 1.34, -1.39, 0.016, h)
        c.fillRect(-w / 2, i * 1.34, w, 0.016)
      }
      let s = 697
      const random = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296
      for (let i = 0; i < 28000; i++) {
        c.fillStyle = i % 2 ? '#fff4df12' : '#10243716'
        c.fillRect(w * (random() - 0.5), h * random() - 1.39, 0.022, 0.014)
      }
      c.strokeStyle = '#fff1d4'
      c.lineWidth = 0.063
      c.strokeRect(-w / 2 + 0.09, -1.32, w - 0.18, h - 0.165)
      c.strokeRect(-2.45, -1.32, 4.9, 5.79)
      for (const [z, r, end] of [
        [4.47, 1.79, tau],
        [0, 1.253, pi],
        [0, three, pi],
      ]) {
        c.beginPath()
        c.arc(0, z, r, 0, end)
        c.stroke()
      }
      c.fillStyle = '#fff1d4'
      for (const side of [-1, 1]) {
        c.fillRect(three * side - 0.031, -1.32, 0.063, 1.33)
        for (let i = 0; i < 4; i++) c.fillRect(side * 2.45, 0.51 + i * 0.84, 0.31 * side, 0.07)
        c.save()
        c.translate(side * (w / 2 - 0.53), h / 2 - 1.29)
        c.rotate((-side * pi) / 2)
        c.font = '900 0.53px "Barlow Condensed",sans-serif'
        c.textAlign = 'center'
        c.fillText('S U N S E T   •   C O U R T', 0, 0, 5.56)
        c.restore()
      }
      c.fillStyle = '#142d44'
      c.beginPath()
      c.arc(0, 4.47, 1.44, 0, tau)
      c.fill()
      sunset(c, 0, 4.47, 1.24)
      c.strokeStyle = '#ffc952'
      c.lineWidth = 0.1
      c.beginPath()
      c.arc(0, h - 1.46, 1.76, pi, tau)
      c.stroke()
    },
    low ? 1024 : 2048,
  )
  floor.rotation.x = -pi / 2
  const map = floor.material.map!
  map.generateMipmaps = true
  map.anisotropy = 4
}

function backboard(scene: T.Scene, props: T.Group) {
  const post = group(props, 0, 0, -1.91)
  tube(post, navy, 0, 1.7, 0, 0.147, 3.4)
  box(post, ink, 0, 0.97, 0, 0.55, 1.98, 0.57, 1)
  box(post, sea, 0, 0.99, 0.285, 0.39, 1.76, 0.032, 1)
  for (let j = 0; j < 3; j++) box(post, gold, 0, 0.55 + j * 0.21, 0.304, 0.26, 0.11, 0.018).rotation.z = 0.23
  for (const d of [-1, 1]) {
    line(post, navy, [0, 2.21, 0], [d * 0.68, 3.36, 1.42], 0.06)
    line(post, white, [0, 3.36, 0], [d * 0.68, 3.36, 1.42], 0.06)
  }
  const glass = own(
    new T.Mesh(
      new T.BoxGeometry(1.84, 1.19, 0.044),
      new T.MeshStandardMaterial({
        color: 0xc1e8f7,
        roughness: 0.22,
        transparent: true,
        opacity: 0.59,
        depthWrite: false,
      }),
    ),
  )
  glass.position.set(0, 3.46, -0.441)
  scene.add(glass)
  for (const [w, h, y, z, b] of [
    [1.84, 1.19, 3.46, -0.439, 0.052],
    [0.628, 0.456, 3.293, -0.395, 0.031],
  ]) {
    for (const d of [-1, 1]) {
      box(props, white, (d * w) / 2, y, z, b, h + b, 0.055)
      box(props, white, 0, y + (d * h) / 2, z, w, b, 0.055)
    }
  }
  box(props, ink, 0, 2.856, -0.44, 1.968, 0.102, 0.156, 1)
  box(props, orange, 0, rim, -0.324, 0.152, 0.063, 0.22)
  // The net and the front of the rim pivot together at the mounting plate.
  const iron = group(scene, 0, rim, -0.235)
  ring(iron, 0xff450e, 0, 0, 0.235, 0.235, 0.017).rotation.x = pi / 2
  pack(iron)
  const net = group(iron, 0, -0.01, 0.235)
  const strand = (j: number, row: number) => {
    const r = 0.233 - 0.086 * Math.sin((row * pi) / 7)
    return [r * Math.cos((tau * j) / 12), -0.086 * row, r * Math.sin((tau * j) / 12)]
  }
  for (let j = 0; j < 12; j++)
    for (let y = 0; y < 5; y++)
      for (const side of [-0.5, 0.5]) {
        const at = j + (y % 2) * 0.5
        line(net, white, strand(at, y), strand(at + side, y + 1), 0.006)
      }
  pack(net)
  box(props, ink, 0, 4.315, -0.46, 0.72, 0.48, 0.155, 1)
  const display = card(scene, 0, 4.315, -0.378, 0.62, 0.41, () => {}, 128)
  const map = display.material.map as T.CanvasTexture
  const ctx = map.image.getContext('2d') as Brush
  let previous = ''
  function clock(label: string) {
    if (label === previous) return
    previous = label
    ctx.fillStyle = '#0b1b30'
    ctx.fillRect(0, 0, 128, 86)
    ctx.fillStyle = Number(label) <= 3 ? '#ff7555' : '#ffda64'
    ctx.font = '900 82px "Barlow Condensed",sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(label, 64, 68, 114)
    map.needsUpdate = true
  }
  return { iron, net, clock }
}

function stand(g: T.Group, x: number, z: number, yaw: number, count: number, low: boolean) {
  const bleachers = group(g, x, 0, z)
  bleachers.rotation.y = yaw
  const shirts = [sea, 0xf27e4f, 0x4c6fb1, red, gold, 0x995ba7, white]
  const skin = [0xf4c197, 0x8c4b34, 0xc77b52, 0xf9c8a5, 0x633326]
  const rows = low ? 1 : 2
  for (let j = 0; j < rows; j++) {
    const y = 0.38 + 0.35 * j
    const row = group(bleachers, 0, y, -0.57 * j)
    const w = count * 0.735
    box(row, ink, 0, -0.084, 0, w, 0.125, 0.48)
    for (let k = 0; k < 3; k++) box(row, 0xbe6d40, 0, 0, (k - 1) * 0.146, w, 0.067, 0.135)
    for (const d of [-1, 1]) box(row, navy, d * (w / 2 - 0.17), -y / 2, 0, 0.075, y, 0.43)
    for (let k = 0; k < count; k++) {
      if ((k + j * 3 + (x < 0 ? 1 : 0)) % 5 === 1) continue
      const index = j * count + k + (x > 0 ? 3 : 0)
      const hue = skin[index % skin.length],
        shirt = shirts[(index * 5) % shirts.length]
      const fan = group(row, (k + 0.5) * 0.735 - w / 2, 0.035, 0.035)
      fan.rotation.y = 0.18 * Math.sin(index * 1.18)
      fan.scale.setScalar(0.84 + (index % 4) * 0.047)
      tube(fan, shirt, 0, 0.326, 0, 0.173, 0.59, 1.17).scale.z = 0.131
      ball(fan, hue, 0, 0.759, 0.013, 0.129, 0.161, 0.143)
      ball(fan, index % 3 === 0 ? gold : 0x372738, 0, 0.838, -0.014, 0.134, 0.102, 0.141)
      for (const d of [-1, 1]) {
        ball(fan, ink, 0.051 * d, 0.768, 0.145, 0.013)
        line(fan, navy, [d * 0.079, 0.09, 0], [d * 0.11, 0.069, 0.375], 0.078)
        line(fan, navy, [d * 0.11, 0.069, 0.375], [d * 0.11, -0.267, 0.43], 0.064)
        box(fan, white, d * 0.11, -0.302, 0.487, 0.147, 0.091, 0.22, 1)
        line(fan, hue, [d * 0.174, 0.51, 0.01], [d * 0.217, 0.289, 0.163], 0.054)
        line(fan, hue, [d * 0.217, 0.289, 0.163], [d * 0.111, 0.197 + 0.133 * (index % 3), 0.337], 0.047)
      }
    }
  }
}

export function makeCourt(scene: T.Scene, n: number, low: boolean) {
  harbour(scene)
  surface(scene, n, low)
  const g = group(scene)
  const w = width(n) + 2.36,
    end = depth(n) + 3.09
  box(g, ink, 0, -0.395, (end - 3.1) / 2, w * 2, 0.68, end + 3.1)
  box(g, 0x163f55, 0, -0.062, (end - 3.1) / 2, w * 2, 0.12, end + 3.1)
  const basket = backboard(scene, g)
  shade(scene, 0, -1.71, 1.32, 0.94, 0.015)
  for (const side of [-1, 1]) {
    const x = side * (w - 0.17)
    const rail = group(g, x, 0, (end - 3.15) / 2)
    rail.rotation.y = pi / 2
    fence(rail, 0, 0, end + 2.87, 1.52)
    lamp(g, side * 5.78, -2.59, 5.8)
    banner(g, side * 0.82, side * 5.78, 5.18, -2.66)
    stand(g, side * (w - 1.03), 3.76, (-side * pi) / 2, 8, low)
    stand(g, side * 4.12, end - 1.13, pi, 9, low)
    const post = group(g, side * 6.42, 0, end - 0.58)
    post.rotation.y = pi
    lamp(post, 0, 0, 6.01)
    banner(post, 0, 6.42 * side, 5.36, 0)
    const logo = side > 0 ? 'BREAKERS' : 'SUNSET COURT'
    const advert = card(scene, side * 3.94, 0.85, -2.91, 3.92, 0.853, (c, cw, ch) => {
      c.fillStyle = '#12243b'
      c.fillRect(0, 0, cw, ch)
      sunset(c, ch * 0.55, ch * 0.5, ch * 0.395)
      c.textAlign = 'center'
      c.fillStyle = '#fff2d4'
      c.font = '900 ' + Math.round(ch * 0.78) + 'px "Barlow Condensed",sans-serif'
      c.fillText(logo, cw * 0.605, ch * 0.76, cw * 0.716)
    })
    advert.rotation.x = -0.06
  }
  for (const z of [-2.99, end - 0.14]) {
    fence(g, 0, z, 2 * w - 0.32, 1.54)
    for (let x = -w + 0.97; x < w - 0.97; x += 0.341)
      for (const side of [-1, 1]) {
        line(g, navy, [x - side * 0.65, 0.082, z], [x + side * 0.65, 1.48, z], 0.006)
      }
  }
  // The reverse view is as important as the hoop. Players face town every
  // time the Breakers check the ball in.
  const town = group(g, 0, 0, end + 0.29)
  box(town, 0x574960, 0, -0.55, 7.28, 84, 1.08, 13.7)
  box(town, 0x7d7378, 0, 0.009, 2.18, 84, 0.053, 2.53)
  for (const x of [-12, -8, -4, 4, 8, 12]) {
    const tree = group(town, x, 0.035, 3.79)
    const h = 2.1 + Math.sin(x * 0.26) * 0.54
    tube(tree, 0x553b33, 0, h / 2, 0, 0.135, h, 0.72)
    ball(tree, 0x1e564b, 0, h + 0.41, 0, 1.4, 1.36, 1.06)
    ball(tree, 0x347460, -0.32, h + 1.11, 0, 1.03, 1.21, 0.81)
    ball(tree, 0x3b7756, 0.4, h + 0.55, -0.32, 1.15, 1.06, 1.04)
  }
  const paints = [0xbc5954, 0x437ea0, 0x3d816e, 0xea9848, 0xbf6760, 0x6e6294]
  for (let j = -9; j <= 9; j++) {
    const house = group(town, 4 * j, -0.7, 8.4 + Math.sin(j) * 2.2)
    const h = 5.2 + 1.37 * Math.cos(1.4 * j)
    box(house, paints[(j + 12) % 6], 0, h / 2, 0, 3.91, h, 4.18)
    box(house, white, 0, h, 0, 4.07, 0.172, 4.36)
    for (const d of [-1, 1]) {
      box(house, ink, d, h + 0.46, 0, 2.28, 0.13, 4.4).rotation.z = -d * 0.47
      for (let k = 0; k < 2; k++) {
        box(house, white, d * 0.91, h - 1.07 - k * 1.78, -2.15, 1.08, 1.25, 0.15)
        box(house, (j + k) % 3 ? 0xffbd6e : 0x30496d, d * 0.91, h - 1.07 - k * 1.78, -2.24, 0.87, 1.02, 0.051)
      }
    }
  }
  sign(scene, 'SUNSET  COURT', 0, 3.02, end + 0.16, 5.42, 0.87, '#ffeac7', '#15324c').rotation.y = pi
  for (const d of [-1, 1]) tube(g, navy, d * 2.32, 1.56, end + 0.27, 0.068, 3.18)
  pack(g)
  return basket
}

export function basketball(parent: T.Object3D) {
  const root = group(parent)
  const leather = document.createElement('canvas')
  leather.width = 512
  leather.height = 256
  const c = leather.getContext('2d')!
  c.fillStyle = '#eb6322'
  c.fillRect(0, 0, 512, 256)
  for (let j = 0; j < 84; j++)
    for (let i = 0; i < 114; i++) {
      c.fillStyle = '#bc3f17'
      c.beginPath()
      c.ellipse(i * 4.55 + (j % 2) * 2.27, j * 3.07, 1.14, 0.81, 0, 0, tau)
      c.fill()
    }
  const map = new T.CanvasTexture(leather)
  map.colorSpace = T.SRGBColorSpace
  const ball = own(
    new T.Mesh(new T.SphereGeometry(0.121, 40, 28), new T.MeshStandardMaterial({ map, roughness: 0.91 })),
  )
  root.add(ball)
  const seams = group(root)
  const dark = 0x341f22
  ring(seams, dark, 0, 0, 0, 0.1205, 0.0024).rotation.y = pi / 2
  ring(seams, dark, 0, 0, 0, 0.1205, 0.0024).rotation.x = pi / 2
  for (const side of [-1, 1]) {
    const point = (u: number) => {
      const x = side * 0.069 * (1 + 0.46 * Math.cos(2 * u))
      const r = Math.sqrt(0.121 ** 2 - x ** 2)
      return [x, Math.sin(u) * r, Math.cos(u) * r]
    }
    for (let j = 0; j < 48; j++) line(seams, dark, point((tau * j) / 48), point((tau * (j + 1)) / 48), 0.0025)
  }
  pack(seams)
  return root
}
