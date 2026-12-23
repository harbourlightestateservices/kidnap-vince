import * as T from 'three'
import {
  breakers,
  captain,
  clamp,
  current,
  dist,
  height,
  stagger as stumbling,
  team,
  type Athlete,
  type CourtState,
} from '../../shared/festival/court-rules'
import { finishLean, finishLift, finishRise, gather, pocket } from '../../shared/festival/court-ball'
import { ball, box, group, line, ring, shade, tube } from '../art'
import type { Actor } from '../actors'
import { CrewMotion } from '../stylist-motion'
import { PlayerRig } from './player-rig'
import { gold, own, pack, pi, tau, white } from './sports-art'
import { palm } from './court-hands'

const scarlet = 0xe04237,
  midnight = 0x19213b
const skins = [0x733d2c, 0xd69262, 0x9e5b3f, 0xf5ba8c, 0xa55d3b, 0x613328]
const hair = [0x1a151b, 0x4c241b, 0x211a20, 0xbd6732, 0x342322, 0x1c151c]
const axis = new T.Vector3(0, 1, 0)
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const lift = (p: Athlete, t: number) => {
  if (p.takeoff) return finishLift(p, t)
  const jump = current(p, 'block', t, 590),
    shot = current(p, 'shoot', t, 450)
  if (!jump && !shot) return 0
  const u = (t - p.at) / (jump ? 590 : 450)
  return 4 * u * (1 - u) * (jump ? 0.55 : 0.24)
}

function portrait(root: T.Object3D, n: number) {
  const head = group(root)
  const skin = skins[n],
    cut = hair[n],
    beard = n === 0 || n === 2 || n === 4
  const chin = beard ? cut : skin
  const iris = 0x45251c
  ball(head, skin, 0, 0.014, -0.004, 0.133, 0.166, 0.14)
  ball(head, skin, 0, -0.04, 0.029, 0.127, 0.122, 0.128)
  ball(head, chin, 0, -0.093, 0.035, 0.111, 0.075, 0.11)
  ball(head, skin, 0, -0.087, 0.086, 0.083, 0.052, 0.068)
  for (const sign of [-1, 1]) {
    const x = sign * 0.052
    ball(head, skin, sign * 0.128, -0.011, 0.003, 0.023, 0.041, 0.027)
    ball(head, 0x854835, sign * 0.135, -0.015, 0.026, 0.011, 0.022, 0.007)
    if (n === 0 || n === 3) ball(head, gold, sign * 0.134, -0.045, 0.022, 0.008)
    ball(head, skin, sign * 0.071, -0.046, 0.083, 0.043, 0.039, 0.048)
    const eye = group(head, x, 0.001, 0.136)
    eye.rotation.y = sign * 0.36
    ball(eye, 0xefe0ce, 0, 0, 0, 0.028, 0.013, 0.01)
    ball(eye, iris, -sign * 0.003, 0, 0.007, 0.012, 0.013, 0.005)
    ball(eye, 0x16131a, -sign * 0.003, 0.001, 0.011, 0.007, 0.01, 0.003)
    ball(eye, white, -sign * 0.003 + 0.002, 0.005, 0.014, 0.0027)
    ball(eye, cut, 0, 0.027, -0.005, 0.036, 0.008, 0.011).rotation.z = sign * 0.149
    if (beard) {
      ball(head, cut, sign * 0.096, -0.085, 0.071, 0.015, 0.053, 0.025).rotation.z = -sign * 0.52
      ball(head, cut, sign * 0.075, -0.121, 0.08, 0.028, 0.024, 0.031)
    }
    ball(head, skin, sign * 0.016, -0.047, 0.159, 0.014, 0.011, 0.014)
    ball(head, 0x41221e, sign * 0.014, -0.053, 0.167, 0.007, 0.0035, 0.004)
    line(head, 0x472326, [0, -0.093, 0.155], [sign * 0.04, -0.084, 0.143], 0.0045)
    if (beard) line(head, cut, [sign * 0.005, -0.072, 0.154], [sign * 0.043, -0.082, 0.139], 0.006)
  }
  ball(head, skin, 0, -0.021, 0.149, 0.019, 0.046, 0.022)
  ball(head, skin, 0, -0.041, 0.166, 0.022, 0.017, 0.018)
  ball(head, cut, 0, 0.076, -0.018, 0.138, 0.115, 0.149)
  if (n === 0 || n === 2 || n === 5) {
    for (let j = 0; j < (n === 0 ? 34 : 16); j++) {
      const a = j * 2.4
      const r = Math.sqrt((j + 1) / (n === 0 ? 34 : 16))
      ball(
        head,
        j % 3 ? cut : 0x2c2021,
        0.112 * r * Math.cos(a),
        0.195 - r * r * 0.045,
        0.121 * r * Math.sin(a) - 0.014,
        0.035,
        0.032,
        0.036,
      )
    }
  } else {
    for (let j = 0; j < 6; j++)
      ball(head, cut, -0.088 + 0.034 * j, 0.157, 0.029, 0.04, 0.046, 0.094).rotation.z = -0.61
    if (n === 3) ball(head, cut, 0, 0.131, -0.144, 0.08, 0.09, 0.076)
  }
  if (n === 0 || n === 3) {
    const band = tube(head, n === 0 ? gold : white, 0, 0.092, -0.012, 0.147, 0.048, 0.984)
    band.scale.z *= 1.055
    box(head, midnight, 0, 0.091, 0.144, 0.03, 0.022, 0.005, 1).rotation.z = 0.37
  }
  return pack(head)
}

