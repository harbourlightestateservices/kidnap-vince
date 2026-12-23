import { StreetSeason } from './street-season'
import {pierXs} from '../shared/blocks'
import {asset} from './assets'
import {crossDistance} from '../shared/blocks'
import * as T from 'three'
import { box, ball, line, group, tube, shade, ring, pools } from './art'
import { staticMesh } from './festival/static-mesh'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { pi } from '../shared/sim'
import { deckJoints, roadBlocks, roadZ, spans } from '../shared/road'
import { asphalt, streetFinish } from './ambience-surfaces'
export { asphalt }
export const cream = 0xe4ded0,
  metal = 0x28363c,
  glass = 0x344e60,
  curb = 0xc7bfb0,
  amber = 0xffbc23,
  red = 0xc94235
export function plate(
  parent: T.Object3D,
  text: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  yaw = 0,
  bg = '#143743',
  fg = '#fff1d4',
  pixels=768,
) {
  const cv = document.createElement('canvas')
  cv.width = pixels
  const height = Math.round((pixels * h) / w)
  const reverse = text.replace(/[→←]/g, arrow=>arrow==='→'?'←':'→')
  const directional = reverse!==text
  cv.height = height*(directional?2:1)
  const c = cv.getContext('2d')!
  c.fillStyle = bg
  c.fillRect(0, 0, pixels, cv.height)
  c.fillStyle = fg
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '900 ' + Math.floor(height * 0.72) + 'px "Barlow Condensed",Arial'
  c.fillText(text, pixels/2, height * 0.465, pixels*.96)
  if (directional) c.fillText(reverse,pixels/2,height*1.465,pixels*.96)
  const map = new T.CanvasTexture(cv)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  // Both directions of traffic approach these signs. Reverse the reading
  // axis on the back, sharing the same draw and (for names) the same ink.
  const geometry = new T.BufferGeometry(), right=w/2, top=h/2
  const front = directional ? .5 : 0, back = directional ? .5 : 1
  geometry.setAttribute('position',new T.Float32BufferAttribute([
    -right,top,0, right,top,0, -right,-top,0, right,-top,0,
    right,top,0, -right,top,0, right,-top,0, -right,-top,0,
  ],3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute([
    0,1, 1,1, 0,front, 1,front, 0,back, 1,back, 0,0, 1,0,
  ],2))
  geometry.setIndex([0,2,1,2,3,1,4,6,5,6,7,5])
  geometry.computeVertexNormals()
  const a = new T.Mesh(geometry,new T.MeshBasicMaterial({map}))
  parent.add(a)
  a.position.set(x, y, z)
  a.rotation.y = yaw
  return a
}
export function finish(g: T.Group, cast = true, palette?: StreetSeason) {
  staticMesh(g, palette?.paint)
  g.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.castShadow = cast
      o.receiveShadow = true
    }
  })
}
// The colour belongs to the paint, and the UV scale belongs to each road
// section. All of them sample the same deterministic grain.
let grain: T.CanvasTexture | undefined
const surfaces = new Map<number, T.MeshStandardMaterial>()
export const streetPaint = () => surfaces.values()
export function paving(g: T.Object3D, color: number, x: number, y: number, z: number, w: number, d: number) {
  if (!grain) {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const ctx = c.getContext('2d')!,
      im = ctx.createImageData(256, 256)
    let n = 11
    for (let i = 0; i < im.data.length; i += 4) {
      n = (Math.imul(n, 16807) + 13) >>> 0
      im.data[i] = im.data[i + 1] = im.data[i + 2] = 185 + (n % 70)
      im.data[i + 3] = 255
    }
    ctx.putImageData(im, 0, 0)
    const tex = new T.CanvasTexture(c)
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.anisotropy = 4
    grain = tex
  }
  if (!surfaces.has(color)) {
    const paint = new T.MeshStandardMaterial({ map: grain, color, roughness: .97 })
    if(color===asphalt)streetFinish(paint,false)
    surfaces.set(color,paint)
  }
  const geom = new T.PlaneGeometry(w, d),
    uv = geom.getAttribute('uv')
  for (let j = 0; j < 4; j++) uv.setXY(j, (uv.getX(j) * w) / 3, (uv.getY(j) * d) / 3)
  const a = new T.Mesh(geom, surfaces.get(color))
  a.rotation.x = -pi / 2
  a.position.set(x, y, z)
  a.receiveShadow = true
  g.add(a)
  return a
}
function shop(g: T.Group, signs: T.Group, x: number, z: number, yaw: number, k: number, w = 8) {
  const o = group(g, x, 0, z)
  o.rotation.y = yaw
  const colors = [0x963e32, 0x587376, 0xad8155, 0x486481, 0xb35c40, 0x9baba0],
    paint = colors[k % 6],
    h = 10 + (k % 3) * 2.65
  box(o, paint, 0, h / 2, -4, w, h, 8)
  for (let m = 0; m < 4; m++) {
    const a = w * ((m + 0.5) / 4 - 0.5)
    box(o, metal, a, 1.76, 0.047, w / 4 - 0.1, 3.11, 0.14)
    box(o, m === 2 ? 0x233846 : glass, a, 1.76, 0.127, w / 4 - 0.24, 2.78, 0.04)
    box(o, 0x637d89, a, 2.95, 0.16, w / 4 - 0.24, 0.38, 0.05)
    box(o, metal, a, 1.6, 0.16, 0.047, 2.71, 0.044)
    if (m !== 2) {
      const light = (m + k) % 3 === 1
      box(o, light ? 0x847d70 : 0x425967, a, 1.49, 0.167, w / 4 - 0.316, 1.941, 0.058)
      box(o, light ? 0xdcb580 : 0x73909e, a, 2.173, 0.201, w / 4 - 0.354, 0.139, 0.021)
      box(o, metal, a, 0.581, 0.242, w / 4 - 0.243, 0.337, 0.123)
      for (let i = -1; i <= 1; i++) {
        const h = 0.171 + ((k + m + i + 1) % 4) * 0.094
        box(o, [0x956747, 0x8b978b, 0x806154][i + 1], a + i * 0.401, 0.771 + h * 0.5, 0.209, 0.277, h, 0.078)
      }
      box(o, cream, a, 0.429, 0.271, w / 4 - 0.116, 0.083, 0.249)
    }
    if (m === 2) box(o, cream, a + 0.38, 1.25, 0.19, 0.042, 0.52, 0.058)
    for (let y = 5.65; y < h - 0.38; y += 2.71) {
      box(o, 0xdad7c5, a, y, 0.036, 1.32, 2.03, 0.129)
      box(o, 0x345062, a, y, 0.107, 1.17, 1.844, 0.034)
      box(o, 0x66818f, a, y + 0.41, 0.13, 1.09, 0.91, 0.021)
      box(o, cream, a, y - 0.96, 0.16, 1.48, 0.089, 0.23)
    }
  }
  for (let y of [3.3, 4.21, h]) box(o, cream, 0, y, 0.131, w + 0.01, 0.14, 0.403)
  box(o, metal, 0, 3.78, 0.13, w, 0.78, 0.2)
  if (k % 3 !== 1) {
    box(o, k % 2 ? 0x295558 : 0x953f36, 0, 3.15, 0.527, w - 0.21, 0.138, 1.09).rotation.x = 0.155
    box(o, k % 2 ? 0x295558 : 0x953f36, 0, 2.98, 1.044, w - 0.21, 0.285, 0.064)
  }
  const pos = new T.Vector3(0, 3.76, 0.252).applyAxisAngle(new T.Vector3(0, 1, 0), yaw)
  const signsList = [
    'NORTH ATLANTIC',
    'HARBOUR PANTRY',
    'COD & KETTLE',
    'PIER SIX',
    'BAYSIDE PRINT',
    'THE SIGNAL',
    'WHARF GOODS',
    'SALT BOX',
    'THE MARINER',
    'SEABIRD',
  ]
  plate(
    signs,
    signsList[k % 10],
    x + pos.x,
    pos.y,
    z + pos.z,
    w * 0.76,
    0.592,
    yaw,
    k % 2 ? '#283738' : '#213948',
  )
}
// Build an indexed strip following the exact same centreline as the server.
// World-space UVs keep the asphalt grain continuous through bends.
export function strip(
  g: T.Group,
  start: number,
  end: number,
  left: number,
  right: number,
  y: number,
  mat: T.Material,
) {
  const geom = new T.BufferGeometry(),
    pos: number[] = [],
    uv: number[] = [],
    index: number[] = []
  const count = Math.ceil((end - start) / 1.6)
  for (let i = 0; i <= count; i++) {
    const x = start + ((end - start) * i) / count,
      j = 2 * i
    for (const off of [left, right]) {
      const z = roadZ(x) + off
      pos.push(x, y, z)
      uv.push(x / 3, z / 3)
    }
    // Only the raised pavement on the town side stops at a cross street.
    // Cutting the entire carriageway here exposes the sea under both lanes.
    const corner = right <= -6 && left >= -9.1 && crossDistance(x - .78) < 8.1
    if (i && !corner) index.push(j - 2, j - 1, j, j, j - 1, j + 1)
  }
  geom.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geom.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geom.setIndex(index)
  geom.computeVertexNormals()
  const m = new T.Mesh(geom, mat)
  m.receiveShadow = true
  g.add(m)
}
function beam(
  g: T.Group,
  color: number,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  r: number,
) {
  const v = new T.Vector3(x1 - x0, y1 - y0, z1 - z0)
  box(g, color, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, r, r, v.length()).quaternion.setFromUnitVectors(
    new T.Vector3(0, 0, 1),
    v.normalize(),
  )
}
function coastalRoad(root: T.Group, season: number, palette: StreetSeason) {
  const paint = new T.MeshStandardMaterial({ color: amber })
  const concrete = new T.MeshStandardMaterial({ color: curb })
  const short = palette.turf
  const water = new T.MeshStandardMaterial({ color: 0x2c8498 })
  const names = [
    'SALTBOX QUAY',
    'PILOT POINT',
    'GULL BRIDGE',
    'BOATYARD',
    'SPRUCE COVE',
    'NORTH PIER',
    'BEACON HILL',
    'COD BASIN',
    'SUNSET BRIDGE',
  ]
  spans.forEach(({ start, end }, i) => {
    const lane = group(root),
      g = group(lane),
      mid = (start + end) / 2
    const mode = i % 3
    // Continue under the streamed venue slabs to avoid a gap when a block
    // fades into view, especially at the end of a long straight.
    strip(lane, start, end + 42, -6.04, 6.04, 0, surfaces.get(asphalt)!)
    strip(lane, start, end + 42, -92, 92, -0.78, water)
    for (const x of deckJoints) {
      if (x < start || x > end) continue
      const z = roadZ(x)
      box(g, 0x46525d, x, 0.012, z, 0.59, 0.025, 11.97)
      for (const edge of [-1, 1]) box(g, 0x87919a, x + edge * 0.093, 0.029, z, 0.132, 0.018, 11.97)
    }
    if (mode !== 2) strip(lane, start, end, -83, -8.92, -0.04, short)
    for (const d of [-1, 1]) {
      strip(lane, start, end, d * 7.5 - 1.5, d * 7.5 + 1.5, 0.14, concrete)
      strip(lane, start, end, d * 0.11 - 0.045, d * 0.11 + 0.045, 0.016, paint)
      for (let x = start; x < end; x += 4) {
        const next = Math.min(end, x + 4),
          z = roadZ(x),
          nextZ = roadZ(next)
        if(d<0&&crossDistance(x+2)<9)continue
        beam(g, cream, x, 0.066, z + d * 6, next, 0.066, nextZ + d * 6, 0.15)
        beam(g, 0x6e7373, x, -0.31, z + d * 8.94, next, -0.31, nextZ + d * 8.94, 0.91)
        beam(g, cream, x, 0.016, z + d * 5.48, next, 0.016, nextZ + d * 5.48, 0.082)
        // Keep the approach to the service yard open on the town side.
        if (d < 0 && next > end - 6) continue
        if (d>0&&pierXs.some(t=>x<t+3.9&&next>t-3.9))continue
        box(g, metal, x, 0.58, z + d * 8.19, 0.115, 0.96, 0.114)
        box(g, cream, x, 1.06, z + d * 8.19, 0.143, 0.127, 0.138)
        for (const h of [0.51, 0.95])
          beam(g, mode === 2 ? red : metal, x, h, z + d * 8.19, next, h, nextZ + d * 8.19, 0.076)
      }
      if (mode === 2) {
        // Twin suspension towers, slung cable and vertical hangers.
        const offset = d * 7.88
        for (const x of [mid - 21, mid + 21]) {
          if(d<0&&crossDistance(x)<9)continue
          const z = roadZ(x)
          box(g, 0xb4422f, x, 6.88, z + offset, 0.78, 13.75, 0.94)
          box(g, cream, x, 0.79, z + offset, 1.45, 1.61, 1.53)
          if (d === 1) {
            for (const h of [8, 12.63]) box(g, red, x, h, z, 0.77, 0.76, 15.91)
            for (const side of [-1, 1]) beam(g, red, x, 8, z + side * 7.8, x, 12.7, z, 0.44)
          }
        }
        const cable = (u: number) => 2.4 + 11 * Math.sin((u * pi) / 42) ** 2
        for (let u = -42; u < 42; u += 3.5) {
          const x = mid + u,
            z = roadZ(x) + offset
          if(d<0&&crossDistance(x+1.75)<10)continue
          beam(g, red, x, cable(u), z, x + 3.5, cable(u + 3.5), roadZ(x + 3.5) + offset, 0.154)
          box(g, metal, x, cable(u) / 2, z, 0.055, cable(u), 0.055)
        }
      }
    }
    for (let x = start + 8; x < end - 6; x += 21) {
      if(crossDistance(x)<9)continue
      const z = roadZ(x) - 7.15
      box(g, metal, x, 2.68, z, 0.108, 5.36, 0.108)
      beam(g, metal, x, 5.28, z, x, 5.77, z + 2, 0.125)
      box(g, cream, x, 5.68, z + 2, 0.46, 0.17, 1.12)
    }
    for (let j = 0; j < 12; j++) {
      const x = start + ((j + 0.5) * (end - start)) / 12,
        z = roadZ(x)
      const p = 1 + Math.sin(x * 13.6),
        h = 5 + 2 * p
      if (mode !== 2 && crossDistance(x)>13) {
        const hill = new T.Mesh(new T.IcosahedronGeometry(1, 0), short)
        // Leave the back of each service yard clear, including the overhead chase view.
        hill.position.set(x, 0, Math.min(-76, z - 40 + 7 * p))
        hill.scale.set(21, 8 + h, 16)
        if(crossDistance(x)>32) {g.add(hill);palette.mark(hill,0)}
        if (mode === 1 || j % 4 === 0) {
          box(g, 0x745440, x, 1.43, z - 11 - p, 0.31, 2.86, 0.31)
          for (let k = 0; k < 3; k++) {
            const cone = tube(
              g,
              k === 2 && season === 2 ? cream : k % 2 ? 0x345d49 : 0x45755a,
              x,
              2.76 + k * 1.4,
              z - 11 - p,
              2.29 - 0.38 * k,
              3 + p,
              0.045,
            )
            if (k === 2) palette.mark(cone,1)
          }
        } else {
          const c = [0xc55642, 0x347176, 0xdb953c, 0x527993][(j + i) % 4]
          const q = group(g, x, 0, z - 16)
          q.rotation.y = 0.12 * Math.cos(x)
          box(q, c, 0, h / 2, 0, 7.16, h, 7)
          for (const d of [-1, 1]) {
            box(q, metal, 0, h + 0.8, 1.91 * d, 7.81, 0.27, 4.27).rotation.x = d * 0.453
            for (const y of [1.6, h - 1.46]) {
              box(q, cream, d * 1.89, y, 3.55, 1.54, 1.81, 0.137)
              box(q, glass, d * 1.89, y, 3.63, 1.28, 1.54, 0.077)
              box(q, cream, d * 1.89, y, 3.7, 0.095, 1.58, 0.081)
            }
          }
          box(q, metal, 0, 1.28, 3.54, 1.14, 2.55, 0.18)
        }
      }
      // Whitecaps and moored fishing boats along the outer rail.
      for (let n = 0; n < 7; n++)
        box(g, 0x6ebac0, x + Math.sin(n * 3.75) * 4, -0.759, z + 11 + n * 3 + p, 1.3 + p, 0.01, 0.11)
      if (j % 4 === 1) {
        const boat = group(g, x, -0.68, z + 19 + 4 * p)
        boat.rotation.y = x * 1.42
        box(boat, j % 3 === 1 ? 0xbd483c : 0x1c4658, 0, 0.39, 0, 6.71, 1.24, 2.67)
        box(boat, cream, 0, 1.03, 0, 6.92, 0.23, 2.81)
        box(boat, cream, 0.77, 1.83, 0, 2.68, 1.51, 2.26)
        box(boat, glass, 0.77, 2.04, 0, 2.77, 0.64, 2.34)
        box(boat, red, 0.77, 2.64, 0, 3.11, 0.16, 2.75)
        box(boat, cream, -1.14, 3.45, 0, 0.098, 6.88, 0.098)
        beam(boat, cream, -1.14, 6.45, 0, -3.1, 1.12, 0, 0.045)
        box(boat, amber, -0.73, 6.36, 0, 0.82, 0.42, 0.054)
      }
    }
    if (mode === 1) {
      const x = mid + 27,
        z = roadZ(x) + 21
      tube(g, 0x626768, x, 0.16, z, 6, 1.91, 0.77)
      for (let k = 0; k < 5; k++)
        tube(g, k % 2 ? 0xc83a2c : cream, x, 2.32 + k * 2.49, z, 2.92 - 0.242 * k, 2.5, 0.9)
      tube(g, metal, x, 13.61, z, 2.09, 0.39)
      tube(g, 0xffcf71, x, 14.69, z, 1.19, 1.78)
      tube(g, red, x, 16.12, z, 1.87, 1.32, 0.12)
      for (let a = 0; a < 8; a++)
        box(
          g,
          metal,
          x + 1.18 * Math.sin((a * pi) / 4),
          14.71,
          z + 1.18 * Math.cos((a * pi) / 4),
          0.13,
          1.97,
          0.13,
        )
    }
    const signX = start + 12,
      signZ = roadZ(signX) + 7
    // The post ends at the frame, leaving both approaches unobstructed.
    box(g, metal, signX, 1.22, signZ, .15, 2.44, .15)
    box(g, metal, signX, .38, signZ, .27, .51, .27)
    for(const s of [-1,1]){
      box(g, metal, signX, 2.89+s*.492, signZ, .138,.09,4.22)
      box(g, metal, signX, 2.89, signZ+s*2.07, .138, .934,.076)
      box(g, cream, signX, 2.89+s*.426, signZ, .091, .04,4.06)
    }
    plate(lane, names[i], signX, 2.89, signZ, 4.07, .903, -pi/2, '#125e58')
    for (const b of roadBlocks.filter((q) => q.x >= start && q.x <= end)) {
      const q = group(g, b.x, 0, b.z)
      box(q, 0xfd7329, 0, 0.55, 0, b.width, 0.92, b.depth)
      box(q, 0x25373f, 0, 0.133, 0, b.width + 0.1, 0.262, b.depth)
      for (const d of [-1, 1]) {
        box(q, cream, 0, 0.87, d * 2.21, b.width + 0.01, 0.24, 0.26)
        tube(q, amber, 0, 1.13, d * 2.1, 0.115, 0.31)
      }
      // Reflective orange arrow boards on approach, striped rear panel.
      box(q, metal, -0.59, 1.07, 0, 0.115, 0.99, 4.01)
      for (const k of [-1, 0, 1]) {
        for (const d of [-1, 1])
          beam(
            q,
            0xffc02f,
            -0.667,
            1.07,
            k * 1.16 - b.side * 0.32,
            -0.667,
            1.07 + d * 0.366,
            k * 1.16 + b.side * 0.32,
            0.144,
          )
        box(q, cream, 0.59, 0.67, k * 1.46, 0.051, 0.71, 0.41).rotation.x = 0.48
      }
      for (let j = 0; j < 3; j++) {
        const x = b.x - 4 - j * 3.25,
          z = roadZ(x) + b.side * (3.63 + 0.71 * j)
        box(g, metal, x, 0.046, z, 0.56, 0.091, 0.56)
        tube(g, 0xff7623, x, 0.418, z, 0.25, 0.75, 0.16)
        tube(g, cream, x, 0.449, z, 0.171, 0.149, 0.731)
      }
    }
    finish(g,true,palette)
  })
}
export function streets(root: T.Group, season: number) {
  const g = group(root),
    stripes = group(root),
    markers = group(root)
  paving(root, asphalt, 9, 0, -11, 158, 134)
  const palette = new StreetSeason(season)
  coastalRoad(root, season, palette)
  for (const [l, r, front, back] of [
    [-31, -8.44, -28, 29],
    [3.48, 14.6, -28, 29],
    [14.6, 88, -28, -23],
    [-31, 88, -67, -40],
  ]) {
    const w = r - l,
      d = back - front
    box(g, curb, (l + r) / 2, 0.032, (front + back) / 2, w, 0.21, d)
    for (let x = l; x < r; x += 1.75) {
      box(g, 0x948e84, x, 0.139, (front + back) / 2, 0.02, 0.005, d)
    }
    for (let z = front; z < back; z += 1.85) box(g, 0x958f85, (l + r) / 2, 0.14, z, w, 0.003, 0.017)
    for (const x of [l, r]) box(g, cream, x, 0.073, (front + back) / 2, 0.17, 0.155, d)
    for (const z of [front, back]) box(g, cream, (l + r) / 2, 0.073, z, w, 0.155, 0.17)
  }
  for (let d of [-1, 1]) {
    for (let i = -3; i <= 3; i++)
      shop(g, markers, d < 0 ? -11.41 : 7.72, i * 8 + 2, d < 0 ? pi / 2 : -pi / 2, i + 4 + (d + 1) * 3)
    box(stripes, amber, -2.43 + d * 0.12, 0.016, -4, 0.084, 0.017, 47)
    box(stripes, amber, 46, 0.017, -34 + d * 0.116, 84, 0.017, 0.084)
    for (let x = 0; x <= 10; x++) box(stripes, cream, -8 + x * 1.04, 0.017, -26.16, 0.516, 0.019, 2.5)
  }
  for (let i = -2; i < 10; i++) if (i < 1 || i >= 7) shop(g, markers, i * 8 + 2, -43.54, 0, i + 4)
  for (let z = -23; z < 25; z += 5.7)
    for (const x of [-5.43, 0.65]) box(stripes, cream, x, 0.013, z, 0.082, 0.012, 2.54)
  for (let x = 5; x < 80; x += 5.7)
    for (const z of [-31.1, -36.91]) box(stripes, cream, x, 0.013, z, 2.51, 0.012, 0.078)
  for (let d of [-1, 1])
    for (let n = 0; n < 6; n++) {
      const x = d > 0 ? 6.94 : -10.65,
        z = -22 + n * 7.9
      tube(g, 0x594533, x, 1.72, z, 0.125, 3.4, 0.695)
      for (let k = 0; k < 6; k++) {
        const m = new T.Mesh(
          new T.IcosahedronGeometry(1, 1),
          new T.MeshBasicMaterial({
            color:
              season === 2
                ? 0xb1c4ba
                : season === 1
                  ? [0xc48a3a, 0xb04c28, 0xad7339][k % 3]
                  : [0x446345, 0x739043, 0x55805a][k % 3],
          }),
        )
        m.position.set(x + Math.sin(k * 4) * 0.89, 3.38 + 0.26 * k, z + 0.71 * Math.cos(k * 4))
        m.scale.set(1.45, 1.01, 1.42)
        palette.mark(m,2+k%3)
        g.add(m)
      }
    }
  for (let x of [-8.79, 3.96]) {
    tube(g, metal, x, 2.57, -27.23, 0.071, 5.14)
    line(g, metal, [x, 5, -27.23], [-2, 5, -27.23], 0.057)
    const sx = x < 0 ? -5.7 : 0.2
    box(g, metal, sx, 4.455, -27.23, 0.36, 1.109, 0.3)
    ;[0x641c16, 0x704812, 0x52ecae].forEach((c, i) =>
      ball(g, c, sx, 4.805 - i * 0.336, -27.064, 0.117, 0.117, 0.064),
    )
  }
  pools(
    root,
    0x171c25,
    0.54,
    [-15, -7, 8, 15].map((z) => [-6.87, 0.023, z, 1.654, 3.004]),
  )
  pools(
    root,
    0x171c25,
    0.38,
    [-8.304, 3.345].flatMap((x) => [-22, -13, -4, 5, 14, 23].map((z) => [x, 0.022, z, 0.437, 8.81])),
  )
  plate(markers, 'HARBOUR CIRCUIT   →', 0.71, 3.029, -27.18, 4.23, 0.676, 0, '#126b5b')
  for (let z of [-15, -7, 8, 15]) {
    const a = group(g, -6.87, 0, z)
    box(a, z === -7 ? 0x984332 : 0x4c6577, 0, 0.72, 0, 1.92, 1.01, 4.19, 1)
    box(a, glass, 0, 1.36, -0.06, 1.79, 0.77, 2.442, 1)
    for (const d of [-1, 1]) {
      box(a, 0x28333e, 0, 0.437, d * 2.051, 1.887, 0.227, 0.18, 1)
      box(a, d === 1 ? 0xb7bbbe : cream, 0, 0.58, d * 2.107, 0.634, 0.193, 0.056)
      for (const s of [-1, 1])
        box(a, d === 1 ? red : cream, 0.679 * s, 0.885, d * 2.034, 0.317, 0.203, 0.163, 1)
      box(a, 0x384754, d * 0.876, 1.417, 0, 0.061, 0.491, 0.154)
    }
    for (let j of [-1, 1])
      for (let k of [-1, 1]) tube(a, 0x202127, j * 0.879, 0.353, k * 1.36, 0.349, 0.208).rotation.z = pi / 2
  }
  plate(markers, 'KARTS ↑', 33, 1.8, -27.99, 3.33, 0.881, pi, '#145285')
  tube(g, metal, 33, 0.981, -27.73, 0.043, 1.97)
  box(g, 0x334149, 47.7, 9.17, 1, 67.6, 0.39, 52)
  for (const x of [14.62, 80.77]) box(g, 0x364f58, x, 4.52, 1, 0.41, 9, 51.8)
  box(g, 0x415865, 47.5, 4.513, 26.5, 66, 9, 0.4)
  for (const [x, w] of [
    [22.27, 15.7],
    [61.44, 38.94],
  ]) {
    box(g, 0x43586b, x, 4.51, -24.702, w, 9, 1.32)
    for (let k = -w / 2 + 0.13; k < w / 2; k += 0.67) box(g, 0x364553, x + k, 4.52, -25.396, 0.061, 9, 0.118)
  }
  box(g, metal, 36, 6.74, -24.72, 12.16, 4.55, 1.34)
  for (let x of [30, 42]) {
    box(g, 0xcb4536, x, 2.52, -24.3, 0.41, 5.02, 2.45)
    for (let k = 0; k < 10; k++)
      box(g, k % 2 ? cream : metal, x, 0.471 + k * 0.392, -25.57, 0.417, 0.394, 0.058)
  }
  plate(markers, 'HARBOUR  /  KARTS', 36, 5.45, -25.498, 11.82, 1.88, pi, '#bb392d')
  for (let j = 0; j < 22; j++)
    for (let k = 0; k < 2; k++)
      box(g, (j + k) % 2 ? 0xf9f0dc : metal, 30.29 + j * 0.546, 4.18 + 0.258 * k, -25.48, 0.548, 0.258, 0.151)
  finish(g,true,palette)
  finish(stripes, false)
  return palette
}
// Separate the baked rim and spokes from the static cab at the axle.
// Selection works in the exported local space, independently of vertex order.
function cabControls(van: T.Group) {
  const body = van.getObjectByName('Body') as T.Mesh<T.BufferGeometry>
  const geometry = body.geometry,
    indices = geometry.index!,
    position = geometry.attributes.position
  const pivot = group(van, -0.505, 1.447, -1.571)
  pivot.rotation.x = 0.38
  const steering = group(pivot)
  const inside = (i: number) =>
    Math.abs(position.getX(i) + 0.505) < 0.219 &&
    Math.abs(position.getY(i) - 1.447) < 0.206 &&
    Math.abs(position.getZ(i) + 1.571) < 0.091
  const keep: number[] = []
  for (let i = 0; i < indices.count; i += 3) {
    const a = indices.getX(i),
      b = indices.getX(i + 1),
      c = indices.getX(i + 2)
    if (!(inside(a) && inside(b) && inside(c))) keep.push(a, b, c)
  }
  geometry.setIndex(keep)
  ring(steering, 0x202328, 0, 0, 0, 0.19, 0.023)
  ring(steering, 0x515962, 0, 0, 0.014, 0.19, 0.004)
  for (const d of [-1, 1]) {
    line(steering, 0x262a31, [0, 0, 0], [d * 0.176, 0.045, 0], 0.029)
    line(steering, 0x697581, [d * 0.052, 0, 0.026], [d * 0.155, 0.027, 0.025], 0.006)
  }
  line(steering, 0x2b3037, [0, 0, 0], [0, -0.181, 0], 0.026)
  box(steering, 0x292e33, 0, 0, 0.019, 0.152, 0.104, 0.054, 1)
  box(steering, 0x98adb5, 0, 0, 0.05, 0.046, 0.012, 0.008, 1)
  box(steering, 0xd8b378, 0, 0.19, 0, 0.015, 0.049, 0.05, 1)
  finish(steering, false)
  const dash = group(van)
  box(dash, 0x283037, -0.505, 1.471, -1.742, 0.38, 0.13, 0.14, 1)
  for (const x of [-0.586, -0.424]) {
    tube(dash, 0x121c26, x, 1.482, -1.666, 0.055, 0.013).rotation.x = pi / 2
    ring(dash, 0x91a6b0, x, 1.482, -1.656, 0.051, 0.0035)
    for (let j = -4; j <= 4; j++) {
      const angle = j * 0.495
      box(
        dash,
        cream,
        x + 0.04 * Math.sin(angle),
        1.482 + 0.04 * Math.cos(angle),
        -1.652,
        0.003,
        0.011,
        0.003,
      ).rotation.z = -angle
    }
    line(dash, red, [x, 1.482, -1.647], [x - 0.023, 1.504, -1.647], 0.0029)
  }
  finish(dash, false)
  return steering
}
function mirror(parent: T.Object3D, x: number, y: number, z: number, w: number, h: number, yaw: number) {
  // A small, prelit view through the rear windows, with no extra scene render.
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 96
  const c = canvas.getContext('2d')!,
    fade = c.createLinearGradient(0, 0, 0, 96)
  fade.addColorStop(0, '#6597b6')
  fade.addColorStop(0.47, '#c7e4e7')
  fade.addColorStop(0.49, '#778e91')
  fade.addColorStop(1, '#2e414b')
  c.fillStyle = fade
  c.fillRect(0, 0, 256, 96)
  for (let d = 0; d < 2; d++) {
    c.save()
    if (d) {
      c.translate(256, 0)
      c.scale(-1, 1)
    }
    for (let j = 0; j < 6; j++) {
      c.fillStyle = j % 2 ? '#486278' : '#425463'
      c.fillRect(j * 17, 7 + j * 6, 18, 67 - j * 9)
    }
    c.fillStyle = '#b7c8c7'
    c.beginPath()
    c.moveTo(107, 49)
    c.lineTo(14, 96)
    c.lineTo(33, 96)
    c.fill()
    c.restore()
  }
  c.fillStyle = '#283944'
  c.fillRect(0, 0, 256, 8)
  c.fillRect(122, 0, 9, 96)
  c.fillRect(0, 85, 256, 11)
  c.fillStyle = 'rgba(235,251,255,.14)'
  c.beginPath()
  c.moveTo(0, 0)
  c.lineTo(176, 0)
  c.lineTo(61, 96)
  c.lineTo(0, 96)
  c.fill()
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const pane = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }))
  pane.name='rearview'
  pane.position.set(x, y, z)
  pane.rotation.y = yaw
  parent.add(pane)
}
export async function vanAsset(parent: T.Group) {
  const glb = await new GLTFLoader().loadAsync(asset('/world/panel-van.glb'))
  const van = glb.scene
  parent.add(van)
  van.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.castShadow = o.receiveShadow = true
    }
  })
  const steering = cabControls(van)
  mirror(van, 0, 2.038, -1.563, 0.284, 0.081, 0)
  const hinges = [-1, 1].map((d, k) => {
    const leaf = van.getObjectByName(k ? 'Passenger' : 'Driver')!
    const a = group(van, d * 1.004, 0, -1.847)
    a.attach(leaf)
    mirror(leaf, d * 1.247, 1.639, -1.709, 0.14, 0.225, 0)
    return a
  })
  const slide = van.getObjectByName('Slider')!,
    wheels = [0, 1, 2, 3].map((i) => van.getObjectByName('Wheel' + i)!)
  const shadow = group(van)
  shade(shadow, 0, 0, 1.494, 3.138, 0.022)
  for (let j = 0; j < 4; j++) {
    const q = group(van, -0.658, 0.95, 0.016 + j * 0.639)
    box(q, 0x29333b, 0, 0, 0, 0.485, 0.126, 0.578, 1)
    box(q, 0x343c43, -0.228, 0.349, 0, 0.102, 0.739, 0.548, 1)
  }
  return { van, hinges, slide, wheels, steering }
}
