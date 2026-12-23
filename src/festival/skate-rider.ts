import * as T from 'three'
import { box, ball, tube, group, shade } from '../art'
import type { ViewFrame } from './view'
import {
  cap,
  groundAt,
  hitWall,
  wrap,
  grade,
  direction,
  forward,
  surfaces,
  type Ground,
} from '../../shared/festival/park-layout'
import { landingGuide, slideEnd, type Rider } from '../../shared/festival/skater'
import type { ParkState } from '../../shared/festival/skate'
import { colors, names } from '../../shared/data'
import {
  Arena,
  pack,
  pi,
  tau,
  forearm,
  hand,
  wheel,
  ink,
  white,
  coral,
  navy,
  teal,
  metal,
  gold,
  mint,
} from './sports-art'
import { cue } from './sports-audio'
import { buildPark } from './skate-park'
import { PlayerRig } from './player-rig'
import { Boot, RiderContact } from './freestyle-contact'
import { skateMotion } from './skate-motion'
type Frame = ViewFrame<ParkState>
const { sin, cos, min, max, abs } = Math
const center = -0.671
// The coping is above the riding surface. Include it when setting truck
// clearance and tracing the view over the near wall on a drop-in.
function coping(g: ReturnType<typeof groundAt>, margin: number) {
  const q = g.part
  if (q?.kind !== 'pipe' && q?.kind !== 'quarter') return g.h
  const lip = q.kind === 'pipe' && g.d < -5 * q.size ? -10 * q.size : 0
  const distance = abs(g.d - lip)
  if (distance > margin) return g.h
  const weight = cap((margin - distance) / max(0.001, margin - 0.083))
  return max(g.h, g.h + weight * (q.h(lip) + (q.kind === 'pipe' ? 0.142 : 0.109) - g.h))
}
// Resolve the wheel hubs against the same curved bed that is drawn. Using
// only the centre slope buries a pair of wheels during a diagonal carve.
function wheelHeight(g: Ground, along: number, rotation: T.Quaternion, hub: T.Vector3) {
  const q = g.part
  const u = sin(along),
    v = cos(along)
  // At the lip the coping can be between the trucks. Leave room for
  // the underside of the deck even when neither wheel touches the bar.
  let height = coping(g, 0.245) + 0.046
  for (let s = -1; s <= 1; s += 2) {
    for (let t = -1; t <= 1; t += 2) {
      hub.set(s * 0.102, -0.064, t * 0.241).applyQuaternion(rotation)
      if (!q) height = max(height, 0.047 - hub.y)
      else {
        const d = cap(g.d + hub.x * u - hub.z * v, q.start, q.end)
        const bed = coping({ part: q, d, h: q.h(d) }, 0.145)
        const radius = 0.047 * Math.hypot(1, grade(q, d))
        height = max(height, bed + 0.013 + radius - hub.y)
      }
    }
  }
  return height
}
function deck(parent: T.Object3D) {
  const root = group(parent)
  box(root, 0xba6b34, 0, 0, 0, 0.266, 0.036, 0.709, 1)
  box(root, ink, 0, 0.017, 0, 0.261, 0.011, 0.696)
  box(root, 0xa83a4b, 0, -0.023, 0, 0.256, 0.01, 0.692)
  for (const s of [-1, 1]) {
    const tail = group(root, 0, 0.032, s * 0.408)
    tail.rotation.x = -s * 0.309
    tube(tail, 0x924026, 0, 0, 0, 0.131, 0.033)
    tube(tail, ink, 0, 0.019, 0, 0.128, 0.008)
    tube(tail, coral, 0, -0.018, 0, 0.128, 0.008)
    box(tail, s < 0 ? mint : coral, 0, 0.026, 0, 0.245, 0.008, 0.032)
    box(tail, gold, 0, 0.026, s * 0.056, 0.106, 0.008, 0.018)
    box(root, mint, 0, 0.024, s * 0.111, 0.263, 0.004, 0.022)
    box(root, gold, 0, 0.025, s * 0.072, 0.263, 0.005, 0.027)
    box(root, ink, 0, -0.045, s * 0.241, 0.139, 0.043, 0.073, 1)
    wheel(root, metal, 0, -0.063, s * 0.241, 0.011, 0.258)
    for (const q of [-1, 1]) {
      wheel(root, white, q * 0.102, -0.064, s * 0.241, 0.047, 0.052)
      wheel(root, ink, q * 0.111, -0.064, s * 0.241, 0.022, 0.047)
      box(root, white, q * 0.044, 0.025, s * 0.231, 0.011, 0.004, 0.011)
    }
  }
  box(root, gold, 0, -0.032, 0, 0.171, 0.012, 0.171).rotation.y = pi * 0.25
  return pack(root)
}
function shoe(stage: Arena, root: T.Group, side: number) {
  const g = group(root)
  const clay = stage.shoes
  box(g, ink, 0, 0.021, 0, 0.331, 0.036, 0.137, 1)
  box(g, white, 0, 0.036, 0, 0.333, 0.038, 0.14, 1)
  box(g, clay, 0, 0.072, 0, 0.312, 0.069, 0.132, 1)
  ball(g, clay, -0.084, 0.1, 0, 0.078, 0.054, 0.065)
  box(g, white, 0.13, 0.067, 0, 0.054, 0.058, 0.131, 1)
  for (const s of [-1, 1]) {
    box(g, white, 0.038, 0.077, s * 0.068, 0.083, 0.019, 0.005).rotation.z = 0.174
    box(g, white, 0.107, 0.077, s * 0.068, 0.014, 0.019, 0.005)
  }
  for (let j = 0; j < 4; j++)
    box(g, white, -0.014 + j * 0.027, 0.112, 0, 0.011, 0.009, 0.085).rotation.y = Math.cos(j * pi) * 0.2
  tube(g, white, -0.075, 0.169, 0, 0.055, 0.119)
  tube(g, clay, -0.075, 0.172, 0, 0.056, 0.028)
  pack(g)
  const shin = group(root),
    thigh = group(root)
  tube(shin, stage.pants, 0, 0.496, 0, 0.063, 1.026, 1.205)
  tube(shin, navy, 0, 0.091, 0, 0.067, 0.181)
  tube(shin, teal, 0, 0.127, 0, 0.068, 0.031)
  tube(thigh, stage.pants, 0, 0.5, 0, 0.077, 1.016, 1.23)
  ball(thigh, stage.pants, 0, 0.021, 0, 0.079, 0.146, 0.079)
  pack(shin)
  pack(thigh)
  const up = new T.Vector3(0, 1, 0),
    to = new T.Vector3()
  const align = new T.Quaternion().setFromAxisAngle(up, -pi * 0.5)
  const name = side < 0 ? 'L' : 'R'
  return (boot: Boot, deck: T.Group, kick: number, base: number, rig?: PlayerRig) => {
    g.quaternion.copy(deck.quaternion).multiply(boot.rotation).multiply(align)
    g.position.copy(boot.sole).applyQuaternion(deck.quaternion).add(deck.position)
    shin.position.set(-0.075, 0.161, 0).applyQuaternion(g.quaternion).add(g.position)
    // The view shoes and the cast share the same planted ankles and
    // leg solution. Keep the procedural fallback for unloaded models.
    if (rig) root.worldToLocal(rig.joints['shin' + name].getWorldPosition(thigh.position))
    else
      thigh.position.set(
        side * (0.252 + 0.088 * kick) + g.position.x * 0.4,
        base + 0.462 + 0.204 * kick,
        g.position.z * 0.63 + 0.062,
      )
    to.subVectors(thigh.position, shin.position)
    shin.scale.y = to.length()
    shin.quaternion.setFromUnitVectors(up, to.normalize())
    if (rig) root.worldToLocal(rig.joints['thigh' + name].getWorldPosition(to))
    else to.set(side * 0.168, base + 0.884, 0.084)
    to.sub(thigh.position)
    thigh.scale.y = to.length()
    thigh.quaternion.setFromUnitVectors(up, to.normalize())
  }
}
// The first person camera looks down at the board during a grab. Connect
// both upper legs to the waist and let the shirt run out below the eye.
function jersey(stage: Arena, root: T.Group) {
  const cloth = group(root)
  cloth.name = 'Rider waist'
  ball(cloth, stage.pants, 0, 0.031, 0, 0.234, 0.216, 0.163)
  tube(cloth, ink, 0, 0.126, 0, 0.206, 0.095, 1.01).scale.z *= 0.772
  box(cloth, metal, 0, 0.119, 0.164, 0.071, 0.069, 0.016, 1)
  tube(cloth, stage.shirt, 0, 0.604, 0, 0.224, 0.872, 1.069).scale.z *= 0.706
  tube(cloth, navy, 0, 0.202, 0, 0.225, 0.061, 1).scale.z *= 0.714
  tube(cloth, white, 0, 0.249, 0, 0.225, 0.019, 1).scale.z *= 0.716
  pack(cloth)
  const x = new T.Vector3(),
    y = new T.Vector3(),
    z = new T.Vector3(),
    m = new T.Matrix4()
  const left = new T.Vector3(),
    right = new T.Vector3()
  const dress = (rig: PlayerRig | undefined, sign: number) => {
    if (rig) {
      root.worldToLocal(rig.joints.thighL.getWorldPosition(left))
      root.worldToLocal(rig.joints.thighR.getWorldPosition(right))
    } else {
      const a = root.children[2],
        b = root.children[5]
      a.updateMatrix()
      b.updateMatrix()
      left.set(0, 1, 0).applyMatrix4(a.matrix)
      right.set(0, 1, 0).applyMatrix4(b.matrix)
    }
    cloth.position.lerpVectors(left, right, 0.5)
    root.worldToLocal(stage.cam.localToWorld(y.set(-0.27 * sign, -0.452, 0.174)))
    y.sub(cloth.position)
    cloth.scale.y = Math.max(0.29, y.length())
    y.normalize()
    x.subVectors(left, right).normalize()
    z.crossVectors(x, y).normalize()
    x.crossVectors(y, z)
    cloth.quaternion.setFromRotationMatrix(m.makeBasis(x, y, z))
  }
  return { cloth, dress }
}

