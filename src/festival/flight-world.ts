import * as T from 'three'
import { box, group, ball, line, ring, tube } from '../art'
import { crossDistance, crossRoads, ridgeZ, rise, streets } from '../../shared/blocks'
import { roadZ } from '../../shared/road'
import { places } from '../../shared/city'
import {
  airDistance,
  airport,
  approach,
  balloonRadius,
  cargo,
  clamp,
  cruise,
  delta,
  distance,
  ease,
  gates,
  gusts,
  nearestPad,
  padById,
  pads,
  range,
  takeoff,
  touchdown,
  type AirPoint,
  type Pad,
  type Point,
} from '../../shared/festival/flight-map'
import type { Pilot } from '../../shared/festival/flight'
import { Apron } from './flight-hangar'
import {
  amber,
  Batch,
  black,
  charcoal,
  Chopper,
  cos,
  cyan,
  Cockpit,
  Kit,
  light,
  navy,
  orange,
  PI,
  print,
  red,
  sin,
  steel,
  tau,
  type Brush,
  type Frame,
} from './flight-rig'

function dice(seed: number) {
  return () => (seed = Math.imul(seed, 48271) >>> 0) / 4294967296
}
const mix = T.MathUtils.lerp
const salt = 0xe7debf,
  pine = 0x347265
const ground = (x: number, z: number) => rise(z) * (1 - ease((x - 1460) / 124) * ease((z + 724) / 116))
const coast = (x: number) => 14 + 7 * sin(x * 0.0074) + 3.8 * sin(x * 0.0331)
const west = -195,
  north = -963,
  width = 2250,
  depth = 978
