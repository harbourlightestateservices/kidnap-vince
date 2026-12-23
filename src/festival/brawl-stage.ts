import { arena, pickup, springRest, type BrawlState, type Deck } from '../../shared/festival/brawl'
import { harbours, spouts, type Harbour } from '../../shared/festival/brawl-docks'
import type { ViewFrame } from './view'

export type Frame = ViewFrame<BrawlState>
export type Brush = CanvasRenderingContext2D
type Paint = string | CanvasGradient
export const ink = '#151939',
  cream = '#fff4d4',
  gold = '#ffcf46',
  pink = '#ff6c65',
  mint = '#50e3cb'
export const tau = Math.PI * 2
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t

export function grad(c: Brush, y: number, h: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, y, 0, y + Math.max(1, h))
  colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s))
  return g
}
export function path(c: Brush, color: Paint, points: number[], line?: string, width = 1) {
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let k = 2; k < points.length; k += 2) c.lineTo(points[k], points[k + 1])
  c.closePath()
  c.fillStyle = color
  c.fill()
  if (line) {
    c.strokeStyle = line
    c.lineWidth = width
    c.stroke()
  }
}
export function stroke(c: Brush, color: Paint, width: number, points: number[]) {
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let k = 2; k < points.length; k += 2) c.lineTo(points[k], points[k + 1])
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}
export function disk(c: Brush, x: number, y: number, r: number, fill: Paint, line?: string, lw = 1, ry = r) {
  if (r <= 0 || ry <= 0) return
  c.beginPath()
  c.ellipse(x, y, r, ry, 0, 0, tau)
  c.fillStyle = fill
  c.fill()
  if (line) {
    c.strokeStyle = line
    c.lineWidth = lw
    c.stroke()
  }
}
export function box(
  c: Brush,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: Paint,
  line?: string,
  lw = 1,
) {
  c.beginPath()
  c.roundRect(x, y, Math.max(w, 0.1), Math.max(0.1, h), Math.max(0, r))
  c.fillStyle = fill
  c.fill()
  if (line) {
    c.strokeStyle = line
    c.lineWidth = lw
    c.stroke()
  }
}
export function label(
  c: Brush,
  value: string,
  x: number,
  y: number,
  size: number,
  color: string,
  max = 2000,
  edge?: string,
  sans = false,
) {
  c.font =
    '900 ' +
    Math.max(8, Math.round(size)) +
    'px "' +
    (sans ? 'Nunito Sans' : 'Barlow Condensed') +
    '",sans-serif'
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  if (edge) {
    c.strokeStyle = edge
    c.lineWidth = Math.max(2, size * 0.2)
    c.lineJoin = 'round'
    c.strokeText(value, x, y, max)
  }
  c.fillStyle = color
  c.fillText(value, x, y, max)
}
function seeded(seed: number) {
  return () => (seed = Math.imul(seed, 48271) >>> 0) / 4294967296
}

