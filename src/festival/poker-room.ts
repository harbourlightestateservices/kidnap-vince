import * as T from 'three'
import { finishPrograms } from '../program-cache'
import { ball, box, group, line, softMask, tube } from '../art'
import { pot } from '../../shared/festival/poker'
import {
  Chips,
  Community,
  Kit,
  Pack,
  TableLens,
  chairOrder,
  circle,
  gradient,
  lobster,
  pip,
  rect,
  text,
  type Frame,
  type Layout,
  type Place,
  type Reading,
} from './poker-table'
import { Hands, Player } from './poker-seats'

type Brush = CanvasRenderingContext2D
const { PI, cos, sin } = Math,
  tau = PI * 2
const { lerp, clamp, smoothstep } = T.MathUtils
const brass = 0xc28b46,
  ink = 0x171c29
const signs = [-1, 1]
function glow(c: Brush, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  circle(c, x, y, r, g)
}
function thread(c: Brush, color: string, width: number, ...p: number[]) {
  c.beginPath()
  c.moveTo(p[0], p[1])
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1])
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}

function randomizer() {
  let seed = 381234
  return () => (seed = Math.imul(seed, 48271) >>> 0) / 4294967296
}

// Night on the waterfront, seen through the lounge's arched windows.
function harbour(c: Brush, x: number, y: number, w: number, h: number) {
  const rng = randomizer()
  c.save()
  c.translate(x, y)
  const r = w * 0.5
  rect(c, -r - 5, -5, w + 10, h + 11, r + 5, '#3c1c27', '#f7bd76', 2)
  rect(c, -r, 0, w, h, r, gradient(c, 0, h, '#132640', '#225675', '#3589a2', '#102a4a'), '#bd6d43', 4)
  c.clip()
  for (let i = 0; i < 85; i++) circle(c, (rng() - 0.5) * w, h * rng() * 0.53, 0.42 + rng(), '#f8ecbeaa')
  const base = h * 0.57
  if (!x) {
    glow(c, r * 0.33, h * 0.34, r * 0.49, '#a5d4f05f')
    circle(c, r * 0.33, h * 0.34, r * 0.109, '#ffebba')
  }
  c.fillStyle = gradient(c, base, h - base, '#184353', '#11253e')
  c.fillRect(-r, base, w, h)
  for (let k = 0; k < 33; k++) {
    const xx = (k * w) / 31 - r,
      hh = h * (0.015 + rng() * 0.086)
    c.fillStyle = k % 2 ? '#192a42' : '#233351'
    c.fillRect(xx, base - hh, w / 28, hh)
    for (let n = 0; n < 3; n++) {
      if (rng() > 0.67) continue
      const yy = base - (hh * (n + 1)) / 4
      circle(c, xx + 2, yy, 1.29, n % 2 ? '#f5af6f' : '#e2bd96')
      thread(c, n % 2 ? '#f5af6f54' : '#e2bd9654', 1.2, xx + 1, base + rng() * hh, xx + 7, base + rng() * hh)
    }
  }
  for (let i = 0; i < 77; i++) {
    const xx = (rng() - 0.5) * w,
      yy = base + rng() * (h - base)
    thread(c, '#59c1ca99', 1, xx, yy, xx + rng() * 13, yy)
  }
  if (!x) {
    const m = -r * 0.35,
      n = base - h * 0.037
    thread(c, '#0a243b', 4, m - 19, n + 12, m, n - 22, m + 16, n + 12)
    for (let k = 0; k < 12; k++) {
      const a = (k * PI) / 6,
        xx = m + r * 0.187 * cos(a),
        yy = n + r * 0.187 * sin(a)
      thread(c, '#ffbd7e8b', 1, m, n, xx, yy)
      circle(c, xx, yy, 2, k % 2 ? '#ff7555' : '#fedca9')
    }
    circle(c, m, n, r * 0.187, '#0000', '#e7b16b', 1.5)
  }
  for (const s of signs) thread(c, '#342938', 5, s * r * 0.705, 0, s * r * 0.705, h)
  c.restore()
}

