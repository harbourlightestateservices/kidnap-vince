import * as T from 'three'
import {
  ballRadius,
  height,
  moving,
  type Course,
  type GolfBall,
  type Point,
  type Spin,
} from '../../shared/festival/golf'

const clamp = T.MathUtils.clamp
const ease = (u: number) => T.MathUtils.smoothstep(u, 0, 1)
const mix = T.MathUtils.lerp
export const signed = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

interface Stance {
  w: number
  h: number
  deck: number
  time: number
  dt: number
  seat: number
  reduced: boolean
  ball: GolfBall
  done: boolean
  target: Point
  angle: number
  power: number
  attempted: number
  spin?: Spin
}

// Aim along the target line above the player’s trailing shoulder. On phones
// pull back far enough that the shoes and club are still clear of the HUD.
export function golfCamera(w: number, h: number) {
  const narrow = w / h < 0.86,
    short = h < 432
  return {
    eyeHeight: narrow ? 2.64 : 2.39,
    behind: narrow ? 4.05 : short ? 3.63 : 3.32,
    fov: narrow ? 76 : short ? 62 : 56,
  }
}
const view = new T.Vector3()
const normal = new T.Vector3()

// Launch is instantaneous on the server. Hold the visual ball at the club
// for the short backswing and remove that delay during the first half second.
// A bank, portal or other collision always uses the server's resolved pose.
export function rollOut(age: number) {
  return age < 86 ? 0 : age >= 516 ? 1 : 1.2 * (1 - 86 / age)
}

/** The golfer stays at the lie. The camera pans with the roll from behind.
 * We change stance once the ball has stopped, without flying the player over
 * an intervening canal, windmill or bumpers. */
