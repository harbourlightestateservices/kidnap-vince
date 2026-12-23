import { roadSpeech } from './audio'
import { SurpriseCamera, surpriseShot } from './quay-camera'
import { QuayPickup } from './quay-pickup'
import {Mountain} from './mountain'
import {ridgeZ} from '../shared/blocks'
import {rideHandling} from '../shared/road'
import { followTransform, RoadMotion, seatRecoil } from './road-motion'
import {Mirror} from './mirror'
import {Districts} from './districts'
import { homeCamera } from './bedroom-scene'
import { releaseStreets } from './street-lifetime'
import { Equipment } from './equipment'
import { circuit, hallSightline } from './circuit'
import { kart as buildKart, animateKart, kartCamera, kartPose, kartLineup } from './kart-model'
import { JailView } from './jail'
import { IncidentView } from './incident'
import { skiHeight } from './hiding'
import { bullFrame, castFrame, castPitch, tossFrame } from './activityMotion'
import { ridePose } from './rodeo-motion'
import { shieldDuration } from '../shared/signal'
import { drivewayHeight } from '../shared/getaway'
import { TrafficView, serviceAlleys, pursuitCamera } from './getaway'
import { enterShelter, hideCamera } from './hideScene'
import { MotorPool } from './fleet'
import { atWheel, chairAt, seatHeight, vehicleIndex, vehicleOf } from '../shared/fleet'
import { PartyView, posture } from './party'
import { Patrol } from './patrol'
import { WheelHands } from './first-person-hands'
import { tailoredLayer } from './wardrobe-layers'
import { decodeStyle } from '../shared/style'
import { fixtureLights } from './ambience-surfaces'
import { finishPrograms } from './program-cache'
import { prepareLighting, updateLighting } from './lighting'
import { axeViewOffset } from '../shared/activities'
import { deckFrame, stepAboard, voyageShot } from './charter-motion'
import { footing } from '../shared/footing'
import * as T from 'three'
import type { Stage } from './stage'
import type { Controls } from './drive'
import { active, colors, marks, names, rides, type RoomState } from '../shared/data'
import {
  arrestAge,
  dist,
  pads,
  stopX,
  visible,
  angle,
  clamp,
  pavement,
  local,
  seatAt,
  eye,
  grid,
  pi,
  bell,
  type World,
} from '../shared/sim'
import { group, box, ball, tube, shade, ring } from './art'
import { plate, vanAsset, streets, metal, amber, cream, red, finish } from './town'

