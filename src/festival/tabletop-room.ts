import * as T from 'three'
import { box, ball, group, line, ring, shade, tube } from '../art'
import { decodeStyle } from '../../shared/style'
import { skinColors, swatches } from '../stylist-colors'
import { ModelKit } from './kit'
import { hand, forearm, pi, tau, ink, white, coral, teal, gold } from './sports-art'
import { sample, tint, stamp } from './tabletop-print'
import type { ViewFrame } from './view'
import type { Tabletop } from '../../shared/festival/tabletop-rules'

export type Frame = ViewFrame<Tabletop>
export type Bounds = { x: number; y: number; w: number; h: number }
export type Point = { x: number; y: number }
export type Spot = Bounds & { k: number; corners?: Point[] }
export interface BoardView {
  size: (f: Frame) => { w: number; h: number; tilt?: number }
  update: (f: Frame, focus: number) => Spot[]
}
export const brass = 0xe3a54c,
  darkWood = 0x4f2830,
  wood = 0x965034
type Painter = (c: CanvasRenderingContext2D) => void

function grain(c: CanvasRenderingContext2D) {
  c.fillStyle = '#41201f'
  c.fillRect(0, 0, 1024, 1024)
  for (let i = 0; i < 8; i++) {
    c.save()
    c.translate(0, i * 128)
    c.fillStyle = ['#854533', '#98583a', '#9b5939', '#85442b', '#934b30', '#9b5130', '#954e32', '#8e482f'][i]
    c.fillRect(0, 0, 1024, 126)
    c.fillStyle = '#ffdaa434'
    c.fillRect(0, 0, 1024, 2)
    c.beginPath()
    c.rect(0, 0, 1024, 126)
    c.clip()
    const knotX = 180 + 670 * sample(i),
      knotY = 23 + 71 * sample(i + 42)
    for (let j = 0; j < 87; j++) {
      const y = sample(200 * i + j) * 120
      c.beginPath()
      for (let x = 0; x <= 1024; x += 8) {
        const bend =
          Math.exp(-((x - knotX) ** 2) / 5400) * Math.sign(y - knotY) * Math.exp(-Math.abs(y - knotY) / 36)
        c.lineTo(x, y + 3 * Math.sin(x / 63 + j) + 3 * Math.cos(x / 158 + i) + bend * 12)
      }
      c.lineWidth = sample(77 + j) * 1.9 + 0.6
      c.strokeStyle = j % 2 ? '#34181914' : '#ffbc8313'
      c.stroke()
    }
    for (let j = 1; j <= 4; j++) {
      c.beginPath()
      c.ellipse(knotX, knotY, j * 8, j * 2.1, 0, 0, tau)
      c.lineWidth = 1.4
      c.strokeStyle = '#441f1b70'
      c.stroke()
    }
    c.restore()
  }
}

function lantern(kit: ModelKit, root: T.Group, x: number, z: number) {
  const base = group(root, x, 0, z)
  const g = group(base)
  tube(g, ink, 0, 0.05, 0, 0.42, 0.1)
  tube(g, brass, 0, 0.135, 0, 0.35, 0.08)
  tube(g, 0xffdb8c, 0, 0.531, 0, 0.289, 0.752, 0.757)
  for (let j = 0; j < 6; j++) {
    const a = (j * tau) / 6
    line(
      g,
      darkWood,
      [0.304 * Math.cos(a), 0.173, 0.304 * Math.sin(a)],
      [0.236 * Math.cos(a), 0.911, 0.236 * Math.sin(a)],
      0.023,
    )
  }
  tube(g, ink, 0, 0.939, 0, 0.315, 0.114, 0.824)
  tube(g, brass, 0, 1.07, 0, 0.248, 0.195, 0.36)
  ring(g, brass, 0, 1.225, 0, 0.103, 0.018)
  kit.pack(g)
  const glow = new T.PointLight(0xffbf6c, 3.32, 4.6, 2)
  glow.position.set(0, 0.69, 0.124)
  base.add(glow)
  shade(base, 0, 0, 0.565, 0.58, 0.01)
  return glow
}

