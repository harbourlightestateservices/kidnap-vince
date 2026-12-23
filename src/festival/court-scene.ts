import * as T from 'three'
import { colors } from '../../shared/data'
import { decodeStyle } from '../../shared/style'
import { ballPoint, gather, pocket } from '../../shared/festival/court-ball'
import {
  angle,
  captain,
  clamp,
  current,
  dist,
  mix,
  rim,
  roster,
  team,
  type Athlete,
  type CourtState,
  type Vector,
} from '../../shared/festival/court-rules'
import { shade } from '../art'
import { skinColors, swatches } from '../stylist-colors'
import { basketball, makeCourt } from './court-ground'
import { CourtPlayer, lift } from './court-players'
import { forearm, pi, tau } from './sports-art'
import { palm } from './court-hands'
import type { ViewFrame } from './view'

export type CourtFrame = ViewFrame<CourtState>

// Keep the hoop as the visual reference while the eyes follow a high
// flight. Both ends of the shot meet the normal basket framing.
export function basketPitch(p: Athlete, eye: number, point: Vector, u: number, reduced: boolean) {
  const ring = Math.atan2(rim - eye, dist(p))
  const baseline = clamp(ring - 0.187, 0.001, 0.724)
  const ball = Math.atan2(point.y - eye, dist(p, point))
  const rise = clamp(ball - ring, 0, 0.61)
  return baseline + Math.sin(pi * clamp(u)) * rise * (reduced ? 0.24 : 0.69)
}

function hands(camera: T.PerspectiveCamera, f: CourtFrame, i: number) {
  const style = decodeStyle(f.s.players[i]?.style)
  const skin = skinColors[style.skin] || 0xd48b61
  const sleeve = swatches.shirt[style.shirt] || parseInt(colors[i].slice(1), 16)
  return [-1, 1].map((s) => ({
    s,
    glove: palm(camera, s, skin, true),
    arm: forearm(camera, skin, sleeve),
    elbow: new T.Vector3(),
  }))
}

export class CourtScene {
  readonly scene = new T.Scene()
  readonly camera = new T.PerspectiveCamera(66, 1, 0.017, 235)
  private players = new Map<number, CourtPlayer>()
  private basket: ReturnType<typeof makeCourt>
  private ball: T.Group
  private shade: T.Mesh
  private arms: ReturnType<typeof hands>
  private pressed = new T.Vector3()
  private inHands = new T.Vector3(0.017, -0.074, -0.558)
  private spunAt = -1
  private point = new T.Vector3()
  private t = -1
  private pitch = 0
  private yaw = 0
  private at = -1
  private fade = 0

  constructor(
    f: CourtFrame,
    readonly seat: number,
  ) {
    const d = f.event.data
    const scene = this.scene
    scene.background = new T.Color(0x679eb9)
    const sun = new T.DirectionalLight(0xffdfb1, 2.26)
    sun.position.set(-5, 7, 3)
    const edge = new T.DirectionalLight(0xffbaa6, 1.67)
    edge.position.set(3, 4, -5)
    scene.add(this.camera, sun, edge, new T.HemisphereLight(0xf2fbff, 0xcbb4a2, 1.91))
    this.basket = makeCourt(scene, d.size, f.low)
    this.ball = basketball(scene)
    this.shade = shade(scene, 0, 0, 0.192, 0.154, 0.024)
    this.arms = hands(this.camera, f, seat)
    for (const p of roster(d))
      if (p.i !== seat) this.players.set(p.i, new CourtPlayer(scene, p.i, f.actors?.[p.i]))
  }

