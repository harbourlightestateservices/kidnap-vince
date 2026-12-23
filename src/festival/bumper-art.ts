import * as T from 'three'
import { ball, batch, box, group, line, ring, tube } from '../art'
import {
  island,
  pad,
  post,
  pulseMs,
  radius,
  tideStarts,
  waveAt,
  type BumperState,
} from '../../shared/festival/bumper'
import { colors } from '../../shared/data'

export const tau = Math.PI * 2
export const midnight = 0x16203b,
  rubber = 0x16172c,
  shell = 0xfff3d4,
  cyan = 0x3ae1dd,
  berry = 0xd62b62,
  red = 0xfe4a4d,
  amber = 0xffb72f,
  plum = 0x5b3d83,
  steel = 0x94aaca
export const clamp = (n: number, l = 0, h = 1) => Math.min(h, Math.max(l, n))
export const smooth = (v: number) => T.MathUtils.smoothstep(v, 0, 1)
export const angle = (v: number) => Math.atan2(Math.sin(v), Math.cos(v))
export type BasinFrame = import('./view').ViewFrame<BumperState>
type Ctx = CanvasRenderingContext2D
import { ModelKit } from './kit'
export { ModelKit } from './kit'

function circle(c: Ctx, r: number, color: string, w = 0) {
  c.beginPath()
  c.arc(0, 0, r, 0, tau)
  if (w) {
    c.lineWidth = w
    c.strokeStyle = color
    c.stroke()
  } else {
    c.fillStyle = color
    c.fill()
  }
}
function polygon(c: Ctx, p: number[][], color: string) {
  c.beginPath()
  for (const [x, y] of p) c.lineTo(x, y)
  c.closePath()
  c.fillStyle = color
  c.fill()
}
function floorPaint(c: Ctx) {
  const s = c.canvas.width / 1600
  c.scale(s, s)
  c.translate(800, 800)
  const base = c.createRadialGradient(-170, -250, 45, 0, 0, 882)
  base.addColorStop(0, '#43538b')
  base.addColorStop(0.52, '#303b70')
  base.addColorStop(0.94, '#191e43')
  base.addColorStop(1, '#13192b')
  c.fillStyle = base
  c.fillRect(-810, -810, 1620, 1620)
  // Seamed enamel floor, crosshatched light coming through the canopy.
  for (let i = -11; i <= 11; i++) {
    c.fillStyle = i % 2 ? '#15255032' : '#a8ebff06'
    c.fillRect(i * 79, -800, 78, 1600)
    c.fillStyle = '#9dc4eb1d'
    c.fillRect(i * 79, -800, 1.4, 1600)
    c.fillRect(-800, i * 79, 1600, 1.4)
  }
  for (const dir of [-1, 1]) {
    c.save()
    c.rotate(0.31 * dir)
    for (let i = 0; i < 4; i++) {
      c.fillStyle = i % 2 ? '#fffffe07' : '#b8fffb0c'
      c.fillRect(dir * (280 + i * 88), -835, i === 2 ? 58 : 20, 1670)
    }
    c.restore()
  }
  for (const r of [276, 516, 726]) {
    circle(c, r, '#90f0ef32', 5)
    circle(c, r - 13, '#101c4944', 5)
  }
  for (let j = 0; j < 48; j++) {
    c.save()
    c.rotate((tau * j) / 48)
    c.fillStyle = j % 2 ? '#795c9659' : '#4a739357'
    c.fillRect(-4, 711, 8, 47)
    if (j % 4 === 0) {
      for (let k = 0; k < 2; k++) {
        const y = -645 + k * 45
        polygon(
          c,
          [
            [-42, y],
            [-42, y + 23],
            [0, y + 43],
            [42, y + 23],
            [42, y],
            [0, y + 21],
          ],
          '#d4effa47',
        )
      }
    }
    c.restore()
  }
  c.save()
  for (let i = 0; i < 126; i++) {
    c.rotate(0.411)
    const y = 277 + ((i * 77) % 410)
    c.beginPath()
    c.arc(181, -y, 112 + (i % 4) * 58, 1.72, 2.08 + (i % 9) * 0.137)
    c.lineWidth = 5 + (i % 11)
    c.strokeStyle = '#0914331f'
    c.stroke()
  }
  c.restore()
  circle(c, 224, '#232c5d')
  circle(c, 220, '#5e74ac', 9)
  circle(c, 196, '#202044', 23)
  for (let n = 0; n < 44; n++) {
    c.save()
    c.rotate((tau * n) / 44)
    c.fillStyle = n % 2 ? '#ffedb266' : '#ff894676'
    c.fillRect(-7, -205, 14, 18)
    c.restore()
  }
  c.rotate(-0.095)
  for (const sign of [-1, 1]) {
    c.save()
    c.scale(sign, 1)
    for (let j = 0; j < 3; j++) {
      const x = 136,
        y = -55 + j * 41
      polygon(
        c,
        [
          [x, y],
          [x + 177 - j * 34, y],
          [x + 136 - j * 35, y + 29],
          [x, y + 29],
        ],
        j === 0 ? '#70c6cd' : j === 1 ? '#f27b6c' : '#bc5976',
      )
    }
    c.restore()
  }
  c.beginPath()
  for (let j = 0; j < 28; j++) {
    const a = (j * tau) / 28,
      r = j % 2 === 0 ? 169 : 117
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  c.closePath()
  c.fillStyle = '#ca4366'
  c.fill()
  c.lineWidth = 10
  c.strokeStyle = '#151c43'
  c.stroke()
  c.save()
  c.transform(1, 0, -0.13, 1, 0, 0)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '900 212px "Barlow Condensed", sans-serif'
  c.lineJoin = 'round'
  c.lineWidth = 28
  c.strokeStyle = '#0f1938'
  c.strokeText('KO', 0, 3, 228)
  c.fillStyle = '#dd6950'
  c.fillText('KO', 0, 11, 228)
  c.fillStyle = '#ffcf58'
  c.fillText('KO', 0, 0, 228)
  c.restore()
}
export function chargeMark(c: Ctx) {
  c.translate(128, 128)
  circle(c, 117, '#091933be')
  circle(c, 114, '#ffce45', 8)
  circle(c, 97, '#fff2a155', 4)
  for (let n = 0; n < 4; n++) {
    c.rotate(Math.PI / 2)
    c.fillStyle = '#ffe176'
    c.fillRect(-4, -118, 8, 36)
  }
  polygon(
    c,
    [
      [6, -74],
      [-53, 10],
      [-9, 10],
      [-22, 74],
      [55, -16],
      [10, -16],
      [37, -74],
    ],
    '#ffdd58',
  )
}
function safeMark(c: Ctx) {
  c.translate(256, 256)
  circle(c, 245, '#17e8c842')
  circle(c, 243, '#9cfff1', 12)
  circle(c, 219, '#00dabd', 6)
  for (let i = 0; i < 12; i++) {
    c.rotate(tau / 12)
    polygon(
      c,
      [
        [-17, -196],
        [0, -170],
        [17, -196],
      ],
      '#c9ffea',
    )
  }
}
function sign(c: Ctx) {
  c.fillStyle = '#131730'
  c.fillRect(0, 0, 960, 208)
  c.lineWidth = 10
  c.strokeStyle = '#ffcb48'
  c.strokeRect(9, 9, 942, 190)
  c.fillStyle = '#ff6364'
  for (let i = 0; i < 3; i++)
    for (const s of [-1, 1]) {
      c.save()
      c.translate(480 + 379 * s, 99)
      c.scale(s, 1)
      polygon(
        c,
        [
          [-26 + i * 17, -42],
          [-6 + i * 17, -42],
          [-27 + i * 17, 0],
          [-6 + i * 17, 42],
          [-26 + i * 17, 42],
          [-47 + i * 17, 0],
        ],
        '#ff7262',
      )
      c.restore()
    }
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '900 167px "Barlow Condensed",sans-serif'
  c.fillStyle = '#c13e64'
  c.fillText('KNOCKOUT', 480, 108, 588)
  c.fillStyle = '#fff3bb'
  c.fillText('KNOCKOUT', 480, 99, 588)
}

function crowd(a: T.Group, start: number, span: number, n: number, side: boolean) {
  const paint = [plum, 0xd35a4c, 0xffce56, 0x358795, 0x568ed9, 0xf06c94]
  const faces = [0xf4b388, 0xffc998, 0xab644b, 0xd58a69]
  for (let j = 0; j < n; j++) {
    const g = group(a)
    g.rotation.y = start + (span * j) / (n - 1)
    const body = group(g, 0, (side ? 0.2 : 0.516) + 0.126 * Math.sin(j * 5), -13.75 + (j % 2) * 0.24)
    const color = paint[(j + (side ? 3 : 0)) % paint.length]
    box(body, color, 0, 0.431, 0, 0.594, 0.677, 0.447)
    const face = faces[(j * 7) % 4]
    if (j % 3 === 0 || j % 5 === 0) {
      for (const dir of [-1, 1]) line(body, face, [dir * 0.3, 0.61, 0], [dir * 0.474, 1.18, 0.14], 0.078)
    }
    ball(body, face, 0, 1.02, 0, 0.263, 0.317, 0.281)
    ball(body, j % 2 ? midnight : 0x6d4036, 0, 1.18, -0.042, 0.281, 0.201, 0.283)
    if (j % 4 === 0) {
      tube(body, color, 0, 1.28, 0, 0.264, 0.183)
      box(body, color, 0, 1.198, 0.173, 0.448, 0.04, 0.431)
    }
  }
}
function wheel(g: T.Group) {
  for (const s of [-1, 1]) {
    ring(g, s < 0 ? cyan : red, 0, 0, 0.33 * s, 3.63, 0.104)
    ring(g, amber, 0, 0, 0.324 * s, 2.92, 0.061)
  }
  for (let j = 0; j < 14; j++) {
    const a = (j * tau) / 14
    const x = Math.sin(a) * 3.63,
      y = Math.cos(a) * 3.63
    line(g, shell, [0, 0, 0], [x, y, 0], 0.056)
    tube(g, j % 2 ? red : cyan, x, y, 0, 0.474, 0.941).rotation.x = Math.PI / 2
    ball(g, amber, x, y, 0.495, 0.235, 0.235, 0.054)
  }
  ball(g, red, 0, 0, 0.103, 0.754, 0.754, 0.579)
}
function marquee(a: T.Group, s: number) {
  const g = group(a, s * 14.92, -0.722, -2.81)
  g.rotation.y = -s * 0.453
  box(g, 0x753860, 0, 1.279, 0, 3.788, 2.558, 2.124)
  box(g, midnight, 0, 1.373, 1.047, 3.309, 1.307, 0.219)
  box(g, amber, 0, 1.554, 1.162, 3.137, 0.799, 0.061)
  for (let j = 0; j < 9; j++) {
    const x = 0.443 * (j - 4)
    box(g, j % 2 ? shell : red, x, 2.662, 0.242, 0.442, 0.277, 2.85)
    box(g, j % 2 ? shell : red, x, 2.391, 1.633, 0.443, 0.442, 0.193)
  }
  tube(g, midnight, 0, 3.617, 0, 0.079, 1.897)
  box(g, s < 0 ? amber : cyan, 0.558, 4.267, 0, 1.12, 0.622, 0.086)
}

function water(kit: ModelKit, scene: T.Scene) {
  const mat = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, dusk: { value: 0 } },
    vertexShader: `
      varying vec2 uvSea;
      void main(){
        uvSea=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec2 uvSea;
      uniform float time;
      uniform float dusk;
      void main(){
        vec2 uv=uvSea;
        float h=sin(.96*uv.y+.348*uv.x+time*.72)*.54+.45*cos(uv.x*.57-time*.408);
        float swell=sin(uv.y*4.487+h*.81+time*.187);
        vec3 ocean=mix(vec3(.014,.107,.184),vec3(.054,.256,.335),.54+.32*h+.09*swell);
        ocean=mix(ocean,vec3(.016,.028,.092)*(.994+h*.192),dusk*.72);
        vec3 shine=vec3(.39,.121,.116)*smoothstep(-.05,1.,sin(.45*uv.x+cos(uv.y*.776)));
        ocean+=shine*max(0.,.09+.132*swell+h*.17);
        ocean+=vec3(.24,.425,.541)*smoothstep(.958,1.,swell)*smoothstep(.34,1.,sin(uv.x*1.384-time*.32));
        gl_FragColor=vec4(ocean,1.);
        #include <colorspace_fragment>
      }
    `,
  })
  const plane = kit.mesh(scene, new T.PlaneGeometry(260, 260), mat)
  plane.rotation.x = -Math.PI / 2
  plane.position.y = -1.55
  return mat
}

