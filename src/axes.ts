import * as T from 'three'
import { axeCount, axePreview, axeViewOffset, boardHeight, targetZ, throwZ } from '../shared/activities'
import { clamp, pi, type Driver } from '../shared/sim'
import { box, ball, group, tube, ring, batch } from './art'

let woodenFace: T.MeshBasicMaterial | undefined
const faceGeometry = new T.CircleGeometry(1.04, 96)

// Match the five server radii. Numbers at both ends stay legible if a stuck
// handle covers the bottom half. The six lanes share one texture.
export function scoringFace(target: T.Group) {
  if (typeof document === 'undefined') return
  if (!woodenFace) {
    const cv = document.createElement('canvas')
    cv.width = cv.height = 640
    const c = cv.getContext('2d')!
    c.translate(320, 320)
    const palette = ['#d74136', '#fff1cd', '#1d526e', '#f6dca6', '#844629']
    for (let k = 4; k >= 0; k--) {
      c.fillStyle = palette[k]
      c.beginPath()
      c.arc(0, 0, 64 * (k + 1), 0, 2 * pi)
      c.fill()
      c.strokeStyle = '#371a1c7a'
      c.lineWidth = 4
      c.stroke()
    }
    for (let i = -300; i <= 300; i += 6) {
      c.beginPath()
      c.moveTo(i, -320)
      c.bezierCurveTo(i + Math.sin(i) * 18, -100, i + Math.sin(i * 0.73) * 25, 120, i, 320)
      c.strokeStyle = i % 18 ? '#eea66229' : '#7d382336'
      c.lineWidth = i % 12 ? 2 : 1
      c.stroke()
    }
    for (let i = -2; i <= 2; i++) {
      c.fillStyle = '#451b1a44'
      c.fillRect(i * 128 + 62, -320, 3, 640)
    }
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '900 49px "Barlow Condensed", sans-serif'
    for (let k = 1; k < 5; k++) {
      c.fillStyle = k % 2 ? '#173444' : '#fff6dd'
      for (const sign of [-1, 1]) c.fillText(String(10 - 2 * k), 0, sign * (k + 0.51) * 64)
    }
    c.strokeStyle = '#fff6db'
    c.lineWidth = 4
    c.beginPath()
    c.arc(0, 0, 47, 0, 2 * pi)
    c.stroke()
    c.beginPath()
    for (let k = 0; k < 10; k++) {
      const angle = (k * pi) / 5 - pi / 2,
        r = k % 2 ? 15 : 34
      c.lineTo(r * Math.cos(angle), r * Math.sin(angle))
    }
    c.fillStyle = '#ffeeb6'
    c.fill()
    for (const sign of [-1, 1]) {
      c.fillStyle = '#522924'
      c.beginPath()
      c.arc(sign * 297, 0, 9, 0, 2 * pi)
      c.fill()
      c.fillStyle = '#edb375'
      c.beginPath()
      c.arc(sign * 297, 0, 6, 0, 2 * pi)
      c.fill()
    }
    const tex = new T.CanvasTexture(cv)
    tex.colorSpace = T.SRGBColorSpace
    woodenFace = new T.MeshBasicMaterial({ map: tex })
  }
  const face = new T.Mesh(faceGeometry, woodenFace)
  face.rotation.y = pi
  face.position.z = -0.001
  target.add(face)
}

let steel: T.ExtrudeGeometry | undefined
const bladeMaterial = new T.MeshStandardMaterial({ color: 0x647686, roughness: 0.48, metalness: 0.23 })
export function axeModel(a: T.Group) {
  box(a, 0xa96232, 0, 0, 0, 0.039, 0.59, 0.043)
  box(a, 0x733b24, 0.017, -0.02, 0, 0.009, 0.43, 0.026)
  for (let n = 0; n < 9; n++) tube(a, n % 2 ? 0x3e2933 : 0x6d3940, 0, -0.265 + n * 0.019, 0, 0.031, 0.02)
  for (const y of [-0.284, -0.104, 0.165]) tube(a, 0xe4ae57, 0, y, 0, 0.032, 0.016)
  if (!steel) {
    const shape = new T.Shape()
    shape.moveTo(-0.074, 0.194)
    shape.lineTo(-0.074, 0.282)
    shape.lineTo(0.031, 0.282)
    shape.lineTo(0.114, 0.329)
    shape.lineTo(0.114, 0.153)
    shape.lineTo(0.054, 0.19)
    shape.closePath()
    steel = new T.ExtrudeGeometry(shape, {
      depth: 0.056,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelThickness: 0.005,
      bevelSize: 0.004,
    })
  }
  const head = new T.Mesh(steel, bladeMaterial)
  head.position.z = -0.028
  a.add(head)
  box(a, 0xf3eee0, 0.117, 0.241, 0, 0.012, 0.178, 0.065)
  for (const side of [-1, 1]) {
    ball(a, 0xf2bd67, -0.026, 0.239, side * 0.034, 0.013, 0.013, 0.005)
    box(a, 0x344455, 0.053, 0.241, side * 0.034, 0.019, 0.105, 0.005)
  }
  tube(a, 0xe69f4a, 0, 0.288, 0, 0.027, 0.021)
}

let blade: T.Group | undefined

