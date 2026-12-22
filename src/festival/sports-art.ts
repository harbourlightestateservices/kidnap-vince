import * as T from 'three'
import { staticMesh } from './static-mesh'
import { box, ball, line, group, ring, tube } from '../art'
import type { SportsState } from '../../shared/festival/sports'
import type { ViewFrame, GameView } from './view'
import { skinColors, swatches } from '../stylist-colors'
import { decodeStyle } from '../../shared/style'
import { colors } from '../../shared/data'
import { intox } from '../../shared/buzz'

export type Frame = ViewFrame<SportsState>
export type Activity = Omit<GameView<SportsState>, 'how'>
export const ink = 0x102437,
  navy = 0x214259,
  ice = 0xadced4,
  white = 0xfff6dd,
  metal = 0x8ca9b8,
  orange = 0xf56c2a,
  coral = 0xe94c3b,
  gold = 0xffc334,
  teal = 0x148d87,
  mint = 0x38e7b0
export const pi = Math.PI,
  tau = 2 * pi
export const { smoothstep: ease, lerp: mix } = T.MathUtils

// Batch each static part separately. Only dispose its private merged geometry
// and explicit textures. Primitive sources belong to the city renderer.
export function own<TMesh extends T.Mesh>(mesh: TMesh) {
  mesh.userData.sportsMesh = true
  return mesh
}
export function pack(g: T.Group) {
  staticMesh(g)
  if (g.children[0] instanceof T.Mesh) own(g.children[0])
  return g
}
function clear(obj: T.Object3D) {
  obj.traverse((m) => {
    if (!(m instanceof T.Mesh && m.userData.sportsMesh)) return
    m.geometry.dispose()
    m.material.map?.dispose()
    m.material.dispose()
  })
  obj.removeFromParent()
  obj.clear()
}
export function card(
  o: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  res = 512,
  transparent = false,
) {
  const cv = document.createElement('canvas')
  cv.width = res
  cv.height = Math.max(48, Math.round((res * h) / w))
  paint(cv.getContext('2d')!, cv.width, cv.height)
  const tex = new T.CanvasTexture(cv)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 2
  const plane = own(
    new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: tex, transparent, depthWrite: !transparent }),
    ),
  )
  plane.position.set(x, y, z)
  o.add(plane)
  return plane
}
export function sign(
  o: T.Object3D,
  text: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  fill: string,
  bg?: string,
) {
  return card(
    o,
    x,
    y,
    z,
    w,
    h,
    (c, cw, ch) => {
      if (bg) {
        c.fillStyle = bg
        c.fillRect(0, 0, cw, ch)
      }
      c.fillStyle = fill
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = '900 ' + Math.round(ch * 0.98) + 'px "Barlow Condensed", sans-serif'
      c.fillText(text, cw / 2, ch * 0.479, cw * 0.935)
    },
    512,
    !bg,
  )
}
export function sky(o: T.Scene, colors: string[], sunX: number, sunY: number) {
  const cv = document.createElement('canvas')
  cv.width = 8
  cv.height = 256
  const c = cv.getContext('2d')!,
    fade = c.createLinearGradient(0, 0, 0, cv.height)
  for (const [j, col] of colors.entries()) fade.addColorStop(j / (colors.length - 1), col)
  c.fillStyle = fade
  c.fillRect(0, 0, cv.width, cv.height)
  const tex = new T.CanvasTexture(cv)
  tex.colorSpace = T.SRGBColorSpace
  const sphere = own(
    new T.Mesh(
      new T.SphereGeometry(152, 36, 48),
      new T.MeshBasicMaterial({ map: tex, side: T.BackSide, fog: false, depthWrite: false }),
    ),
  )
  const uv = sphere.geometry.attributes.uv
  for (let j = 0; j < uv.count; j++) uv.setY(j, Math.max(0, Math.min(1, (uv.getY(j) - 0.465) * 3.65)))
  sphere.renderOrder = -8
  const sun = own(
    new T.Mesh(new T.SphereGeometry(6.7, 40, 22), new T.MeshBasicMaterial({ color: 0xffefae, fog: false })),
  )
  sun.position.set(sunX, sunY, -103)
  o.add(sphere, sun)
}
export class Arena {
  impairment(f: ViewFrame<unknown>) {
    const person = f.s.world?.people?.[this.index]
    return person ? intox(person) : 0
  }
  readonly scene = new T.Scene()
  readonly cam = new T.PerspectiveCamera(58, 1, 0.015, 226)
  readonly index: number
  private pos = new T.Vector3()
  readonly skin: number
  readonly shirt: number
  readonly shoes: number
  readonly pants: number
  constructor(f: ViewFrame<unknown>, index: number, inside = false) {
    this.index = index
    const style = decodeStyle(f.s.players[index]?.style)
    this.skin = skinColors[style.skin] || 0xd48b61
    this.shirt = swatches.shirt[style.shirt] || parseInt(colors[index]?.slice(1) || 'ffb329', 16)
    this.shoes = swatches.shoes[style.shoes] || teal
    this.pants = swatches.pants[style.pants] || navy
    this.scene.background = new T.Color(inside ? 0x163546 : 0x60acce)
    const sun = new T.DirectionalLight(inside ? 0xffedcb : 0xffceb3, inside ? 2.15 : 2.48)
    sun.position.set(-4, 7, 2)
    const rim = new T.DirectionalLight(inside ? 0x9adaff : 0xbcc8ff, 1.88)
    rim.position.set(3, 3, -5)
    this.scene.add(sun, rim, new T.HemisphereLight(0xf1fcff, inside ? 0xc4ac98 : 0xffc599, 1.63))
    this.cam.rotation.order = 'YXZ'
    this.scene.add(this.cam)
  }
  project(obj: T.Object3D, f: ViewFrame<unknown>, y = 0, z = 0) {
    obj.localToWorld(this.pos.set(0, y, z))
    const p = this.pos.project(this.cam)
    return { x: (p.x + 1) * f.w * 0.5, y: (1 - p.y) * f.h * 0.5, z: p.z }
  }
  projection(f: ViewFrame<unknown>, fov: number) {
    this.cam.aspect = f.w / f.h
    this.cam.fov = fov
    this.cam.updateProjectionMatrix()
  }
  render(f: ViewFrame<unknown>) {
    f.gl.setViewport(0, 0, f.w, f.h)
    f.gl.render(this.scene, this.cam)
  }
  dispose() {
    clear(this.scene)
  }
}