import { DialogueCamera, walkerScale, type FrameSubject } from './dialogue'
import { GiftScene } from './giftScene'
export class Simulator {
  scene = new T.Scene()
  cam = new T.PerspectiveCamera(71, 1, 0.027, 170)
  jail = new JailView(this.scene)
  incident = new IncidentView(this.scene, this.cam)
  inJail = false
  sun = new T.DirectionalLight(0xffebcd, 2.33)
  ambient = new T.HemisphereLight(0xe4f4ff, 0xe4d7cf, 1.78)
  traffic = new TrafficView(this.scene)
  gifts = new GiftScene(this.scene)
  town = group(this.scene)
  districts=new Districts(this.scene)
  kartHall = group(this.scene)
  kartCourse?: ReturnType<typeof circuit>
  private dialogue=new DialogueCamera()
  private mirror=new Mirror()
  private hills=new Mountain()
  private motion=new RoadMotion(this.scene)
  vehicle = group(this.scene)
  motorPool = new MotorPool(this.scene)
  partyView = new PartyView(this.scene, this.cam)
  banner = group(this.scene)
  van?: Awaited<ReturnType<typeof vanAsset>>
  karts: ReturnType<typeof buildKart>[] = []
  outside = group(this.scene)
  private quay?: QuayPickup
  private reveal?: SurpriseCamera
  response = new Patrol(this.scene)
  grip?: WheelHands
  people = names.map(() => group(this.scene))
  labels = names.map((name, j) =>
    plate(this.scene, marks[j] + '   ' + name, 0, 0, 0, 0.81, 0.205, 0, '#152836', colors[j]),
  )
  shade = names.map(() => {
    const a = group(this.scene)
    shade(a, 0, 0, 0.38, 0.28, 0.02)
    return a
  })
  equipment?: Equipment
  active = false
  private loadedVan: Promise<void>
  private streetSeason = -1
  private palette?: ReturnType<typeof streets>
  key = ''
  mode = ''
  last = 0
  switchAt = 0
  private inSeat = false
  from = new T.Vector3()
  position = new T.Vector3()
  azimuth = 0
  previous = 0
  arrivals = new T.Vector3()
  constructor(public stage: Stage) {
    const s = this.scene
    s.background = new T.Color(0xa5d6f5)
    s.fog = new T.Fog(0xd8e5ea, 54, 147)
    s.add(this.ambient, this.sun, this.sun.target, this.cam)
    plate(this.banner, 'SURPRISE, VINCE!', 0, 3.1, 0, 5.99, 0.98, 0, '#7f3328')
    for (const d of [-1, 1]) tube(this.banner, metal, d * 3, 1.529, 0, 0.041, 3.058)
    // The party banner uses the same lit bulbs as the venue marquees. This
    // prepares their shader before a chase camera pans past the first signs.
    const bulbs = group(this.banner)
    for (const y of [2.596,3.602]) {
      for (let n=-9;n<=9;n++) ball(bulbs,n%3?0xffe8a1:0x3be3ff,n*.315,y,.042,.054)
    }
    finish(bulbs,false)
    fixtureLights(bulbs)
    this.banner.position.z = -7.55
    this.sun.castShadow = true
    Object.assign(this.sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 0.1, far: 95 })
    this.sun.shadow.camera.updateProjectionMatrix()
    this.sun.shadow.mapSize.set(1536, 1536)
    this.sun.shadow.normalBias = 0.018
    this.sun.shadow.bias = -0.00031
    this.loadedVan = vanAsset(this.vehicle)
      .then((a) => { this.van = a })
      .catch(() => {
        box(this.vehicle, cream, 0, 0.37, 0, 2, 0.4, 5.2)
        plate(this.vehicle, 'VAN • ASSET MISSING', 0, 1, 2.62, 1.9, 0.43)
      })
  }
  private buildStreets(season: number) {
    if (this.streetSeason === season) return
    if (this.palette) this.palette.change(season)
    else {
      this.palette = streets(this.town, season)
      serviceAlleys(this.town)
    }
    this.streetSeason = season
  }

  // Prepare the real road, van flashers, mirror and skinned body shaders.
  // No actors have to leave the lobby scene or become visible to do this.
  async prepare(season: number) {
    const { gl, economy, actors } = this.stage
    this.buildStreets(season)
    prepareLighting(this.scene, economy)
    this.mirror.attach(this.cam)
    this.response.prepare()
    const before = gl.shadowMap.enabled
    const prior = new Set(gl.info.programs || [])
    // The voted sleeve uses skinned RGB cloth. The base cast is RGBA, so
    // compiling just the character still stalls the first dressed frame.
    const sample = actors[0].surface && tailoredLayer(actors[0].surface, actors[0].name, decodeStyle(), 0xffd145)
    let ready
    try {
      gl.shadowMap.enabled = !economy
      ready = Promise.all([
        gl.compileAsync(this.scene, this.cam),
        gl.compileAsync(actors[0].root, this.cam, this.scene),
      ])
    } finally {
      gl.shadowMap.enabled = before
      if (sample) {
        sample.removeFromParent()
        sample.userData.customShape?.dispose()
      }
    }
    const warm = () => (!this.active && this.stage.available && !document.hidden)
    const cache = () => warm() ? gl.info.programs || [] : []
    await ready
    finishPrograms(prior, cache)
    // The vehicle model may finish transferring after the street is built.
    await this.loadedVan
    if (!warm() || !this.van) return
    const earlier = new Set(cache())
    const shadows = gl.shadowMap.enabled
    try {
      gl.shadowMap.enabled = !this.stage.economy
      ready = Promise.all([gl.compileAsync(this.vehicle, this.cam, this.scene)])
    } finally {
      gl.shadowMap.enabled = shadows
    }
    await ready
    finishPrograms(earlier,cache)
  }

  enter(s: RoomState) {
    const w = s.world!,
      code = [s.scene, s.props.length].join()
    if (this.equipment && this.equipment.full !== s.full) {
      this.equipment.release()
      this.equipment = undefined
    }
    this.active = true
    this.stage.actors.forEach((a, i) => {
      this.people[i].add(a.root)
      a.root.visible = true
      a.root.position.set(0, 0, 0)
      a.root.scale.setScalar(1)
      a.root.rotation.set(0, 0, 0)
      this.people[i].position.set(w.people[i].x, 0, w.people[i].z)
    })
    this.stage.canvas.style.background = 'none'
    this.buildStreets(s.season)
    if (code !== this.key) {
      this.key = code
      releaseStreets(this.outside)
      this.quay = new QuayPickup(this.outside,s.scene)
      if (s.props.length) {
        const table = group(this.outside, 4.36, 0.14, 1.01 + 0.43 * (s.props.length - 1))
        box(table, 0xa37452, 0, 0.718, 0, 0.82, 0.082, 0.86 * s.props.length)
        for (const d of [-1, 1])
          box(table, metal, 0, 0.34, d * (s.props.length * 0.43 - 0.16), 0.7, 0.7, 0.067)
      }
    }
  }
  exit() {
    if (!this.active) return
    this.active = false
    this.mode = ''
    this.stage.gl.shadowMap.enabled = false
    for (const a of this.stage.actors) this.stage.scene.add(a.root)
    this.people.forEach((p) => (p.rotation.x = 0))
    this.stage.key = ''
    this.stage.painted = ''
  }
  frame(s: RoomState, c: Controls, ts: number) {
    const w = s.world!,
      v = w.van,
      stage = this.stage,
      cam = this.cam
    const arriving = !this.active
    if (arriving) this.enter(s)
    const dt = clamp(ts - this.last, 1, 110),
      f = arriving ? 1 : 1 - Math.exp(-dt / 57)
    this.last = ts
    const subject = c.gallery.subject(s,c.me),
      p = w.people[subject]
    const own = subject === c.me
    const hiding = w.raid?.hiding?.[subject]
    const now = c.clock(),
      ride = w.ride || 0
    this.vehicle.visible = !ride
    this.motorPool.root.visible = !!ride
    if (ride) this.motorPool.update(w, dt, f)
    const modelFor = (seat: number) => (ride ? (this.motorPool.models[vehicleIndex(w, seat)] ?? this.motorPool.models[0] ?? this.vehicle) : this.vehicle)
    const seated = p.seat >= 0,
      kart = p.kart >= 0
    const lineup = w.stop === 0 && w.step === 'places' && !w.raid
    this.quay?.update(w,stage.reduced?0:ts,subject===5)
    this.banner.visible = w.join && w.step === 'meet'
    const framing = !seated && w.city?.photoPins?.[subject] !== undefined
    this.districts.update(w,p,stage.economy,stage.reduced?0:ts,framing)
    const dusk = w.stop === 9
    ;(this.scene.background as T.Color).setHex(dusk ? 0xd69b84 : 0xa5d6f5)
    this.sun.color.setHex(dusk ? 0xfea473 : 0xffebcd)
    const room = p.x > 81 && p.z > -24.6
    const indoor = (p.x > 14.4 && p.x < 81 && p.z > -24.6) || (room && w.stop !== 6)
    // Keep the venue code in this client build. A lost chunk mid-session used to leave
    // guests looking at water for every remaining stop. Still build geometry on demand.
    if (!this.equipment && (w.step !== 'meet' || p.x > 32)) {
      this.equipment = new Equipment(this.scene, cam, s.full)
    }

    const rodeo = p.inside && w.step === 'activity' && w.stop === 8
    const tagging = p.inside && w.step === 'activity' && w.stop === 2 && !!w.goal && now >= w.goal
    const mount = rodeo && !p.finish
    const thrown = rodeo && p.finish ? tossFrame(p,now,stage.reduced):undefined
    const saddle = bullFrame(w, p, now)
    const charter = w.stop === 6 ? deckFrame(w, now, stage.reduced) : undefined
    const pursuit = w.raid?.pursuit
    const tail = p.seat >= 0 && pursuit?.roads?.[vehicleIndex(w, p.seat)]
    const cut = surpriseShot(w,subject,now,stage.reduced)
    const roadFilm=!!tail&&(now<w.raid!.searchAt||!!tail.hide)
    const marine = w.raid?.pursuit?.kind === 'sea' ? w.raid.pursuit : undefined
    const ski = marine?.boarded[subject] ? marine.craft[subject] : undefined
    const fishing = p.inside && !!charter
    const deck = charter?.y ?? 0
    const pullback = fishing && charter!.cinematic
    const heading = ski ? ski.yaw : seated ? vehicleOf(w, p.seat).yaw : kart ? p.angle : 0
    // Cold resumes may start across town, far outside the kart sightline.
    // The indoor course is independent of the public harbour exterior.
    const nearHall = kart || hallSightline(p, 4)
    if (nearHall && !this.karts.length && (w.step !== 'meet' || v.z < -12 || p.x > 10)) {
      this.kartCourse = circuit(this.kartHall, stage.low || stage.software)
      this.karts = names.map((_, k) => buildKart(this.kartHall, k))
    }
    this.kartHall.visible = kart || hallSightline(p)
    if (this.kartHall.visible) this.kartCourse?.update(w,p,now,stage.reduced)
    stage.gl.shadowMap.enabled = !stage.economy && !indoor
    this.sun.position.set(p.x - 21, 36, p.z - 17)
    this.sun.target.position.set(p.x, 0, p.z)
    this.sun.intensity = indoor ? 0.54 : dusk ? 1.36 : 2.38
    this.ambient.intensity = indoor ? 2.26 : dusk ? 1.12 : 1.76
    if (room && w.stop === 9) {
      this.sun.intensity = 0.26
      this.ambient.intensity = 0.96
      this.ambient.color.setHex(0xffc68e)
    } else this.ambient.color.setHex(0xe4f4ff)
    if (room && w.stop === 2) this.ambient.intensity = 1.25
    cam.aspect = innerWidth / innerHeight
    const lane = p.inside && w.step === 'activity' && w.stop === 4
    cam.fov = lane ? (cam.aspect < .84 ? 64 : 50) : cam.aspect < 0.84 ? 88 : 71
    cam.updateProjectionMatrix()
    const mode = [
      subject,
      w.step === 'road' ? 'street' : w.trip,
      !!w.jail,
      !!ski,
      rodeo,
      p.seat,
      p.kart,
      p.inside,
      w.step === 'squad',
    ].join()
    if (mode !== this.mode) {
      // A seat has a moving coordinate system. Blending from the previous
      // world-space eye clips through the cabin or points at the old road.
      // Keep the on-foot ease, while seats switch with a short scene reveal.
      const riding = seated || kart || !!ski
      const blend = this.mode && !this.inSeat && !riding && this.inJail === !!w.jail
      this.switchAt = blend ? ts : ts - 1000
      this.inSeat = riding
      this.inJail = !!w.jail
      this.mode = mode
      this.from.copy(cam.position)
      this.previous = cam.rotation.y
      this.azimuth = heading
    }
    const u = clamp((ts - this.switchAt) / (stage.reduced ? 104 : 658), 0, 1),
      e = u * u * (3 - 2 * u)
    followTransform(
      this.vehicle,
      this.arrivals.set(v.x, w.raid?.pursuit?.roads?.[0]?.hide ? drivewayHeight(v.z,w.raid.pursuit.roads[0].hide!.door) : 0.008, v.z),
      -v.yaw,
      f,
    )
    this.motion.update(w,this.vehicle,this.motorPool.models,dt,now,p.seat,stage.reduced,stage.low||stage.software)
    if (this.van) {
      const { hinges, slide, wheels, steering } = this.van
      if (steering) {
        steering.rotation.z +=
          (-0.89 * (w.step === 'road' || w.step === 'hunt' ? w.wheel || 0 : 0) - steering.rotation.z) * f
      }
      hinges.forEach((h, j) => {
        const d = (j ? 1 : -1) * (w.doors[j] ? 1.21 : 0)
        h.rotation.y += clamp(d - h.rotation.y, -dt * 0.0036, dt * 0.0036)
      })
      slide.position.z += clamp((w.doors[2] ? 1.92 : 0) - slide.position.z, -dt * 0.0035, dt * 0.0035)
      slide.position.x = Math.min(1, slide.position.z * 7) * 0.184
      for (const tire of wheels){
        tire.rotation.x -= v.speed * dt * .0027
        if(tire.position.z<0){
          tire.rotation.order='YXZ'
          tire.rotation.y+=(-.37*(v.steering??w.wheel??0)-tire.rotation.y)*f
        }
      }
    }
    this.karts.forEach((obj, k) => {
      const rider = w.people.find((a) => a.kart === k)
      const q = rider || w.raid?.karts.find((a) => a.kart === k)
      const to = q || grid(k)
      obj.visible = w.step === 'race' ? !!rider && (!rider.finish || !!p.finish) : !!q || (!w.stop && w.step !== 'return')
      if (obj.visible && this.kartHall.visible)
        animateKart(obj, rider, dt, now - w.trackStart, rider === p && !lineup, stage.reduced)
      followTransform(obj, this.arrivals.set(to.x, 0.022, to.z), -(q ? q.angle : pi / 2),
        !q || obj.position.x === 0 ? 1 : f)
    })
    for (let i = 0; i < 6; i++) {
      const a = stage.actors[i],
        q = w.people[i],
        g = this.people[i],
        sitting = q.seat >= 0,
        driving = q.kart >= 0,
        chair = chairAt(ride, Math.max(0, q.seat)),
        vehicle = modelFor(q.seat)
      const hide = w.raid?.hiding?.[i]
      g.visible =
        (active(s.players[i]) || !!w.jail?.prisoners.includes(i)) &&
        (!!hide ||
          (i === subject
            ? !!cut || lineup || roadFilm || pullback || (thrown?.pull??0)>.243
            : dist(p, q) > (seated ? 0.39 : kart ? 1.21 : 0.79)))
      if (driving && w.step === 'race' && !p.finish && q.finish) g.visible = false
      if (w.step === 'house' && (p.inside || q.inside)) g.visible = false
      if (
        g.visible &&
        Math.hypot(g.position.x - cam.position.x, g.position.z - cam.position.z) < 0.54 &&
        !seated &&
        !kart
      )
        g.position.set(q.x, 0.13, q.z)
      const pad = this.shade[i]
      pad.visible = g.visible && !sitting && !driving && !q.swimming
      if (!g.visible) continue
      const rider = w.step === 'activity' && w.stop === 8 && q.inside
      const bull=rider&&!q.finish
      const off=rider&&q.finish?tossFrame(q,now,stage.reduced):undefined
      if(g.userData.riding&&!rider)g.rotation.x=0
      g.userData.riding=rider
      const jet = marine?.boarded[i] ? marine.craft[i] : undefined
      const boarding = charter && q.inside && !jet ? stepAboard(w, i, charter) : undefined
      const elev = jet
        ? skiHeight(i, now, stage.reduced) - 0.16
        : marine && (!w.raid!.escaped?.[i] || w.people[i].ring?.kind === 'swat')
          ? 0.55
          : sitting
            ? seatHeight[ride] - 1.416
            : driving
              ? -0.112
              : bull
                ? 0.994
                : w.stop === 6 && q.inside
                  ? deck
                  : footing(q) || 0.025
      let body = jet
        ? jet.yaw
        : sitting
          ? vehicleOf(w, q.seat).yaw + chair.yaw
          : driving
            ? q.angle
            : rider
              ? pi
              : q.yaw
      if (sitting) {
        g.position.set(chair.x, elev, chair.z).applyQuaternion(vehicle.quaternion).add(vehicle.position)
      } else if (driving && this.karts[q.kart]) {
        const kart = this.karts[q.kart]
        g.position.set(0,0,.109).applyQuaternion(kart.quaternion).add(kart.position)
        g.position.y = elev
        g.rotation.y = pi + kart.rotation.y
      } else if (jet) {
        // Attach the rider and camera to the same craft transform, including at full throttle.
        g.position.set(jet.x, elev, jet.z)
        g.rotation.y = pi - jet.yaw
      } else if (boarding) {
        g.position.set(boarding.x, boarding.y, boarding.z)
        body = boarding.yaw
      }
      else if (off)
        g.position.set(q.x+off.x,.994+off.lift,q.z-.137*off.seat)
      else if (bull)
        g.position.set(q.x-(stage.reduced?0:.15*q.energy),.994,q.z)
      // Represent the same pose used by the current frame's tag ray.
      else g.position.lerp(this.arrivals.set(q.x, elev + (q.lift || 0), q.z), tagging && q.inside ? 1 : f)
      if (!driving) g.rotation.y += angle(pi - body - g.rotation.y) * f
      pad.position.copy(g.position)
      pad.position.y -= q.lift || 0
      if(rider)pad.position.y=.679
      a.fit(s.players[i].gear, i === 5 && !w.join ? -1 : s.outfit, s.players[i].style)
      const playing = w.step === 'activity' && q.inside
      a.animate(
        stage.reduced ? 0 : ts / 1000 + i * 1.721,
        rider
          ? 'bull'
          : playing && w.stop === 2
            ? 'tag'
            : playing && w.stop === 4
              ? 'throw'
              : playing && w.stop === 6 && q.carry === 6
                ? 'fish'
                : sitting || driving
                  ? 'sit'
                  : q.speed > 0.1 || boarding?.speed
                    ? 'jog'
                    : w.step === 'places' && s.order[0] === names[i]
                      ? 'cheer'
                      : 'idle',
        bull && !stage.reduced ? .55*q.energy+.42*q.work : 0,
        boarding?.speed ?? q.speed,
        q.lift || 0,
      )
      if (hide?.inside) {
        enterShelter(a, g, hide, q, now)
        pad.visible = g.visible
        pad.position.set(g.position.x, elev, g.position.z)
      } else {
        posture(a, g, q, i, w, now)
        if (a.streetReach && pad.visible && q.stance !== 'prone') {
          const floor = pad.position.y
          pad.position.copy(a.model.position).applyQuaternion(g.quaternion).add(g.position)
          pad.position.y = floor
        }
      }
      if (jet && a.j.head) {
        a.j.chest.rotation.x = 0.24
        for (const d of ['L', 'R']) {
          a.j['thigh' + d].rotation.x = -1.34
          a.j['shin' + d].rotation.x = 1.58
          a.j['upper_arm' + d].rotation.x = -0.92
          a.j['forearm' + d].rotation.x = -0.46
        }
      }
      if(g.userData.passenger&&!sitting) {
        g.rotation.x=0
        g.rotation.order='XYZ'
      }
      g.userData.passenger=sitting
      g.rotation.z = 0
      if(sitting){
        g.rotation.order='YXZ'
        g.rotation.x=-vehicle.rotation.x
        g.rotation.z=-vehicle.rotation.z
        const line = w.voice, chat = line?.car
        if (chat && !stage.reduced && a.j.head && w.step === 'road' && now < line.until &&
            !w.raid && !w.incident && !w.jail && !q.phone?.talk && (chat.speaker === i || chat.listener === i)) {
          const speaking = i === chat.speaker
          const friend = w.people[speaking ? chat.listener : chat.speaker]
          const span = clamp(Math.min(now - line.id, line.until - now) / 330, 0, 1)
          const side = chairAt(ride, Math.max(0, friend.seat)).x - chair.x
          const level = speaking ? roadSpeech(i) : 0
          const glance = span * (atWheel(w, q.seat) ? 0.13 : 0.35)
          if (vehicleIndex(w, friend.seat) === vehicleIndex(w, q.seat)) a.j.head.rotation.y -= glance * Math.sign(side)
          a.j.head.rotation.x += span * (speaking ? 0.083 * level : 0.048 * Math.sin((now - line.id) * 0.009))
          if (speaking && a.expression) a.expression.y += level * (i === 0 ? 0.003 : 0.009)
        }
      }
      if (driving && this.karts[q.kart])
        kartPose(a,this.karts[q.kart],q,now-w.since,stage.reduced,lineup&&s.order[0]===names[i])
      if (rider) ridePose(a, g, q, bullFrame(w, q, now), off, stage.reduced)
      if (cut && (i===5 || i===cut.lead)) a.celebrate(cut.t*2.52, i===5 ? 2 : 0, false)
      if(playing&&w.stop===4&&a.j.handL&&!stage.reduced){
        const age=now-(q.firedAt??-Infinity)
        const swing=age<420?1-clamp(age/420,0,1):0
        a.j.upper_armL.rotation.x=-1.02-.7*swing
        a.j.forearmL.rotation.x=-1.15+.93*swing
      }
      if(playing&&w.stop===2&&a.j.handL&&!stage.reduced){
        const kick=1-clamp((now-(q.firedAt??-Infinity))/153,0,1)
        a.j.upper_armL.rotation.x-=q.pitch*.74+kick*.14
        a.j.forearmL.rotation.x-=q.pitch*.26
        const age = shieldDuration + now - q.extra
        if (age >= 0 && age < 365) {
          const hit = Math.sin(pi * age / 365)
          const side = angle(q.angle - q.yaw)
          a.j.chest.rotation.x -= hit * Math.cos(side) * 0.217
          a.j.chest.rotation.z += hit * Math.sin(side) * 0.228
          a.j.upper_armL.rotation.x += hit * 0.31
        }
      }
      if (playing && w.stop === 6 && q.work && a.j.handL && !stage.reduced) {
        const swing = castFrame(q, now).swing
        a.j.upper_armL.rotation.x -= swing * 0.85
        a.j.forearmL.rotation.x -= swing * 0.55
        a.j.upper_armL.rotation.y -= (q.line?.rod ?? 0) * 0.68
        a.j.forearmL.rotation.y -= (q.line?.rod ?? 0) * 0.32
      }
    }
    if (seated) {
      const chair = chairAt(ride, p.seat),
        vehicle = modelFor(p.seat)
      this.position
        .set(chair.x, seatHeight[ride], chair.z + 0.058)
        .applyQuaternion(vehicle.quaternion)
        .add(vehicle.position)
      this.azimuth = -vehicle.rotation.y
    } else if (kart && this.karts[p.kart]) {
      const k = this.karts[p.kart]
      this.position.set(0, 1.235, 0.209)
        .applyQuaternion(k.quaternion).add(k.position)
      this.azimuth = -k.rotation.y
    } else {
      this.position.lerp(
        this.arrivals.set(
          p.x - (mount&&!stage.reduced ? .168*p.energy+.043*p.work : 0),
          eye(p, subject) + (rodeo ? .56 + (mount && !stage.reduced
            ? Math.abs(saddle.pitch) * .23 + (saddle.lift ?? 0) * .72 : 0) : fishing
            ? deck - 0.14 + (p.x - stopX(w.trip)) * charter!.roll : 0),
          fishing ? charter!.z : p.z-(rodeo?Math.max(.493,.931-.396*cam.aspect):0)
            + (mount && !stage.reduced ? 0.091 * (p.saddle?.posture ?? 0) : 0),
        ),
        tagging || fishing || dist(p, this.position) > 20 || u === 0 || ts - this.switchAt === 1000 ? 1 : f,
      )
      this.azimuth = heading
    }
    if (u < 1 && this.from.distanceToSquared(this.position) > 400) this.from.copy(this.position)
    cam.position.lerpVectors(this.from, this.position, e)
    if (!stage.reduced) cam.position.y += 0.057 * Math.sin(pi * e)
    const yaw = -(own ? c.yaw : p.yaw) - this.azimuth
    const pitch=own?c.pitch:p.pitch
    cam.rotation.set(
      (fishing&&charter?.fishing?castPitch(p,pitch,now,cam.aspect):pitch) - (lane ? axeViewOffset : 0) + (mount && !stage.reduced ? saddle.pitch * 0.42 : 0),
      this.previous + angle(yaw - this.previous) * e + (mount && !stage.reduced ? (saddle.twist ?? 0) * 0.33 : 0),
      mount && !stage.reduced ? -0.37 * saddle.roll - 0.082 * p.energy : fishing ? -0.34 * charter!.roll : 0,
      'YXZ',
    )
    const canTalk = own && p.seat < 0 && !p.inside && !w.raid && !w.incident && !w.jail && !w.city?.guests?.[subject]
    const conversation=canTalk&&c.shops?.lookingAt()
    let focus:FrameSubject | undefined
    if(conversation){
      const {person,story,edge,bottom,clerk}=conversation
      const style='style' in person ? person.style : 0
      const eye=clerk?1.86:(pavement(person)?.15:.012)+1.688*(walkerScale[style]??1)
      const dog=person.id===7103
      focus={id:person.id,x:person.x,z:person.z,story,edge,bottom,openedMs:conversation.openedMs,
        eye:dog?eye-.43:eye, artist:clerk || (person.id>=7100&&person.id<=7104)}
    }
    this.dialogue.follow(cam,focus,dt,!!stage.reduced||!canTalk)
    if(thrown?.pull){
      // Frame the rider and their own mat, then follow them back into the saddle.
      const side=p.saddle?.side||1
      cam.position.lerp(this.arrivals.set(p.x + side * 2.76, 2.69, p.z - 4.04), thrown.pull)
      cam.rotation.y += angle(pi - side * 0.475 - cam.rotation.y) * thrown.pull
      cam.rotation.x += (-0.271 - cam.rotation.x - thrown.impact * 0.017) * thrown.pull
    }
    if (ski) {
      // Seat, rider and camera all follow the same authoritative craft.
      // Don't interpolate from the rotating deck when the player mounts.
      const z=.258
      cam.position.set(ski.x-z*Math.sin(ski.yaw),skiHeight(subject,now,stage.reduced)+1.506, ski.z+z*Math.cos(ski.yaw))
      this.position.copy(cam.position)
      cam.rotation.set(clamp(pitch,-.55,.45)-.115,-ski.yaw-(own?c.yaw:p.yaw),0,'YXZ')
      cam.fov=cam.aspect<.85?98:77
      if(!stage.reduced)cam.fov+=clamp(ski.speed/16,0,1)*4
      cam.updateProjectionMatrix()
    } else if (marine && (!w.raid!.escaped?.[subject] || w.people[subject].ring?.kind === 'swat')) {
      cam.position.set(p.x, 2.1, p.z)
      cam.rotation.set(-0.25, Math.PI - (own ? c.yaw : p.yaw), 0, 'YXZ')
    }
    if (pullback) voyageShot(cam, stopX(w.trip), charter!)
    if (!stage.reduced) {
      const body = kart ? p : vehicleOf(w, p.seat),
        age = now - (body.bumpAt ?? -10000)
      if ((kart || seated) && age >= 0 && age < 390) {
        const v = (body.bump || 0) * Math.pow(1 - age / 390, 2)
        const directed = seated && body.impactX !== undefined
        if (directed) seatRecoil(cam, body, now)
        cam.rotation.z += Math.sin(age * 0.056) * v * (directed ? 0.013 : 0.06)
        cam.position.y += (directed ? 0.033 : 0.082) * v * Math.sin(age * 0.042)
      }
      if (own) cam.rotation.z += (p.sway || 0) * 0.19
      if (
        w.step === 'meet' &&
        w.chase &&
        w.chase.holder >= 0 &&
        (subject === 5 || w.chase.holder === subject)
      )
        cam.rotation.z += Math.sin(now * 0.017) * 0.024
    }
    if(seated&&!stage.reduced&&!roadFilm){
      cam.rotation.z+=modelFor(p.seat).rotation.z*.26
      cam.rotation.x+=modelFor(p.seat).rotation.x*.35
    }
    if (lineup) kartLineup(cam,now-w.since,stage.reduced)
    else if (kart && this.karts[p.kart]) kartCamera(cam,this.karts[p.kart],p,stage.reduced)
    if (roadFilm) pursuitCamera(cam, w, subject, now, stage.reduced)
    if(cut)this.reveal ??= new SurpriseCamera(this.scene)
    this.reveal?.frame(cam,cut,w.surprise?.at)
    this.traffic.update(w, cam, f)
    if (hiding) {
      hideCamera(cam, w, hiding, p, now, own ? c.yaw : p.yaw, own ? c.pitch : p.pitch, stage.reduced)
      if (hiding.inside) this.position.set(hiding.entry.x, 1.62, hiding.entry.z)
    }
    this.people.forEach((g,i) => {
      if (w.city?.guests?.[i] && w.step==='road'&&!w.raid&&!w.incident&&!w.jail)g.visible=false
      if (w.jail?.members&&!w.jail.members.includes(i)&&!w.jail.prisoners.includes(i)&&w.jail.radioBot!==i)g.visible=false
      if (
        g.visible &&
        Math.hypot(g.position.x - cam.position.x, g.position.z - cam.position.z) <
          (kart ? 1.51 : seated ? 0.42 : 0.82)
      )
        g.visible = false
    })
    this.labels.forEach((tag, i) => {
      const g = this.people[i],
        p = w.people[i]
      tag.visible =
        g.visible &&
        i !== subject &&
        !lineup && !cut &&
        !w.raid?.hiding?.[i]?.inside &&
        !pullback &&
        p.seat < 0 &&
        g.position.distanceTo(cam.position) > 2.42 &&
        g.position.distanceTo(cam.position) < 15 &&
        (w.stop!==2||w.step!=='activity'||visible(w.people[subject],p,stopX(w.trip),w.signal))
      if (tag.visible) {
        const head = stage.actors[i].j.head
        if (head && (w.incident?.lead === i || p.swimming)) {
          head.getWorldPosition(tag.position)
          tag.position.y += 0.478
        } else {
          tag.position.copy(g.position)
          tag.position.y +=
            p.kart >= 0 ? 1.71 : p.stance === 'prone' ? 0.76 : p.stance === 'crouch' ? 1.58 : 2.244
        }
        tag.quaternion.copy(cam.quaternion)
      }
    })
    const roomOwner = w.step === 'house' && arrestAge(w.people[c.me], now) >= 0 ? c.me : subject
    this.equipment?.update(w, roomOwner, now,s,own?c:p)
    this.equipment?.otherPlayers(w, stage.actors, this.people, c.clock())
    homeCamera(cam, w, subject, stage.reduced)
    this.response.update(s, c.clock(), c.me, cam, this.people, stage.actors, stage.reduced)
    if (
      !w.raid &&
      !w.jail &&
      !w.incident &&
      p.seat >= 0 &&
      p.phone &&
      !p.phone.paused &&
      ['visit', 'home', 'thanks'].includes(p.phone.state) &&
      Math.abs(vehicleOf(w, p.seat).speed) < 1.5 &&
      this.equipment
    ) {
      this.equipment.hand.visible = false
    }
    if (this.response.arresting) {
      for (const tag of this.labels) tag.visible = false
      if (this.equipment) {
        this.equipment.hand.visible = false
        this.equipment.laser.visible = false
      }
    }
    this.partyView.update(
      w,
      subject,
      this.people,
      now,
      this.response.arresting || (w.step === 'house' && p.inside) || !!roadFilm || !!ski || !!lineup || !!cut,
      own,
      s.players[subject]?.style,
    )
    this.jail.update(w, now, this.people)
    this.incident.update(w, subject, now, stage.reduced, this.people, stage.actors)
    const wheel = atWheel(w, p.seat) && !this.response.arresting && !roadFilm && !ski
      ? ride ? this.motorPool.steeringAt(vehicleIndex(w, p.seat)) : this.van?.steering
      : undefined
    if (wheel) this.grip ??= new WheelHands(cam)
    this.grip?.update(wheel, ride, subject, s.players[subject]?.style ?? '', this.partyView.fists)
    for (let j = 0; j < 6; j++) {
      const actor = this.people[j]
      if (this.response.arresting || w.people[j].arrestedAt !== undefined) {
        this.shade[j].visible = actor.visible
        this.shade[j].position.copy(actor.position)
      }
    }
    this.gifts.update(w, cam, now, subject, stage.reduced)
    const elevated=!!w.city&&cam.position.z<ridgeZ+175&&!w.jail
    try{
    if(elevated)this.hills.camera(cam,seated&&!roadFilm&&!hiding)
    updateLighting(this.scene, w, p, stage.economy, stage.reduced ? 0 : ts, cam, s.season)
    const mirrorSource=seated?modelFor(p.seat):kart?this.karts[p.kart]:undefined
    const showMirror=own && (c.mirrorOn||!!tail||!!ski)&&!lineup&&!roadFilm&&!this.response.arresting&&!w.incident&&!w.jail&&!hiding
    const mirrorYaw=mirrorSource?-mirrorSource.rotation.y:0
    if(elevated)this.hills.raise(this.scene,this.districts.root,this.sun,this.vehicle,this.motorPool.models)
    this.mirror.draw(stage.gl,this.scene,cam,showMirror?(ski?{
      id:'ski'+subject,x:ski.x,y:1.27,z:ski.z,yaw:ski.yaw,behind:1.63,street:false
    }:mirrorSource?{
      id:seated?'ride'+ride+'/'+p.seat:'kart'+p.kart,
      x:mirrorSource.position.x,y:mirrorSource.position.y+(kart?1.02:seatHeight[ride]-.04),
      z:mirrorSource.position.z,yaw:mirrorYaw,behind:kart?1.05:rideHandling[ride].halfLength+.14,street:seated
    }:undefined):undefined,ts,stage.economy,!!pursuit)
    stage.gl.render(this.scene, cam)
    }finally{if(elevated)this.hills.restore()}
  }
}
