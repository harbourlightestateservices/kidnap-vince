import * as T from 'three'
import { ball, box, group, tube, batch } from './art'
import { bills, brassKey } from './street-props'
import { envelope, onCall, type StreetAction } from './street-action'
import { handColor, partyHandle } from './stylist-grip'
import { handInk } from './stylist-ink'
import { wristPiece } from './stylist-wrist'
import { decodeStyle, type PersonalStyle } from '../shared/style'
import { strideRate } from './stylist-motion'
import { loft, part } from './street-people'
import { activityGear } from '../shared/party'
import { carryHeight, carryStep, distanceToIncident, pressDepth } from './rescue-motion'
import type { World } from '../shared/sim'
import type { Actor } from './actors'
import { atWheel } from '../shared/fleet'

const { clamp, smoothstep, lerp } = T.MathUtils
const { sin, min, max, abs, PI } = Math
const up = new T.Vector3(0, 1, 0)

// Four adjacent fingers share a bend at each joint. Batch the separate
// knuckles and nails so a fully articulated hand takes four skin draws.
function skinPart(parent: T.Object3D, paint: T.MeshStandardMaterial, key: string, build: (p: T.Group) => void) {
  const piece = group(parent)
  const mesh = part(piece, key, build)
  mesh.material = paint
  mesh.castShadow = mesh.receiveShadow = false
  return piece
}

export class Hand {
  readonly palm: T.Group
  private base: T.Group
  private knuckles: T.Group
  private tips: T.Group
  private thumb: T.Group
  private sleeve: T.Group
  private cuff: T.Group
  private band: T.Mesh
  private elbow = new T.Vector3()