function mug(kit: ModelKit, root: T.Group) {
  const g = group(root)
  tube(g, darkWood, 0, 0.032, 0, 0.693, 0.063)
  tube(g, brass, 0, 0.061, 0, 0.66, 0.019)
  tube(g, teal, 0, 0.498, 0, 0.439, 0.845, 1.11)
  tube(g, white, 0, 0.82, 0, 0.492, 0.226)
  ring(g, white, 0.472, 0.502, 0, 0.27, 0.072)
  tube(g, 0x58281f, 0, 0.942, 0, 0.429, 0.024)
  ring(g, 0xc6743f, 0, 0.955, 0, 0.38, 0.018).rotation.x = pi / 2
  for (let i = 0; i < 5; i++)
    for (const s of [-1, 1])
      ball(
        g,
        0xffd69a,
        s * (0.092 - i * 0.01),
        0.955,
        -0.23 + i * 0.109,
        0.135 - i * 0.013,
        0.012,
        0.077 - i * 0.005,
      ).rotation.y = -s * 0.45
  line(g, 0xffd69a, [0, 0.966, -0.178], [0, 0.967, 0.295], 0.021)
  kit.pack(g)
  shade(root, 0, 0, 0.861, 0.763, 0.008)
}

function dice(kit: ModelKit, root: T.Group) {
  const pile = group(root)
  for (let i = 0; i < 3; i++) {
    const die = group(pile, i * 0.558 - 0.478, 0.235, i === 1 ? 0.352 : -0.086)
    die.rotation.y = i * 0.431 + 0.09
    box(die, i === 1 ? coral : white, 0, 0, 0, 0.463, 0.463, 0.463, 1)
    for (let j = 0; j < 2 * (i + 1); j++)
      ball(
        die,
        ink,
        j % 2 ? 0.102 : -0.102,
        0.232,
        (Math.floor(j / 2) - i * 0.5) * 0.116,
        0.038,
        0.013,
        0.038,
      )
    for (const j of [-1, 0, 1]) ball(die, ink, j * 0.11, j * 0.11, 0.231, 0.035, 0.035, 0.012)
    shade(root, die.position.x, die.position.z, 0.381, 0.38, 0.01)
  }
  kit.pack(pile)
}

function stock(kit: ModelKit, root: T.Group) {
  const g = group(root)
  for (let i = 0; i < 3; i++) {
    const deck = group(g, (i - 1) * 0.298, 0.094 + i * 0.128, Math.cos(i) * 0.126)
    deck.rotation.y = 0.25 - i * 0.251
    box(deck, white, 0, 0, 0, 1.034, 0.124, 1.452, 1)
    box(deck, i % 2 ? coral : 0x1d5f7a, 0, 0.068, 0, 0.948, 0.023, 1.364, 1)
    ring(deck, brass, 0, 0.09, 0, 0.268, 0.022).rotation.x = pi / 2
    box(deck, white, 0, 0.095, 0, 0.249, 0.024, 0.249).rotation.y = pi / 4
    for (const s of [-1, 1])
      box(deck, gold, s * 0.311, 0.095, s * 0.514, 0.089, 0.028, 0.089).rotation.y = pi / 4
  }
  kit.pack(g)
  shade(root, 0, 0, 1.129, 1.059, 0.012)
}

function counters(kit: ModelKit, root: T.Group) {
  const g = group(root)
  for (let j = 0; j < 4; j++) {
    const x = 0.586 * (j % 2),
      z = j < 2 ? -0.352 : 0.283
    for (let i = 0; i < j + 2; i++) {
      tube(g, tint(j), x, 0.061 + 0.109 * i, z, 0.276, 0.091)
      tube(g, ink, x, 0.109 + 0.109 * i, z, 0.279, 0.019)
    }
    tube(g, tint(j), x, 0.122 + 0.109 * (j + 1), z, 0.214, 0.022)
    shade(root, x, z, 0.403, 0.402, 0.008)
  }
  kit.pack(g)
}

function cabinet(kit: ModelKit, scene: T.Scene) {
  const g = group(scene)
  box(g, 0x392434, 0, 1, -8.8, 46, 18, 0.5)
  for (let j = 0; j < 5; j++) {
    const y = j * 1.245 - 0.149
    box(g, wood, 0, y, -8.07, 44, 0.091, 1.31)
    for (let i = -9; i < 10; i++) {
      const col = group(g, i * 1.945, y + 0.181, -8.024)
      const count = 2 + Math.floor(sample(i * 70 + j) * 3)
      for (let a = 0; a < count; a++) {
        const z = group(col, 0, a * 0.278, 0)
        z.rotation.y = sample(93 * j + a + i) * 0.23 - 0.13
        const color = [0x175a69, 0x602638, 0x9f5a34, 0x13444a, 0x414375, 0xac4234][(a + i + 90 + j) % 6]
        box(z, color, 0, 0, 0, 1.821, 0.252, 1.014)
        for (const s of [-1, 1]) box(z, brass, s * 0.717, 0, 0.515, 0.062, 0.203, 0.022)
        for (let t = -1; t <= 1; t++)
          box(z, white, 0.21 * t, 0, 0.521, 0.097, 0.097, 0.021).rotation.z = pi / 4
      }
    }
  }
  const shelves = kit.pack(g).children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
  shelves.material.color.setRGB(0.37, 0.37, 0.49)
}