// Horizontal reach stays readable on a tall phone. Vertical framing expands
// independently to use the room above the touch controls.
export function framing(w: number, h: number, touch: boolean) {
  const short = h < 410,
    portrait = w < h * 0.87
  const hud = short ? 38 : portrait ? 83 : Math.min(81, h * 0.119)
  const reserve = touch ? (portrait ? 158 : short ? 87 : 126) : short ? 44 : 73
  const play = h - reserve - hud
  const sx = Math.max(
    0.24,
    Math.min((w - (portrait ? 2 : 23)) / 1000, play * 0.00328, touch && short ? (w - 261) / 902 : Infinity),
  )
  const sy = Math.max(0.254, Math.min(sx * (portrait ? 2.04 : 1.33), play / (short ? 435 : 509)))
  const size = Math.max(0.37, Math.min(sx * (portrait ? 1.47 : 1.09), sy * 1.13))
  const y0 = h - reserve - Math.min(play * 0.195, sy * (short ? 56 : 102))
  return { w, h, short, portrait, touch, hud, reserve, sx, sy, size, y0 }
}
export type Framing = ReturnType<typeof framing>
export const hintLine = (frame: Framing) => frame.hud + (frame.short ? 20 : 34)
export function camera(
  frame: Framing,
  zoom: number,
  center: number,
  rise: number,
  t: number,
  layout?: Harbour,
  high = 0,
) {
  const scene = arena(t, layout)
  const sx = frame.sx * zoom,
    normal = frame.sy * Math.pow(zoom, 0.32)
  const scale = frame.size * Math.pow(zoom, 0.62)
  // A launch should not push a name, glove or hit number into the help
  // line. Keep the floor in sight when following a fighter into the sky.
  const headroom = frame.y0 - hintLine(frame) - 94 * scale - 22
  const sy = clamp(headroom / Math.max(1, high - rise), normal * 0.64, normal)
  const size = scale * Math.max(0.86, sy / normal)
  const X = (x: number) => frame.w / 2 + (x - center) * sx
  const Y = (y: number) => frame.y0 + (rise - y) * sy
  return { ...frame, scene, sx, sy, size, X, Y, water: Y(scene.water) }
}
export type Camera = ReturnType<typeof camera>

function cloud(c: Brush, x: number, y: number, w: number, color: string) {
  c.save()
  c.translate(x, y)
  c.scale(w / 150, w / 150)
  c.beginPath()
  c.moveTo(-99, 5)
  c.lineTo(-57, -1)
  c.bezierCurveTo(-51, -7, -46, -8, -37, -8)
  c.bezierCurveTo(-25, -26, -12, -25, -4, -16)
  c.bezierCurveTo(9, -22, 22, -12, 26, -6)
  c.quadraticCurveTo(38, -8, 51, 0)
  c.lineTo(93, 4)
  c.lineTo(6, 7)
  c.closePath()
  c.fillStyle = color
  c.fill()
  stroke(c, color, 1.6, [-65, 12, 6, 12])
  stroke(c, color, 2, [16, 9, 45, 9])
  c.restore()
}

function lighthouse(c: Brush, x: number, y: number, s: number) {
  c.save()
  c.translate(x, y)
  c.scale(s, s)
  const maroon = '#66345a',
    red = '#e54555',
    night = '#322a55'
  path(c, '#91617c', [-174, 8, -125, -4, -102, -18, -61, -29, -38, -27, 5, -38, 59, -24, 74, -7, 111, 4])
  path(c, night, [-170, 7, -114, -2, -91, -12, -57, -18, -33, -24, -19, -40, 29, -38, 62, -26, 110, 8])
  path(c, '#b76b73', [-158, 3, -113, -2, -88, -12, -94, -2, -60, -12, -51, -7, -82, 4])
  path(c, '#ffc18b', [-17, -34, -11, -157, 11, -157, 19, -33], maroon, 2.5)
  for (const j of [0, 1]) {
    const y = -64 - j * 56
    const w = 18 - j * 3
    path(c, red, [-w, y + 9, w, y - 4, w - 1, y - 30, -w + 1, y - 19])
  }
  path(c, '#47244956', [1, -35, 3, -155, 11, -155, 18, -33])
  box(c, -5, -57, 10, 23, 4, night)
  for (const k of [79, 105, 135]) box(c, -6, -k, 6, 10, 2, night)
  path(c, night, [-17, -154, 17, -154, 13, -147, -13, -147])
  box(c, -22, -161, 44, 6, 2, night)
  box(c, -13, -184, 26, 25, 2, '#ffed9d', night, 3)
  for (let i = -4; i <= 4; i += 8) box(c, i - 1, -184, 2, 24, 1, '#7e4549')
  disk(c, -2, -171, 7, '#fffad2')
  path(c, red, [-19, -183, 0, -198, 19, -183], maroon, 2.8)
  box(c, -1, -211, 2, 13, 1, night)
  path(c, red, [1, -211, 16, -208, 1, -204])
  stroke(c, maroon, 2, [-21, -161, -21, -168, 21, -168, 21, -161])
  box(c, -64, -54, 48, 24, 1, '#ee945d', maroon, 2)
  path(c, '#a54558', [-69, -54, -53, -73, -21, -72, -11, -54], maroon, 2.6)
  box(c, -56, -49, 9, 14, 2, night)
  box(c, -37, -49, 9, 8, 1, '#fff7ac')
  c.restore()
}

