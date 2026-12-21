import { bullFrame, castFrame, splashMs } from './activityMotion'
import { activityGear } from '../shared/party'
import * as T from 'three'
import { takeaway, buildBlock } from './stops'
import { BedroomScene } from './bedroom-scene'
import { box, ball, line, tube, group, ring } from './art'
import { prefs } from './audio'
import { metal, red, amber, cream } from './town'
import { type World, station, stopX, clamp, pi } from '../shared/sim'

import { axeCount, axeImpact, targetZ } from '../shared/activities'
import { axeModel, showAxes } from './axes'

export class Equipment {
  private bedroom?: BedroomScene
  private otherGear: T.Group[] = []
  private handAt = new T.Vector3()
  otherPlayers(w: World, actors: import('./actors').Actor[], bodies: T.Group[], now: number) {
    for (let i = 0; i < actors.length; i++) {
      const body = bodies[i],
        p = w.people[i],
        joint = actors[i].j.handL
      const id = activityGear(w,p)
      const mesh = (this.otherGear[i] ??= group(body))
      mesh.visible =
        body.visible && !!joint && id > 0 && id < 8 && (id !== 4 || (p.tries < axeCount && now > p.until))
      if (!mesh.visible) continue
      if (mesh.userData.id !== id) {
        mesh.clear()
        mesh.userData.id = id
        if (id % 2) takeaway(mesh, id)
        if (id === 2) {
          box(mesh, 0x632ea3, 0, 0.06, 0.09, 0.09, 0.116, 0.37, 1)
          box(mesh, 0x22c8e9, 0, 0.109, 0.09, 0.104, 0.023, 0.305)
          box(mesh, 0xffba39, 0, 0.055, 0.282, 0.08, 0.078, 0.041)
          line(mesh, metal, [0, 0.06, 0], [0, -0.079, 0], 0.026)
        }
        if (id === 4) {
          axeModel(mesh)
          mesh.rotation.x = 0.48
        }
        if (id === 6) {
          line(mesh, metal, [0, -0.1, -0.2], [0, 0.48, 1.62], 0.013)
          tube(mesh, amber, 0, 0, 0.11, 0.05, 0.054).rotation.z = pi / 2
        }
      }
      mesh.rotation.x = id === 4 ? 0.48 : id === 2 ? -p.pitch : 0
      if (id === 6 && !prefs.motion) mesh.rotation.x = -castFrame(p, now).swing
      mesh.position.copy(body.worldToLocal(joint.getWorldPosition(this.handAt)))
      mesh.position.y -= 0.056
    }
  }
  blocks = new Map<number, ReturnType<typeof buildBlock>>()
  hand: T.Group
  private crank?: T.Group
  private spray: T.Group
  float: T.Group
  laser: T.Group
  rodTip = new T.Vector3()
  direction = new T.Vector3()
  up = new T.Vector3(0, 1, 0)
  fishingLine: T.Mesh
  ripples: T.Group
  catch: T.Group
  sight: T.Group
  private prepared = -1
  private mint = new T.MeshBasicMaterial({ color: 0x69ffcc })
  item = -1
  constructor(
    public scene: T.Scene,
    public camera: T.PerspectiveCamera,
    public full: boolean,
  ) {
    this.hand = group(camera)
    this.float = group(scene)
    ball(this.float, red, 0, 0.14, 0, 0.105, 0.19, 0.105)
    tube(this.float, cream, 0, 0.132, 0, 0.112, 0.076)
    tube(this.float, metal, 0, 0.35, 0, 0.026, 0.24)
    ball(this.float, 0xffdc17, 0, 0.475, 0, 0.063, 0.094, 0.063)
    this.ripples = group(scene)
    for (let j = 0; j < 2; j++) ring(this.ripples, 0x9eecea, 0, 0, 0, 1, 0.019).rotation.x = pi / 2
    this.spray = group(scene)
    for (let j = 0; j < 10; j++) {
      const a = (2 * pi * j) / 10
      ball(this.spray, j % 2 ? 0xe4ffff : 0x81dcf6, Math.sin(a), 0.53 + 0.22 * (j % 3), Math.cos(a), 0.071, 0.12, 0.071)
    }
    this.fishingLine = tube(scene, 0xf7ffdc, 0, 0, 0, 0.009, 1)
    this.catch = group(camera)
    ball(this.catch, 0x49a6ac, 0, 0, 0, 0.183, 0.077, 0.054)
    ball(this.catch, cream, 0, -0.027, 0, 0.152, 0.048, 0.052)
    for (const d of [-1, 1]) {
      ball(this.catch, 0x238b94, -0.201, d * 0.036, 0, 0.081, 0.037, 0.017).rotation.z = -d * 0.6
      ball(this.catch, metal, 0.116, 0.018, d * 0.046, 0.014)
    }
    this.laser = group(camera)
    const beam: T.Mesh = line(this.laser, 0xff379c, [0.171, -0.156, -0.746], [0, 0, -39], 0.013)
    beam.material = new T.MeshBasicMaterial({ color: 0xff46ab })
    this.sight = group(scene)
    const bead: T.Mesh = ball(this.sight, cream, 0, 0, 0, 0.052)
    const reticle: T.Mesh = ring(this.sight, cream, 0, 0, 0, 0.12, 0.018)
    bead.material = reticle.material = this.mint
  }
  grip(a: T.Group, id: number) {
    const wide = id === 3 || id === 7
    const cup = id === 1 || id === 5
    const h = group(
      a,
      wide ? 0.051 : cup ? 0.039 : 0.017,
      wide ? -0.066 : cup ? -0.033 : id === 6 ? -0.126 : -0.102,
      id === 2 ? 0.122 : id === 6 ? 0.012 : 0.026,
    )
    const skin = 0xd9946d
    ball(h, skin, 0.018, 0, 0.017, 0.055, 0.061, 0.047)
    line(h, 0xbf805e, [0.026, -0.019, 0.029], [0.124, -0.245, 0.343], 0.055)
    for (let j = 0; j < 4; j++) {
      const x = -0.016 - j * 0.002
      const y = 0.027 - j * 0.022
      ball(h, skin, x, y, 0.026, wide || cup ? 0.058 : 0.043, 0.014, 0.018).rotation.z = -0.08
    }
    ball(h, 0xe5a179, 0.023, 0.041, 0.041, 0.019, 0.042, 0.021).rotation.z = 0.83
  }
  release() {
    this.bedroom?.root.removeFromParent()
    for (const item of this.otherGear) item?.removeFromParent()
    for (const q of this.blocks.values()) {
      q.charter?.dispose()
      q.root.removeFromParent()
    }
    this.hand.removeFromParent()
    this.sight.removeFromParent()
    this.mint.dispose()
    this.float.removeFromParent()
    this.ripples.removeFromParent()
    this.spray.removeFromParent()
    this.fishingLine.removeFromParent()
    this.catch.removeFromParent()
    ;(this.laser.children[0] as T.Mesh<T.BufferGeometry, T.Material>).material.dispose()
    this.laser.removeFromParent()
  }
  update(w: World, i: number, now: number) {
    if (w.step === 'house' && !this.bedroom) {
      this.bedroom = new BedroomScene()
      this.scene.add(this.bedroom.root)
    }
    this.bedroom?.update(w, i, prefs.motion ? 0 : now)
    const p = w.people[i],
      k = w.stop
    for (let j = Math.max(1, w.trip - 1); j <= Math.min(this.full ? 9 : 2, w.trip + 1); j++) {
      if (!this.blocks.has(j)) this.blocks.set(j, buildBlock(this.scene, j, !this.full && j === 2 ? 9 : j))
    }
    for (const [j, a] of this.blocks) {
      a.root.visible = Math.abs(stopX(j) - p.x) < 95
      if (!a.root.visible) continue
      a.charter?.update(w, now, prefs.motion)
      a.targets.forEach((target, n) => {
        const active = k === 4 && !!w.goal && (w.step === 'activity' || w.step === 'places')
        showAxes(target, w.people[n], active ? (now - w.goal) / 1000 : -1)
      })
      a.bulls.forEach((q, n) => {
        const motion = bullFrame(w, w.people[n], now)
        q.rotation.z = motion.roll
        q.rotation.x = prefs.motion ? 0 : motion.pitch
      })
    }
    const preparing = w.step === 'activity' && p.inside && w.goal && k % 2 && p.carry < 0
    const prepared = preparing ? p.tries : 5
    const id = preparing ? k : activityGear(w,p)
    if (this.item !== id || this.prepared !== prepared) {
      this.prepared = prepared
      this.item = id
      this.hand.clear()
      this.crank = undefined
      const a = this.hand
      a.rotation.set(0, 0, 0)
      a.position.set(Math.min(id === 4 ? 0.281 : 0.243, this.camera.aspect * 0.25), -0.225, -0.49)
      if (id > 0) {
        if (id % 2) takeaway(a, id, prepared)
        if (id === 2) {
          box(a, 0x632ea3, 0, 0, 0, 0.108, 0.136, 0.43, 1)
          box(a, 0x22c8e9, 0, 0.061, 0, 0.113, 0.025, 0.351)
          tube(a, amber, 0, 0, -0.222, 0.048, 0.086).rotation.x = pi / 2
          box(a, 0x372c60, 0, -0.098, 0.125, 0.051, 0.157, 0.063, 1)
          a.rotation.y = 0.238
        }
        if (id === 4) axeModel(a)
        if (id === 6) {
          line(a, metal, [0, -0.2, 0.25], [0.12, 0.38, -1.78], 0.014)
          line(a, 0x995228, [0, -0.184, 0.197], [0.023, -0.079, -0.17], 0.026)
          tube(a, amber, -0.026, -0.069, -0.23, 0.053, 0.077).rotation.z = pi / 2
          this.crank = group(a, -0.07, -0.069, -0.23)
          line(this.crank, metal, [0, 0, 0], [-0.01, 0.062, 0.046], 0.009)
          tube(this.crank, cream, -0.031, 0.062, 0.046, 0.013, 0.043).rotation.z = pi / 2
          ring(a, cream, 0.12, 0.38, -1.78, 0.022, 0.006)
        }
        if (id === 8) {
          a.position.set(0.086, -0.232, -0.56)
          line(a, 0x78422e, [-0.25, -0.21, -0.03], [-0.19, -0.082, 0], 0.028)
          line(a, 0x78422e, [0.086, -0.21, -0.03], [0.027, -0.082, 0], 0.028)
          line(a, 0xd9aa66, [-0.19, -0.082, 0], [0.027, -0.082, 0], 0.027)
        }
        this.grip(a, id)
      }
    }
    if (preparing) {
      const turn = k === 5 ? p.energy - 0.5 : k === 7 ? p.extra - 0.5 : 0
      this.hand.position.x = Math.min(0.242, this.camera.aspect * 0.23) + turn * 0.12
      this.hand.rotation.z = !prefs.motion && k === 3 ? 0.17 * Math.sin(p.energy * 2 * pi) : 0
    }
    const shot = p.firedAt === undefined ? -1 : now - p.firedAt
    this.laser.visible = id === 2 && shot >= 0 && shot < 150
    if (id === 2) {
      this.hand.rotation.x = 0.235 + (this.laser.visible && !prefs.motion ? 0.073 * (1 - shot / 150) : 0)
      this.hand.position.x = Math.min(0.243, this.camera.aspect * 0.24)
    }
    if (id === 8) {
      const bull = bullFrame(w, p, now)
      this.hand.rotation.x = prefs.motion ? 0 : -bull.pitch * 0.62
      this.hand.rotation.z = prefs.motion ? 0 : -bull.roll * 0.62
    }
    this.hand.visible = id !== 4 || (p.until <= now && p.tries < axeCount)
    this.sight.visible = id === 4 && p.tries < axeCount && now >= p.until
    if (this.sight.visible) {
      const lane = station(w, i).x
      const { dx, height, forward } = axeImpact(
        { x: p.x, z: p.z, yaw: -this.camera.rotation.y, pitch: this.camera.rotation.x },
        lane,
      )
      this.sight.visible = forward && Math.abs(dx) < 1.04 && height > 0.12 && height < 3.55
      this.sight.position.set(lane + dx, height, targetZ - 0.095)
    }
    this.float.visible = id === 6 && p.work > 0
    this.fishingLine.visible = this.float.visible
    this.ripples.visible = this.spray.visible = false
    if (id === 6 && !this.float.visible) {
      this.hand.rotation.x = this.hand.rotation.z = 0
      this.hand.position.y = -0.225
    }
    this.catch.visible = id === 6 && p.tag.startsWith('Landed') && now < p.until + 530
    if (this.catch.visible) {
      const progress = clamp((now - p.until + 820) / 1350, 0, 1)
      this.catch.scale.setScalar(0.78 + p.progress * 0.055)
      this.catch.position.set(-0.1, prefs.motion ? -0.06 : -0.25 + 0.28 * Math.sin(pi * progress), -0.82)
      this.catch.rotation.z = prefs.motion ? 0 : 0.22 * Math.sin(progress * 14)
    }
    if (this.float.visible) {
      const cast = castFrame(p, now)
      const swing = prefs.motion ? 0 : cast.swing
      this.hand.rotation.x = swing
      this.hand.rotation.z = swing * 0.26
      this.hand.position.y = -0.225 + swing * 0.14
      if (this.crank) this.crank.rotation.x = prefs.motion ? 0 : cast.crank
      this.hand.localToWorld(this.rodTip.set(0.12, 0.38, -1.78))
      if (!cast.released) {
        this.float.position.copy(this.rodTip)
        this.float.position.y -= 0.63
      } else {
        this.float.position.set(
          p.x + Math.sin(p.angle) * cast.distance,
          cast.height,
          p.z - Math.cos(p.angle) * cast.distance,
        )
      }
      this.ripples.visible = cast.flight === 1
      if (this.ripples.visible) {
        this.ripples.position.set(this.float.position.x, 0.082, this.float.position.z)
        this.ripples.children.forEach((r, j) => {
          const phase = ((now - (p.firedAt ?? 0) - splashMs) / (now > p.until ? 900 : 1600) + j / 2) % 1
          r.scale.setScalar(0.19 + phase * 0.68)
        })
        this.spray.visible = !prefs.motion && cast.splash < 1
        this.spray.position.copy(this.ripples.position)
        const spread = 0.18 + 0.58 * cast.splash
        this.spray.scale.set(spread, 2.8 * cast.splash * (1 - cast.splash), spread)
      }
      const to = this.direction.copy(this.float.position)
      to.y += 0.46
      this.fishingLine.position.lerpVectors(this.rodTip, to, 0.5)
      this.fishingLine.scale.y = to.sub(this.rodTip).length()
      this.fishingLine.quaternion.setFromUnitVectors(this.up, to.normalize())
    }
  }
}