  constructor(camera: T.Object3D, paint: T.MeshStandardMaterial, readonly d: number) {
    const bone = 0xffffff
    this.palm = group(camera)
    this.palm.name = d > 0 ? 'Right palm' : 'Left palm'
    this.base = skinPart(this.palm, paint, 'Player palm', (p) => {
      loft(p, 0xfdf9f5, [
        [-0.052, 0.023, 0.007, -0.003],
        [-0.043, 0.038, 0.016, -0.002],
        [-0.029, 0.043, 0.021],
        [-0.011, 0.044, 0.024],
        [0.015, 0.042, 0.026],
        [0.033, 0.035, 0.024],
        [0.051, 0.033, 0.025],
        [0.065, 0.025, 0.021],
      ]).rotation.x = PI / 2
      ball(p, 0xf1e8e0, -0.021, -0.012, 0.01, 0.024, 0.018, 0.036)
      ball(p, bone, 0.016, -0.009, 0.005, 0.022, 0.014, 0.032)
      for (let i = 0; i < 4; i++)
        ball(p, 0xfaf6f3, (i - 1.5) * 0.02, 0.008, -0.033, 0.012, 0.016, 0.017)
    })
    this.base.scale.x = d
    this.knuckles = skinPart(this.base, paint, 'Player knuckles', (p) => {
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * 0.02
        ball(p, bone, x, 0, -0.019, 0.011, 0.0135, 0.029)
        ball(p, 0xf6ede6, x, 0, -0.038, 0.0105, 0.012, 0.012)
      }
    })
    this.knuckles.position.set(0, 0.002, -0.039)
    this.tips = skinPart(this.knuckles, paint, 'Player fingertips', (p) => {
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * 0.02
        const length = 0.043 - abs(i - 1) * 0.005
        ball(p, 0xfaf2ed, x, 0, -length / 2, 0.01, 0.011, length / 2 + 0.008)
        ball(p, 0xfffafa, x, 0.008, 0.005 - length, 0.006, 0.003, 0.008)
      }
    })
    this.tips.position.z = -0.038
    this.thumb = skinPart(this.base, paint, 'Player thumb', (p) => {
      ball(p, 0xf0e9e2, 0, -0.005, -0.013, 0.017, 0.016, 0.033)
      ball(p, bone, 0, -0.012, -0.051, 0.014, 0.014, 0.032).rotation.x = -0.32
      ball(p, 0xfffafa, 0, -0.002, -0.067, 0.009, 0.004, 0.011).rotation.x = -0.32
    })
    this.thumb.position.set(-0.035, -0.012, 0.021)
    this.sleeve = group(camera)
    const arm = skinPart(this.sleeve, paint, 'Player forearm', (p) => {
      loft(p, 0xf4efeb, [
        [-0.043, 0.018, 0.016],
        [-0.029, 0.029, 0.027],
        [0, 0.034, 0.032],
        [0.071, 0.035, 0.034],
        [0.212, 0.038, 0.037],
        [0.594, 0.054, 0.049],
        [0.812, 0.058, 0.052],
        [1, 0.052, 0.048],
      ])
    })
    arm.name = 'Forearm'
    this.cuff = group(camera)
    const band = part(this.cuff, 'Player wristband', (p) => {
      tube(p, 0x142e42, 0, 0.075, 0, 0.042, 0.052, 1.06)
      tube(p, 0xffc552, 0, 0.06, 0, 0.043, 0.006)
      tube(p, 0x2f5a61, 0, 0.095, 0, 0.045, 0.009)
    })
    band.castShadow = band.receiveShadow = false
    this.band = band
    this.hide()
  }
  fit(style: PersonalStyle) {
    this.cuff.clear()
    if (style.wrist && (this.d < 0 || style.wrist === 3)) {
      wristPiece(this.cuff, style, 0.042).position.y = 0.075
    } else this.cuff.add(this.band)
  }
  hide() {
    this.palm.visible = this.sleeve.visible = this.cuff.visible = false
  }
  show(x: number, y: number, z: number, pitch: number, yaw: number, roll: number, curl: number, equipment = false, anchor?: T.Vector3) {
    const { palm, d, sleeve, elbow, cuff } = this
    palm.visible = sleeve.visible = cuff.visible = true
    palm.position.set(x, y, z)
    palm.rotation.set(pitch, yaw, roll, 'YXZ')
    this.knuckles.rotation.x = -0.09 - 1.49 * curl
    this.tips.rotation.x = -0.083 - 1.94 * curl
    this.thumb.rotation.set(-0.257 - 0.181 * curl, 0.334 - 0.978 * curl, -0.08 * curl, 'YXZ')
    // The elbow remains outside the frustum. Solve the sleeve independently
    // of wrist rotation so a can can tilt without turning the whole forearm.
    sleeve.position.set(0, 0, 0.048).applyQuaternion(palm.quaternion).add(palm.position)
    if (anchor) elbow.copy(anchor)
    else if (equipment) elbow.set(x + d * 0.117, y - 0.226, z + 0.366)
    else elbow.set(d * 0.326, -0.47, -0.062)
    elbow.sub(sleeve.position)
    sleeve.scale.y = elbow.length()
    sleeve.quaternion.setFromUnitVectors(up, elbow.normalize())
    cuff.position.copy(sleeve.position)
    cuff.quaternion.copy(sleeve.quaternion)
  }
}

// Own the meshes in camera space. A fleet rebuild is free to dispose its
// vehicle geometry without touching the player's shared hands. The rim
// still drives both wrists frame by frame as the wheel or handlebars turn.
export class WheelHands {
  readonly root: T.Group
  readonly left: Hand
  readonly right: Hand
  private skin = new T.MeshStandardMaterial({ color: 0xc48760, vertexColors: true, roughness: 0.86 })
  private ink = handInk(this.skin)
  private elbow = new T.Vector3()
  private inverse = new T.Quaternion()
  private subject = -1
  private look = ''
  constructor(private camera: T.Camera) {
    this.root = group(camera)
    this.root.name = 'Driver hands'
    this.root.matrixAutoUpdate = false
    this.root.visible = false
    this.left = new Hand(this.root, this.skin, -1)
    this.right = new Hand(this.root, this.skin, 1)
  }
  update(wheel: T.Object3D | undefined, ride: number, subject: number, style: string, busy: T.Group[]) {
    this.root.visible = !!wheel
    if (!wheel) return
    if (subject !== this.subject || style !== this.look) {
      this.subject = subject
      this.look = style
      this.skin.color.setHex(handColor(subject, style))
      const look = decodeStyle(style)
      this.ink(look)
      this.left.fit(look)
      this.right.fit(look)
    }
    this.camera.updateWorldMatrix(true, false)
    wheel.updateWorldMatrix(true, false)
    this.root.matrix.copy(this.camera.matrixWorld).invert().multiply(wheel.matrixWorld)
    this.root.matrixWorldNeedsUpdate = true
    const bars = ride === 2 || ride === 7
    const r = ride === 0 ? 0.19 : ride === 4 || ride === 9 ? 0.204 : 0.178
    this.inverse.copy(wheel.quaternion).invert()
    for (let i = 0; i < 2; i++) {
      const hand = i === 0 ? this.left : this.right, d = hand.d
      if (busy[i]?.visible) {
        hand.hide()
        continue
      }
      // Keep the elbows down as the fingers roll over the upper quadrant.
      const elbow = this.elbow.set(d * (bars ? 0.328 : 0.266), -0.271, 0.64)
      if (!bars && wheel.parent) elbow.applyAxisAngle(rightAxis, -wheel.parent.rotation.x)
      elbow.applyQuaternion(this.inverse)
      if (bars) hand.show(d * 0.281, 0.042, 0.055, -0.106, d * 0.142, -d * 0.065, 0.82, false, elbow)
      else hand.show(d * (r + 0.037) * Math.cos(0.233), (r + 0.037) * sin(0.233), 0.037,
        0.019, d * 0.156, -d * 1.338, 0.793, false, elbow)
    }
  }
}
const rightAxis = new T.Vector3(1, 0, 0)