// As the hand comes in from outside the frame, the cuff follows the real
// elbow. Connect it to the view shirt instead of stretching the forearm
// all the way from the edge of the lens down to the deck.
function grabSleeve(stage: Arena, root: T.Group, shirt: T.Group) {
  const sleeve = group(root)
  tube(sleeve, stage.shirt, 0, 0.5, 0, 0.067, 1, 1.23)
  ball(sleeve, stage.shirt, 0, 0, 0, 0.066, 0.104, 0.066)
  pack(sleeve)
  const up = new T.Vector3(0, 1, 0),
    shoulder = new T.Vector3(),
    aim = new T.Vector3()
  return (side: number, elbow: T.Vector3, grab: number) => {
    sleeve.visible = grab > 0
    if (!sleeve.visible) return
    root.worldToLocal(shirt.localToWorld(shoulder.set(-side * 0.163, 0.429, 0.028)))
    aim
      .set(side * 0.57, -0.536, 0.087)
      .lerp(shoulder, grab)
      .sub(elbow)
    sleeve.position.copy(elbow)
    sleeve.scale.y = aim.length()
    sleeve.quaternion.setFromUnitVectors(up, aim.normalize())
  }
}

export function skateRider(stage: Arena, initial: Frame, i: number) {
  const me = i === stage.index
  const ride = group(stage.scene)
  const firstLegs = group(ride)
  const firstArms = group(stage.cam)
  if (me) ride.add(stage.cam)
  const deckRoot = group(ride, 0, 0, center)
  deckRoot.name = 'trucks'
  const cast = initial.actors?.[i]
  const rig = cast ? new PlayerRig(deckRoot, cast, i) : undefined
  const board = deck(deckRoot),
    shadow = shade(ride, 0, center, 0.34, 0.591, 0.026)
  const contact = rig?.joints.head ? new RiderContact(rig.body, rig.joints) : undefined
  const left = new Boot(),
    right = new Boot()
  const grasp = new T.Vector3()
  const feet = me ? [-1, 1].map((s) => shoe(stage, firstLegs, s)) : []
  const sparks = Array.from({ length: initial.low ? 6 : 12 }, (_, j) =>
    box(ride, j % 2 ? gold : white, 0, 0, 0, 0.018, 0.016, 0.116),
  )
  const waist = me ? jersey(stage, firstLegs) : undefined
  const arms = me
    ? [-1, 1].map((s) => ({
        s,
        palm: hand(firstArms, s, stage.skin),
        arm: forearm(firstArms, stage.skin, stage.shirt),
        elbow: new T.Vector3(),
      }))
    : []
  const sleeve = waist ? grabSleeve(stage, firstArms, waist.cloth) : undefined
  const target = new T.Vector3()
  let launch = -1000,
    last = -1000,
    clack = -1000,
    crash = -1000,
    previous = -1,
    heading = 0
  let boom = 5,
    eyeLevel = 0,
    previousView = false
  let xx = 0,
    zz = 0,
    altitude = 0
  function draw(f: Frame, p: Rider) {
    const t = max(0, f.time)
    const dt = cap((t - previous) * 0.001, 0, 0.12)
    const warp = previous < 0 || p.placed >= previous || Math.hypot(p.x - xx, p.z - zz) > 2.44 || previous > t
    const smooth = warp || dt === 0 ? 1 : 1 - Math.exp(-dt * 27)
    previous = t
    const extrapolate = cap((t - f.event.elapsed) * 0.001, 0, 0.074)
    const dist = p.speed * extrapolate
    xx += (p.x + sin(p.yaw) * dist - xx) * smooth
    zz += (p.z - cos(p.yaw) * dist - zz) * smooth
    altitude += (p.y + (p.air ? p.vy * extrapolate : 0) - altitude) * smooth
    heading = wrap(heading + wrap(p.yaw - heading) * smooth)
    ride.rotation.y = -heading
    ride.position.set(xx + center * sin(heading), 0, zz - center * cos(heading))
    const ground = groundAt(xx, zz)
    const since = t - p.land
    const air = p.air ? cap(min((t - p.takeoff) / 185, (altitude - ground.h) * 2.1 + 0.32)) : 0
    const motion = skateMotion(p, t)
    const { impact: thud, before, grab, push, pump, slide: hold, tip, stance, lift: stunt } = motion
    const bail = p.stun > t ? sin(pi * cap((p.stun - t) / 950)) : 0
    const grinding = p.grind >= 0
    const rail = grinding ? surfaces[p.grind] : undefined
    const surface = rail ?? ground.part
    const d = rail ? cap(forward(rail, xx, zz), rail.start, rail.end) : ground.d
    const slope = surface ? grade(surface, d) : 0
    const along = surface ? direction(surface) - heading : 0
    const bedTilt = Math.atan(slope * cos(along))
    const bedCross = Math.atan(slope * sin(along) * cos(bedTilt))
    const tilt = p.air ? p.pitch : bedTilt
    const cross = p.air ? 0 : bedCross
    const lean = -0.084 * p.lean - 0.148 * p.balance
    deckRoot.rotation.set(
      tilt * cos(stance) - (cross + lean) * sin(stance) + (motion.pitch + tip) * p.stance,
      stance,
      (cross + lean) * cos(stance) + tilt * sin(stance),
      'YXZ',
    )
    let y: number
    if (p.air) y = max(altitude, coping(ground, 0.17)) + 0.112
    else if (rail?.kind === 'rail') {
      // Bars support a truck, the underside of the deck, or a raised end.
      // The pivot follows the pose even when the rider is in switch stance.
      const end = slideEnd(p.style)
      if (end) target.set(0, 0.011, -end * p.stance * 0.408)
      else if (p.style === 'Boardslide') target.set(0, -0.037, 0)
      else target.set(0, -0.074, Math.sign(tip) * p.stance * 0.241)
      target.applyQuaternion(deckRoot.quaternion)
      y = rail.h(d) - target.y - target.z * Math.tan(tilt)
    } else {
      const floor = rail ? { part: rail, d, h: rail.h(d) } : ground
      y = wheelHeight(floor, along, deckRoot.quaternion, target)
    }
    for (const [j, spark] of sparks.entries()) {
      spark.visible = grinding && !f.reduced
      if (!spark.visible) continue
      const u = (t / 378 + j * 0.618) % 1
      spark.position.set(
        sin(9.17 * j) * (0.11 + u * 0.32),
        y - 0.042 + 0.191 * sin(pi * u) - 0.158 * u,
        center + u * 1.48,
      )
      spark.rotation.set(0.32 * sin(j * 0.72), sin(j * 0.44) * 0.32, 0)
    }
    deckRoot.position.set(0, y, center)
    board.position.set(bail * 0.63, 0, 0.31 * bail)
    board.rotation.set(0, motion.spin + bail * 2.45, motion.roll + 0.54 * bail, 'YXZ')
    shadow.visible = abs(slope) < 0.95 && !grinding
    shadow.position.y = ground.h + 0.049
    shadow.rotation.set(bedTilt, 0, bedCross, 'YXZ')
    shadow.rotateX(-pi / 2)
    shadow.rotateZ(board.rotation.y + stance)
    const first = me && (f.firstPerson || !contact)
    firstLegs.visible = !!first
    firstArms.visible = !!first
    if (rig) rig.root.visible = !first
    const l = motion.left,
      r = motion.right
    left.set(l.x, l.y, l.z, l.yaw, l.toe)
    right.set(r.x, r.y, r.z, r.yaw, r.toe)
    const back = p.grab === 'Indy' || p.grab === 'Tailgrab'
    const handSide = back === p.stance > 0 ? 'R' : 'L'
    const end = p.grab === 'Tailgrab' ? 1 : p.grab === 'Nosegrab' ? -1 : 0
    grasp.set(p.grab === 'Melon' ? -0.129 : end ? 0.035 : 0.129, end ? 0.071 : 0.018, end * 0.456 * p.stance)
    if (rig && contact && rig.reset(t * 0.001)) {
      const b = rig.joints
      rig.root.rotation.set(0, pi * 0.5, -1.1 * bail, 'YXZ')
      const turn = p.lean * 0.88 + sin(t * 0.002) * 0.11
      const bend =
        0.112 +
        0.435 * before +
        0.29 * stunt +
        0.405 * thud +
        0.55 * bail +
        0.88 * grab +
        0.064 * air +
        0.13 * push +
        0.21 * pump +
        0.09 * hold
      b.spine01.rotation.x = 0.094 + 0.232 * before + 1.185 * grab + 0.164 * push
      b.chest.rotation.set(
        0.13 + 0.156 * stunt + 0.27 * bail + 0.6 * grab + 0.1 * thud,
        (0.541 * p.stance + 0.182 * turn + motion.twist + push * 0.294) * (1 - grab),
        0.135 * turn - 0.22 * tilt - 0.184 * p.balance,
      )
      b.head.rotation.set(
        0.108 + stunt * 0.19 - 0.906 * grab,
        (0.875 * p.stance - 0.21 * hold + 0.25 * turn) * (1 - grab),
        0.12 * bail,
      )
      for (const [side, s] of [
        ['L', 1],
        ['R', -1],
      ] as const) {
        b['upper_arm' + side].rotation.set(
          -0.27 + s * 0.29 * air + s * 0.47 * push * p.stance - s * motion.twist,
          s * 0.29,
          s * (0.769 + 0.68 * air + 0.27 * hold + 0.27 * s * (turn + p.balance) + 0.67 * bail),
        )
        b['forearm' + side].rotation.set(-0.39 - stunt * 0.42, 0, s * 0.147)
      }
      const weight = p.stance * (push * 0.563 - tip * 0.96 - grab * end * 0.76)
      contact.plant(left, right, bend, weight, p.grab === 'Melon' ? grab * 0.133 : 0)
      contact.grip(handSide, grasp.x, grasp.y, grasp.z, grab)
    }
    if (!me) return
    if (first)
      for (const [j, place] of feet.entries())
        place(j ? right : left, deckRoot, stunt, y, contact ? rig : undefined)

    const { w, h } = f,
      blend = cap((1.618 - w / h) * 0.8)
    const bob = f.reduced ? 0 : sin(t * 0.007) * 0.005 + sin(t * 0.021) * 0.004 - 0.036 * push
    const roll = f.reduced ? 0 : 0.033 * p.lean + 0.15 * bail + 0.044 * p.balance
    const ahead = groundAt(xx + sin(heading) * 3.9, zz - cos(heading) * 3.9)
    const uphill = cap((ahead.h - altitude) * 0.137, -0.25, 0.26)
    const fov = (first ? 89 + 17 * blend : 63 + 10 * blend) + (f.reduced ? 0 : cap(p.speed - 7, 0, 6) * 0.81)
    if (first) {
      const glance =
        0.434 +
        (f.reduced ? 0.31 : 0.515) * air -
        uphill * 0.61 * (1 - air * 0.82) +
        (f.reduced ? 0 : 0.07 * grab)
      const eye =
        1.471 +
        max(altitude, y - 0.13) +
        bob -
        0.147 * before -
        0.119 * thud +
        0.033 * air -
        0.46 * bail -
        0.082 * pump -
        0.197 * grab
      const shoulder = (0.231 - 0.038 * air) * cos(stance) - 0.035 * p.lean
      const rear = 0.243 + 0.065 * air + 0.073 * sin(stance)
      const sight = Math.atan2(eye - y, rear) - Math.atan(0.735 * Math.tan((pi * fov) / 360))
      const dip = max(glance, sight - 0.22 * (1 - max(before, air)))
      stage.cam.position.set(shoulder, eye, center + rear)
      stage.cam.rotation.set(-dip, shoulder * (0.38 + 0.316 * air) - p.lean * 0.052, roll)
    } else {
      // Keep the whole sight line above the transition. Testing the
      // camera end alone lets the near coping hide the board on re-entry.
      const reach = 4.28 + blend * 0.38
      const side = ((-0.517 + 0.281 * p.lean - (f.reduced ? 0 : 0.319 * before)) * (1 - 0.51 * blend)) / reach
      const sideways = cos(heading) * side - sin(heading)
      const behind = sin(heading) * side + cos(heading)
      let free = reach,
        pitchFloor = 0
      for (let n = 1; n <= 42; n++) {
        const u = (reach * n) / 42,
          x = xx + u * sideways,
          z = zz + u * behind
        if (hitWall(x, z, 0.137)) {
          free = max(0.063, u - reach / 42 - 0.058)
          break
        }
        const floor = coping(groundAt(x, z), 0.212)
        pitchFloor = max(pitchFloor, (floor + 0.069 - y) / u + min(0.092, 0.167 / u))
      }
      // Pull in when the wall is steep and release the boom gradually.
      free = min(free, 4.12 / max(pitchFloor, 0.01))
      const follow = warp || dt === 0 || previousView ? 1 : 1 - Math.exp(-dt * 6.2)
      const back = (boom = min(free, boom + (free - boom) * follow))
      const offset = back * side
      const needed = max(altitude + 2.31 + 0.94 * cap(1 - back / 3), y + pitchFloor * back + 0.143)
      const lift = (eyeLevel = max(needed, eyeLevel + (needed - eyeLevel) * follow))
      stage.cam.position.set(offset, lift + bob, center + back)
      const dip = Math.atan2(lift - (y + 0.835), Math.hypot(offset, back))
      stage.cam.rotation.set(
        -dip + (0.049 + uphill * 0.31) * cap(back / 2.8),
        Math.atan2(offset, back) * 0.84 - p.lean * 0.055,
        roll * 0.34,
      )
    }
    previousView = !!first
    stage.projection(f, fov)
    if (first) waist?.dress(contact ? rig : undefined, p.stance)
    const hh = Math.tan((pi * fov) / 360),
      hw = (hh * w) / h
    if (first)
      for (const { s, palm, arm, elbow } of arms) {
        const near = grab * (s > 0 === (handSide === 'R') ? 1 : 0)
        const far = cap(0.442 / min(1, hw), 0.36, 0.646)
        palm.scale.setScalar(0.807)
        palm.position.set(
          s * (0.819 - 0.372 * near) * hw * far,
          (-0.165 + air * 0.392 + 0.054 * before - near * 0.42 + s * p.balance * 0.23) * far * hh,
          -far,
        )
        if (near) {
          stage.cam.worldToLocal(deckRoot.localToWorld(target.copy(grasp)))
          target.y += 0.086
          palm.position.lerp(target, near)
        }
        palm.rotation.set(-0.627 - 0.238 * air - 1.94 * near, s * 0.418, s * 0.54)
        elbow.set(s * 0.936 * hw * far, -0.696 * hh * far, -0.235)
        if (s > 0 === (handSide === 'R')) {
          if (near && contact && rig) {
            stage.cam.worldToLocal(rig.joints['forearm' + handSide].getWorldPosition(target))
            elbow.lerp(target, near)
          } else if (near) {
            elbow.sub(palm.position).clampLength(0, 0.4).add(palm.position)
          }
          sleeve?.(s, elbow, near)
        }
        arm(elbow, palm.position, 0.81)
      }
    if (p.began > 0 && p.began !== launch) {
      launch = p.began
      if (t - launch < 264) cue('pop')
    }
    if (p.land >= 0 && p.land !== last) {
      last = p.land
      if (since < 300) cue('wheels')
    }
    if (p.stun > t && p.stun !== crash) {
      crash = p.stun
      cue('bail')
    }
    if (grinding && t - clack > 240) {
      clack = t
      cue('grind')
    }
  }
  return { ride, draw, dispose: () => rig?.dispose() }
}
export function parkScene(f: Frame) {
  const stage = new Arena(f, f.me >= 0 ? f.me : Number(Object.keys(f.event.data.riders)[0] || 0))
  buildPark(stage, f.low)
  let estimate: ReturnType<typeof landingGuide>,
    calc = -100
  const cursor = new T.Vector3()
  function preview(f: Frame, p: Rider) {
    if (!p.load || p.air || p.speed < 1 || p.stun > f.time) {
      estimate = undefined
      return
    }
    if (!estimate || f.time - calc >= 63 || f.time < calc) {
      calc = f.time
      estimate = landingGuide(p, f.time)
    }
    if (!estimate) return
    const c = f.ctx,
      pixel = (pos: { x: number; y: number; z: number }) => {
        if (!pos) return
        const v = cursor.set(pos.x, pos.y + 0.119, pos.z).project(stage.cam)
        if (v.z >= 1 || v.z <= 0) return
        return { x: f.w * (1 + v.x) * 0.5, y: f.h * (1 - v.y) * 0.5 }
      }
    c.save()
    const dot = (o: { x: number; y: number; z: number }, radius: number) => {
      const pt = pixel(o)
      if (!pt) return
      c.beginPath()
      c.arc(pt.x, pt.y, radius, 0, Math.PI * 2)
      c.strokeStyle = '#061426bf'
      c.lineWidth = 2
      c.stroke()
      c.fill()
    }
    c.fillStyle = '#fff9e9d0'
    for (const node of estimate.path.slice(2, -1)) dot(node, 2.28)
    const center = pixel(estimate)
    if (center) {
      const { x, y } = center
      const tint = estimate.blocked ? '#ff826b' : estimate.rail || estimate.clear ? '#54ffcb' : '#ffd354'
      c.beginPath()
      c.ellipse(x, y, 16, 6, 0, 0, tau)
      c.strokeStyle = '#081a2fe6'
      c.lineWidth = 6
      c.stroke()
      c.strokeStyle = tint
      c.lineWidth = 3.5
      c.stroke()
      if (estimate.rail) {
        const labelX = cap(x + (x < f.w / 2 ? -1 : 1) * (f.firstPerson ? 33 : 91), 49, f.w - 49)
        const labelY = cap(y - 35, 83, f.h - 44)
        c.beginPath()
        c.moveTo(x, y - 7)
        c.lineTo(labelX, labelY)
        c.lineWidth = 1.6
        c.stroke()
        c.beginPath()
        c.roundRect(labelX - 42, labelY - 10, 84, 20, 7)
        c.fillStyle = '#081a2fe8'
        c.fill()
        c.font = '900 12px "Nunito Sans",sans-serif'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillStyle = tint
        c.fillText(estimate.rail, labelX, labelY, 76)
      }
    }
    c.restore()
  }
  const all = Object.keys(f.event.data.riders)
    .map(Number)
    .map((i) => ({ i, ...skateRider(stage, f, i) }))
  return {
    draw(f: Frame) {
      const { riders } = f.event.data
      const me = riders[stage.index]
      if (!me) return
      for (const other of all) {
        const p = riders[other.i]
        const distance = p ? Math.hypot(p.x - me.x, p.z - me.z) : 1e4
        other.ride.visible = other.i === stage.index || (distance > 0.56 && distance < (f.low ? 43 : 84))
        if (other.ride.visible) other.draw(f, p)
      }
      stage.render(f)
      preview(f, me)
      for (const a of all) {
        if (a.i === stage.index || !a.ride.visible) continue
        const p = riders[a.i],
          q = stage.project(a.ride, f, p.y + 2.22, center)
        if (q.z < 0 || q.z >= 1 || q.y < 92 || q.y > f.h - 108) continue
        const c = f.ctx
        c.fillStyle = '#071d31db'
        c.beginPath()
        c.roundRect(q.x - 35, q.y - 10, 70, 20, 7)
        c.fill()
        c.font = 'bold 13px "Nunito Sans",sans-serif'
        c.fillStyle = colors[a.i]
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillText(names[a.i], q.x, q.y, 65)
      }
      return estimate
    },
    dispose() {
      for (const a of all) a.dispose()
      stage.dispose()
    },
  }
}
