import * as T from 'three'
import { ball, box, group, line, ring, shade, tube } from '../art'
import {
  bull,
  bullCentre,
  flight,
  rim,
  target,
  wallReturn,
  type Rower,
  type Wall,
} from '../../shared/festival/workout-rules'
import {
  card,
  coral,
  ease,
  forearm,
  gold,
  hand,
  ice,
  ink,
  metal,
  mix,
  navy,
  own,
  pack,
  pi,
  sign,
  teal,
  wheel,
  white,
} from './sports-art'
import { black, gull, pool, red, steel } from './workout-loft'
import type { Body, GymFrame } from './workout-scene'
import { wallProjection } from './workout-layout'
import { rowPath, throwPath } from './workout-motion'

const { min, max, sin, cos, atan } = Math
const sides = [-1, 1]
type Parent = T.Object3D

function between(o: Parent, color: number, size: number, taper = 1) {
  const mesh = tube(o, color, 0, 0, 0, size, 1, taper)
  const vector = new T.Vector3(),
    up = new T.Vector3(0, 1, 0)
  return (a: T.Vector3, b: T.Vector3) => {
    mesh.position.lerpVectors(a, b, 0.5)
    mesh.scale.y = vector.subVectors(b, a).length()
    mesh.quaternion.setFromUnitVectors(up, vector.normalize())
  }
}

function ergometer(o: Parent) {
  const g = group(o)
  for (const z of [-1.4, 0.59]) {
    wheel(g, black, 0, 0.094, z, 0.056, 0.655)
    for (const side of sides) {
      wheel(g, steel, side * 0.301, 0.094, z, 0.071, 0.071)
      line(g, ink, [side * 0.182, 0.091, z], [0, 0.261, z - 0.06], 0.031)
    }
  }
  box(g, metal, 0, 0.274, -0.444, 0.114, 0.075, 2.209)
  box(g, black, 0, 0.315, -0.449, 0.065, 0.009, 2.16)
  box(g, teal, 0, 0.385, -1.159, 0.163, 0.219, 0.926, 1)
  wheel(g, black, 0, 0.628, -1.565, 0.369, 0.279)
  for (const side of sides) {
    wheel(g, pool, side * 0.14, 0.628, -1.565, 0.332, 0.067)
    wheel(g, black, side * 0.181, 0.628, -1.565, 0.27, 0.046)
    wheel(g, gold, side * 0.212, 0.628, -1.565, 0.098, 0.037)
    const plate = group(g, side * 0.136, 0.324, -0.913)
    plate.rotation.x = -0.406
    box(plate, black, 0, 0, 0, 0.176, 0.451, 0.095, 1)
    box(plate, metal, 0, 0.121, 0.057, 0.151, 0.184, 0.031)
    box(plate, steel, 0, -0.173, 0.064, 0.157, 0.032, 0.152)
  }
  for (let j = -7; j <= 7; j++) {
    const a = j * 0.167
    wheel(g, j % 3 ? steel : ice, 0, 0.628 + 0.37 * sin(a), -1.565 + 0.37 * cos(a), 0.011, 0.244)
  }
  box(g, ink, 0, 0.766, -1.162, 0.136, 0.131, 0.265, 1)
  box(g, gold, 0, 0.768, -1.024, 0.094, 0.046, 0.026)
  box(g, black, 0, 0.768, -1.007, 0.057, 0.023, 0.022)
  line(g, navy, [0, 0.676, -1.225], [0, 1.144, -1.349], 0.038)
  box(g, black, 0, 1.131, -1.328, 0.483, 0.306, 0.112, 1)
  box(g, pool, 0, 1.132, -1.261, 0.427, 0.247, 0.041, 1)
  for (let j = -2; j <= 2; j++)
    box(g, j === 0 ? gold : steel, j * 0.063, 1.036, -1.219, 0.041, 0.021, 0.025, 1)
  pack(g)
  shade(o, 0, -0.67, 0.567, 1.83)
  const rotor = group(o, 0, 0.628, -1.565)
  rotor.name = 'flywheel'
  for (let j = 0; j < 10; j++) {
    const a = (j * pi) / 5
    box(rotor, j ? pool : gold, 0, 0.376 * sin(a), 0.376 * cos(a), 0.151, 0.027, 0.009).rotation.x = -a
  }
  return pack(rotor)
}

