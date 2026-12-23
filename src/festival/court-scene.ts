import * as T from 'three'
import { colors } from '../../shared/data'
import { decodeStyle } from '../../shared/style'
import { ballPoint, finishRise, gather, pocket } from '../../shared/festival/court-ball'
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

// Keep the foreground hands and leather on the same camera rays, but
// closer to the eye than a defender's face on a shoulder-to-shoulder steal.
const armScale = 0.62

export function rimFlex(d: CourtState, t: number, reduced: boolean) {
  const elapsed = t - d.at
  if (reduced || elapsed <= 0 || elapsed >= 640) return 0
  const slam = d.play === 'score' && d.ball.kind === 'dead' && d.ball.finish === 'dunk'
  if (!slam && d.play !== 'rim') return 0
  return (slam ? 0.295 : 0.044) * Math.sin((tau * elapsed) / 320) * Math.exp(-elapsed / 125)
}

// Keep the hoop as the visual reference while the eyes follow a high
// flight. Both ends of the shot meet the normal basket framing.
export function basketPitch(p: Athlete, eye: number, point: Vector, u: number, reduced: boolean) {
  const ring = Math.atan2(rim - eye, dist(p))
  const baseline = clamp(ring - 0.187, 0.001, 0.724)
  const ball = Math.atan2(point.y - eye, dist(p, point))
  const rise = clamp(ball - ring, 0, 0.61)
  return baseline + Math.sin(pi * clamp(u)) * rise * (reduced ? 0.24 : 0.69)
}

// At arm's length Malik releases above the top edge of a desktop view.
// Follow the gather up and give the hands a little headroom on contact.
export function contestPitch(p: Athlete, eye: number, point: Vector, raise: number, reduced: boolean) {
  const ball = Math.atan2(point.y - eye, dist(p, point))
  const lift = T.MathUtils.smoothstep(raise, 0.23, 0.84)
  return mix(-0.046, clamp(ball - 0.096, 0, 0.79), lift * (reduced ? 0.67 : 1))
}

function hands(camera: T.PerspectiveCamera, f: CourtFrame, i: number) {
  const style = decodeStyle(f.s.players[i]?.style)
  const skin = skinColors[style.skin] || 0xd48b61
  const sleeve = swatches.shirt[style.shirt] || parseInt(colors[i].slice(1), 16)
  const root = new T.Group()
  root.scale.setScalar(armScale)
  camera.add(root)
  const pair = [-1, 1].map((s) => ({
    s,
    glove: palm(root, s, skin, true),
    arm: forearm(root, skin, sleeve),
    elbow: new T.Vector3(),
  }))
  return { root, pair }
}

export class CourtScene {
  readonly scene = new T.Scene()
  readonly camera = new T.PerspectiveCamera(66, 1, 0.017, 235)
  private players = new Map<number, CourtPlayer>()
  private basket: ReturnType<typeof makeCourt>
  private ball: T.Group
  private shade: T.Mesh
  private arms: ReturnType<typeof hands>
  private kits = new Map<number, ReturnType<typeof hands>>()
  private pressed = new T.Vector3()
  private inHands = new T.Vector3(0.017, -0.074, -0.558).multiplyScalar(armScale)
  private spunAt = -1
  private point = new T.Vector3()
  private t = -1
  private pitch = 0
  private yaw = 0
  private at = -1
  private fade = 0

  constructor(
    f: CourtFrame,
    public seat: number,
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
    this.kits.set(seat, this.arms)
    for (const p of roster(d))
      if (p.i !== seat) this.players.set(p.i, new CourtPlayer(scene, p.i, f.actors?.[p.i]))
  }