export class Table {
  readonly kit = new ModelKit()
  readonly scene = new T.Scene()
  readonly camera = new T.PerspectiveCamera(35, 1, 0.05, 100)
  readonly deck = group(this.scene)
  private frame?: Frame
  private left = group(this.scene)
  private right = group(this.scene)
  private back = group(this.scene)
  private lights: T.PointLight[]
  private hands: ReturnType<Table['arms']>
  constructor(f: Frame) {
    this.scene.background = new T.Color(0x442a32)
    const key = new T.DirectionalLight(0xffdfb7, 2.34)
    key.position.set(-4, 8, 4)
    const fill = new T.DirectionalLight(0xa4ceff, 1.45)
    fill.position.set(4, 3, -4)
    this.scene.add(key, fill, new T.HemisphereLight(0xfff6e9, 0xbfb0a5, 1.66))
    const top = this.kit.paint(1024, 1024, grain)
    top.wrapS = top.wrapT = T.RepeatWrapping
    top.repeat.set(3, 2)
    const surface = this.kit.mesh(
      this.scene,
      new T.PlaneGeometry(36, 24),
      new T.MeshStandardMaterial({ map: top, roughness: 0.96 }),
    )
    surface.rotation.x = -pi / 2
    surface.position.z = 4.9
    mug(this.kit, group(this.right, 0.145, 0, -0.672))
    dice(this.kit, group(this.left, -0.134, 0, -0.873))
    stock(this.kit, group(this.left, -0.158, 0, 1.012))
    counters(this.kit, group(this.right, -0.22, 0, 1.213))
    this.lights = [-1, 1].map((s) => lantern(this.kit, this.back, s * 2.31, -0.25))
    this.hands = this.arms(f)
  }

  private arms(f: Frame) {
    const i = f.me < 0 ? 0 : f.me,
      style = decodeStyle(f.s.players[i]?.style)
    const skin = skinColors[style.skin] || 0xd48b61
    const cloth = swatches.shirt[style.shirt] || tint(i)
    const root = group(this.scene)
    const limbs = [-1, 1].map((s) => ({
      s,
      palm: hand(root, s, skin),
      arm: forearm(root, skin, cloth),
      elbow: new T.Vector3(),
    }))
    root.traverse((obj) => {
      if (obj instanceof T.Mesh && obj.userData.sportsMesh) {
        this.kit.keep(obj.geometry)
        this.kit.keep(obj.material)
      }
    })
    return limbs
  }

  // Fit the front corners, accounting for perspective and the board's
  // pitch. The same projected centres drive highlights and hit testing.
  fit(f: Frame, area: Bounds, size: { w: number; h: number; tilt?: number }) {
    this.frame = f
    const menu = f.event.data.phase === 'vote'
    const tilt = size.tilt ?? 0
    const pitch = tilt ? 0.48 : menu ? 1.152 : 1.094
    const cam = this.camera
    const angle = pitch + tilt
    const depth = (Math.cos(angle) * size.h) / 2,
      height = Math.sin(angle) * size.h
    const focal = f.h / (2 * Math.tan(pi / 10))
    const vert = (height * focal) / area.h
    const distance = Math.max(
      (size.w * focal) / area.w + depth,
      0.5 * (vert + Math.sqrt(vert * vert + 4 * depth * depth)),
    )
    const shift = height * focal * 0.25 * (1 / (distance - depth) - 1 / (distance + depth))
    const lift = tilt ? size.h * 0.5 * Math.sin(tilt) + 0.13 : 0
    this.deck.rotation.x = tilt
    this.deck.position.y = lift
    this.deck.updateMatrixWorld()
    const center = lift + (menu ? 0.235 : 0.173)
    cam.fov = 36
    cam.position.set(0, center + distance * Math.sin(pitch), distance * Math.cos(pitch))
    cam.lookAt(0, center, 0)
    cam.setViewOffset(f.w, f.h, f.w * 0.5 - area.x, f.h * 0.5 - area.y + shift, f.w, f.h)
    cam.updateMatrixWorld()
    this.left.position.x = -size.w / 2 - 1.149
    this.right.position.x = size.w / 2 + 0.998
    this.back.position.z = tilt ? -2.01 : -size.h / 2 - 0.58
    for (const [i, o] of this.lights.entries())
      o.intensity = f.reduced
        ? 3.4
        : 3.47 + Math.sin(f.time * 0.007 + i) * 0.22 + Math.cos(f.time * 0.011) * 0.149
    for (const { s, palm, arm, elbow } of this.hands) {
      const tall = !menu && f.h > 1.68 * f.w && f.h > 570
      const p = palm.position
        .set(s * (f.w < f.h ? 0.788 : 0.849), tall ? -0.714 : f.w < f.h ? -0.835 : -0.964, 0.5)
        .unproject(cam)
        .sub(cam.position)
      p.multiplyScalar((0.109 - cam.position.y) / p.y).add(cam.position)
      const scale = Math.min(5.3, Math.max(2.25, p.distanceTo(cam.position) * 0.48))
      const last = f.event.data.last
      const tapping = last && last.i === f.me && !f.reduced && last.move >= 0
      const reach = tapping ? Math.max(0, 1 - (f.time - last.at) / 460) : 0
      if (s > 0) {
        p.z -= reach * 0.38
        p.x -= reach * 0.31
        p.y += reach * 0.21
      }
      palm.scale.setScalar(scale)
      palm.rotation.set(-1.52, s * 0.265, 0, 'YXZ')
      elbow.copy(p)
      elbow.z += 1.65
      elbow.x += s * 0.46
      arm(elbow, p, scale)
    }
  }