function earth(c: Brush, pixels: number) {
  const random = dice(843321)
  c.scale(pixels / width, c.canvas.height / depth)
  c.translate(-west, -north)
  c.fillStyle = '#739556'
  c.fillRect(west, north, width, depth)
  for (let k = 0; k < 2500; k++) {
    const x = random() * width + west,
      z = random() * depth + north
    c.fillStyle = z < -576 ? (k % 2 ? '#3e704b5c' : '#3f7d66a3') : k % 2 ? '#d8b16d39' : '#315e5269'
    c.beginPath()
    c.ellipse(x, z, 11 + 79 * random(), 5 + 36 * random(), 0, 0, tau)
    c.fill()
  }
  c.fillStyle = '#d2ae76'
  c.fillRect(west, -10, width, 38)
  const roads = [...streets, -34]
  function pave(z: number, x: number, w: number, h: number) {
    c.fillStyle = '#afa58e'
    c.fillRect(x - w * 0.5, z - h * 0.5, w, h)
    c.fillStyle = '#414b58'
    c.fillRect(x - w * 0.5, z - h * 0.5 + 3, w, h - 6)
  }
  for (const z of streets) pave(z, 944, 1740, 21)
  for (let x = -64; x < 1910; x += 2) pave(roadZ(x), x, 2.45, 21)
  for (const x of crossRoads) {
    const far = streets.at(-1)!,
      run = roadZ(x) - far
    c.fillStyle = '#414b58'
    c.fillRect(x - 7, far, 14, run)
    c.fillStyle = '#e9c275'
    for (let i = 0; i < run; i += 7) c.fillRect(x - 0.44, far + i, 0.98, 4)
  }
  for (const road of roads) {
    for (let x = road === -34 ? -30 : 82; x < 1822; x += 4) {
      const z = road === -34 ? roadZ(x) : road
      if (crossDistance(x) < 9) continue
      c.fillStyle = '#fff3ce'
      c.fillRect(x, z - 7, 4, 0.66)
      c.fillRect(x, z + 6.8, 4, 0.66)
      c.fillStyle = '#f5ca6f'
      c.fillRect(x, z - 0.33, 2.94, 0.68)
    }
  }
  c.fillStyle = '#ebe5d4'
  for (const x of crossRoads)
    for (const z of roads) {
      for (const s of [-1, 1])
        for (let j = -3; j <= 3; j++) {
          c.fillRect(x + s * 9 - 1.5, (z === -34 ? roadZ(x) : z) + j * 1.56, 3.02, 0.88)
        }
    }
  c.fillStyle = '#727277'
  c.fillRect(1573, -579, 246, 58)
  for (let k = 0; k < 7500; k++) {
    c.fillStyle = k % 2 ? '#060b1321' : '#ffdf8621'
    c.fillRect(west + random() * width, north + random() * depth, random() * 8, random() * 2)
  }
}
function island(parent: T.Scene, kit: Kit, low: boolean) {
  const resolution = low ? 2048 : 3072
  const map = kit.surface(resolution, Math.floor((resolution * depth) / width), (c) => {
    earth(c, resolution)
    // Bake the footprints and low sun shadows in the same pass as the streets.
    // The highway grid and coloured scenery then travel as a single texture.
    districts(parent, kit, low, c)
  })
  const mat = kit.keep(new T.MeshBasicMaterial({ map }))
  const g = kit.keep(new T.PlaneGeometry(width, depth, 128, 128))
  g.rotateX(-PI * 0.5)
  const v = g.attributes.position
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i) + west + width * 0.5,
      z0 = v.getZ(i) + north + depth * 0.5
    const z = z0 > 0 ? (z0 / 15) * coast(x) : z0
    v.setXYZ(i, x, ground(x, z), z)
  }
  parent.add(new T.Mesh(g, mat))
  const surf = kit.keep(new T.MeshStandardMaterial({ color: 0x1d899b, roughness: 0.39 }))
  const sea = kit.plane(parent, surf, 944, -1.429, 875, 3800, 1810)
  sea.rotation.x = -PI / 2
  const decor = group(parent),
    batch = new Batch(kit, decor),
    random = dice(7894322)
  for (let k = 0; k < 680; k++) {
    const x = random() * 2070 - 92
    batch.box(
      k % 3 ? 0x66bdba : 0x8ec3bf,
      x,
      -1.29,
      coast(x) + random() * 390,
      1.45 + random() * 18,
      0.17,
      0.32 + random() * 0.54,
    )
  }
  for (let k = 0; k < 55; k++) {
    const x = random() * 1933 - 64,
      z = random() * 320 + 36
    const size = random() * 0.81 + 0.54
    batch.box(0xf3dbc0, x, -0.21, z, 8 * size, 2.227 * size, 3.03 * size)
    batch.box(k % 3 ? navy : red, x, -0.68, z, 8.15 * size, 1.2 * size, 3.08 * size)
    batch.box(0xe2e7da, x - 1, 0.913, z, 3.34 * size, 2.1 * size, 2.24 * size)
    batch.box(navy, x - 1, 1.448, z, 3.39 * size, 0.645 * size, 2.29 * size)
    batch.shape(1, black, x, 3.47, z, 0.082, 7, 0.082)
  }
  for (let i = 0; i < 43; i++) {
    const x = i * 58 - 214,
      h = 146 + 108 * random()
    batch.shape(3, i % 2 ? 0x58827e : 0x496974, x, h * 0.5, -937 - random() * 97, 149, h, 174)
    batch.shape(3, 0xf3e7d2, x, h * 0.914, -964, 29, h * 0.214, 35)
  }
  for (let i = 0; i < 46; i++) {
    const x = i * 48 - 158,
      z = -850 - 36 * random(),
      h = 76 + random() * 42
    batch.shape(2, 0x4c7761, x, 14, z, 98, h, 112)
  }
  for (let i = 0; i < 10; i++) {
    const x = 121 + i * 193,
      z = coast(x)
    batch.box(0xab6e4e, x, 0.089, z + 22, 7.8, 1.44, 57)
    batch.box(0x7c4433, x, 0.135, z + 48, 29, 1.65, 7.8)
    for (let j = 0; j < 8; j++)
      for (const s of [-1, 1]) batch.shape(1, 0xc9976c, x + 3.66 * s, 1, z + 6.95 * j, 0.389, 4.06, 0.389)
    if (i % 2 === 0) {
      batch.shape(1, light, x, 8.35, z + 46, 2.84, 16.01, 2.84)
      for (let j = 0; j < 3; j++) batch.shape(1, red, x, 3.14 + j * 5.7, z + 46, 2.899, 2.57, 2.899)
      batch.shape(1, black, x, 16.3, z + 46, 3.715, 0.589, 3.715)
      batch.shape(1, amber, x, 18.19, z + 46, 2.194, 3.134, 2.141)
      batch.shape(3, red, x, 20.86, z + 46, 3.589, 3.41, 3.589)
    }
  }
  batch.finish()
}