  // Changing the spectator's subject should not rebuild the court, crowd
  // and every player. Only the newly visible body and hand colour change.
  follow(f: CourtFrame, seat: number) {
    const old = this.seat
    if (f.event.data.players[old] && !this.players.has(old))
      this.players.set(old, new CourtPlayer(this.scene, old, f.actors?.[old]))
    this.arms.root.visible = false
    this.arms = this.kits.get(seat) ?? hands(this.camera, f, seat)
    this.kits.set(seat, this.arms)
    this.arms.root.visible = true
    this.seat = seat
    this.inHands.set(0.017, -0.074, -0.558).multiplyScalar(armScale)
    this.t = -1
    this.fade = 0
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
    const jump = lift(p, t) * (f.reduced ? 0.14 : p.takeoff ? 0.91 : 0.65)
    const y = 1.625 + jump - 0.062 * gather(p, t) + shake * (bob + 0.007 * Math.sin(t / 493))
    let pitch = 0
    if (carrying || b.kind === 'dead' || team(b.from) === team(p.i)) {
      pitch = clamp(Math.atan2(rim - y, dist(p)) - 0.187, 0.001, 0.724)
    }
    if (b.kind === 'loose') {
      pitch = clamp(Math.atan2(point.y - y, dist(p, point)) * 0.53, -0.363, 0.355)
      if (d.play === 'block' && d.by === p.i && t - b.at < 440)
        pitch = mix(
          contestPitch(p, y, point, 1, f.reduced),
          pitch,
          T.MathUtils.smoothstep(t - b.at, 117, 440),
        )
    }
    if (b.kind === 'shot') {
      const u = clamp((t - b.at) / b.ms)
      pitch = basketPitch(p, y, point, u, f.reduced)
    }
    if (b.kind === 'held' && b.from >= captain)
      pitch = contestPitch(p, y, point, gather(d.players[b.from]!, t), f.reduced)
    if (p.takeoff?.kind === 'dunk') {
      const ring = Math.atan2(rim - y, dist(p))
      pitch = mix(pitch, ring + 0.12, finishRise(p, t))
    }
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
    const rise = finishRise(p, t)
    const dunk = p.takeoff?.kind === 'dunk'
    const layup = p.takeoff?.kind === 'layup'
    const carry = own ? pocket(p, b, t) : { x: 0, y: 1.06 }
    const catchGrip = own && b.gatherFrom ? 1 - clamp((t - b.at) / 165) : 0
    const spread = Math.tan((cam.fov * pi) / 360)
    const side = Math.min(0.325, spread * cam.aspect * 0.326)
    const jump = current(p, 'block', t, 590) ? Math.sin((pi * elapsed) / 590) : 0
    const swipe = current(p, 'steal', t, 411) ? Math.sin((pi * elapsed) / 411) : 0
    const shot = current(p, 'shoot', t, 727) ? 1 - clamp((elapsed - 356) / 371) : 0
    const pass = current(p, 'pass', t, 400) ? Math.sin((pi * elapsed) / 400) : 0
    const dr = clamp((carry.y - 0.122) / 0.938)
    const settle = Math.sin(t / 335) * (f.reduced ? 0 : 0.014)
    const x = mix(side * clamp(carry.x / 0.35, -1, 1) * 0.89, p.hand * side * (dunk ? 0.23 : 0.71), rise)
    const low = mix(-0.127 - (1 - dr) * 0.36, -0.062, Math.sqrt(raise))
    const y = (mix(low, dunk ? 0.078 : 0.028, rise) * spread) / (f.w < f.h ? 0.94 : 0.72)
    const z = -0.603 + raise * 0.042 - rise * 0.098
    const exposed = (point.x - p.x) * Math.cos(p.yaw) + (point.z - p.z) * Math.sin(p.yaw)
    const aim = this.pressed.set(point.x, point.y, point.z).applyMatrix4(cam.matrixWorldInverse)
    const palmWidth = Math.min(0.305, side * 1.07)
    for (const { s, glove, arm, elbow } of this.arms.pair) {
      let px = s * palmWidth
      let py = ((-0.298 + s * settle) * spread) / 0.69,
        pz = -0.428
      let pitch = -0.506,
        yaw = -s * 0.41,
        roll = -s * 0.097
      if (own) {
        const guide = layup && s !== p.hand ? rise : 0
        const hook = layup && s === p.hand ? rise : 0
        const catching = Math.max(catchGrip, clamp(0.5 + s * carry.x * 3 + raise * 2.9)) * (1 - guide)
        const grip = Math.max(catchGrip, clamp(raise * 2.7))
        px = mix(px, x + s * grip * (0.112 - 0.081 * hook), catching)
        py = mix(py, mix(Math.max(y + 0.119, -0.305), y - 0.072 - 0.049 * hook, grip), catching)
        pz = mix(pz, z + 0.081 - grip * 0.019, catching)
        pitch = mix(-1.43, -0.173 - hook * 0.42, grip) * catching
        yaw = s * (0.02 + grip * 1.173 - hook * 0.76)
        roll = s * grip * 0.13
      } else {
        const swiping = s * exposed >= 0
        const follow = shot * (layup && p.hand !== s ? 0.23 : 1)
        px = mix(px, s * (dunk ? 0.119 : 0.155), Math.max(follow, pass, swipe))
        py += 0.355 * follow + 0.26 * pass + 0.414 * jump + (swiping ? 0.151 : 0.04) * swipe
        py += (dunk ? 0.128 : 0.073) * rise * follow
        pz -= 0.13 * follow + 0.192 * pass + (swiping ? 0.201 : 0) * swipe
        pitch = -0.31 - 0.94 * follow - 0.453 * swipe
        yaw += s * (follow * 1.02 + pass * 0.89)
        if (jump && aim.z < -0.12) {
          const reach = -0.55 / aim.z
          px = mix(px, clamp(aim.x * reach + s * 0.089, -palmWidth, palmWidth), jump)
          py = mix(py, clamp(aim.y * reach - 0.071, -0.07, spread * 0.43), jump)
          pz -= 0.132 * jump
        } else if (swiping && swipe && aim.z < -0.12) {
          // Reach across the exposed hip. On a bounce, finish the swipe
          // low enough to brush the ball rather than the player's chest.
          const reach = pz / aim.z
          px = mix(px, clamp(aim.x * reach + s * 0.032, -palmWidth, palmWidth), swipe)
          py = mix(py, clamp(aim.y * reach + 0.03, -spread * 0.49, 0.108), swipe)
          pitch -= 0.37 * swipe
        }
      }
      glove.position.set(px, py, pz)
      glove.rotation.set(pitch, yaw, roll, 'YXZ')
      elbow.set(s * 0.272, -0.52 + 0.16 * jump, -0.068)
      arm(elbow, glove.position)
    }
    const mesh = this.ball
    mesh.visible = b.kind !== 'dead' || !!b.points
    mesh.position.set(point.x, point.y, point.z)
    mesh.scale.setScalar(1)
    if (own) {
      this.inHands.set(x, y, z).multiplyScalar(armScale)
      this.pressed.copy(this.inHands).applyMatrix4(cam.matrixWorld)
      mesh.position.copy(this.pressed)
      mesh.scale.setScalar(armScale)
    } else if (
      b.from === this.seat &&
      (b.kind === 'shot' || b.kind === 'pass' || (b.kind === 'loose' && d.play === 'block')) &&
      t - b.at < 125
    ) {
      const release = T.MathUtils.smoothstep(t - b.at, 0, 125)
      this.pressed.copy(this.inHands).applyMatrix4(cam.matrixWorld)
      mesh.position.lerp(this.pressed, 1 - release)
      mesh.scale.setScalar(mix(armScale, 1, release))
    }
    // Stop the dribble spin in the palms, then carry that orientation
    // into the backspin. Changing possession doesn't reset the texture.
    const speed =
      b.kind === 'held' ? 0.0023 * (1 - gather(d.players[b.from]!, t)) : b.kind === 'pass' ? 0.006 : 0.0113
    const spin = clamp(t - this.spunAt, 0, 120) * speed
    this.spunAt = t
    mesh.rotation.set(angle(mesh.rotation.x + spin), angle(mesh.rotation.y + 0.21 * spin), 0.157)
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
      if (q && i !== this.seat) model.draw(q, d, t)
      else model.visible(false)
    }
    this.firstPerson(f, d, p, pt, t)
    this.basket.iron.rotation.x = rimFlex(d, t, f.reduced)
    const net = this.basket.net
    const netTime = d.play === 'score' ? clamp((t - d.at) / 371) : 0
    net.scale.y = 1 + 0.36 * Math.sin(pi * netTime)
    net.rotation.x = f.reduced ? 0 : 0.163 * Math.sin(tau * netTime) * (1 - netTime)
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