  backdrop() {
    cabinet(this.kit, this.scene)
  }

  point(x: number, z: number, y = 0.19) {
    const p = new T.Vector3(x, y, z).applyMatrix4(this.deck.matrixWorld).project(this.camera)
    return { x: (p.x + 1) * this.frame!.w * 0.5, y: (1 - p.y) * this.frame!.h * 0.5 }
  }

  spot(k: number, x: number, z: number, w: number, h: number, y = 0.19): Spot {
    const p = this.point(x, z, y)
    return {
      k,
      ...p,
      w: 2 * (this.point(x + w * 0.5, z, y).x - p.x),
      h: this.point(x, z + h * 0.5, y).y - this.point(x, z - h * 0.5, y).y,
    }
  }

  print(root: T.Object3D, w: number, h: number, y: number, draw: Painter, res = 512) {
    const tex = this.kit.paint(res, Math.round((res * h) / w), draw)
    const face = this.kit.mesh(
      root,
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
    )
    face.rotation.x = -pi / 2
    face.position.y = y
    return face
  }

  seal(root: T.Object3D, i: number, r: number, y: number) {
    return this.kit.decal(
      root,
      this.kit.paint(96, 96, (c) => stamp(c, i, 48, 48, 40)),
      r,
      y,
    )
  }

  base(w: number, h: number, paint: Painter) {
    const g = group(this.deck)
    box(g, darkWood, 0, 0.078, 0, w, 0.156, h)
    box(g, brass, 0, 0.159, 0, w - 0.052, 0.048, h - 0.052)
    box(g, wood, 0, 0.19, 0, w - 0.104, 0.039, h - 0.104)
    box(g, ink, 0, 0.21, 0, w - 0.293, 0.023, h - 0.293)
    for (const s of [-1, 1])
      for (const v of [-1, 1]) {
        const x = s * (w * 0.5 - 0.119),
          z = v * (h * 0.5 - 0.119)
        tube(g, brass, x, 0.217, z, 0.098, 0.038)
        tube(g, darkWood, x, 0.241, z, 0.062, 0.019)
        box(g, brass, x, 0.251, z, 0.084, 0.013, 0.017).rotation.y = 0.6
      }
    this.kit.pack(g)
    this.print(this.deck, w - 0.349, h - 0.349, 0.226, paint, 768)
    this.shadow(this.deck, w, h)
  }

  shadow(root: T.Group, w: number, h: number) {
    const pad = 0.7
    const wide = w + pad,
      tall = h + pad
    const layer = this.print(
      root,
      wide,
      tall,
      0.009,
      (c) => {
        const cut = ((pad * 0.5) / wide) * c.canvas.width
        c.fillStyle = '#180d12'
        c.shadowColor = '#1d121a'
        c.shadowBlur = 12
        c.shadowOffsetY = 5
        c.fillRect(cut, cut, c.canvas.width - 2 * cut, c.canvas.height - 2 * cut)
      },
      384,
    )
    layer.material.opacity = 0.61
  }

  render(f: Frame) {
    f.gl.setViewport(0, 0, f.w, f.h)
    f.gl.render(this.scene, this.camera)
  }
  dispose() {
    this.kit.dispose()
    this.scene.clear()
  }
}
