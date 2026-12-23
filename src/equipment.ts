import { bullFrame, castFrame } from './activityMotion'
import { moveMachine } from './rodeo-motion'
import { riderStrap } from './rodeo-ring'
import { activityGear } from '../shared/party'
import * as T from 'three'
import { takeaway, buildBlock } from './stops'
import { BedroomScene } from './bedroom-scene'
import { box, line, tube, group, ring } from './art'
import { Hand } from './first-person-hands'
import { onCall, StreetAction } from './street-action'
import { strideRate } from './stylist-motion'
import { prefs, sound } from './audio'
import { metal, amber } from './town'
import { type World, station, stopX, clamp, pi } from '../shared/sim'

import { axeCount } from '../shared/activities'
import { beamMode, gearDuration, shieldDuration } from '../shared/signal'
import { AxeGuide, axeModel, showAxes } from './axes'
import { CharterShow, makeRod, TagShow } from './venueEffects'
import type { RoomState } from '../shared/data'
import { activityGrip, handColor } from './stylist-grip'

export class Equipment {
  private bedroom?: BedroomScene
  private otherGear: T.Group[] = []
  private skin = new T.MeshStandardMaterial({ color: 0xd9946d, roughness: .83, vertexColors: true })
  private street = new StreetAction()
  private walk = 0
  private last = 0
  private interrupted(w: World, i: number, now: number) {
    if (w.step !== 'return') return false
    const p = w.people[i]
    if (p.held >= 0 || p.ring || p.stance === 'prone' || w.jail || w.incident || onCall(w, p)) return true
    this.street.sample(w, i, now, prefs.motion)
    return this.street.kind !== 'none'
  }
  private look = ''
  private subject = -1
  otherPlayers(w: World, actors: import('./actors').Actor[], bodies: T.Group[], now: number) {
    for (let i = 0; i < actors.length; i++) {
      const body = bodies[i],
        p = w.people[i],
        joint = actors[i].j.handL
      const id = activityGear(w,p)
      const mesh = (this.otherGear[i] ??= group(body))
      mesh.visible =
        body.visible && !!joint && id > 0 && id < 8 && !actors[i].holdingPhone && !this.interrupted(w, i, now) &&
        (id !== 4 || (p.tries < axeCount && now > p.until))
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
      mesh.rotation.y = id === 6 ? -(p.line?.rod ?? 0) : 0
      if (id === 6 && !prefs.motion) mesh.rotation.x = -castFrame(p, now).swing
      activityGrip(mesh,joint,id)
    }
    if(this.charter?.root.visible)this.charter.otherLines(w,this.otherGear,now)
  }
  blocks = new Map<number, ReturnType<typeof buildBlock>>()
  hand: T.Group
  private brace?:T.Group
  private rod?:ReturnType<typeof makeRod>
  private charter?:CharterShow
  private tag: TagShow
  get laser() {return this.tag.root}

  sight: AxeGuide
  private prepared = -1
  private blasterRails?: { rapid: T.Group; focus: T.Group }
  private pickupEnd?: number
  private axeTool?: T.Group
  private axeHand?: Hand