export class Basin {
  private band = new T.Group()
  private rail = new T.Group()
  private stands = new T.Group()
  private wheel = new T.Group()
  private sign = new T.Group()
  private crowd = new T.Group()
  private posts: T.Group[] = []
  private routes: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>[] = []
  private refills: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>[] = []
  private water: T.ShaderMaterial
  private sun = new T.DirectionalLight(0xffdeba, 2.46)
  private sky = new T.HemisphereLight(0xfff3f7, 0x8ca8fb, 1.81)
  private rim = new T.DirectionalLight(0xff73ad, 2.23)
  private beacon
  private gutter
  private bulbs
  private perimeter
  constructor(scene: T.Scene, kit: ModelKit, low: boolean) {
    this.sun.position.set(-7, 9, 5)
    this.rim.position.set(6, 4, -7)
    scene.add(
      this.band,
      this.rail,
      this.stands,
      this.wheel,
      this.sign,
      this.crowd,
      this.sun,
      this.sky,
      this.rim,
    )
    scene.background = new T.Color(0xff9b78)

    this.water = water(kit, scene)
    const floor = kit.paint(low ? 1024 : 1536, low ? 1024 : 1536, floorPaint)
    const base = kit.mesh(scene, new T.CircleGeometry(12.164, 128), new T.MeshBasicMaterial({ map: floor }))
    base.rotation.x = -Math.PI / 2
    base.position.y = -0.005
    this.gutter = kit.hoop(scene, 12.156, 0.058, 1.01, 0x060a22, 0.624)
    const under = kit.mesh(
      scene,
      new T.CylinderGeometry(12.41, 12.28, 1.284, 112),
      new T.MeshStandardMaterial({ color: midnight }),
    )
    under.position.y = -0.703
    kit.hoop(scene, 12.412, -0.045, 0.38, steel)
    kit.hoop(scene, 12.11, -0.003, 0.121, red)
    // Outer scaffold stays put when the inner inflatable barrier contracts.
    for (let j = 0; j < 72; j++) {
      const a = group(this.stands)
      a.rotation.y = (j * tau) / 72
      box(a, j % 3 === 0 ? amber : plum, 0, -0.509, -12.358, 1.043, 0.781, 0.228)
      box(a, j % 3 === 0 ? shell : red, 0, -0.233, -12.492, 0.758, 0.137, 0.056)
      if (!(j % 3)) tube(a, 0x503058, 0, -0.841, -12.307, 0.207, 1.483)
      if (j < 21 || j > 51) {
        box(a, plum, 0, -0.237, -13.713, 1.24, 1.067, 2.79)
        box(a, 0x354c78, 0, 0.31, -13.735, 1.245, 0.184, 2.866)
        box(a, amber, 0, 0.596, -12.732, 1.247, 0.083, 0.12)
      }
      // Acrylic rail with bright top edges and padded vertical joints.
      const p = group(this.rail)
      p.rotation.y = a.rotation.y
      box(p, rubber, 0, 0.265, -11.514, 1.021, 0.448, 0.353)
      box(p, j % 4 < 2 ? 0x355678 : berry, 0, 0.328, -11.536, 1.022, 0.249, 0.452)
      box(p, j % 2 ? 0x12294e : 0x2f2947, 0, 0.527, -11.515, 0.955, 0.091, 0.33)
      if (j % 2 === 0) {
        box(p, amber, 0, 0.59, -11.49, 0.134, 0.067, 0.384)
        tube(p, midnight, 0, 0.356, -11.672, 0.158, 0.704)
        tube(p, amber, 0, 0.726, -11.672, 0.129, 0.054)
      }
    }
    this.perimeter = kit.hoop(this.band, 11.663, 0.579, 0.284, amber)
    kit.hoop(this.band, 11.319, 0.282, 0.072, cyan)
    kit.hoop(this.band, 11.344, 0.024, 0.089, 0x18c7db)
    this.bulbs = kit.hoop(this.band, 10.976, 0.015, 0.06, cyan)
    this.beacon = kit.decal(scene, kit.paint(512, 512, safeMark), 1, 0.047)
    const charger = kit.paint(256, 256, chargeMark)
    const route = kit.paint(128, 128, (c) => {
      for (const y of [8, 60]) {
        polygon(c, [[5, y + 32], [64, y], [123, y + 32], [123, y + 56], [64, y + 26], [5, y + 56]], '#ff8766')
        polygon(c, [[5, y + 32], [64, y], [123, y + 32], [123, y + 39], [64, y + 8], [5, y + 39]], '#fff1c7')
      }
    })
    for (let i = 0; i < 3; i++) {
      const bumper = new T.Group()
      scene.add(bumper)
      this.posts.push(bumper)
      tube(bumper, rubber, 0, 0.363, 0, 0.774, 0.718)
      tube(bumper, berry, 0, 0.677, 0, 0.783, 0.496)
      tube(bumper, shell, 0, 0.632, 0, 0.789, 0.147)
      tube(bumper, rubber, 0, 0.933, 0, 0.733, 0.161)
      tube(bumper, cyan, 0, 1.057, 0, 0.644, 0.124)
      tube(bumper, midnight, 0, 1.131, 0, 0.485, 0.106)
      ball(bumper, red, 0, 1.19, 0, 0.314, 0.22, 0.314)
      kit.pack(bumper)
      this.routes.push(kit.decal(scene, route, 0.64, 0.023))
      this.refills.push(kit.decal(scene, charger, 1.295, 0.027))
    }
    // Painted fairground at the edge of the dock.
    for (let s of [-1, 1]) {
      marquee(this.stands, s)
      line(this.stands, midnight, [s * 4.51, 0.262, -13.684], [s * 4.51, 4.642, -13.684], 0.145)
      for (let k = 0; k < 3; k++) {
        const a = group(this.stands, s * (11 + k * 4), -1.49, -15.8 - k * 3.42)
        a.rotation.y = -s * 0.853
        tube(a, 0x513566, 0, 0.595, 0, 4.01, 1.132)
        for (let j = -2; j <= 2; j++) {
          const h = (j + 3) * 0.441
          box(a, [midnight, plum, 0xa35555][(j + 3) % 3], j * 1.129, 1.1 + h, 0, 1.057, h * 2, 1.76)
          if (!low)
            for (let n = 0; n < h; n++) box(a, amber, j * 1.129, 1.24 + n * 0.59, 1, 0.69, 0.249, 0.071)
        }
      }
      for (let j = 0; j < 9; j++) {
        const h = 2.25 + Math.abs(Math.sin(j * 11.27)) * 4.7
        const x = s * (0.982 + j * 1.846)
        box(this.stands, j % 2 ? 0x374471 : 0x533e67, x, h * 0.5 - 1.56, -24.9, 1.791, h, 2.51)
        for (let k = 0; k < h * 0.786; k++)
          box(this.stands, amber, x, 0.3 + k * 0.754, -23.634, 1.071, 0.227, 0.047)
      }
    }
    wheel(this.wheel)
    this.wheel.position.set(-10.6, 3.445, -14.836)
    for (const sign of [-1, 1])
      line(this.stands, midnight, [-10.6 + sign * 2.176, -1.491, -14.836], [-10.6, 3.445, -14.836], 0.194)
    const board = kit.mesh(
      scene,
      new T.PlaneGeometry(9.924, 2.151),
      new T.MeshBasicMaterial({ map: kit.paint(960, 208, sign) }),
    )
    board.position.set(0, 3.584, -13.534)
    board.rotation.x = -0.39
    for (let n = -8; n <= 8; n++) {
      const x = n * 0.57
      ball(this.sign, n % 2 === 0 ? amber : coralBulb, x, 4.72, -13.938, 0.126)
    }
    for (let n = -4; n <= 4; n++) {
      const x = 8.92 + n * 1.125
      const z = -Math.sqrt(Math.max(1, 17.61 ** 2 - x * x))
      const h = 3.962 + n * n * 0.046
      line(this.stands, woodPost, [x, -1.524, z], [x, h, z], 0.081)
      box(this.stands, n % 2 ? amber : cyan, x - 0.362, h - 0.269, z, 0.74, 0.524, 0.057)
    }
    crowd(this.crowd, -1.402, 0.969, low ? 9 : 14, true)
    crowd(this.crowd, 0.463, 0.941, low ? 9 : 14, true)
    crowd(this.crowd, -0.389, 0.8, low ? 7 : 10, false)
    kit.pack(this.crowd)
    kit.pack(this.rail)
    kit.pack(this.wheel)
    kit.pack(this.stands)
    kit.pack(this.sign)
  }
  draw(f: BasinFrame) {
    const d = f.event.data,
      t = Math.max(0, f.time),
      r = radius(d, t)
    const night = smooth(t / 43000)
    this.sun.intensity = 2.46 - night * 0.726
    this.sky.intensity = 1.81 - night * 0.318
    this.rim.intensity = 2.23 + night * 0.95
    this.water.uniforms.time.value = f.reduced ? 0 : t / 1000
    this.water.uniforms.dusk.value = night
    const scale = r / 11.35
    const edge = this.gutter.geometry.attributes.position
    if (Math.abs(edge.getX(0) - r) > 0.001) {
      for (let k = 0; k <= 96; k++) {
        const a = (k * tau) / 96
        edge.setXY(k, r * Math.cos(a), r * Math.sin(a))
      }
      edge.needsUpdate = true
    }
    this.rail.scale.set(scale, 1, scale)
    this.band.scale.set(scale, 1, scale)
    const tide = t >= tideStarts && !d.finish
    const soon = tide && waveAt(d.wave) - t < 1450
    this.perimeter.material.color.setHex(soon ? 0xff5762 : amber)
    this.bulbs.material.color.setHex(soon ? 0xff8981 : cyan)
    this.beacon.visible = tide
    if (tide) {
      const spot = island(d)
      this.beacon.position.x = spot.x
      this.beacon.position.z = spot.z
      this.beacon.scale.setScalar(spot.r * 1.046)
      this.beacon.rotation.z = f.reduced ? 0 : t * 0.00023
      this.beacon.material.opacity = f.reduced
        ? 1
        : 0.86 + 0.14 * Math.cos(((waveAt(d.wave) - t) / pulseMs) * tau * 3)
    }
    this.wheel.rotation.z = f.reduced ? 0 : t * 0.000154
    this.crowd.position.y = f.reduced ? 0.05 : 0.051 + 0.048 * Math.sin(t * 0.005)
    this.sign.position.y = f.reduced ? 0 : 0.039 * Math.sin(t * 0.00371)
    for (let i = 0; i < 3; i++) {
      const bump = this.posts[i],
        pick = this.refills[i]
      const b = post(d, i, t),
        p = pad(d, i, t)
      bump.visible = b.r > 0
      bump.position.set(b.x, 0, b.z)
      bump.scale.setScalar(b.r / 0.783)
      // Mark the next metre of travel before a post sweeps across a lane.
      const route = this.routes[i]
      route.visible = false
      if (d.layout && b.r && !d.finish) {
        const ahead = post(d, i, t + 1050)
        const dx = ahead.x - b.x, dz = ahead.z - b.z
        const travel = Math.hypot(dx, dz)
        if (travel > 0.08) {
          const offset = (b.r + 0.66) / travel
          route.visible = true
          route.position.set(b.x + offset * dx, 0.023, b.z + offset * dz)
          route.rotation.z = -Math.atan2(dx, -dz)
          route.material.opacity = clamp(travel * 2.5) * b.r
        }
      }
      pick.position.x = p.x
      pick.position.z = p.z
      pick.material.opacity = d.pads[i] > t ? 0.193 : f.reduced ? 1 : 0.86 + 0.14 * Math.sin(t * 0.005 + i)
    }
  }
}
const coralBulb = 0xff626c,
  woodPost = 0x704256
export const paintOf = (i: number) => parseInt(colors[i].slice(1), 16)
