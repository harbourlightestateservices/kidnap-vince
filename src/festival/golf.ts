import * as T from 'three'
import { keys as gameKeys } from '../bindings'
import { active, colors, names } from '../../shared/data'
import { intox } from '../../shared/buzz'
import {
  ballRadius,
  canPutt,
  clock,
  complete,
  courseFor,
  courses,
  drawOrder,
  ferryX,
  height,
  holeLimit,
  moving,
  pegX,
  previewPutt,
  putt,
  range,
  rotorAngle,
  strokeLimit,
  sum,
  type Contact,
  type Course,
  type GolfBall,
  type GolfState,
  type Point,
  type Preview,
  type Spin,
} from '../../shared/festival/golf'
import { ball, batch, box, group, line, ring, shade, tube } from '../art'
import type { GameView, TouchPoint, ViewFrame } from './view'
import { PlayerRig } from './player-rig'
import { buildPutter, stampedBall } from './golf-equipment'
import { dressTurf, golfSky, horizon } from './golf-shore'
import { PuttingEyes, signed } from './golf-stance'
import { golfImpact } from './golf-audio'

type Frame = ViewFrame<GolfState>
type Corner = [number, number, number]
const PI = Math.PI,
  TAU = PI * 2
const clamp = (n: number, l = 0, h = 1) => Math.min(h, Math.max(l, n))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const ease = (n: number) => T.MathUtils.smoothstep(n, 0, 1)
const navy = 0x132c45,
  ivory = 0xfff7dc,
  red = 0xff5246,
  yellow = 0xffbf28,
  teal = 0x108c99,
  coral = 0xff744e,
  pink = 0xfd678f,
  blue = 0x367cd4,
  copper = 0xaf6040,
  wood = 0xdb8b4c
const accents = [red, coral, 0x00b5b2, 0xfc7443, 0x298cdf, 0xfa568b, 0x8962cc, 0xb36cf8, 0xef5541]
const ink = '#0c2134',
  cream = '#fff8e5',
  gold = '#ffcf46',
  mint = '#50e3cb',
  salmon = '#ff8268'
const badge = '"Barlow Condensed",sans-serif',
  regular = '"Nunito Sans",sans-serif'

// The fairway mesh is built from the same cross sections, grades and walls
// as the rolling model. Faces have their own paint and hard-edged normals.
class Paint {
  vertices: number[] = []
  colors: number[] = []
  pigment = new T.Color()
  tri(a: Corner, b: Corner, c: Corner, color: number) {
    this.vertices.push(...a, ...b, ...c)
    const { r, g, b: v } = this.pigment.setHex(color)
    this.colors.push(r, g, v, r, g, v, r, g, v)
  }
  quad(a: Corner, b: Corner, c: Corner, d: Corner, col: number) {
    this.tri(a, b, c, col)
    this.tri(a, c, d, col)
  }
  mesh() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.vertices, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    g.computeVertexNormals()
    return new T.Mesh(g, new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }))
  }
}
const ground = (c: Course, x: number, y: number, h = 0): Corner => [x, height(c, y) + h, -y]
function turf(c: Course, accent: number, props: T.Group) {
  const p = new Paint()
  const patch = (x: number, y: number, rx: number, ry: number, h: number, col: number) => {
    const n = Math.max(1, Math.ceil(ry * 3))
    for (let j = 0; j < n; j++) {
      const edge = (u: number, v: number) => ground(c, x + rx * u * Math.cos(v), y + ry * u * Math.sin(v), h)
      for (let i = 0; i < 40; i++) {
        const a = (i * TAU) / 40,
          b = ((i + 1) * TAU) / 40
        p.quad(edge(j / n, a), edge((j + 1) / n, a), edge((j + 1) / n, b), edge(j / n, b), col)
      }
    }
  }
  const stripe = (x: number, y: number, w: number, l: number, h: number, col: number) => {
    p.quad(
      ground(c, x - w, y - l, h),
      ground(c, x + w, y - l, h),
      ground(c, x + w, y + l, h),
      ground(c, x - w, y + l, h),
      col,
    )
  }
  const paint = [0x42b679, 0x50c47f, 0x5fcf84, 0x4ebf79]
  for (let i = 1; i < c.lane.length; i++) {
    const [a, l0, r0] = c.lane[i - 1],
      [b, l1, r1] = c.lane[i]
    const split = [a, ...(c.canal ? c.canal.slice(0, 2).filter((v) => v > a && v < b) : []), b]
    for (let k = 1; k < split.length; k++) {
      const start = split[k - 1],
        end = split[k]
      const channel = c.canal && start >= c.canal[0] && end <= c.canal[1]
      const n = Math.ceil((end - start) * 3)
      for (let j = 0; j < n; j++) {
        const ya = mix(start, end, j / n),
          yb = mix(start, end, (j + 1) / n)
        const row = Math.floor((ya + yb) * 0.45)
        const sample = (y: number, u: number, offset = 0): Corner => {
          const v = (y - a) / (b - a)
          return ground(c, mix(mix(l0, l1, v), mix(r0, r1, v), u), y, (channel ? -0.22 : 0) + offset)
        }
        for (let s = 0; s < 8; s++) {
          const color = channel ? (j % 2 ? 0x159bc2 : 0x24b4ce) : paint[2 * (row % 2) + (s % 2)]
          p.quad(
            sample(ya, s / 8),
            sample(ya, (s + 1) / 8),
            sample(yb, (s + 1) / 8),
            sample(yb, s / 8),
            color,
          )
        }
        for (const side of [0, 1]) {
          const inner = side ? 0.985 : 0.015
          p.quad(
            sample(ya, side, 0.012),
            sample(ya, inner, 0.012),
            sample(yb, inner, 0.012),
            sample(yb, side, 0.012),
            0x218356,
          )
        }
      }
    }
  }
  if (c.canal) {
    const [a, b] = c.canal
    for (const y of [a, b]) {
      p.quad([-4.8, 0, -y], [4.8, 0, -y], [4.8, -0.3, -y], [-4.8, -0.3, -y], 0x12667c)
      for (let n = 0; n < 16; n++)
        stripe(-4.5 + n * 0.6, y + (a === y ? -0.065 : 0.065), 0.25, 0.061, 0.014, n % 2 ? ivory : yellow)
    }
    for (let n = 0; n < 27; n++)
      stripe(
        Math.sin(n * 13.24) * 4.34,
        mix(a + 0.13, b - 0.13, ((n * 37) % 27) / 26),
        0.11 + (n % 4) * 0.1,
        0.022,
        -0.21,
        0x7ee1ea,
      )
  }
  // Sealed pine sides, dark rubber cushions and alternating enamel caps.
  for (const wall of c.rails) {
    const { x, y, dx, dy, sq } = wall,
      len = Math.sqrt(sq)
    const count = Math.ceil(len / 0.52)
    for (let j = 0; j < count; j++) {
      const u = j / count,
        v = (j + 1) / count
      const edge = (s: number, offset: number, h: number): Corner => [
        x + s * dx - (dy / len) * offset,
        height(c, y + s * dy) + h,
        -y - s * dy - (dx / len) * offset,
      ]
      const band = (w: number, h: number, w1: number, h1: number, color: number) =>
        p.quad(edge(u, w, h), edge(v, w, h), edge(v, w1, h1), edge(u, w1, h1), color)
      band(0, 0, 0, 0.182, 0x1b5e5c)
      band(0, 0.182, 0.032, 0.227, ivory)
      band(0.032, 0.227, 0.24, 0.227, j % 6 === 0 ? ivory : accent)
      band(0.24, 0.227, 0.278, 0.182, j % 6 === 0 ? 0xdfd5b7 : 0xab5140)
      band(0.278, 0.182, 0.278, -0.031, navy)
      band(0.278, -0.031, 0.278, -0.217, j % 3 === 0 ? wood : 0xe9a75b)
      band(0.278, -0.217, 0.278, -0.295, 0x6d4936)
      band(0.278, -0.295, 0.278, -0.62, j % 3 ? 0xb26a39 : 0x965332)
      band(0.278, -0.62, 0.278, -0.72, navy)
      if (j % 5 === 0) {
        const [x1, h, z1] = edge(u, 0.19, -0.1)
        tube(props, 0x76452f, x1, h - 1.14, z1, 0.18, 2.14)
        tube(props, navy, x1, h - 0.69, z1, 0.205, 0.12)
      }
    }
    tube(props, navy, x, height(c, y) - 0.273, -y, 0.283, 0.99)
    tube(props, ivory, x, height(c, y) + 0.207, -y, 0.28, 0.061)
    tube(props, accent, x, height(c, y) + 0.24, -y, 0.155, 0.036)
  }
  // Paint on the grades is sampled at the local height, too.
  for (const [kind, x, y, rx, ry] of c.patches) {
    if (kind === 'jet') {
      patch(x, y, rx, ry, 0.017, 0x075851)
      patch(x, y, 0.91 * rx, 0.93 * ry, 0.034, 0x11b586)
      for (const n of [-1, 0, 1])
        for (const s of [-1, 1]) {
          const yy = y + ry * n * 0.46
          p.quad(
            ground(c, x, yy + 0.21 * ry, 0.054),
            ground(c, x + s * 0.64 * rx, yy - 0.032 * ry, 0.054),
            ground(c, x + s * 0.64 * rx, yy - 0.228 * ry, 0.054),
            ground(c, x, yy, 0.054),
            0xf9ff80,
          )
        }
    } else if (kind === 'ramp') {
      // A striped springboard. The bright leading edge is the takeoff line.
      patch(x, y, rx, ry, 0.011, navy)
      patch(x, y, rx * 0.94, ry * 0.9, 0.019, 0xe57b20)
      patch(x, y, rx * 0.82, ry * 0.8, 0.027, yellow)
      stripe(x, y, rx * 0.973, 0.052, 0.04, ivory)
      for (const sign of [-1, 1]) {
        for (const dy of [-0.28, 0.26]) {
          const v = y + dy * ry
          p.quad(
            ground(c, x, v + ry * 0.18, 0.046),
            ground(c, x + rx * sign * 0.52, v - ry * 0.08, 0.046),
            ground(c, x + rx * sign * 0.52, v - ry * 0.25, 0.046),
            ground(c, x, v, 0.046),
            navy,
          )
        }
        for (const d of [-1, 1])
          stripe(x + rx * sign * 0.734, y + d * ry * 0.4, 0.044, 0.044, 0.045, ivory)
      }
    } else if (kind === 'ice') {
      patch(x, y, rx, ry, 0.014, 0x066599)
      patch(x, y, rx * 0.953, ry * 0.972, 0.023, 0xddfaff)
      patch(x, y, rx * 0.887, ry * 0.935, 0.032, 0x6dd9ff)
      for (let i = -2; i <= 2; i++) {
        const v = i * 0.327, u = 0.78 * Math.sqrt(1 - v * v)
        const corner = (a: number, b: number) =>
          ground(c, x + a * rx * u, y + (v + a * u * 0.199 + b) * ry, 0.049)
        p.quad(corner(-1, 0), corner(1, 0), corner(1, 0.061), corner(-1, 0.012), 0xacefff)
      }
      for (let j = 0; j < 6; j++) {
        const a = j * Math.PI / 3
        const flake = (u: number, v: number) =>
          ground(c, x + u * Math.sin(a) - v * Math.cos(a), y + u * Math.cos(a) + v * Math.sin(a), 0.061)
        p.quad(flake(0, -0.04), flake(0.45, -0.04), flake(0.45, 0.04), flake(0, 0.04), 0xffffff)
        for (const d of [-1, 1]) {
          p.quad(flake(0.16, 0), flake(0.28, 0.15 * d), flake(0.36, 0.15 * d), flake(0.24, 0), 0xffffff)
        }
      }
    } else if (kind === 'sand') {
      patch(x, y, rx, ry, 0.014, 0x227659)
      patch(x, y, 0.95 * rx, 0.95 * ry, 0.036, 0xd8a152)
      patch(x, y, 0.89 * rx, 0.88 * ry, 0.051, 0xffdd87)
      for (let n = 0; n < 21; n++) {
        const a = n * 2.4,
          r = Math.sqrt(n / 21) * 0.75
        stripe(
          x + rx * r * Math.cos(a),
          y + ry * r * Math.sin(a),
          0.03 + 0.014 * (n % 5),
          0.018,
          0.06,
          n % 2 ? ivory : 0xeeb861,
        )
      }
    } else {
      patch(x, y, rx, ry, 0.017, 0x38c2ab)
      patch(x, y, rx * 0.89, ry * 0.89, 0.024, 0x20a5a4)
      patch(x, y, rx * 0.57, ry * 0.57, 0.033, 0x1c95a5)
      for (let turn = 0; turn < 3; turn++)
        for (let n = 0; n < 36; n++) {
          const pt = (i: number, d: number): Corner => {
            const a = i * 0.12 + (turn * TAU) / 3,
              r = 0.14 + i * 0.021 + d
            return ground(c, x + rx * r * Math.cos(a), y + ry * r * Math.sin(a), 0.066)
          }
          p.quad(pt(n, 0), pt(n + 1, 0), pt(n + 1, 0.016), pt(n, 0.016), 0x8cedde)
        }
    }
  }
  stripe(c.tee, 0.71, 1.68, 0.033, 0.012, 0xe3f4ce)
  for (const side of [-1, 1]) {
    const x = c.tee + 1.776 * side
    // Inlaid markers leave a clear stance on every tee slot.
    box(props, navy, x, 0.01, -0.71, 0.165, 0.018, 0.394)
    box(props, ivory, x, 0.019, -0.71, 0.116, 0.007, 0.343)
  }
  const [x, y] = c.cup
  patch(x, y, 0.72, 0.72, 0.014, 0x70db87)
  patch(x, y, 0.586, 0.586, 0.02, ivory)
  patch(x, y, 0.52, 0.52, 0.025, 0x09363c)
  patch(x, y, 0.445, 0.445, 0.029, 0x07182d)
  if (c.tunnel) {
    c.tunnel.forEach(([x, y], k) => {
      patch(x, y, 0.94, 0.94, 0.04, navy)
      patch(x, y, 0.83, 0.83, 0.052, k ? yellow : 0x37c9ff)
      patch(x, y, 0.68, 0.68, 0.06, k ? 0xe78029 : 0x236ad6)
      patch(x, y, 0.52, 0.52, 0.07, k ? 0xf5b341 : 0x163773)
    })
  }
  return p.mesh()
}