  project(f: CourtFrame, p: Vector) {
    const a = this.point.set(p.x, p.y, p.z).project(this.camera)
    return { x: (a.x + 1) * 0.5 * f.w, y: (1 - a.y) * 0.5 * f.h, z: a.z }
  }
  private view(f: CourtFrame, d: CourtState, p: Athlete, point: Vector, t: number) {
    const dt = t - this.t
    const changed = d.play === 'check' && d.at !== this.at
    const reset = this.t < 0 || dt < 0 || dt > 230 || changed
    const b = d.ball
    const carrying = b.kind === 'held' && b.from === p.i
    const race = clamp(Math.hypot(p.vx, p.vz) / 4)
    const quick = current(p, 'cross', t, 430)
    const shake = f.reduced ? 0 : 1
    const bob = 0.019 * Math.sin(p.distance * 5.5) * race
    const jump = lift(p, t) * (f.reduced ? 0.14 : 0.65)
    const y = 1.625 + jump - 0.062 * gather(p, t) + shake * (bob + 0.007 * Math.sin(t / 493))
    let pitch = 0
    if (carrying || b.kind === 'dead' || team(b.from) === team(p.i)) {
      pitch = clamp(Math.atan2(rim - y, dist(p)) - 0.187, 0.001, 0.724)
    }
    if (b.kind === 'loose') pitch = clamp(Math.atan2(point.y - y, dist(p, point)) * 0.53, -0.363, 0.355)
    if (b.kind === 'shot') {
      const u = clamp((t - b.at) / b.ms)
      pitch = basketPitch(p, y, point, u, f.reduced)
    }
    if (b.kind === 'held' && b.from >= captain) pitch = -0.046 + 0.135 * gather(d.players[b.from]!, t)
    const smooth = reset ? 1 : 1 - Math.exp(-0.013 * dt)
    this.pitch = mix(this.pitch, pitch, smooth)
    this.yaw += angle(p.yaw - this.yaw) * (reset ? 1 : 1 - Math.exp(-0.034 * dt))
    this.yaw = angle(this.yaw)
    const cam = this.camera
    const ratio = f.w / f.h
    const roll = quick ? -Math.sin((pi * (t - p.at)) / 430) * p.hand * 0.044 : 0
    cam.position.set(p.x, y, p.z)
    cam.rotation.set(this.pitch, -this.yaw, roll * shake, 'YXZ')
    cam.aspect = ratio
    cam.fov = clamp(66 + Math.max(0, 1.21 - ratio) * 34 + race * 1.7 * shake, 66, 96)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    this.t = t
    if (changed) {
      this.at = d.at
      if (!f.reduced && t > 1000 && t - d.at < 185) this.fade = t + 173
    }
  }