// A luminous, hand-drawn cyclorama behind the real table, lamps and seating.
// Its texture is baked once per orientation, independent of the animation.
function lounge(c: Brush, w: number, h: number) {
  c.fillStyle = gradient(c, 0, h, '#180f1a', '#502632', '#2d1b32', '#141c30')
  c.fillRect(0, 0, w, h)
  const unit = Math.min(h, w * 0.98)
  const mid = w / 2
  c.translate(mid, 0)
  for (let k = -4; k <= 4; k++) {
    const x = k * unit * 0.52
    if (Math.abs(x) > mid + unit * 0.32) continue
    rect(c, x - unit * 0.247, -34, unit * 0.494, unit * 0.74, 4, '#1e1b2a', '#794434', 4)
    harbour(c, x, 0.036 * unit, 0.447 * unit, unit * 0.663)
    for (const side of signs) {
      const edge = x + side * unit * 0.246
      rect(
        c,
        edge - 17,
        -10,
        34,
        unit * 0.83,
        1,
        gradient(c, 0, unit * 0.6, '#4d2930', '#763830', '#291826'),
        '#aa6943',
        3,
      )
      thread(c, '#e9aa59', 2, edge - 4, 0, edge - 4, unit * 0.75)
      thread(c, '#e9aa59', 2, edge + 4, 0, edge + 4, unit * 0.75)
      for (let n = 0; n < 4; n++) {
        const y = unit * (0.083 + n * 0.104)
        glow(c, edge, y, 29, '#f186375d')
        rect(c, edge - 6, y - 16, 12, 32, 6, '#ffc777')
        rect(c, edge - 3, y - 12, 6, 23, 4, '#fff1bd')
      }
    }
  }
  for (const side of signs) {
    c.save()
    c.scale(side, 1)
    for (let j = 0; j < 3; j++) {
      const x = (0.76 + j * 0.279) * unit,
        y = (0.106 + j * 0.019) * unit
      if (x > mid) break
      const f = unit * 0.238
      rect(c, x - f * 0.5, y, f, f * 1.51, 13, '#351e2b', '#ee9770', 3)
      rect(
        c,
        x - f * 0.45,
        y + f * 0.06,
        f * 0.9,
        f * 1.39,
        11,
        gradient(c, y, f, '#bd3543', '#6a2549', '#31172e'),
        '#eeac5b',
        2,
      )
      text(c, '777', x, y + f * 0.25, f * 0.38, '#ffdf85', f * 0.71)
      for (let k = -1; k <= 1; k++) {
        rect(c, x + (k * 0.245 - 0.106) * f, y + f * 0.487, f * 0.213, f * 0.381, 4, '#f6d7a3')
        pip(c, (j + 1) % 4, x + k * f * 0.245, y + f * 0.68, f * 0.089, k ? '#bb3944' : '#171930')
      }
      for (let k = 0; k < 12; k++) circle(c, x + f * (-0.413 + k * 0.075), y + f * 0.039, 2.2, '#f8bd70')
    }
    c.restore()
  }
  // Two festoons of warm bulbs from the marquee to the ends of the bar.
  for (let k = 0; k < 2; k++) {
    c.beginPath()
    for (let j = 0; j <= 120; j++) {
      const xx = (j / 60 - 1) * mid,
        yy = unit * (0.074 + k * 0.046 + 0.058 * cos(xx / (unit * 0.116) + 0.09 * k))
      c.lineTo(xx, yy)
    }
    c.strokeStyle = '#100e18'
    c.lineWidth = 3
    c.stroke()
    for (let j = -24; j <= 24; j++) {
      const x = j * unit * 0.047,
        y = unit * (0.081 + k * 0.046 + 0.058 * cos(x / (unit * 0.116) + 0.09 * k))
      if (Math.abs(x) > mid) continue
      glow(c, x, y, 0.022 * unit, '#ff9d4388')
      circle(c, x, y, 0.0047 * unit, '#ffe0a4')
    }
  }
  const y = unit * 0.044
  c.save()
  c.translate(0, y)
  const logo = Math.min(unit, h * 0.87)
  c.scale(logo / 720, logo / 720)
  for (const s of signs) {
    for (let k = 0; k < 3; k++) {
      const x = 158 + k * 23
      thread(c, '#ffa050', 3, s * 123, k * 10 - 11, s * (x + 22), k * 10 - 11, s * (x + 47), k * 10 - 25)
    }
  }
  rect(c, -149, -32, 298, 64, 28, '#251524', '#daa05b', 3)
  rect(c, -142, -26, 284, 52, 26, '#451e29', '#83323d', 2)
  c.shadowBlur = 13
  c.shadowColor = '#ff7644'
  text(c, 'LUCKY', -88, -1, 38, '#ffdf95', 84)
  text(c, 'LOBSTER', 88, -1, 38, '#ffdf95', 91)
  circle(c, 0, 0, 37, '#381624', '#ffaa57', 3)
  lobster(c, 0, 0, 58, '#ff6950')
  c.restore()
  const shade = c.createLinearGradient(0, 0, 0, h)
  shade.addColorStop(0, '#20172910')
  shade.addColorStop(0.55, '#11122582')
  shade.addColorStop(1, '#130e20')
  c.fillStyle = shade
  c.fillRect(-mid, 0, w, h)
}