function town(c: Brush, x: number, y: number, s: number) {
  c.save()
  c.translate(x, y)
  c.scale(s, s)
  const random = seeded(53)
  const colors = ['#b95861', '#ec7456', '#628e9e', '#965789', '#e58c5c', '#ac4d6c', '#5d8197']
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 8; i++) {
      const x = 44 * i + row * 21
      const floor = -Math.max(0, 55 - x * 0.16) * (1 - row * 0.75)
      const top = floor - 24 - random() * 54
      const paint = colors[(i + 2 * row) % colors.length]
      box(c, x + 25, top - 17, 7, 15, 1, '#553761')
      box(c, x - 2, top, 47, -top + 2, 1, paint)
      path(c, '#482e58', [x - 7, top, x + 6, top - 15, x + 40, top - 15, x + 47, top + 1])
      path(c, '#fac288', [x - 3, top + 1, x + 7, top - 14, x + 18, top + 1])
      path(c, '#522e5f69', [x + 17, top + 1, x + 45, top + 1, x + 45, 2, x + 17, 2])
      for (let r = 0; r < 2; r++)
        for (let j = 0; j < 3; j++) {
          box(c, x + 3 + j * 14, top + 6 + r * 16, 7, 9, 1, random() < 0.44 ? '#ffdb8b' : '#663d6b')
        }
    }
  }
  for (let k = 0; k < 12; k++) box(c, k * 34, -16, 6, 20, 2, '#352757')
  box(c, -5, -10, 412, 11, 1, '#49325a')
  c.restore()
}

function sailboat(c: Brush, x: number, y: number, s: number, reverse = false) {
  c.save()
  c.translate(x, y)
  c.scale(reverse ? -s : s, s)
  c.lineJoin = 'round'
  path(c, '#492e58', [-43, -9, 44, -9, 29, 3, -32, 4])
  path(c, '#fc8877', [-39, -7, 37, -7, 32, -3, -37, -3])
  stroke(c, '#4a2c5c', 2, [-4, -6, -4, -75])
  path(c, '#ffe2ad', [-8, -69, -9, -16, -36, -15])
  path(c, '#feae80', [-29, -30, -8, -39, -9, -19, -36, -15])
  path(c, '#fff2bc', [-1, -72, 33, -16, 0, -23])
  path(c, '#ff6970', [-2, -74, 13, -70, -2, -65])
  c.restore()
}