function monitor(o: Parent) {
  const lcd = card(o, 0, 1.156, -1.234, 0.389, 0.174, () => {}, 384)
  const tex = lcd.material.map!
  const cv = tex.image as HTMLCanvasElement,
    c = cv.getContext('2d')!
  let previous = -1,
    streak = 0
  return (metres: number, chain: number) => {
    if (previous === metres && chain === streak) return
    previous = metres
    streak = chain
    c.fillStyle = '#081c27'
    c.fillRect(0, 0, cv.width, cv.height)
    c.fillStyle = '#8be9e0'
    c.font = '900 29px "Nunito Sans"'
    c.fillText(chain >= 2 ? 'FAST  ×' + chain : 'DISTANCE', 17, 39)
    gull(c, 333, 34, 69)
    c.fillStyle = '#fcffd7'
    c.font = '900 93px "Barlow Condensed"'
    c.fillText(String(metres) + ' M', 16, 123)
    for (let i = 0; i < 15; i++) {
      c.fillStyle = i * 5 < metres ? '#5cefc8' : '#335665'
      c.fillRect(i * 24 + 15, 138, 18, 15)
    }
    tex.needsUpdate = true
  }
}

export function rowing(body: Body) {
  const { scene, cam } = body
  const o = group(scene, 0.374, 0, -3.362)
  const rotor = ergometer(o)
  let last = -1,
    spin = 0
  const counter = monitor(o)
  const slider = group(o),
    handle = group(o)
  box(slider, black, 0, 0.412, 0, 0.362, 0.164, 0.319, 1)
  box(slider, pool, 0, 0.466, 0, 0.369, 0.067, 0.327, 1)
  pack(slider)
  wheel(handle, steel, 0, 0, 0, 0.024, 0.548)
  wheel(handle, gold, 0, 0, 0, 0.029, 0.047)
  for (const side of sides) {
    wheel(handle, black, side * 0.173, 0, 0, 0.029, 0.216)
    wheel(handle, teal, side * 0.275, 0, 0, 0.034, 0.027)
    for (let j = 0; j < 7; j++) wheel(handle, navy, side * (0.106 + 0.023 * j), 0, 0, 0.03, 0.006)
  }
  pack(handle)
  const belt = between(o, black, 0.009)
  const cable = new T.Vector3(0, 0.768, -1.011)
  const limbs = group(o)
  const crew = sides.map((side) => {
    const shoe = group(limbs, side * 0.136, 0.328, -0.802)
    shoe.rotation.x = -0.406
    box(shoe, white, 0, 0, 0, 0.128, 0.324, 0.102, 1)
    box(shoe, body.shoes, 0, 0, 0.049, 0.119, 0.312, 0.127, 1)
    for (let i = 0; i < 4; i++) box(shoe, white, 0, 0.094 - 0.021 * i, 0.119, 0.076, 0.008, 0.01)
    box(shoe, black, 0, 0.021, 0.103, 0.177, 0.064, 0.065, 1)
    box(shoe, gold, 0, 0.023, 0.141, 0.064, 0.031, 0.014)
    pack(shoe)
    const knee = group(limbs)
    ball(knee, body.pants, 0, 0, 0, 0.094, 0.096, 0.092)
    pack(knee)
    return {
      side,
      shoe,
      knee,
      arm: forearm(limbs, body.skin, body.shirt),
      grip: hand(limbs, side, body.skin, 'grip'),
      thigh: between(limbs, body.pants, 0.099, 0.921),
      shin: between(limbs, body.pants, 0.068, 1.3),
      ankle: new T.Vector3(side * 0.134, 0.242, -0.689),
      hip: new T.Vector3(),
      elbow: new T.Vector3(),
    }
  })
  return (f: GymFrame, s: Rower | undefined, t: number) => {
    limbs.visible = !!s
    counter(s?.count || 0, s?.chain ?? 0)
    if (!s) {
      last = -1
      spin = 0
      handle.position.set(0, 0.776, -0.924)
      slider.position.z = 0
      belt(cable, handle.position)
      return
    }
    const { drive, legs, finish } = rowPath(s, t)
    const dt = last >= 0 ? min(0.08, max(0, (t - last) / 1000)) : 0
    last = t
    const power = s.held < 0 ? 0 : (s.target < 900 ? 10 : 7) + min(2, s.chain ?? 0)
    spin = T.MathUtils.damp(spin, power, power ? 6.4 : 2.7, dt)
    if (!f.reduced) rotor.rotation.x += spin * dt
    cam.fov = min(109, max(66, (360 * atan(0.604 / (f.w / f.h))) / pi))
    const travel = f.reduced ? 0.086 * legs : 0.274 * legs
    cam.position.copy(o.position)
    cam.position.z += 0.093 + travel
    cam.position.y = 1.236 + (f.reduced ? 0 : 0.062 * drive)
    cam.rotation.set(-0.252 - (f.reduced ? 0 : 0.041 * drive), 0, 0)
    slider.position.z = mix(-0.194, 0.168, legs)
    handle.position.set(0, 0.831 + 0.075 * drive + 0.053 * finish, -0.736 + 0.347 * legs + 0.174 * finish)
    belt(cable, handle.position)
    for (const h of crew) {
      h.knee.position.set(
        h.side * (0.182 + 0.027 * (1 - legs)),
        mix(0.704, 0.409, legs),
        mix(-0.44, -0.318, legs),
      )
      h.hip.set(h.side * 0.151, 0.512, slider.position.z + 0.13)
      h.thigh(h.hip, h.knee.position)
      h.shin(h.ankle, h.knee.position)
      h.grip.position.set(h.side * 0.183, -0.069, 0.081).add(handle.position)
      h.grip.rotation.set(-0.548, 0, 0)
      h.elbow.set(h.side * (0.475 + 0.085 * finish), 0.933 - 0.076 * finish, 0.15 + travel)
      h.arm(h.elbow, h.grip.position, 1.03)
    }
  }
}

