import * as T from 'three'
import { active } from '../../shared/data'
import {
  courseDistance, gust as gustAt, maxWaves, rollTime, tau, waveAt, type Wave,
} from '../../shared/festival/dive-course'
import { group } from '../art'
import { bake, cloud, coast, own, release, transport } from './dive-art'
import { canopy, Obstacle, speedStreaks } from './dive-hazards'
import { FlyingCast } from './dive-rig'
import { FlightHands } from './dive-hands'
import { landingStrip, landingConfetti, landingSalute } from './dive-landing'
import {
  courseAngle,
  flightPose,
  frameSize,
  pilotIndex,
  steerTo,
  type Box,
  type Flight,
  type Pix,
} from './dive-flight'
export { frameSize, type Box, type Flight, type Pix } from './dive-flight'

const { min, max, sin, cos, PI } = Math
const { smoothstep, clamp } = T.MathUtils
function light(g: T.Scene) {
  const sun = new T.DirectionalLight(0xffe3b1, 2.59)
  sun.position.set(-4, 7, 3)
  const rim = new T.DirectionalLight(0xb5e6ff, 2.118)
  rim.position.set(3, 2, -4)
  const front = new T.DirectionalLight(0xfff4de, 0.922)
  front.position.set(1, 0.5, 5)
  g.add(sun, rim, front, new T.HemisphereLight(0xf4fdff, 0x97b9e4, 1.677))
}
function firmament(scene: T.Scene) {
  const geo = new T.SphereGeometry(378, 48, 48)
  const pts = geo.getAttribute('position')
  const rgb = new Float32Array(pts.count * 3)
  const high = new T.Color(0x206dc3),
    mid = new T.Color(0x77cbed),
    haze = new T.Color(0xffedcd)
  const sea = new T.Color(0xa7d4e8)
  const shade = new T.Color()
  for (let i = 0; i < pts.count; i++) {
    const y = pts.getY(i) / 378
    shade
      .copy(sea)
      .lerp(haze, smoothstep(y, -0.121, 0.024))
      .lerp(mid, smoothstep(y, -0.012, 0.184))
      .lerp(high, smoothstep(y, 0.086, 0.518))
    shade.toArray(rgb, i * 3)
  }
  geo.setAttribute('color', new T.BufferAttribute(rgb, 3))
  const sky = own(
    new T.Mesh(
      geo,
      new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }),
    ),
  )
  sky.renderOrder = -2
  scene.add(sky)
  const layer = group(scene)
  for (let i = 0; i < 22; i++) {
    const a = (tau * i) / 22,
      r = 58 + 12 * sin(11 * i)
    const c = cloud(layer, sin(a) * r, 3 + 8 * sin(13 * i), cos(a) * r, 5.262 + 2.81 * cos(7 * i))
    c.scale.y = 0.632
    if (i % 2 === 0) {
      const low = cloud(
        layer,
        sin(a + 0.226) * r,
        -10 + 2 * sin(7 * i),
        cos(a + 0.226) * r,
        5.262 + 2.81 * cos(2 * i),
      )
      low.scale.set(1.28, 0.465, 1.28)
    }
  }
  bake(layer)
  const sun = own(
    new T.Mesh(new T.SphereGeometry(9.1, 28, 18), new T.MeshBasicMaterial({ color: 0xfff8d1, fog: false })),
  )
  sun.position.set(74, 42, -256)
  scene.add(sun)
  return { sky, layer }
}