// +Y points along the forearm toward the knuckles. The palm faces -Z.
export function hand(
  parent: T.Object3D,
  side: number,
  skin: number,
  style: 'open' | 'cup' | 'grip' = 'open',
) {
  const root = group(parent)
  const bent = style !== 'open'
  const clench = style === 'grip'
  const palm = group(root)
  const pad = clench ? ink : skin
  ball(palm, pad, 0, 0.046, 0, 0.05, 0.064, 0.027)
  box(palm, pad, 0, 0.052, 0, 0.085, 0.076, 0.047, 1)
  ball(palm, skin, -side * 0.032, 0.032, -0.014, 0.029, 0.042, 0.022)
  for (let i = 0; i < 4; i++) {
    const x = side * (i - 1.5) * 0.0215,
      len = [0.035, 0.04, 0.037, 0.029][i],
      r = 0.012 - i * 0.00062
    const end = x + side * (i - 1.45) * (clench ? 0.001 : 0.004)
    const tip = end + side * (i - 1.2) * (clench ? 0.001 : 0.003)
    const knuckle = 0.09 + len
    const first = clench ? 0 : bent ? -0.012 : 0
    const last = clench ? -0.047 : bent ? -0.037 : -0.011
    const top = knuckle + (clench ? 0 : len * 0.98)
    line(palm, skin, [x, 0.078, 0.002], [end, knuckle, first], r)
    ball(palm, skin, end, knuckle, first, r)
    line(palm, skin, [end, knuckle, first], [tip, top, last], r * 0.92)
    ball(palm, skin, tip, top, last, r * 0.92)
    if (clench) {
      line(palm, skin, [tip, top, last], [tip, top - 0.03, last - 0.008], r * 0.865)
      ball(palm, skin, tip, top - 0.03, last - 0.008, r * 0.865)
    }
  }
  const tx = -side * (bent ? 0.066 : 0.085),
    ty = clench ? 0.094 : 0.076,
    tz = bent ? -0.056 : -0.016
  line(palm, skin, [-side * 0.044, 0.053, -0.013], [tx, ty, tz], 0.015)
  ball(palm, skin, tx, ty, tz, 0.015)
  if (clench) {
    box(palm, navy, 0, 0.05, 0.025, 0.069, 0.055, 0.012, 1)
    box(palm, gold, 0, 0.05, 0.032, 0.046, 0.008, 0.003)
  }
  pack(palm)
  return root
}
export function forearm(parent: T.Object3D, skin: number, cloth: number) {
  const root = group(parent)
  tube(root, skin, 0, -0.39, 0, 0.056, 0.79, 0.68)
  tube(root, cloth, 0, -0.843, 0, 0.063, 0.398, 1.12)
  tube(root, white, 0, -0.082, 0, 0.044, 0.076)
  tube(root, cloth, 0, -0.082, 0, 0.045, 0.043)
  pack(root)
  const axis = new T.Vector3(0, 1, 0),
    dir = new T.Vector3()
  return (elbow: T.Vector3, wrist: T.Vector3, scale = 1) => {
    root.position.copy(wrist)
    dir.subVectors(wrist, elbow)
    root.scale.set(scale, dir.length(), scale)
    root.quaternion.setFromUnitVectors(axis, dir.normalize())
  }
}
export function wheel(o: T.Object3D, c: number, x: number, y: number, z: number, r: number, len: number) {
  const axle = tube(o, c, x, y, z, r, len)
  axle.rotation.z = pi * 0.5
  return axle
}
