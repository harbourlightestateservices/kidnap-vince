import * as T from 'three'
import { ball, box, group, line, ring, shade, tube } from '../art'
import { benchRest, punchBeat, punchStart, type Bench, type Boxer } from '../../shared/festival/workout-rules'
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
  mint,
  navy,
  own,
  pack,
  pi,
  teal,
  wheel,
  white,
} from './sports-art'
import { black, gull, plaque, pool, red, steel } from './workout-loft'
import type { Body, GymFrame } from './workout-scene'
import { barPath, pressingLoad } from './workout-motion'

const { abs, cos, exp, max, min, sin, tan, atan } = Math
const sides = [-1, 1]

function glove(o: T.Object3D, side: number) {
  const g = group(o)
  const leather = side < 0 ? red : pool
  const highlight = side < 0 ? 0xfa563d : 0x0faaa0
  const shell = group(g)
  ball(shell, leather, 0, -0.029, 0.002, 0.082, 0.079, 0.091)
  ball(shell, highlight, 0, 0.019, -0.012, 0.091, 0.094, 0.099)
  ball(shell, leather, -side * 0.072, -0.017, -0.039, 0.04, 0.061, 0.068).rotation.x = 0.382
  ball(shell, black, 0, -0.056, -0.031, 0.074, 0.044, 0.069)
  const cuff = group(shell, 0, -0.077, 0.077)
  cuff.rotation.x = -pi / 4
  tube(cuff, black, 0, 0, 0, 0.074, 0.104, 1.12)
  for (const end of sides) tube(cuff, white, 0, end * 0.039, 0, 0.08 + end * 0.003, 0.01)
  box(cuff, black, 0, 0, 0.076, 0.082, 0.058, 0.019, 1)
  box(cuff, gold, 0, 0, 0.087, 0.051, 0.011, 0.006, 1)
  pack(shell)
  const logo = card(
    g,
    0,
    0.044,
    -0.012,
    0.086,
    0.047,
    (c, w, h) => gull(c, w / 2, h / 2, w, '#fff5d9'),
    128,
    true,
  )
  // Bend the print over the back of the glove so it stays flush on a cross.
  logo.geometry.dispose()
  logo.geometry = new T.PlaneGeometry(0.086, 0.047, 8, 5)
  const print = logo.geometry.attributes.position
  for (let i = 0; i < print.count; i++) {
    const x = print.getX(i) / 0.091,
      y = (print.getY(i) + 0.025) / 0.094
    print.setZ(i, 0.1 * Math.sqrt(1 - x * x - y * y))
  }
  return g
}

function heavyBag(o: T.Object3D) {
  const pivot = group(o, 0, 2.922, 0)
  const leather = group(pivot, 0, -1.451, 0)
  const g = group(leather)
  tube(g, red, 0, 0, 0, 0.239, 1.284)
  for (const side of sides) {
    ball(g, black, 0, side * 0.624, 0, 0.238, 0.053, 0.238)
    tube(g, ink, 0, side * 0.572, 0, 0.245, 0.135)
    tube(g, gold, 0, side * 0.497, 0, 0.245, 0.027)
    tube(g, white, 0, side * 0.458, 0, 0.242, 0.012)
    for (let k = 0; k < 4; k++) {
      const angle = k * pi * 0.5 + pi * 0.25,
        x = 0.237 * cos(angle),
        z = 0.237 * sin(angle)
      const strap = group(g, x, side * 0.587, z)
      strap.rotation.y = -angle + pi * 0.5
      box(strap, black, 0, 0, 0, 0.074, 0.169, 0.027)
      ball(strap, metal, 0, 0, 0.021, 0.012)
      if (side < 0) continue
      ring(strap, metal, 0, 0.097, 0, 0.035, 0.008)
      line(g, steel, [x, 0.71, z], [0, 1.415, 0], 0.011)
      for (let i = 0; i < 9; i++) {
        const t = (i + 0.5) / 9
        ring(g, ice, x * t, 1.409 - 0.691 * t, z * t, 0.017, 0.004).scale.y = 0.036
      }
    }
  }
  ring(g, ice, 0, 1.405, 0, 0.043, 0.012)
  tube(g, black, 0, 0.054, 0, 0.244, 0.269)
  for (const side of sides) {
    const pad = group(g, side * 0.107, 0.054, 0.216)
    pad.rotation.y = side * 0.447
    ball(pad, ink, 0, 0, 0, 0.087, 0.087, 0.025)
    ring(pad, side < 0 ? coral : teal, 0, 0, 0.008, 0.078, 0.009)
    ring(pad, white, 0, 0, 0.023, 0.032, 0.003)
    ball(pad, white, 0, 0, 0.026, 0.009)
  }
  box(g, black, 0, 0.312, 0.234, 0.188, 0.176, 0.029, 1)
  pack(g)
  card(
    leather,
    0,
    0.313,
    0.254,
    0.166,
    0.151,
    (c, w, h) => {
      gull(c, w / 2, h * 0.334, w * 0.95)
      c.fillStyle = '#fff8db'
      c.font = '900 ' + h * 0.32 + 'px "Barlow Condensed"'
      c.textAlign = 'center'
      c.fillText('IRON GULL', w / 2, h * 0.839, w * 0.934)
    },
    256,
    true,
  )
  const marks = sides.map((side) => {
    const cue = own(
      new T.Mesh(new T.TorusGeometry(0.077, 0.007, 8, 36), new T.MeshBasicMaterial({ color: mint })),
    )
    leather.add(cue)
    cue.position.set(side * 0.114, 0.054, 0.233)
    cue.rotation.y = side * 0.447
    return cue
  })
  return { pivot, marks }
}