const wall = [
  0xb7523b, 0x438897, 0xb66649, 0xc59b58, 0xd1a787, 0x6b897a, 0x7e464d, 0x868da1, 0xc6c3a4, 0xb96850,
]
function districts(scene: T.Scene, kit: Kit, low: boolean, c: Brush) {
  const random = dice(849332)
  const tree = (b: Batch, x: number, z: number, scale: number) => {
    const y = ground(x, z)
    c.beginPath()
    c.ellipse(x + 1.369 * scale, z - 1.967 * scale, 2.377 * scale, 3.7 * scale, 0.473, 0, tau)
    c.fillStyle = '#13362969'
    c.fill()
    b.shape(1, 0x644c36, x, y + scale * 1.71, z, scale * 0.391, scale * 3.35, scale * 0.391)
    const spruce = z < ridgeZ
    b.shape(
      spruce ? 3 : 2,
      spruce ? pine : [0x669348, 0x507c4b, 0xb2a24c, 0xc37939][Math.floor(random() * 4)],
      x,
      y + 4.41 * scale,
      z,
      2.42 * scale,
      (spruce ? 6 : 2.841) * scale,
      2.59 * scale,
    )
  }
  for (let block = 0; block < 7; block++) {
    const b = new Batch(kit, scene),
      begin = -50 + block * 281
    const building = (
      x: number,
      z: number,
      w: number,
      h: number,
      d: number,
      sign: number,
      idx: number,
      focus = false,
    ) => {
      const y = ground(x, z),
        front = z - d * 0.5 * sign
      const cap = idx % 3 ? 0x435363 : 0x87594d
      const dx = w * 0.5,
        dz = d * 0.5,
        shadow = h * 0.676,
        offset = h * 0.41
      c.fillStyle = '#adac96'
      c.fillRect(x - dx - 1.325, z - dz - 1.325, w + 2.65, d + 2.65)
      c.beginPath()
      for (const [u, v] of [
        [0, 0],
        [offset, -shadow],
        [w + offset, -shadow],
        [w + offset, d - shadow],
        [w, d],
        [0, d],
      ])
        c.lineTo(x - dx + u, z - dz + v)
      c.closePath()
      c.fillStyle = '#13253e62'
      c.fill()
      c.fillStyle = '#2031386e'
      c.fillRect(x - dx - 0.413, z - dz - 0.413, w + 0.826, d + 0.826)
      c.fillStyle = '#bcb496'
      c.fillRect(x - w * 0.13, front + (sign < 0 ? 0 : -7.6), w * 0.26, 7.6)
      b.box(wall[idx % wall.length], x, y + h * 0.5, z, w, h, d)
      b.box(cap, x, y + h + 0.284, z, w + 0.6, 0.66, d + 0.53)
      const pitched = (idx % 3 === 1 || idx % 5 === 0) && !focus && h < 13.9 && z > ridgeZ
      if (pitched) {
        for (const s of [-1, 1]) {
          b.box(
            idx % 2 ? 0xb3462f : 0x324856,
            x + s * w * 0.248,
            y + h + 1.944,
            z,
            w * 0.613,
            0.524,
            d + 1.08,
            0,
            0,
            -s * 0.378,
          )
          b.box(
            idx % 2 ? 0x864239 : 0x475562,
            x + s * w * 0.214,
            y + h + 1.163,
            z,
            w * 0.432,
            1.714,
            d * 0.967,
          )
        }
        b.box(0x7e3f31, x - w * 0.244, y + h + 2.286, z - 3, 1.78, 5.144, 1.827)
        b.box(salt, x - w * 0.244, y + h + 4.896, z - 3, 2.114, 0.361, 2.162)
      } else {
        b.box(0x93a3a5, x + w * 0.165, y + h + 1.14, z - 1, w * 0.32, 1.52, d * 0.39)
        b.box(0x375665, x - w * 0.27, y + h + 0.721, z + 1, w * 0.178, 0.4, d * 0.527)
        if (h > 11 && idx % 2 === 0) {
          b.shape(1, 0xb69273, x - w * 0.175, y + h + 2.267, z + 0.072, 1.664, 3.24, 1.664)
          b.shape(3, navy, x - w * 0.175, y + h + 4.476, z + 0.072, 2.064, 1.551, 2.064)
        } else if (h > 14) {
          b.box(0x416878, x, y + h + 1.929, z, w * 0.764, 3.196, d * 0.749)
          b.box(0xc3d0d1, x, y + h + 3.81, z, w * 0.801, 0.644, d * 0.773)
          b.box(0x344552, x - 1.734, y + h + 5.747, z, 0.421, 3.459, 0.421)
          b.box(red, x - 1.734, y + h + 7.566, z, 0.761, 0.723, 0.718)
        }
      }
      const rows = Math.max(1, Math.min(6, Math.round((h - 1.615) / 3.18) + 1))
      for (let row = 0; row < rows; row++) {
        const y0 = y + 1.759 + ((h - 3.811) * row) / Math.max(1, rows - 1)
        const color = (row + idx) % 5 === 1 ? 0xffc175 : idx % 3 ? 0x233f55 : 0x3d6477
        b.box(color, x, y0, front - 0.025 * sign, w * 0.896, 1.569, 0.177)
        b.box((idx + row) % 6 === 5 ? 0xdeb67f : 0x234053, x, y0, z + dz * sign, w * 0.904, 1.472, 0.162)
        for (const s of [-1, 1]) b.box(color, x + s * dx, y0, z, 0.168, 1.47, d * 0.813)
      }
      for (let k = -1; k <= 1; k++) {
        b.box(
          idx % 2 ? wall[idx % wall.length] : 0xd6c7af,
          x + k * w * 0.244,
          y + h * 0.499,
          z,
          w * (idx % 3 ? 0.044 : 0.084),
          h * 0.963,
          d + 0.274,
        )
        if (!low || focus)
          b.box(wall[idx % wall.length], x, y + h * 0.472, z + k * d * 0.199, w + 0.253, h * 0.933, 0.655)
      }
      if (focus) {
        b.box(0x172d3c, x, y + 1.764, front - sign * 0.253, 3.49, 3.318, 0.45)
        b.box(0xdac69a, x, y + 0.142, front - sign * 0.937, w * 0.925, 0.28, 2.306)
        for (const s of [-1, 1]) {
          b.box(0x406378, x + s * 0.819, y + 1.985, front - sign * 0.518, 1.456, 2.35, 0.116)
          b.box(0xffc563, x + s * 0.227, y + 1.549, front - sign * 0.629, 0.084, 0.641, 0.144)
          b.box(0x2a4859, x + s * 4.672, y + 1.892, front - sign * 0.246, 4.732, 2.911, 0.383)
          b.box(0xffedb5, x + s * 4.694, y + 2.968, front - sign * 0.492, 4.469, 0.242, 0.146)
          b.box(0xe3cab7, x + s * 4.882, y + 1.912, front - sign * 0.487, 0.159, 2.794, 0.179)
          b.box(0xab694b, x + s * 6.001, y + 0.546, front - sign * 1.983, 1.349, 0.956, 1.284)
          b.shape(2, 0x568447, x + s * 6.001, y + 1.569, front - sign * 1.983, 0.787, 0.901, 0.719)
        }
        b.box(0xe6b568, x, y + 3.72, front - sign * 0.871, w * 0.92, 0.561, 2.149)
        for (let a = -5; a <= 5; a++)
          b.box(
            a % 2 ? 0xffefc4 : [red, 0x178c81, 0x2d5393][idx % 3],
            x + a * w * 0.083,
            y + 3.779,
            front - sign * 1.019,
            w * 0.082,
            0.421,
            2.314,
            0,
            sign * -0.155,
          )
        b.box(0x153245, x, y + 5.418, front - sign * 0.295, 9.61, 2.649, 0.405)
        if (idx === 48) {
          b.box(light, x, y + h + 3.975, z, 7.588, 7.389, 2.044)
          for (const s of [-1, 1]) {
            b.box(red, x, y + h + 3.968, z + s * 1.101, 1.68, 5.415, 0.179)
            b.box(red, x, y + h + 3.968, z + s * 1.101, 5.415, 1.68, 0.183)
          }
        } else if (idx === 49) {
          for (let k = -2; k <= 2; k++)
            b.shape(1, salt, x + k * 2.69, y + h * 0.51, front - 2.129 * sign, 0.493, h, 0.493)
          b.box(salt, x, y + h + 0.857, front - sign, w * 1.033, 1.279, 4.491)
          b.shape(2, 0x3f988e, x, y + h + 1.26, z, 6.02, 5.213, 6.02)
        }
      }
    }
    for (let k = 0; k < 9; k++) {
      const x = begin + k * 30.82
      if (crossDistance(x) < 18) continue
      for (const z0 of [-34, ...streets]) {
        if (z0 < -550 || (z0 <= ridgeZ && x > 1530)) continue
        const z = z0 === -34 ? roadZ(x) : z0
        for (const side of [-1, 1]) {
          if (
            places.some(
              (q) =>
                Math.abs(q.x - x) < 23.4 && Math.abs(q.road - z) < 21 && Math.sign(q.z - q.road) === side,
            )
          )
            continue
          const h = 6.19 + random() * (x > 609 && x < 1255 ? 16.4 : 9.31)
          building(x, z + side * 24.6, 15.91 + 6.15 * random(), h, 16.12, side, Math.floor(random() * 10))
          if (z < -66 && x + 17.45 < 1792 && crossDistance(x + 17.45) > 7.9)
            tree(b, x + 15.53, z + side * 14.6, 0.714 + 0.39 * random())
        }
      }
    }
    for (const q of places) {
      if (q.id === 47 || q.x < begin || q.x >= begin + 281 || q.road < ridgeZ) continue
      const s = Math.sign(q.z - q.road)
      building(q.x, q.road + s * 20, 15.989, (q.id % 4) * 1.31 + 7.77, 14, s, q.id, true)
    }
    for (let k = 0; k < (low ? 96 : 178); k++) {
      const x = begin + random() * 281,
        z = -(random() * 796 + 41)
      if (
        (x > 1536 && z < -482) ||
        crossDistance(x) < 13.5 ||
        Math.abs(z - roadZ(x)) < 38 ||
        streets.some((row) => Math.abs(z - row) < 38)
      )
        continue
      tree(b, x, z, 0.679 + random() * 1.16)
    }
    b.finish()
  }
}