  item = -1
  constructor(
    public scene: T.Scene,
    public camera: T.PerspectiveCamera,
    public full: boolean,
  ) {
    this.hand = group(camera)

    this.tag = new TagShow(scene)
    this.sight = new AxeGuide(scene)
  }
  private poseAxeHand(reach: number, open: number) {
    this.axeHand?.show(0.042 - reach * 0.046, -0.132 + reach * 0.101, 0.085 - reach * 0.076,
      -0.335 + 0.26 * reach, 0.132, -1.471 + reach * 0.512, 0.739 - open * 0.66, true)
  }
  grip(a: T.Group, id: number) {
    const hand = new Hand(a, this.skin, 1)
    if (id === 4) {
      this.axeHand = hand
      this.poseAxeHand(0, 0)
    } else if (id === 3 || id === 7) {
      hand.show(0.043, -0.107, 0.031, 0.05, 0.31, -2.89, 0.217, true)
    } else if (id === 8) {
      hand.show(0.019, -0.041, 0.031, -0.069, 0.131, -0.069, 0.82, true)
    } else {
      const cup = id === 1 || id === 5
      const y = cup ? -0.042 : id === 2 ? -0.098 : id === 6 ? -0.126 : -0.132
      const z = id === 2 ? 0.125 : 0
      hand.show(cup ? 0.066 : 0.042, y, z + 0.034, 0.034,
        0.132, -1.471, cup ? 0.518 : 0.739, true)
    }
  }
  release() {
    this.bedroom?.root.removeFromParent()
    for (const item of this.otherGear) item?.removeFromParent()
    for (const q of this.blocks.values()) {
      q.charter?.dispose()
      q.machines?.dispose()
      q.rodeo?.dispose()
      q.root.removeFromParent()
    }
    this.hand.removeFromParent()
    this.skin.dispose()
    this.sight.dispose()
    this.charter?.dispose()
    this.tag.dispose()
  }
  update(w: World, i: number, now: number,s:RoomState,aim: {pitch:number;yaw:number}=w.people[i]) {
    const look=s.players[i]?.style??''
    if(this.subject!==i || look!==this.look){
      this.subject=i
      this.look=look
      this.skin.color.setHex(handColor(i,look))
    }
    if (w.step === 'house' && !this.bedroom) {
      this.bedroom = new BedroomScene()
      this.scene.add(this.bedroom.root)
    }
    this.bedroom?.update(w, i, prefs.motion ? 0 : now)
    const p = w.people[i],
      k = w.stop
    // An open route can pass any venue, even with a pin across town.
    for (let j=1;j<=(this.full?9:2);j++){
      if (Math.abs(stopX(j)-p.x)>162 || p.z < -190) continue
      if (!this.blocks.has(j)) this.blocks.set(j, buildBlock(this.scene, j, !this.full && j === 2 ? 9 : j))
    }
    for (const [j, a] of this.blocks) {
      a.root.visible = Math.abs(stopX(j) - p.x) < 145 && p.z > -175
      if (!a.root.visible) continue
      a.signal?.(w.signal, k === 2 && w.step === 'activity', this.camera.rotation.y)
      a.charter?.update(w, now, prefs.motion)
      a.targets.forEach((target, n) => {
        const active = k === 4 && !!w.goal && (w.step === 'activity' || w.step === 'places')
        showAxes(target, w.people[n], active ? (now - w.goal) / 1000 : -1, prefs.motion)
      })
      a.bulls.forEach((q, n) => {
        const motion = bullFrame(w, w.people[n], now)
        moveMachine(q, motion, prefs.motion)
      })
      a.machines?.update(w.stop === 8 && activityGear(w, p) === 8 ? i : -1)
      const cue = a.rodeo?.update(w, p, a.bulls[i], now, prefs.motion)
      if (cue) sound(cue)
    }
    const preparing = k<9 && w.step === 'activity' && p.inside && w.goal && k % 2 && p.carry < 0
    const prepared = preparing ? p.tries : 5
    const id = preparing ? k : activityGear(w,p)
    if (this.item !== id || this.prepared !== prepared) {
      this.prepared = prepared
      this.item = id
      this.hand.clear()
      this.blasterRails = undefined
      this.axeTool = this.axeHand = undefined
      this.rod = undefined
      this.brace=undefined
      const a = this.hand
      a.rotation.set(0, 0, 0)
      a.position.set(Math.min(id === 4 ? 0.281 : 0.243, this.camera.aspect * 0.25), -0.225, -0.49)
      if (id > 0) {
        if (id % 2) takeaway(a, id, prepared)
        if (id === 2) {
          // Recessed muzzle and a low rail keep the centre of the view clear.
          box(a, 0x19243e, 0, 0, 0, 0.11, 0.116, 0.389, 1)
          box(a, 0x314781, 0, .035, .056, .126, .072, .242, 1)
          box(a, 0x134165, 0, .064, .036, .065,.026,.282,1)
          for(const x of [-.046,.046]) {
            box(a, 0x4ffff2, x, .069, .035, .012,.014,.265)
            box(a, 0xff3c92,x,.069,.132,.013,.018,.061)
          }
          for (let n=0;n<3;n++) {
            box(a,0xffcd71,0,.078,.072-.036*n,.04,.007,.015)
            box(a,0x4ffff2,-.057,-.017,.085-.038*n,.012,.033,.016).rotation.x=.37
          }
          tube(a, metal, 0, 0, -.196, .054,.143).rotation.x=pi/2
          for(const z of [-.17,-.216,-.252])
            tube(a, z===-.252?0xff3c92:amber, 0, 0, z, .059, .017).rotation.x = pi / 2
          tube(a, 0x7c48ab, 0, 0, .191, .051,.027).rotation.x=pi/2
          ring(a,0xff3c92,0,0,.206,.035,.006)
          box(a, 0x372c60, 0, -0.098, 0.125, 0.051, 0.157, 0.063, 1)
          // Snap the attachments on and off without rebuilding the hand.
          const rapid = group(a), focus = group(a)
          this.blasterRails = { rapid, focus }
          for (const side of [-1, 1]) {
            tube(rapid, 0x202b3f, 0.062 * side, 0.043, -0.089, 0.033, 0.245).rotation.x = pi / 2
            for (const z of [-0.17, -0.125, -0.08, 0.013])
              tube(rapid, 0xffbc43, 0.062 * side, 0.043, z, 0.038, 0.019).rotation.x = pi / 2
          }
          box(focus, 0x233156, 0, 0.092, 0.048, 0.077, 0.022, 0.081)
          ring(focus, 0x69ffdd, 0, 0.137, 0.053, 0.046, 0.008)
          box(focus, 0x69ffdd, 0, 0.137, 0.053, 0.01, 0.01, 0.01)
        }
        if (id === 4) {
          const tool = group(a)
          this.axeTool = tool
          tool.rotation.set(-.39, 2.65, -.14)
          tool.scale.setScalar(this.camera.aspect < .84 ? .66 : .79)
          axeModel(tool)
        }
        if (id === 6) {
          this.rod=makeRod(a, this.skin)
          this.charter??=new CharterShow(this.scene)
        }
        if (id === 8) {
          a.position.set(0,-.188,-.568)
          riderStrap(a)
          const grip=group(a,.074,0,0)
          this.grip(grip,id)
          this.brace=group(a,-.074,0,0)
          this.brace.scale.x=-1
          this.grip(this.brace,id)
        } else this.grip(a, id)
      }
    }
    if (preparing) {
      const turn = k === 5 ? p.energy - 0.5 : k === 7 ? p.extra - 0.5 : 0
      this.hand.position.x = Math.min(0.242, this.camera.aspect * 0.23) + turn * 0.12
      this.hand.rotation.z = !prefs.motion && k === 3 ? 0.17 * Math.sin(p.energy * 2 * pi) : 0
    }
    if (!preparing && id > 0 && id % 2) {
      const pace = prefs.motion ? 0 : Math.min(1, p.speed / 3.62)
      const dt = (now - this.last) * 0.001
      if (dt > 0 && dt < 0.35) this.walk += 2 * pi * dt * strideRate(i, p.speed) * pace
      this.last = now
      this.hand.position.set(
        Math.min(0.243, this.camera.aspect * 0.25) + 0.018 * pace * Math.sin(this.walk),
        -0.211 + 0.019 * pace * Math.sin(this.walk * 2) + (prefs.motion ? 0 : 0.006 * Math.sin(now * 0.003)),
        -0.519 + 0.012 * pace * Math.cos(this.walk),
      )
      this.hand.rotation.z = -0.037 * pace * Math.sin(this.walk)
    }
    const shot = p.firedAt === undefined ? -1 : now - p.firedAt
    if (k !== 2) this.pickupEnd = undefined
    if (id === 2) {
      const mode = beamMode(w, p, now)
      if (mode && p.blaster && p.blaster.end !== this.pickupEnd) {
        this.pickupEnd = p.blaster.end
        if (now - w.goal - (this.pickupEnd - gearDuration) < 320) sound('tag-' + mode)
      }
      if (this.blasterRails) {
        this.blasterRails.rapid.visible = mode === 'rapid'
        this.blasterRails.focus.visible = mode === 'focus'
      }
      const kick=!prefs.motion&&shot>=0&&shot<175?Math.sin(pi*shot/175):0
      const hit = prefs.motion ? 0 : Math.sin(pi * clamp((shieldDuration + now - p.extra) / 380, 0, 1))
      const x=Math.min(.243, this.camera.aspect*.296)
      this.hand.position.set(x,-.215+kick*.015-hit*.064,-.659+kick*.044)
      this.hand.rotation.set(.137+kick*.075-hit*.215,Math.min(.224,x*.94),-.091-hit*.157)
    }
    this.tag.update(w,s,i,now,this.camera,this.hand,this.otherGear,id===2&&!!w.goal)
    if (id === 8) {
      const bull = bullFrame(w, p, now)
      const holding=!!p.saddle?.gripping
      const posture = prefs.motion ? 0 : (p.saddle?.posture ?? 0)
      this.hand.position.set(prefs.motion?0:-.067*p.energy,-.153+(holding?.014:0) - 0.018 * posture
        + (prefs.motion ? 0 : (bull.lift ?? 0) * 0.19), -.568 + 0.041 * posture)
      this.hand.rotation.x = prefs.motion ? 0 : -bull.pitch * 0.62
      this.hand.rotation.y = prefs.motion ? 0 : (bull.twist ?? 0) * 0.55
      this.hand.rotation.z = prefs.motion ? 0 : -bull.roll * 0.62
      if(this.brace)this.brace.visible=holding
    }
    this.hand.visible = id > 0 && !this.interrupted(w, i, now)
    if (id === 4) {
      const release = !prefs.motion && shot >= 0 && shot < 360
      const loaded = p.until <= now && p.tries < axeCount
      this.hand.visible = loaded || release
      if (this.axeTool) this.axeTool.visible = loaded
      // The fingers open while the wrist follows through. Only the flying
      // axe is visible between release and picking up the next one.
      const f = release ? shot / 360 : 0, reach = Math.sin(pi * f)
      const open = release ? Math.min(1, 0.32 + f * 4.5) : 0
      this.poseAxeHand(reach, open)
      const ready = prefs.motion ? 1 : clamp((now - p.until) / 235, 0, 1)
      const ratio = this.camera.aspect
      // A narrower lane FOV magnifies the tool. Lay the grip near the
      // lower edge, still clear of the guide and the target centre.
      const y = ratio < .84 ? -.244 : -.164
      const drop = release ? f : 1 - ready
      this.hand.position.set(Math.min(.316, ratio * .386), y - drop ** 2 * .364, -.842)
      this.hand.rotation.z = -.135
    }
    this.sight.update(p, station(w, i).x, (now - w.goal) / 1000, now, this.camera, id === 4 && !!w.goal)
    if(this.charter){
      this.charter.root.visible=false
      if (id === 6 && this.rod) {
        const cue = this.charter.update(p, aim, now, this.camera, this.hand, this.rod, prefs.motion, w)
        if (cue) sound(cue)
      }
    }
  }
}