// Painted ripples use world coordinates, so they remain stable during camera moves.
function sea(sunset: boolean) {
  const material = new T.ShaderMaterial({
    uniforms: { t: { value: 0 }, late: { value: sunset ? 1 : 0 } },
    vertexShader: `
      varying vec2 sea;
      void main(){
        sea=position.xy;
        gl_Position=projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 sea;
      uniform float t;
      uniform float late;
      float hash(vec2 p){return fract(sin(dot(p,vec2(87.41,14.55)))*834.48);}
      void main(){
        vec2 v=sea;
        float wave=.46+.18*sin(v.x*.53+v.y*.8)+.11*sin(v.y*1.8+t*.6)+.15*sin(v.x*.43-t*.47);
        vec3 surface=mix(vec3(.008,.146,.358),vec3(.019,.584,.603),wave);
        surface=mix(surface,vec3(.47,.19,.398)+wave*vec3(.35,.17,.09),late*.73);
        vec2 grid=vec2(v.x*.62+sin(v.y*1.5)*.36+.16*t,v.y*2.);
        float h=hash(floor(grid));
        float b=sin(t*1.42+h*24.)*.05;
        vec2 tile=abs(fract(grid)-.5);
        float fleck=(1.-smoothstep(.08,.17,tile.y))*(1.-smoothstep(.22,.38,tile.x+b));
        surface+=fleck*step(.71,h)*(.09+.12*h)*vec3(1.,1.36,1.25);
        float shimmer=smoothstep(.75,1.,sin(v.y*.4+t*.19)*cos(v.x*.46))*smoothstep(.3,.48,h);
        surface+=shimmer*fleck*.21;
        gl_FragColor=vec4(surface,1.);
        #include <colorspace_fragment>
      }`,
  })
  const body = new T.Mesh(new T.PlaneGeometry(400, 400), material)
  body.rotation.x = -PI / 2
  body.position.y = -1.58
  return body
}

function buoy(g: T.Group, color: number, r: number) {
  tube(g, navy, 0, 0.145, 0, r, 0.29)
  tube(g, ivory, 0, 0.26, 0, r * 1.012, 0.098)
  tube(g, color, 0, 0.419, 0, r * 0.93, 0.246, 0.84)
  tube(g, ivory, 0, 0.567, 0, r * 0.74, 0.069)
  tube(g, color, 0, 0.618, 0, r * 0.52, 0.058)
  tube(g, navy, 0, 0.67, 0, r * 0.22, 0.088)
}
function crab(g: T.Group, r: number) {
  const a = group(g)
  a.scale.setScalar(r)
  ball(a, red, 0, 0.67, 0, 0.98, 0.58, 0.79)
  ball(a, coral, 0, 0.53, 0.29, 0.785, 0.405, 0.558)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = i * 0.45 - 0.47
      line(a, red, [s * 0.44, 0.49, z], [s * 1.08, 0.38, z - 0.12], 0.113)
      line(a, coral, [s * 1.08, 0.38, z - 0.12], [s * 1.18, 0.084, z + 0.087], 0.074)
    }
    line(a, red, [s * 0.35, 0.81, 0.3], [s * 0.47, 1.33, 0.325], 0.14)
    ball(a, ivory, s * 0.44, 1.395, 0.37, 0.288)
    ball(a, navy, s * 0.424, 1.4, 0.594, 0.15)
    ball(a, ivory, s * 0.47, 1.456, 0.724, 0.051)
    line(a, red, [s * 0.68, 0.65, 0.33], [s * 1.12, 0.99, 0.58], 0.147)
    ball(a, red, s * 1.2, 1.11, 0.57, 0.43, 0.332, 0.301)
    for (const k of [-1, 1])
      ball(a, coral, s * (1.21 + k * 0.185), 1.347, 0.56, 0.145, 0.32, 0.19).rotation.z = -s * k * 0.26
    ball(a, pink, s * 0.496, 0.73, 0.733, 0.113, 0.069, 0.062)
  }
  for (let j = -2; j <= 2; j++) ball(a, navy, j * 0.074, 0.657 + j * j * 0.018, 0.828, 0.049)
}
function spruce(a: T.Group, x: number, z: number, h: number) {
  tube(a, copper, x, h * 0.2, z, h * 0.079, h * 0.4)
  for (let i = 0; i < 3; i++)
    tube(
      a,
      [0x10635e, 0x228575, 0x47af77][i],
      x,
      h * (0.44 + 0.192 * i),
      z,
      h * (0.326 - i * 0.052),
      h * 0.48,
      0.06,
    )
}
function rope(a: T.Group, x: number, z: number, n: number, step: number) {
  for (let j = 0; j <= n; j++) {
    const u = x + j * step
    tube(a, copper, u, 0.286, z, 0.084, 0.614)
    tube(a, ivory, u, 0.568, z, 0.096, 0.106)
    if (j) {
      line(a, ivory, [u - step, 0.5, z], [u - step / 2, 0.33, z], 0.034)
      line(a, ivory, [u - step / 2, 0.33, z], [u, 0.5, z], 0.034)
    }
  }
}
function island(a: T.Group, r: number) {
  tube(a, 0x8ae8df, 0, -1.566, 0, r * 1.22, 0.065)
  tube(a, 0x326582, 0, -1.28, 0, r * 1.08, 0.66, 0.915)
  tube(a, 0x697789, 0, -0.8, 0, r, 0.58, 0.97)
  tube(a, 0xdf9153, 0, -0.415, 0, r * 0.97, 0.3, 0.945)
  tube(a, 0xffdb8b, 0, -0.166, 0, r * 0.917, 0.31, 0.97)
  for (let i = 0; i < 16; i++) {
    const t = i * 2.4,
      v = r * (0.91 + 0.18 * Math.sin(i * 3.5)),
      size = 0.3 + (i % 3) * 0.075
    ball(
      a,
      i % 3 ? 0x697786 : 0x536278,
      v * Math.cos(t),
      -0.92 + (i % 4) * 0.13,
      v * Math.sin(t),
      size * 1.13,
      size * 1.16,
      size,
    )
  }
}
function lighthouse(g: T.Group, mill = false) {
  tube(g, navy, 0, 0.14, 0, 1.205, 0.28, 0.97)
  for (let i = 0; i < 4; i++) {
    const r = 1.085 - i * 0.119
    tube(g, mill ? 0xe6a250 : i % 2 ? ivory : red, 0, 0.69 + i * 0.84, 0, r, 0.84, (r - 0.119) / r)
  }
  for (let i = 0; i < 2; i++) {
    const z = 0.981 - i * 0.2
    box(g, navy, 0, 0.78 + i * 1.53, z, 0.453, 0.94, 0.106)
    box(g, 0x93dbe0, 0, 0.81 + i * 1.53, z + 0.059, 0.246, 0.67, 0.024)
    box(g, ivory, 0, 0.77 + i * 1.53, z + 0.092, 0.38, 0.055, 0.036)
  }
  tube(g, navy, 0, 3.708, 0, 0.97, 0.2)
  if (mill) {
    tube(g, teal, 0, 4.22, 0, 0.974, 0.94, 0.18)
    tube(g, yellow, 0, 4.714, 0, 0.133, 0.22)
    return
  }
  for (let j = 0; j < 10; j++) {
    const a = (TAU * j) / 10
    tube(g, navy, 0.88 * Math.cos(a), 3.99, 0.88 * Math.sin(a), 0.036, 0.42)
  }
  ring(g, ivory, 0, 4.23, 0, 0.88, 0.048).rotation.x = PI / 2
  tube(g, 0xffdb5b, 0, 4.278, 0, 0.482, 0.973)
  for (let j = 0; j < 6; j++) {
    const a = (TAU * j) / 6
    tube(g, navy, 0.506 * Math.cos(a), 4.278, 0.506 * Math.sin(a), 0.041, 0.973)
  }
  tube(g, navy, 0, 4.804, 0, 0.679, 0.178)
  tube(g, red, 0, 5.119, 0, 0.7, 0.512, 0.18)
  ball(g, yellow, 0, 5.44, 0, 0.136)
}
function blades(g: T.Group) {
  for (let k = 0; k < 4; k++) {
    const blade = group(g)
    blade.rotation.z = (k * PI) / 2
    box(blade, navy, 0, 1.238, 0, 0.156, 2.4, 0.134)
    box(blade, ivory, -0.26, 1.53, 0, 0.519, 1.758, 0.117)
    for (let j = 0; j < 4; j++) box(blade, red, -0.29, 0.796 + j * 0.448, 0.016, 0.445, 0.201, 0.147)
  }
  ball(g, yellow, 0, 0, 0.02, 0.324, 0.324, 0.297)
}
function cabin(g: T.Group, color: number) {
  box(g, color, 0, 0.923, 0, 2.894, 1.834, 1.92)
  for (const s of [-1, 1]) {
    box(g, navy, s * 0.782, 2.072, 0, 1.752, 0.14, 2.34).rotation.z = -s * 0.327
    box(g, ivory, s * 0.782, 2.072, 1.196, 1.752, 0.162, 0.112).rotation.z = -s * 0.327
    box(g, ivory, s * 0.881, 1.069, 1.019, 0.71, 0.837, 0.115)
    box(g, 0x296d8b, s * 0.881, 1.069, 1.095, 0.534, 0.65, 0.061)
    box(g, ivory, s * 0.881, 1.069, 1.14, 0.066, 0.732, 0.04)
  }
  box(g, ivory, 0, 0.713, 1.041, 0.573, 1.433, 0.163)
  ball(g, navy, 0.162, 0.68, 1.15, 0.075)
  box(g, copper, -0.685, 2.347, -0.275, 0.38, 0.847, 0.393)
}
function cloth(g: T.Group, color: number, a: Corner, b: Corner, c: Corner) {
  const triangle = new T.BufferGeometry()
  triangle.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...b], 3))
  triangle.computeVertexNormals()
  g.add(new T.Mesh(triangle, new T.MeshBasicMaterial({ color })))
}
function parasol(g: T.Group, color: number) {
  tube(g, wood, 0, 1.1, 0, 0.049, 2.3)
  tube(g, ivory, 0, 0.081, 0, 0.299, 0.16)
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12,
      b = a + TAU / 12
    const edge = (n: number): Corner => [Math.cos(n) * 1.27, 1.96, Math.sin(n) * 1.27]
    cloth(g, i % 2 ? color : ivory, edge(b), edge(a), [0, 2.61, 0])
    ball(
      g,
      i % 2 ? color : ivory,
      1.187 * Math.cos((a + b) / 2),
      1.946,
      1.187 * Math.sin((a + b) / 2),
      0.323,
      0.158,
      0.325,
    )
  }

  ball(g, yellow, 0, 2.636, 0, 0.134)
}
function skiff(a: T.Group, hull: number, tug = false) {
  const ship = group(a)
  ship.scale.set(0.94, 1.04, 1.93)
  tube(ship, navy, 0, 0.08, 0, 0.757, 0.39, 1.24)
  tube(ship, hull, 0, 0.36, 0, 0.933, 0.216, 1.03)
  tube(ship, ivory, 0, 0.52, 0, 0.992, 0.122)
  tube(ship, wood, 0, 0.593, 0, 0.863, 0.092)
  if (tug) {
    box(a, ivory, 0, 1.032, -0.21, 1.231, 0.873, 1.661)
    box(a, teal, 0, 1.125, 0.63, 0.963, 0.461, 0.082)
    box(a, navy, 0, 1.537, -0.21, 1.47, 0.156, 1.864)
    tube(a, red, 0, 1.908, -0.616, 0.254, 0.737)
    tube(a, navy, 0, 2.256, -0.616, 0.293, 0.171)
    for (const s of [-1, 1])
      for (let j = 0; j < 3; j++)
        ring(a, navy, s * 0.913, 0.421, j * 0.77 - 0.77, 0.219, 0.081).rotation.y = PI / 2
  } else {
    tube(a, navy, 0, 1.989, 0, 0.042, 2.899)
    cloth(a, ivory, [0, 3.19, 0.074], [0.18, 0.968, 0.089], [0, 0.968, 1.383])
    cloth(a, hull, [0.18, 0.968, 0.089], [0, 0.968, 1.383], [0.174, 0.721, 0.089])
    cloth(a, hull, [0.174, 0.721, 0.089], [0, 0.968, 1.383], [0, 0.721, 1.586])
    cloth(a, ivory, [0, 2.956, -0.109], [0.15, 0.776, -0.12], [0, 0.776, -1.453])
    cloth(a, hull, [0, 3.453, 0], [0, 3.203, 0], [0.077, 3.328, 0.539])
    line(a, wood, [0, 0.691, -1.386], [0, 0.691, 1.486], 0.037)
  }
}
function bigWheel(g: T.Group) {
  for (const q of [-1, 1]) ring(g, q === 1 ? pink : teal, 0, 0, q * 0.19, 2.056, 0.092)
  for (let j = 0; j < 10; j++) {
    const a = (j * TAU) / 10,
      x = 2.06 * Math.cos(a),
      y = 2.06 * Math.sin(a)
    line(g, ivory, [0, 0, 0], [x, y, 0], 0.054)
    ball(g, [pink, yellow, blue, red, teal][j % 5], x, y, 0.071, 0.36, 0.391, 0.469)
    ball(g, ivory, x, y, 0.436, 0.183, 0.178, 0.1)
  }
  ball(g, yellow, 0, 0, 0.102, 0.436)
}
function tentacle(g: T.Group, amount = 1) {
  for (let s = 0; s < 9; s++) {
    const n = s / 8,
      r = (0.38 - 0.27 * n) * amount,
      x = 0.34 * Math.sin(n * 5) * amount
    ball(g, s % 2 ? 0x8550ab : 0x9955b5, x, n * 1.95 * amount, 0, r, r * 1.42, r)
    ball(g, 0xf794bc, x, n * 1.95 * amount, r * 0.73, r * 0.69, r * 0.69, r * 0.44)
  }
}
function kraken(g: T.Group) {
  ball(g, 0x9653ac, 0, 2.15, 0, 1.76, 1.725, 1.48)
  for (let j = 0; j < 6; j++) {
    const h = group(g, Math.cos((j * PI) / 3) * 1.115, 1.081, Math.sin((j * PI) / 3) * 1.114)
    h.rotation.y = (-j * PI) / 3
    h.rotation.z = -2.13
    tentacle(h, 0.75)
  }
  for (const s of [-1, 1]) {
    ball(g, ivory, s * 0.622, 2.405, 1.35, 0.53, 0.585, 0.357)
    ball(g, navy, s * 0.578, 2.37, 1.635, 0.286, 0.37, 0.172)
    ball(g, ivory, s * 0.663, 2.458, 1.818, 0.085)
    ball(g, 0xff80aa, s * 0.896, 1.838, 1.238, 0.289, 0.126, 0.208)
  }
  tube(g, navy, 0, 3.846, 0, 0.985, 0.184)
  tube(g, ivory, 0, 4.107, 0, 0.77, 0.48, 1.226)
  ball(g, yellow, 0, 3.991, 0.824, 0.156)
  ring(g, pink, 0, 1.76, 1.52, 0.202, 0.117)
}
function trophy(g: T.Group) {
  tube(g, navy, 0, 0.24, 0, 1.085, 0.49)
  tube(g, yellow, 0, 0.57, 0, 0.939, 0.25, 0.83)
  tube(g, 0xdf7714, 0, 0.843, 0, 0.706, 0.35, 0.57)
  tube(g, yellow, 0, 1.352, 0, 0.415, 0.721, 0.715)
  tube(g, yellow, 0, 2.583, 0, 0.464, 1.973, 2.8)
  tube(g, 0xffcc4b, 0, 3.608, 0, 1.414, 0.251)
  tube(g, 0xa44c19, 0, 3.744, 0, 1.239, 0.048)
  for (const s of [-1, 1]) ring(g, yellow, s * 1.288, 2.85, 0, 0.736, 0.145)
  ball(g, ivory, 0, 4.025, 0, 0.776)
  for (let j = 0; j < 5; j++) {
    const a = (j * TAU) / 5
    box(g, ivory, 0.331 * Math.sin(a), 2.789 + 0.331 * Math.cos(a), 1.047, 0.156, 0.524, 0.116).rotation.z =
      -a
  }
}