function felt(c: Brush, size: number) {
  const rng = randomizer(),
    r = size * 0.5
  c.translate(r, r)
  const baize = c.createRadialGradient(0, -r * 0.22, r * 0.024, 0, -r * 0.17, r * 1.17)
  baize.addColorStop(0, '#288e6d')
  baize.addColorStop(0.47, '#14664f')
  baize.addColorStop(0.75, '#0d5147')
  baize.addColorStop(0.97, '#062a29')
  baize.addColorStop(1, '#061d22')
  circle(c, 0, 0, r, baize)
  c.save()
  c.clip()
  // The very fine cloth weave needs only one repeatable swatch.
  const swatch = document.createElement('canvas')
  swatch.width = swatch.height = size / 4
  const cloth = swatch.getContext('2d')!
  for (let j = 0; j < 4844; j++) {
    cloth.fillStyle = j % 2 ? '#edf8c814' : '#12253923'
    cloth.fillRect(rng() * swatch.width, rng() * swatch.height, 1.92, 1.44)
  }
  c.fillStyle = c.createPattern(swatch, 'repeat')!
  c.fillRect(-r, -r, size, size)
  for (const [p, lw] of [
    [0.703, 2],
    [0.695, 3],
    [0.936, 1.7],
    [0.95, 4],
  ]) {
    circle(c, 0, 0, p * r, '#0000', '#f3dd9764', lw)
  }
  c.setLineDash([8, 9])
  circle(c, 0, 0, 0.914 * r, '#0000', '#d4d8a559', 1.9)
  c.setLineDash([])
  for (let k = 0; k < 28; k++) {
    c.save()
    c.rotate((k * tau) / 28)
    pip(c, k % 4, 0, 0.952 * r, 0.026 * r, '#ffda8496')
    c.restore()
  }
  for (const s of signs) {
    c.save()
    c.translate(s * r * 0.59, r * 0.191)
    circle(c, 0, 0, r * 0.125, '#103c3025', '#ffc48353', 3)
    circle(c, 0, 0, r * 0.11, '#0000', '#ffc48373', 1.83)
    lobster(c, 0, 0, r * 0.17, '#ffdd9275')
    c.restore()
  }
  for (const s of signs)
    for (let k = 1; k <= 3; k++)
      pip(c, 1, s * r * (0.305 + 0.062 * k), r * 0.49, (k === 2 ? 0.037 : 0.019) * r, '#fcd69366')
  c.restore()
}

