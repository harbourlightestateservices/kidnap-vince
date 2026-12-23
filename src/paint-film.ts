import * as T from 'three'
import { group, ball, box, ring, line, tube, shade, gold, ink, snow, softMask, batch } from './art'
import { buildTransport } from './raid'
import { buildVehicle } from './fleet'
import { vanAsset } from './town'
import { capacity, chairAt, seatHeight } from '../shared/fleet'
import { cap, type Match } from '../shared/paint'
import { compact, randomSource, sign, skyline } from './paint-yard'
import { mask } from './paint-gear'
import { TwoBoneIK } from './two-bone-ik'
import type { Actor } from './actors'
const motion = new WeakMap<T.Object3D, TwoBoneIK>()
function placeHand(a: Actor, side: 'L' | 'R', local: T.Vector3) {
  const d = side === 'L' ? 1 : -1
  const upper = a.j['upper_arm' + side],
    lower = a.j['forearm' + side],
    wrist = a.j['hand' + side]
  if (!upper || !lower || !wrist) return
  const base = upper.parent!
  const solve = motion.get(upper) ?? new TwoBoneIK(upper, lower, wrist)
  motion.set(upper, solve)
  const p = base.worldToLocal(a.root.localToWorld(local))
  const bend = new T.Vector3(0.52 * d, -1, -0.22)
  const qi = base.getWorldQuaternion(new T.Quaternion()).invert()
  const rig = a.root.getWorldQuaternion(new T.Quaternion())
  bend.applyQuaternion(rig).applyQuaternion(qi)
  solve.solve(p, bend)
}
function handChain(parent: T.Group, index: number) {
  const root = group(parent, -0.693, 0.79, (index - 2.5) * 0.82)
  for (const d of [-1, 1]) tube(root, metal, 0, 0, 0.122 * d, 0.064, 0.043).rotation.z = pi / 2
  for (let j = -2; j <= 2; j++)
    ring(root, metal, 0, -0.044 + 0.008 * Math.abs(j), j * 0.039, 0.025, 0.007).rotation.y =
      j % 2 ? 1.571 : 0.33
  batch(root)
  return root
}
import type { Stage } from './stage'
import type { PaintScreen } from './paint-screen'

const pi = Math.PI,
  coal = 0x101829,
  gun = 0x2f4054,
  metal = 0x94adb7,
  leather = 0x242939,
  cream = 0xffdfa1
