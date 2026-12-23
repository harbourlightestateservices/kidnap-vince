import * as T from 'three'
import { expression, walkerScale } from './dialogue'
import type { Shelter } from '../shared/weather'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { box, ball, tube, line, group, shade, ring } from './art'
import { clamp, stopX, pi } from '../shared/sim'

// All lengths in metres. Each articulated part is baked once into an indexed,
// vertex-coloured mesh. Clones share the geometry and material.
type Row = [y: number, width: number, depth: number, z?: number, x?: number]
const black = 0x101319,
  web = 0x222a31,
  steel = 0x475259,
  rubber = 0x181c21,
  seam = 0x4b5861,
  pewter = 0x859095
const sides = [-1, 1]
const fabric = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 })
const metal = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.49, metalness: 0.26 })
const partCache = new Map<string, T.Mesh>()
type Build = (g: T.Group) => void
export function part(parent: T.Object3D, key: string, build: Build, mat: T.Material = fabric) {
  let sample = partCache.get(key)
  if (!sample) {
    const root = new T.Group(),
      pieces: T.BufferGeometry[] = []
    build(root)
    root.updateMatrixWorld()
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      const geo = o.geometry.clone() as T.BufferGeometry
      geo.applyMatrix4(o.matrixWorld)
      geo.deleteAttribute('uv')
      const pos = geo.getAttribute('position'),
        count = pos.count
      if (!geo.index) geo.setIndex(Array.from({ length: count }, (_, i) => i))
      const rgb = new Float32Array(count * 3),
        col = o.material.color as T.Color
      for (let n = 0; n < count; n++) {
        // Subtle tonal grain on fabric and a little occlusion below folds.
        const h = pos.getY(n),
          x = pos.getX(n),
          z = pos.getZ(n)
        let k = 0.945 + 0.046 * Math.sin(n * 434.13 + h * 100) + 0.105 * geo.attributes.normal.getY(n)
        if (key.endsWith('jacket')) {
          k *=
            0.9 +
            0.14 * Math.cos(x * 13) +
            0.075 * Math.cos(h * 48 + 6 * Math.sin(x * 9)) -
            0.19 * Math.exp(-((h - 0.45) ** 2) / 0.002)
        }
        if (key.startsWith('walker') && key.endsWith('head') && z > 0.071) {
          const orbit = Math.exp(-(((Math.abs(x) - 0.034) / 0.022) ** 2 + ((h - 0.01) / 0.014) ** 2))
          k *= 1.03 - 0.36 * orbit - (0.14 * Math.abs(x)) / 0.09
        }
        rgb[3 * n] = col.r * k
        rgb[3 * n + 1] = col.g * k
        rgb[3 * n + 2] = col.b * k
      }
      geo.setAttribute('color', new T.BufferAttribute(rgb, 3))
      pieces.push(geo)
    })
    sample = new T.Mesh(mergeGeometries(pieces), mat)
    sample.castShadow = sample.receiveShadow = true
    partCache.set(key, sample)
    pieces.forEach((p) => p.dispose())
  }
  const mesh = sample.clone()
  mesh.name = key
  parent.add(mesh)
  return mesh
}
export function loft(g: T.Group, c: number, rows: Row[], fold = 0, count = 18) {
  const pos: number[] = [],
    idx: number[] = []
  rows.forEach(([y, w, d, z = 0, x = 0], j) => {
    for (let i = 0; i < count; i++) {
      const a = (i * 2 * pi) / count,
        h = fold * Math.sin(a * 3 + j * 1.3) * Math.sin(j * 2.24)
      pos.push(x + w * Math.sin(a) * (1 + h), y + h * 0.15, z + d * Math.cos(a) * (1 - h))
      if (j > 0) {
        const m = (j - 1) * count + i,
          k = (j - 1) * count + ((i + 1) % count)
        idx.push(m, k, m + count, k, k + count, m + count)
      }
    }
  })
  const end = (rows.length - 1) * count
  for (let i = 1; i < count - 1; i++) idx.push(0, i + 1, i, end, end + i, end + i + 1)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color: c }))
  g.add(m)
  return m
}
const darken = (c: number, k: number) => new T.Color(c).multiplyScalar(k).getHex()
const skin = [0xc28865, 0x91573a, 0xe1b28f, 0x75432e, 0xde9f74, 0xbd8567, 0xcc8d65, 0x925638]
const coats = [0xab452e, 0x20656d, 0xcc8a30, 0x516280, 0x577455, 0x66334a, 0x6e98ac, 0x483167]
const cloth = [0x333e4a, 0x3c4549, 0x273542]
const trousers = [0x324258, 0x41434e, 0x3d5560, 0x62544a, 0x394153, 0x283747, 0x252935, 0x222033]
const fade = (a: number, b: number, t: number) => {
  const n = clamp((t - a) / (b - a), 0, 1)
  return n * n * (3 - 2 * n)
}
function civilianHead(g: T.Group, id: number,neutral=false) {
  const face = skin[id],
    hair = [0x462e24, 0x211b19, 0x644232, 0x231a1b, 0x8a7157, 0x39241b, 0xbfc0b6, 0x201820][id],
    lip = darken(face, 0.5)
  const facial = loft(
    g,
    face,
    [
      [-0.115, 0.03, 0.043, 0.044],
      [-0.103, 0.052, 0.062, 0.035],
      [-0.094, 0.062, 0.076, 0.026],
      [-0.079, 0.074, 0.087, 0.013],
      [-0.064, 0.08, 0.092, 0.012],
      [-0.047, 0.082, 0.097, 0.01],
      [-0.036, 0.084, 0.096, 0.009],
      [-0.026, 0.086, 0.098, 0.006],
      [-0.015, 0.089, 0.099, 0.005],
      [-0.004, 0.089, 0.101, 0.002],
      [0.009, 0.088, 0.101],
      [0.022, 0.09, 0.106],
      [0.031, 0.091, 0.108],
      [0.046, 0.091, 0.105],
      [0.079, 0.088, 0.101, -0.004],
      [0.115, 0.064, 0.078, -0.008],
      [0.137, 0.014, 0.013],
    ],
    0,
    48,
  )
  const pos = facial.geometry.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = Math.abs(pos.getX(i)),
      y = pos.getY(i),
      z = pos.getZ(i)
    if (z < 0.04) continue
    const bell = (u: number, v: number, r: number, s: number) =>
      Math.exp(-(((x - u) / r) ** 2 + ((y - v) / s) ** 2))
    pos.setZ(
      i,
      z -
        0.008 * bell(0.035, 0.01, 0.019, 0.013) +
        0.009 * bell(0.052, -0.019, 0.027, 0.022) +
        0.01 * bell(0, -0.022, 0.013, 0.047) +
        0.004 * bell(0.032, 0.028, 0.022, 0.01),
    )
  }
  facial.geometry.computeVertexNormals()
  loft(
    g,
    face,
    [
      [-0.042, 0.009, 0.009, 0.11],
      [-0.037, 0.018, 0.014, 0.114],
      [-0.031, 0.017, 0.021, 0.115],
      [-0.021, 0.012, 0.018, 0.113],
      [0.002, 0.009, 0.01, 0.106],
      [0.025, 0.007, 0.005, 0.101],
    ],
    0,
    24,
  )
  for (const d of sides) {
    ball(g, darken(face, 0.39), d * 0.01, -0.038, 0.124, 0.004, 0.002, 0.004)
    ball(g, darken(face, 0.92), d * 0.014, -0.033, 0.114, 0.007, 0.006, 0.01)
  }
  for (const d of sides) {
    ball(g, face, d * 0.089, -0.012, -0.002, 0.013, 0.031, 0.018)
    const x = d * 0.034
    const orbit = group(g, x, 0.007, 0.092)
    orbit.rotation.y = d * 0.34
    ball(orbit, darken(face, 0.66), 0, 0, -0.001, 0.021, 0.009, 0.004)
    ball(orbit, 0xded5c9, 0, 0, 0.002, 0.014, 0.0047, 0.004)
    ball(orbit, 0x38332f, 0, 0.001, 0.005, 0.0048, 0.0046, 0.002)
    ball(orbit, 0xffefd2, -0.001, 0.002, 0.007, 0.0012)
    line(orbit, hair, [-0.019 * d, 0.012, 0.011], [0.003 * d, 0.018, 0.009], 0.0029)
    line(orbit, hair, [0.003 * d, 0.018, 0.009], [0.023 * d, 0.014, 0.005], 0.0023)
    ball(orbit, darken(face, 0.84), 0, -0.007, 0.003, 0.015, 0.002, 0.002)
  }
  ball(g, darken(face, 0.67), 0, -0.066, 0.103, 0.018, 0.004, 0.004)
  for (const d of sides) line(g, lip, [0, -0.062, 0.107], [d * 0.023, -0.061, 0.102], 0.0014)
  if (id === 0 || id === 5) {
    loft(
      g,
      hair,
      [
        [-0.125, 0.033, 0.048, 0.045],
        [-0.107, 0.068, 0.078, 0.028],
        [-0.084, 0.077, 0.095, 0.014],
        [-0.046, 0.084, 0.084, 0.005],
        [-0.03, 0.081, 0.082],
      ],
      0.025,
    )
    for (const d of sides) {
      line(g, hair, [d * 0.002, -0.052, 0.108], [d * 0.03, -0.058, 0.099], 0.004)
      line(g, hair, [d * 0.03, -0.058, 0.099], [d * 0.043, -0.078, 0.088], 0.003)
      for (let j = 0; j < 19; j++) {
        const x = j * 0.004
        ball(
          g,
          hair,
          d * x,
          -0.089 + 0.037 * (x / 0.078) ** 2,
          0.099 * Math.sqrt(1 - (x / 0.085) ** 2) + 0.006,
          0.006,
          0.011 + 0.007 * Math.sin(j * 7) ** 2,
          0.006,
        )
      }
    }
  }
  if (id === 2) {
    const hat = 0x21374d
    loft(
      g,
      hat,
      [
        [0.047, 0.099, 0.115],
        [0.084, 0.101, 0.118],
        [0.127, 0.083, 0.088],
        [0.152, 0.031, 0.026],
      ],
      0.02,
    )
    if (id === 2) ball(g, hat, 0, 0.049, 0.105, 0.094, 0.009, 0.088)
    else tube(g, hat, 0, 0.063, 0, 0.105, 0.044)
  } else {
    loft(
      g,
      hair,
      [
        [0.056, 0.087, 0.104, -0.008],
        [0.08, 0.097, 0.112, -0.005],
        [0.12, 0.079, 0.092],
        [0.144, 0.046, 0.064, 0, 0.011],
        [0.15, 0.015, 0.012],
      ],
      0.035,
    )
    ball(g, hair, 0, 0.015, -0.065, 0.088, 0.101, 0.06)
    for (const d of sides) ball(g, hair, 0.084 * d, 0.042, -0.016, 0.013, 0.05, 0.057)
    if (id === 1 || id === 3) ball(g, hair, 0, -0.024, -0.119, 0.064, 0.134, 0.054)
    if (id === 4||id===6) for (const d of sides) ring(g, black, 0.036 * d, 0.007, 0.103, 0.027, 0.0027)
  }
  if(neutral&&id!==6&&id!==3)return
  // Recognizable profiles at conversational distance.
  if(id===0){
    tube(g,0xfff6e2,0,.151,0,.121,.104)
    for(let j=-1;j<=1;j++)ball(g,0xfff6e2,.067*j,.197,0,.083,.075,.115)
  }else if(id===1){
    tube(g,0xd7ab71,0,.079,0,.165,.023)
    tube(g,0xefd898,0,.129,0,.105,.101)
    tube(g,0xca6041,0,.114,0,.108,.031)
  }else if(id===2){
    box(g,0xffc949,0,.093,.107,.04,.041,.009,1)
  }else if(id===3||id===6){
    ball(g,hair,0,id===6?.096:.052,-.11,.073,.078,.065)
    for(const d of sides){
      ball(g,hair,d*.078,.031,-.045,.036,.094,.055)
      ball(g,0xffdfa1,d*.086,-.053,.017,.012,.015,.012)
    }
    if(id===3)ball(g,0xf49da5,.091,.064,0,.029,.032,.037)
    else box(g,black,0,.006,.106,.03,.005,.005)
  }else if(id===7){
    tube(g,0x211d2a,0,.101,0,.152,.029)
    tube(g,0x31263e,0,.189,0,.109,.194)
    tube(g,0xdd4264,0,.14,0,.112,.043)
    box(g,0xffcb61,.072,.146,.088,.035,.037,.006).rotation.z=.76
  }
}
// Original helmet shell, fabric hood, wraparound tinted goggles and headset.
function helmet(g: T.Group, id: number) {
  const shell = [0x242e38, 0x303b43, 0x212933][id]
  loft(
    g,
    0x191e23,
    [
      [-0.179, 0.07, 0.074, -0.014],
      [-0.134, 0.079, 0.076, 0.009],
      [-0.113, 0.069, 0.079, 0.029],
      [-0.084, 0.083, 0.092, 0.027],
      [-0.045, 0.097, 0.116, 0.015],
      [-0.006, 0.099, 0.119, 0.009],
      [0.055, 0.098, 0.112],
      [0.112, 0.079, 0.082],
      [0.135, 0.03, 0.034],
    ],
    0.013,
    26,
  )
  loft(
    g,
    0x2b3034,
    [
      [-0.108, 0.052, 0.024, 0.094],
      [-0.081, 0.065, 0.032, 0.092],
      [-0.034, 0.075, 0.034, 0.104],
      [-0.017, 0.038, 0.036, 0.109],
      [0.01, 0.017, 0.012, 0.114],
    ],
    0.013,
  )
  for (let j = 0; j < 3; j++)
    line(g, 0x343b42, [-0.04, -0.059 - 0.012 * j, 0.119], [0.04, -0.06 - 0.012 * j, 0.119], 0.002)
  loft(
    g,
    shell,
    [
      [0.026, 0.124, 0.143, -0.01],
      [0.05, 0.129, 0.148, -0.01],
      [0.093, 0.12, 0.139, -0.014],
      [0.127, 0.103, 0.121, -0.015],
      [0.15, 0.075, 0.09, -0.019],
      [0.166, 0.034, 0.05, -0.014],
      [0.168, 0.011, 0.017],
    ],
    0,
    28,
  )
  loft(g, black, [
    [0.023, 0.125, 0.146, -0.01],
    [0.035, 0.13, 0.15, -0.01],
    [0.042, 0.129, 0.149, -0.01],
  ])
  box(g, black, 0, 0.086, 0.137, 0.054, 0.065, 0.014, 1)
  box(g, steel, 0, 0.087, 0.146, 0.032, 0.04, 0.008)
  box(g, black, 0, 0.091, 0.151, 0.022, 0.018, 0.006)
  for (const d of sides) {
    const eye = group(g, 0.052 * d, 0.004, 0.119)
    eye.rotation.y = d * 0.42
    if (id === 1) {
      // Eye opening under the hard brow of the helmet.
      const socket = group(g, 0.036 * d, 0.002, 0.121)
      socket.rotation.y = 0.29 * d
      ball(socket, 0x251e1d, 0, 0, 0, 0.049, 0.028, 0.01)
      ball(socket, 0xb68669, 0, 0, 0.003, 0.046, 0.024, 0.011)
      ball(socket, 0x795547, 0.001 * d, 0, 0.011, 0.021, 0.009, 0.005)
      ball(socket, 0xdfd4bc, 0.001 * d, 0, 0.013, 0.017, 0.005, 0.005)
      ball(socket, 0x332a24, 0, 0, 0.018, 0.005, 0.005, 0.002)
      line(socket, 0x382820, [-d * 0.021, 0.008, 0.014], [d * 0.023, 0.014, 0.011], 0.0042)
      line(socket, 0x171b20, [-d * 0.033, -0.014, 0.013], [d * 0.033, -0.021, 0.006], 0.007)
    } else {
      box(eye, 0x0c1015, 0, 0, 0, 0.115, 0.067, 0.044, 1)
      box(eye, id === 0 ? 0x303f49 : 0x293842, 0, 0, 0.014, 0.099, 0.051, 0.028, 1)
      box(eye, 0x778994, 0, 0.016, 0.028, 0.078, 0.003, 0.002)
      box(eye, 0x3e515e, -0.012 * d, 0.001, 0.028, 0.024, 0.028, 0.001).rotation.z = -0.45
    }
    box(g, black, d * 0.113, 0.043, -0.019, 0.026, 0.038, 0.162, 1)
    for (let i = 0; i < 4; i++) box(g, seam, d * 0.128, 0.05, 0.024 - i * 0.024, 0.004, 0.009, 0.012)
    ball(g, black, 0.107 * d, -0.028, -0.012, 0.031, 0.059, 0.052)
    box(g, web, 0.127 * d, -0.025, -0.008, 0.033, 0.089, 0.067, 1)
    box(g, steel, 0.144 * d, -0.03, -0.009, 0.005, 0.044, 0.036)
    line(g, black, [d * 0.1, -0.042, 0.026], [d * 0.049, -0.112, 0.077], 0.008)
  }
  line(g, black, [-0.128, -0.044, 0.014], [-0.087, -0.081, 0.117], 0.004)
  line(g, black, [-0.087, -0.081, 0.117], [-0.032, -0.078, 0.142], 0.004)
  ball(g, rubber, -0.027, -0.078, 0.142, 0.018, 0.009, 0.01)
}