export class PuttingEyes {
  readonly camera = new T.PerspectiveCamera(80, 1, 0.035, 193)
  readonly origin = new T.Vector3()
  readonly club = new T.Group()
  readonly pivot = new T.Group()
  readonly shadow = new T.Group()
  private ray = new T.Raycaster()
  private launch = 0
  private player = -1
  private frame = { w: 0, h: 0 }
  private followYaw = 0
  private lift = 0
  private lastShot = -1
  private settle = -10000
  yaw = 0
  private groundPitch = 0
  private side = 1
  private sideStamp = -1
  constructor(readonly c: Course) {
    this.club.add(this.pivot)
    this.pivot.position.set(0, 1.24, 0.33)
  }
  place(o: Stance) {
    const { w, h, time, dt, seat, ball: b, done, angle, power, attempted, reduced } = o
    const movingNow = moving(b)
    const live = movingNow || done
    const first = this.player !== seat
    const c = this.c
    this.frame.w = w
    this.frame.h = h
    this.player = seat
    const atClub = time - attempted
    const age = b.shots ? time - b.at : 1e5
    const pending = attempted >= 0 && atClub >= 0 && atClub < 300 && (!b.shots || age > 420)
    const swing = pending || Math.abs(b.at - attempted) < 360 ? atClub : age
    const address = !live && !pending
    if (first || address) {
      const [x, y] = b.from ?? [b.x, b.y]
      this.origin.set(x, height(c, y), -y)
      this.launch = first && movingNow ? Math.atan2(b.vx, b.vy) : angle
      this.followYaw = this.launch
      if (!first && this.lastShot !== b.shots && !pending) this.settle = time
      if (pending || age > 110 || first) this.lastShot = b.shots
      this.lift = 0
      this.groundPitch = (height(c, y + 0.09) - height(c, y - 0.09)) / 0.18
    }
    const narrow = w / h < 0.86,
      short = h < 432
    const { eyeHeight, behind, fov } = golfCamera(w, h)
    const ballY = clamp(o.deck / h - 0.181 - (short ? 0.058 : narrow ? 0 : 0.021), 0.592, 0.705)
    const pitch =
      Math.atan2(eyeHeight - ballRadius - 0.015, behind) -
      Math.atan((ballY - 0.5) * 2 * Math.tan((fov * Math.PI) / 360))
    const position = this.camera.position
    const step = reduced || live ? 0 : 1 - ease((time - this.settle) / 255)
    const sn = Math.sin(this.launch),
      cs = Math.cos(this.launch)
    position.set(
      this.origin.x - sn * (behind + 0.155 * step),
      this.origin.y + eyeHeight + 0.096 * step,
      this.origin.z + cs * (behind + 0.155 * step),
    )
    // Keep the ball centered in the aiming lane. Follow the roll without
    // moving the golfer or jumping the camera over the course.
    let tilt = pitch
    if (live) {
      const [x, y] = o.target
      const dx = x - position.x,
        dy = y + position.z
      const bearing = Math.atan2(dx, dy)
      const dist = Math.hypot(dx, dy)
      const angularSpeed = reduced ? 2.4 : 4.86
      const diff = signed(bearing - this.followYaw)
      this.followYaw += clamp(diff * (1 - Math.exp(-dt * 13)), -angularSpeed * dt, angularSpeed * dt)
      const reach = clamp((dist - behind) / 5.86, 0, 1)
      this.lift = mix(this.lift, reach, 1 - Math.exp(-dt * 9))
      const gaze = Math.atan2(position.y - height(c, y) - ballRadius, dist)
      const follow = clamp((time - b.at - 70) / 395, 0, 1)
      tilt = mix(tilt, gaze - 0.063, follow)
      tilt = clamp(tilt, -0.06, 0.846)
    }
    this.yaw = this.followYaw
    this.camera.rotation.set(-tilt, -this.yaw, 0, 'YXZ')
    this.camera.aspect = w / h
    this.camera.fov = fov - (reduced ? 0 : this.lift * 16)
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
    // Switch hands if a side rail would put the golfer in the water.
    // Hysteresis keeps the feet planted as the player fine-tunes the angle.
    if (address || first) {
      const room = (side: number) => {
        const x = this.origin.x - side * 0.93 * cs - 0.24 * sn
        const y = -this.origin.z + side * 0.93 * sn - 0.24 * cs
        const lane = c.lane
        let i = 1
        while (i < lane.length - 1 && lane[i][0] < y) i++
        const [a, l1, r1] = lane[i - 1],
          [b, l2, r2] = lane[i]
        const u = clamp((y - a) / Math.max(0.00001, b - a), 0, 1)
        return Math.min(x - mix(l1, l2, u), mix(r1, r2, u) - x, y - lane[0][0], lane.at(-1)![0] - y)
      }
      if (first || this.sideStamp !== b.shots) this.side = 1
      this.sideStamp = b.shots
      if (room(this.side) < 0.23 && room(-this.side) > room(this.side) + 0.14) this.side *= -1
      this.club.scale.x = this.side
    }
    this.club.position.copy(this.origin)
    this.club.rotation.set(this.groundPitch * cs, -this.launch, this.groundPitch * sn, 'YXZ')
    // A short, smooth take-back, then a forward arc through the ball.
    const rise = clamp(swing / 86, 0, 1)
    const finish = clamp((swing - 86) / 221, 0, 1)
    const drive = 0.29 + 0.33 * Math.sqrt(power)
    const back = -0.054 * power
    const arc = address
      ? back
      : swing < 86
        ? back * (1 - rise) - 0.108 * Math.sin(Math.PI * rise)
        : drive * (1 - (1 - finish) ** 2)
    // Let the putter finish in the player's hands, then settle at address.
    const settle = live ? 1 - ease((swing - 560) / 660) : 1
    // An offset strike changes the contact patch, leaving the ball and
    // launch bearing fixed. Account for the mirrored club beside a rail.
    const offset = -0.085 * (o.spin ?? 0)
    this.pivot.position.x = this.side * offset
    this.pivot.rotation.set(arc * settle, 0.49 * this.side * offset, 0)
    const trail = 0.33 - 1.24 * Math.sin(this.pivot.rotation.x)
    this.shadow.position.set(
      this.origin.x - sn * trail + cs * offset,
      this.origin.y + 0.042,
      this.origin.z + cs * trail + sn * offset,
    )
    this.shadow.position.y = height(c, -this.shadow.position.z) + 0.042
    this.shadow.scale.setScalar(1)
    this.shadow.rotation.copy(this.club.rotation)
    this.club.visible = this.shadow.visible = !done
  }
  // The authoritative network view intentionally omits a shot's "from"
  // coordinates. The last address supplies the same anchor in both modes.
  visualBall(seat: number, b: GolfBall, age: number, advance: number): Point {
    const delay = this.player === seat && moving(b) && !b.hit ? rollOut(age) : 1
    return [mix(this.origin.x, b.x + b.vx * advance, delay), mix(-this.origin.z, b.y + b.vy * advance, delay)]
  }
  project(x: number, y: number, h = 0): Point {
    view.set(x, height(this.c, y) + h, -y).project(this.camera)
    if (!Number.isFinite(view.z) || view.z > 1 || view.z < -1) return [-100000, -100000]
    return [(1 + view.x) * this.frame.w * 0.5, (1 - view.y) * this.frame.h * 0.5]
  }
  radius(x: number, y: number, r = ballRadius) {
    view.set(x, height(this.c, y) + ballRadius, -y).applyMatrix4(this.camera.matrixWorldInverse)
    return (r * this.frame.h * 0.5 * this.camera.projectionMatrix.elements[5]) / Math.max(0.005, -view.z)
  }
  // Intersect the actual graded green, not an infinite flat plane. Sky taps
  // select a horizontal bearing. The caller can also target the flag directly.
  bearing(x: number, y: number) {
    this.ray.setFromCamera(new T.Vector2((x * 2) / this.frame.w - 1, 1 - (y * 2) / this.frame.h), this.camera)
    const { origin: o, direction: v } = this.ray.ray
    if (v.y >= -0.004) return Math.atan2(v.x, -v.z)
    let lo = 0,
      hi = 45
    for (let j = 0; j < 16; j++) {
      const d = (lo + hi) * 0.5
      normal.copy(v).multiplyScalar(d).add(o)
      if (normal.y > height(this.c, -normal.z)) lo = d
      else hi = d
    }
    const dx = normal.x - this.origin.x,
      dy = this.origin.z - normal.z
    if (Math.hypot(dx, dy) < 0.17) return this.yaw
    if (dx * Math.sin(this.yaw) + dy * Math.cos(this.yaw) < 0.125) return Math.atan2(v.x, -v.z)
    return Math.atan2(dx, dy)
  }
}