type Rect = { x: number; y: number; w: number; h: number }
const rect = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h })
const inside = (p: TouchPoint, r: Rect) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h
export function golfLayout({ w, h }: Pick<Frame, 'w' | 'h'>, stance = 1) {
  const flat = h < 432,
    phone = w < 625 && !flat,
    small = flat || w < 900
  const pad = flat ? 7 : w < 400 ? 9 : 15
  const bh = flat ? 47 : phone ? 53 : 62
  const width = Math.min(w - 2 * pad, flat ? 586 : 756)
  const deck = rect((w - width) / 2, h - bh - pad, width, bh)
  const action = phone ? clamp(w * 0.294, 90, 112) : flat ? 99 : 143
  const arrows = phone ? 44 : flat ? 46 : 55
  const left = rect(deck.x, deck.y, arrows, bh),
    right = rect(deck.x + arrows + 4, deck.y, arrows, bh)
  const fire = rect(deck.x + width - action, deck.y, action, bh)
  const spin = rect(fire.x, fire.y - 50, fire.w, 44)
  const start = right.x + right.w + 6
  const gauge = rect(start, deck.y, fire.x - start - 6, bh)
  const mw = phone ? clamp(w * 0.178, 56, 85) : flat ? 67 : clamp(w * 0.101, 92, 131)
  const mh = phone ? clamp(h * 0.177, 95, 148) : flat ? clamp(h * 0.363, 91, 136) : clamp(h * 0.267, 128, 204)
  const view = rect(
    phone && stance > 0 ? w - pad - mw : pad,
    (phone ? spin.y - 6 : flat || deck.x < pad + mw + 7 ? deck.y - 6 : h - pad) - mh,
    mw,
    mh,
  )
  return { flat, phone, small, pad, deck, fire, spin, gauge, left, right, view }
}

type BallModel = { body: T.Group; shadow: T.Mesh; prev: T.Vector2; spin: T.Quaternion }
type Tween = (t: number, now: number) => void
const xAxis = new T.Vector3(1, 0, 0),
  yAxis = new T.Vector3(0, 1, 0),
  zAxis = new T.Vector3(0, 0, 1)
const rotation = new T.Quaternion()

class CourseView {
  c: Course
  scene = new T.Scene()
  eyes: PuttingEyes
  private textures = new Set<T.Texture>()
  private materials = new Set<T.Material>()
  private meshes = new Set<T.BufferGeometry>()
  private update: Tween[] = []
  private decorative: Tween[] = []
  private blockers: { model: T.Group; radius: number }[] = []
  private water: ReturnType<typeof sea>
  private flag: T.Group
  private player?: PlayerRig
  private hand = new T.Vector3()
  private playerShadow: T.Object3D
  private models: BallModel[] = []
  private deck: T.Group
  private hero = group(this.scene)
  private heroCenter: Point = [0, 0]
  private now = -1
  private installed = false
  private portrait?: boolean
  constructor(
    public hole: number,
    low: boolean,
    me: number,
    course: Course,
  ) {
    this.c = course
    const late = hole === 8
    this.eyes = new PuttingEyes(this.c)
    const sky = golfSky(hole)
    this.attach(sky)
    const ambient = new T.HemisphereLight(0xfffdf1, 0x91b5c0, 1.705)
    const key = new T.DirectionalLight(late ? 0xffd5af : 0xfff7e6, 2.318)
    const rim = new T.DirectionalLight(0x9adeff, 1.165)
    key.position.set(-5, 8, 4)
    rim.position.set(2, 5, -6)
    this.scene.add(ambient, key, rim)
    this.scene.background = new T.Color(0x62bef2)
    this.water = sea(late)
    this.attach(this.water)
    this.deck = group(this.scene)
    const fairway = turf(this.c, accents[hole], this.deck)
    this.textures.add(dressTurf(fairway))
    this.attach(fairway)
    horizon(this.deck, hole, low)
    this.harbour(low)
    this.hazards()
    const [x, y] = this.c.cup
    this.flag = group(this.scene, x, height(this.c, y), -y)
    for (let i = 0; i < 5; i++) tube(this.flag, i % 2 ? ivory : navy, 0, 0.222 + i * 0.415, 0, 0.031, 0.422)
    ball(this.flag, yellow, 0, 2.126, 0, 0.081)
    this.pack(this.flag)
    this.blockers.push({ model: this.flag, radius: 0.13 })
    const fan = group(this.scene, x, height(this.c, y) + 1.724, -y)
    for (let i = 0; i < 9; i++) {
      const scale = 1 - i * 0.049
      box(
        fan,
        i === 0 ? ivory : red,
        0.063 + i * 0.112,
        0.093,
        0.054 * Math.sin(i * 0.69),
        0.121,
        scale * 0.463,
        0.054,
      )
    }
    this.pack(fan)
    this.blockers.push({ model: fan, radius: 0.24 })
    this.decorative.push((t) => {
      fan.rotation.y = 0.08 + 0.2 * Math.sin(t * 3)
      fan.scale.x = 0.96 + 0.04 * Math.cos(t * 4.5)
    })
    this.pack(this.deck)
    for (let i = 0; i < 6; i++) {
      const body = group(this.scene)
      const mesh = stampedBall(colors[i], i, i === me)
      this.materials.add(mesh.material)
      this.meshes.add(mesh.geometry)
      this.textures.add(mesh.material.map!)
      body.add(mesh)
      const shadow = shade(this.scene, 0, 0, 0.24, 0.197)
      const spin = new T.Quaternion().setFromAxisAngle(xAxis, -0.65)
      this.models.push({ body, shadow, prev: new T.Vector2(0, 0), spin })
    }
    const { club, shadow, pivot } = this.eyes
    this.scene.add(club, shadow)
    const head = group(pivot, 0, -1.24, -0.33)
    const sleeve = group(pivot, 0, -1.24, -0.33)
    const arms = sleeve
    buildPutter(head, arms)
    this.pack(head)
    this.pack(arms)
    shade(shadow, 0.034, 0.019, 0.395, 0.175, 0)
    this.playerShadow = shade(club, -0.96, 0.33, 0.39, 0.51, 0.047)
  }
  private attach(m: T.Mesh<T.BufferGeometry, T.Material>) {
    this.meshes.add(m.geometry)
    this.materials.add(m.material)
    this.scene.add(m)
  }
  private pack(g: T.Group) {
    batch(g)
    const model = g.children[0] as T.Mesh<T.BufferGeometry, T.Material>
    if (!model) return g
    this.meshes.add(model.geometry)
    this.materials.add(model.material)
    return g
  }
  private harbour(low: boolean) {
    const d = this.deck,
      c = this.c
    const len = c.lane.at(-1)![0],
      edge = Math.max(...c.lane.flatMap(([_, l, r]) => [-l, r]))
    const s = this.hole % 2 ? 1 : -1
    const x = s * (edge + 3.11),
      y = len * (this.hole === 0 ? 0.677 : 0.741)
    this.heroCenter = [x, y]
    const main = group(this.hero, x, 0, -y)
    island(main, 2.96)
    main.rotation.y = -s * 0.36
    const other = group(d, -x * 1.017, 0, -len * 0.601)
    island(other, 2.362)
    other.rotation.y = s * 0.38
    other.scale.setScalar(0.845)
    switch (this.hole) {
      case 0:
        lighthouse(main)
        main.scale.setScalar(0.9)
        spruce(main, -1.474, -0.843, 1.934)
        spruce(main, 1.537, 0.246, 1.215)
        cabin(other, teal)
        break
      case 1: {
        for (let i = 0; i < 3; i++) {
          box(main, wood, 0, 0.206 + i * 0.446, 0, 3.4, 0.411, 2.057)
          for (let k = -3; k <= 3; k++)
            box(main, copper, k * 0.47, 0.208 + i * 0.446, 1.009, 0.169, 0.379, 0.113)
        }
        const king = group(this.hero, x, 1.35, -y)
        crab(king, 1.384)
        this.pack(king)
        this.decorative.push((t) => {
          king.rotation.y = -0.31 + 0.249 * Math.sin(t * 1.6)
          king.position.y = 1.425 + 0.061 * Math.sin(t * 3)
        })
        cabin(other, coral)
        break
      }
      case 2: {
        parasol(main, coral)
        parasol(other, teal)
        for (const a of [main, other])
          for (const dir of [-1, 1]) {
            const seat = group(a, dir * 0.936, 0.323, 0.621)
            box(seat, ivory, 0, 0, 0.238, 0.733, 0.139, 1.176)
            box(seat, blue, 0, 0.53, -0.467, 0.733, 1.21, 0.147).rotation.x = -0.427
            for (const side of [-1, 1])
              box(seat, ivory, side * 0.277, 0.53, -0.467, 0.124, 1.221, 0.166).rotation.x = -0.427
          }
        break
      }
      case 3: {
        lighthouse(main, true)
        const wheel = group(this.hero, x, 3.066, -y + 1.295)
        blades(wheel)
        this.pack(wheel)
        this.update.push((t) => (wheel.rotation.z = rotorAngle(c, t)))
        cabin(other, 0x478dcc)
        break
      }
      case 4:
        cabin(main, 0x3985b5)
        for (let j = 0; j < 4; j++) {
          const u = group(other, j * 0.618 - 0.857, 0, Math.sin(j * 2) * 0.5)
          buoy(u, j % 2 ? red : yellow, 0.379)
        }
        break
      case 5: {
        const q = group(this.hero, x, 2.768, -y)
        bigWheel(q)
        this.pack(q)
        this.decorative.push((t) => (q.rotation.z = t * 0.239))
        for (const k of [-1, 1]) line(main, navy, [0, 2.775, 0], [k * 1.37, 0, 0], 0.163)
        cabin(other, pink)
        break
      }
      case 6:
        for (const g of [main, other]) {
          for (const side of [-1, 1]) {
            ball(g, 0x4a5d83, side * 1.198, 0.776, 0, 0.793, 1.721, 0.973)
            spruce(g, side * 1.518, -0.655, 2.826)
          }
          ball(g, 0x627491, 0, 2.251, 0.049, 1.705, 0.617, 0.963)
          ring(g, g === main ? yellow : 0x4bc6f1, 0, 1.055, 0.256, 1.012, 0.144)
        }
        break
      case 7: {
        kraken(main)
        for (const dir of [-1, 1]) {
          const arm = group(this.hero, x + dir * 2.05, 0.194, -y + 0.765)
          tentacle(arm, 1.46)
          this.pack(arm)
          this.decorative.push((t) => (arm.rotation.z = dir * (0.31 + 0.188 * Math.cos(t * 2))))
        }
        cabin(other, 0x37aba1)
        break
      }
      case 8:
        trophy(main)
        cabin(other, red)
        break
    }
    rope(main, -1.789, 1.73, 4, 0.894)
    this.pack(main)
    rope(other, -1.217, 1.49, 3, 0.809)
    for (const [at, z, v] of [
      [-1.465, -0.997, 1.194],
      [1.449, -1.07, 1.582],
    ])
      spruce(other, at, z, v)

    // A working pier, distant saltboxes and skiffs frame the playing surface.
    const pier = group(d, x + s * 0.153, -0.18, -len * 0.174)
    pier.rotation.y = -s * 0.183
    for (let j = 0; j < 13; j++) {
      box(pier, j % 2 ? 0xdd9054 : 0xe69f63, 0, 0.021, j * 0.324, 2.86, 0.225, 0.305)
      if (j % 4 === 0)
        for (const k of [-1, 1]) {
          tube(pier, 0x7a4634, k * 1.292, -0.757, j * 0.324, 0.15, 2.46)
          tube(pier, ivory, k * 1.292, 0.371, j * 0.324, 0.166, 0.116)
        }
    }
    for (const k of [0, 1]) {
      box(pier, copper, -0.411, 0.623, 0.523 + k * 1.211, 1.161, 1.042, 1.137)
      for (const h of [0.251, 0.948]) box(pier, wood, -0.411, h, 0.523 + k * 1.211, 1.187, 0.151, 1.179)
      for (const dir of [-1, 1])
        box(pier, wood, -0.411, 0.648, 1.099 + k * 1.211, 0.122, 1.146, 0.095).rotation.z = dir * 0.823
    }
    ring(pier, red, 0.46, 0.275, 2.937, 0.52, 0.158).rotation.x = PI / 2
    for (let i = 0; i < (low ? 3 : 6); i++) {
      const side = i % 2 ? 1 : -1,
        xx = side * (edge + 3.5 + 3.06 * (i % 3)),
        zz = i === 0 ? -1.72 : -len * (0.23 + i * 0.26)
      const ship = group(this.scene, xx, -1.554, zz)
      skiff(ship, [red, yellow, teal, pink][i % 4], i % 3 === 0)
      ship.rotation.y = 0.63 + 1.141 * i
      this.pack(ship)
      this.decorative.push((t) => {
        ship.rotation.z = 0.066 * Math.sin(1.67 * t + i)
        ship.position.y = -1.536 + 0.083 * Math.cos(t * 1.5 + i)
        ship.position.x = xx + 0.297 * Math.sin(t * 0.48 + i)
      })
    }
    for (let n = -2; n <= 2; n++) {
      if (n === 0) continue
      const out = group(d, n * 6.2, -0.756, -len - 10.36 + Math.cos(n * 2.21))
      island(out, 2.66)
      if (n % 2 === 0) cabin(out, [red, 0x53b3ac, blue][1 + n / 2])
      for (const dir of [-1, 1]) spruce(out, dir * 1.726, Math.sin(n), 2.112 + dir * 0.616)
    }
    if (!low)
      for (let n = 0; n < 3; n++) {
        const bird = group(this.scene)
        ball(bird, ivory, 0, 0, 0, 0.164, 0.127, 0.302)
        ball(bird, yellow, 0, 0.018, 0.316, 0.082, 0.06, 0.088)
        for (const side of [-1, 1]) {
          line(bird, ivory, [0, 0, 0], [side * 0.406, 0.162, 0], 0.076)
          line(bird, navy, [side * 0.405, 0.157, 0], [side * 0.621, 0.066, -0.03], 0.044)
        }
        this.pack(bird)
        this.decorative.push((t) => {
          const a = t * 0.186 + (TAU * n) / 3
          bird.position.set((edge + 6) * Math.sin(a), 3.454 + n * 0.334, -len - 3.7 + 3.414 * Math.cos(a))
          bird.rotation.set(0, a + PI / 2, 0.211 * Math.sin(t + n))
        })
      }
  }