// Embroidered block letters on a pair of chest and back patches.
function patch(g: T.Group, y: number, z: number) {
  const badge = group(g, 0, y, z)
  if (z < 0) badge.rotation.y = pi
  box(badge, black, 0, 0, 0, 0.252, 0.081, 0.01)
  const bars = [
    [
      [5, 0, 0, 0],
      [0, 0, 0, 3],
      [0, 3, 5, 3],
      [5, 3, 5, 6],
      [5, 6, 0, 6],
    ],
    [
      [0, 0, 1, 6],
      [1, 6, 2.5, 3],
      [2.5, 3, 4, 6],
      [4, 6, 5, 0],
    ],
    [
      [0, 6, 2, 0],
      [2, 0, 3, 0],
      [3, 0, 5, 6],
      [1, 4, 4, 4],
    ],
    [
      [0, 0, 5, 0],
      [2.5, 0, 2.5, 6],
    ],
  ]
  bars.forEach((letter, j) =>
    letter.forEach(([x1, y1, x2, y2]) => {
      box(
        badge,
        0xe2e2d6,
        (j - 1.5) * 0.059 + ((x1 + x2) / 2 - 2.5) * 0.0084,
        (3 - (y1 + y2) / 2) * 0.0089,
        0.006,
        Math.hypot((x1 - x2) * 0.0084, (y1 - y2) * 0.0089) + 0.009,
        0.011,
        0.0025,
      ).rotation.z = Math.atan2((y1 - y2) * 0.0089, (x2 - x1) * 0.0084)
    }),
  )
}
function jacket(g: T.Group, id: number, swat: boolean,neutral=false) {
  const shirt = swat ? cloth[id] : coats[id],
    band = darken(shirt, 0.55)
  loft(
    g,
    shirt,
    [
      [-0.083, 0.177, 0.124],
      [-0.064, 0.186, 0.132],
      [0.004, 0.17, 0.131],
      [0.057, 0.18, 0.132],
      [0.136, 0.163, 0.128],
      [0.212, 0.171, 0.129],
      [0.295, 0.199, 0.14],
      [0.359, 0.208, 0.137],
      [0.426, 0.203, 0.12],
      [0.456, 0.215, 0.101],
      [0.495, 0.168, 0.089],
      [0.531, 0.082, 0.069],
    ],
    0.036,
    26,
  )
  tube(g, swat ? black : skin[id], 0, 0.532, 0, 0.069, 0.129)
  if (!swat) {
    loft(
      g,
      band,
      [
        [0.446, 0.177, 0.106],
        [0.501, 0.128, 0.124, -0.028],
        [0.543, 0.093, 0.09, -0.017],
      ],
      0.033,
    )
    box(g, band, 0, 0.197, 0.134, 0.009, 0.535, 0.009)
    for (const d of sides) {
      const zip = group(g, d * 0.055, 0.441, 0.126)
      line(zip, 0xe6d9bf, [0, 0.037, -0.018], [0, -0.098, 0.03], 0.004)
      line(g, band, [d * 0.063, 0.075, 0.132], [d * 0.134, 0.144, 0.083], 0.007)
    }
    if(neutral)return
    const cream=0xffebc2,red=0xe34d51,blue=0x30516a
    if(id===0){
      box(g,cream,0,.229,.143,.315,.452,.038)
      for(const d of sides)line(g,cream,[d*.087,.477,.094],[d*.122,.291,.161],.024)
      box(g,0x9f5340,0,.186,.169,.18,.117,.016)
      box(g,cream,0,.219,.183,.148,.015,.012)
    }else if(id===1){
      for(const d of sides)line(g,black,[d*.129,.48,.082],[d*.066,.229,.161],.009)
      box(g,black,0,.204,.174,.234,.147,.052,1)
      tube(g,steel,0,.207,.225,.059,.079).rotation.x=pi/2
      tube(g,blue,0,.207,.274,.044,.025).rotation.x=pi/2
      box(g,cream,.089,.244,.207,.037,.018,.014)
    }else if(id===2){
      for(const d of sides){
        box(g,0xf39a23,d*.117,.326,.132,.133,.317,.079,1)
        box(g,cream,d*.117,.33,.179,.132,.046,.02)
      }
      box(g,black,0,.22,.188,.336,.027,.008)
    }else if(id===3){
      for(const d of sides)line(g,cream,[d*.095,.472,.084],[0,.239,.173],.009)
      box(g,cream,0,.176,.161,.115,.138,.019)
      box(g,0xe49b76,0,.212,.178,.097,.028,.012)
      for(let j=-2;j<3;j++)ball(g,j%2?0xffb1c3:cream,-.162+.022*j,.362+Math.sin(j*4)*.022,.147,.03)
    }else if(id===4){
      for(const d of sides){
        const a=group(g,d*.076,.292,.155)
        a.rotation.z=-d*.18
        box(a,cream,0,0,0,.113,.159,.014)
        box(a,d===1?red:blue,0,.016,.011,.09,.086,.009)
        box(a,cream,0,.016,.016,.047,.047,.007).rotation.z=.785
      }
    }else if(id===5||id===7){
      box(g,cream,0,.362,.149,.142,.264,.024)
      for(const d of sides){
        box(g,id===5?black:0xe94f6f,d*.042,.458,.165,.076,.055,.028).rotation.z=-d*.24
        box(g,id===5?0x382a37:black,d*.113,.359,.14,.069,.245,.043).rotation.z=-d*.4
      }
      if(id===5){
        box(g,0xffcf50,-.141,.313,.168,.092,.041,.009)
        for(const d of sides)box(g,0x9e3437,d*.133,.469,.015,.129,.035,.169)
      }else{
        box(g,cream,-.131,.314,.172,.062,.101,.013).rotation.z=.19
        box(g,red,-.131,.326,.18,.033,.033,.007).rotation.z=.81
      }
    }else if(id===6){
      tube(g,0x853940,0,.474,.014,.161,.083)
      box(g,0xa43241,.061,.32,.167,.067,.301,.045).rotation.z=.195
      box(g,cream,.084,.218,.198,.073,.022,.014)
    }
    if (id === 1 || id === 4) {
      line(g, 0x513722, [-0.19, 0.453, 0.058], [0.18, -0.016, 0.079], 0.016)
      box(g, 0x673e25, 0.196, -0.046, 0.029, 0.105, 0.219, 0.24, 1)
      box(g, 0x845633, 0.242, 0.003, 0.029, 0.033, 0.096, 0.23)
    }
    return
  }
  loft(
    g,
    web,
    [
      [0.09, 0.184, 0.141],
      [0.122, 0.188, 0.149],
      [0.252, 0.208, 0.168],
      [0.386, 0.21, 0.151],
      [0.448, 0.186, 0.132],
      [0.479, 0.154, 0.117],
    ],
    0.015,
  )
  for (const d of sides) {
    box(g, black, 0, 0.28, 0.144 * d, 0.327, 0.344, 0.051, 1)
    box(g, 0x303942, 0, 0.28, 0.165 * d, 0.31, 0.326, 0.034, 1)
    patch(g, 0.383, 0.186 * d)
    for (let row = 0; row < 4; row++) box(g, web, 0, 0.17 + 0.046 * row, 0.184 * d, 0.3, 0.021, 0.007)
    box(g, web, 0.143 * d, 0.461, 0.002, 0.071, 0.096, 0.219, 1)
    box(g, steel, 0.143 * d, 0.478, 0.112, 0.055, 0.039, 0.016)
    box(g, black, 0.143 * d, 0.478, 0.122, 0.041, 0.02, 0.008)
    for (let j = 0; j < 3; j++) box(g, black, 0.193 * d, 0.193 + 0.039 * j, 0, 0.023, 0.024, 0.187)
  }
  for (let j = -1; j <= 1; j++) {
    const pouch = group(g, 0.104 * j, 0.192, 0.185)
    box(pouch, 0x242b30, 0, 0, 0, 0.096, 0.174, 0.071, 1)
    box(pouch, 0x39424a, 0, 0.042, 0.039, 0.09, 0.071, 0.02, 1)
    box(pouch, web, 0, 0.001, 0.05, 0.026, 0.113, 0.01)
    box(pouch, steel, 0, -0.036, 0.056, 0.02, 0.013, 0.004)
  }
  const radio = group(g, -0.181, 0.35, 0.115)
  radio.rotation.z = 0.14
  box(radio, rubber, 0, 0, 0, 0.062, 0.136, 0.065, 1)
  line(radio, black, [-0.02, 0.052, 0], [-0.032, 0.211, 0.001], 0.005)
  for (let j = 0; j < 4; j++) box(radio, steel, 0, 0.012 * j - 0.013, 0.034, 0.041, 0.004, 0.004)
  box(radio, 0x72bc96, 0.015, 0.049, 0.036, 0.008, 0.006, 0.004)
  loft(g, black, [
    [0.002, 0.191, 0.15],
    [0.069, 0.192, 0.149],
  ])
  box(g, seam, 0, 0.032, 0.155, 0.089, 0.059, 0.016)
  box(g, rubber, 0, 0.032, 0.166, 0.062, 0.036, 0.007)
  for (const d of sides) {
    box(g, web, d * 0.191, 0.029, 0, 0.085, 0.121, 0.124, 1)
    box(g, black, d * 0.205, 0.047, 0, 0.07, 0.056, 0.133, 1)
  }
}
// Non-interactive prop with a recognisable stock, copper-brown furniture and curved magazine.
function longGun(g: T.Group) {
  const walnut = 0x824220,
    wood = 0xad5c2b
  box(g, black, 0, 0, 0, 0.266, 0.079, 0.053, 1)
  box(g, 0x353d44, 0.014, 0.037, 0, 0.24, 0.033, 0.052, 1)
  box(g, steel, -0.035, 0.061, 0, 0.08, 0.014, 0.039)
  box(g, black, -0.068, 0.074, 0, 0.026, 0.016, 0.029)
  box(g, walnut, -0.232, 0.004, 0, 0.196, 0.068, 0.05, 1).rotation.z = 0.09
  box(g, walnut, -0.285, -0.028, 0, 0.116, 0.07, 0.049, 1).rotation.z = 0.26
  box(g, black, -0.342, -0.013, 0, 0.015, 0.111, 0.055)
  box(g, walnut, -0.079, -0.072, 0, 0.042, 0.098, 0.037, 1).rotation.z = -0.28
  box(g, steel, 0.31, 0.009, 0, 0.39, 0.021, 0.023)
  box(g, black, 0.373, 0.024, 0, 0.044, 0.061, 0.03)
  box(g, black, 0.479, 0.044, 0, 0.019, 0.065, 0.027)
  box(g, black, 0.513, 0.008, 0, 0.051, 0.031, 0.03)
  box(g, steel, 0.238, 0.046, 0, 0.254, 0.02, 0.023)
  box(g, wood, 0.223, -0.004, 0, 0.184, 0.057, 0.061, 1)
  box(g, walnut, 0.216, 0.041, 0, 0.147, 0.03, 0.054, 1)
  for (let j = 0; j < 4; j++) box(g, black, 0.17 + j * 0.032, 0.026, 0, 0.018, 0.012, 0.057)
  for (let j = 0; j < 8; j++) {
    const a = j * 0.123
    box(
      g,
      0x1c2126,
      0.056 + 0.21 * (1 - Math.cos(a)),
      -0.043 - 0.21 * Math.sin(a),
      0,
      0.071,
      0.034,
      0.047,
    ).rotation.z = a
    for (const d of sides)
      box(
        g,
        0x363d40,
        0.056 + 0.21 * (1 - Math.cos(a)),
        -0.043 - 0.21 * Math.sin(a),
        d * 0.024,
        0.015,
        0.032,
        0.002,
      ).rotation.z = a
  }
  for (const d of sides) {
    for (let i = 0; i < 3; i++) ball(g, steel, -0.116 + 0.025 * i, 0, d * 0.028, 0.0045)
    line(g, steel, [-0.048, -0.009, d * 0.026], [0.077, 0.015, d * 0.026], 0.005)
  }
}
function glove(g: T.Group, c: number) {
  ball(g, c, 0, 0, 0, 0.049, 0.049, 0.051)
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.021
    box(g, c, x, -0.005, 0.034, 0.021, 0.068, 0.044, 1)
    box(g, 0x363e46, x, 0.015, 0.055, 0.016, 0.021, 0.009)
  }
  ball(g, c, -0.029, 0.026, 0, 0.026, 0.024, 0.048).rotation.z = 0.55
}

