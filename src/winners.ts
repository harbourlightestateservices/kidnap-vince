import * as T from 'three'
import { ball, box, gold, group, ink, line, shade, softMask, tube } from './art'
import type { Stage } from './stage'
import { part } from './street-people'
import { podiumCamera, podiumPlaces } from './podium'
import { finishPrograms } from './program-cache'

const level = [0.74, 0.48, 0.31],
  colour = [0xffbf3f, 0xa7cfeb, 0xff8961]
const random = (n: number) => {
  const k = Math.sin(n * 169.31 + 3.32) * 1839.262
  return k - Math.floor(k)
}
const bright = new T.MeshBasicMaterial({ vertexColors: true })
const spun = new T.Object3D()
function number(rank: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const g = canvas.getContext('2d')!
  g.fillStyle = '#0b2337'
  g.font = '900 110px "Barlow Condensed",sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(String(rank + 1), 64, 58, 113)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  return new T.Mesh(
    new T.PlaneGeometry(0.262, 0.262),
    new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
  )
}
// The water, ferry lights and reflections form separate depth layers so the
// viewpoint can move with the winner. All stationary pieces share batches.
function harbour(root: T.Group) {
  const gradient = new T.PlaneGeometry(104, 48, 1, 5)
  const palette = [0x0c163c, 0x13355b, 0x633664, 0xf28a74, 0xffb074, 0x4f3861]
  const colors = palette.flatMap((h) => {
    const a = new T.Color(h).toArray()
    return [...a, ...a]
  })
  gradient.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const sky = new T.Mesh(gradient, bright)
  sky.position.set(0, 14, -24)
  root.add(sky)
  part(
    root,
    'harbour skyline',
    (g) => {
      for (let j = 0; j < 2; j++)
        for (let k = 0; k < 54; k++) {
          const x = (k - 26.5) * 1.08 + j * 0.47,
            z = -19 + j * 7 + random(k + 22) * 1.1
          const height = 1.25 + random(k * 24 + j * 3) * (j ? 2.7 : 5.8)
          const c = j ? [0x152540, 0x14203d, 0x1c334a][k % 3] : 0x483752
          box(g, c, x, height * 0.5 - 0.6, z, 1.063, height, 0.7)
          if (k % 4 === 0) box(g, c, x + 0.18, height - 0.45, z, 0.37, 0.35, 0.39)
          for (let t = 0; t < Math.floor(height / 0.39) - 2; t++)
            for (const d of [-0.31, 0, 0.31]) {
              if (random(k * 111 + t * 12 + d) < 0.61) continue
              box(
                g,
                (k + t) % 4 ? 0xf4af60 : 0x8ccaca,
                x + d,
                t * 0.39 + 0.03,
                z + 0.362,
                0.121,
                0.157,
                0.022,
              )
            }
        }
      box(g, 0x1a405b, 0, -0.53, -10, 80, 0.1, 34)
      for (let k = 1; k <= 200; k++) {
        const x = (random(k * 24) - 0.5) * 21
        box(
          g,
          [0xf09862, 0x369998, 0xf6d791, 0x285a74][k % 4],
          x,
          -0.463,
          -2 - random(k * 18) * 9,
          0.05 + 0.45 * random(k),
          0.02,
          0.05,
        )
      }
      const wheel = group(g, 4.85, 2.7, -9.1)
      const point = (n: number, r: number) => [
        r * Math.sin((n * Math.PI) / 18),
        r * Math.cos((n * Math.PI) / 18),
        0,
      ]
      for (let k = 0; k < 36; k++) {
        const p = point(k, 2.47)
        line(wheel, 0x533f5a, p, point(k + 1, 2.47), 0.037)
        line(wheel, 0xffaf5c, point(k, 2.22), point(k + 1, 2.22), 0.018)
        if (k % 2 === 0) {
          line(wheel, 0xa4828e, [0, 0, 0], p, 0.026)
          box(wheel, 0x12203b, p[0], p[1] - 0.15, 0, 0.33, 0.27, 0.24)
          box(wheel, k % 4 ? 0xffedaf : 0x59fff2, p[0], p[1] - 0.12, 0.125, 0.225, 0.11, 0.025)
        }
      }
      for (const d of [-1, 1]) line(wheel, 0x1a203e, [0, 0, 0.06], [d * 1.25, -3.25, 0.06], 0.108)
      ball(wheel, 0xffbc45, 0, 0, 0.16, 0.22)
      ball(g, 0xffe7b9, -5.9, 5.32, -13.8, 1.08)
    },
    bright,
  )
}
function deck(root: T.Group) {
  const lead = (i: number) => [i * 0.413, 3.65 + Math.pow(i / 8, 2) * 0.73, -2.48]
  const bulbs = Array.from({ length: 45 }, (_, j) => {
    const a = lead(j - 22)
    return [a[0], a[1] - 0.157, a[2] + 0.055]
  })
  part(root, 'harbour floor', (g) => {
    for (let i = 0; i < 31; i++) {
      box(g, i % 2 ? 0x273a50 : 0x26374a, 0, -0.105, 1.84 - i * 0.19, 12, 0.2, 0.183)
    }
    for (const d of [-1, 1]) {
      for (let j = 1; j < 6; j++) {
        const x = d * (1.85 + j * 0.86)
        box(g, ink, x, 0.51, -3.55, 0.097, 1.08, 0.097)
        tube(g, gold, x, 1.09, -3.55, 0.087, 0.092)
      }
      tube(g, ink, d * 3.42, 2.27, -2.55, 0.055, 4.56)
      for (let i = 1; i < 4; i++) tube(g, gold, d * 3.42, 4.31 + i * 0.11, -2.55, 0.075, 0.065)
    }
    for (const h of [0.17, 0.89, 1.03]) box(g, 0x263550, 0, h, -3.55, 14, 0.074, 0.067)
  })
  part(
    root,
    'harbour lights',
    (g) => {
      for (let i = -22; i <= 22; i++) {
        const a = lead(i)
        if (i < 22) line(g, 0x302643, a, lead(i + 1), 0.024)
        tube(g, 0x85512d, a[0], a[1] - 0.069, a[2], 0.037, 0.144)
        ball(g, 0xfff0ac, a[0], a[1] - 0.156, a[2], 0.07, 0.093, 0.07)
      }
      for (const d of [-1, 1])
        for (let i = 0; i < 12; i++) {
          const x = d * (1.778 + i * 0.208)
          box(g, i % 2 ? 0xffd68c : 0x83efda, x, 0.015, -2.45, 0.143, 0.035, 0.045)
        }
    },
    bright,
  )
  const glow = new T.InstancedMesh(
    new T.PlaneGeometry(0.632, 0.632),
    new T.MeshBasicMaterial({
      map: softMask(),
      color: 0xffcf80,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
      blending: T.AdditiveBlending,
    }),
    bulbs.length,
  )
  bulbs.forEach(([x, y, z], i) => glow.setMatrixAt(i, new T.Matrix4().makeTranslation(x, y, z)))
  root.add(glow)
}
function step(root: T.Group, rank: number) {
  const pedestal = group(root, [0, -1.31, 1.31][rank], 0, rank === 0 ? 0.07 : 0)
  const height = level[rank],
    color = colour[rank]
  part(pedestal, 'podium ' + rank, (g) => {
    box(g, 0x0f263a, 0, height / 2, 0, 1.302, height, 1.04)
    box(g, 0x21475a, 0, height * 0.5, 0.522, 1.21, height * 0.785, 0.018)
    box(g, color, 0, height - 0.036, 0, 1.307, 0.072, 1.071)
    box(g, color, 0, 0.035, 0.539, 1.299, 0.027, 0.015)
    for (const d of [-1, 1]) {
      for (let j = 0; j < 3; j++)
        box(
          g,
          color,
          d * (0.257 + j * 0.1),
          height * 0.51,
          0.543,
          0.051,
          0.092 + j * 0.034,
          0.023,
        ).rotation.z = d * -0.27
    }
    const r = rank === 2 ? 0.144 : rank === 1 ? 0.185 : 0.226
    const coin = tube(g, 0x102338, 0, height * 0.5, 0.554, r + 0.024, 0.046)
    coin.rotation.x = Math.PI / 2
    const medal = tube(g, color, 0, height * 0.5, 0.576, r, 0.047)
    medal.rotation.x = Math.PI / 2
  })
  const digit = number(rank)
  digit.position.set(0, height * 0.5, 0.603)
  pedestal.add(digit)
  shade(pedestal, 0, 0, 0.434, 0.281, height + 0.01)
  return pedestal
}
export class Winners {
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(36, 1, 0.04, 85)
  private pedestals: T.Group[] = []
  private pieces: T.InstancedMesh
  private anchors: T.Group[] = []
  private bounds?: { width: number; height: number; edge: number; bottom: boolean; key: string }
  constructor() {
    const g = group(this.scene)
    this.scene.background = new T.Color(0x283151)
    this.scene.add(new T.HemisphereLight(0xfff5ea, 0xd7beff, 1.93))
    const key = new T.DirectionalLight(0xffe1b6, 2.32)
    key.position.set(-4, 5, 4)
    const rim = new T.DirectionalLight(0x7ef6ff, 2.27)
    rim.position.set(1, 2, -4)
    this.scene.add(key, rim)
    harbour(g)
    deck(g)
    for (let k = 0; k < 3; k++) {
      const base = step(g, k)
      this.pedestals.push(base)
      this.anchors.push(group(base, 0, level[k], 0))
    }
    this.pieces = new T.InstancedMesh(
      new T.PlaneGeometry(0.037, 0.083),
      new T.MeshBasicMaterial({ side: T.DoubleSide }),
      136,
    )
    for (let k = 0; k < this.pieces.count; k++)
      this.pieces.setColorAt(k, new T.Color([0xffca43, 0xf37858, 0x69dfcb, 0xfff3cd][k % 4]))
    this.pieces.frustumCulled = false
    this.scene.add(this.pieces)
  }
  // Compile the harbour and one representative outfit while the crew walks
  // in. Passing a target scene leaves the actual player in the street.
  async prepare(stage: Stage) {
    const { gl } = stage
    const prior = new Set(gl.info.programs || [])
    await Promise.all([
      gl.compileAsync(this.scene, this.camera),
      gl.compileAsync(stage.actors[0].root, this.camera, this.scene),
    ])
    finishPrograms(prior, () => stage.available && !document.hidden ? gl.info.programs || [] : [])
  }
  private confetti(t: number, low: boolean, reduced: boolean) {
    this.pieces.visible = !reduced
    if (reduced) return
    this.pieces.count = low ? 74 : 136
    for (let i = 0; i < this.pieces.count; i++) {
      const q = t - 0.28 - random(138 + i) * 0.71
      const side = i % 2 ? 1 : -1
      const impulse = 3.8 + 1.84 * random(i * 39 + 20)
      const y = q < 0 ? -2 : 0.5 + impulse * (1 - Math.exp(-q * 2.4)) - q * 1.56 + 0.09 * Math.cos(i + q * 4)
      const x =
        side * (2.46 - (1.6 + 3.22 * random(i + 1)) * (1 - Math.exp(-q * 0.94))) + 0.23 * Math.cos(5 * q + i)
      spun.position.set(x, y, random(i * 77) * 2.36 - 1.74)
      spun.rotation.set(i + t * 3, ((i % 6) - 3) * q * 2.39, Math.sin(t + i) * 2.13)
      spun.updateMatrix()
      this.pieces.setMatrixAt(i, spun.matrix)
    }
    this.pieces.instanceMatrix.needsUpdate = true
  }
  draw(stage: Stage) {
    const s = stage.s!,
      w = s.world!,
      now = stage.time()
    const age = Math.max(0, (now - w.since) / 1000)
    const winners = podiumPlaces(s)
    const key = w.since + '/' + winners.join()
    if (
      !this.bounds ||
      this.bounds.key !== key ||
      this.bounds.width !== innerWidth ||
      this.bounds.height !== innerHeight
    ) {
      const rect = document.getElementById('scores')?.getBoundingClientRect()
      const bottom = innerWidth < innerHeight
      const edge = (bottom ? rect?.top : rect?.left) || (bottom ? innerHeight : innerWidth) * 0.52
      this.bounds = { width: innerWidth, height: innerHeight, edge: Math.max(edge, 1), bottom, key }
    }
    podiumCamera(this.camera, innerWidth, innerHeight, this.bounds, age, winners.length, stage.reduced)
    this.confetti(age, stage.economy, stage.reduced)
    this.pedestals.forEach((step, k) => (step.visible = k < winners.length))
    try {
      for (const [rank, i] of winners.entries()) {
        const actor = stage.actors[i],
          p = s.players[i]
        const root = actor.root
        this.anchors[rank].add(root)
        root.position.set(0, 0, 0)
        root.rotation.set(0, rank === 1 ? 0.28 : rank === 2 ? -0.28 : 0, 0)
        root.scale.setScalar(1)
        root.visible = true
        actor.fit(p.gear, s.outfit, p.style)
        actor.animate(stage.reduced ? 0 : age + i * 0.14, 'idle')
        actor.celebrate?.(age, rank, stage.reduced)
      }
      stage.gl.render(this.scene, this.camera)
    } finally {
      // Give actors back to Stage even on a context loss during the shot.
      for (const i of winners) stage.scene.add(stage.actors[i].root)
    }
  }
}