export function boxing(body: Body) {
  const { scene, cam } = body
  const origin = group(scene, -5.181, 0, -1.87)
  const g = group(origin)
  tube(g, black, 0, 3.926, 0, 0.033, 2.11)
  tube(g, metal, 0, 2.994, 0, 0.057, 0.16)
  box(g, ink, 0, 4.961, 0, 0.354, 0.124, 1.81)
  pack(g)
  const { pivot, marks } = heavyBag(origin)
  const foam = group(origin, 0, 1.613, 0)
  foam.name = 'slip arm'
  wheel(foam, black, 0.346, 0, 0, 0.024, 0.246)
  wheel(foam, coral, 0.505, 0, 0, 0.048, 0.267)
  for (const x of [0.406, 0.587]) wheel(foam, gold, x, 0, 0, 0.049, 0.024)
  ball(foam, red, 0.637, 0, 0, 0.031, 0.048, 0.048)
  pack(foam)
  let sweepStart = -5000,
    sweepSide = 1
  const shadow = shade(origin, 0, 0, 0.586, 0.664)
  const arms = group(origin)
  const wristAxis = new T.Vector3(0, -1, 1).normalize()
  const shift = new T.Vector3(),
    twist = new T.Quaternion()
  const hands = sides.map((side) => ({
    side,
    glove: glove(arms, side),
    arm: forearm(arms, body.skin, body.shirt),
    wrist: new T.Vector3(),
    elbow: new T.Vector3(),
  }))
  // A player can also strike either pad directly as the bag swings.
  function padAt(f: GymFrame, x: number, y: number) {
    for (const [i, mark] of marks.entries()) {
      mark.getWorldPosition(shift).applyMatrix4(cam.matrixWorldInverse)
      const radius = max(22, (0.094 * f.h * cam.projectionMatrix.elements[5]) / (-2 * shift.z))
      shift.applyMatrix4(cam.projectionMatrix)
      if (Math.hypot(x - ((1 + shift.x) * f.w) / 2, y - ((1 - shift.y) * f.h) / 2) <= radius) {
        return i ? 'D' : 'A'
      }
    }
  }
  function draw(f: GymFrame, s: Boxer | undefined, time: number) {
    arms.visible = !!s
    const idle = s || f.reduced ? 0 : sin(time * 0.0025) * 0.014
    pivot.rotation.set(0, 0, idle)
    shadow.position.x = idle * 2
    const beat = s && s.step > 0 ? punchBeat(s, time) : -1
    marks.forEach((mark, i) => {
      mark.visible = !!s && s.cue[s.step] === (i ? 'D' : 'A')
      mark.material.color.setHex(beat >= 0 && beat <= 1 ? gold : mint)
      mark.scale.setScalar(1 + (f.reduced ? 0 : 0.062 * sin(time * 0.014)))
    })
    // A padded arm sweeps across the bag as the duck opens. Continue
    // through the dip even after a successful input changes the strip.
    const incoming = s && s.step > 0 && s.cue[s.step] === 'S'
    if (incoming) {
      sweepStart = punchStart(s)
      sweepSide = s.move === 'A' ? -1 : 1
    }
    const swing = ease(time - sweepStart, -275, 605)
    foam.visible = !f.reduced && !!s && !!(incoming || s.move === 'S') && swing > 0 && swing < 1
    foam.rotation.y = -pi / 2 + sweepSide * pi * (1 - 2 * swing)
    if (!s) return
    const aspect = f.w / f.h
    cam.fov = min(106, max(65, (360 * atan(0.573 / aspect)) / pi))
    const visible = min(1, (aspect * tan((cam.fov * pi) / 360)) / 0.693)
    const age = time - s.at
    const side = s.move === 'A' ? -1 : s.move === 'D' ? 1 : 0
    const duck = side ? 0 : ease(age, 0, 116) * (1 - ease(age, 184, 379))
    const punch = ease(age, 0, 101) * (1 - ease(age, 117, 281))
    const force = max(0, age - 88)
    const strike = sin(force * 0.0122) * exp(-force * 0.0033) * (s.ok ? 1 : 0.25)
    pivot.rotation.z = -side * strike * 0.081
    pivot.rotation.x = abs(side) * strike * 0.114 - duck * 0.064
    shadow.position.set(-side * strike * 0.14, 0.011, -strike * 0.2)
    const bob = f.reduced ? 0 : 0.009 * sin(time * 0.004)
    const eye = 1.607 + bob - duck * (f.reduced ? 0.096 : 0.276)
    cam.position.copy(origin.position)
    cam.position.y = eye
    cam.position.z += 0.984 + duck * 0.057
    cam.rotation.set(-0.093 + duck * 0.132, 0, f.reduced ? 0 : side * punch * 0.018)
    for (const h of hands) {
      const hit = h.side === side ? punch : 0
      const pos = h.glove.position
      const guard = 0.196 * visible
      // Follow the moving face of the bag through contact instead of
      // punching at the pad's resting position after it has recoiled.
      shift
        .set(h.side * 0.114, -1.397, 0.233)
        .applyQuaternion(pivot.quaternion)
        .add(pivot.position)
      shift.z += 0.101
      pos.set(h.side * (guard + duck * 0.034), eye - 0.19 + h.side * bob, 0.534).lerp(shift, hit)
      h.elbow.set(h.side * (0.278 - 0.032 * hit), eye - 0.483 + hit * 0.093, 0.764)
      // Swing the fist around the actual forearm axis. This keeps the
      // padded cuff over the wrist, including during a rotating cross.
      shift.subVectors(h.elbow, pos).normalize()
      h.glove.quaternion
        .setFromUnitVectors(wristAxis, shift)
        .multiply(twist.setFromAxisAngle(wristAxis, h.side * (0.235 - hit * 0.846)))
      h.wrist.copy(pos).addScaledVector(shift, 0.151)
      h.arm(h.elbow, h.wrist, 1.18)
    }
  }
  return { draw, padAt }
}