// Put the cutting edge at the pivot. A thrown axe and the one in the board
// are the same object, attached to the moving target in its local space.
export function showAxes(target: T.Group, p: Driver, seconds: number) {
  const shots = p.throws || []
  const axes: T.Group[] = (target.userData.axes ??= [])
  target.position.y = seconds < 0 ? 1.65 : boardHeight(p, seconds)
  for (let j = 0; j < Math.max(shots.length, axes.length); j++) {
    if (!axes[j]) {
      if (!blade) {
        blade = new T.Group()
        axeModel(group(blade, -0.123, -0.241, 0))
        batch(blade)
      }
      axes[j] = blade.clone()
      target.add(axes[j])
    }
    const a = axes[j],
      shot = shots[j]
    const after = shot ? seconds - shot.landing : 0
    const dropped = shot && after >= 0 && !shot.points
    const fallingY = shot ? shot.height - after * (0.94 + 4.9 * after) : 0
    a.visible = !!shot && seconds >= 0 && (!dropped || (after < 0.86 && fallingY > 0.26))
    if (!a.visible) continue
    if (dropped) {
      // A miss bounces off the backstop, then drops in world space.
      // It cannot move with the next target or turn into a planted blade.
      a.position.set(shot.dx, fallingY - target.position.y, -0.75 * after)
      a.rotation.set(-5.1 * after, -pi / 2, (shot.dx < 0 ? -1 : 1) * after, 'ZXY')
      continue
    }
    const f = clamp(1 + after / shot.flight, 0, 1)
    a.rotation.set(2 * pi * f, -pi / 2, ((j % 3) - 1) * 0.17 * f, 'ZXY')
    if (f === 1) {
      a.position.set(shot.dx, shot.dy, 0.004)
    } else {
      const height = 1.68 + (shot.height - 1.68) * f + 4.9 * shot.flight ** 2 * f * (1 - f)
      const start = shot.startX ?? 0
      a.position.set(
        start + (shot.dx - start) * f,
        height - target.position.y,
        ((shot.startZ ?? throwZ) - targetZ) * (1 - f),
      )
    }
  }
}
// This local sight follows the same release angle as the server. The small
// amber ring leads the moving centre, the dot shows the exact cutting edge.
export class AxeGuide {
  root = new T.Group()
  dot = new T.Group()
  lead = new T.Group()
  private mint = new T.MeshBasicMaterial({
    color: 0x5affda,
    depthTest: false,
    depthWrite: false,
    transparent: true,
  })
  private future = new T.MeshBasicMaterial({
    color: 0xffcf42,
    depthTest: false,
    depthWrite: false,
    transparent: true,
  })
  private shadow = new T.MeshBasicMaterial({
    color: 0x132439,
    depthTest: false,
    depthWrite: false,
    transparent: true,
  })
  private path = new T.InstancedMesh(new T.SphereGeometry(1, 7, 4), this.mint, 10)
  private tx = new T.Matrix4()
  constructor(scene: T.Scene) {
    scene.add(this.root)
    this.root.add(this.dot, this.lead, this.path)
    this.path.frustumCulled = false
    this.path.renderOrder = 10
    const layer = (obj: T.Mesh, material: T.MeshBasicMaterial, order: number) => {
      obj.material = material
      obj.renderOrder = order
    }
    for (const [g, r, material] of [
      [this.dot, 0.115, this.mint],
      [this.lead, 0.207, this.future],
    ] as const) {
      layer(ring(g, 0, 0, 0, 0, r, 0.033), this.shadow, 11)
      layer(ring(g, 0, 0, 0, 0, r, 0.015), material, 12)
    }
    layer(ball(this.dot, 0, 0, 0, 0, 0.045), this.shadow, 13)
    layer(ball(this.dot, 0, 0, 0, 0, 0.032), this.mint, 14)
  }
  dispose() {
    this.root.removeFromParent()
    this.path.geometry.dispose()
    this.path.dispose()
    this.mint.dispose()
    this.future.dispose()
    this.shadow.dispose()
  }
  update(
    p: Driver,
    lane: number,
    seconds: number,
    now: number,
    camera: T.PerspectiveCamera,
    enabled: boolean,
  ) {
    const last = p.throws?.at(-1)
    const ready = now >= p.until && p.tries < axeCount
    const seen = last && seconds >= last.landing && seconds - last.landing < 0.54
    this.root.visible = enabled && (ready || !!seen) && seconds >= 0
    if (!this.root.visible) return
    const aim = {
      x: p.x,
      z: p.z,
      tries: p.tries,
      axeStep: p.axeStep,
      yaw: -camera.rotation.y,
      pitch: camera.rotation.x + axeViewOffset,
    }
    const shot = ready ? axePreview(aim, lane, seconds) : last!
    const { dx, dy, height, points, flight } = shot
    this.root.visible = Math.abs(dx) < 2.12
    if (!this.root.visible) return
    this.mint.color.setHex(points ? (Math.hypot(dx, dy) < 0.208 ? 0x86ff76 : 0x55ffdc) : 0xff7157)
    this.dot.position.set(
      lane + dx,
      ready || !points ? height : boardHeight(p, seconds) + dy,
      targetZ - 0.018,
    )
    this.dot.scale.setScalar(ready ? 1 : 1 + 1.6 * (seconds - shot.landing))
    this.lead.visible = ready && p.tries >= 3
    this.lead.position.set(lane, height - dy, targetZ - 0.015)
    this.path.visible = ready
    if (!ready) return
    for (let i = 0; i < 10; i++) {
      const f = 0.15 + 0.078 * i
      const distance = (targetZ - p.z) * f
      const size = 0.0038 * distance
      this.tx.makeScale(size, size, size)
      this.tx.setPosition(
        p.x + (lane + dx - p.x) * f,
        1.68 + (height - 1.68) * f + 4.9 * flight ** 2 * f * (1 - f),
        p.z + distance,
      )
      this.path.setMatrixAt(i, this.tx)
    }
    this.path.instanceMatrix.needsUpdate = true
  }
}