export class FirstPersonHands {
  readonly left: Hand
  readonly right: Hand
  private skin = new T.MeshStandardMaterial({ color: 0xc48760, vertexColors: true, roughness: 0.86 })
  private ink = handInk(this.skin)
  private walkStyle = 0
  private key?: T.Group
  private notes?: T.Group
  private lift = 0
  private rising = 0
  private landed = -1000
  private phone?: T.Group
  private last = -1
  private phase = 0
  private turn = new T.Quaternion()
  private handle = new T.Vector3()
  private rotation = new T.Euler()
  private aspect = 1
  private takeCall = 0

  constructor(private camera: T.Camera) {
    this.left = new Hand(camera, this.skin, -1)
    this.right = new Hand(camera, this.skin, 1)
  }
  fit(subject: number, style: string) {
    this.skin.color.setHex(handColor(subject, style))
    const look = decodeStyle(style)
    this.walkStyle = look.walk
    this.ink(look)
    this.left.fit(look)
    this.right.fit(look)
    this.last = -1
  }
  private showPhone() {
    if (!this.phone) {
      const g = this.phone = group(this.left.palm, 0, -0.039, 0.019)
      g.name = 'Handset'
      box(g, 0x172439, 0, 0, 0, 0.085, 0.015, 0.168, 1)
      box(g, 0x138883, 0, -0.008, 0, 0.077, 0.003, 0.15, 1)
      box(g, 0x162337, 0, -0.01, -0.069, 0.026, 0.002, 0.005)
      ball(g, 0x9beeda, 0, -0.01, -0.033, 0.009, 0.001, 0.009)
      ball(g, 0x9beeda, 0, -0.01, -0.016, 0.018, 0.001, 0.008)
      for (let i = -4; i <= 4; i++)
        box(g, 0x9beeda, i * 0.006, -0.01, 0.009, 0.003, 0.001, 0.006 + 0.011 * abs(sin(i * 1.82)))
      ball(g, 0xdf5541, 0, -0.01, 0.045, 0.013, 0.001, 0.013)
      box(g, 0xffffff, 0, -0.011, 0.044, 0.012, 0.001, 0.003)
      for (const d of [-1, 1]) box(g, 0xffffff, d * 0.006, -0.011, 0.046, 0.004, 0.001, 0.005)
      for (const x of [-0.024, 0.024]) ball(g, 0xb1cad6, x, 0.008, -0.061, 0.006, 0.002, 0.006)
      batch(g)
    }
    this.phone.visible = true
  }
  update(w: World, i: number, now: number, act: StreetAction, reduced: boolean, blocked: boolean, cash = -1, other?: Actor) {
    const p = w.people[i], { left, right } = this
    left.hide()
    right.hide()
    if (this.phone) this.phone.visible = false
    if (this.key) this.key.visible = false
    if (this.notes) this.notes.visible = false
    const dt = (now - this.last) / 1000
    const reset = this.last < 0 || dt < 0 || dt > 0.35
    this.last = now
    const aspect = (this.camera as T.PerspectiveCamera).aspect || 1
    this.aspect = min(1, aspect * 1.37)
    const width = max(0.49, this.aspect)
    const lift = p.lift || 0
    if (reset || reduced || blocked || p.seat >= 0 || p.swimming) {
      this.rising = 0
      this.landed = -1000
    } else if (lift !== this.lift) {
      this.rising = T.MathUtils.damp(this.rising, lift > this.lift ? 1 : -1, 16, dt)
      if (!lift && this.lift > 0) this.landed = now
    }
    this.lift = lift
    if (blocked || p.inside || p.kart >= 0 || (p.arrestedAt !== undefined && !w.jail) || w.incident?.phase === 'snap') {
      this.takeCall = 0
      return
    }
    const time = reduced ? 0 : now * 0.001
    const { age, weight: u, stroke, kind } = act
    const q = w.incident
    const lead = q?.lead === i
    if (lead && q.carrying) {
      const step = carryStep(p.speed, now, reduced)
      const toss = q.bin ? envelope(now - q.until, -1280, -708, -562, -110) : 0
      for (const hand of [left, right]) {
        const d = hand.d
        hand.show(d * (0.102 + 0.166 * width), carryHeight(step) + 0.018 + 0.232 * toss,
          (d < 0 ? -0.526 : -0.592) - 0.115 * toss, 0.114, d * 0.235, -d * 2.618, 0.372)
      }
      return
    }
    if ((lead && q.phase === 'revive') || p.ring?.kind === 'phantom') {
      const push = reduced ? 0 : pressDepth(now)
      const depth = lead ? distanceToIncident(p, q) : 0.67
      for (const hand of [left, right]) {
        const d = hand.d
        hand.show(d * 0.037, -0.014 - push + d * 0.025, -depth + d * 0.013, -0.14, d * 1.19, 0.13, 0.088)
      }
      return
    }
    const grab = w.step === 'meet' && w.chase && w.chase.holder >= 0 && (i === 5 || i === w.chase.holder)
    if (grab || p.ring?.kind === 'swat' || (q?.phase === 'wrestle' && (lead || q.helpers.includes(i)))) {
      const struggle = (grab && i === 5) || p.ring?.kind === 'swat'
      for (const hand of [left, right]) {
        const d = hand.d, pull = sin(time * 16 + d * 1.31)
        const shoulder = d > 0 ? other?.j.upper_armL : other?.j.upper_armR
        if (shoulder) {
          const v = this.camera.worldToLocal(shoulder.getWorldPosition(this.handle))
          if (v.z < -0.36 && v.z > -1.85 && abs(v.x) < 0.82) {
            // The shoulder moves with the captive's twist. Keep the fingers on
            // its near surface as the camera and the two actors turn.
            const range = min(1, 1.14 / -v.z)
            hand.show((v.x + 0.041 * d) * range, v.y * range + 0.031 * pull,
              (v.z + 0.115 + 0.027 * pull) * range, 0.047 + 0.139 * pull, d * 0.137,
              -1.319 * d, 0.541 + 0.134 * pull)
            continue
          }
        }
        hand.show(d * (struggle ? 0.116 : 0.19) * width, -0.118 + 0.049 * pull,
          (struggle ? -0.398 : -0.545) - 0.058 * pull, 0.331 + 0.256 * pull, 0.37 * d, -d * 1.13, 0.39 + pull * 0.123)
      }
      return
    }
    if (q) return
    const talking = onCall(w, p)
    this.takeCall = kind !== 'none' || cash >= 0 ? 0 :
      reset || reduced ? Number(talking) : T.MathUtils.damp(this.takeCall, Number(talking), 7.5, dt)
    if (this.takeCall > 0.015 && p.seat < 0) {
      const up = this.takeCall
      this.showPhone()
      // Anchor the handset itself at the edge, allowing for the wrist's
      // rotation and the narrower horizontal field of view on phones.
      const pitch = 0.267 + 1.042 * up, roll = 2.97 - 0.343 * up, yaw = -0.246
      const z = -0.548 + (0.137 + 0.105 * smoothstep(aspect, 0.51, 1.11)) * up
      this.turn.setFromEuler(this.rotation.set(pitch, yaw, roll, 'YXZ'))
      const grip = this.handle.copy(this.phone!.position).applyQuaternion(this.turn)
      const x = (z + grip.z) * (0.542 + (0.117 + 0.152 * smoothstep(aspect, 0.51, 1.11)) * up) / this.camera.projectionMatrix.elements[0] - grip.x
      left.show(x, -0.419 + 0.318 * up + 0.006 * sin(time * 3.3), z, pitch, yaw, roll, 0.182)
      return
    }
    if (cash >= 0) {
      const pull = smoothstep(cash, 215, 560), away = smoothstep(cash, 680, 1160)
      const notes = this.notes ??= bills(right.palm)
      right.show((0.079 + 0.151 * away) * width, -0.158 - 0.334 * away - 0.178 * (1 - pull),
        -0.452 - 0.178 * (1 - pull) - 0.081 * away, 0.375, 0.344 - pull * 0.149, -1.108 - 0.533 * away, 0.762)
      notes.visible = true
      notes.position.set(0.003, -0.034, -0.048)
      notes.quaternion.copy(right.palm.quaternion).invert().multiply(
        this.turn.setFromEuler(this.rotation.set(-0.21, 0.13 - 0.27 * pull, 0.21 * pull - 0.9 * away)))
      return
    }
    if (kind === 'swim') {
      for (const hand of [left, right]) {
        const d = hand.d, lead = d * Math.cos(age), press = d * sin(age)
        hand.show(d * (0.315 - 0.109 * lead) * width, -0.345 - 0.087 * press + 0.108 * lead * stroke,
          -0.445 - (0.116 + 0.193 * stroke) * lead, 0.082 - press * 0.421, 0.481 * d, -0.384 * d, 0.06)
      }
    } else if (kind === 'vault') {
      for (const hand of [left, right]) hand.show(hand.d * 0.251 * width, -0.428 + 0.231 * u,
        -0.595 + 0.233 * stroke, -0.59 + 0.695 * stroke, 0.184 * hand.d, -0.249 * hand.d, 0.086)
    } else if (kind === 'punch') {
      left.show(-0.186 * width, -0.39 + 0.222 * u, -0.396, 0.52, -0.351, 1.17, 1)
      right.show((0.229 - 0.17 * stroke) * width, -0.432 + 0.281 * u + 0.071 * stroke,
        -0.339 - 0.376 * stroke, 0.326 - 0.173 * stroke, 0.19, -1.32 + stroke * 0.98, 1)
    } else if (kind === 'deflect') {
      right.show((0.268 - 0.471 * stroke) * width, -0.413 + (0.421 - stroke * 0.104) * u,
        -0.329 - 0.291 * u, 0.971 - 0.567 * stroke, 0.171 + 0.681 * stroke, -1.172 - 0.554 * stroke, 0.132)
    } else if (kind === 'stumble') {
      for (const hand of [left, right]) hand.show(hand.d * 0.24 * width,
        -0.47 + 0.336 * u + 0.143 * stroke, -0.441, 0.79 * u, hand.d * 0.134, -hand.d * 0.7, 0.17)
    } else if (kind === 'board' || kind === 'exit') {
      if (kind === 'board' && atWheel(w, p.seat)) return
      const hand = (p.seat >= 0 ? p.seat : p.lastSeat ?? 0) === 0 ? left : right
      hand.show(hand.d * 0.297 * width, -0.46 + 0.532 * u, -0.482, 0.74 * u, -hand.d * 0.38, -hand.d * 1.42, 0.46)
    } else if (kind === 'Dumpster' || kind === 'Closet') {
      const high = kind === 'Closet'
      left.show(-0.225 * width, -0.47 + (high ? 0.52 : 0.306) * u, -0.546, high ? 1.04 : 0.242, -0.24, 0.28, 0.26)
      right.show((0.139 + 0.097 * stroke) * width, -0.49 + (high ? 0.49 : 0.284) * u + 0.061 * stroke,
        -0.393 - 0.263 * u - 0.038 * stroke, (high ? 0.42 : -0.6) * u, 0.43 + 0.381 * stroke, -0.325, 0.24 - 0.151 * stroke)
    } else if (w.jail?.carrier === i || kind === 'unlock') {
      const key = this.key ??= brassKey(right.palm)
      key.visible = true
      key.position.set(-0.024, -0.032, -0.041)
      right.show(0.163 * width - 0.09 * u, -0.216 + 0.179 * u, -0.431 - 0.224 * u, 0.226, 0.179,
        -1.19 + (kind === 'unlock' ? 1.33 * u : 0), 0.658)
    } else if (kind !== 'none' && act.item < 0) {
      const pull = smoothstep(age, 218, 445)
      const knock = kind === 'knock' ? 0.097 * sin(time * 32) : 0
      right.show((0.217 - 0.142 * u + (kind === 'slide' ? 0.23 * pull : 0)) * width,
        -0.44 + 0.363 * u - (kind === 'pick' ? 0.091 : 0.032) * pull, -0.39 - 0.257 * u + 0.137 * pull + knock,
        0.31, 0.296 * u, -0.62 - 0.63 * pull, kind === 'knock' ? 1 : 0.114 + 0.547 * pull)
    } else if (p.seat < 0 && !w.jail?.prisoners.includes(i) && !reduced && p.held < 0 && act.item < 0 && activityGear(w, p) < 0) {
      const speed = clamp(p.speed, 0, 7.8)
      const move = smoothstep(speed, 0.71, 4.18)
      const walk = smoothstep(speed, 0.32, 1.71) * (1 - smoothstep(speed, 1.91, 3.71))
      const run = smoothstep(speed, 3.62, 5.42)
      const jump = smoothstep(p.lift ?? 0, 0.013, 0.49)
      const land = envelope(now - this.landed, 0, 73, 112, 329)
      const up = jump * this.rising
      const swing = abs(p.sway || 0)
      if (reset) this.phase = i * 1.779
      else this.phase += dt * 2 * PI * strideRate(i, speed, this.walkStyle)
      if (move + walk + jump + land + swing < 0.07) return
      for (const hand of [left, right]) {
        const d = hand.d, beat = d * sin(this.phase) * (move + 0.487 * walk)
        const y = -0.468 + 0.079 * walk + 0.094 * move + 0.053 * run + 0.114 * beat + 0.076 * swing
        hand.show((0.227 + 0.086 * walk - 0.058 * beat + 0.054 * jump + 0.028 * up) * d * width,
          lerp(y, -0.165 + d * 0.057, jump) + 0.059 * up + 0.231 * land,
          -0.395 - 0.142 * beat - 0.133 * jump + 0.053 * up - 0.091 * land,
          0.389 + 0.259 * beat + 0.314 * up - 0.316 * land, d * 0.414, -d * (1.08 - 0.421 * jump),
          0.621 + 0.297 * run - 0.511 * jump)
      }
    }
  }
  hold(item: T.Group, id: number, act: StreetAction, now: number, reduced: boolean) {
    const drink = act.kind === 'drink', eat = act.kind === 'eat'
    const lift = act.weight, tilt = act.stroke
    const bob = reduced ? 0 : sin(now * 0.0031) * 0.007
    const close = drink || eat
    const x = 0.218 * this.aspect + 0.026 - (close ? 0.162 : 0.049) * this.aspect * lift
    const pitch = (drink ? 1.285 : eat ? 0.315 : -0.378) * tilt
    const sink = act.item >= 0 && !reduced ? 0.244 * smoothstep(act.age, 746, 1010) : 0
    const y = -0.241 + (close ? 0.114 : 0.178) * lift + bob - sink
    this.right.show(x, y, -0.473 + (close ? 0.198 : -0.134) * lift,
      -pitch * 0.23 + 0.115, 0.211, -1.43 + pitch * 0.218, 0.516)
    const palm = this.right.palm
    item.quaternion.copy(this.camera.quaternion).multiply(this.turn.setFromEuler(this.rotation.set(pitch, 0.071, -0.069)))
    const scale = id === 31 ? 0.372 : id === 35 ? 0.314 : 0.47
    const handle = -partyHandle(id).y * scale
    item.position.set(0, -0.055, -0.032).applyQuaternion(palm.quaternion).add(palm.position)
      .applyQuaternion(this.camera.quaternion).add(this.camera.position)
    item.position.addScaledVector(this.handle.copy(up).applyQuaternion(item.quaternion), handle)
    item.scale.setScalar(scale)
  }
}