function barbell(o: T.Object3D) {
  const bar = group(o)
  bar.name = 'barbell'
  const g = group(bar)
  wheel(g, metal, 0, 0, 0, 0.024, 1.835)
  wheel(g, ice, 0, 0.012, 0.017, 0.007, 1.77)
  for (const s of sides) {
    wheel(g, black, s * 0.33, 0, 0, 0.0251, 0.421)
    for (let j = 0; j < 16; j++) wheel(g, steel, s * (0.138 + j * 0.025), 0, 0, 0.026, 0.008)
    wheel(g, ice, s * 0.728, 0, 0, 0.037, 0.351)
    for (const x of [0.544, 0.838]) wheel(g, gold, s * x, 0, 0, 0.051, 0.032)
    wheel(g, ink, s * 0.918, 0, 0, 0.029, 0.022)
  }
  pack(g)
  const weights = [coral, teal, gold, steel, mint, red].map((color, j) => {
    const plate = group(bar)
    for (const s of sides) {
      const x = s * (0.572 + j * 0.042),
        r = 0.182 - j * 0.009
      wheel(plate, color, x, 0, 0, r, 0.035)
      wheel(plate, black, x, 0, 0, r * 0.884, 0.037)
      wheel(plate, color, x, 0, 0, r * 0.813, 0.039)
      wheel(plate, metal, x, 0, 0, 0.062, 0.041)
      wheel(plate, ink, x, 0, 0, 0.045, 0.042)
      for (let k = 0; k < 6; k++) {
        const a = (k * pi) / 3
        wheel(plate, ink, x, r * 0.58 * cos(a), r * 0.58 * sin(a), r * 0.114, 0.041)
      }
    }
    return pack(plate)
  })
  const change = sides.map(() => {
    const plate = group(bar)
    wheel(plate, white, 0, 0, 0, 0.113, 0.017)
    wheel(plate, ink, 0, 0, 0, 0.078, 0.019)
    return pack(plate)
  })
  return { bar, weights, change }
}