// Sunset gradient and a sun disc follow the view, while two banks of clouds
// stay anchored in world space for visible depth during a hard turn.
function atmosphere(scene: T.Scene, kit: Kit) {
  const sky = new T.Mesh(
    kit.keep(new T.SphereGeometry(1370, 28, 14)),
    kit.keep(
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        vertexShader: `varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec3 ray;
    void main(){
      vec3 d=normalize(ray);
      float y=smoothstep(-.05,.83,d.y);
      vec3 col=mix(vec3(.99,.73,.48),vec3(.116,.48,.79),pow(y,.32));
      float sun=max(0.,dot(d,normalize(vec3(-.867,.288,.221))));
      col+=vec3(.44,.22,.101)*pow(sun,23.)+vec3(.91,.49,.18)*pow(sun,344.);
      col=mix(col,vec3(1.,.962,.764),smoothstep(.99913,.99929,sun));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`,
      }),
    ),
  )
  sky.renderOrder = -12
  scene.add(sky)
  const random = dice(9223),
    clouds = new Batch(kit, scene)
  for (let j = 0; j < 45; j++) {
    const x = random() * 2320 - 203,
      z = random() * 1330 - 966,
      y = 151 + random() * 161
    for (let k = 0; k < 5; k++) {
      const r = 15 + random() * 32
      clouds.shape(
        2,
        0xffeee5,
        x + 43 * k,
        y + random() * 17,
        z + random() * 26,
        2.04 * r,
        0.38 * r,
        1.14 * r,
      )
    }
  }
  clouds.finish()
  const sun = new T.DirectionalLight(0xffdfad, 2.27)
  sun.position.set(-0.51, 1.41, 0.718)
  scene.add(sun, new T.HemisphereLight(0xfff3da, 0xa6c6e6, 1.774))
  scene.fog = new T.FogExp2(0xffd6ab, 0.001713)
  return sky
}