export interface Scenery {
  image: HTMLCanvasElement
  horizon: number
  towerX: number
  beamY: number
  sunX: number
  key: string
}
export function background(frame: Framing, dpr: number, key: string, layout: Harbour = 0): Scenery {
  const { w, h, y0, sy, portrait } = frame
  const image = document.createElement('canvas')
  image.width = Math.ceil(w * dpr)
  image.height = Math.ceil(h * dpr)
  const c = image.getContext('2d')!
  c.scale(dpr, dpr)
  c.lineJoin = 'round'
  const horizon = Math.round(y0 - 58 * sy)
  const sunX = w * (portrait ? 0.59 : 0.646),
    sunY = horizon * (portrait ? 0.5 : 0.56),
    sunR = Math.min(w * 0.135, horizon * 0.251)
  const dusk = layout === 2
  const sky = [
    ['#352f77', '#81529c', '#e96583', '#ff9966', '#ffc580'],
    ['#1d4176', '#3a8fae', '#94d4c3', '#ffd099', '#ff985b'],
    ['#141946', '#2f3981', '#774b9d', '#cb73ac', '#ffa87a'],
  ]
  c.fillStyle = grad(c, 0, horizon, ...sky[layout])
  c.fillRect(0, 0, w, h)
  const random = seeded(197)
  for (let n = 0; n < 44; n++) disk(c, w * random(), horizon * 0.48 * random(), random() * 1.5, '#fff5c68e')
  const glow = c.createRadialGradient(sunX, sunY, sunR * 0.45, sunX, sunY, sunR * 2.35)
  glow.addColorStop(0, dusk ? '#84ecff99' : '#ffd182ab')
  glow.addColorStop(1, dusk ? '#57afff00' : '#e9618400')
  disk(c, sunX, sunY, sunR * 2.33, glow)
  disk(c, sunX, sunY, sunR, dusk ? grad(c, sunY - sunR, 2 * sunR, '#f2fcfa', '#91eafa') :
    grad(c, sunY - sunR, 2 * sunR, '#fff6ce', '#ffe797', '#ffb869'))
  c.save()
  c.clip()
  if (dusk) {
    for (const [dx, dy, r] of [[-0.45, 0.14, 0.26], [-0.27, -0.32, 0.09], [0.53, -0.4, 0.14], [0.18, 0.71, 0.17]])
      disk(c, sunX + dx * sunR, sunY + dy * sunR, r * sunR, '#6bc8df4a')
  } else {
    for (let j = 0; j < 7; j++)
      box(c, sunX - sunR, sunY + sunR * (0.095 + j * 0.135), sunR * 2, sunR * 0.012 * (j + 1), 1, '#ff9570ac')
  }
  c.restore()
  for (let i = 0; i < 14; i++)
    cloud(
      c,
      random() * w,
      horizon * (0.14 + random() * 0.67),
      w * (0.12 + 0.138 * random()),
      i % 3 ? '#ffdaa35a' : '#ffd59e44',
    )
  for (let n = 0; n < 3; n++) {
    const ridge = [0, horizon]
    for (let j = 0; j <= 32; j++) {
      const ratio = j / 32
      const drop = 0.12 + Math.abs(Math.sin(Math.PI * (ratio * 1.52 + 0.63))) * 0.12 + 0.12 * random()
      ridge.push(w * ratio, horizon - (drop - 0.068 * n) * Math.min(horizon, w * 0.79))
    }
    ridge.push(w, horizon)
    path(c, ['#d97a80', '#a66282', '#684978'][n], ridge)
  }
  const scale = Math.min(w / 1030, horizon / 380)
  const towerScale = scale * (portrait ? 1.54 : 1.08)
  const towerX = 0.907 * w
  town(c, -0.035 * w, horizon, scale)
  lighthouse(c, towerX, horizon, towerScale)
  c.fillStyle = grad(c, horizon, h - horizon, '#5696ac', '#206e89', '#153868', '#101c3c')
  c.fillRect(0, horizon, w, h - horizon)
  for (let j = 0; j < 340; j++) {
    const p = random(),
      x = random() * w
    const light = Math.abs(x - sunX) < sunR * (0.45 + p * 0.74)
    box(
      c,
      x,
      horizon + (h - horizon) * p * p,
      w * (0.005 + random() * 0.047),
      1 + p * 2,
      2,
      light && p < 0.74 ? '#ffbd7777' : j % 2 ? '#a7e6e944' : '#23436c36',
    )
  }
  return { image, horizon, towerX, beamY: horizon - 171 * towerScale, sunX, key }
}