  private hazards() {
    const c = this.c
    for (const peg of c.pegs) {
      const [x, y, r] = peg
      const mobile = !!peg[3],
        a = group(this.scene, x, height(c, y), -y)
      if (mobile) {
        if (this.hole === 7) {
          tentacle(a, 1.122)
          tube(a, 0x883983, 0, 0.215, 0, r, 0.412)
        } else crab(a, r * 0.86)
        tube(a, 0xd73755, 0, 0.065, 0, r, 0.13)
        this.pack(a)
        this.update.push((t) => {
          a.position.x = pegX(peg, t)
          a.rotation.y = 0.24 * Math.cos(t * peg[4]!)
          a.rotation.z = 0.073 * Math.sin(t * peg[4]! * 7)
        })
      } else {
        buoy(a, c.springs ? pink : accents[this.hole], r)
        if (c.springs) ring(a, yellow, 0, 0.37, 0, r * 0.984, 0.066).rotation.x = PI / 2
        this.pack(a)
      }
      this.blockers.push({ model: a, radius: r })
      const soft = shade(this.scene, x + 0.047, -y + 0.054, r * 1.19, r * 1.06, height(c, y) + 0.038)
      if (mobile) this.update.push(() => (soft.position.x = a.position.x + 0.047))
    }
    if (c.wheel) {
      const [x, y, r, , n] = c.wheel
      const bar = group(this.scene, x, height(c, y), -y)
      tube(bar, navy, 0, 0.29, 0, 0.504, 0.58)
      tube(bar, yellow, 0, 0.628, 0, 0.465, 0.11)
      ball(bar, red, 0, 0.697, 0, 0.333, 0.249, 0.333)
      for (let i = 0; i < n; i++) {
        const arm = group(bar)
        arm.rotation.y = (i * TAU) / n
        box(arm, red, r / 2, 0.279, 0, r, 0.361, 0.376)
        for (let j = 0; j < 4; j++) box(arm, ivory, ((j + 0.54) * r) / 4, 0.286, 0, r / 8, 0.37, 0.385)
        tube(arm, navy, r, 0.25, 0, 0.196, 0.426)
        tube(arm, yellow, r, 0.507, 0, 0.192, 0.092)
      }
      this.pack(bar)
      this.blockers.push({ model: bar, radius: 0.53 })
      this.update.push((t) => (bar.rotation.y = rotorAngle(c, t)))
      shade(this.scene, x + 0.096, -y, 0.78, 0.689, height(c, y) + 0.026)
    }
    if (c.canal) {
      const [from, to, , half] = c.canal,
        l = to - from
      const platform = group(this.scene, 0, 0, -(from + to) / 2)
      box(platform, navy, 0, -0.115, 0, half * 2, 0.206, l)
      for (let j = 0; j < 10; j++) {
        box(
          platform,
          j % 2 ? 0xe29b52 : 0xe9b764,
          0,
          -0.018,
          j * l * 0.1 - l * 0.45,
          half * 2,
          0.068,
          l * 0.095,
        )
      }
      for (const s of [-1, 1]) {
        box(platform, red, s * (half - 0.112), 0.034, 0, 0.235, 0.041, l)
        for (const k of [-1, 1]) {
          tube(platform, navy, s * (half - 0.105), 0.159, k * (l / 2 - 0.196), 0.115, 0.324)
          tube(platform, ivory, s * (half - 0.105), 0.335, k * (l / 2 - 0.196), 0.121, 0.061)
        }
        for (let j = 0; j < 2; j++) box(platform, ivory, s * (0.177 + j * 0.32), 0.04, 0, 0.153, 0.04, 0.876)
      }
      this.pack(platform)
      this.update.push((t) => (platform.position.x = ferryX(c, t)))
    }
    if (c.tunnel)
      c.tunnel.forEach(([x, y], k) => {
        const halo = group(this.scene, x, height(c, y), -y)
        for (let i = 0; i < 9; i++) {
          const tip = group(halo)
          tip.rotation.y = (i * TAU) / 9
          box(tip, k ? yellow : ivory, 0.957, 0.133, 0, 0.158, 0.105, 0.182)
        }
        this.pack(halo)
        this.update.push((t) => (halo.rotation.y = (k ? -1 : 1) * t * 0.71))
      })
  }

  private compose(f: Frame) {
    const phone = f.w / f.h < 0.85
    if (this.portrait === phone) return
    this.portrait = phone
    const c = this.c
    const [x, y] = this.heroCenter
    const far = c.lane.at(-1)![0]
    // In portrait place the signature island just beyond the last rail.
    // It remains a real landmark as the player swivels to line up a putt.
    const [dx, dy, k] = phone
      ? [
          [-4.41, far + 2, 0.84],
          [5.808, far + 1.85, 0.88],
          [-5.481, far + 1.78, 0.94],
          [4.805, far + 0.51, 0.93],
          [-4.586, far + 0.87, 0.86],
          [4.597, far + 0.73, 0.975],
          [-5.391, far + 1.35, 0.88],
          [5.756, far + 1.85, 1.02],
          [-5.776, far + 1.71, 0.94],
        ][this.hole]
      : this.hole === 0
        ? [-6.76, far - 0.36, 0.969]
        : [x, y, 1]
    this.hero.scale.setScalar(k)
    this.hero.position.set(dx - x * k, -1.58 * (1 - k), -dy + y * k)
  }
  project(x: number, y: number, h = 0) {
    return this.eyes.project(x, y, h)
  }
  golfer(i: number): Point {
    const p = this.models[i].body.position
    return [p.x, -p.z]
  }
  lift(i: number) {
    const p = this.models[i].body.position
    return Math.max(0, p.y - height(this.c, -p.z) - ballRadius - 0.015)
  }
  headAt(w: number, h: number): Point | undefined {
    const head = this.player?.joints.head
    if (!this.eyes.club.visible || !head) return
    const p = head.getWorldPosition(this.hand).project(this.eyes.camera)
    if (Math.abs(p.z) <= 1) return [(p.x + 1) * w * 0.5, (1 - p.y) * h * 0.5]
  }
  private stance(f: Frame, seat: number, power: number, rolling: boolean) {
    const e = this.eyes
    if (this.player?.seat !== seat) {
      this.player?.dispose()
      const actor = f.actors?.[seat]
      this.player = actor ? new PlayerRig(e.club, actor, seat) : undefined
    }
    const a = this.player
    this.playerShadow.visible = !!a
    if (!a) return
    a.root.position.set(-0.966, 0.034, 0.341)
    a.root.rotation.y = Math.PI * 0.5
    const t = f.time * 0.001
    if (!a.reset(t)) return
    const b = a.joints,
      swing = e.pivot.rotation.x
    const twist = swing * 0.392
    b.spine01.rotation.set(0.193, twist * 0.43, 0)
    b.spine02.rotation.set(0.176, twist * 0.33, 0)
    b.chest.rotation.set(0.198 + 0.031 * power, twist * 0.33, 0.1 * swing)
    b.head.rotation.set(rolling ? 0.045 : 0.475, rolling ? 0.817 : 0.012, 0)
    for (const [side, s] of [
      ['L', 1],
      ['R', -1],
    ] as const) {
      b['thigh' + side].rotation.set(-0.276, 0, s * 0.145)
      b['shin' + side].rotation.set(0.488, 0, 0)
      b['foot' + side].rotation.set(-0.212, 0.085 * s, -s * 0.145)
    }
    a.ground(0.096)
    // Follow the putter through impact. Targets are points on the
    // tapered grip in pivot space, not fixed hand gestures.
    e.pivot.updateWorldMatrix(true, false)
    a.reach('L', e.pivot.localToWorld(this.hand.set(-0.525, -0.135, -0.034)))
    a.reach('R', e.pivot.localToWorld(this.hand.set(-0.48, -0.259, 0.034)))
  }
  render(f: Frame, i: number, angle: number, power: number, attempted: number, deck: number, cut: Spin) {
    const {
        time,
        event: { data: d, elapsed },
      } = f,
      c = this.c
    const t = clock(d, time)
    const first = !this.installed
    const dt = first ? 0 : clamp((time - this.now) / 1000, 0, 0.09)
    this.installed = true
    this.compose(f)
    this.now = time
    this.water.material.uniforms.t.value = f.reduced ? 0 : t
    for (const animate of this.update) animate(t, time)
    for (const animate of this.decorative) animate(f.reduced ? 0 : t, time)
    for (let j = 0; j < 6; j++) {
      const b = d.balls[j],
        model = this.models[j]
      const { body, shadow, prev, spin } = model
      const done = complete(d, b)
      const age = done && b.hit === 'cup' ? (time - b.hitAt!) / 1000 : 99
      const spray = b.hit === 'splash' && b.spray ? clamp((time - b.hitAt!) / 440) : 1
      body.visible = shadow.visible = active(f.s.players[j]) && (!done || age < 0.28) && spray > 0.64
      const advance = moving(b) ? clamp((time - elapsed) / 1000, 0, 0.05) : 0
      const ageMs = Math.abs(b.at - attempted) < 360 ? time - attempted : time - b.at
      const [x, y] = this.eyes.visualBall(j, b, ageMs, advance)
      const snap = first || done || !moving(b) || (prev.x - x) ** 2 + (prev.y - y) ** 2 > 6.25
      const alpha = snap ? 1 : 1 - Math.exp(-dt * 47)
      const dx = (x - prev.x) * alpha,
        dy = (y - prev.y) * alpha
      prev.x += dx
      prev.y += dy
      if (moving(b)) {
        spin.premultiply(rotation.setFromAxisAngle(xAxis, -dy / ballRadius))
        spin.premultiply(rotation.setFromAxisAngle(zAxis, -dx / ballRadius))
        if (b.spin) spin.premultiply(rotation.setFromAxisAngle(yAxis, (-dt * b.spin) / ballRadius))
      } else if (j === f.me && !done) {
        // Line up the painted stripe each time we mark the new lie.
        spin.setFromAxisAngle(yAxis, -angle).multiply(rotation.setFromAxisAngle(xAxis, -0.65))
      }
      body.quaternion.copy(spin)
      const fall = done ? 1 - ease(age / 0.24) : ease((spray - 0.64) / 0.36)
      const loft = Math.max(0, (b.loft ?? 0) + advance * (b.lift ?? 0))
      body.position.set(prev.x, height(c, prev.y) + ballRadius * fall + 0.015 + loft, -prev.y)
      body.scale.setScalar(fall)
      shadow.position.set(prev.x + 0.034 + loft * 0.12, height(c, prev.y) + 0.073, -prev.y + 0.021)
      const shadowSize = 1.32 * fall / (1 + loft * 0.48)
      shadow.scale.set(0.24 * shadowSize, 0.197 * shadowSize, 1)
    }
    const b = d.balls[i]
    const done = complete(d, b)
    const eyes = this.eyes
    eyes.place({
      seat: i,
      time,
      w: f.w,
      h: f.h,
      deck,
      dt,
      ball: b,
      done,
      target: this.golfer(i),
      spin: cut,
      angle,
      power,
      attempted,
      reduced: f.reduced,
    })
    if (f.me < 0 || time >= d.start + holeLimit) eyes.club.visible = eyes.shadow.visible = false
    if (eyes.club.visible) this.stance(f, i, power, moving(b) && time - b.at > 246)
    // A ball is allowed to stop directly against an obstacle. If it ends
    // up between the eyes and the lie, fade it until the sightline clears.
    for (const { model, radius } of this.blockers) {
      const x = model.position.x - eyes.origin.x,
        z = model.position.z - eyes.origin.z
      const cs = Math.cos(eyes.yaw),
        sn = Math.sin(eyes.yaw)
      const behind = z * cs - x * sn
      const fade =
        !moving(b) &&
        !done &&
        behind > 0.04 &&
        behind < 4.23 + radius &&
        Math.abs(x * cs + z * sn) < radius + 0.27
      const m = (model.children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>).material
      if (m.transparent !== fade) {
        m.transparent = fade
        m.opacity = fade ? 0.114 : 1
        m.depthWrite = !fade
        m.needsUpdate = true
      }
    }
    // Balls play through one another. If another player rolls between your
    // eyes and your ball, leave their spot on the map and keep your lie clear.
    const [u, v] = this.project(...this.golfer(i), ballRadius + this.lift(i))
    for (const [k, m] of this.models.entries()) {
      if (k === i || !m.body.visible) continue
      const [x, y] = this.golfer(k)
      const [px, py] = this.project(x, y, ballRadius + this.lift(k))
      if (
        eyes.radius(x, y) > f.h * 0.077 ||
        (!done && Math.hypot(px - u, py - v) < eyes.radius(x, y) + eyes.radius(b.x, b.y) * 0.9)
      )
        m.body.visible = m.shadow.visible = false
    }
    f.gl.render(this.scene, eyes.camera)
  }
  visible(i: number) {
    return this.models[i].body.visible
  }
  dispose() {
    this.player?.dispose()
    this.textures.forEach((t) => t.dispose())
    this.meshes.forEach((g) => g.dispose())
    this.materials.forEach((m) => m.dispose())
    this.scene.clear()
  }
}