function wheel(scene: T.Scene, kit: Kit) {
  const a = group(scene, 1261, 22, -24)
  const base = group(a),
    frame = group(a)
  for (const sign of [-1, 1]) {
    line(base, light, [0, 0, -3], [sign * 11, -23, -4], 0.661)
    ring(frame, red, 0, 0, sign * 1.7, 18, 0.33)
  }
  kit.pack(base)
  for (let i = 0; i < 16; i++) {
    const x = 18 * sin((tau * i) / 16),
      y = 18 * cos((tau * i) / 16)
    line(frame, 0xb5ccd0, [0, 0, 0], [x, y, 0], 0.174)
    box(frame, i % 2 ? red : amber, x, y, 0, 2.922, 2.84, 3.61)
  }
  kit.pack(frame)
  return frame
}

function balloon(scene: T.Scene, kit: Kit) {
  const root = group(scene),
    g = group(root)
  // A warning sphere around a striped parade balloon is the collision cue.
  ball(g, red, 0, 4, 0, 15, 17, 15)
  for (let k = 0; k < 6; k++) {
    const r = group(g)
    r.rotation.y = (k * PI) / 6
    ball(r, light, 0, 4, 0, 15.221, 17.121, 1.571)
  }
  tube(g, 0xf57b33, 0, -8.36, 0, 4.116, 10.44, 2.393)
  for (const s of [-1, 1]) line(g, black, [s * 3.8, -12, 0], [s * 2.96, -17, 0], 0.289)
  box(g, 0x995637, 0, -17, 0, 6.942, 4.006, 6.979)
  kit.pack(g)
  const aura = new T.Mesh(
    kit.keep(new T.SphereGeometry(balloonRadius, 17, 10)),
    kit.keep(new T.MeshBasicMaterial({ color: red, transparent: true, opacity: 0.112, depthWrite: false })),
  )
  root.add(aura)
  return root
}