// Quarterdeck carpentry. The illuminated top seam is exactly the collision
// line. Floating side planks are thinner, with arrows for dropping through.
function planks(c: Brush, a: Camera, k: Deck, t: number) {
  const x = a.X(k.x),
    y = a.Y(k.y),
    span = k.half * a.sx
  const main = k.id === 0
  const u = Math.min(a.size, span / (main ? 52 : 36))
  if (u < 0.12) return
  c.save()
  c.translate(x, y)
  c.scale(u, u)
  const r = span / u,
    h = main ? 43 : 21
  const caution = main ? a.scene.tide > 0 : k.id === 3 ? a.scene.tide > 0.24 : a.scene.retreat > 0
  const color = caution ? '#ff7461' : main ? '#ffce53' : '#ffed92'
  const accent = caution ? '#e24e5a' : '#007d93'
  if (main) {
    const depth = (a.water - y) / u + 42
    for (const sign of [-1, 1]) {
      for (const leg of [0.32, 0.78]) {
        const x = r * leg * sign
        stroke(c, ink, 14, [x, depth, x, 14])
        stroke(c, '#763c51', 8, [x - 2, depth, x - 2, 14])
        stroke(c, '#75374b', 12, [x, 16, x - sign * 64, depth])
      }
      for (let j = 0; j < 3; j++) {
        const x = sign * r * (0.26 + j * 0.29)
        stroke(c, ink, 3, [x - 5, 29, x - 4, 57, x + 4, 57, x + 5, 30])
        disk(c, x, 50, 19, '#201d3a', ink, 3, 21)
        disk(c, x, 50, 13, '#394769', '#596386', 2, 16)
        disk(c, x, 50, 7, ink)
        stroke(c, '#ffd79b', 3, [x - 5, 28, x - 4, 38, x + 5, 38, x + 6, 29])
      }
    }
  } else {
    if (a.scene.layout === 1 && k.id !== 3) {
      // The guides stand behind the lift and stop at the upper limit
      // of travel. The top plank is always the actual landing surface.
      const stop = (a.Y(177) - y) / u
      for (const side of [-1, 1]) {
        const sx = side * (r - 14)
        stroke(c, ink, 9, [sx, stop, sx, 12])
        stroke(c, '#57809a', 4, [sx, stop, sx, 12])
        disk(c, sx, stop, 8, '#f6ad56', ink, 2)
        disk(c, sx, stop, 3, ink)
      }
    }
    stroke(c, ink, 5, [-r + 10, 16, -r + 29, 28, r - 30, 28, r - 10, 16])
    for (const sign of [-1, 1]) box(c, sign * (r - 24) - 14, 5, 28, 25, 6, accent, ink, 3)
  }
  box(c, -r, h * 0.18, r * 2, h, 6, ink, ink, 4)
  const n = Math.max(3, Math.floor(r / (main ? 27 : 23)))
  const gap = (r * 2) / n
  for (let j = 0; j < n; j++) {
    const left = -r + j * gap
    box(c, left + 1, 7, gap - 2, h - 3, 3, j % 2 ? '#a44343' : '#ba5249')
    box(c, left + 1, 7, gap - 2, h - 10, 2, j % 2 ? '#cd6744' : '#e17347')
    box(c, left + 2, 9, gap - 4, 3, 1, '#fca452')
    if (main) {
      const a = left + gap / 2
      stroke(c, '#b95542', 2, [left + 7, 20, a + 4, 18, left + gap - 7, 20])
      stroke(c, '#efa055', 1.5, [left + 8, 28, a, 27, a + 6, 29])
      for (const side of [left + 7, left + gap - 7]) disk(c, side, 24, 2.2, '#633347')
    }
    if (!main && j % 2)
      stroke(c, '#ffdfa9', 2.6, [left + gap / 2 - 6, 12, left + gap / 2, 17, left + gap / 2 + 6, 12])
  }
  if (main && r > 79) {
    const width = Math.min(r * 1.26, 242)
    box(c, -width / 2, 14, width, 27, 6, ink, '#ffc878', 2.3)
    label(c, harbours[a.scene.layout].toUpperCase().split('').join(' '), 0, 27.5, 18, '#ffdda3', width * 0.87)
  }
  for (const sign of [-1, 1]) {
    const x = sign * (r - 9)
    box(c, x - 8, 6, 16, h, 3, accent, ink, 2)
    for (let j = 0; j < (main ? 3 : 1); j++) box(c, x - 8, 11 + 12 * j, 16, 5, 1, '#fff0ba')
  }
  box(c, -r, -1, r * 2, 10, 3, color, ink, 3)
  box(c, -r + 2, 0.5, r * 2 - 4, 3, 1, caution ? '#ffdf8c' : '#fff9c4')
  if (caution) {
    for (const side of [-1, 1]) {
      const x = side * (r - 14)
      const blink = !t || Math.sin(t * 0.014) > 0.08
      disk(c, x, 4, 5, blink ? '#fff7be' : '#dc4752', ink, 1.6)
    }
  }
  c.restore()
}