type Ctx = CanvasRenderingContext2D
type Sheet = ReturnType<typeof golfLayout>
function rounded(q: Ctx, r: Rect, fill: string, radius = 12, stroke?: string) {
  q.beginPath()
  q.roundRect(r.x, r.y, r.w, r.h, radius)
  q.fillStyle = fill
  q.fill()
  if (stroke) {
    q.strokeStyle = stroke
    q.lineWidth = 1.35
    q.stroke()
  }
}
function disc(q: Ctx, x: number, y: number, r: number, fill: string, stroke?: string, width = 1.5) {
  q.beginPath()
  q.arc(x, y, r, 0, TAU)
  q.fillStyle = fill
  q.fill()
  if (stroke) {
    q.strokeStyle = stroke
    q.lineWidth = width
    q.stroke()
  }
}
function text(
  q: Ctx,
  s: string,
  x: number,
  y: number,
  px: number,
  color = cream,
  align: CanvasTextAlign = 'center',
  max = 999,
  display = false,
) {
  q.font = '900 ' + px + 'px ' + (display ? badge : regular)
  q.textBaseline = 'middle'
  q.textAlign = align
  q.fillStyle = color
  q.fillText(s, x, y, Math.max(1, max))
}
function path(q: Ctx, pts: Point[], color: string, width = 2) {
  q.lineCap = 'round'
  q.lineJoin = 'round'
  q.beginPath()
  for (const [x, y] of pts) q.lineTo(x, y)
  q.strokeStyle = color
  q.lineWidth = width
  q.stroke()
}
function tick(q: Ctx, x: number, y: number, size: number, color = ink) {
  path(
    q,
    [
      [x - size * 0.6, y],
      [x - size * 0.16, y + size * 0.42],
      [x + size * 0.63, y - size * 0.456],
    ],
    color,
    2.2,
  )
}
function distance(c: Course, b: GolfBall) {
  return Math.hypot(c.cup[0] - b.x, c.cup[1] - b.y)
}
function entrants(f: Frame) {
  return f.s.players.flatMap((p, i) => (active(p) ? [i] : []))
}
function score(d: GolfState, i: number) {
  const b = d.balls[i]
  return sum(b.card) + (complete(d, b) ? 0 : b.shots)
}
function lead(f: Frame) {
  const { data: d } = f.event
  const seats = entrants(f)
  return drawOrder(d, seats, (a, b) => {
    const x = d.balls[a],
      y = d.balls[b]
    return (
      score(d, a) - score(d, b) ||
      Number(complete(d, y)) - Number(complete(d, x)) ||
      x.card.filter((n) => n === 7).length - y.card.filter((n) => n === 7).length ||
      y.card.filter((n) => n === 1).length - x.card.filter((n) => n === 1).length ||
      x.ms - y.ms
    )
  })
}

function headline(
  f: Frame,
  s: Sheet,
  i: number,
  trace?: Preview,
  pulling = false,
  map = false,
  spin: Spin = 0,
) {
  const {
      w,
      ctx: q,
      time,
      event: { data: d },
    } = f,
    c = courseFor(d),
    b = d.balls[i]
  const { pad, phone, flat } = s
  const size = flat ? 45 : phone ? 53 : 59
  const width = phone ? w - pad * 2 : flat ? Math.min(232, w * 0.338) : Math.min(292, w * 0.375)
  const stop = pad + width
  rounded(q, rect(pad, pad + 3, width, size), ink + '51', 12)
  rounded(q, rect(pad, pad, width, size), ink + 'f6', 12, '#effff544')
  const flag = flat ? 40 : phone ? 48 : 59
  q.beginPath()
  q.roundRect(pad, pad, flag, size, [12, 4, 4, 12])
  q.fillStyle = gold
  q.fill()
  const cx = pad + flag / 2
  text(q, 'HOLE', cx, pad + size * 0.238, flat ? 9 : 11, ink)
  text(
    q,
    d.hole + 1 + '/9',
    cx,
    pad + size * 0.654,
    flat ? 21 : phone ? 25 : 30,
    ink,
    'center',
    flag - 6,
    true,
  )
  const titleX = pad + flag + (flat ? 8 : 12)
  const timer = stop - size * 0.52
  const space = timer - size * 0.51 - titleX
  text(
    q,
    c.name.toUpperCase(),
    titleX,
    pad + size * 0.344,
    flat ? 19 : phone ? 24 : 28,
    cream,
    'left',
    space,
    true,
  )
  const edge = f.event.edges[i] ?? 0
  const impairment = f.s.world?.people[i] ? intox(f.s.world.people[i]) : 0
  const buff = edge > 0 ? '  •  Wide cup' : edge < 0 || impairment > 0.55 ? '  •  Tight cup' : ''
  const shots = Math.min(strokeLimit, b.shots + Number(!moving(b)))
  const metric = complete(d, b) ? sum(b.card) + ' total' : 'SHOT ' + shots + '/' + strokeLimit + buff
  text(
    q,
    'PAR ' + c.par + '   /   ' + metric,
    titleX,
    pad + size * 0.751,
    flat ? 10 : 12,
    mint,
    'left',
    space,
  )
  const remain = d.next ? Math.max(d.next - time, 0) : clamp(d.start + holeLimit - time, 0, holeLimit)
  const hot = !d.next && remain <= 5000
  const r = size * 0.326,
    cy = pad + size * 0.5
  disc(q, timer, cy, r, ink, '#496376', 3.5)
  q.lineWidth = 3.8
  q.strokeStyle = hot ? salmon : gold
  q.beginPath()
  q.arc(timer, cy, r, -PI / 2, -PI / 2 + (TAU * remain) / (d.next ? 1600 : holeLimit))
  q.stroke()
  text(
    q,
    '' + Math.ceil(remain / 1000),
    timer,
    cy + 1,
    flat ? 17 : phone ? 19 : 23,
    hot ? salmon : cream,
    'center',
    r * 1.72,
    true,
  )
  if (!d.next && !complete(d, b)) {
    const opening = f.touch
      ? 'Tap the flag. Slide POWER up for fine control.'
      : gameKeys.prompt('Q aims at the pin. Hold Shift to fine-tune.')
    const tip =
      map && trace
        ? f.touch
          ? 'Tap the enlarged map to aim.'
          : 'Click the map to aim.'
        : trace && spin
          ? (spin < 0 ? 'Left' : 'Right') + ' spin. Watch the curve.'
          : f.me >= 0 && d.hole === 0 && !b.shots
            ? opening
            : c.hint
    const contact = time - (b.hitAt ?? -9999) < 900 ? status(b.hit) : undefined
    const warning =
      trace?.result === 'splash'
        ? trace.landing && c.canal && trace.landing[1] < c.canal[1]
          ? 'Short jump. Add power.'
          : 'Water ahead. Time the ferry.'
        : trace?.hit === 'lip'
          ? 'Too fast. Ease off the power.'
          : ''
    const locked =
      f.me >= 0 && !trace && !moving(b) && b.ready <= time && time >= 0 && time < d.start + holeLimit
    const lined = trace?.result === 'cup'
    const hint =
      contact ||
      (pulling
        ? 'Release to putt'
        : warning ||
          (lined
            ? 'On line!  ' + (f.touch ? 'Tap PUTT' : gameKeys.prompt('Press SPACE'))
            : locked
              ? 'Waiting to swing'
              : flat && tip.length > 31
                ? tip.split('.')[0] + '.'
                : tip))
    const y = pad + size
    const paper = warning || (contact && b.hit === 'splash') ? salmon : lined ? mint : cream
    rounded(q, rect(pad + 3, y - 1, width - 6, flat ? 22 : 26), paper, 7)
    text(q, hint, pad + width / 2, y + (flat ? 10 : 12), flat ? 10 : 12, ink, 'center', width - 18)
  }
}

function leaderboard(f: Frame, s: Sheet) {
  const {
      w,
      ctx: q,
      event: { data: d },
    } = f,
    { flat, phone, pad } = s
  const order = lead(f)
  if (phone) {
    const step = Math.min(53, (w - pad * 2) / Math.max(4, order.length)),
      y = pad + 100
    const x = w / 2 - (step * (order.length - 1)) / 2
    for (let j = 0; j < order.length; j++) {
      const i = order[j],
        xx = x + j * step
      const b = d.balls[i],
        done = complete(d, b)
      disc(q, xx - 6, y, 17, i === f.me ? gold : colors[i], ink)
      f.face(i, xx - 6, y, 13)
      const tint = done ? (b.card[d.hole] > strokeLimit ? salmon : mint) : cream
      disc(q, xx + 11, y + 5, 11, ink, colors[i])
      text(q, '' + score(d, i), xx + 11, y + 5.5, 11, tint)
    }
    return
  }
  const narrow = flat || w < 824
  const width = flat ? 88 : narrow ? 113 : 163
  const x = w - pad - width,
    y = pad,
    head = flat ? 21 : 29,
    row = flat ? clamp((f.h - 145) / 6, 19, 30) : narrow ? 34 : 39
  rounded(q, rect(x, y, width, head + row * order.length + 6), ink + 'e8', 13, '#f7ffef45')
  text(q, narrow ? 'STROKES' : 'TOTAL STROKES', x + width / 2, y + head / 2 + 1, flat ? 10 : 12, gold)
  for (let j = 0; j < order.length; j++) {
    const i = order[j],
      b = d.balls[i],
      done = complete(d, b)
    const cy = y + head + row * (j + 0.5)
    if (i === f.me) rounded(q, rect(x + 4, cy - row / 2 + 1, width - 8, row - 2), '#ffe37627', 8)
    const face = x + (flat ? 21 : 27)
    const r = flat ? 10.5 : 13
    disc(q, face, cy, r + 2.8, colors[i])
    f.face(i, face, cy, r)
    if (!flat)
      text(
        q,
        i === f.me ? 'YOU' : narrow ? names[i].slice(0, 2) : names[i],
        face + r + 9,
        cy + 0.6,
        12,
        i === f.me ? gold : cream,
        'left',
        narrow ? 24 : 68,
      )
    if (done) {
      const dx = x + width - (flat ? 41 : narrow ? 32 : 47),
        ok = b.card[d.hole] <= strokeLimit
      disc(q, dx, cy, flat ? 7 : 8, ok ? mint : salmon)
      if (ok) tick(q, dx, cy, 6)
      else text(q, '×', dx, cy + 0.6, 12, ink)
    }
    text(
      q,
      '' + score(d, i),
      x + width - (narrow ? 8 : 14),
      cy + 0.5,
      flat ? 18 : 21,
      cream,
      'right',
      21,
      true,
    )
  }
}