function parcel(scene: T.Scene, kit: Kit) {
  const a = group(scene),
    g = group(a)
  ring(g, amber, 0, 0, 0, 12.3, 0.457)
  box(g, 0xe2a02d, 0, 0, 0, 9.682, 6.345, 3.115, 1)
  box(g, light, 0, 0, 0, 1.333, 6.451, 3.199)
  box(g, light, 0, 0, 0, 9.768, 1.345, 3.241)
  for (const s of [-1, 1]) ring(g, red, s * 1.17, 4.32, 0, 1.468, 0.554)
  kit.pack(g)
  return a
}

export class SkyRoute {
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(60, 1, 0.045, 1800)
  private kit = new Kit()
  private cockpit: Cockpit
  private apron: Apron
  private sky: T.Mesh
  private wheel: T.Group
  private parcel: T.Group[]
  private balloons: T.Group[]
  private target: T.Group
  private rings: T.Mesh[] = []
  private nearestMarker: T.Group
  private point = new T.Vector3()
  private placard?: T.Mesh
  private station = -1
  private cars: T.Group[] = []
  private focus?: Pilot
  private last = -1
  private previous = -1
  who = 0
  flying = false
  constructor(f: Frame) {
    const { scene, kit } = this
    this.sky = atmosphere(scene, kit)
    island(scene, kit, f.low)
    const gate = f.event.data.gate
    this.apron = new Apron(scene, kit, gate)
    this.cockpit = new Cockpit(kit, gate, Math.max(0, f.me))
    this.wheel = wheel(scene, kit)
    this.parcel = cargo.map(() => parcel(scene, kit))
    this.balloons = gusts(0).map(() => balloon(scene, kit))
    const base = (this.target = group(scene))
    const map = kit.surface(256, 256, (c) => {
      c.translate(128, 128)
      c.fillStyle = '#0d4646'
      c.beginPath()
      c.arc(0, 0, 128, 0, tau)
      c.fill()
      c.strokeStyle = '#70fbd4'
      c.lineWidth = 8
      c.beginPath()
      c.arc(0, 0, 117, 0, tau)
      c.stroke()
      print(c, 'H', 0, -5, 209, '#fff9d5', 127)
    })
    const mat = kit.keep(new T.MeshBasicMaterial({ map, alphaTest: 0.4 }))
    const mark = kit.plane(base, mat, 0, 0.178, 0, 12, 12)
    mark.rotation.x = -PI / 2
    this.nearestMarker = group(scene)
    this.nearestMarker.add(mark.clone())
    for (let k = 0; k < 3; k++) {
      const ring = new T.Mesh(
        kit.keep(new T.TorusGeometry(1, 0.019, 6, 48)),
        kit.keep(new T.MeshBasicMaterial({ color: cyan, transparent: true, depthWrite: false })),
      )
      ring.rotation.x = PI / 2
      base.add(ring)
      this.rings.push(ring)
    }
    const vehicle = new T.Group(),
      body = group(vehicle)
    box(body, red, 0, 0.81, 0, 4.33, 1.32, 1.954, 1)
    box(body, navy, 0, 1.51, 0, 2.418, 0.736, 1.747, 1)
    for (const s of [-1, 1])
      for (const d of [-1, 1])
        tube(body, black, s * 1.331, 0.436, d * 0.985, 0.414, 0.134).rotation.x = PI / 2
    kit.pack(body)
    for (let i = 0; i < 19; i++) {
      const car = vehicle.clone()
      this.cars.push(car)
      scene.add(car)
    }
  }
  project(f: Frame, p: Point, y: number) {
    const v = this.point.set(p.x, y, p.z).applyMatrix4(this.camera.matrixWorldInverse)
    if (v.z >= -0.04) return
    v.applyMatrix4(this.camera.projectionMatrix)
    return { x: (1 + v.x) * 0.5 * f.w, y: (1 - v.y) * 0.5 * f.h }
  }
  private destination(p: Pilot, pad: Pad, t: number) {
    const x = pad.x,
      z = pad.z,
      gap = distance(p, pad)
    this.target.position.set(x, 0, z)
    this.target.visible = this.flying
    for (let k = 0; k < this.rings.length; k++) {
      const ring = this.rings[k],
        a = (t * 0.00052 + k / 3) % 1
      ring.scale.setScalar(6 + clamp(gap * 0.044, 2, 26) * a)
      ring.position.y = 1 + a * clamp(gap * 0.162, 3, 45)
      ;(ring.material as T.MeshBasicMaterial).opacity = (1 - a) * 0.86
    }
    const near = nearestPad(p, p.target)
    this.nearestMarker.visible = this.flying && !!near && near.id !== pad.id
    if (near) this.nearestMarker.position.set(near.x, 0, near.z)
    if (pad.id !== this.station) {
      this.placard?.removeFromParent()
      const s = Math.sign(pad.exit - z)
      this.placard = this.kit.sign(
        this.scene,
        pad.name.toUpperCase(),
        '#16354a',
        '#ffe7a7',
        x,
        5.418,
        z + 12.416 * s,
        9.444,
        2.474,
        s > 0 ? PI : 0,
      )
      this.station = pad.id
    }
  }
  private move(f: Frame, p: Pilot) {
    const { camera } = this,
      t = f.time * 0.001
    const yard = p.mode === 'yard' || (p.mode === 'caught' && p.stamps < 3)
    this.flying = !yard
    const q = this.focus!
    const dt = clamp(t - this.last, 0, 0.093),
      fade = 1 - Math.exp(-19.05 * dt)
    const cut = this.last < 0 || this.previous !== this.who || distance(q, p) > 28 || q.mode !== p.mode
    this.previous = this.who
    this.last = t
    for (const key of ['x', 'y', 'z', 'speed', 'turn', 'vy'] as const)
      q[key] = mix(q[key], p[key], cut ? 1 : fade)
    q.yaw += delta(p.yaw - q.yaw) * (cut ? 1 : fade)
    q.mode = p.mode
    const tempo = f.reduced ? 0 : 1,
      steps = tempo * clamp(q.speed / 6.7)
    camera.aspect = f.w / f.h
    camera.fov = clamp(53 + Math.max(0, 1.56 - camera.aspect) * 35 + steps * 1.667, 47, 96)
    camera.updateProjectionMatrix()
    if (yard) {
      camera.position.set(q.x + 0.032 * steps * cos(t * 8.819), 1.811 + 0.041 * steps * sin(t * 17.638), q.z)
      const yaw = 0.167 * clamp((q.x - gates[f.event.data.gate]) / 12.6, -1, 1)
      camera.rotation.set(-0.108, yaw - 0.059 * q.turn, -0.024 * q.turn * tempo, 'YXZ')
    } else {
      const pad = padById(p.target)!
      const speed = clamp(Math.abs(q.speed) / cruise)
      const landing = p.mode === 'landed' ? 1 : p.mode === 'settle' ? clamp((f.time - p.at) / touchdown) : 0
      const close = clamp((135 - distance(q, pad)) / 112) * (1 - landing) * clamp(q.y / 45)
      const lineOfSight = Math.atan2(3.56 - q.y, 12.416)
      const pitch =
        mix(
          -0.146 - 0.086 * speed - 0.495 * close + 0.003 * q.vy,
          clamp(lineOfSight * 0.81, -1.041, 0.082),
          ease((landing - 0.333) / 0.361),
        ) +
        0.0027 * sin(t * 27.61) * tempo
      const roll = -q.turn * 0.196 * (f.reduced ? 0.21 : 1)
      camera.position.set(q.x, 1.864 + q.y + 0.027 * tempo * sin(t * 9.3), q.z)
      camera.rotation.set(pitch, -q.yaw, roll, 'YXZ')
    }
    this.sky.position.copy(camera.position)
    camera.updateMatrixWorld()
  }
  draw(f: Frame, follow = -1) {
    const { crew } = f.event.data
    const choose = crew.findIndex((p) => p.active && p.mode !== 'caught' && p.mode !== 'landed')
    this.who = crew[follow]?.active
      ? follow
      : crew[f.me]?.active
        ? f.me
        : choose >= 0
          ? choose
          : Math.max(
              0,
              crew.findIndex((p) => p.active),
            )
    const p = crew[this.who],
      t = f.time
    this.focus ??= { ...p }
    this.move(f, p)
    this.apron.draw(f, this.who)
    this.wheel.rotation.z = f.reduced ? 0 : t * 0.00018
    this.destination(p, padById(p.target)!, t)
    this.parcel.forEach((g, k) => {
      const obj = cargo[k]
      g.visible = this.flying && !(p.bags & (1 << k)) && airDistance(p, obj) < 470
      if (g.visible) {
        g.position.set(obj.x, obj.y + (f.reduced ? 0 : 1.45 * sin(t * 0.002 + k)), obj.z)
        g.lookAt(this.camera.position)
      }
    })
    gusts(t).forEach((obj, k) => {
      const g = this.balloons[k]
      g.visible = this.flying && airDistance(p, obj) < 620
      g.position.set(obj.x, obj.y, obj.z)
      g.rotation.z = f.reduced ? 0 : 0.152 * sin(t * 0.0026 + k)
    })
    this.cars.forEach((car, i) => {
      const z = streets[i % 4],
        x = 84 + ((t * 0.011 + 1691 + i * 474.34) % 1703)
      car.position.set(x, 0, z + (i % 2 ? 3 : -3))
      car.visible = distance(p, { x, z }) < 483
    })
    f.gl.render(this.scene, this.camera)
    this.cockpit.draw(f, p, this.who)
    return p
  }
  dispose() {
    this.apron.dispose()
    this.scene.clear()
    this.kit.dispose()
  }
}