function fender(c: Brush, a: Camera, t: number, until: number, index: number) {
  const k = a.scene.fenders[index],
    active = t >= until
  const u = Math.min(a.size, a.sx * 1.12),
    x = a.X(k.x)
  const y = active ? a.Y(k.y) : mix(a.water, a.Y(k.y), clamp(1 - (until - t) / 480))
  c.save()
  c.translate(x, y)
  c.scale(u, u)
  if (!active) c.globalAlpha = 0.51
  const depth = (a.water - y) / u + 13
  stroke(c, ink, 6, [
    0,
    15,
    -13,
    depth * 0.37,
    12,
    depth * 0.46,
    -10,
    depth * 0.55,
    6,
    depth * 0.69,
    0,
    depth,
  ])
  box(c, -11, depth * 0.72, 22, depth * 0.31, 4, '#e64858', ink, 3)
  box(c, -11, depth * 0.8, 22, depth * 0.09, 1, cream)
  disk(c, 0, 9, 43, ink, ink, 4, 14)
  disk(c, 0, 4, 43, '#f65851', ink, 3, 15)
  for (const sign of [-1, 1]) {
    stroke(c, cream, 10, [sign * 27, -4, sign * 31, 14])
    disk(c, sign * 40, 9, 4, '#fbad5d')
  }
  disk(c, 0, 3, 27, '#1e495d', ink, 2, 9)
  const pulse = active && !a.short ? Math.sin(t * 0.009) * 3 : 0
  if (active)
    for (let k = 0; k < 2; k++) {
      const y = -6 - k * 10 + pulse
      stroke(c, ink, 10, [-9, y, 0, y - 7, 9, y])
      stroke(c, mint, 5, [-9, y, 0, y - 7, 9, y])
    }
  if (!active) {
    const p = clamp(1 - (until - t) / springRest)
    c.beginPath()
    c.arc(0, -26, 11, -tau / 4, p * tau - tau / 4)
    c.strokeStyle = mint
    c.lineWidth = 4
    c.stroke()
  }
  c.restore()
}

function lifeRing(c: Brush, a: Camera, t: number, x: number, y: number) {
  c.save()
  c.translate(a.X(x), a.Y(y))
  c.scale(a.size, a.size)
  const glow = c.createRadialGradient(0, 0, 5, 0, 0, 56)
  glow.addColorStop(0, '#43ffcdcc')
  glow.addColorStop(1, '#5bffde00')
  disk(c, 0, 0, 56, glow)
  c.rotate(Math.sin(t * 0.005) * 0.18)
  disk(c, 0, 0, 23, '#f45552', ink, 3.4)
  for (let j = 0; j < 4; j++) {
    c.rotate(tau / 4)
    box(c, -6, -21, 12, 11, 2, cream)
  }
  disk(c, 0, 0, 12, ink)
  stroke(c, mint, 6, [-6, 0, 6, 0])
  stroke(c, mint, 6, [0, -6, 0, 6])
  c.restore()
}

export function jet(f: Frame, a: Camera) {
  const {
    time: t,
    event: { data: d },
  } = f
  if (d.endAt) return
  const age = t - d.jetAt
  if (age < -1810 || age > 560) return
  for (const spout of spouts(d)) drawSpout(f, a, age, spout)
}