function mapRect(s: Sheet, open: boolean) {
  const v = s.view
  if (!open) return v
  const w = s.phone
    ? Math.min(144, s.deck.w * 0.414)
    : s.flat
      ? Math.min(149, s.deck.w * 0.274)
      : Math.min(244, s.deck.w * 0.336)
  const bottom = !s.phone && v.x + w + 6 > s.deck.x ? s.deck.y - 6 : v.y + v.h
  const h = Math.min(w * 1.65, bottom - (s.flat ? 78 : s.phone ? 137 : 111))
  return { x: s.phone && v.x > s.pad ? v.x + v.w - w : v.x, y: bottom - h, w, h }
}

export function golfMap(s: Sheet, map: boolean, c: Course) {
  const r = mapRect(s, map)
  const len = c.lane.at(-1)![0]
  const l = Math.min(...c.lane.map((p) => p[1]))
  const width = Math.max(...c.lane.map((p) => p[2])) - l
  const scale = Math.min((r.h - 29) / len, (r.w - 12) / width)
  const x0 = r.x + r.w / 2 - (l + width / 2) * scale,
    y0 = r.y + (r.h - 17 + len * scale) / 2 + 1
  const point = (x: number, y: number): Point => [x0 + x * scale, y0 - y * scale]
  const green = (x: number, y: number): Point => [(x - x0) / scale, (y0 - y) / scale]
  return { point, green, scale, r }
}

function courseMap(f: Frame, s: Sheet, map: boolean, i: number, trace?: Preview) {
  const {
    ctx: q,
    event: { data: d },
    time,
  } = f
  const c = courseFor(d),
    t = clock(d, time)
  const { point, scale, r } = golfMap(s, map, c)
  const R = clamp(scale * 0.44, 2.35, 5.8)
  rounded(q, r, ink + 'e4', 11, '#fff8e59f')
  const left = c.lane.map(([y, x]) => point(x, y))
  const right = c.lane.map(([y, , x]) => point(x, y)).reverse()
  q.beginPath()
  for (const [x, y] of [...left, ...right]) q.lineTo(x, y)
  q.closePath()
  q.fillStyle = '#29a27c'
  q.fill()
  q.lineWidth = map ? 2 : 1.2
  q.strokeStyle = '#caffde'
  q.stroke()
  q.save()
  q.clip()
  for (const [kind, x, y, rx, ry] of c.patches) {
    const [a, b] = point(x, y)
    q.beginPath()
    q.ellipse(a, b, rx * scale, ry * scale, 0, 0, TAU)
    q.fillStyle = { jet: '#e4ff88', ice: '#9deaff', ramp: '#ffb327', sand: '#ffc569', eddy: '#297fc6' }[kind]
    q.fill()
    if (kind === 'jet' || kind === 'ramp')
      path(
        q,
        [
          [a - R * 0.6, b + R * 0.6],
          [a, b - R * 0.5],
          [a + R * 0.6, b + R * 0.6],
        ],
        ink,
        1.5,
      )
  }
  if (c.canal) {
    const [a, b, , half] = c.canal
    const [ship, y] = point(ferryX(c, t), b)
    q.fillStyle = '#1978c2'
    q.fillRect(r.x, y, r.w, (b - a) * scale)
    q.fillStyle = '#e4be81'
    q.fillRect(ship - half * scale, y, half * 2 * scale, (b - a) * scale)
  }
  if (c.tunnel)
    c.tunnel.forEach(([x, y], j) => disc(q, ...point(x, y), R * 1.35, ink, j ? gold : '#66dcff', 2))
  for (const p of c.pegs)
    disc(
      q,
      ...point(pegX(p, t), p[1]),
      Math.max(p[2] * scale, 1.6),
      p[3] ? salmon : c.springs ? '#ff84be' : cream,
      ink,
      0.8,
    )
  if (c.wheel) {
    const [x, y, l, , n] = c.wheel
    const from = point(x, y)
    for (let j = 0; j < n; j++) {
      const a = rotorAngle(c, t) + (TAU * j) / n
      path(q, [from, point(x + l * Math.cos(a), y + l * Math.sin(a))], salmon, R * 1.14)
    }
    disc(q, ...from, R, gold, ink, 1)
  }
  q.restore()
  const pin = point(...c.cup)
  disc(q, ...pin, R * 1.1, ink, cream, 1.4)
  if (trace) {
    const { path: pts } = trace
    const draw = (line: Point[]) => {
      if (line.length < 2) return
      path(q, line, ink, map ? 4 : 2.85)
      path(q, line, trace.result === 'splash' ? salmon : gold, map ? 2.4 : 1.66)
    }
    let line: Point[] = []
    for (let j = 0; j < pts.length; j++) {
      if (j && Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]) > 1.25) {
        draw(line)
        line = []
      }
      line.push(point(...pts[j]))
    }
    draw(line)
    if (trace.firstBank && map) disc(q, ...point(...trace.firstBank), R, cream, ink, 1.35)
    if (trace.landing) disc(q, ...point(...trace.landing), R * 1.24, '#0000', cream, 1.4)
    disc(q, ...point(...trace.end), R * 0.91, trace.result === 'cup' ? mint : gold, ink, 1)
  }
  for (const k of [...entrants(f).filter((j) => j !== i), i]) {
    const b = d.balls[k]
    if (complete(d, b)) continue
    const [x, y] = point(b.x, b.y)
    if (k === i) disc(q, x, y, R + 2.42, cream, ink, 1.2)
    disc(q, x, y, R, colors[k], ink, 1.1)
  }
  text(q, map ? 'MAP  −' : 'MAP  +', r.x + r.w / 2, r.y + r.h - 10, s.flat ? 10 : 11, cream)
}

function pin(f: Frame, v: CourseView) {
  const { w, h } = f
  const [x, y] = v.c.cup
  const eyes = v.eyes,
    origin = eyes.camera.position
  const pts = v.project(x, y, 2.135),
    cup = v.project(x, y, 0.11)
  const a = signed(Math.atan2(x - origin.x, y + origin.z) - eyes.yaw)
  const tx = pts[0] < -5000 ? (a < 0 ? -999 : w + 999) : pts[0]
  return { ...pinLabel(w, h, tx, pts[1], v.headAt(w, h)), cup, pts }
}
// Use the same placement when drawing and picking. On a short screen the
// golfer can stand between the flag and the camera after a long pan.
export function pinLabel(w: number, h: number, tx: number, ty: number, head?: Point) {
  const width = h < 432 ? 53 : 67
  const margin = width / 2 + 7
  const phone = w < 625 && h >= 432
  const rightMargin = phone ? margin : margin + (h < 432 ? 97 : w < 824 ? 130 : 179)
  let x1 = clamp(tx, margin, w - rightMargin)
  const edge = tx < margin || tx > w - rightMargin
  const nearHUD = x1 < (h < 432 ? 265 : 342) || phone
  const top = phone ? 144 : nearHUD ? (h < 432 ? 89 : 120) : 23
  let y1 = clamp(edge ? h * 0.419 : ty - 23, top, h * 0.58)
  if (head) {
    const r = clamp(h * 0.054, 15, 44),
      dx = width * 0.5 + r + 5,
      dy = 18 + r
    if (Math.abs(x1 - head[0]) < dx && Math.abs(y1 - head[1]) < dy) {
      if (head[1] - dy >= top) y1 = head[1] - dy
      else if (head[0] + dx <= w - rightMargin) x1 = head[0] + dx
      else if (head[0] - dx >= margin) x1 = head[0] - dx
      else y1 = Math.min(h * 0.58, head[1] + dy)
    }
  }
  return { x: x1, y: y1, width, left: tx < margin, right: tx > w - rightMargin }
}
function pinMarker(f: Frame, v: CourseView, b: GolfBall) {
  const q = f.ctx
  const { x, y, width, left, right, pts, cup } = pin(f, v)
  const narrow = f.h < 432,
    h = narrow ? 20 : 24
  const tint = cream
  if (!left && !right) {
    if (pts[1] - y > h * 0.53)
      path(
        q,
        [
          [x, y + h * 0.5],
          [pts[0], pts[1]],
        ],
        ink,
        1.7,
      )
    if (pts[1] > y && cup[1] > pts[1]) {
      disc(q, pts[0], pts[1], narrow ? 2.44 : 3.6, gold, ink, 1.1)
    }
  }
  const r = rect(x - width / 2, y - h * 0.5, width, h)
  rounded(q, r, ink + 'f2', 7, '#ffda69')
  const a = left ? '‹ ' : '',
    z = right ? ' ›' : ''
  text(q, a + distance(v.c, b).toFixed(1) + ' m' + z, x, y + 0.8, narrow ? 12 : 14, tint, 'center', width - 6)
  if (!left && !right) {
    const Y = y + h * 0.5 - 1
    q.beginPath()
    q.moveTo(x - 5, Y)
    q.lineTo(x, Y + 6)
    q.lineTo(x + 5, Y)
    q.fillStyle = gold
    q.fill()
  }
}

function status(hit: Contact | undefined) {
  return (
    hit &&
    (
      {
        rail: 'Bank shot',
        spring: 'Spring buoy!',
        sand: 'In the sand',
        ice: 'Sliding on ice',
        ramp: 'Off the ramp!',
        land: 'Touchdown',
        jet: 'Speed boost!',
        eddy: 'In the current',
        sweep: 'Deflected!',
        tunnel: 'Through the tunnel!',
        splash: 'Splash! Back to your last spot',
        lip: 'Lip out! Try a gentler putt',
        cup: 'In the cup!',
        rest: '',
      } satisfies Record<Contact, string>
    )[hit]
  )
}

const bankLabel = (count: number) => count + (count === 1 ? ' BANK' : ' BANKS')
function scorecard(f: Frame, s: Sheet, i: number) {
  const {
      ctx: q,
      w,
      event: { data: d },
      me,
    } = f,
    b = d.balls[i]
  const { flat, pad } = s
  const c = courseFor(d),
    n = b.card[d.hole],
    ok = n <= strokeLimit
  const label = !n
    ? 'Watching ' + names[i]
    : !ok
      ? b.shots >= strokeLimit
        ? 'LIMIT  +7'
        : 'TIME  +7'
      : n === 1
        ? 'HOLE IN ONE!'
        : n < c.par - 1
          ? 'EAGLE!'
          : n < c.par
            ? 'BIRDIE!'
            : n === c.par
              ? 'PAR'
              : n === c.par + 1
                ? 'BOGEY'
                : n + ' STROKES'
  const bg = !n ? cream : ok ? gold : salmon
  const width = Math.min(w - pad * 2, flat ? 422 : 502)
  const rim = rect((w - width) / 2, f.h - pad - (flat ? 48 : 69), width, flat ? 48 : 69)
  const title = width * (w < 380 ? 0.33 : 0.36)
  rounded(q, rim, ink + 'f2', 14, '#ecfff147')
  const x = rim.x + title / 2
  text(q, label, x, rim.y + rim.h * 0.37, flat ? 20 : 26, bg, 'center', title - 10, true)
  let info = 'CREW PUTTING'
  if (d.next) info = d.hole === 8 ? 'FINAL SCORES' : 'NEXT HOLE'
  else if (me < 0) info = 'SPECTATING'
  else if (ok && b.banks) info = bankLabel(b.banks)
  text(q, info, x, rim.y + rim.h * 0.77, flat ? 9 : 11, cream, 'center', title - 10)
  const step = (width - title - 8) / 10
  for (let j = 0; j < 10; j++) {
    const xx = rim.x + title + step * j
    const color = j === 9 ? gold : j === d.hole ? mint : cream
    const key = j === 9 ? 'Σ' : String(j + 1)
    const value = String(j === 9 ? score(d, i) : (b.card[j] ?? '–'))
    text(q, key, xx + step / 2, rim.y + rim.h * 0.25, flat ? 10 : 12, color)
    const cell = rect(xx + 1, rim.y + rim.h * 0.426, step - 2, rim.h * 0.42)
    rounded(q, cell, b.card[j] === 7 ? salmon : color, 4)
    text(q, value, xx + step / 2, cell.y + cell.h / 2 + 1, flat ? 16 : 20, ink, 'center', step - 4, true)
  }
}

