import * as T from 'three'
import { group, box, ball, tube, line, ring, shade, softMask, ink, snow, gold, batch } from './art'
import { pods, ground, clearShot } from '../shared/last-call'
import { COUNTDOWN, cap, eye, teamTone, type Match, type Runner } from '../shared/paint'
import { createYard } from './paint-yard'
import { GunView, suit, animateSuit } from './paint-gear'
import type { Stage } from './stage'
import type { PaintScreen } from './paint-screen'

function pickup(s: T.Scene, index: number) {
  const p = pods[index],
    o = group(s, p.x, p.y + 0.75, p.z)
  const col = p.item === 'paint' ? 0x84f6e3 : gold
  if (p.item === 'paint') {
    for (let j = 0; j < 3; j++) {
      const x = (j - 1) * 0.212
      tube(o, 0xbbdfe3, x, 0, 0, 0.105, 0.52)
      tube(o, col, x, 0.219, 0, 0.111, 0.108)
      tube(o, ink, x, -0.171, 0, 0.11, 0.074)
    }
    box(o, ink, 0, 0, 0, 0.64, 0.16, 0.23)
  } else {
    box(o, ink, 0, -0.056, 0, 0.721, 0.338, 0.36, 1)
    box(o, col, 0, 0.105, 0, 0.741, 0.101, 0.362)
    if (p.item === 'lens') ring(o, col, 0, 0.319, 0, 0.173, 0.039)
    if (p.item === 'barrel') tube(o, col, 0, 0.303, 0, 0.079, 0.68).rotation.z = 1.21
    if (p.item === 'hopper') ball(o, col, 0, 0.31, 0, 0.26, 0.154, 0.145)
  }
  batch(o)
  const label = group(s, p.x, p.y + 0.018, p.z)
  ring(label, col, 0, 0, 0, 0.66, 0.036).rotation.x = Math.PI / 2
  const spot = new T.Mesh(
    new T.PlaneGeometry(2.7, 2.7),
    new T.MeshBasicMaterial({
      color: col,
      map: softMask(),
      transparent: true,
      opacity: 0.43,
      depthWrite: false,
    }),
  )
  spot.rotation.x = -Math.PI / 2
  label.add(spot)
  return { o, label, p }
}
class Flight {
  brush = new T.Object3D()
  beads = new T.InstancedMesh(new T.SphereGeometry(1, 8, 5), new T.MeshBasicMaterial(), 160)
  dots = new T.InstancedMesh(new T.SphereGeometry(1, 7, 4), new T.MeshBasicMaterial(), 540)
  colors = teamTone.map((c) => new T.Color(c))
  constructor(s: T.Scene) {
    this.beads.frustumCulled = this.dots.frustumCulled = false
    s.add(this.beads, this.dots)
  }
  draw(m: Match, now: number) {
    const b = this.brush
    this.beads.count = this.dots.count = 0
    for (const p of m.balls) {
      if (this.beads.count >= 160) break
      const index = this.beads.count++,
        dt = cap((now - p.at) * 0.001, 0, 0.016)
      b.position.set(p.x + p.vx * dt, p.y + p.vy * dt, p.z + p.vz * dt)
      b.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz)
      b.scale.set(0.05, 0.05, 0.178)
      b.updateMatrix()
      this.beads.setMatrixAt(index, b.matrix)
      this.beads.setColorAt(index, this.colors[m.players[p.who].team])
    }
    for (const p of m.marks) {
      const age = cap((now - p.at) / 1000, 0, 6)
      const tag = p.target >= 0
      if (tag && age > 0.34) continue
      const count = tag ? 8 : 5
      for (let j = 0; j < count; j++) {
        const i = this.dots.count++,
          r = j === 0 ? 0.127 : 0.042 + j * 0.004
        const f = j === 0 ? 0 : 0.116 + (j % 3) * 0.049
        const phi = p.id + j * 2.41,
          spread = tag ? f * age * 12 : f
        b.position.set(
          p.x - p.dx * 0.043 + Math.cos(phi) * spread,
          p.y - p.dy * 0.037 + Math.sin(phi) * spread - (tag ? age * age * 5 : 0),
          p.z - p.dz * 0.043 + Math.sin(phi * 1.74) * spread,
        )
        b.scale.setScalar(r * (tag ? 1 - age * 2 : 0.97))
        b.updateMatrix()
        this.dots.setMatrixAt(i, b.matrix)
        this.dots.setColorAt(i, this.colors[m.players[p.who].team])
      }
    }
    for (const m of [this.beads, this.dots]) {
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
  }
}
import { PaintFilm } from './paint-film'
export class LastCall {
  film?: PaintFilm
  yard = createYard()
  camera = new T.PerspectiveCamera(70, 1, 0.043, 280)
  gun = new GunView()
  cast: ReturnType<typeof suit>[] = []
  goods = pods.map((_, i) => pickup(this.yard.s, i))
  paint = new Flight(this.yard.s)
  showing = false
  previous = 0
  eyePos = new T.Vector3()
  last = -1
  draw(stage: Stage, controls: PaintScreen, m: Match, ts: number) {
    this.showing = true
    const dt = cap((ts - this.previous) / 1000, 0.001, 0.09),
      now = stage.time(),
      t = ts / 1000
    this.previous = ts
    const c = this.camera,
      gl = stage.gl,
      view = controls.player || m.players[controls.follow % m.players.length]
    c.aspect = stage.cam.aspect
    if (now < m.intro) {
      this.film ??= new PaintFilm()
      this.film.draw(stage, c, controls, m, (now - m.start) / 1000)
      return
    }
    this.film?.exit(stage)
    const sweep = now < m.go - COUNTDOWN || !!m.finish
    let yaw = view === controls.player ? controls.yaw : view.yaw
    if (sweep) {
      const sec = (now - m.intro) / 1000
      const orbit = stage.reduced ? 0 : Math.sin(sec * 0.187)
      const a = cap(sec / 16, 0, 1)
      const scale = c.aspect < 0.87 ? 1.29 : 1
      if (m.finish) {
        c.position.set(31 + orbit * 13, 12, 32)
        c.lookAt(0, 2, 0)
      } else if (a < 0.34) {
        c.position.set((-24 + orbit * 39) * scale, 49 * scale, 61 * scale)
        c.lookAt(-7, 1, -2)
      } else if (a < 0.66) {
        c.position.set(-7.3 + orbit * 5, 2.39, 14.5)
        c.lookAt(-3.9, 3.12, 1.15)
      } else if (a < 0.85) {
        const f = stage.reduced ? 0.5 : (a - 0.66) / 0.19
        c.position.set(-16.91 + 5 * f, 1.62, -4.72 + 2.25 * f)
        c.lookAt(7, 1.93, 6.21)
      } else {
        c.position.set(-13.3 + orbit * 4, 6.4, -2.5 + orbit * 3)
        c.lookAt(14, 5.3, 4)
      }
      c.fov = c.aspect < 0.9 ? 78 : 56
      this.last = -1
    } else {
      const p = view,
        pitch = p === controls.player ? controls.pitch : p.pitch
      const shot = p.fire ? Math.max(0, 1 - (now - p.fire) / 104) : 0
      const aim = !!controls.player && controls.pad.aim && !p.load && p.hp
      c.fov = (c.aspect < 0.86 ? 83 : 69) - (p.lens ? 32 : 19) * this.gun.aim
      const head = eye(p, yaw)
      const next = this.eyePos.set(head.x, head.y, head.z)
      const delta = c.position.distanceTo(next)
      const lag = stage.reduced ? 0.99 : 1 - Math.exp(-dt * 35)
      c.position.lerp(next, this.last !== p.seat || delta > 0.82 ? 1 : lag)
      this.last = p.seat
      if (!p.hp) c.position.y -= cap(1 - (p.back - now) / 3050, 0, 1) * 0.81
      if (!stage.reduced) {
        c.position.y += Math.cos(this.gun.phase * 2) * 0.019 * cap(p.speed / 5, 0, 1) * (aim ? 0.18 : 1)
      }
      c.rotation.set(pitch + (stage.reduced ? 0 : 0.012 * shot), -yaw, -p.lean * 0.051, 'YXZ')
    }
    let used = 0
    for (const p of m.players) {
      const n = p.team * 6 + p.lane
      const a = (this.cast[n] ??= suit(this.yard.s, p.team))
      const e = eye(p)
      // Friendly movement can overlap in a doorway. Keep the camera out of a teammate's mask.
      const overlapping = p.team === view.team && c.position.distanceToSquared(e) < 0.49
      animateSuit(
        a,
        p,
        now,
        t,
        yaw,
        p.team === view.team && !sweep && clearShot(c.position, e),
        !sweep && p !== view && !overlapping && (!!p.hp || p.back - now > 2370),
        dt,
      )
      used |= 1 << n
    }
    this.cast.forEach((a, k) => {
      if (!(used & (1 << k))) a.root.visible = a.shadow.visible = false
    })
    this.goods.forEach(({ o, label, p }, i) => {
      o.visible = label.visible = now >= m.pickups[i]
      o.rotation.y = stage.reduced ? 0 : t * 1.82
      o.position.y = p.y + 0.72 + (stage.reduced ? 0 : Math.sin(t * 2 + i) * 0.066)
    })
    this.paint.draw(m, now)
    this.yard.sky.position.copy(c.position)
    c.updateProjectionMatrix()
    gl.render(this.yard.s, c)
    if (!sweep && view.hp)
      this.gun.draw(gl, c.aspect, view, now, dt, !!controls.player && controls.pad.aim, stage.reduced)
  }
  exit(stage: Stage) {
    this.film?.exit(stage)
    this.showing = false
    this.last = -1
  }
}