function medicineBall(o: Parent) {
  const cv = document.createElement('canvas')
  cv.width = 512
  cv.height = 256
  const c = cv.getContext('2d')!
  c.fillStyle = '#111d2a'
  c.fillRect(0, 0, 512, 256)
  for (let j = 0; j < 8; j++) {
    c.fillStyle = j % 2 ? '#e9492f' : '#f97824'
    c.fillRect(j * 64 + 2, 9, 60, 238)
    c.fillStyle = '#8c2621'
    for (let k = 0; k < 45; k++) {
      c.fillRect(j * 64 + 4, k * 5 + 16, 1, 3)
      c.fillRect(j * 64 + 59, k * 5 + 16, 1, 3)
    }
  }
  c.fillStyle = '#101f32'
  c.fillRect(0, 82, 512, 92)
  for (const y of [88, 166]) {
    c.fillStyle = '#ffce51'
    c.fillRect(0, y, 512, 3)
  }
  c.font = '900 35px "Barlow Condensed"'
  c.textAlign = 'center'
  for (const x of [128, 384]) {
    gull(c, x, 111, 79)
    c.fillStyle = '#fff8e1'
    c.fillText('6 KG', x, 158)
  }
  const map = new T.CanvasTexture(cv)
  map.colorSpace = T.SRGBColorSpace
  const orb = own(
    new T.Mesh(new T.SphereGeometry(0.126, 40, 24), new T.MeshStandardMaterial({ map, roughness: 0.76 })),
  )
  o.add(orb)
  orb.name = 'medicine ball'
  return orb
}

function board(o: Parent) {
  const wall = group(o, 0, 1.834, -3.362)
  box(wall, black, 0, 0, 0, 3.294, 2.118, 0.232, 1)
  box(wall, pool, 0, 0, 0.109, 3.221, 2.04, 0.058, 1)
  box(wall, ink, 0, 0, 0.151, 3.057, 1.866, 0.031)
  for (let j = -6; j <= 6; j++) box(wall, navy, j * 0.25, 0, 0.169, 0.011, 1.821, 0.009)
  for (let j = -3; j <= 3; j++) box(wall, navy, 0, j * 0.25, 0.169, 3.015, 0.011, 0.009)
  for (const side of sides) {
    box(wall, ice, 0, side * 0.882, 0.184, 2.93, 0.017, 0.013)
    box(wall, black, side * 1.527, 0, 0.145, 0.101, 1.944, 0.032)
    for (let i = -4; i <= 4; i++) {
      box(wall, i % 2 ? coral : gold, side * 1.531, i * 0.186, 0.17, 0.037, 0.103, 0.014).rotation.z =
        side * 0.41
    }
    for (const y of [-0.892, 0.891]) ball(wall, metal, side * 1.553, y, 0.189, 0.029)
    box(wall, black, side * 1.348, -1.32, -0.09, 0.114, 0.996, 0.15)
    box(wall, coral, side * 1.348, -1.34, -0.008, 0.052, 0.739, 0.028)
  }
  pack(wall)
  const label = sign(o, 'WALL BALLS', 0, 3.105, -3.255, 1.858, 0.368, '#ffe680', '#102436')
  const pad = group(o)
  const disk = (color: number, r: number, z: number, d: number) => {
    tube(pad, color, 0, 0, z, r, d).rotation.x = pi / 2
  }
  disk(black, rim / 1000 + 0.019, -0.034, 0.08)
  disk(coral, rim / 1000, 0.002, 0.027)
  disk(red, rim / 1000 - 0.031, 0.022, 0.032)
  disk(white, bull / 1000 + 0.017, 0.035, 0.025)
  disk(teal, bull / 1000, 0.05, 0.025)
  disk(gold, bullCentre / 1000, 0.063, 0.008)
  ring(pad, black, 0, 0, 0.069, 0.073, 0.011)
  disk(black, 0.023, 0.069, 0.01)
  pack(pad)
  return { pad, label }
}