// Entrance timing and walking routes are evaluated with the room clock.
export function arrival(j: number, age: number) {
  const side = j - 1,
    delay = [0.06, 0.23, 0.45][j],
    f = clamp((age - delay) / 2.75, 0, 1)
  const k = f * (1.42 - 0.42 * f)
  return {
    x: side * (8.3 - 5.69 * k) + (j === 1 ? -0.15 : 0),
    z: -25.47 - 0.15 * (j % 2) + (j === 1 ? 6.9 * (1 - k) : -0.6 * (1 - k)),
    stride: fade(0, 0.15, f) * (1 - fade(0.82, 1, f)),
    yaw: pi + side * (0.18 + 1.28 * (1 - fade(0.65, 1, f))),
  }
}
export { pedestrianPath } from '../shared/sidewalk'
function rainCanopy(g: T.Group, fabric: number) {
  const top = group(g, 0.125, 0, -0.12)
  loft(top, fabric, [[0.82, 0.59, 0.59], [0.9, 0.51, 0.51], [0.996, 0.34, 0.34], [1.06, 0.05, 0.05]], 0, 10)
  tube(g, steel, 0, 0.4, 0, 0.012, 0.887)
  tube(g, black, 0, -0.029, 0, 0.022, 0.17)
  tube(top, black, 0, 1.072, 0, 0.022, 0.076)
  for (let k = 0; k < 10; k++) {
    const a = k * Math.PI / 5
    const x = Math.sin(a), z = Math.cos(a)
    line(top, 0xf8dcb5, [0.34 * x, 0.999, 0.34 * z], [0.51 * x, 0.903, 0.51 * z], 0.006)
    line(top, 0xf8dcb5, [0.51 * x, 0.903, 0.51 * z], [0.59 * x, 0.82, 0.59 * z], 0.006)
    line(top, 0xf8dcb5, [0.59 * x, 0.82, 0.59 * z], [0.59 * Math.sin(a + Math.PI / 5), 0.82,
      0.59 * Math.cos(a + Math.PI / 5)], 0.014)
  }
}
export class StreetPerson {
  root = new T.Group()
  hips = group(this.root, 0, 1, 0)
  torso = group(this.hips)
  head = group(this.torso, 0, 0.681, 0.018)
  thighs: T.Group[] = []
  shins: T.Group[] = []
  feet: T.Group[] = []
  arms: T.Group[] = []
  sleeves: T.Group[] = []
  hands: T.Group[] = []
  private mouth?: T.Mesh
  private lids?: T.Mesh
  private canopy?: T.Mesh
  private tote?: T.Mesh
  rifle?: T.Mesh
  phone?: T.Group
  right = new T.Vector3()
  left = new T.Vector3()
  private shoulder = new T.Vector3()
  private elbow = new T.Vector3()
  private axis = new T.Vector3(0, -1, 0)
  private v = new T.Vector3()
  constructor(
    public role: 'officer' | 'walker',
    public id: number,
    neutral=false,
  ) {
    const armed = role === 'officer',
      c = armed ? cloth[id] : coats[id],
      denim = armed ? darken(c, 0.78) : trousers[id],
      k = role + id+(neutral?" plain":"")
    this.root.name = armed ? 'SWAT officer' : 'Pedestrian'
    const h = armed ? [1.006, 1.04, 0.981][id] : walkerScale[id]
    this.root.scale.set(armed ? [1.02, 1.05, 0.97][id] : [1.05, 0.89, 1.05, 0.91, 0.97, 1, 0.9, 1.02][id], h, h)
    shade(this.root, 0, 0.035, 0.35, 0.226, 0.012)
    part(this.torso, k + ' jacket', (g) => jacket(g, id, armed,neutral))
    part(this.head, k + ' head', (g) => (armed ? helmet(g, id) : civilianHead(g, id,neutral)))
    part(this.hips, k + ' hips', (g) =>
      loft(
        g,
        denim,
        [
          [-0.169, 0.144, 0.098],
          [-0.119, 0.189, 0.134],
          [-0.06, 0.194, 0.141],
          [0.018, 0.181, 0.132],
        ],
        0.016,
      ),
    )
    sides.forEach((d, j) => {
      const t = group(this.hips, d * 0.102, -0.079),
        shin = group(t, 0, -0.437),
        foot = group(shin, 0, -0.391)
      this.thighs.push(t)
      this.shins.push(shin)
      this.feet.push(foot)
      part(t, k + ' thigh' + j, (g) => {
        loft(
          g,
          denim,
          [
            [-0.476, 0.061, 0.061, 0.008],
            [-0.439, 0.075, 0.081, 0.011],
            [-0.402, 0.077, 0.08],
            [-0.39, 0.083, 0.08],
            [-0.334, 0.075, 0.083],
            [-0.264, 0.085, 0.089],
            [-0.163, 0.094, 0.108],
            [-0.066, 0.101, 0.121],
            [-0.015, 0.099, 0.112],
            [0.044, 0.076, 0.083],
          ],
          0.044,
        )
        if (armed) {
          box(g, web, d * 0.077, -0.244, 0.008, 0.06, 0.16, 0.142, 1)
          box(g, seam, d * 0.104, -0.205, 0.008, 0.018, 0.046, 0.138)
          box(g, black, d * 0.109, -0.237, 0.008, 0.009, 0.052, 0.034)
          tube(g, rubber, 0, -0.369, 0, 0.085, 0.035)
        }
      })
      part(shin, k + ' shin', (g) => {
        loft(
          g,
          denim,
          [
            [-0.383, 0.058, 0.058],
            [-0.344, 0.073, 0.073],
            [-0.316, 0.071, 0.071],
            [-0.306, 0.078, 0.075],
            [-0.255, 0.066, 0.079, -0.004],
            [-0.164, 0.074, 0.083, -0.008],
            [-0.122, 0.08, 0.086, -0.009],
            [-0.081, 0.074, 0.077],
            [-0.066, 0.08, 0.083],
            [0.006, 0.07, 0.072],
            [0.057, 0.057, 0.059],
          ],
          0.049,
        )
        if (armed) {
          box(g, black, 0, -0.014, 0.07, 0.132, 0.145, 0.056, 1)
          box(g, 0x374047, 0, -0.014, 0.099, 0.107, 0.117, 0.02, 1)
          for (let r = 0; r < 3; r++) box(g, web, 0, -0.039 + r * 0.023, 0.11, 0.074, 0.006, 0.005)
          tube(g, black, 0, -0.098, 0, 0.086, 0.027)
          tube(g, rubber, 0, -0.307, 0, 0.075, 0.129, 0.87)
        }
      })
      part(foot, armed ? 'boot' : 'trainer' + (id % 2), (g) => {
        box(g, armed ? black : 0xc7c6bd, 0, -0.073, 0.056, 0.146, 0.038, 0.302, 1)
        const upper = armed ? 0x24272b : id % 2 ? 0xe4ddd3 : 0x2e3543
        box(g, upper, 0, -0.035, 0.056, 0.143, 0.08, 0.287, 1)
        box(g, upper, 0, 0.004, 0.013, 0.134, 0.103, 0.184, 1)
        for (let i = 0; i < 4; i++)
          line(
            g,
            armed ? steel : 0x9a9b9d,
            [-0.05, 0.051 - i * 0.013, 0.075 + i * 0.015],
            [0.05, 0.051 - i * 0.013, 0.075 + i * 0.015],
            0.004,
          )
      })
      this.arms.push(group(this.torso))
      this.sleeves.push(group(this.torso))
      this.hands.push(group(this.torso))
      part(this.arms[j], k + ' upper' + d, (g) => {
        loft(
          g,
          c,
          [
            [-1.14, 0.049, 0.052],
            [-1, 0.068, 0.072],
            [-0.89, 0.072, 0.077],
            [-0.84, 0.077, 0.072],
            [-0.75, 0.073, 0.078],
            [-0.65, 0.082, 0.079],
            [-0.44, 0.08, 0.085],
            [-0.23, 0.088, 0.099],
            [0, 0.081, 0.09],
            [0.14, 0.067, 0.077],
            [0.225, 0.039, 0.048],
            [0.237, 0.019, 0.03],
          ],
          0.02,
        )
        if (armed) {
          box(g, web, d * 0.074, -0.378, 0, 0.029, 0.44, 0.133, 1)
          box(g, black, d * 0.09, -0.35, 0, 0.009, 0.254, 0.085)
          for (let k = 0; k < 3; k++) box(g, pewter, d * 0.096, -0.255 - k * 0.055, 0, 0.004, 0.021, 0.074)
          box(g, black, 0, -0.939, -0.047, 0.13, 0.385, 0.094, 1)
        }
      })
      part(this.sleeves[j], k + ' sleeve', (g) => {
        loft(
          g,
          c,
          [
            [-0.98, 0.047, 0.048],
            [-0.85, 0.054, 0.055],
            [-0.8, 0.064, 0.068],
            [-0.63, 0.058, 0.058],
            [-0.56, 0.065, 0.068],
            [-0.29, 0.073, 0.077],
            [-0.169, 0.078, 0.074],
            [-0.08, 0.069, 0.072],
            [0.02, 0.067, 0.068],
            [0.13, 0.048, 0.048],
          ],
          0.047,
        )
        tube(g, armed ? black : darken(c, 0.57), 0, -0.903, 0, 0.055, 0.19)
      })
      part(this.hands[j], armed ? 'glove' : 'palm' + id, (g) => {
        if (armed) glove(g, black)
        else {
          ball(g, skin[id], 0, -0.02, 0.004, 0.028, 0.044, 0.041)
          ball(g, skin[id], 0.015, -0.008, 0.038, 0.017, 0.036, 0.016)
          for (let i = 0; i < 4; i++) {
            const finger = ball(
              g,
              skin[id],
              0.002,
              -0.071 + 0.006 * Math.abs(i - 1),
              -0.027 + i * 0.019,
              0.013,
              0.041 - 0.004 * Math.abs(i - 1),
              0.0105,
            )
            finger.rotation.x = 0.25
          }
        }
      })
    })
    if (armed) this.rifle = part(this.torso, 'AK-47 • carried prop', longGun, metal)
    else {
      this.phone = group(this.torso)
      part(this.phone, 'handset', (g) => {
        box(g, black, 0, 0, 0, 0.018, 0.151, 0.077, 1)
        box(g, 0x86bad0, -0.01, 0, 0, 0.004, 0.129, 0.064)
        ball(g, steel, 0.009, 0.054, 0.021, 0.003, 0.009, 0.009)
      })
      this.phone.visible = false
    }
    this.pose(0, 0)
  }
  express(key: number, ms: number, speech: number) {
    if (this.rifle) return
    const {blink,mouth,nod,shape}=expression(key,ms,speech)
    if(blink>.045){
      const skinTone=skin[this.id]
      const lids = this.lids ??= part(this.head,'walker'+this.id+' blink',g=>{
        for(const d of sides){
          const eye=group(g,d*.034,0,.092)
          eye.rotation.y=d*.34
          ball(eye,darken(skinTone,.87),0,0,.0058,.017,.0063,.004)
          line(eye,darken(skinTone,.36),[-.014,-.003,.008],[.014,-.003,.008],.0014)
        }
      })
      lids.visible=true
      lids.scale.y=blink
      lids.position.y=.0133-.0064*blink
    }
    this.head.rotation.x+=nod
    if(mouth>.018){
      const aperture=this.mouth ??= part(this.head,'talking mouth',g=>{
        ball(g,0x512a2a,0,0,0,.022,.0106,.004)
        ball(g,0x311e24,0,0,.001,.02,.0088,.0042)
        ball(g,0x9a504e,0,-.0054,.003,.012,.002,.0017)
        ball(g,0xe8d2b6,0,.0046,.003,.014,.0024,.0023)
      })
      aperture.visible=true
      aperture.scale.set(shape,.22+.86*mouth,1)
      aperture.position.set(0,-.062-.0041*mouth,.1058)
    }
  }
  private segment(a: T.Group, from: T.Vector3, to: T.Vector3) {
    a.position.copy(from)
    this.v.subVectors(to, from)
    a.scale.y = this.v.length()
    a.quaternion.setFromUnitVectors(this.axis, this.v.normalize())
  }
  pose(phase: number, stride: number, calling = 0, look = 0, escort = 0, opening = 0, greeting=0, cheer=false, performer=0,gesture=-1,routine?:import('../shared/stories').Routine, talking = 0, weather?: Shelter, bag = false) {
    if (this.mouth) this.mouth.visible=false
    if (this.lids) this.lids.visible=false
    if (this.canopy) this.canopy.visible = false
    if (this.tote) this.tote.visible = false
    const wave = Math.sin(phase) * stride,
      armed = !!this.rifle
    this.hips.position.y = 1 - 0.046 * stride * (1 - Math.abs(wave))
    this.torso.rotation.set((armed ? 0.089 : 0.023) + 0.075 * stride, 0.062 * wave, 0.018 * wave)
    this.head.rotation.set(
      0.035 * Math.cos(phase * 0.45) - this.torso.rotation.x * 0.65,
      look + 0.06 * Math.sin(phase * 0.34),
      -0.064 * calling,
    )
    this.torso.rotation.x += 0.22 * opening
    if (this.rifle) {
      if (escort > 0.01) {
        this.rifle.position.set(0.018, 0.22, -0.244)
        this.rifle.rotation.set(0, 0, -1.08)
      } else {
        this.rifle.position.set(0.016, 0.21 + 0.008 * Math.sin(phase), 0.316)
        this.rifle.rotation.set(0, -0.23, -0.42 + wave * 0.05)
      }
      this.rifle.updateMatrix()
    }
    for (let j = 0; j < 2; j++) {
      const d = sides[j],
        swing = wave * d,
        knee = Math.max(0, Math.cos(phase) * d) * stride * 0.68
      this.thighs[j].rotation.set(-swing * 0.515 - 0.61 * knee - 0.047, 0, d * (armed ? 0.135 : 0.04))
      this.shins[j].rotation.x = knee + 0.09
      this.feet[j].rotation.x = 0.4 * swing - 0.15 * knee - 0.04
      const wrist = j === 0 ? this.right : this.left
      this.shoulder.set(d * 0.214, 0.426, 0.003)
      if (this.rifle && !escort) {
        wrist.set(j ? 0.219 : -0.078, j ? -0.018 : -0.064, 0.002).applyMatrix4(this.rifle.matrix)
        this.elbow.set(d * (j ? 0.274 : 0.315), j ? 0.109 : 0.136, j ? 0.111 : -0.008)
      } else {
        this.elbow.set(d * 0.264, 0.115, -0.013 - 0.144 * swing)
        wrist.set(d * 0.258, -0.14 + 0.068 * Math.abs(wave), 0.087 - 0.296 * swing)
        if (calling && j === 0) {
          this.elbow.lerp(this.v.set(-0.314, 0.35, 0.172), calling)
          wrist.lerp(this.v.set(-0.138, 0.637, 0.021), calling)
        }
        if (calling && j === 1) {
          const gesture = calling * fade(0.08, 0.39, look)
          this.elbow.lerp(this.v.set(0.3, 0.17, 0.08), gesture)
          wrist.lerp(this.v.set(0.25, 0.23, 0.33), gesture)
        }
        if (escort && j === 1) {
          this.elbow.set(0.273, 0.156, 0.127)
          wrist.set(0.246, 0.31, 0.376)
        }
      }
      if(greeting>0 && !armed && (j===1||cheer)){
        const swing=Math.sin(phase*1.65)
        this.elbow.lerp(this.v.set(.342*d,.322+.063*swing,.177),greeting)
        wrist.lerp(this.v.set((.42+.092*swing)*d,.612+.038*swing,.26),greeting)
        if(j===1)this.head.rotation.z+=swing*greeting*.096
      }
      if (talking && !armed && !performer && !calling) {
        const emphasis=.5+.5*Math.cos(phase*.527+this.id+2.75*j)
        const amount=talking*(j===this.id%2?.9:.55)
        this.elbow.lerp(this.v.set(.282*d,.185+.043*emphasis,.107),amount)
        wrist.lerp(this.v.set(d*(.281-.108*emphasis),.25+.17*emphasis,.368),amount)
        if(!j){
          this.torso.rotation.y+=talking*.064*Math.sin(phase*.24)
          this.torso.rotation.x+=talking*.031*(.5+emphasis)
          this.head.rotation.z+=talking*.064*Math.sin(phase*.28)
        }
      }
      if (opening && j === 0) {
        this.elbow.lerp(this.v.set(-0.26, 0.16, 0.27), opening)
        wrist.lerp(this.v.set(-0.04, 0.19, 0.58), opening)
      }
      if(!armed&&!performer){
        // Keep the hand on the prop while the body and gaze continue to move.
        if(routine==='photo'){
          this.elbow.set(d*.262,.306,.202)
          wrist.set(d*.061,.523+.009*Math.sin(phase*.51),.425)
          if(!j)this.head.rotation.x+=.095
        }else if(routine==='check'){
          this.elbow.set(d*.255,j?.145:.217,.118)
          wrist.set(j?.045:-.055,.265+j*.03,.302)
          if(!j)this.head.rotation.x+=.34
        }else if(routine==='look'){
          if(!j)this.head.rotation.y+=.425*Math.sin(phase*.32)
          else {this.elbow.set(.371,.422,.186);wrist.set(.102,.766,.193)}
        }else if(routine==='flinch'){
          this.elbow.set(d*.26,.296,.235)
          wrist.set(d*.156,.533,.37)
          if(!j){
            this.torso.rotation.x-=.16
            this.head.rotation.x+=.19
            this.hips.position.y-=.064
          }
        } else if (!calling && !opening && !cheer && (!routine || routine === 'walk' || routine === 'wave')) {
          if (weather === 'umbrella' && j === 0) {
            const color = this.id % 3
            const umbrella = this.canopy ??= part(this.torso, 'rain canopy ' + color,
              g => rainCanopy(g, [0x157779, 0xb93649, 0xe29027][color]))
            this.elbow.set(-0.261, 0.12, 0.117)
            wrist.set(-0.23, 0.258 + 0.013 * wave, 0.285)
            umbrella.position.copy(wrist)
            umbrella.rotation.set(-0.098, 0, -0.078 + 0.018 * wave)
            umbrella.visible = true
          } else if (weather === 'shiver' && !talking && !greeting) {
            const shake = Math.cos(phase * 2.7) * 0.011
            this.elbow.set(d * 0.213, 0.15, 0.125)
            wrist.set(-d * 0.147, 0.301 + 0.037 * d + shake, 0.202 + 0.018 * d)
            if (!j) {
              this.head.rotation.x += 0.18 + shake
              this.torso.rotation.x += 0.073 + shake
            }
          } else if ((weather === 'brim' || weather === 'mist') && j === 0 && !talking) {
            this.elbow.set(-0.354, 0.502, 0.167)
            wrist.set(-0.113, 0.788, weather === 'mist' ? 0.203 : 0.103)
            this.head.rotation.x += weather === 'mist' ? -0.03 : 0.13
          }
        }
      }
      if(performer===9){
        // Fingertips stay on the fretboard. The other arm strums across the strings.
        const pick=Math.sin(phase*1.76)
        this.elbow.set(d*.297,j?.122:.207,j?.031:.106)
        if(j)wrist.set(.325+.039*Math.cos(phase*.51),.291+.009*Math.cos(phase*.51),.251)
        else wrist.set(-.087+.018*pick,.223-.064*pick,.329)
        this.head.rotation.x+=.046+.023*Math.sin(phase*.866)
      }else if(performer===8&&j===0){
        this.elbow.set(-.31,.2,.13)
        wrist.set(-.125,.416,.293)
      }else if(performer===10){
        const side=gesture<0?.16*Math.sin(phase*.5):gesture===0?-.23:gesture===1?.23:0
        const up=gesture<0?.11*Math.cos(phase*.52):gesture===2?.29:gesture===3?-.24:0
        this.elbow.set(d*.312+side*.56,.18+up*.8,.11)
        wrist.set(.223*d+side,.397+up,.373)
      }else if(performer===11&&j===0){
        this.elbow.set(-.31,.187,.074)
        wrist.set(-.35,.028,.204)
      }else if(performer===12&&j===0){
        this.elbow.set(-.29,.116,.077)
        wrist.set(-.231,.227,.348)
      }
      if (bag && j === 1 && !armed && !performer) {
        this.elbow.set(0.294, 0.109, -0.034 - 0.084 * swing)
        wrist.set(0.346, -0.143 + 0.021 * Math.abs(wave), 0.055 - 0.139 * swing)
        const parcel = this.tote ??= part(this.torso, 'shopper tote', g => {
          box(g, 0xe7b77d, 0, -0.32, 0, 0.183, 0.354, 0.325)
          box(g, 0x288584, 0, -0.442, 0, 0.191, 0.101, 0.331)
          box(g, 0x1d5f62, 0.095, -0.28, 0, 0.013, 0.115, 0.115).rotation.x = Math.PI / 4
          for (const side of [-1, 1]) {
            line(g, 0x864e30, [0, 0, 0], [0, -0.17, 0.093 * side], 0.012)
          }
        })
        parcel.position.copy(wrist)
        parcel.rotation.x = -0.17 * swing
        parcel.visible = true
      }
      this.segment(this.arms[j], this.shoulder, this.elbow)
      this.segment(this.sleeves[j], this.elbow, wrist)
      this.hands[j].position.copy(wrist)
      this.hands[j].rotation.z = armed && !escort ? -0.44 : talking && !performer ? -d*.8*talking : 0
    }
    if (this.phone) {
      this.phone.visible = calling > 0.03 || routine==='photo'
      this.phone.position.copy(this.right)
      this.phone.position.x += 0.035
      this.phone.position.y += 0.034
      this.phone.rotation.set(routine==='photo'?.06:-.24,routine==='photo'?Math.PI/2:0,routine==='photo'?Math.PI/2:0)
    }
  }
}
