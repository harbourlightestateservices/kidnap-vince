import * as T from 'three'
import { seatHeight, vehicleIndex } from '../shared/fleet'
import { ridgeZ, rise, slope } from '../shared/blocks'
import { jointHeight } from '../shared/road'
import { dentPanel, fitBody } from './road-body'
import { pool } from '../shared/footing'
import { angle, clamp, rideHandling, type World, type Body } from '../shared/sim'

// All vehicle effects live below the replayed transforms. Never feed
// deformation, graphical smoothing or camera recoil back into physics.
// Use one seat transform for every ride and its camera. Large corrections
// (rejoin, room change or a fresh spawn) must never sweep through buildings.
export function followTransform(root: T.Object3D, target: T.Vector3, heading: number, f: number) {
  const weight = root.position.distanceToSquared(target) > 64 ? 1 : f
  root.position.lerp(target, weight)
  root.rotation.y += angle(heading - root.rotation.y) * weight
  return weight
}

type Spring = { position: number; velocity: number }
function spring(a: Spring, goal: number, dt: number, damping: number) {
  // Analytic critically damped spring, independent of display frame time.
  const x = a.position - goal,
    q = a.velocity + x * damping,
    e = Math.exp(-damping * dt)
  a.position = goal + (x + q * dt) * e
  a.velocity = (a.velocity - q * damping * dt) * e
}
function loadState(v: Body) {
  return {
    speed: v.speed,
    slide: v.slide ?? 0,
    bumpAt: v.bumpAt,
    hitSide: 0,
    hitFront: 0,
    x: v.x,
    z: v.z,
    turn: 0,
    acc: 0,
    heave: { velocity: 0, position: 0 },
    pitch: { velocity: 0, position: 0 },
    lean: { velocity: 0, position: 0 },
  }
}
export function chassis(
  state: ReturnType<typeof loadState> | undefined,
  v: Body,
  id: number,
  ms: number,
  reduced: boolean,
  age: number,
) {
  const dt = clamp(ms * 0.001, 1 / 240, 0.105)
  if (!state || Math.abs(v.x - state.x) + Math.abs(v.z - state.z) > 6 || reduced) return loadState(v)
  const h = rideHandling[id],
    load = clamp(Math.abs(v.speed) / h.speed, 0, 1.25)
  const change = v.speed - state.speed
  // A renderer can see the same snapshot several times before one big
  // delta arrives. Filter first so a high frame rate doesn't erase it.
  state.acc = clamp(state.acc + (change / dt - state.acc) * (1 - Math.exp(-dt * 9)), -24, 17)
  state.turn += ((v.steering || 0) - state.turn) * (1 - Math.exp(-dt * 14))
  if (state.bumpAt !== v.bumpAt) {
    const lateral = (v.slide ?? 0) - state.slide
    const impulse = Math.max(1, Math.hypot(change, lateral))
    state.hitSide = v.impactX ?? lateral / impulse
    state.hitFront = v.impactZ !== undefined ? -v.impactZ : change / impulse
    state.bumpAt = v.bumpAt
  }
  state.x = v.x
  state.z = v.z
  state.speed = v.speed
  state.slide = v.slide ?? 0
  const kick = age >= 0 && age < 350 ? (v.bump || 0) * Math.exp(-age * 0.011) * Math.sin(age * 0.046) : 0
  const roll = state.turn * Math.min(1, load * 1.75) * Math.min(load, 1) * (1 - 0.28 * (v.drift || 0))
  const axle = Math.max(0.5, h.halfLength - 1.92 * tyres[id])
  const dx = Math.sin(v.yaw) * axle, dz = -Math.cos(v.yaw) * axle
  const front = jointHeight(v.x + dx, v.z + dz)
  const rear = jointHeight(v.x - dx, v.z - dz)
  const dive = clamp(state.acc * (0.00195 + 0.011 * Math.abs(h.roll)), -0.046, 0.03)
  spring(state.lean, roll * h.roll + 0.07 * kick * state.hitSide, dt, h.spring)
  spring(state.pitch, dive + 0.065 * kick * state.hitFront + (front - rear) / (2 * axle), dt, h.spring)
  spring(state.heave, Math.abs(kick) * 0.082 + (front + rear) / 2, dt, h.spring * 1.25)
  return state
}
export function slip(v: Body) {
  const speed = Math.abs(v.speed)
  return speed > 2 ? clamp((Math.abs(v.slide || 0) - 0.65) / 1.44 + (v.braking ? 0.06 * speed : 0), 0, 1) : 0
}