  private firstPerson(f: CourtFrame, d: CourtState, p: Athlete, point: Vector, t: number) {
    const b = d.ball,
      cam = this.camera
    const own = b.kind === 'held' && b.from === p.i
    const elapsed = t - p.at
    const raise = gather(p, t)
    const carry = own ? pocket(p, b, t) : { x: 0, bounce: 1 }
    const spread = Math.tan((cam.fov * pi) / 360)
    const side = Math.min(0.325, spread * cam.aspect * 0.326)
    const jump = current(p, 'block', t, 590) ? Math.sin((pi * elapsed) / 590) : 0
    const swipe = current(p, 'steal', t, 411) ? Math.sin((pi * elapsed) / 411) : 0
    const shot = current(p, 'shoot', t, 727) ? 1 - clamp((elapsed - 356) / 371) : 0
    const pass = current(p, 'pass', t, 400) ? Math.sin((pi * elapsed) / 400) : 0
    const dr = carry.bounce
    const settle = Math.sin(t / 335) * (f.reduced ? 0 : 0.014)
    const x = ((side * carry.x) / 0.35) * 0.89
    const y = (mix(-0.127 - (1 - dr) * 0.36, -0.062, Math.sqrt(raise)) * spread) / (f.w < f.h ? 0.94 : 0.72)
    const z = -0.603 + raise * 0.042
    const palmWidth = Math.min(0.305, side * 1.07)
    for (const { s, glove, arm, elbow } of this.arms) {
      let px = s * palmWidth
      let py = ((-0.298 + s * settle) * spread) / 0.69,
        pz = -0.428
      let pitch = -0.506,
        yaw = -s * 0.41,
        roll = -s * 0.097
      if (own) {
        const catching = clamp(0.5 + s * carry.x * 3 + raise * 2.9)
        const gather = clamp(raise * 2.7)
        px = mix(px, x + s * gather * 0.111, catching)
        py = mix(py, mix(Math.max(y + 0.134, -0.305), y - 0.086, gather), catching)
        pz = mix(pz, z + 0.091, catching)
        pitch = mix(-1.37, -0.173, gather) * catching
        yaw = s * (0.02 + gather * 1.173)
        roll = s * gather * 0.13
      } else {
        px = mix(px, s * 0.155, Math.max(shot, pass, swipe))
        py += 0.355 * shot + 0.26 * pass + 0.414 * jump + (s > 0 ? 0.151 : 0.04) * swipe
        pz -= 0.13 * shot + 0.192 * pass + (s > 0 ? 0.201 : 0) * swipe
        pitch = -0.31 - 0.94 * shot - 0.453 * swipe
        yaw += s * (shot * 1.02 + pass * 0.89)
      }
      glove.position.set(px, py, pz)
      glove.rotation.set(pitch, yaw, roll, 'YXZ')
      elbow.set(s * 0.272, -0.52 + 0.16 * jump, -0.068)
      arm(elbow, glove.position)
    }
    const mesh = this.ball
    mesh.visible = b.kind !== 'dead' || !!b.points
    mesh.position.set(point.x, point.y, point.z)
    if (own) {
      this.inHands.set(x, y, z)
      this.pressed.copy(this.inHands).applyMatrix4(cam.matrixWorld)
      mesh.position.copy(this.pressed)
    } else if (b.from === this.seat && (b.kind === 'shot' || b.kind === 'pass') && t - b.at < 125) {
      this.pressed.copy(this.inHands).applyMatrix4(cam.matrixWorld)
      mesh.position.lerp(this.pressed, 1 - T.MathUtils.smoothstep(t - b.at, 0, 125))
    }
    // Stop the dribble spin in the palms, then carry that orientation
    // into the backspin. Changing possession doesn't reset the texture.
    const speed = b.kind === 'held' ? 0.0023 * (1 - (own ? raise : 0)) : b.kind === 'pass' ? 0.006 : 0.0113
    const spinning = angle(mesh.rotation.x + clamp(t - this.spunAt, 0, 120) * speed)
    this.spunAt = t
    mesh.rotation.set(spinning, angle(t * 0.00092), 0.157)
    this.shade.visible = mesh.visible && !own
    this.shade.position.set(point.x, 0.02, point.z)
    this.shade.scale.setScalar(0.224 + 0.039 * point.y)
  }

  render(f: CourtFrame) {
    const data = f.event.data,
      t = f.time
    const dt = clamp(t - Math.max(0, f.event.elapsed), 0, 67) / 1000
    // Extrapolate from the latest velocity without mutating a room snapshot.
    const d = {
      ...data,
      players: data.players.map(
        (p) =>
          p && {
            ...p,
            x: p.x + p.vx * dt,
            z: p.z + p.vz * dt,
          },
      ),
    }
    const p = d.players[this.seat]!
    const pt = ballPoint(d, t)
    this.view(f, d, p, pt, t)
    for (const [i, model] of this.players) {
      const q = d.players[i]
      if (q) model.draw(q, d, t)
      else model.visible(false)
    }
    this.firstPerson(f, d, p, pt, t)
    const net = this.basket.net
    const netTime = d.play === 'score' ? clamp((t - d.at) / 371) : 0
    net.scale.y = 1 + 0.36 * Math.sin(pi * netTime)
    net.rotation.x = 0.163 * Math.sin(tau * netTime) * (1 - netTime)
    const live = d.ball.kind === 'held' || d.ball.kind === 'pass'
    this.basket.clock(
      live ? String(Math.ceil(Math.max(0, d.until - Math.max(0, t)) / 1000)).padStart(2, '0') : '–',
    )
    f.gl.setViewport(0, 0, f.w, f.h)
    f.gl.render(this.scene, this.camera)
    if (t >= 0 && t < this.fade) {
      f.ctx.fillStyle = 'rgba(12,30,48,' + clamp((this.fade - t) / 238) + ')'
      f.ctx.fillRect(0, 0, f.w, f.h)
    }
    return d
  }

  dispose() {
    this.players.forEach((p) => p.dispose())
    this.scene.traverse((m) => {
      if (!(m instanceof T.Mesh) || !m.userData.sportsMesh) return
      m.geometry.dispose()
      m.material.map?.dispose()
      m.material.dispose()
    })
    this.scene.clear()
  }
}
