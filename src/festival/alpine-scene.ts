import { snowPose } from './freestyle'
import * as T from 'three'
import { tension, type Rider } from '../../shared/festival/alpine'
import { recovery } from '../../shared/festival/alpine-water'
import { crossWind, deployment, standUp } from '../../shared/festival/alpine-flight'
import {
  altitude,
  bend,
  clamp,
  curve,
  flight,
  fork,
  heading,
  lipHeight,
  powder,
  runAt,
  sample,
  snow,
  surface,
  foamLine,
  curlAt,
  towDistance,
  towLead,
  wakeRidge,
  water,
  type Run,
} from '../../shared/festival/alpine-course'
import { ModelKit } from './kit'
import { Landscape, track } from './alpine-land'
import { Course } from './alpine-course'
import { Tracks } from './alpine-tracks'
import { Athlete, Equipment, type MountainFrame } from './alpine-rider'

const { sin, cos, abs, atan, PI, max, min } = Math
export interface Projected {
  x: number
  y: number
  on: boolean
}
export interface FrameGuide {
  me: Rider
  target: Projected
  option?: Projected
  rider?: { top: Projected; deck: Projected }
  tags: { i: number; point: Projected }[]
  lift: boolean
}

class Drift {
  private spray: T.InstancedMesh
  private pin = new T.Object3D()
  constructor(
    kit: ModelKit,
    scene: T.Scene,
    private r: Run,
    low: boolean,
  ) {
    const count = low ? 80 : 184
    const geo = kit.keep(new T.IcosahedronGeometry(1, 0))
    const mat = kit.keep(
      new T.MeshBasicMaterial({
        color: water(r) ? 0xdfffff : 0xffffff,
        transparent: true,
        opacity: flight(r) ? 0.42 : 0.75,
        depthWrite: false,
      }),
    )
    this.spray = kit.keep(new T.InstancedMesh(geo, mat, count))
    this.spray.frustumCulled = false
    this.spray.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(this.spray)
  }
  draw(p: Rider, t: number, quiet: boolean, seed: number, eye: T.Vector3) {
    const r = this.r,
      mesh = this.spray,
      g = this.pin
    if (!(mesh.visible = !quiet && p.s > 0.2 && !p.finish)) return
    const hit = t - p.hit * 0.001
    const impact = hit >= 0 && hit < 0.57
    const waterRun = water(r)
    const lead = r.stop === 54 ? towLead(r, p.s, p.x, p.y) : towDistance
    const spray = 1 - curve(p.y / 0.14)
    const cut = r.stop === 53 ? sin(PI * curve((t - p.move * 0.001) / 0.67)) : 0
    const splash = waterRun && p.landed !== undefined ? 1 - curve((t - p.landed * 0.001) / 0.61) : 0
    const wipe = waterRun ? recovery(p, t * 1000) : 0
    const depth = powder(r, p.s, p.x)
    const wind = flight(r) ? crossWind(r, seed, p.s, t * 1000) : 0
    for (let j = 0; j < mesh.count; j++) {
      const a = sample(r.stop, j),
        b = sample(r.stop, j + 203),
        c = sample(r.stop, j + 512)
      const breaking = r.stop === 53 && j % 3 === 0
      const rate = breaking ? 1 / (0.68 + 0.21 * b) : flight(r) ? 1.23 : 1.69
      const u = (t * rate + a) % 1
      const shape = sin(PI * u)
      const side = b > 0.5 ? 1 : -1
      const d = 0.017 + 0.078 * b
      if (flight(r)) {
        const s = p.s + 35 - u * 40
        g.position.set(bend(r, p.s) + p.x + side * (2 + 12 * c) + u * wind, altitude(r, p.s) + p.y + 13 * (b - 0.5), -s)
        g.scale.set(0.013, 0.013, (r.stop === 59 ? 0.883 : 0.36) * shape)
        g.rotation.set(-0.23, -heading(r, p.s) + wind * 0.062, 0, 'YXZ')
      } else if (breaking) {
        // Recycle each drop only after it has fallen behind the camera.
        // Its trajectory starts at the crest's position at launch.
        const s = 28 * (Math.floor((p.s + 20) / 28 - c) + c)
        const launch = t - u / rate
        const strength = curlAt(s, launch)
        const crest = foamLine(s, launch, strength)
        const curl = 0.113 + 0.887 * strength
        const x = crest + curl * (0.04 + u * (0.61 + b * 0.61))
        g.position.set(
          bend(r, s) + x,
          surface(r, s, crest, launch) + (1 - u) * (1.14 * curl + 4.905 * u / (rate * rate)),
          -s,
        )
        g.rotation.set(0, 0, u * 1.9 - 0.8)
        const fade = curve((p.s + 20 - s) / 3.5)
        // A first-person rider can pass right through the spray. Bound
        // its angular size to keep the next opening visible.
        const size = min(0.011 * g.position.distanceTo(eye), d * shape * (0.14 + 1.31 * curl) * fade)
        g.scale.set(0.43, 1, 0.52).multiplyScalar(size)
      } else if (r.stop === 54 && j % 4 === 0) {
        const trail = 2.89 + u * 5.27
        const s = p.s + lead - trail
        const x = side * (wakeRidge(trail) - 0.52 + c * 0.96)
        g.position.set(bend(r, s) + x, surface(r, s, x, t, trail) + shape * (0.17 + 0.65 * b), -s)
        g.rotation.set(0.7, 0, 0)
        g.scale.set(d * 0.633, d, d * 1.85).multiplyScalar(shape)
      } else if (waterRun) {
        const surf = r.stop === 53
        const tail = surf ? 0.68 : 0.12
        const age = u * (surf ? 0.46 : 0.279)
        const s = p.s - tail - age * p.speed
        const burst = 0.61 * cut + 0.85 * splash + (0.53 * abs(p.vx)) / r.steer + 1.32 * wipe
        const x = p.x - p.vx * age * 0.87 + side * ((surf ? 0.22 : 0.594) + u * (0.13 + 0.54 * c + burst))
        const y = surface(r, s, x, t, lead + p.s - s)
        g.position.set(bend(r, s) + x, y + shape * (0.047 + c * (0.16 + 0.61 * burst)), -s)
        g.rotation.set(0.49 - u, side * (0.31 + 0.69 * burst), 0)
        // A wipeout throws spray back towards the chase camera. Taper
        // those droplets as they pass the eye so they leave a clear view.
        const mist = 1 - curve((p.s - s - 1.58) / 1.87)
        g.scale.set(0.49, 0.62, 1.48 + 0.43 * burst)
          .multiplyScalar(spray * mist * d * shape * (0.72 + 0.37 * burst))
      } else if (snow(r) && j % 4 === 0) {
        g.position.set(
          bend(r, p.s) + p.x + 13 * side * c,
          altitude(r, p.s) + 2.8 + 6 * b - 4 * u,
          -p.s - 33 * a + u * 11,
        )
        g.scale.setScalar(0.029 * shape)
      } else {
        const s = p.s - 4 * u
        const offset = side * (0.34 + u * (0.73 + 1.43 * b + depth * 0.68)) - p.vx * u * 0.22
        const y = shape * (0.21 + c * (0.427 + abs(p.vx) * 0.078 + depth * 0.92) + (impact ? 1.874 : 0))
        const x = p.x + offset
        g.position.set(bend(r, s) + x, surface(r, s, x, t) + 0.19 + y, -s)
        g.rotation.set(0.262, 0, -side * u)
        g.scale.setScalar(shape * d * (0.76 + depth * 0.46) * (p.y > 0.43 ? 0 : 1))
        g.scale.y *= 1.61
      }
      mesh.setMatrixAt(j, g.matrix.compose(g.position, g.quaternion, g.scale))
    }
    mesh.instanceMatrix.needsUpdate = true
  }
}