// Seat belts catch a rider after the initial lurch. Keep the displacement
// local to the car even while a passenger is looking out a side window.
export function seatRecoil(camera: T.PerspectiveCamera, v: Body, now: number) {
  const age = now - (v.bumpAt ?? -1000)
  if (age < 0 || age > 420) return
  const impulse = 0.148 * Math.sin(age * 0.019) * Math.exp(-age * 0.008)
  const x = -impulse * clamp(v.impactX || 0, -1.2, 1.2)
  const z = -impulse * clamp(v.impactZ || 0, -1.2, 1.2)
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw)
  camera.position.x += x * c - z * s
  camera.position.z += x * s + z * c
  camera.rotation.x += 0.28 * z
  camera.rotation.z -= 0.31 * x
}

function batch(n: number, opacity: number, geometry: T.BufferGeometry) {
  const clear = new T.MeshBasicMaterial({
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity === 1,
    toneMapped: false,
  })
  const mesh = new T.InstancedMesh(geometry, clear, n)
  mesh.count = 0
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return mesh
}
type Trace = { born: number; x: number; z: number; scale: number; length: number; yaw: number; value: number }
const tyres = [0.37, 0.366, 0.214, 0.306, 0.409, 0.337, 0.262, 0.29, 0.278, 0.356]
export class RoadMotion {
  private cars: Array<ReturnType<typeof loadState> | undefined> = []
  private lamps = batch(12, 1, new T.BoxGeometry())
  private steam = batch(18, 0.24, new T.DodecahedronGeometry(1))
  private wake = batch(18, 0.38, new T.RingGeometry(0.961, 1, 28).rotateX(-Math.PI / 2))
  private rubber = batch(112, 0.58, new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2))
  private stamp = new T.Object3D()
  private hillAxis = new T.Vector3(1, 0, 0)
  private hillPose = new T.Quaternion()
  private color = new T.Color()
  private tracks: Trace[] = []
  private last?: { x: number; z: number; yaw: number; when: number; id: number }
  private ride = -1
  constructor(parent: T.Scene) {
    parent.add(this.lamps, this.rubber, this.steam, this.wake)
  }
  update(
    w: World,
    van: T.Group,
    fleet: T.Group[],
    dt: number,
    now: number,
    seat: number,
    reduced: boolean,
    low: boolean,
  ) {
    const id = w.ride ?? 0,
      dimension = rideHandling[id],
      { halfLength: l, halfWidth: b } = dimension
    if (id !== this.ride) {
      this.cars.length = 0
      this.ride = id
      this.tracks.length = 0
      this.last = undefined
    }
    const { lamps, rubber, stamp, steam, wake } = this
    lamps.count = rubber.count = steam.count = wake.count = 0
    if (!reduced) for (const p of w.people) {
      if (!p.swimming || p.seat >= 0) continue
      const moving = clamp(p.speed / 2.6, 0, 1)
      for (let j = 0; j < 3; j++) {
        const u = (now / 1350 + j / 3) % 1
        const behind = u * 1.3 * moving
        const size = (0.31 + u * (0.69 + moving * 0.57)) * Math.min(1, (1 - u) * 6)
        stamp.position.set(p.x - Math.sin(p.yaw) * behind, pool.water + 0.011, p.z + Math.cos(p.yaw) * behind)
        stamp.rotation.set(0, -p.yaw, 0)
        stamp.scale.set(size, 1, size * (1 - moving * 0.32))
        stamp.updateMatrix()
        wake.setMatrixAt(wake.count, stamp.matrix)
        wake.setColorAt(wake.count++, this.color.setHex(0xdcfff9))
      }
    }
    const driving = ['hunt', 'road', 'meet', 'park', 'return'].includes(w.step) || !!w.raid?.pursuit?.roads
    const capturing = seat >= 0 && driving && !w.jail
    const bike = id === 2 || id === 7,
      cart = id === 8 || id === 6
    const cars = w.fleet ?? [w.van]
    for (const [j, v] of cars.entries()) {
      const g = id ? fleet[j] : van
      if (!g) continue
      const state = (this.cars[j] = chassis(
        this.cars[j],
        v,
        id,
        dt,
        reduced || !driving,
        now - (v.bumpAt ?? -5000),
      ))
      g.rotation.set(state.pitch.position, g.rotation.y, state.lean.position, 'YXZ')
      const heave = w.raid?.pursuit?.roads?.[j]?.hide ? 0 : state.heave.position
      if (!w.raid?.pursuit?.roads?.[j]?.hide) g.position.y = 0.008 + heave
      fitBody(g, id, v, heave, reduced)
      if (!driving) continue
      // These batches live in scene space. Follow the transform that
      // Mountain applies to each vehicle just before drawing both views.
      const elevated = g.position.z < ridgeZ - 15
      const height = elevated ? rise(g.position.z) : 0
      const attitude = elevated
        ? this.hillPose.setFromAxisAngle(this.hillAxis, -slope(g.position.z)).multiply(g.quaternion)
        : g.quaternion
      // Small puffs stay off the driver's sightline. Pedal vehicles,
      // electric carts and two-wheelers have no engine bay in front.
      if (!bike && !cart && !reduced && (v.damage || 0) >= 45) {
        const heat = (v.damage || 0) / 100
        for (let k = 0; k < 3; k++) {
          const u = ((now * 0.0011 + k / 3 + 0.19 * j) % 1 + 1) % 1
          stamp.position.set(
            b * (0.55 + 0.12 * Math.cos(u * 6.28 + j)),
            seatHeight[id] - 0.52 + u * 0.91,
            -l + 0.16 + (0.17 + 0.035 * v.speed) * u,
          ).applyQuaternion(attitude).add(g.position)
          stamp.position.y += height
          stamp.rotation.set(0, u * 2.72, u * 1.47)
          stamp.scale.setScalar((0.089 + heat * 0.108) * Math.sin(u * Math.PI))
          stamp.updateMatrix()
          steam.setMatrixAt(steam.count, stamp.matrix)
          steam.setColorAt(steam.count++, this.color.setHex(heat < 0.8 ? 0xbccad0 : 0x71838a))
        }
      }
      if (v.braking || v.speed < -0.1) {
        const reverse = v.speed < -0.1 && !v.braking
        const side = !id ? 0.888 : cart ? 0.714 : 0.753
        const y = !id
          ? 0.891
          : bike
            ? id === 7
              ? 0.689
              : 0.536
            : cart
              ? 0.513
              : seatHeight[id] - 0.483 - ([4, 9].includes(id) ? 0.379 : 0.274)
        const z = bike ? (id === 7 ? 1.088 : 0.799) : cart ? l - 0.024 : l + 0.04
        for (const d of bike ? [0] : [-1, 1]) {
          stamp.position.set(d * b * side, y, z)
          dentPanel(stamp.position, id, v.dents)
          stamp.position.applyQuaternion(attitude).add(g.position)
          stamp.position.y += height
          stamp.quaternion.copy(attitude)
          stamp.scale.set(
            bike ? 0.122 : cart ? 0.17 : !id ? 0.118 : b * 0.348,
            reverse ? 0.052 : bike ? 0.063 : cart ? 0.089 : !id ? 0.135 : 0.127,
            0.019,
          )
          stamp.updateMatrix()
          lamps.setColorAt(lamps.count, this.color.setHex(reverse ? 0xfffce0 : 0xff3822))
          lamps.setMatrixAt(lamps.count++, stamp.matrix)
        }
      }
      if (!capturing || vehicleIndex(w, seat) !== j) continue
      const level = slip(v)
      const yaw = -g.rotation.y
      const x = g.position.x - (l - 1.86 * tyres[id]) * Math.sin(yaw)
      const z = g.position.z + (l - 1.86 * tyres[id]) * Math.cos(yaw)
      const prev = this.last
      const len = prev ? Math.hypot(x - prev.x, z - prev.z) : Infinity
      if (
        prev &&
        prev.id === j &&
        len >= 0.13 &&
        len < 2.45 &&
        now - prev.when < 260 &&
        level > 0.05 &&
        !reduced
      ) {
        const angle = (prev.yaw + yaw) * 0.5
        const a = Math.abs(prev.yaw - yaw) > Math.PI ? yaw : angle
        for (const side of bike ? [0] : [-0.82, 0.82]) {
          this.tracks.push({
            born: now,
            x: (prev.x + x) * 0.5 + b * side * Math.cos(a),
            z: (prev.z + z) * 0.5 + b * side * Math.sin(a),
            yaw: -Math.atan2(x - prev.x, prev.z - z),
            length: len + 0.044,
            scale: bike ? 0.086 : 0.168,
            value: level,
          })
        }
      }
      if (len >= 0.13 || !prev || now - prev.when > 250) this.last = { x, z, yaw, when: now, id: j }
    }
    const duration = low ? 2400 : 4800
    if (!driving || reduced) this.tracks.length = 0
    while (
      this.tracks.length &&
      (this.tracks.length > (low ? 48 : 112) ||
        this.tracks[0].born > now ||
        now - this.tracks[0].born > duration)
    )
      this.tracks.shift()
    for (const t of this.tracks) {
      const a = clamp((duration - now + t.born) / 950, 0, 1) * Math.sqrt(t.value)
      stamp.position.set(t.x, 0.016 + rise(t.z), t.z)
      stamp.rotation.set(-slope(t.z), t.yaw, 0, 'XYZ')
      stamp.scale.set(t.scale * a, 1, t.length)
      stamp.updateMatrix()
      rubber.setMatrixAt(rubber.count, stamp.matrix)
      rubber.setColorAt(rubber.count++, this.color.setHex(0x181f23))
    }
    for (const m of [lamps, rubber, steam, wake]) {
      m.visible = m.count > 0
      if (m.visible) {
        m.instanceMatrix.needsUpdate = true
        m.instanceColor!.needsUpdate = true
      }
    }
  }
}
