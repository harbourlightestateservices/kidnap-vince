import { place, restrooms, shops } from '../shared/city'
import { shopInterior } from '../shared/shopRoutine'
import { Washroom } from './washroom'
import * as T from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { visiting, type Visit } from '../shared/visits'
import { Transport } from './transport'
import { clamp } from '../shared/sim'
import { names } from '../shared/data'
import { group, box, line } from './art'
import { ModelKit } from './festival/kit'
import { StreetPerson } from './street-people'
import { CrewMotion } from './stylist-motion'
import { venueSet, plaque } from './venueArt'
import { animateDisplay } from './venue-rooms'
import { GuestEnvironment } from './venue-entry'
import { daylightProgress } from './sky'
import type { Stage } from './stage'

class Companion {
  root: T.Group
  actor: T.Object3D
  motion = new CrewMotion()
  bones: Record<string, T.Object3D> = {}
  constructor(
    parent: T.Object3D,
    kit: ModelKit,
    stage: Stage,
    private i: number,
  ) {
    this.root = group(parent)
    this.actor = clone(stage.actors[i].model)
    this.actor.visible = true
    this.actor.rotation.set(0, 0, 0)
    this.actor.position.set(0, 0, 0)
    this.actor.traverse((o) => {
      if (o instanceof T.Bone) this.bones[o.name.replaceAll('.', '')] = o
      if (o instanceof T.SkinnedMesh) {
        o.frustumCulled = false
        kit.keep(o.skeleton)
      }
    })
    this.root.add(this.actor)
    plaque(kit, this.root, names[i], 0, 2.062, 0, 0.97, 0.225)
  }
  draw(v: Visit, t: number, cam: T.PerspectiveCamera) {
    this.root.visible = true
    this.root.position.set(v.x, 0, v.z)
    this.root.rotation.y = Math.PI - v.yaw
    this.root.children[1].rotation.y = cam.rotation.y - this.root.rotation.y
    if (this.bones.head) this.motion.pose(this.bones, this.actor, this.i, t, 'jog', 0, v.speed, 0)
  }
}
export class GuestRoom {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(66, 1, 0.043, 65)
  kit = new ModelKit()
  companions = new Map<number, Companion>()
  wash?: Washroom
  attendant?: StreetPerson
  private customer?: StreetPerson
  display?: T.Object3D
  environment?: GuestEnvironment
  teller?: StreetPerson
  private first = true
  private last = -1
  private start = -1
  constructor(public placeId: number) {
    const s = this.scene,
      k = this.kit,
      id = placeId
    const light = new T.DirectionalLight(0xffebd7, 2.12)
    light.position.set(4, 7, 6)
    const ambient = new T.HemisphereLight(0xfff8f2, 0xcfb7a6, 1.9)
    s.add(ambient, light)
    s.background = new T.Color(0x20374a)
    if (restrooms.includes(id)) {
      this.wash = new Washroom(k, s, id)
      return
    }
    const venue = venueSet(k, s, id)
    this.display = venue.getObjectByName('room-motion')
    const deskLamp = new T.PointLight(0xffd09a, 5.3, 8.6, 2)
    deskLamp.position.set(-1.82, 2.878, -1.98)
    s.add(deskLamp)
    this.environment = new GuestEnvironment(venue, ambient, light, deskLamp)
    const a = (this.attendant = new StreetPerson('walker', (id * 11 + 3) % 8, true))
    a.root.position.set(0, 0, -3.51)
    s.add(a.root)
    const apron = group(a.torso)
    const store = shops.indexOf(id) % 6
    box(
      apron,
      store === 0 ? 0xe6f1db : store === 1 ? 0x87382f : 0x173848,
      0,
      0.297,
      0.163,
      0.362,
      0.46,
      0.061,
      1,
    )
    if (store === 0) {
      box(apron, 0x138465, -0.091, 0.398, 0.209, 0.097, 0.032, 0.013)
      box(apron, 0x138465, -0.091, 0.398, 0.209, 0.032, 0.097, 0.011)
    }
    box(apron, 0xffcf60, 0.085, 0.44, 0.2, 0.137, 0.069, 0.018)
    const pin = group(apron)
    for (let j of [-1, 1]) line(pin, 0x264859, [j * 0.112, 0.46, 0.163], [j * 0.113, 0.55, -0.047], 0.022)
    k.pack(apron)
    if (id === 47 || id === 50 || id === 48) {
      const other = (this.teller = new StreetPerson('walker', (id + 4) % 8, true))
      s.add(other.root)
      other.root.position.set(-1.83, 0, -3.55)
    }
  }
  frame(stage: Stage, v: Visit, i: number, ts: number) {
    const t = ts * 0.001,
      dt = clamp(t - this.last, 0, 0.084),
      cam = this.camera,
      ctrl = stage.controls!
    this.last = t
    animateDisplay(this.display, stage.reduced ? 0 : ts)
    this.environment?.update(
      v.x,
      v.z,
      daylightProgress(stage.s!.world!),
      stage.s?.season ?? 0,
      ts,
      stage.reduced,
      stage.s!.world!.city?.clock,
    )
    if (this.first) this.start = t
    const info = stage.s!.world!.city!.guests!
    cam.aspect = innerWidth / innerHeight
    cam.fov =
      this.wash && cam.aspect < 0.82
        ? v.stall
          ? 84
          : Math.min(110, Math.max(78, (2 * Math.atan(0.692 / cam.aspect) * 180) / Math.PI))
        : cam.aspect < 0.74
          ? 82
          : 68
    cam.updateProjectionMatrix()
    {
      const blend = this.first ? 1 : 1 - Math.exp(-dt * 26)
      cam.position.x += blend * (v.x - cam.position.x)
      cam.position.z += blend * (v.z - cam.position.z)
      cam.position.y = 1.615 + (stage.reduced ? 0 : 0.024 * Math.sin(t * 10.6) * Math.min(1, v.speed / 3))
      cam.rotation.set(ctrl.pitch, -ctrl.yaw, 0, 'YXZ')
      if (this.wash) this.wash.update(cam, v, info, stage.reduced)
      if (this.attendant) {
        const a = this.attendant,
          look = Math.atan2(v.x, v.z + 3.51)
        a.root.rotation.y = clamp(look * 0.55, -0.56, 0.56)
        a.pose(
          t * 3.3,
          0,
          0,
          clamp(look * 0.6, -0.56, 0.56),
          0,
          0,
          !stage.reduced && t - this.start < 1.7 ? Math.sin((Math.PI * (t - this.start)) / 1.7) : 0,
        )
        if (v.menu && !stage.reduced) a.head.rotation.x += 0.036 * Math.sin(t * 10)
        this.teller?.pose(t * 3.15, 0, 0, 0.23 * Math.sin(t))
      }
      const shopper = stage.s!.world!.crossings?.find(q => q.order === v.place)
      const at = shopper && shopInterior(place(v.place), shopper)
      if (this.customer) this.customer.root.visible = false
      if (shopper && at && Math.hypot(at.x - v.x, at.z - v.z) > 0.76) {
        if (!this.customer || this.customer.id !== shopper.style) {
          this.customer?.root.removeFromParent()
          this.customer = new StreetPerson('walker', shopper.style)
          this.scene.add(this.customer.root)
        }
        const guest = this.customer
        guest.root.visible = true
        guest.root.position.set(at.x, 0, at.z)
        guest.root.rotation.y = at.yaw
        guest.pose(stage.reduced ? 0 : t * 6.4, stage.reduced || shopper.routine !== 'walk' ? 0 : .88,
          0, 0, 0, 0, 0, false, 0, -1, shopper.routine, 0, undefined, shopper.bag)
      }
      for (let j = 0; j < names.length; j++) {
        const p = info[j]
        if (
          !p ||
          j === i ||
          v.place !== p.place ||
          p.ride ||
          p.stall ||
          (p.session !== undefined &&
            stage.s!.world!.city?.sessions?.some((a) => a.id === p.session && a.stage === 'playing')) ||
          Math.hypot(p.x - v.x, p.z - v.z) < 0.51
        ) {
          const old = this.companions.get(j)
          if (old) old.root.visible = false
          continue
        }
        let other = this.companions.get(j)
        if (!other) {
          other = new Companion(this.scene, this.kit, stage, j)
          this.companions.set(j, other)
        }
        other.draw(p, t, cam)
      }
    }
    this.first = false
    stage.gl.render(this.scene, cam)
  }
  dispose() {
    this.kit.dispose()
    this.scene.clear()
    this.companions.clear()
  }
}
let room: GuestRoom | undefined
let transport: Transport | undefined
export function renderRoom(stage: Stage, ts: number) {
  const w = stage.s?.world,
    i = stage.controls?.me ?? -1
  const v = stage.s?.phase === 'WORLD' && w ? visiting(w, i) : undefined
  if (room && (!v || room.placeId !== v.place || v.ride)) {
    room.dispose()
    room = undefined
  }
  if (transport && !v?.ride) {
    transport.dispose()
    transport = undefined
  }
  if (!v) return false
  if (v.ride) {
    transport ??= new Transport(v)
    transport.frame(stage, v, ts)
  } else {
    room ??= new GuestRoom(v.place)
    room.frame(stage, v, i, ts)
  }
  return true
}