export function bench(body: Body) {
  const { scene, cam } = body
  const pad = group(scene, 1.504, 0, 1.31)
  for (const z of [-0.611, 0.831]) {
    box(pad, black, 0, 0.21, z, 0.104, 0.409, 0.093)
    box(pad, steel, 0, 0.06, z, 0.77, 0.114, 0.154)
  }
  box(pad, coral, 0, 0.431, 0, 0.443, 0.094, 1.986, 1)
  box(pad, black, 0, 0.505, 0, 0.449, 0.105, 1.987, 1)
  pack(pad)
  shade(scene, pad.position.x, pad.position.z, 1.03, 1.48)
  // In rack space the lifter looks along -Z. Keeping the whole bar rigid
  // makes the wrist anchors and collars rotate about the same fulcrum.
  const rig = group(scene, pad.position.x, 0.654, 1.884)
  rig.rotation.x = pi / 2
  const rack = group(rig)
  for (const s of sides) {
    const x = s * 0.791
    box(rack, navy, x, 0.377, -0.351, 0.088, 0.112, 2.003)
    box(rack, black, x, 0.375, 0.585, 0.144, 1.36, 0.124)
    box(rack, coral, x, 0.318, -0.331, 0.078, 0.019, 1.924)
    for (let j = 0; j < 10; j++) box(rack, ink, x, 0.303, -1.249 + 0.184 * j, 0.043, 0.016, 0.052)
    box(rack, metal, x, 0.215, -0.886, 0.142, 0.233, 0.069)
    box(rack, ink, x, 0.121, -0.959, 0.146, 0.067, 0.153)
    box(rack, steel, x, 0.014, -0.258, 0.117, 0.714, 0.067)
  }
  box(rack, black, 0, 0.375, -1.347, 1.679, 0.13, 0.116)
  box(rack, coral, 0, 0.375, -1.282, 1.554, 0.059, 0.029)
  pack(rack)
  const { bar, weights, change } = barbell(rig)
  const arms = group(rig)
  const hands = sides.map((side) => ({
    side,
    palm: hand(arms, side, body.skin, 'grip'),
    arm: forearm(arms, body.skin, body.shirt),
    wrist: new T.Vector3(),
    elbow: new T.Vector3(),
  }))
  const label = plaque(rig, 0, 0.778, -1.793, 1.561)
  let previous = -1,
    tilt = 0
  return (f: GymFrame, s: Bench | undefined, t: number) => {
    arms.visible = label.visible = !!s
    pad.visible = !s
    if (!s) {
      previous = -1
      rack.scale.setScalar(1)
      bar.rotation.set(0, 0, 0)
      bar.position.set(0, 0.187, -0.982)
      bar.scale.setScalar(1)
      weights.forEach((o, i) => (o.visible = i < 3))
      change.forEach((o) => (o.visible = false))
      return
    }
    const aspect = f.w / f.h
    cam.fov = min(106, max(64, (360 * atan(1.515 / aspect)) / pi))
    const y = tan((cam.fov * pi) / 360)
    const z = min(0.524, max(0, 1.01 / (y * aspect) - 0.69))
    const span = min(1, y * aspect * (0.69 + z))
    const thickness = span * (1 + min(0.614, max(0, 1.173 - aspect)))
    cam.position.copy(rig.position)
    cam.position.y -= z
    cam.rotation.set(pi / 2, 0, 0)
    rack.scale.set(span, max(1, (1.29 + z) * y * 0.867), 1)
    label.position.y = (1.79 + z) * y * (f.h < 440 ? 0.61 : 0.583)
    label.scale.setScalar(min(1.74, (1.79 + z) * y * min(f.h < 440 ? 0.58 : 0.796, aspect * 0.904)))
    const age = t - s.at
    const { height, lean } = barPath(s, t)
    const stress = f.reduced || !s.push ? 0 : height * 0.006 * sin(t * 0.046)
    const distance = 0.69 + height * 0.308
    bar.position.set(0, (height * 0.547 - 0.261) * (distance + z) * y + stress, -distance)
    tilt =
      previous < 0 || t <= previous || age < benchRest
        ? lean
        : T.MathUtils.damp(tilt, lean, 28, (t - previous) / 1000)
    previous = t
    bar.scale.set(span, thickness, thickness)
    bar.rotation.set(stress * 4, tilt * 0.105, tilt * 0.329 + stress * 1.3)
    const kg = pressingLoad(s, f.event.data.set, t)
    weights.forEach((o, i) => (o.visible = kg >= 30 + i * 10))
    change.forEach((o, i) => {
      o.visible = kg % 10 === 5
      o.position.x = sides[i] * (0.602 + Math.floor((kg - 30) / 10) * 0.042)
    })
    for (const h of hands) {
      h.wrist
        .set(h.side * 0.334 * span, -0.107 * thickness, 0.029 * thickness)
        .applyQuaternion(bar.quaternion)
        .add(bar.position)
      h.palm.scale.setScalar(thickness)
      h.palm.position.copy(h.wrist)
      h.palm.quaternion.copy(bar.quaternion)
      h.elbow.set(h.side * (0.514 - 0.069 * height) * span, -(0.728 + z) * y * 1.19, -0.321 - height * 0.143)
      h.arm(h.elbow, h.wrist, thickness)
    }
  }
}