// Wrap the team colours, piping and number around the torso rather than
// floating a rectangular name tag in front of an animated jersey.
function shirt(root: T.Object3D, n: number, ownTeam: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 448
  const c = canvas.getContext('2d')!
  const base = ownTeam ? '#0e948e' : '#d93936'
  const grad = c.createLinearGradient(0, 0, 0, 448)
  grad.addColorStop(0, base)
  grad.addColorStop(0.54, ownTeam ? '#18acaa' : '#ef5143')
  grad.addColorStop(1, ownTeam ? '#127278' : '#ae2544')
  c.fillStyle = grad
  c.fillRect(0, 0, 768, 448)
  c.fillStyle = '#19213b'
  c.fillRect(0, 0, 768, 21)
  c.fillRect(0, 418, 768, 30)
  for (const j of [192, 576]) {
    c.fillRect(j - 27, 0, 54, 448)
    c.fillStyle = '#ffd05b'
    c.fillRect(j - 21, 0, 10, 448)
    c.fillRect(j + 11, 0, 10, 448)
    c.fillStyle = '#19213b'
  }
  c.textAlign = 'center'
  c.lineJoin = 'round'
  const print = (s: string, x: number, y: number, size: number, width: number) => {
    c.font = '900 ' + size + 'px "Barlow Condensed",sans-serif'
    c.strokeStyle = '#17213a'
    c.lineWidth = size * 0.13
    c.strokeText(s, x, y, width)
    c.fillStyle = '#fff5d7'
    c.fillText(s, x, y, width)
  }
  for (const x of [0, 384, 768]) {
    print(ownTeam ? 'CREW' : x === 384 ? 'BREAKERS' : breakers[n].name.toUpperCase(), x, 137, 61, 210)
    print(String(ownTeam ? n + 1 : breakers[n].number), x, 328, 185, 164)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const points = [0.19, 0.206, 0.188, 0.198, 0.217, 0.244, 0.247, 0.236, 0.129].map(
    (r, i) => new T.Vector2(r, 0.025 + i * 0.071),
  )
  const mesh = own(
    new T.Mesh(
      new T.LatheGeometry(points, 36, -pi, tau),
      new T.MeshStandardMaterial({ map, roughness: 0.88 }),
    ),
  )
  mesh.scale.z = 0.65
  root.add(mesh)
}

function cylinder(root: T.Group, hue: number, y: number, h: number, r: number, q: number) {
  const m = tube(root, hue, 0, y, 0, r, h, q)
  m.scale.z *= 0.88
}
function pieces(root: T.Group, s: number, n: number, ownTeam: boolean) {
  const skin = skins[n]
  const upper = group(root),
    lower = group(root),
    thigh = group(root),
    shin = group(root),
    shoe = group(root)
  const sleeve = s === 1 && n === 0 ? midnight : skin
  const shorts = ownTeam ? 0x156a79 : midnight
  cylinder(upper, sleeve, 0.5, 1, 0.074, 0.8)
  ball(upper, skin, 0, 0.105, 0, 0.077, 0.255, 0.077)
  ball(upper, sleeve, 0, 0.52, 0.009, 0.072, 0.35, 0.067)
  ball(upper, sleeve, 0, 1, 0, 0.055, 0.154, 0.054)
  cylinder(lower, sleeve, 0.5, 1, 0.057, 0.62)
  ball(lower, sleeve, 0, 0.26, 0, 0.055, 0.347, 0.056)
  cylinder(lower, white, 0.825, 0.197, 0.046, 0.93)
  cylinder(lower, n === 0 ? gold : scarlet, 0.824, 0.106, 0.047, 0.93)
  const hand = palm(root, -s, skin)
  cylinder(thigh, shorts, 0.34, 0.818, 0.112, 0.915)
  cylinder(thigh, skin, 0.855, 0.318, 0.081, 0.9)
  cylinder(thigh, gold, 0.714, 0.046, 0.105, 1)
  cylinder(thigh, scarlet, 0.661, 0.053, 0.105, 1)
  box(thigh, scarlet, s * 0.096, 0.303, 0, 0.029, 0.668, 0.073)
  ball(shin, skin, 0, 0.023, 0, 0.07, 0.156, 0.068)
  cylinder(shin, skin, 0.5, 1, 0.069, 0.55)
  ball(shin, skin, 0, 0.375, -0.022, 0.064, 0.311, 0.056)
  cylinder(shin, white, 0.798, 0.427, 0.057, 0.83)
  cylinder(shin, midnight, 0.64, 0.056, 0.058, 0.96)
  cylinder(shin, scarlet, 0.705, 0.042, 0.056, 0.97)
  box(shoe, white, 0, -0.051, 0.056, 0.151, 0.051, 0.306, 1)
  box(shoe, scarlet, 0, -0.071, 0.058, 0.146, 0.021, 0.295, 1)
  ball(shoe, white, 0, -0.014, 0.071, 0.073, 0.058, 0.129)
  box(shoe, midnight, 0, 0.009, -0.014, 0.144, 0.125, 0.142, 1)
  for (let j = 0; j < 3; j++) box(shoe, gold, 0, 0.044 - j * 0.007, 0.059 + j * 0.023, 0.096, 0.01, 0.009)
  return {
    upper: pack(upper),
    lower: pack(lower),
    thigh: pack(thigh),
    shin: pack(shin),
    shoe: pack(shoe),
    hand,
  }
}

const axisTo = v(),
  joint = v(),
  bend = v(),
  dir = v()
function segment(o: T.Group, start: T.Vector3, end: T.Vector3) {
  axisTo.subVectors(end, start)
  o.position.copy(start)
  o.scale.y = axisTo.length()
  o.quaternion.setFromUnitVectors(axis, axisTo.normalize())
}

// Two-bone solver with a bend pole. Knees face the direction of play and
// elbows stay outside the body, even during a crossover or closeout.
function solve(
  a: T.Group,
  b: T.Group,
  start: T.Vector3,
  end: T.Vector3,
  pole: T.Vector3,
  u: number,
  w: number,
) {
  dir.subVectors(end, start)
  const d = clamp(dir.length(), Math.abs(u - w) + 0.001, u + w - 0.001)
  dir.normalize()
  end.copy(start).addScaledVector(dir, d)
  const h = (u * u - w * w + d * d) / (2 * d)
  bend.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize()
  joint
    .copy(start)
    .addScaledVector(dir, h)
    .addScaledVector(bend, Math.sqrt(Math.max(0, u * u - h * h)))
  segment(a, start, joint)
  segment(b, joint, end)
}

type Pose = ReturnType<typeof pose>
function pose(p: Athlete, d: CourtState, t: number) {
  const age = t - p.at,
    b = d.ball
  const handling = b.kind === 'held' && b.from === p.i
  const shot = current(p, 'shoot', t, 702)
  const pass = current(p, 'pass', t, 451)
  const jump = current(p, 'block', t, 590)
  const steal = current(p, 'steal', t, 405)
  const stagger = stumbling(p, t)
  const defend = team(b.from) !== team(p.i) && b.kind === 'held' && dist(p, d.players[b.from]!) < 3.7
  const calling = p.call > 0 && p.call > t
  const speed = Math.hypot(p.vx, p.vz)
  const pace = clamp(speed / 3.6)
  const rise = finishRise(p, t)
  const lean = finishLean(p, t)
  const crouch = gather(p, t) * 0.09 * (1 - rise) + (defend ? 0.058 : 0) + (stagger ? 0.145 : 0)
  const bounce = Math.sin(p.distance * 6.03) * 0.027 * pace + Math.sin(t / 467 + p.i) * 0.009
  const air = lift(p, t)
  const scale = height(p.i) / 1.84
  const pelvis = 0.924 + bounce - crouch - 0.06 * pace
  const pt = handling ? pocket(p, b, t) : null
  const up = gather(p, t)
  const catchGrip = handling && b.gatherFrom ? 1 - clamp((t - b.at) / 165) : 0
  const grip = (s: number) => (pt ? Math.max(catchGrip, clamp(0.5 - s * pt.x * 3 + up * 2.9)) : 0)
  const hand = (s: number) => {
    const swing = Math.sin(p.distance * 3.035) * pace
    const wave = Math.sin(t / 227 + p.i + s)
    const x = s * (0.28 + 0.015 * wave)
    if (jump && !pt) return v(s * 0.326, 1.99, 0.265)
    if (shot) {
      if (p.takeoff?.kind === 'layup' && s === p.hand) return v(s * 0.467, 1.36 - age * 0.00049, 0.16)
      return v(s * 0.133, 1.971 - clamp((age - 325) / 370) * 0.81, 0.391)
    }
    if (pass) return v(s * 0.124, 1.27, 0.528)
    if (steal && !pt) return v(s * 0.21, 1.08, 0.56)
    if (pt) {
      const wrist = v(
        -pt.x / scale + s * 0.103 * Math.max(catchGrip, up),
        Math.max(0.927, (pt.y - air) / scale + 0.112 - up * 0.18),
        (pt.z - lean) / scale - 0.068,
      )
      const release = p.takeoff?.kind === 'layup' && s === p.hand ? rise : 0
      return v(s * 0.45, 1.04 + wave * 0.024 + release * 0.31, 0.256).lerp(wrist, grip(s) * (1 - release))
    }
    if (calling && s < 0) return v(-0.446, 1.974, 0.016)
    if (defend) {
      const high = s === (p.i % 2 ? 1 : -1)
      return high
        ? v(s * (0.483 + wave * 0.049), 1.523 + wave * 0.095, 0.365)
        : v(s * (0.68 + wave * 0.044), 1.058 + wave * 0.07, 0.347)
    }
    return v(x, 0.872 + pace * 0.141, 0.073 + s * swing * 0.385)
  }
  return { speed, pace, air, scale, pelvis, defend, crouch, hand, jump, stagger, age, grip, shot, rise, lean }
}

class Breaker {
  private body: T.Group
  private head: T.Group
  private limbs: { s: number; parts: ReturnType<typeof pieces> }[]
  constructor(
    readonly root: T.Group,
    i: number,
  ) {
    const n = i % captain
    const ownTeam = i < captain
    this.body = group(root)
    const neck = group(this.body)
    tube(neck, skins[n], 0, 0.604, 0, 0.081, 0.19, 0.88)
    const collar = ring(neck, gold, 0, 0.592, 0, 0.129, 0.011)
    collar.rotation.x = pi / 2
    collar.scale.y *= 0.68
    ball(neck, ownTeam ? 0x156a79 : midnight, 0, 0.009, 0, 0.192, 0.128, 0.145)
    for (const s of [-1, 1]) ball(neck, skins[n], s * 0.218, 0.49, 0, 0.092, 0.093, 0.09)
    pack(neck)
    shirt(this.body, n, ownTeam)
    this.head = portrait(this.body, n)
    this.head.position.set(0, 0.736, 0.019)
    this.limbs = [-1, 1].map((s) => ({ s, parts: pieces(root, s, n, ownTeam) }))
  }
  draw(p: Athlete, pose: Pose, t: number) {
    const { pace, pelvis, crouch, jump, scale, defend } = pose
    this.root.scale.setScalar(scale)
    this.body.position.set(0, pelvis, 0)
    const stride = Math.sin(p.distance * 3.04)
    const lean = 0.047 + crouch * 1.4 + pace * 0.156
    const slip = pose.stagger ? Math.sin((pose.age / (p.i >= captain ? 915 : 620)) * pi) * 0.31 : 0
    this.body.rotation.set(lean, pace * stride * 0.19, slip + 0.021 * Math.sin(t / 463 + p.i))
    this.head.rotation.set(-lean + 0.038, -this.body.rotation.y, -slip * 0.6)
    const lateral = (Math.cos(p.yaw) * p.vx + Math.sin(p.yaw) * p.vz) / Math.max(1, pose.speed)
    const forward = (Math.sin(p.yaw) * p.vx - Math.cos(p.yaw) * p.vz) / Math.max(1, pose.speed)
    for (const { s, parts } of this.limbs) {
      const swing = stride * s * pace
      const step = Math.max(0, Math.cos(p.distance * 3.04) * s) * 0.173 * pace
      const ankle = v(
        s * (defend ? 0.249 : 0.155) + swing * lateral * 0.197,
        0.081 + step + (jump ? 0.073 : 0) + pose.rise * (s === p.hand ? 0.163 : 0.06),
        -swing * forward * 0.312 + s * 0.047 - (jump ? 0.144 : 0) - pose.rise * 0.126,
      )
      const from = v(s * 0.101, pelvis, 0)
      solve(parts.thigh, parts.shin, from, ankle, v(s * 0.12, 0, 1), 0.445, 0.444)
      parts.shoe.position.copy(ankle)
      parts.shoe.rotation.set(step * 1.81, s * 0.13, 0)
      const shoulder = v(s * 0.244, 0.481, 0)
        .applyQuaternion(this.body.quaternion)
        .add(this.body.position)
      const wrist = pose.hand(s)
      solve(parts.upper, parts.lower, shoulder, wrist, v(s * 0.55, -0.46, -1), 0.32, 0.296)
      const hand = parts.hand
      hand.position.copy(wrist)
      if ((jump && pose.grip(s) < 0.5) || pose.shot || (pose.defend && wrist.y > 1.3)) {
        hand.rotation.set(pose.shot ? 0.88 : 0.12, pi, -s * 0.18)
      } else if (pose.grip(s) > 0.5) {
        hand.rotation.set(p.held >= 0 ? 0.43 : 1.31, p.held >= 0 ? -s * 1.19 : 0, 0)
      } else hand.quaternion.copy(parts.lower.quaternion)
    }
  }
}

export class CourtPlayer {
  readonly root: T.Group
  private marker: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>
  private shadow: T.Mesh
  private cast?: PlayerRig
  private rival?: Breaker
  private motion = new CrewMotion()
  constructor(scene: T.Scene, i: number, actor?: Actor) {
    this.root = group(scene)
    if (i < captain && actor?.j.head) this.cast = new PlayerRig(this.root, actor, i)
    else this.rival = new Breaker(this.root, i)
    this.shadow = shade(scene, 0, 0, 0.68, 0.47, 0.018)
    this.marker = own(
      new T.Mesh(new T.RingGeometry(0.44, 0.49, 48), new T.MeshBasicMaterial({ color: 0xffffff })),
    )
    this.marker.rotation.x = -pi / 2
    scene.add(this.marker)
  }
  visible(value: boolean) {
    this.root.visible = this.shadow.visible = this.marker.visible = value
  }
  draw(p: Athlete, d: CourtState, t: number) {
    this.visible(true)
    const q = pose(p, d, t)
    this.root.position.set(p.x + Math.sin(p.yaw) * q.lean, q.air, p.z - Math.cos(p.yaw) * q.lean)
    this.root.rotation.y = pi - p.yaw
    this.marker.position.set(p.x, 0.025, p.z)
    const handler = d.ball.kind === 'held' && d.ball.from === p.i
    this.marker.material.color.setHex(handler ? gold : p.i < captain ? 0x5cf0c9 : 0xff7762)
    this.marker.scale.setScalar(handler ? 1.08 + Math.sin(t / 132) * 0.044 : 0.93)
    this.shadow.position.set(p.x, 0.018, p.z)
    this.rival?.draw(p, q, t)
    if (this.cast) {
      const r = this.cast
      this.motion.pose(r.joints, r.body, p.i, t / 1000, 'jog', 0, q.speed, q.air)
      r.body.updateWorldMatrix(true, true)
      for (const s of [-1, 1]) r.reach(s < 0 ? 'R' : 'L', this.root.localToWorld(q.hand(s)))
    }
  }
  dispose() {
    this.cast?.dispose()
  }
}