class Lounge {
  private scene: T.Scene
  private setting = new T.Group()
  private brass = new T.Group()
  private lamps = new T.Group()
  private lighting!: T.Mesh
  private cloth: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>
  private width = 0
  private height = 0
  private backdrop?: T.CanvasTexture
  private lampShade: T.MeshBasicMaterial
  constructor(
    scene: T.Scene,
    private kit: Kit,
    low: boolean,
  ) {
    this.scene = scene
    const res = low ? 1024 : 1536
    const texture = kit.paint(res, res, (c) => felt(c, res))
    this.cloth = new T.Mesh(
      kit.keep(new T.PlaneGeometry(2, 2)),
      kit.keep(new T.MeshBasicMaterial({ map: texture, alphaTest: 0.55 })),
    )
    this.cloth.rotation.x = -PI / 2
    scene.add(this.cloth, this.setting, this.brass, this.lamps)
    const plinth = kit.keep(new T.CylinderGeometry(1, 1, 1, 128))
    const surround = (color: number, y: number, r: number, h: number) => {
      const b = new T.Mesh(plinth, kit.keep(new T.MeshStandardMaterial({ color, roughness: 0.48 })))
      b.position.y = y
      b.scale.set(r, h, r)
      this.setting.add(b)
    }
    surround(0x391b1c, -0.109, 1.143, 0.155)
    surround(0xdca057, -0.047, 1.148, 0.014)
    surround(0x73412b, -0.031, 1.139, 0.026)
    surround(0x0a2a26, -0.025, 1, 0.044)
    const lip = (color: number, y: number, r: number, d: number) => {
      const a = new T.Mesh(
        kit.keep(new T.TorusGeometry(r, d, 8, 128)),
        kit.keep(new T.MeshStandardMaterial({ color, roughness: 0.46 })),
      )
      a.position.y = y
      a.rotation.x = -PI / 2
      this.setting.add(a)
      return a
    }
    lip(0x3d1a1d, 0.014, 1.082, 0.062)
    lip(0xcf8f3f, 0.012, 1.01, 0.012)
    lip(0xe7b968, 0.068, 1.069, 0.006)
    lip(0xd39857, 0.06, 1.122, 0.007)
    for (let k = 0; k < 62; k++) {
      const angle = (tau * k) / 62
      ball(this.setting, 0xe4a25c, 1.083 * sin(angle), 0.075, 1.083 * cos(angle), 0.0064)
    }
    const glowMap = softMask()
    this.lighting = new T.Mesh(
      kit.keep(new T.PlaneGeometry(1.4, 0.94)),
      kit.keep(
        new T.MeshBasicMaterial({
          map: glowMap,
          color: 0xffdb87,
          blending: T.AdditiveBlending,
          transparent: true,
          depthWrite: false,
          opacity: 0.134,
        }),
      ),
    )
    this.lighting.rotation.x = -PI / 2
    scene.add(this.lighting)
    // Velvet booth, brass guard rail, faceted amber pendants.
    box(this.brass, 0x5f202e, 0, -0.107, -2.07, 12, 0.69, 0.22)
    box(this.brass, 0x301329, 0, 0.007, -2.012, 12, 0.361, 0.176)
    for (let k = -18; k <= 18; k++) {
      box(this.brass, 0x772638, k * 0.32, 0.031, -1.942, 0.292, 0.39, 0.119, 1)
      ball(this.brass, 0xc48848, k * 0.32, 0.121, -1.872, 0.018)
    }
    line(this.brass, brass, [-6, 0.241, -1.889], [6, 0.241, -1.889], 0.025)
    kit.pack(this.brass)
    this.lampShade = kit.keep(new T.MeshBasicMaterial({ color: 0xffde9f }))
    const pendant = group(this.lamps)
    const bulb = kit.keep(new T.CylinderGeometry(0.108, 0.124, 0.086, 18))
    const halo = kit.keep(
      new T.SpriteMaterial({
        color: 0xff7e32,
        map: glowMap,
        blending: T.AdditiveBlending,
        opacity: 0.44,
        transparent: true,
        depthWrite: false,
      }),
    )
    for (const s of signs) {
      for (let k = 0; k < 3; k++) {
        const x = s * [0.585, 1.855, 2.72][k],
          y = [0.986, 0.888, 1.16][k],
          z = [-1.84, -1.396, -1.84][k]
        tube(pendant, ink, x, 1.611, z, 0.015, 1.36)
        tube(pendant, brass, x, y + 0.181, z, 0.077, 0.143, 0.46)
        tube(pendant, 0x7c332e, x, y + 0.126, z, 0.188, 0.137, 0.424)
        tube(pendant, brass, x, y + 0.071, z, 0.191, 0.026, 0.966)
        tube(pendant, brass, x, y - 0.039, z, 0.133, 0.016)
        const bright = new T.Mesh(bulb, this.lampShade)
        bright.position.set(x, y + 0.011, z)
        const flare = new T.Sprite(halo)
        flare.position.set(x, y + 0.021, z + 0.148)
        flare.scale.set(0.74, 0.675, 0.6)
        this.lamps.add(bright, flare)
      }
    }
    kit.pack(pendant)
  }
  // A close-up of the actual cloth under the countdown while the lights compile.
  opening({ ctx: c, w, h, time, reduced }: Frame) {
    const r = Math.min(w, h) * 0.61
    c.save()
    c.fillStyle = gradient(c, 0, h, '#091e25', '#143b38', '#0a1521')
    c.fillRect(0, 0, w, h)
    c.translate(w / 2, h / 2)
    if (!reduced) c.rotate((time + 4000) * 0.000082)
    circle(c, 0, 0, r * 1.056, '#482a29', '#c59558', 3)
    circle(c, 0, 0, r * 1.012, '#10212a', '#e6be73', 2)
    c.drawImage(this.cloth.material.map!.image as HTMLCanvasElement, -r, -r, r * 2, r * 2)
    c.restore()
  }
  fit(lens: TableLens, low: boolean) {
    const l = lens.layout,
      { x: rx, z: rz } = lens.tableSize()
    // Extend the near rail to meet the steeper portrait camera. Keep the
    // far edge fixed against the other players' hands.
    this.setting.scale.set(rx, 1, rz)
    this.cloth.scale.set(rx, rz + 0.002, 1)
    this.setting.position.z = rz - 0.916
    this.cloth.position.z = rz - 0.916
    this.lamps.scale.x = rx * (1 + lens.compact * 0.086)
    this.lamps.position.y = lerp(-0.144, 0.106, lens.compact)
    if (this.width === l.w && this.height === l.h) return
    this.width = l.w
    this.height = l.h
    const density = Math.min(low ? 1.33 : 1.86, (low ? 1680 : 2304) / Math.max(l.w, l.h))
    const w = Math.ceil(l.w * density),
      h = Math.ceil(l.h * density)
    if (this.backdrop) this.kit.release(this.backdrop)
    this.backdrop = this.kit.paint(w, h, (c) => lounge(c, w, l.H * density))
    this.scene.background = this.backdrop
  }
  update(place: Place | undefined, t: number, blind: number) {
    this.lighting.visible = !!place
    if (place)
      this.lighting.position.set(place.x + sin(place.yaw) * 0.562, 0.001, place.z + cos(place.yaw) * 0.562)
    const stakes = clamp((blind - 20) / 100, 0, 1)
    this.lampShade.color.setRGB(1, 0.733 - 0.36 * stakes + 0.042 * sin(t * 1.88), 0.328)
    // Green baize cools toward midnight blue as blind levels rise.
    this.cloth.material.color.setRGB(1 - 0.28 * stakes, 1 - 0.45 * stakes, 1)
  }
}