function drawSpout(f: Frame, a: Camera, age: number, spout: ReturnType<typeof spouts>[number]) {
  const c = f.ctx
  const { X, Y, sx, sy, size, water } = a
  const x = X(spout.x),
    w = sx * spout.half
  const warning = age < 0
  const top = warning ? Y(spout.top) : Y(spout.top * (1 - clamp((age - 425) / 135)))
  const y = Y(0)
  c.save()
  const pulse = f.reduced ? 0.5 : 0.5 + 0.5 * Math.sin(age * 0.021)
  if (warning) {
    c.fillStyle = grad(c, top, y - top, '#f7555800', '#ff71556a', '#ff364995')
    c.fillRect(x - w, top, w * 2, y - top)
    for (const sign of [-1, 1]) {
      const left = x + sign * w
      stroke(c, '#f2525c', size * 4, [left, y, left, top + 30 * sy])
      for (let k = 0; k < 3; k++) {
        const h = y - (22 + 14 * k + pulse * 4) * sy
        stroke(c, '#fff2af', size * 4, [left - size * 7, h, left, h - 5 * size, left + size * 7, h])
      }
    }
    const r = Math.max(12, size * 17)
    const ay = Y(spout.top + 3) + pulse * 4
    path(
      c,
      gold,
      [x, ay - r * 1.15, x + r * 1.18, ay + r * 0.9, x - r * 1.18, ay + r * 0.9],
      ink,
      Math.max(2, r * 0.17),
    )
    label(c, '!', x, ay + r * 0.15, r * 1.7, ink)
    stroke(c, pink, Math.max(4, 7 * size), [x - w, y + 1, x + w, y + 1])
  } else {
    c.globalAlpha = 1 - clamp((age - 395) / 165)
    c.fillStyle = grad(c, top, water - top, '#f3fff8', '#6cfff7', '#20ccdf80')
    c.fillRect(x - w, top, w * 2, water - top)
    for (let i = -3; i < 4; i++) {
      const x0 = x + i * w * 0.29
      const offset = Math.sin(i * 37 + age * 0.016) * 20 * sy
      disk(c, x0, top + offset, w * 0.365, '#c5fff6', undefined, 0, w * 0.47)
      stroke(c, '#ffffff8e', (i % 2 ? 3 : 7) * size, [x0, water, x0 + offset * 0.38, top + offset])
    }
  }
  for (let n = 0; n < 19; n++) {
    const p = ((age + 2000) * 0.002 + n * 0.217) % 1
    const radius = (2 + (n % 4)) * size
    const dx = w * Math.sin(n * 23) * (1 + p * 0.55)
    const y = warning ? Y(-1) - p * 58 * sy : top + (70 - 124 * p) * sy
    disk(c, x + dx, y, radius, '#d2fff9')
  }
  c.restore()
}

function pennants(c: Brush, w: number, h: number, s: number, t: number) {
  for (const side of [-1, 1]) {
    c.save()
    c.translate(side < 0 ? 0 : w, h)
    c.scale(side < 0 ? 1 : -1, 1)
    const width = w * 0.34
    const arc = (x: number) => s * (-11 + 36 * Math.sin(x * Math.PI) - 10 * x)
    const wave = [0, arc(0)]
    for (let j = 1; j <= 28; j++) wave.push((width * j) / 28, arc(j / 28))
    stroke(c, '#532753', Math.max(1, s * 3), wave)
    for (let j = 0; j < 8; j++) {
      const u = (j + 0.46) / 8,
        x = width * u,
        y = arc(u)
      const half = Math.min(16 * s, width * 0.045)
      const flutter = Math.sin(t / 424 + j * 15) * s * 3
      path(
        c,
        [pink, cream, '#56d9ce', gold][j % 4],
        [x - half, y - 1, x + half, y + 1, x + flutter, y + half * 1.64],
        '#452751',
        Math.max(1, 1.5 * s),
      )
    }
    c.restore()
  }
}