const pulse = (t: number, start: number, end: number) => T.MathUtils.smoothstep(t, start, end)
const smooth = (t: number) => pulse(t, 0, 1)
const hillShape = new T.DodecahedronGeometry(1)
function nightRoad(s: T.Scene) {
  const g = group(s),
    rand = randomSource(428)
  box(g, 0x384151, 0, -0.19, 43, 18, 0.38, 206)
  box(g, 0x3a4352, 0, -0.176, 14, 94, 0.36, 14)
  box(g, 0x424b54, 0, -0.52, 43, 188, 0.7, 224)
  for (const k of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      box(g, 0xdac7a9, k * (1.46 + i * 0.675), 0.021, 6, 0.4, 0.02, 2.28)
      box(g, 0xdac7a9, k * (1.46 + i * 0.675), 0.021, 21.91, 0.4, 0.02, 2.28)
    }
    for (let i = 0; i < 11; i++) {
      const z = -36 + 13 * i
      box(g, 0x323849, 4.8 * k, 0.008, z, 0.123, 0.009, 10)
      box(g, 0x323849, 3.15 * k, 0.008, z, 0.123, 0.009, 10)
      for (let n = 0; n < 4; n++) box(g, 0xe4c477, 7.53 * k, 0.036, z + n * 0.43, 0.14, 0.016, 0.19)
    }
  }
  for (let i = 0; i < 175; i++)
    box(
      g,
      i % 2 ? 0x49475a : 0x464956,
      rand() * 15 - 7.5,
      0.011,
      rand() * 64 - 28,
      0.12 + rand() * 0.44,
      0.008,
      rand() * 0.81,
    )
  for (let z = -55; z < 147; z += 5.6) box(g, 0xeec15e, 0, 0.014, z, 0.147, 0.027, 2.72)
  for (const k of [-1, 1]) {
    box(g, snow, k * 7.7, 0.014, 42, 0.149, 0.032, 196)
    for (let i = -2; i < 11; i++) {
      const z = 14 + i * 11.3
      if (!i) continue
      const h = 6 + rand() * 9
      box(g, 0x676577, k * 9.37, 0.073, z, 2, 0.18, 11.3)
      box(
        g,
        [0x7d696c, 0x6f616d, 0x39617d, 0x795350, 0x44536d][Math.floor(rand() * 5)],
        k * 16,
        h / 2,
        z,
        10,
        h,
        11.16,
      )
      box(g, 0x977768, k * 10.88, 3.55, z, 0.51, 0.34, 10.9)
      box(g, 0x30334d, k * 10.896, 1.42, z, 0.404, 2.84, 1.84)
      box(g, 0xffeb98, k * 10.629, 2.5, z, 0.216, 0.13, 1.41)
      box(g, 0x302a46, k * 10.73, h, z, 0.722, 0.29, 11.2)
      for (const d of [-1, 1]) box(g, 0x374054, k * 10.46, 1.64, z + d * 4.88, 0.44, 3.36, 0.33)
      for (let u = 0; u < 10; u++)
        box(
          g,
          u % 2 ? 0xf2cc88 : i % 3 === 0 ? 0x9f4b37 : 0x38596b,
          k * 10.3,
          3.11,
          z + (u - 4.5) * 0.834,
          1.26,
          0.089,
          0.84,
        ).rotation.z = 0.383 * k
      for (let v = 0; v < 3; v++)
        for (let j = 0; j < (h - 2) / 3; j++)
          box(
            g,
            rand() < 0.47 ? 0xffd485 : 0x26324c,
            k * 10.964,
            1.94 + j * 2.83,
            z + 3.4 * (v - 1),
            0.12,
            1.53,
            1.63,
          )
      tube(g, gun, 8.54 * k, 2.81, z, 0.098, 5.62)
      box(g, leather, k * 7.85, 5.62, z, 1.54, 0.14, 0.16)
      box(g, 0xffeb98, k * 7.22, 5.51, z, 0.49, 0.13, 0.3)
    }
  }
  // A long right-hand bend, then a dirt track between the pines.
  for (let i = 0; i < 92; i++) {
    const x = -10 + rand() * 105,
      k = i % 2 ? 1 : -1
    if (x < 23 && k > 0) continue
    const y = rand() * 3.8 + 1.66,
      z = -32 + k * (7 + y * 1.72 + rand() * 19)
    const peak = box(g, i % 3 ? 0x344660 : 0x454758, x, -1, z, y * 2.3, y, y * 1.68)
    peak.geometry = hillShape
  }
  for (let i = 0; i < 250; i++) {
    const x = 2 + rand() * 82,
      z = -32 + rand() * 8.6 - 4.3
    box(g, i % 2 ? 0x7a543c : 0xbb895a, x, 0.029, z, 0.16 + rand() * 0.69, 0.01, 0.046 + rand() * 0.19)
  }
  for (let i = 0; i < 20; i++)
    for (const k of [-1, 1]) {
      const x = 10 + i * 3.88,
        z = -32 + k * 5.33
      box(g, 0x704736, x, 0.54, z, 0.186, 1.18, 0.18)
      box(g, 0xffeb98, x, 0.988, z, 0.206, 0.089, 0.206)
      box(g, 0x966445, x + 1.95, 0.771, z, 3.99, 0.165, 0.143)
      box(g, 0x946446, x + 1.95, 0.39, z, 3.99, 0.164, 0.143)
    }
  box(g, 0x946444, 44, -0.091, -32, 92, 0.22, 9.5)
  box(g, 0x674b43, 46, 0.024, -30.4, 90, 0.034, 0.65)
  box(g, 0x674b43, 46, 0.024, -33.55, 90, 0.034, 0.65)
  for (let k = 0; k < 84; k++) {
    const side = k % 2 ? 1 : -1,
      z = -32 + side * (6 + rand() * 11)
    const x = -26 + rand() * 116,
      h = 5 + rand() * 8
    if ((Math.abs(x) < 10 || (x < 18 && z < -21)) && side > 0) continue
    tube(g, 0x513327, x, h * 0.2, z, 0.21, h * 0.45)
    tube(g, 0x254c4b, x, h * 0.57, z, h * 0.24, h * 0.77, 0.021)
    tube(g, 0x34574f, x, h * 0.79, z, h * 0.192, h * 0.64, 0.01)
  }
  for (const k of [-1, 1]) tube(g, 0x816548, 7.38 + 2.1 * k, 1.03, -26.23 + 0.67 * k, 0.12, 2.06)
  sign(s, 'Paintball this way  ›', 7.38, 2.89, -26.1, 6.65, 1.76, '#ffdd76', '#15332e', 83).rotation.y = -0.31
  sign(s, 'GULL HARBOUR', -10.6, 4.18, 4.42, 7, 1.5).rotation.y = 1.57
  compact(g)
}
function surpriseCar(scene: T.Scene) {
  const a = group(scene),
    body = group(a)
  box(body, 0x151e2b, 0, 0.66, 0, 1.98, 0.84, 4.59, 1)
  box(body, 0x1f3444, 0, 1.15, 0.29, 1.76, 0.8, 2.63, 1)
  box(body, 0x20212a, 0, 1.57, 0.3, 1.75, 0.097, 2.51)
  box(body, metal, 0, 0.42, -2.28, 1.92, 0.18, 0.156)
  box(body, ink, 0, 0.781, -2.31, 0.75, 0.32, 0.103)
  for (const d of [-1, 1]) {
    box(body, 0xffeb98, 0.69 * d, 0.83, -2.305, 0.478, 0.25, 0.079, 1)
    for (const k of [-1, 1]) tube(body, coal, d * 0.889, 0.399, k * 1.46, 0.392, 0.266).rotation.z = pi / 2
  }
  batch(body)
  shade(a, 0, 0, 1.35, 2.84)
  const lamps = [-1, 1].map((d) => {
    const t = group(a, d * 0.384, 1.218, -1.09)
    const color = d === -1 ? 0xff3141 : 0x328aff
    const light = box(t, color, 0, 0, 0, 0.49, 0.115, 0.09)
    light.material = new T.MeshBasicMaterial({ color })
    const spark = new T.Sprite(
      new T.SpriteMaterial({ map: softMask(), color, blending: T.AdditiveBlending, depthWrite: false }),
    )
    spark.scale.set(2.75, 2.75, 1)
    t.add(spark)
    return t
  })
  return {
    a,
    draw(x: number, z: number, angle: number, time: number, lit: boolean, still: boolean) {
      a.position.set(x, 0, z)
      a.rotation.y = angle
      lamps.forEach((lamp, i) => (lamp.visible = lit && (still || Math.sin(time * 6.5) > 0 === (i === 1))))
    },
  }
}
function officer(o: T.Group, x: number, z: number) {
  const a = group(o, x, 0.06, z),
    v = group(a)
  box(v, gun, 0, 1, 0, 0.5, 0.669, 0.327, 1)
  box(v, coal, 0, 1, -0.068, 0.55, 0.51, 0.29, 1)
  for (const d of [-1, 1]) {
    tube(v, gun, 0.121 * d, 0.52, -0.161, 0.105, 0.44)
    box(v, coal, 0.121 * d, 0.296, -0.205, 0.22, 0.163, 0.365, 1)
    box(v, gun, 0.122 * d, 0.696, -0.199, 0.218, 0.236, 0.58, 1)
    line(v, gun, [d * 0.28, 1.22, 0], [d * 0.35, 0.93, -0.042], 0.092)
    line(v, leather, [d * 0.35, 0.93, -0.042], [d * 0.138, 0.85, -0.336], 0.082)
    ball(v, coal, d * 0.138, 0.85, -0.336, 0.091)
  }
  const head = group(a, 0, 1.47, -0.024)
  mask(head, 0x7dabc1)
  batch(head)
  batch(v)
  sign(a, 'SWAT', 0, 1.109, -0.224, 0.34, 0.12, '#f1edce', '#101828', 110).rotation.y = pi
  return { a, head }
}
function cuffs(g: T.Group, x: number, y: number, z: number, d: number, skin: number) {
  for (const k of [-1, 1]) {
    const a = k * 0.121
    line(
      g,
      d > 0 ? gun : 0x463c42,
      [x + d * 0.26, y - 0.23, z + k * 0.291],
      [x + d * 0.058, y - 0.015, z + a],
      0.082,
    )
    ball(g, skin, x - 0.036 * d, y, z + a, 0.102, 0.08, 0.083)
    tube(g, metal, x + 0.075 * d, y - 0.031, z + a, 0.087, 0.068).rotation.z = 1.34
    for (let j = 0; j < 3; j++)
      box(g, skin, x - 0.089 * d, y - 0.026, z + a + (j - 1) * 0.041, 0.074, 0.074, 0.038, 1)
  }
  for (let j = -2; j <= 2; j++) {
    const q = ring(g, metal, x + 0.08 * d, y - 0.072 + Math.abs(j) * 0.015, z + j * 0.038, 0.028, 0.007)
    q.rotation.y = pi / 2
    q.rotation.z = j % 2 ? pi / 2 : 0
  }
}
function cabin(scene: T.Scene) {
  const g = group(scene),
    parts = group(g)
  box(parts, 0x263346, 0, -0.09, 0, 3.32, 0.18, 6.44)
  box(parts, 0x253144, 0, 2.15, 0, 3.32, 0.18, 6.44)
  for (let k = -4; k <= 4; k++) {
    box(parts, metal, 0, 2.016, k * 0.692, 3.23, 0.059, 0.066)
    box(parts, 0x3c4352, 0, 0.01, k * 0.69, 3.2, 0.025, 0.13)
  }
  for (const d of [-1, 1]) {
    box(parts, 0x495965, 1.56 * d, 0.625, 0, 0.16, 1.25, 6.44)
    box(parts, gun, 1.56 * d, 1.91, 0, 0.16, 0.42, 6.44)
    box(parts, gun, 0, 1.05, d * 3.16, 3.2, 2.1, 0.18)
    box(parts, 0x182537, 1.132 * d, 0.433, 0, 0.606, 0.192, 5.971, 1)
    box(parts, 0x182537, 1.414 * d, 0.801, 0, 0.127, 0.898, 5.974, 1)
    box(parts, 0x243449, 1.64 * d, 1.473, 0, 0.13, 0.49, 6.44)
    box(parts, 0x82cacc, 1.486 * d, 1.486, 0, 0.018, 0.37, 6.44)
    for (let j = -9; j <= 9; j++) box(parts, leather, 1.47 * d, 1.507, j * 0.328, 0.071, 0.51, 0.057)
    for (let z = -2.6; z < 2.95; z += 0.84) {
      tube(parts, gun, d * 1.464, 0.984, z, 0.062, 2)
      box(parts, leather, 1.15 * d, 0.235, z, 0.393, 0.47, 0.11)
    }
    box(parts, glow(), 0, 2.029, d * 1.1, 0.26, 0.078, 1.48)
    box(parts, coal, 0.71 * d, 1.02, 3.051, 1.312, 1.893, 0.094)
    for (let j = 0; j < 8; j++)
      box(parts, metal, 0.71 * d, 1.47, 2.98, 0.964, 0.047, 0.071).position.y -= j * 0.063
  }
  compact(parts)
  const seats = Array.from({ length: 6 }, (_, i) => {
    const a = officer(g, 1.138, (i - 2.5) * 0.882)
    a.a.rotation.y = Math.PI / 2
    return a
  })
  const wrists = group(g)
  cuffs(wrists, -0.432, 0.909, 0, -1, 0xbe8c6b)
  batch(wrists)
  const light = new T.PointLight(0xff4135, 3.55, 5.5)
  light.position.set(0.3, 1.72, 1.8)
  g.add(light)
  return { g, seats, wrists, light }
}
function glow() {
  return 0xffeb98
}
function phoneInHand() {
  const a = new T.Group(),
    cv = document.createElement('canvas')
  cv.width = 320
  cv.height = 598
  const ctx = cv.getContext('2d')!
  const tex = new T.CanvasTexture(cv)
  tex.colorSpace = T.SRGBColorSpace
  const b = box(a, coal, 0, 0, 0, 0.112, 0.211, 0.012, 1)
  const face = new T.Mesh(new T.PlaneGeometry(0.105, 0.197), new T.MeshBasicMaterial({ map: tex }))
  face.position.z = 0.007
  a.add(face)
  const hand = group(a)
  ball(hand, 0xc3896b, 0.036, -0.064, -0.023, 0.051, 0.076, 0.032)
  line(hand, 0xc3896b, [0.122, -0.24, -0.004], [0.056, -0.112, -0.017], 0.05)
  ball(hand, 0xc3896b, 0.053, -0.053, 0.011, 0.015, 0.036, 0.015).rotation.z = 0.38
  for (let n = 0; n < 3; n++) ball(hand, 0xc3896b, -0.051, -0.027 - n * 0.026, -0.005, 0.019, 0.012, 0.015)
  let mode = -1
  return {
    a,
    screen(call: boolean) {
      if (mode === +call) return
      mode = +call
      ctx.fillStyle = '#122238'
      ctx.fillRect(0, 0, 320, 598)
      ctx.fillStyle = '#e9f0dc'
      ctx.font = 'bold 20px sans-serif'
      ctx.fillText('01:26', 22, 36)
      ctx.fillText('5G', 250, 36)
      ctx.fillStyle = '#fece47'
      ctx.beginPath()
      ctx.arc(160, 147, 62, 0, 7)
      ctx.fill()
      ctx.fillStyle = '#10273a'
      ctx.font = '900 70px "Barlow Condensed", sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('S', 160, 172)
      ctx.fillStyle = 'white'
      ctx.font = 'bold 41px sans-serif'
      ctx.fillText('SWAT', 160, 266)
      ctx.fillStyle = call ? '#70ffba' : '#415273'
      ctx.beginPath()
      ctx.roundRect(17, 302, 286, 89, 29)
      ctx.fill()
      ctx.font = 'bold 44px sans-serif'
      ctx.fillStyle = call ? '#093626' : 'white'
      ctx.fillText(call ? 'Calling…' : 'you up?', 160, 362)
      ctx.fillStyle = call ? '#74ffc1' : '#c1cadd'
      ctx.font = 'bold 23px sans-serif'
      ctx.fillText(call ? 'Swipe to answer' : 'Reply…', 160, 519)
      ctx.fillStyle = 'white'
      ctx.fillRect(101, 578, 119, 7)
      ctx.textAlign = 'left'
      tex.needsUpdate = true
    },
  }
}
function revealCab(s: T.Scene) {
  const g = group(s),
    walls = group(g)
  for (const k of [-1, 1]) {
    box(walls, gun, k * 1.125, 0.23, -1, 0.16, 1.23, 3.7)
    box(walls, gun, k * 1.125, 1.89, -1, 0.16, 0.24, 3.7)
    for (let i = 0; i < 3; i++) {
      box(walls, gun, k * 1.125, 1.34, -i * 1.02, 0.16, 1.24, 0.16)
      box(walls, leather, k * 0.51, 0.45, -i * 1.02 - 0.211, 0.61, 0.98, 0.135, 1)
      box(walls, leather, k * 0.51, 1.01, -i * 1.02 - 0.211, 0.34, 0.27, 0.135, 1)
    }
  }
  box(walls, coal, 0, -0.3, -1, 2.32, 0.116, 3.7)
  box(walls, iron(), 0, 1.98, -1, 2.32, 0.146, 3.7)
  box(walls, gun, 0, 0.255, -2.8, 2.29, 1.36, 0.16)
  box(walls, gun, 0, 0.67, 0.82, 2.21, 0.21, 0.32)
  const wheel = group(walls, -0.51, 0.88, 0.566)
  ring(wheel, coal, 0, 0, 0, 0.221, 0.024)
  box(wheel, gun, 0, 0, 0, 0.409, 0.053, 0.04)
  batch(walls)
  const rear = group(g)
  box(rear, 0x414056, 0, -0.36, 0, 20, 0.13, 164)
  for (let j = 0; j < 36; j++) {
    box(rear, 0xeebe68, 1.64, -0.28, j * 4 - 70, 0.111, 0.074, 2.1)
    const h = 2.5 + (j % 6)
    for (const k of [-1, 1]) {
      box(rear, j % 2 ? 0x374260 : 0x2c4254, k * 6, 1.1, j * 4 - 70, 2, h, 3.9)
      box(rear, 0xffd485, k * 4.91, 1.25, j * 4 - 70, 0.074, 0.82, 1.54)
      box(rear, 0x203348, k * 4.8, 1.25, j * 4 - 70, 0.077, 0.9, 0.066)
      box(rear, 0x47394e, k * 4.89, 2.08, j * 4 - 70, 0.33, 0.227, 3.94)
      if (j % 2 === 1) tube(rear, coal, k * 3.65, 1.44, j * 4 - 70, 0.063, 4.05)
    }
  }
  batch(rear)
  const light = new T.PointLight(0xffbd94, 3.6, 4)
  light.position.set(0.1, 1.57, 0.52)
  g.add(light)
  return { g, rear }
}
function iron() {
  return 0x3b4762
}
function dashboard() {
  const g = new T.Group()
  box(g, coal, 0, -0.484, -0.73, 2.26, 0.28, 0.71)
  box(g, gun, 0, -0.337, -0.887, 2.36, 0.07, 0.41)
  box(g, gun, 0.45, 0.464, -0.68, 2.64, 0.129, 0.61)
  for (const k of [-1, 1]) box(g, leather, k * 0.99 + 0.32, 0, -0.86, 0.11, 1.1, 0.13).rotation.z = k * 0.14
  const wheel = group(g, 0, -0.329, -0.398)
  ring(wheel, ink, 0, 0, 0, 0.202, 0.025)
  box(wheel, ink, 0, 0, 0, 0.386, 0.044, 0.079)
  box(wheel, coal, 0, 0, 0, 0.127, 0.09, 0.084, 1)
  for (const k of [-1, 1]) {
    line(g, gun, [0.29 * k, -0.45, -0.17], [0.188 * k, -0.291, -0.378], 0.051)
    ball(g, leather, 0.196 * k, -0.298, -0.384, 0.045, 0.058, 0.054)
  }
  for (let j = 0; j < 4; j++)
    tube(g, 0x87bed6, j * 0.106 - 0.154, -0.294, -0.553, 0.044, 0.018).rotation.x = pi / 2
  batch(wheel)
  return { g, wheel }
}
export class PaintFilm {
  s = new T.Scene()
  sky = skyline(this.s)
  road = group(this.s)
  cabin = cabin(this.s)
  close = revealCab(this.s)
  dashboard = dashboard()
  phone = phoneInHand()
  handset = group(this.s)
  ambush = Array.from({ length: 5 }, () => surpriseCar(this.s))
  heli = buildTransport('helicopter')
  van = buildTransport('van')
  bus = buildTransport('van')
  crewCar = group(this.s)
  driver = new T.Group()
  rig = new T.Group()
  castRoot = group(this.s)
  handcuffs = group(this.s)
  ride = -1
  private detained = false
  constructor() {
    box(this.handset, 0x0c1727, 0, 0, 0, 0.096, 0.185, 0.018, 1)
    box(this.handset, 0x7ef1e9, 0, 0, 0.012, 0.081, 0.161, 0.014)
    box(this.handset, snow, 0, 0.014, 0.022, 0.069, 0.043, 0.004)
    box(this.handset, ink, 0.023, 0.06, -0.012, 0.043, 0.04, 0.015)
    const town = new T.Scene()
    nightRoad(town)
    this.road.add(...town.children.slice())
    this.s.add(this.heli.root, this.van.root, this.bus.root, this.rig)
    this.rig.add(this.dashboard.g, this.phone.a)
    for (let j = 0; j < 6; j++) handChain(this.handcuffs, j)
  }
  load(ride: number) {
    if (this.ride === ride) return
    this.ride = ride
    this.crewCar.clear()
    const total = 6 / capacity[ride]
    for (let j = 0; j < total; j++) {
      const holder = group(this.crewCar, total > 1 ? ((j % 2) - 0.5) * 3.28 : 0, 0, Math.floor(j / 2) * 3.71)
      if (!ride) {
        void vanAsset(holder).catch(() => buildVehicle(holder, 1, 0))
      } else buildVehicle(holder, ride, j)
    }
  }
  exit(stage: Stage) {
    if (!this.detained) return
    for (const a of stage.actors) {
      a.root.position.set(0, 0, 0)
      a.root.rotation.set(0, 0, 0)
      a.root.scale.setScalar(1)
      a.holdPhone(false)
      stage.scene.add(a.root)
      a.root.visible = false
    }
    this.detained = false
  }
  draw(stage: Stage, c: T.PerspectiveCamera, control: PaintScreen, m: Match, t: number) {
    const s = stage.s!,
      ride = s.ride
    this.load(ride)
    const cast = [
      m.recipient,
      ...m.players.filter((p) => p.team === 0 && p.seat !== m.recipient).map((p) => p.seat),
    ]
    const me = cast.includes(control.seat) ? control.seat : m.recipient
    const close = t < 15.4,
      travel = t >= 36.8,
      patrol = !close && t < 24,
      inside = !close && !travel && !patrol
    const showPhone = t < 2.94 || (t > 4.78 && t < 6.69)
    const bird = t > 19.65
    const xpan = control.yaw,
      ypan = control.pitch
    const phone = c.aspect < 0.85,
      still = stage.reduced
    this.close.g.visible = close
    this.cabin.g.visible = this.handcuffs.visible = inside
    this.cabin.wrists.visible = true
    this.cabin.wrists.position.z = (cast.indexOf(me) - 2.5) * 0.82
    this.handcuffs.children.forEach((chain, j) => (chain.visible = j < cast.length && cast[j] !== me))
    this.road.visible = patrol || travel
    this.crewCar.visible = this.heli.root.visible = patrol
    this.van.root.visible = patrol || (travel && t >= 42.5)
    this.bus.root.visible = patrol
    this.phone.a.visible = showPhone
    this.handset.visible = close && !showPhone
    this.dashboard.g.visible = travel && t < 42.5
    this.castRoot.visible = !travel
    this.detained = true
    for (const [i, a] of stage.actors.entries()) {
      if (a.root.parent !== this.castRoot) this.castRoot.add(a.root)
      const j = cast.indexOf(i),
        hero = i === m.recipient
      a.root.visible = j >= 0 && !travel && !(inside && i === me) && !(close && hero && showPhone)
      if (!a.root.visible) continue
      a.fit(s.players[i].gear, s.outfit, s.players[i].style)
      const seated = close || inside || (patrol && t < 19.7)
      a.root.scale.setScalar(1)
      a.animate(still ? 0 : t + j * 0.9, seated ? 'sit' : 'jog', 0, seated ? 0 : 1.4)
      if (close) {
        const recipient = j % 2 === 0 ? 1 : -1
        a.root.position.set(0.51 * recipient, -0.317, -Math.floor(j / 2) * 1.02)
        a.root.rotation.set(0, 0, 0)
        if (hero) {
          if (a.j.head) {
            a.j.head.rotation.y = -0.27 * pulse(t, 2.9, 3.6) + 0.23 * pulse(t, 6.1, 7)
            a.j.head.rotation.x = 0.138 + Math.sin(t * 3) * 0.035
          }
          // Keep the seated leg pose while the caller lifts the handset.
          const answer = pulse(t, 6.57, 7.29)
          const head = a.j.head
          const target = head
            ? a.root.worldToLocal(head.getWorldPosition(new T.Vector3()))
            : new T.Vector3(0, 1.51, 0)
          target.add(new T.Vector3(0.151, 0.027, 0.104))
          const show = new T.Vector3(-0.24, 1.34, 0.339)
          const where = show.lerp(target, answer)
          placeHand(a, 'L', where.clone().add(new T.Vector3(0.076, -0.108, -0.017)))
          this.handset.position.copy(a.root.localToWorld(where))
          this.handset.rotation.set(0.08, -0.72 - 1.01 * answer, 0.12, 'YXZ')
        } else if (a.j.head)
          a.j.head.rotation.y = recipient * (-0.52 + 0.31 * pulse(t, 5.3, 7.7) - 0.91 * pulse(t, 14.16, 15.4))
      } else if (inside) {
        a.root.position.set(-1.116, -0.387, (j - 2.5) * 0.82)
        a.root.rotation.set(0, pi / 2, 0)
        if (a.j.head) a.j.head.rotation.x = 0.17 + Math.sin(t * 3 + i) * 0.049
        for (const side of ['L', 'R'] as const)
          placeHand(a, side, new T.Vector3(side === 'L' ? 0.122 : -0.122, 1.177, 0.425))
      } else {
        const ch = chairAt(ride, j),
          unit = this.crewCar.children[Math.floor(j / capacity[ride])]
        if (t < 19.7) {
          a.root.position.set(ch.x + unit.position.x, seatHeight[ride] - 1.416, ch.z + unit.position.z)
          a.root.rotation.set(0, pi - ch.yaw, 0)
        } else {
          const f = pulse(t, 19.72 + j * 0.325, 22.1 + j * 0.327)
          a.root.visible = f < 0.949
          a.root.position.set(1.7 + (5.08 - 1.7) * f, 0, (j - 2.5) * 0.806 * (1 - f) + 0.788 * f)
          a.root.rotation.set(0, pi / 2, 0)
          a.detained(t - 19.7, 1, 1)
        }
      }
    }
    for (const [j, a] of this.ambush.entries()) {
      a.a.visible = patrol
      if (!patrol) continue
      if (j === 0) a.draw(-0.15, 12 - 3.12 * pulse(t, 15.4, 19), 0, t, t > 16.23, still)
      else {
        const k = j % 2 ? 1 : -1,
          v = pulse(t, 16.5 + j * 0.235, 19.6 + j * 0.4)
        a.draw(
          k * (22 - 16.73 * v),
          14 + (j < 3 ? 1 : -1) * 2 - 5 * v * v,
          k * (pi / 2 - 1.52 * v),
          t,
          true,
          still,
        )
      }
    }
    c.fov = phone ? 74 : 57
    if (close) {
      this.close.rear.position.z = -t * 3.58
      if (showPhone) {
        c.position.set(0, 1.49, -0.6)
        c.lookAt(0.1, 1.24, 1)
        this.phone.screen(t > 4.76)
        this.phone.a.position.set(0.003, -0.002, -(phone ? 0.354 : 0.286) - 0.08 * (1 - pulse(t, 0, 0.8)))
        this.phone.a.rotation.set(-0.03, -0.089, still ? 0 : Math.sin(t * 2) * 0.039)
      } else if (t < 6.7) {
        c.position.set(-0.154, 1.296, 1.41)
        c.lookAt(0.115, 1.222, -0.235)
        c.fov = phone ? 83 : 52
      } else {
        const turn = pulse(t, 14.32, 15.45)
        c.position.set(-0.24 + 0.192 * pulse(t, 7, 14), 1.204, 0.943 + 0.51 * turn)
        c.lookAt(0.514 - 0.49 * turn, 1.057, 0)
        c.fov = (phone ? 67 : 44) + turn * 15
      }
    } else if (patrol) {
      this.crewCar.position.set(0, 0, 0)
      this.van.shot(
        6.19,
        0,
        14.4 - 14 * pulse(t, 16.42, 20.03),
        0,
        t - 15.66,
        still,
        14 * pulse(t, 16.42, 20.03),
      )
      this.bus.shot(-4.91, 0, 15 - 16 * pulse(t, 16.9, 21), -0.04, t - 16, still, t * 4)
      this.heli.shot(
        0.66,
        18 - 11.4 * pulse(t, 16.4, 18.83),
        20.88 - 3.1 * pulse(t, 17, 20),
        0.23,
        t - 16.4,
        still,
      )
      if (!bird) {
        c.position.set(1.54, 1.82 + pulse(t, 16.8, 19.7) * 0.48, phone ? 2.98 : 3.48)
        c.lookAt(0, 1.3 + 1.33 * pulse(t, 16.63, 19.19), 13)
        c.fov = phone ? 88 : 67
      } else {
        const a = pulse(t, 19.65, 24)
        c.position.set(4.46, phone ? 27 - a * 6 : 16 - a * 6, 9.5 - a * 6.1)
        c.lookAt(2.15 + 1.91 * a, 0, 2.6 - 1.94 * a)
      }
    } else if (inside) {
      const z = (cast.indexOf(me) - 2.5) * 0.82
      this.cabin.light.color.setHex(Math.sin(t * 2) > 0 ? 0x398cff : 0xff6549)
      this.cabin.seats.forEach((o, j) => (o.head.rotation.y = 0.23 * Math.sin(t * 1.72 + j)))
      c.position.set(-0.983, 1.273 + (still ? 0 : 0.011 * Math.sin(t * 6)), z)
      const tilt = 0.405 * (1 - pulse(t, 25.1, 26.65))
      const pan = z * 0.27 * pulse(t, 25.14, 27.91)
      c.rotation.set(
        ypan - 0.182 - tilt,
        -pi / 2 - xpan - pan + (still ? 0 : 0.062 * Math.sin(t * 1.09)),
        still ? 0 : 0.012 * Math.sin(t * 3),
        'YXZ',
      )
      c.fov = phone ? 91 : 74
    } else {
      const driver = t < 42.5
      const v = t - 36.8
      const progress = cap((v - 2.54) / 2.24, 0, 1),
        u = (progress * pi) / 2
      const pos = new T.Vector3(
        9 - 9 * Math.cos(u) + Math.max(0, v - 4.78) * 9.3,
        0,
        -23 + Math.max(0, 2.54 - v) * 8 - 9 * Math.sin(u),
      )
      if (driver) {
        c.position.copy(pos)
        c.position.y = 1.965
        const glance =
          (phone ? Math.atan2(7.38, 26.1 + pos.z) : 0.151) * pulse(v, 0.01, 0.62) * (1 - pulse(v, 1.67, 2.78))
        c.rotation.set(-0.063, -u - glance, still ? 0 : -0.036 * Math.sin(progress * pi), 'YXZ')
        this.dashboard.wheel.rotation.z = -Math.sin(progress * pi) * 0.98
        c.fov = phone ? 81 : 69
      } else {
        this.van.shot(pos.x, 0.025, pos.z, -u, v, still, v * 9)
        c.position.set(8, 5.23 + 0.77 * (t - 42.5), -25)
        c.lookAt(pos.x + 4, 1.5, -32)
        c.fov = phone ? 63 : 41
      }
    }
    this.sky.position.copy(c.position)
    this.rig.position.copy(c.position)
    this.rig.quaternion.copy(c.quaternion)
    c.updateProjectionMatrix()
    stage.gl.render(this.s, c)
  }
}