// One cut-glass lime soda on a cork mat, away from the dealing lane.
function soda(scene: T.Scene, kit: Kit) {
  const cup = group(scene),
    solid = group(cup)
  tube(solid, 0x341b1b, 0, 0.055, 0, 1.4, 0.087)
  tube(solid, 0xbc7c45, 0, 0.122, 0, 1.32, 0.055)
  tube(solid, 0x639897, 0, 0.237, 0, 0.9, 0.134)
  tube(solid, 0xe48117, 0, 0.833, 0, 0.785, 1.12, 1.115)
  tube(solid, 0xffc351, 0, 1.414, 0, 0.878, 0.035)
  for (let i = 0; i < 4; i++) {
    const a = i * 1.571
    const ice = box(
      solid,
      i % 2 ? 0xfdf6cf : 0xdec996,
      0.46 * sin(a),
      1.378 + i * 0.035,
      0.42 * cos(a),
      0.621,
      0.493,
      0.583,
      1,
    )
    ice.rotation.set(0.041 + i * 0.22, a * 0.63, 0.324 - i * 0.079)
  }
  line(solid, 0x50233a, [0.15, 1.494, 0], [0.814, 2.742, 0.21], 0.047)
  for (let i = 0; i < 5; i++) {
    const t = i * 0.188 + 0.106
    line(
      solid,
      0xfff5dc,
      [0.15 + 0.664 * t, 1.494 + 1.248 * t, 0.21 * t],
      [0.19 + 0.664 * t, 1.57 + 1.248 * t, 0.21 * (t + 0.064)],
      0.05,
    )
  }
  const slice = group(solid, -0.741, 1.87, -0.302)
  slice.rotation.set(PI * 0.5, 0.034, 0.386)
  tube(slice, 0x4a912e, 0, 0, 0, 0.509, 0.14)
  tube(slice, 0xc5d343, 0, 0.079, 0, 0.466, 0.035)
  for (let k = 0; k < 7; k++)
    line(
      slice,
      0xe5e885,
      [0, 0.105, 0],
      [0.425 * sin((k * tau) / 7), 0.106, 0.425 * cos((k * tau) / 7)],
      0.015,
    )
  for (let k = 0; k < 7; k++) ball(solid, 0xffefce, 0.741 * sin(k), 1.442, 0.717 * cos(k), 0.034)
  const lip = kit.keep(new T.TorusGeometry(0.947, 0.033, 6, 36))
  const rim = new T.Mesh(lip, kit.keep(new T.MeshBasicMaterial({ color: 0xfcf5d9 })))
  rim.rotation.x = PI / 2
  rim.position.y = 1.896
  const shell = new T.Mesh(
    kit.keep(new T.CylinderGeometry(0.945, 0.865, 1.681, 16, 1, true)),
    kit.keep(
      new T.MeshStandardMaterial({
        color: 0xc6f5ee,
        transparent: true,
        opacity: 0.22,
        roughness: 0.19,
        side: T.DoubleSide,
      }),
    ),
  )
  shell.position.y = 1.037
  for (const sign of signs) {
    line(solid, 0xf7ffe9, [0.574 * sign, 0.357, 0.622], [0.619 * sign, 1.826, 0.71], 0.016)
  }
  kit.pack(solid)
  cup.add(rim, shell)
  return cup
}

