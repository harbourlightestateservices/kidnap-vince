import * as T from 'three'
import { box, ball, tube, group, shade } from '../art'
import type { ViewFrame } from './view'
import { cap, groundAt, hitWall, wrap } from '../../shared/festival/park-layout'
import { holdPower, trickLength, landingGuide, type Rider } from '../../shared/festival/skater'
import { moves } from '../../shared/festival/flick'
import type { ParkState } from '../../shared/festival/skate'
import { colors, names } from '../../shared/data'
import {
  Arena,
  pack,
  ease,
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
type Frame = ViewFrame<ParkState>
const { sin, cos, min, max, abs } = Math
const center = -0.671
function deck(parent: T.Object3D) {
  const root = group(parent)
  box(root, 0xba6b34, 0, 0, 0, 0.266, 0.036, 0.709, 1)
  box(root, ink, 0, 0.017, 0, 0.261, 0.011, 0.696)
  box(root, 0xa83a4b, 0, -0.023, 0, 0.256, 0.01, 0.692)
  for (const s of [-1, 1]) {
    const tail = group(root, 0, 0.032, s * 0.408)
    tail.rotation.x = -s * 0.309
    tube(tail, 0x924026, 0, 0, 0, 0.131, 0.033)
    tube(tail, teal, 0, 0.019, 0, 0.128, 0.008)
    tube(tail, coral, 0, -0.018, 0, 0.128, 0.008)
    box(tail, white, 0, 0.026, 0, 0.185, 0.008, 0.023)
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
  return (x: number, y: number, z: number, angle: number, kick: number, base: number) => {
    g.rotation.set(0, angle, side * kick * 0.402, 'YXZ')
    g.position.set(x, y, z)
    shin.position.set(-0.075, 0.217, 0).applyQuaternion(g.quaternion).add(g.position)
    thigh.position.set(side * (0.262 + 0.088 * kick), base + 0.462 + 0.242 * kick, side < 0 ? -0.506 : -0.159)
    to.subVectors(thigh.position, shin.position)
    shin.scale.y = to.length()
    shin.quaternion.setFromUnitVectors(up, to.normalize())
    to.set(side * 0.168, base + 0.884, 0.084).sub(thigh.position)
    thigh.scale.y = to.length()
    thigh.quaternion.setFromUnitVectors(up, to.normalize())
  }
}
function rider(stage: Arena, initial: Frame, i: number) {
  const me = i === stage.index
  const ride = group(stage.scene)
  const firstLegs = group(ride)
  const firstArms = group(stage.cam)
  if (me) ride.add(stage.cam)
  const deckRoot = group(ride, 0, 0, center)
  const cast = initial.actors?.[i]
  const rig = cast ? new PlayerRig(deckRoot, cast, i) : undefined
  const board = deck(ride),
    shadow = shade(ride, 0, center, 0.34, 0.591, 0.026)
  const feet = me ? [-1, 1].map((s) => shoe(stage, firstLegs, s)) : []
  const sparks = Array.from({ length: initial.low ? 6 : 12 }, (_, j) =>
    box(ride, j % 2 ? gold : white, 0, 0, 0, 0.018, 0.016, 0.116),
  )
  const arms = me
    ? [-1, 1].map((s) => ({
        s,
        palm: hand(firstArms, s, stage.skin),
        arm: forearm(firstArms, stage.skin, stage.shirt),
        elbow: new T.Vector3(),
      }))
    : []
  const target = new T.Vector3()
  let launch = -1000,
    last = -1000,
    clack = -1000,
    crash = -1000,
    previous = -1,
    heading = 0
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
    const swing = p.air && p.began >= 0 ? ease(t - p.began, 18, trickLength(p) - 23) : 0
    const stunt = sin(pi * swing),
      trick = moves[p.move]
    const bail = p.stun > t ? sin(pi * cap((p.stun - t) / 950)) : 0
    const thud = sin(pi * cap(since / 273)),
      before = p.load ? min(1, holdPower(p, t) + 0.23) : 0
    const grinding = p.grind >= 0
    const grab = p.air && p.grab ? ease(p.held, 0, 175) : 0
    const hold = p.manual || grinding ? ease(t - p.railAt, 0, 115) : 0
    const push =
      p.speed > 2.1 && p.speed < 10.1 && !before && !p.air && !grinding && !p.manual
        ? max(0, sin(t * 0.0067)) ** 2
        : 0
    const tip =
      p.style === 'Nosegrind' || p.style === 'Nose manual'
        ? -0.32
        : p.style === 'Manual' || p.style === '5-0 grind'
          ? 0.29
          : 0
    const tilt =
      p.pitch +
      hold * tip +
      stunt * (p.nose ? -0.29 : 0.29) +
      (grab && p.grab === 'Nosegrab' ? -0.19 : 0.1) * grab
    const stance = -p.spin + p.slide * hold + (p.stance < 0 ? pi : 0)
    const halfStep = stunt * (trick.roll ? 0.261 : trick.spin ? 0.149 : 0.028)
    const y = altitude + (grinding ? 0.082 : 0.133)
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
    board.position.set(bail * 0.63, y + 0.016 * air, center + 0.31 * bail)
    board.rotation.set(
      tilt,
      stance + trick.spin * pi * swing + bail * 2.45,
      tau * trick.roll * swing + 0.1 * p.balance + 0.54 * bail,
      'YXZ',
    )
    shadow.visible = abs(p.pitch) < 0.47 && !grinding
    shadow.position.y = ground.h + 0.049
    shadow.rotation.y = board.rotation.y
    const first = me && (f.firstPerson || !rig)
    firstLegs.visible = !!first
    firstArms.visible = !!first
    deckRoot.visible = !first
    if (!first && rig && rig.reset(t * 0.001)) {
      const b = rig.joints
      deckRoot.position.y = y + 0.027 + halfStep + 0.016 * air - 0.113 * bail
      deckRoot.rotation.set(tilt, stance, 0.13 * p.balance + 0.09 * p.lean - 0.91 * bail, 'YXZ')
      rig.root.rotation.y = pi * 0.5
      const turn = p.lean * 0.88 + sin(t * 0.002) * 0.11
      const bend =
        0.358 + 0.46 * before + 0.387 * stunt + 0.36 * thud + 0.41 * bail + 0.495 * grab + 0.08 * air
      b.spine01.rotation.x = 0.086 + 0.225 * before + 0.23 * grab
      b.chest.rotation.set(
        0.13 + 0.215 * stunt + 0.29 * bail + 0.55 * grab,
        0.486 + 0.182 * turn,
        0.135 * turn - 0.22 * tilt,
      )
      b.head.rotation.set(0.108 + stunt * 0.249, 0.875 - 0.21 * hold + 0.25 * turn, 0.12 * bail)
      for (const [side, s] of [
        ['L', 1],
        ['R', -1],
      ] as const) {
        const foot = s === 1 ? push : 0
        const kick = s * (p.nose ? -1 : 1) * stunt
        const move = bend + kick * 0.139 - 0.129 * foot
        const wide = 0.152 + stunt * 0.068 + 0.12 * foot
        b['thigh' + side].rotation.set(-move + foot * 0.37, 0.02, s * wide)
        b['shin' + side].rotation.set(2 * move, 0, 0)
        b['foot' + side].rotation.set(-move, s * 0.28, -s * wide)
        b['upper_arm' + side].rotation.set(
          -0.27 + s * 0.29 * air + 0.31 * push,
          s * 0.29,
          s * (0.769 + 0.68 * air + 0.27 * hold + 0.27 * s * (turn + p.balance) + 0.67 * bail),
        )
        b['forearm' + side].rotation.set(-0.39 - stunt * 0.42, 0, s * 0.147)
      }
      rig.ground(0.091)
      if (grab > 0.05) {
        const right = p.grab === 'Indy' || p.grab === 'Tailgrab'
        target.set(
          right ? 0.105 : -0.105,
          0.02,
          p.grab === 'Nosegrab' ? -0.39 : p.grab === 'Tailgrab' ? 0.39 : 0,
        )
        rig.reach(right ? 'R' : 'L', deckRoot.localToWorld(target))
      }
    }
    if (!me) return
    if (first)
      for (const [j, place] of feet.entries()) {
        const s = j === 1 ? 1 : -1
        const lift = halfStep + (s === -1 ? 0.069 * stunt : 0)
        const spread = 0.226 + stunt * 0.082
        place(
          (j ? 0.038 : -0.018) + s * (spread * sin(stance) + 0.148 * stunt) + j * push * 0.225,
          y + 0.024 + lift - s * 0.211 * tilt - 0.113 * j * push,
          center + s * spread * cos(stance) + 0.212 * j * push,
          stance + (s === -1 ? 0.677 : 0.116),
          stunt,
          y,
        )
      }

    const { w, h } = f,
      blend = cap((1.618 - w / h) * 0.8)
    const bob = f.reduced ? 0 : sin(t * 0.007) * 0.005 + sin(t * 0.021) * 0.004 - 0.036 * push
    const roll = f.reduced ? 0 : 0.033 * p.lean + 0.15 * bail + 0.044 * p.balance
    const ahead = groundAt(xx + sin(heading) * 3.9, zz - cos(heading) * 3.9)
    const uphill = cap((ahead.h - altitude) * 0.137, -0.25, 0.26)
    const fov = (first ? 89 + 17 * blend : 63 + 10 * blend) + (f.reduced ? 0 : cap(p.speed - 7, 0, 6) * 0.81)
    if (first) {
      const dip = 0.406 + 0.066 * blend + (f.reduced ? 0.052 : 0.258) * air - uphill
      const eye = 1.226 + altitude + bob - 0.147 * before - 0.119 * thud + 0.052 * air - 0.46 * bail
      stage.cam.position.set(0, eye, 0.023)
      stage.cam.rotation.set(-dip, -p.lean * 0.052, roll)
    } else {
      let back = 4.32 + blend * 0.42,
        lift = altitude + 2.29
      const offset = blend > 0.49 ? 0 : -0.442 + p.lean * 0.32
      for (let u = 0.34; u <= back + 0.18; u += 0.255) {
        const side = (offset * u) / back,
          x = xx - u * sin(heading) + side * cos(heading),
          z = zz + u * cos(heading) + side * sin(heading)
        if (hitWall(x, z, 0.42)) {
          back = max(1.3, u - 0.45)
          lift = max(lift, altitude + 2.67)
          break
        }
        lift = max(lift, groundAt(x, z).h + 1.56)
      }
      stage.cam.position.set(offset, lift + bob, center + back)
      const dip = Math.atan2(lift - (altitude + 0.974), back)
      stage.cam.rotation.set(
        -dip + 0.05 + uphill * 0.38,
        Math.atan2(offset, back) * 0.77 - p.lean * 0.071,
        roll * 0.34,
      )
    }
    stage.projection(f, fov)
    const hh = Math.tan((pi * fov) / 360),
      hw = (hh * w) / h
    if (first)
      for (const { s, palm, arm, elbow } of arms) {
        const near = grab * (s > 0 ? 1 : 0.6)
        const far = cap(0.442 / min(1, hw), 0.36, 0.646)
        palm.scale.setScalar(0.807)
        palm.position.set(
          s * (0.819 - 0.372 * near) * hw * far,
          (-0.165 + air * 0.145 + 0.054 * before - near * 0.42 + s * p.balance * 0.23) * far * hh,
          -far,
        )
        palm.rotation.set(-0.627 - 0.238 * air, s * 0.418, s * 0.54)
        elbow.set(s * 0.936 * hw * far, -0.696 * hh * far, -0.235)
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
      const tint = estimate.rail ? '#54ffcb' : '#ffd354'
      c.beginPath()
      c.ellipse(x, y, 16, 6, 0, 0, tau)
      c.strokeStyle = '#081a2fe6'
      c.lineWidth = 6
      c.stroke()
      c.strokeStyle = tint
      c.lineWidth = 3.5
      c.stroke()
      if (estimate.rail) {
        c.beginPath()
        c.roundRect(x - 42, y - 32, 84, 20, 7)
        c.fillStyle = '#081a2fe8'
        c.fill()
        c.font = '900 12px "Nunito Sans",sans-serif'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillStyle = tint
        c.fillText(estimate.rail, x, y - 22, 76)
      }
    }
    c.restore()
  }
  const all = Object.keys(f.event.data.riders)
    .map(Number)
    .map((i) => ({ i, ...rider(stage, f, i) }))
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
    },
    dispose() {
      for (const a of all) a.dispose()
      stage.dispose()
    },
  }
}