function track(g: Rect) {
  return rect(g.x + 12, g.y + g.h * 0.616, g.w - 24, Math.max(7, g.h * 0.139))
}
const routes: Partial<Record<Contact, string>> = {
  ice: 'Ice',
  sand: 'Sand',
  jet: 'Boost',
  eddy: 'Current',
  sweep: 'Deflect',
  spring: 'Spring',
  tunnel: 'Tunnel',
}
export function routeLabel(shot: Preview, rise: number, high = false) {
  if (shot.landing) return 'Jump'
  if (shot.hit && routes[shot.hit]) return routes[shot.hit]
  if (shot.banks) return 'Bank'
  if (Math.abs(rise) > 0.1) return rise > 0 ? 'Uphill' : 'Downhill'
  return high ? 'High tide' : 'Green'
}
function controls(
  f: Frame,
  s: Sheet,
  i: number,
  power: number,
  traj: Preview | undefined,
  dragging: boolean,
  spin: Spin,
  fine: boolean,
) {
  const {
      ctx: q,
      w,
      time,
      touch,
      event: { data: d },
    } = f,
    b = d.balls[i]
  const { flat, phone, left, right, gauge, fire } = s
  const keyboard = !touch && !phone && !flat
  const enabled = !!traj
  const tag = enabled ? 'PUTT' : moving(b) ? 'ROLLING' : 'WAIT'
  const pad = s.spin
  if (enabled) {
    for (const side of [-1, 1] as const) {
      const selected = spin === side,
        width = (pad.w - 2) / 2
      const x = pad.x + (side > 0 ? width + 2 : 0)
      const color = selected ? ink : mint
      rounded(
        q,
        rect(x, pad.y, width, pad.h),
        selected ? mint : ink + 'ed',
        10,
        selected ? cream : '#ffffff85',
      )
      const cx = x + width / 2,
        y = pad.y + 14
      q.save()
      q.translate(cx, y)
      q.scale(side, 1)
      q.beginPath()
      q.arc(-2, 4, 8, PI * 0.94, PI * 1.93)
      q.lineWidth = 2.4
      q.strokeStyle = color
      q.stroke()
      path(
        q,
        [
          [0, 0],
          [6, 3],
          [8, -4],
        ],
        color,
        2.4,
      )
      disc(q, -2, 4, 3, selected ? ink : cream)
      q.restore()
      const key = keyboard ? gameKeys.label(side < 0 ? 'KeyZ' : 'KeyX') + '  ' : ''
      text(
        q,
        key + (selected ? 'RESET' : side < 0 ? 'L SPIN' : 'R SPIN'),
        cx,
        pad.y + 33,
        keyboard ? 11 : 10,
        selected ? ink : cream,
        'center',
        width - 5,
      )
    }
  } else if (moving(b)) {
    const speed = Math.hypot(b.vx, b.vy)
    rounded(q, pad, ink + 'e8', 11, '#ffffff75')
    const mid = pad.x + pad.w / 2
    text(q, speed.toFixed(1) + ' m/s', mid, pad.y + 14, 16, cream, 'center', pad.w - 8, true)
    let movement = 'BALL SPEED'
    if (b.loft !== undefined) movement = 'AIRBORNE'
    else if (b.banks) movement = bankLabel(b.banks)
    else if (b.spin) movement = b.spin < 0 ? 'LEFT SPIN' : 'RIGHT SPIN'
    text(q, movement, mid, pad.y + 32, 10, mint, 'center', pad.w - 7)
  }
  for (const [a, sig] of [
    [left, -1],
    [right, 1],
  ] as const) {
    rounded(q, a, ink + 'f5', 12, '#ffffff85')
    const cx = a.x + a.w / 2,
      cy = a.y + a.h * (keyboard ? 0.382 : 0.508)
    path(
      q,
      [
        [cx - 4 * sig, cy - 8],
        [cx + 4 * sig, cy],
        [cx - 4 * sig, cy + 8],
      ],
      enabled ? mint : '#80919f',
      3.6,
    )
    if (keyboard) text(q, gameKeys.label(sig === -1 ? 'KeyA' : 'KeyD'), cx, a.y + a.h - 12, 11, cream, 'center', a.w - 5)
  }
  rounded(q, gauge, ink + 'f6', 12, '#fffbd771')
  const bounds = track(gauge)
  text(
    q,
    fine ? 'FINE' : keyboard ? gameKeys.prompt('POWER   W / S') : 'POWER',
    bounds.x,
    gauge.y + gauge.h * 0.294,
    flat ? 11 : 12,
    cream,
    'left',
    gauge.w - (fine ? 72 : 63),
  )
  text(
    q,
    (power * 100).toFixed(fine ? 1 : 0) + '%',
    gauge.x + gauge.w - 11,
    gauge.y + gauge.h * 0.3,
    flat ? 17 : 20,
    gold,
    'right',
    fine ? 56 : 41,
    true,
  )
  rounded(q, bounds, '#375568', 5)
  if (traj && gauge.w > 235) {
    const c = courseFor(d)
    const rise = height(c, c.cup[1]) - height(c, b.y)
    const left = Math.hypot(traj.end[0] - c.cup[0], traj.end[1] - c.cup[1])
    const route = routeLabel(traj, rise, d.high)
    const read = traj.result === 'cup' ? 'On line' : traj.result === 'splash' ? 'Water' : left.toFixed(1) + ' m left'
    text(q, route + '  ·  ' + read, bounds.x + bounds.w * 0.58, gauge.y + gauge.h * 0.3,
      12, traj.result === 'splash' ? salmon : mint, 'center', gauge.w - 177)
  }
  const fill = power * bounds.w
  rounded(q, { ...bounds, w: Math.max(3, fill) }, enabled ? mint : '#85aeb0', 5)
  for (let k = 1; k < 10; k++) {
    q.fillStyle = ink + '8f'
    q.fillRect(bounds.x + (bounds.w * k) / 10 - 1, bounds.y, 2, bounds.h)
  }
  const knob = bounds.x + fill
  disc(q, knob, bounds.y + bounds.h / 2, flat ? 7 : 9, cream, ink, 2)
  disc(q, knob, bounds.y + bounds.h / 2, 3.3, tealText)
  rounded(q, { ...fire, y: fire.y + 3 }, enabled ? '#bc6430' : '#274d5d', 13)
  rounded(q, fire, enabled ? gold : '#33566b', 13, enabled ? '#fff2ac' : '#9caeb2')
  text(
    q,
    dragging ? 'RELEASE' : tag,
    fire.x + fire.w / 2,
    fire.y + fire.h * (keyboard ? 0.4 : 0.52),
    flat ? 23 : 28,
    enabled ? ink : cream,
    'center',
    fire.w - 12,
    true,
  )
  if (keyboard) text(q, enabled ? gameKeys.label('Space').toUpperCase() : '', fire.x + fire.w / 2, fire.y + fire.h - 12, 11, ink)
}
const tealText = '#117473'

function aimLine(f: Frame, v: CourseView, trace: Preview, i: number) {
  const { ctx: q } = f,
    body = f.event.data.balls[i]
  const tint = trace.result === 'cup' ? mint : trace.result === 'splash' ? salmon : gold
  const thick = clamp(f.h / 275, 1.75, 3.5)
  let before: Point | undefined
  let last: Point | undefined
  const [ox, oy] = v.project(body.x, body.y, ballRadius)
  const r = v.eyes.radius(body.x, body.y)
  let dot = 0
  const screen = (x: number, y: number) =>
    x >= -35 && y >= -35 && x < f.w + 35 && y < oy - r * 0.62 && Math.hypot(x - ox, y - oy) > r + 2
  for (const [index, [x, y]] of trace.path.entries()) {
    const altitude = trace.heights[index]
    const a = v.project(x, y, 0.097 + altitude)
    if (altitude > 0.08 && screen(...a)) {
      const shadow = v.project(x, y, 0.075)
      if (screen(...shadow)) disc(q, ...shadow, thick * 0.7, ink + '92')
    }
    if (!screen(...a) || (last && Math.hypot(last[0] - x, last[1] - y) > 1.19)) before = undefined
    else if (before) {
      const gap = Math.hypot(a[0] - before[0], a[1] - before[1])
      if (gap > thick * 1.68) {
        const width = clamp(gap * 0.115, thick * 0.88, thick * 1.62)
        const mark: Point = [mix(before[0], a[0], 0.632), mix(before[1], a[1], 0.632)]
        path(q, [before, mark], ink + 'd6', width + 2.42)
        path(q, [before, mark], altitude || dot % 3 === 2 ? cream : tint, width)
      } else if (dot % 3 === 0) disc(q, a[0], a[1], thick * 0.8, tint, ink, 1)
      dot++
    }
    if (screen(...a)) before = a
    last = [x, y]
  }
  if (trace.firstBank) {
    const bank = v.project(...trace.firstBank, ballRadius)
    if (screen(...bank)) {
      disc(q, ...bank, thick * 2.48, cream, ink, 1.9)
      disc(q, ...bank, thick * 1.12, ink)
    }
  }
  if (trace.landing && trace.result !== 'splash') {
    const [u, h] = v.project(...trace.landing, 0.081)
    if (screen(u, h)) {
      const r = clamp(v.eyes.radius(...trace.landing, 0.32), 6, 23)
      q.beginPath()
      q.ellipse(u, h, r, r * 0.37, 0, 0, TAU)
      q.strokeStyle = ink
      q.lineWidth = 4
      q.stroke()
      q.strokeStyle = cream
      q.lineWidth = 2
      q.stroke()
    }
  }
  const [x, y] = v.project(...trace.end, 0.113)
  if (!screen(x, y)) return
  const size = clamp(v.eyes.radius(...trace.end, 0.214), f.h < 432 ? 6 : 9, 19)
  disc(q, x, y, size, ink, ink, 2)
  disc(q, x, y, size - 1, tint)
  if (trace.result === 'cup') tick(q, x, y, size * 0.97)
  else if (trace.result === 'splash') {
    const d = size * 0.446
    for (const k of [-1, 1])
      path(
        q,
        [
          [x - d, y - d * k],
          [x + d, y + d * k],
        ],
        ink,
        2,
      )
  } else disc(q, x, y, size * 0.328, ink)
}

type Track = { time: number; x: number; y: number; loft: number }
function golfBalls(f: Frame, scene: CourseView, trails: Track[][], i: number) {
  const {
    ctx: q,
    time,
    event: { data: d },
  } = f
  const order = entrants(f).sort((a, b) => Number(a === i) - Number(b === i))
  for (const j of order) {
    const b = d.balls[j],
      tail = trails[j]
    const [x, y] = scene.golfer(j)
    const loft = scene.lift(j)
    const last = tail.at(-1)
    if (last && Math.hypot(last.x - x, last.y - y) > 2.2) tail.length = 0
    if (moving(b) && !f.reduced && last?.time !== time) tail.push({ x, y, time, loft })
    while (tail.length && time - tail[0].time > 220) tail.shift()
    const [u, v] = scene.project(x, y, ballRadius + loft)
    if (!scene.visible(j) || u < -30 || u > f.w + 30 || v < -30 || v > f.h + 30) {
      tail.length = 0
      continue
    }
    const radius = clamp(scene.eyes.radius(x, y), 4.6, 36)
    for (let n = 1; n < tail.length; n++) {
      const a = tail[n - 1],
        p = tail[n]
      const t = 1 - (time - a.time) / 230
      const first = scene.project(a.x, a.y, 0.171 + a.loft),
        next = scene.project(p.x, p.y, 0.171 + p.loft)
      if (first[0] < -500 || next[0] < -500) continue
      path(q, [first, next], colors[j] + 'ae', radius * t * 0.83)
    }
    if (complete(d, b) || (b.hit === 'splash' && time - b.hitAt! < 340)) continue
    if (j === i && f.me >= 0 && moving(b) && radius < 24) {
      disc(q, u, v, radius + 2.7, '#0000', ink, 3.21)
      disc(q, u, v, radius + 2.7, '#0000', cream, 1.8)
    }
    if (j !== i && radius < 6) disc(q, u, v, 3.2, colors[j], ink, 0.86)
  }
}

function celebration(f: Frame, scene: CourseView, b: GolfBall) {
  if (f.reduced || b.hitAt === undefined || !b.hit) return
  const q = f.ctx
  const age = (f.time - b.hitAt) * 0.001
  if (age < 0 || age > 1.22) return
  const cup = b.hit === 'cup'
  const water = b.hit === 'splash'
  const at: Point = (water ? b.spray : b.impact) ?? [b.x, b.y]
  const [x, y] = scene.project(...at, water ? -0.1 : 0.13)
  if (x < -100 || x > f.w + 100 || y < -40 || y > f.h + 100) return
  const sand = b.hit === 'sand'
  const palette = cup ? [salmon, gold, cream, mint, '#ef72bb'] :
    sand ? ['#d9943e', '#ffe599'] :
    water || b.hit === 'ice' || b.hit === 'eddy' ? ['#92fff8', cream] :
    b.hit === 'spring' ? ['#ff6bce', gold] : [cream, gold]
  if (!cup && age < 0.38) {
    const radius = scene.eyes.radius(...at, 0.28 + age * (water ? 2.6 : 1.71))
    q.save()
    q.beginPath()
    q.ellipse(x, y, radius, radius * 0.371, 0, 0, TAU)
    q.strokeStyle = palette[0]
    q.globalAlpha = 1 - age / 0.38
    q.lineWidth = 2.7
    q.stroke()
    q.restore()
  }
  const burst = clamp(f.h * 0.235, 74, 172)
  const n = cup ? 48 : water || sand ? 17 : 8
  for (let j = 0; j < n; j++) {
    const a = 2.39 * j
    const t = age - (j % 5) * 0.036
    const life = cup ? 1.02 : 0.42
    if (t < 0 || t > life) continue
    const u = t / life,
      fade = 1 - ease((u - 0.66) * 3)
    const radius = burst * (cup ? 1 : water ? 0.42 : 0.185)
    q.save()
    q.translate(
      x + Math.cos(a) * u * radius * 1.287,
      y - (1.91 * u + Math.sin(a) * 0.76 * u - 2.461 * u * u) * radius,
    )
    q.rotate(7.614 * t + j * 0.535)
    q.fillStyle = palette[j % palette.length]
    q.globalAlpha = fade
    const size = cup ? 4 : sand ? 1.4 : 2.55
    q.fillRect(-size / 2, -size, size, size * 2)
    q.restore()
  }
}