// Cup the medicine ball from below. Fingers follow the ball's radius and
// the thumbs meet at the back. Both hands fan away from the rebound.
function catchHand(o: Parent, side: number, skin: number) {
  const palm = group(o)
  palm.name = side < 0 ? 'left catch' : 'right catch'
  const pad = group(palm)
  ball(pad, skin, side * 0.103, -0.046, 0.077, 0.044, 0.064, 0.029).rotation.y = side * 0.91
  ball(pad, skin, side * 0.117, -0.079, 0.09, 0.039, 0.043, 0.037)
  for (let j = 0; j < 4; j++) {
    const y = [0.09, 0.076, 0.056, 0.033][j],
      r = 0.0125 - j * 0.0007
    const angle = 0.655 + j * 0.181
    const pt = (height: number, a: number) => {
      const radius = Math.sqrt(0.135 ** 2 - height ** 2)
      return [side * radius * sin(a), height, radius * cos(a)]
    }
    const a = pt(-0.031, angle + 0.133)
    const b = pt(0.009, angle + 0.119)
    const c = pt(y * 0.693, angle + 0.057)
    const d = pt(y, angle - 0.051)
    line(pad, skin, a, b, r * 1.08)
    line(pad, skin, b, c, r)
    line(pad, skin, c, d, r * 0.934)
    for (const [x, y, z] of [a, b, c, d]) ball(pad, skin, x, y, z, r)
  }
  const a = [side * 0.091, -0.064, 0.098],
    b = [side * 0.061, -0.052, 0.113],
    d = [side * 0.038, -0.024, 0.127]
  line(pad, skin, a, b, 0.023)
  line(pad, skin, b, d, 0.016)
  ball(pad, skin, b[0], b[1], b[2], 0.019)
  ball(pad, skin, d[0], d[1], d[2], 0.016)
  pack(pad)
  return palm
}

export function wallBalls(body: Body) {
  const { scene, cam } = body
  const o = group(scene, 6.432, 0, -4.217)
  const { pad, label } = board(o)
  const limbs = group(o)
  const orb = medicineBall(limbs)
  const heldAim = new T.Vector2()
  const hands = sides.map((side) => ({
    side,
    palm: catchHand(limbs, side, body.skin),
    arm: forearm(limbs, body.skin, body.shirt),
    wrist: new T.Vector3(),
    elbow: new T.Vector3(),
  }))
  return (f: GymFrame, s: Wall | undefined, t: number, aim?: { x: number; y: number }) => {
    limbs.visible = !!s
    label.visible = !s || f.w < f.h
    const pos = target(f.event.data.seed, max(0, f.event.data.set), t)
    const age = s ? t - s.at : 9999
    const hit =
      (s?.last || 0) > 0 ? max(0, sin((age - flight) * 0.024)) * (1 - ease(age, flight, flight + 250)) : 0
    pad.position.set(pos.x / 1000, 1.834 + pos.y / 1000, -3.103 - 0.045 * hit)
    if (!s) return
    const { scale } = wallProjection(f.w, f.h)
    cam.position.copy(o.position)
    cam.position.y = 1.584
    cam.rotation.set(0, 0, 0)
    cam.fov = (360 * atan(f.h / (2 * scale * 3.04))) / pi
    // Start a throw from the last pose seen before the finger lifted.
    // A quick tap starts at the chest, a drag starts to the side.
    if (s.at < 0 || age >= wallReturn(s)) heldAim.set(aim?.x ?? 0, aim?.y ?? 0)
    const { progress, extension, cup, restZ, spread, handX, ballX, ballY, ballZ } = throwPath(
      s,
      t,
      age < flight ? heldAim : aim,
    )
    const x = s.x / 1000
    orb.position.set(ballX, ballY, ballZ)
    const turn = f.reduced ? 0 : progress
    orb.rotation.set(
      -0.277 - pi * 2 * turn,
      (f.reduced ? 0 : 0.21 * sin(t * 0.002)) + x * turn,
      -x * 0.56 * turn,
    )
    orb.scale.set(1, 1, 1 - min(0.16, hit * 0.16))
    for (const h of hands) {
      h.palm.position.set(handX + h.side * 0.137 * spread, cup + 0.033 * spread, restZ)
      h.palm.rotation.set(-0.637 * spread, h.side * -0.24 * spread, h.side * 0.219 * spread)
      h.wrist
        .set(h.side * 0.12, -0.085, 0.091)
        .applyQuaternion(h.palm.quaternion)
        .add(h.palm.position)
      h.elbow.set(h.side * (0.271 + spread * 0.176), 1.06 + 0.071 * extension, -0.226)
      h.arm(h.elbow, h.wrist, 1.12)
    }
  }
}