export class AlpineScene {
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(64, 1, 0.032, 740)
  private r: Run
  private kit = new ModelKit()
  private land: Landscape
  private course: Course
  private riders: (Athlete | null)[]
  private gloves: Equipment
  private trail: Drift
  private tracks?: Tracks
  private projection = new T.Vector3()
  private handle = new T.Vector3()
  private eye = new T.Vector3()
  private pitch = 0
  private yaw = 0
  private last = -1e6
  private view = false
  private target = -1
  constructor(f: MountainFrame, focus: number) {
    const d = f.event.data
    const r = (this.r = runAt(d.stop))
    this.land = new Landscape(this.kit, this.scene, r, d.seed, f.low)
    this.course = new Course(this.kit, this.scene, r, d.seed)
    this.riders = d.crew.map((p, i) => (p ? new Athlete(this.kit, this.scene, r, f, i, i === focus) : null))
    this.gloves = new Equipment(this.kit, r, focus, f.s?.players?.[focus]?.style)
    this.trail = new Drift(this.kit, this.scene, r, f.low)
    if (snow(r)) this.tracks = new Tracks(this.kit, this.scene, r)
  }
  private project(f: MountainFrame, point: T.Vector3): Projected {
    const n = this.projection.copy(point).project(this.camera)
    return { x: (n.x * 0.5 + 0.5) * f.w, y: (0.5 - n.y * 0.5) * f.h, on: n.z < 1 && n.z > -1 }
  }
  private motion(
    f: MountainFrame,
    p: Rider,
    index: number,
    first: boolean,
    lift?: { s: number; disembark: number },
  ) {
    const camera = this.camera,
      r = this.r,
      t = f.time * 0.001
    const delta = t - this.last
    const snap = delta < 0 || delta > 0.22 || this.target !== index || this.view !== first
    this.last = t
    this.target = index
    this.view = first
    const s = p.s,
      x = p.x
    const fly = flight(r)
    const aspect = (camera.aspect = f.w / f.h)
    const gain = f.reduced ? 0 : clamp(p.speed / r.pace - 0.85, 0, 0.51)
    camera.fov = (first ? 68 : 59) + max(0, 1.18 - aspect) * 22 + gain * 5
    camera.updateProjectionMatrix()
    const active = t * 1000 >= r.start
    const lean = clamp(p.vx / r.steer)
    const winding = heading(r, s)
    const lead = fly ? (r.stop === 59 ? 31 : 18) : water(r) ? 12 : 17
    const pitch = (altitude(r, s + lead) - altitude(r, s)) / lead
    const turn = -atan((bend(r, s + lead) - bend(r, s)) / lead)
    const size = r.stop === 57 ? 1.264 : fly ? 0.34 : r.stop === 55 ? 1.309 : 1.415
    const waterView = water(r)
    const extra = clamp((aspect - 0.74) * 0.95, 0, 1)
    const rear = waterView
      ? 4.02 + extra * 0.54
      : fly
        ? r.stop === 58
          ? 7.15
          : 4.81
        : r.stop === 57
          ? 3.61
          : 3.74
    const rise = fly ? (r.stop === 58 ? 2.234 : 1.65) : waterView ? 2.186 + 0.16 * extra : 2.961
    const ground = surface(r, s, x, t)
    const bob = f.reduced ? 0 : (sin(11 * t) + 0.3 * sin(t * 23)) * (water(r) ? 0.016 : 0.009)
    let desiredYaw = turn - (first ? 0.085 : 0.102) * lean
    if (first && r.stop === 57) desiredYaw = T.MathUtils.lerp(desiredYaw, -winding - lean * 0.129, 0.411)
    let desiredPitch =
      atan(pitch) -
      (first
        ? fly
          ? 0.045
          : water(r)
            ? r.stop === 54 ? 0.312 : 0.251
            : 0.274
        : fly
          ? 0.134
          : waterView
            ? 0.192 + 0.026 * extra
            : 0.201)
    if (fly) desiredPitch += clamp(p.vy * 0.021, -0.19, 0.19)
    let roll = -lean * (first ? 0.071 : 0.044)
    const eye = this.eye
    if (first) {
      eye.set(bend(r, s) + x + lean * 0.116, ground + p.y + size + bob, -s + 0.286)
      if (r.stop === 58) eye.y += 0.766 + 0.481 * standUp(r, p)
      if (r.stop === 59) eye.y += 1.247 * deployment(r, p)
      if (r.stop === 53) eye.x += 0.226 * curve((-x - 2) / 2)
      if (waterView) {
        // Sit back against the tow. Leave both boots in the lower field
        // of view as a reference for the board's angle on touchdown.
        if (r.stop === 54) {
          eye.z += 0.736
          eye.y -= 0.198
        }
        eye.y -= 0.082 * tension(p, f.time)
        if (!f.reduced) eye.y -= 0.22 * recovery(p, f.time)
      }
    } else {
      const y = max(ground + rise, surface(r, s - rear, x, t) + (fly ? 1.21 : 1.832))
      // Stay beside the shoulder. Lean gradually away from the curl
      // rather than snapping across the rider at the top of a turn.
      const adj =
        r.stop === 53 ? -0.79 + 1.96 * curve((1.24 - x) / 5.1) : r.stop === 54 ? 0.395 * clamp(x / 2.8) : 0
      const chase = T.MathUtils.lerp(-winding, desiredYaw, r.stop === 57 ? 0.91 : 0.621)
      eye.set(bend(r, s) + x + sin(chase) * rear + adj, y + p.y * 0.744 + bob, -s + cos(chase) * rear)
      if (waterView) {
        desiredYaw += atan(adj / rear) * 0.84
        if (r.stop === 54) desiredYaw += clamp(x / 17) * max(0, 1 - aspect) * 0.36
        const lx = eye.x - bend(r, -eye.z)
        eye.y = max(eye.y, surface(r, -eye.z, lx, t) + 1.39)
      }
      if (p.set && !f.reduced && !p.set.slide && !p.set.slipped) {
        const u = clamp((f.time - p.jump) / max(1, p.set.end - p.jump), 0, 1)
        const pan = sin(PI * u) ** 2 * (r.stop === 55 ? 0.54 : -0.72) * min(1, aspect + 0.19)
        eye.x += pan
        desiredYaw += atan(pan / rear) * 0.84
      }
      if (fly) {
        // A sudden drop followed by level flight puts the camera far
        // above a diver if the old section of track determines its height.
        // Use the forward slope and keep the body in the lower third.
        const back = r.stop === 58 ? 9.42 : 5.31
        const offset = (r.stop === 58 ? 2.285 : 1.756) - min(0, pitch) * back * 0.83
        eye.set(bend(r, s) + x + sin(desiredYaw) * back, ground + p.y + offset, -s + cos(desiredYaw) * back)
        desiredPitch = -atan((offset - 0.41) / back) + (r.stop === 58 ? 0.206 : 0.135)
      }
    }
    if (lift) {
      const q = lift.disembark
      const a = 1 - curve((f.time + 4600) / 4670)
      const car = new T.Vector3(bend(r, lift.s), altitude(r, lift.s) + 1.429 + 1.53 * a, -lift.s + 0.356)
      eye.lerpVectors(car, eye.clone(), q)
      desiredPitch = T.MathUtils.lerp(-0.212, desiredPitch, q)
      desiredYaw = T.MathUtils.lerp(-heading(r, lift.s), desiredYaw, q)
      roll = a * 0.032 * sin(t * 2)
    } else if (fly && !active) {
      // Step off the actual ledge into the first glide.
      const a = curve((f.time + 636) / (r.start + 636))
      eye.y += 1.11 * (1 - a)
      desiredPitch -= 0.108 * (1 - a)
    }
    const impact = clamp((f.time - p.hit) / 372, 0, 1)
    if (!f.reduced) eye.y += 0.093 * sin(impact * PI * 2) * (1 - impact)
    if (first && !f.reduced && p.set) {
      const trick = snowPose(r, p, f.time, true, false)
      roll += trick.bank * 0.31 + Math.sin(trick.yaw) * 0.082
      desiredPitch -= trick.tilt * 0.139
    }
    if (f.reduced) roll = 0
    if (first && r.stop === 59 && !f.reduced) roll += 0.234 * sin(2 * PI * curve((f.time - p.move) / 796))
    const ease = snap ? 1 : 1 - Math.exp(-delta * (water(r) ? 14 : 20))
    // Snap the longitudinal coordinate to the clock, damp lateral changes
    // and roll so the shoreline and horizon stay readable during a carve.
    camera.position.lerp(eye, snap ? 1 : 1 - Math.exp(-delta * (first ? 40 : 24)))
    camera.position.z = eye.z
    this.yaw = T.MathUtils.lerp(this.yaw, desiredYaw, ease)
    this.pitch = T.MathUtils.lerp(this.pitch, desiredPitch, ease)
    camera.rotation.set(this.pitch, this.yaw, roll, 'YXZ')
    camera.updateMatrixWorld()
  }
  draw(f: MountainFrame, index: number, first: boolean): FrameGuide {
    const r = this.r,
      d = f.event.data,
      t = f.time * 0.001
    const ahead = f.time < r.start ? 0 : clamp((f.time - f.event.elapsed) * 0.001, 0, 0.094)
    const states = d.crew.map((p) => {
      if (!p || p.finish || !ahead) return p
      return {
        ...p,
        s: min(r.length, p.s + ahead * p.speed),
        x: clamp(p.x + ahead * p.vx, -r.edge, r.edge),
        y: flight(r) ? p.y + ahead * p.vy : max(0, p.y + ahead * p.vy),
      }
    })
    const p = states[index]!
    const riding = snow(r) && f.time < r.start
    const tags: { i: number; point: Projected }[] = []
    for (let i = 0; i < states.length; i++) {
      const a = states[i],
        actor = this.riders[i]
      if (!actor) continue
      if (!a) {
        actor.hide()
        continue
      }
      const crowded =
        i !== index && (Math.hypot(a.s - p.s, a.x - p.x) < (r.stop === 57 ? 0.716 : 1.85) ||
          a.s < p.s - (r.stop === 57 ? 1.64 : 3.5) || a.s > p.s + 95)
      actor.draw(a, f.time, first && i === index, !crowded && !riding, f.reduced)
    }
    const handle = this.handle
    const lift = this.course.liftAt(f.time)
    this.motion(f, p, index, first, riding ? lift : undefined)
    if (first && r.stop === 54) this.riders[index]?.fitKnees(this.camera)
    if (first && !riding) this.gloves.pose(f, p, this.camera, handle)
    else handle.copy(this.riders[index]!.hand)
    this.course.draw(p.s, t, handle, p.x, p.y)
    this.land.draw(this.camera, p.s, t, p)
    this.trail.draw(p, t, riding || f.reduced, d.seed, this.camera.position)
    this.tracks?.draw(p, index, first || riding)
    f.gl.render(this.scene, this.camera)
    if (first && !riding) this.gloves.draw(f)
    const m = p.next < r.count ? this.course.markers[p.next] : { s: r.length, x: 0, y: 0, radius: 7 }
    const target = this.project(
      f,
      track(
        r,
        m.s,
        m.x,
        m.y +
          ('feature' in m && m.feature
            ? lipHeight(m.feature) + 0.97
            : flight(r)
              ? 0.02
              : r.stop === 57
                ? 0.31
                : 1.06),
        t,
      ),
    )
    for (let i = 0; i < states.length; i++) {
      const actor = this.riders[i]
      if (actor?.root.visible && i !== index) tags.push({ i, point: this.project(f, actor.tag) })
    }
    const extra = fork(r, d.seed, p.next, m)
    const option = extra && this.project(f, track(r, extra.s, extra.x, lipHeight(extra.feature) + 0.97, t))
    const actor = this.riders[index]
    const rider = actor && !first && water(r)
      ? { top: this.project(f, actor.tag), deck: this.project(f, actor.root.position) }
      : undefined
    return { me: p, target, tags, lift: riding, option, rider }
  }
  dispose() {
    for (const a of this.riders) a?.dispose()
    this.kit.dispose()
  }
}