type Gesture = {
  id: number
  kind: 'aim' | 'power' | 'pull' | 'left' | 'right'
  x: number
  y: number
  initial: number
  tap: number
  active?: boolean
  previousX?: number
  trim?: boolean
}
type Key = 'left' | 'right' | 'more' | 'less'
const keys: Record<string, Key> = {
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyW: 'more',
  ArrowUp: 'more',
  KeyS: 'less',
  ArrowDown: 'less',
}
class MiniGolf implements GameView<GolfState> {
  remaining(f: Frame) {
    const { duration, data: d } = f.event
    const perHole = duration / courses.length
    const end = (d.next || d.start + perHole) + (courses.length - d.hole - 1) * perHole
    return Math.max(0, Math.min(duration, end) - Math.max(0, f.time))
  }
  how: [string, string] = [
    'Aim on the green, set power, then PUTT',
    'A / D aim · W / S power · Space putts · Fewest strokes wins',
  ]
  scene?: CourseView
  trails: Track[][] = []
  held = new Map<Key, number>()
  gesture?: Gesture
  map = false
  angle = 0
  power = 0.4
  spin: Spin = 0
  who = -1
  last = -1
  attempted = -1000
  shot = -1
  heard = -1
  aimReady = false
  private fine = false
  private release = () => {
    this.held.clear()
    this.gesture = undefined
    this.fine = false
  }
  cancelInputs() {
    this.release()
  }
  constructor() {
    if (typeof window !== 'undefined') window.addEventListener('blur', this.release)
  }
  private prepare(f: Frame, i: number) {
    const d = f.event.data,
      c = courseFor(d),
      b = d.balls[i]
    const dx = c.cup[0] - b.x,
      dy = c.cup[1] - b.y
    this.angle = b.shots ? Math.atan2(dx, dy) : 0
    this.spin = 0
    this.power = Math.round(100 * clamp((distance(c, b) * 0.81) / range, 0.038, 0.71)) / 100
    this.aimReady = true
    this.release()
  }
  private reset(f: Frame, i: number) {
    this.how = f.touch
      ? [
          'Tap the flag or slide to aim. Set power and PUTT.',
          'Or pull back from your ball and release. Fewest strokes wins.',
        ]
      : [
          'Q aims at the pin · Shift for precision · C enlarges the map',
          'A / D aim · W / S power · Space putts · Fewest strokes wins',
        ]
    const d = f.event.data
    if (this.scene?.hole !== d.hole || this.scene.c !== courseFor(d)) {
      this.scene?.dispose()
      this.scene = new CourseView(d.hole, f.low, f.me, courseFor(d))
    }
    this.trails = d.balls.map(() => [])
    this.who = i
    this.aimReady = false
    this.attempted = -1000
    this.shot = d.balls[i].shots
    this.heard = d.balls[i].hitAt ?? -1
    this.prepare(f, i)
  }
  private ready(f: Frame) {
    const d = f.event.data,
      b = d.balls[f.me]
    const w = f.s.world,
      p = w?.people[f.me]
    return !!(
      !f.interrupted &&
      b &&
      this.aimReady &&
      f.time - this.attempted >= 340 &&
      canPutt(d, b, f.time) &&
      !p?.ring &&
      !p?.buzz?.blackout &&
      (p?.buzz?.frozen ?? 0) <= (w?.goal ?? 0) + f.time
    )
  }
  private stroke(f: Frame) {
    if (!this.ready(f)) return
    f.send(putt(f.event.data, f.me, this.angle, this.power, this.spin))
    this.release()
    this.attempted = f.time
  }
  private hold(f: Frame, key: Key) {
    if (this.held.has(key)) return
    this.held.set(key, f.time)
    if (key === 'left' || key === 'right') this.angle += (key === 'left' ? -1 : 1) * (this.fine ? 0.003 : 0.012)
    else this.power = clamp(this.power + (key === 'more' ? 1 : -1) * (this.fine ? 0.002 : 0.01), 0.01, 1)
  }
  private steer(f: Frame, dt: number) {
    for (const [code, at] of this.held) {
      const age = f.time - at
      if (age < 136) continue
      const ramp = ease((age - 270) / 710)
      if (code === 'left' || code === 'right')
        this.angle += (code === 'left' ? -1 : 1) * (this.fine ? 0.112 : 0.423 + 1.72 * ramp) * dt
      else this.power = clamp(this.power + (code === 'more' ? 1 : -1) * (this.fine ? 0.071 : 0.33 + 0.58 * ramp) * dt, 0.01, 1)
    }
  }
  private aim(f: Frame, p: TouchPoint, g: Gesture) {
    if (g.kind === 'aim') {
      const dx = p.x - g.x
      if (Math.abs(dx) >= 6) g.active = true
      if (g.active) this.angle = g.initial + (dx * (this.fine ? 0.429 : 1.715)) / Math.min(690, f.w)
      else if (p.type === 'up') this.angle = g.tap
    }
    if (g.kind === 'power') {
      const line = track(golfLayout(f).gauge)
      // Slide up, then sideways to trim the current value. Keep the slower
      // gain through release so the finger can leave the slider anywhere.
      if (g.y - p.y > 25 || this.fine) g.trim = true
      const value = g.trim && g.previousX !== undefined
        ? this.power + (p.x - g.previousX) * 0.2 / line.w
        : (p.x - line.x) / line.w
      g.previousX = p.x
      this.power = clamp(value, 0.01, 1)
    }
    if (g.kind === 'pull') {
      const dx = g.x - p.x,
        dy = p.y - g.y
      const reach = Math.hypot(dx, dy)
      g.active = reach >= 13 && dy >= 8
      if (!g.active) return
      this.angle = g.initial + Math.atan2(dx, dy)
      this.power = clamp(reach / Math.min(153, f.h * 0.255), 0.01, 1)
    }
  }
  key(f: Frame, code: string, down: boolean) {
    if (code === 'ShiftLeft' || code === 'ShiftRight') {
      this.fine = down && this.ready(f)
      return
    }
    if (!down) {
      this.held.delete(keys[code])
      return
    }
    if (f.interrupted) return
    if (code === 'KeyC') {
      this.map = !this.map
      f.sound('tap')
      return
    }
    if (!this.ready(f)) return
    if (code === 'KeyQ') {
      const d = f.event.data, b = d.balls[f.me], pin = courseFor(d).cup
      this.angle = Math.atan2(pin[0] - b.x, pin[1] - b.y)
      f.sound('tap')
      return
    }
    if (code === 'KeyZ' || code === 'KeyX') {
      this.setSpin(f, code === 'KeyZ' ? -1 : 1)
      return
    }
    if (code === 'Space' || code === 'Enter' || code === 'KeyE') this.stroke(f)
    else if (keys[code]) this.hold(f, keys[code])
  }
  private setSpin(f: Frame, side: Spin) {
    this.spin = this.spin === side ? 0 : side
    f.sound('tap')
  }
  pointer(f: Frame, p: TouchPoint) {
    if (f.interrupted) return this.release()
    const view = this.scene,
      b = f.event.data.balls[f.me]
    if (!view || !b) return
    if (p.type === 'down') {
      if (this.gesture) return
      const s = golfLayout(f, view.eyes.club.scale.x)
      if (!complete(f.event.data, b) && inside(p, mapRect(s, this.map))) {
        const chart = golfMap(s, this.map, view.c)
        if (this.map && this.ready(f) && p.y < chart.r.y + chart.r.h - 22) {
          const [x, y] = chart.green(p.x, p.y)
          const dx = x - b.x,
            dy = y - b.y
          if (Math.hypot(dx, dy) > 0.11) this.angle = Math.atan2(dx, dy)
          f.sound('tap')
          return
        }
        this.map = !this.map
        f.sound('tap')
        return
      }
      if (!this.ready(f)) return
      if (inside(p, s.spin)) {
        this.setSpin(f, p.x < s.spin.x + s.spin.w / 2 ? -1 : 1)
        return
      }
      if (inside(p, s.fire)) {
        this.stroke(f)
        return
      }
      const [x, y] = view.project(b.x, b.y, 0.18)
      const flag = pin(f, view)
      const toCup = Math.atan2(view.c.cup[0] - b.x, view.c.cup[1] - b.y)
      const banner = clamp(view.eyes.radius(...view.c.cup, 1.12), 12, 72)
      const nearFlag =
        (Math.abs(flag.x - p.x) < flag.width * 0.6 && Math.abs(flag.y - p.y) < 24) ||
        (Math.abs(p.x - flag.pts[0]) < banner &&
          p.y >= flag.pts[1] - 4 &&
          p.y <= flag.pts[1] + banner * 0.784) ||
        Math.hypot(flag.cup[0] - p.x, flag.cup[1] - p.y) < (f.touch ? 18 : 11) ||
        (Math.abs(flag.cup[0] - p.x) < (f.touch ? 16 : 11) && p.y >= flag.pts[1] && p.y <= flag.cup[1])
      const kind = inside(p, s.left)
        ? 'left'
        : inside(p, s.right)
          ? 'right'
          : inside(p, s.gauge)
            ? 'power'
            : Math.hypot(p.x - x, p.y - y) < Math.max(f.touch ? 26 : 18, view.eyes.radius(b.x, b.y) + 5)
              ? 'pull'
              : 'aim'
      if (kind === 'left' || kind === 'right') this.hold(f, kind)
      this.gesture = {
        id: p.id,
        kind,
        x: p.x,
        y: p.y,
        initial: this.angle,
        tap: nearFlag ? toCup : view.eyes.bearing(p.x, p.y),
      }
      this.aim(f, p, this.gesture)
    } else if (this.gesture?.id === p.id) {
      const g = this.gesture
      if (p.type !== 'cancel') this.aim(f, p, g)
      if (p.type === 'cancel' || p.type === 'up') {
        if (g.kind === 'left' || g.kind === 'right') this.held.delete(g.kind)
        if (p.type === 'up' && g.kind === 'pull' && g.active) this.stroke(f)
        this.gesture = undefined
      }
    }
  }
  draw(f: Frame) {
    const d = f.event.data,
      order = lead(f)
    // A stroke can reshuffle the leaderboard before the ball even moves.
    // Spectators keep watching that player through the roll and the cup.
    const previous = this.scene?.hole === d.hole && order.includes(this.who) ? d.balls[this.who] : undefined
    const follow =
      previous && (!complete(d, previous) || (previous.hit === 'cup' && f.time - previous.hitAt! < 780))
    let i = f.me
    if (i < 0) {
      if (f.follow !== undefined && order.includes(f.follow)) i = f.follow
      else if (follow) i = this.who
      else i = order.find((j) => !complete(d, d.balls[j])) ?? order[0] ?? 0
    }
    if (this.scene?.hole !== d.hole || this.scene.c !== courseFor(d) || i !== this.who) this.reset(f, i)
    const view = this.scene!,
      b = d.balls[i]
    const dt = clamp((f.time - this.last) / 1000, 0, 0.09)
    this.last = f.time
    if (b.shots !== this.shot) {
      this.release()
      this.shot = b.shots
      this.aimReady = false
      if (f.me >= 0) golfImpact('putt', this.power, clamp((86 - (f.time - this.attempted)) * 0.001, 0, 0.086))
    }
    if (!moving(b) && !this.aimReady && !complete(d, b)) this.prepare(f, i)
    if (b.hitAt !== undefined && b.hitAt !== this.heard && f.me >= 0) {
      this.heard = b.hitAt
      if (b.hit) golfImpact(b.hit)
      if (b.hit === 'cup' && b.shots === 1) f.sound('win')
      if (b.hit === 'jet' || b.hit === 'tunnel') f.sound('go')
    }
    const ready = this.ready(f)
    if (ready) this.steer(f, dt)
    else this.release()
    view.render(f, i, this.angle, this.power, this.attempted, golfLayout(f).deck.y, this.spin)
    const s = golfLayout(f, view.eyes.club.scale.x)
    const player = f.s.world?.people[i]
    const adv = { edge: f.event.edges[i] ?? 0, impairment: player ? intox(player) : 0 }
    const trace = ready
      ? previewPutt(d, i, this.angle, this.power, f.time, adv, this.spin)
      : undefined
    if (trace) aimLine(f, view, trace, i)
    golfBalls(f, view, this.trails, i)
    celebration(f, view, b)
    if (!complete(d, b)) pinMarker(f, view, b)
    headline(f, s, i, trace, this.gesture?.kind === 'pull' && !!this.gesture.active, this.map, this.spin)
    leaderboard(f, s)
    if (f.me >= 0 && !complete(d, b)) courseMap(f, s, this.map, i, trace)
    if (complete(d, b) || f.me < 0) scorecard(f, s, i)
    else
      controls(f, s, i, this.power, trace, this.gesture?.kind === 'pull' && !!this.gesture.active, this.spin,
        this.fine || !!this.gesture?.trim)
  }
  dispose() {
    if (typeof window !== 'undefined') window.removeEventListener('blur', this.release)
    this.release()
    this.scene?.dispose()
    this.scene = undefined
  }
}
export default function create(): GameView<GolfState> {
  return new MiniGolf()
}