type XY = { x: number; y: number }
const point = (chair: Place, x: number, z: number) => ({
  x: chair.x + cos(chair.yaw) * x + sin(chair.yaw) * z,
  z: chair.z - sin(chair.yaw) * x + cos(chair.yaw) * z,
})
const winning = (q: Frame['event']['data']['seats'][number]) => q.award > 0
type SeatLabel = { i: number; x: number; y: number }
export interface Sight {
  hero: number
  seats: SeatLabel[]
  pot: XY
}

export class PokerRoom {
  private kit = new Kit()
  private pack = new Pack(this.kit)
  private lens = new TableLens()
  private scene = new T.Scene()
  private lounge: Lounge
  private chips = new Chips(this.scene, this.kit)
  private board = new Community(this.scene, this.pack, this.kit)
  private players = new Map<number, Player>()
  private hands = new Map<number, Hands>()
  private deck: T.Group
  private drink = soda(this.scene, this.kit)
  constructor(f: Frame) {
    this.lounge = new Lounge(this.scene, this.kit, f.low)
    const key = new T.DirectionalLight(0xffdeaf, 2.35)
    key.position.set(-2.36, 4.15, 3.85)
    const fill = new T.DirectionalLight(0xc4d9ff, 0.74)
    fill.position.set(3.08, 2.17, 0.842)
    const rim = new T.DirectionalLight(0xffb16a, 2.31)
    rim.position.set(0.55, 1.86, -3.97)
    this.scene.add(key, fill, rim, new T.HemisphereLight(0xfff2db, 0x969ac7, 1.16))
    this.deck = group(this.scene)
    const stack = group(this.deck)
    for (let k = 0; k < 10; k++)
      box(stack, k % 2 ? 0xd5c8a4 : 0xeee4ca, 0, k * 0.031 + 0.016, 0, 0.964, 0.032, 1.301)
    this.kit.pack(stack)
    const back = this.pack.one(this.deck)
    back.position.y = 0.314
    back.rotation.x = -PI / 2
  }
  private transfer(
    from: { x: number; z: number },
    to: { x: number; z: number },
    u: number,
    k: number,
    bend = 0,
  ) {
    if (u <= 0 || u >= 1) return
    const jump = sin(u * PI)
    this.chips.pile(
      lerp(from.x, to.x, u) + jump * (bend + 0.031 * sin(k * 17)),
      lerp(from.z, to.z, u),
      0.038,
      2 + (k % 2),
      k % 5,
      jump * 0.104,
      0.48 * jump,
    )
  }
  private prepared = false
  private warming = false
  draw(l: Layout, f: Frame, read: Reading): Sight | undefined {
    if (this.warming && f.time < -800) {
      this.lounge.opening(f)
      return
    }
    const { lens, players, scene, chips, hands } = this,
      d = f.event.data
    const { hero, rivals } = chairOrder(d, f.me, f.follow)
    const show = d.phase === 'show',
      award = show ? d.seats.findIndex(winning) : -1
    const seats: SeatLabel[] = []
    lens.fit(l)
    this.lounge.fit(lens, f.low)
    for (const a of players.values()) a.root.visible = false
    const places = rivals.map((_, k) => lens.chair(rivals.length, k))
    const watch = places[rivals.indexOf(show ? award : d.turn)]
    this.lounge.update(watch, f.reduced ? 0 : f.time * 0.001, d.blind)
    chips.begin()
    const tray = this.board.draw(lens, f, chips, read)
    const deck = lens.felt(l.mid - l.board.size * 3.26, l.board.y + 0.38 * l.board.size)
    const deckScale = Math.min(0.121, deck.unit * l.board.size * 0.728)
    this.deck.position.set(deck.x, 0.003, deck.z)
    this.deck.rotation.y = -0.229
    this.deck.visible = l.board.size * 3.72 < l.mid
    this.deck.scale.setScalar(deckScale)
    if (this.deck.visible) chips.shadow(deck.x, deck.z, deckScale)
    const potTag = { x: l.mid, y: l.potY }
    const amount = show ? d.paid : pot(d)
    const offset = Math.min(l.w * 0.28, Math.max(l.wide ? 65 : 79, l.board.size * 1.26))
    const stake = lens.felt(l.mid, l.chipsY + l.board.size * 0.168)
    const radius = Math.min(0.047, stake.unit * l.board.size * 0.216)
    const collected = show ? (f.reduced ? 1 : smoothstep(f.time - d.since, 290, 928)) : 0
    const size = clamp(Math.ceil(Math.sqrt(amount) * 0.58), 1, 16)
    const target = lens.felt(l.w * (l.wide ? 0.718 : 0.848), l.H * (l.w / l.H < 1.48 ? 0.781 : 0.857))
    const you = d.seats[hero]
    this.drink.visible = !l.wide && l.H > 480 && l.w / l.H > 1.67
    if (this.drink.visible) {
      const position = lens.felt(l.w * 0.126, l.H * 0.868)
      const r = position.unit * l.H * 0.062
      this.drink.position.set(position.x, 0, position.z)
      this.drink.scale.setScalar(r)
      chips.shadow(position.x, position.z, r * 2.21)
    }
    for (const s of signs) {
      const x = stake.unit * offset * s
      const height = Math.ceil(size * (1 - collected))
      chips.pile(x, stake.z, radius, height, s === 1 ? 1 : 0)
      chips.pile(
        x + s * radius * 1.929,
        stake.z + radius * 0.551,
        radius,
        Math.ceil(height * 0.64),
        s === 1 ? 0 : 2,
      )
      if (height > 4)
        chips.pile(x + s * radius * 3.55, stake.z - radius * 0.903, radius, Math.ceil(height * 0.39), 4)
    }
    const money = (i: number, source: { x: number; z: number }, r: number, hero: boolean) => {
      const q = d.seats[i]
      const base = q.stack - Math.round(q.award * (1 - collected))
      const n = clamp(Math.ceil(base / 131), 0, 15)
      if (n) {
        chips.pile(source.x, source.z, r, n, i % 3)
        if (n > 1) chips.pile(source.x + r * 1.892, source.z - 0.58 * r, r, Math.ceil(n * 0.64), 4)
        if (n > 3) chips.pile(source.x + 0.88 * r, source.z + r * 1.77, r, Math.ceil(n * 0.38), 2)
        if (hero && n > 5) chips.pile(source.x - r * 1.75, source.z - r * 1.07, r, n - 3, 1)
      }
      if (d.dealer === i) chips.pile(source.x - r * 2.29, source.z + 1.77 * r, r * 1.28, 1, 5)
      if (f.reduced) return
      const payout = { x: (source.x < 0 ? -1 : 1) * stake.unit * offset, z: stake.z }
      // Sweep around the outside of the community cards, never through them.
      const bend = hero ? Math.max(0.16, tray.unit * l.board.size * 3.87 - (payout.x + source.x) * 0.5) : 0
      if (q.award) {
        for (let j = 0; j < 7; j++)
          this.transfer(payout, source, (f.time - d.since - 155 - j * 73) / 660, i + j, bend)
      } else if (
        !q.folded &&
        q.bet &&
        q.action &&
        !q.action.includes('check') &&
        !q.action.includes('Check')
      ) {
        for (let j = 0; j < 3; j++)
          this.transfer(source, payout, (f.time - q.actedAt - 103 - j * 68) / 402, i + j, bend)
      }
    }
    for (let k = 0; k < rivals.length; k++) {
      const i = rivals[k],
        p = places[k]
      let player = players.get(i)
      if (!player) {
        player = new Player(scene, this.kit, this.pack, f, i)
        players.set(i, player)
      }
      player.root.visible = true
      const toss = player.draw(f, p, watch === p ? undefined : watch)
      if (toss > 0.025 && d.seats[i].stack) {
        const flip = point(p, -0.214 - 0.042 * toss, 0.483)
        chips.pile(flip.x, flip.z, 0.043, 1, 2, 0.16 + 0.31 * toss, (f.time - d.since) * 0.019)
      }
      const stack = point(p, -0.229, 0.553)
      const shadow = point(p, 0, 0.36)
      chips.shadow(shadow.x, shadow.z, 0.485, 0.182)
      money(i, stack, 0.036, false)
      const hand = point(p, 0, 0.127)
      const badge = lens.screen(hand.x, 0.294, hand.z)
      seats.push({ i, ...badge })
    }
    if (you) {
      money(
        hero,
        target,
        Math.min(0.039, target.unit * l.own.size * (l.w / l.H < 1.48 ? 0.134 : l.wide ? 0.154 : 0.196)),
        true,
      )
    }
    chips.finish()
    let own = hands.get(hero)
    if (you && !own) {
      own = new Hands(this.kit, this.pack, hero)
      hands.set(hero, own)
    }
    if (!this.prepared) {
      this.prepared = true
      // Compile all the opponents and the first-person cards together. A
      // late join or a slow driver must never hold up the first betting turn.
      if (f.time < -1200 && f.gl.extensions.has('KHR_parallel_shader_compile')) {
        this.warming = true
        const gl = f.gl
        const prior = new Set(gl.info.programs || [])
        const cache = () => this.warming && !document.hidden ? gl.info.programs || [] : []
        const ready = () => { this.warming = false }
        void Promise.all([gl.compileAsync(scene, lens.camera), own?.prepare(gl)])
          .then(() => finishPrograms(prior, cache, undefined, undefined, ready), ready)
        this.lounge.opening(f)
        return
      }
    }
    this.warming = false
    f.gl.render(scene, lens.camera)
    if (you) own?.draw(l, f, hero, read)
    return { hero, seats, pot: potTag }
  }
  dispose() {
    this.warming = false
    for (const actor of this.players.values()) actor.dispose()
    this.hands.clear()
    this.players.clear()
    this.scene.clear()
    this.kit.dispose()
  }
}