export function docks(f: Frame, a: Camera, bg: Scenery) {
  const {
    w,
    h,
    ctx: c,
    time: t,
    event: { data: d },
    reduced,
  } = f
  const k = reduced ? 0 : Math.max(0, t),
    s = Math.min(w / 845, h / 480)
  const { horizon, beamY, towerX } = bg
  c.drawImage(bg.image, 0, 0, w, h)
  const beam = Math.sin(k / 3250) * w * 0.36
  path(c, '#fff6b534', [
    towerX,
    beamY - 3,
    towerX + beam,
    beamY - Math.abs(beam) * 0.24,
    towerX + beam,
    beamY + Math.abs(beam) * 0.13,
    towerX,
    beamY + 3,
  ])
  disk(c, towerX, beamY, 4 * s, '#feffc8')
  for (let j = 0; j < 5; j++) {
    const x = ((j * 0.043 + k / 640000 + 0.331) % 1) * w
    const y = horizon * (0.405 + 0.082 * Math.sin(j * 7.98 + k / 3890))
    const r = ((j % 3) + 5) * s
    const flutter = Math.sin(k / 183 + j * 3) * r * 0.42
    stroke(c, '#633c63', Math.max(1, s * 1.65), [
      x - r,
      y + flutter,
      x - r * 0.5,
      y - 1,
      x,
      y + r * 0.39,
      x + r * 0.5,
      y - 1,
      x + r,
      y + flutter,
    ])
  }
  for (const side of [-1, 1]) {
    const x = w * (side < 0 ? 0.25 : 0.76) + Math.sin(k / 13000) * w * 0.08 * side
    const y = horizon + 10 * s + Math.sin(k / 664) * 2 * s
    sailboat(c, x, y, s * (side < 0 ? 0.78 : 0.48), side > 0)
  }
  if (a.scene.tide > 0) {
    c.fillStyle =
      '#34206d' +
      Math.round(82 * a.scene.tide)
        .toString(16)
        .padStart(2, '0')
    c.fillRect(0, 0, w, h)
  }
  if (!a.short) pennants(c, w, a.hud, s, k)
  for (const deck of a.scene.decks) planks(c, a, deck, k)
  a.scene.fenders.forEach((_, j) => fender(c, a, t, d.springs[j], j))
  const ring = !d.endAt && pickup(d, t)
  if (ring) lifeRing(c, a, k, ring.x, ring.y)
  jet(f, a)
}

export function waves(f: Frame, a: Camera) {
  const { ctx: c, w, h, time: t, reduced } = f
  const k = reduced ? 0 : Math.max(0, t)
  const u = clamp(a.size, 0.55, 1.52)
  const y = a.water
  for (let j = 0; j < 3; j++) {
    const top = y + j * 16 * u
    const points = [-2, h, -2, top]
    const edge: number[] = []
    for (let x = -2; x < w + 14; x += 11) {
      const yp =
        top + (Math.sin((x * 0.045) / u + k * 0.004 - j) * 4 + Math.sin((x * 0.113) / u - k * 0.0045) * 2) * u
      points.push(x, yp)
      edge.push(x, yp)
    }
    path(
      c,
      grad(
        c,
        top,
        h - top,
        ...(j === 0 ? ['#61e2db', '#2489ae'] : j === 1 ? ['#16a2be', '#1b5784'] : ['#146488', '#11223e']),
      ),
      [...points, w + 2, h],
    )
    stroke(c, ['#d5fff6', '#7fe2dc', '#379aad'][j], (j ? 2 : 4) * u, edge)
  }
  if (y < h)
    for (let j = 0; j < 42; j++) {
      const x = (Math.sin(j * 23) * 0.5 + 0.5) * w + 5 * Math.sin(k * 0.001 + j)
      const yy = y + 14 * u + ((j * 1.61) % 1) * (h - y)
      stroke(c, j % 3 ? '#8bddde65' : '#d1fff56f', 2 * u, [x, yy, x + Math.min(36, 7 + j) * u, yy])
    }
}