export class FlightScene {
  readonly scene = new T.Scene()
  private visor = new T.Scene()
  readonly camera = new T.PerspectiveCamera(82, 1, 0.022, 475)
  private cast = group(this.scene)
  private plane = transport(this.scene)
  private sky = firmament(this.scene)
  private scenery = coast(this.scene)
  private confetti = landingConfetti(this.scene)
  private salute = landingSalute(this.scenery.root)
  private lane = group(this.scene)
  private track = group(this.lane)
  private air = speedStreaks(this.lane)
  private obstacles = new Map<number, Obstacle>()
  private parachute?: ReturnType<typeof canopy>
  private hands?: FlightHands
  private canopyBase = new T.Vector3(0, -0.341, -0.892)
  private lastWinner = -1
  private point = new T.Vector3()
  private seats: number[]
  private width = 0
  private height = 0
  private depth = 7
  private then = -1
  readonly rigs: FlyingCast[]
  readonly position = new T.Vector2()
  frame: Box
  actor = -1
  view = flightPose(0, -1, -1, false, 1)
  constructor(f: Flight) {
    this.frame = frameSize(f.w, f.h)
    this.actor = pilotIndex(f, -1)
    const order = [this.actor, ...f.s.players.flatMap((p, i) => (active(p) && i !== this.actor ? [i] : []))]
    this.seats = f.s.players.map((_, i) => max(0, order.indexOf(i)))
    this.rigs = f.s.players.map((_, i) => new FlyingCast(this.cast, f.actors?.[i], f.s, i))
    this.scene.fog = new T.Fog(0xa7d4e8, 71, 359)
    this.plane.root.rotation.y = PI
    this.lane.rotation.x = courseAngle
    landingStrip(this.scenery.root)
    light(this.scene)
    light(this.visor)
  }
  project(x: number, y: number, z: number): Pix | undefined {
    const p = this.point.set(x, y, z).project(this.camera)
    if (p.z > 1 || p.z < 0 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1) return
    return { x: (p.x + 1) * this.width * 0.5, y: (1 - p.y) * this.height * 0.5 }
  }
  // Radar taps are absolute. Taps through the visor aim a ray at the
  // oncoming gate, even as steering banks the camera.
  ground(x: number, y: number) {
    return steerTo(this.camera, this.frame, this.position, this.depth, x, y, this.point)
  }
  gatePoint(x: number, z: number) {
    const p = this.track.localToWorld(this.point.set(x, -this.depth, z))
    return this.project(p.x, p.y, p.z)
  }
  private course(f: Flight, wave: Wave | undefined) {
    if (wave && f.time >= wave.open - 140 && !this.obstacles.has(wave.index))
      this.obstacles.set(wave.index, new Obstacle(this.track, wave))
    for (const [id, m] of this.obstacles) {
      if (f.time > m.wave.at + 316 || f.event.data.winner >= 0) {
        m.dispose()
        this.obstacles.delete(id)
      } else m.move(f.time, f.reduced)
    }
    this.depth = wave ? max(0.23, -(this.obstacles.get(wave.index)?.root.position.y ?? -9)) : 9
  }
  render(f: Flight) {
    const {
      event: { data: d },
      time: t,
      gl,
      w,
      h,
      reduced,
    } = f
    this.width = w
    this.height = h
    this.frame = frameSize(w, h)
    const next = pilotIndex(f, this.actor)
    const snap = this.actor !== next || this.then < 0 || t < this.then || t - this.then > 290 || reduced
    this.actor = next
    const p = d.crew[next]
    const v = (this.view = flightPose(t, p.jump, d.won, reduced, w / h, d.flare))
    const lag = max(0, min(0.08, (t - f.event.elapsed) * 0.001))
    const blend = snap ? 1 : 1 - Math.exp(-0.036 * max(0, t - this.then))
    this.then = t
    this.position.x += (p.x + lag * p.vx - this.position.x) * blend
    this.position.y += (p.z + lag * p.vz - this.position.y) * blend
    const { x, y: z } = this.position
    this.track.position.set(-x, 0, -z)
    const gate = d.winner < 0 && d.wave < maxWaves ? waveAt(d.seed, d.wave) : undefined
    this.course(f, gate)
    if (!this.hands || this.hands.pilot !== next) {
      this.hands?.dispose()
      this.hands = new FlightHands(this.visor, f, next)
    }
    const roll = sin(PI * clamp((t - p.roll) / rollTime, 0, 1))
    const gust = reduced ? 0 : v.fly * (1 - v.open)
    const turn = clamp(p.vx * 0.151, -1, 1)
    const impact =
      p.hit > 0 && t > p.hit && !reduced ? sin(0.036 * (t - p.hit)) * (1 - smoothstep(t - p.hit, 0, 374)) : 0
    const bank =
      gust * (turn * 0.086 + roll * 0.266 * Math.sign(turn || 1) + 0.013 * sin(t * 0.00263) + 0.034 * impact)
    const look = v.look + gust * (0.0017 * p.vz + 0.004 * cos(t * 0.003) + 0.021 * impact)
    const cam = this.camera
    cam.aspect = w / h
    cam.fov = clamp(78 + max(0, 1.33 - w / h) * 34 + v.fly * 4, 77, 112) + gust * roll * 5
    cam.rotation.set(-look, 0, bank, 'YXZ')
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    this.hands.update(f, v, cam)
    for (const [i, rig] of this.rigs.entries()) {
      if (i === next || !active(f.s.players[i]) || v.age > 624) {
        rig.root.visible = false
        continue
      }
      rig.move(d.crew[i], this.seats[i], t, lag, 0, reduced, v, x, z)
    }
    this.plane.root.visible = v.exit < 2470 && d.winner < 0
    if (this.plane.root.visible) {
      this.plane.move(t, reduced)
      this.plane.root.position.set(0, v.cabinY, v.cabinZ)
    }
    if (d.winner !== this.lastWinner) {
      this.lastWinner = d.winner
      if (this.parachute) release(this.parachute.root)
      this.parachute = d.winner < 0 ? undefined : canopy(this.scene, this.rigs[next].color)
    }
    this.parachute?.show(this.canopyBase, v.age, reduced, this.hands.grips)
    const dist = courseDistance(d.winner >= 0 ? d.won : t) + v.age * 0.0037
    this.sky.layer.position.y = min(16, dist * 0.216) - 3 + v.open * 9
    this.sky.layer.rotation.y = reduced ? 0 : t * 0.000022
    this.scenery.update(reduced ? 0 : t, dist, v, x * v.fly, z * v.fly)
    this.confetti(v.age, reduced)
    this.salute(v.age, reduced)
    const cross = gate?.wind ? gustAt(gate, t) : 0
    this.air.update(dist, gust * (0.72 + 0.47 * roll), (gate?.wind?.x ?? 0) * cross, (gate?.wind?.z ?? 0) * cross)
    const auto = gl.autoClear
    try {
      gl.setViewport(0, 0, w, h)
      gl.autoClear = true
      gl.render(this.scene, cam)
      gl.autoClear = false
      gl.clearDepth()
      gl.render(this.visor, cam)
    } finally {
      gl.autoClear = auto
    }
    return gate
  }
  dispose() {
    this.air.dispose()
    for (const rig of this.rigs) rig.dispose()
    release(this.visor)
    release(this.scene)
    this.obstacles.clear()
  }
}
