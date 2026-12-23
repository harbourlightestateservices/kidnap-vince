import {artist,answer,sample} from '../shared/streetActs'
import {dressArtist} from './streetBuskers'
import {pluck,streetSpeech} from './audio'
import {profession,walkPaces} from '../shared/locals'
import { shelter } from '../shared/weather'
import * as T from 'three'
import { names } from '../shared/data'
import { disposeMs, snapMs, type Incident } from '../shared/incident'
import { dist, pavement, pi, toward, type World } from '../shared/sim'
import type { Actor } from './actors'
import { ball, box, group, line, ring } from './art'
import { StreetPerson } from './street-people'
import { carryHeight, carryStep, pressDepth } from './rescue-motion'
import './incident.css'

const ease = T.MathUtils.smoothstep
const mix = T.MathUtils.lerp
export function incidentHint(w: World, i: number, now: number): [string, string] {
  const q = w.incident!,
    seated = w.people[i].seat >= 0
  const time = Math.max(0, (q.until - now) / 1000).toFixed(1) + 's'
  const driver = q.phase === 'wrestle'
  if (q.phase === 'snap') return ['Call stopped', 'Phone broken · no SWAT']
  if (q.phase === 'recover') return ['Resuscitated', 'Sus and rescuer visibility halved']
  if (q.phase === 'dispose') return ['Body hidden', 'Returning to your ride']
  if (q.phase === 'body') {
    if (q.carrying)
      return [
        q.lead === i ? 'Find a dumpster' : names[q.lead] + ' has the body',
        'Crew visibility at maximum',
      ]
    return ['Pick up the body', 'Use any dumpster before someone sees']
  }
  if (q.lead >= 0) {
    if (!driver) return [names[q.lead] + ' is giving CPR', 'Keep the timing steady']
    return [
      names[q.lead] + ' vs. driver',
      q.helpers.length +
        ' helping · ' +
        (q.lead === i ? 'Stop the call' : seated ? 'Get out to help' : 'Hold near the driver'),
    ]
  }
  if (driver && now < q.ready) return ['Driver getting out', 'Stop the call within 5s']
  return [
    driver ? 'Calling SWAT · ' + time : 'Injured · ' + time,
    (seated ? 'Get out · ' : '') + (driver ? 'Wrestle the driver' : 'Start CPR'),
  ]
}

// The phone, hands and cuffs share camera space. The two halves separate
// along the fracture and leave the wrists with independent spin and gravity.
function buildPhone(cam: T.PerspectiveCamera) {
  const root = group(cam)
  const hands = [-1, 1].map((d) => {
    const hand = group(root),
      half = group(root),
      skin = 0xc48760
    half.name = d < 0 ? 'Left half' : 'Right half'
    box(half, 0x141d2f, d * 0.05, 0, 0, 0.1005, 0.105, 0.016, 1)
    box(half, 0x095c70, d * 0.047, 0, 0.008, 0.094, 0.092, 0.003)
    for (let k = 0; k < 5; k++) {
      const y = 0.008 + 0.01 * Math.sin(k * 4 + d)
      box(half, 0x70f1df, d * (0.008 + k * 0.009), 0, 0.01, 0.004, 0.014 + y, 0.002)
      box(half, 0xdcdde0, 0, -0.038 + k * 0.019, 0, 0.004, 0.015, 0.011).rotation.z = k % 2 ? 0.39 : -0.39
    }
    ring(half, 0xe86050, d * 0.065, 0, 0.012, 0.009, 0.004)
    box(half, 0xcceeee, d * 0.041, 0.032, 0.011, 0.045, 0.003, 0.002)
    box(half, 0x2bcdb6, d * 0.029, -0.03, 0.011, 0.026, 0.003, 0.002)
    line(hand, skin, [d * 0.115, -0.029, -0.005], [d * 0.26, -0.21, 0.25], 0.043)
    line(hand, 0x143346, [d * 0.15, -0.08, 0.062], [d * 0.18, -0.124, 0.121], 0.048)
    line(hand, 0xf5b13c, [d * 0.148, -0.075, 0.06], [d * 0.155, -0.086, 0.076], 0.049)
    ball(hand, skin, d * 0.113, -0.006, -0.015, 0.038, 0.054, 0.035)
    for (let j = 0; j < 4; j++) ball(hand, skin, d * 0.09, 0.031 - j * 0.021, -0.019, 0.03, 0.014, 0.012)
    ball(hand, skin, d * 0.094, -0.014, 0.024, 0.018, 0.039, 0.015).rotation.z = d * 0.79
    return { hand, half, d }
  })
  function pose(t: number, reduced: boolean) {
    const up = ease(t, 0, 340),
      snap = ease(t, 890, 1060),
      out = ease(t, 1020, 1370)
    const throwArm = ease(t, 1450, 1740),
      flight = Math.max(0, t - 1740) / 1000,
      drop = ease(t, 1740, 2200)
    const depth = Math.max(0.41, 0.43 / cam.aspect)
    for (const { d, hand, half } of hands) {
      hand.position.set(
        d * (0.065 * out + 0.045 * drop),
        -0.29 * (1 - up) - 0.09 * out + 0.18 * throwArm - 0.48 * drop,
        -depth + 0.046 * out - 0.2 * throwArm,
      )
      hand.rotation.set(-0.13 * (1 - up), d * 0.16 * snap, d * (0.59 * snap - 0.29 * out))
      half.position.set(
        d * (0.065 * out + flight * 1.24),
        -0.29 * (1 - up) - 0.09 * out + 0.18 * throwArm + flight * (1.4 + 0.24 * d - 4.9 * flight),
        -depth + 0.046 * out - 0.2 * throwArm - flight * 4.16,
      )
      half.rotation.copy(hand.rotation)
      if (!reduced) {
        half.rotation.z += d * flight * 7
        half.rotation.x += flight * 10
      }
    }
  }
  return { root, pose }
}

export class IncidentView {
  private shoulder = new T.Vector3()
  private knee = new T.Vector3()
  private strum=-1
  private canine?:ReturnType<typeof dressArtist>
  private models: StreetPerson[][] = []
  private phone: ReturnType<typeof buildPhone>
  private aid: T.Group
  private warning: T.Group
  constructor(
    private scene: T.Scene,
    private cam: T.PerspectiveCamera,
  ) {
    this.phone = buildPhone(cam)
    this.aid = group(scene)
    this.warning = group(scene)
    for (const g of [this.aid, this.warning]) {
      const color = g === this.aid ? 0x39ebbe : 0xffbb36
      ball(g, 0x152639, 0, 0, 0, 0.225, 0.225, 0.04)
      ring(g, color, 0, 0, 0.044, 0.214, 0.021)
      if (g === this.aid) {
        box(g, color, 0, 0, 0.05, 0.274, 0.09, 0.028)
        box(g, color, 0, 0, 0.05, 0.09, 0.274, 0.028)
      } else {
        box(g, color, 0, 0.044, 0.05, 0.066, 0.166, 0.028)
        ball(g, color, 0, -0.101, 0.05, 0.038)
      }
    }
  }
  update(w: World, subject: number, now: number, reduced: boolean, people: T.Group[], actors: Actor[]) {
    const q = w.incident,
      { cam } = this
    this.phone.root.visible = this.aid.visible = this.warning.visible = false
    for (const row of this.models) if (row) for (const m of row) m.root.visible = false
    const walker = (style: number,role=0) => {
      const row = (this.models[role||style] ??= [])
      let m = row.find((a) => !a.root.visible)
      if (!m) {
        m = new StreetPerson('walker', style,!!role)
        if(role){
          const pose=dressArtist(m,role)
          if(pose)this.canine=pose
        }
        this.scene.add(m.root)
        row.push(m)
      }
      m.root.visible = true
      m.root.rotation.set(0, 0, 0)
      m.hips.rotation.set(0, 0, 0)
      return m
    }
    const t = reduced ? 0 : now * 0.007
    for (const a of w.crossings || []) {
      if (dist(a, cam.position) > 57) continue
      const role=artist(a.id)?.id??0
      const m = walker(a.style,role)
      m.root.position.set(a.x, pavement(a) ? 0.15 : 0.012, a.z)
      m.root.rotation.y = pi - a.yaw
      const hold=(a.pause??0)>now
      const listening=hold&&!a.routine
      const phase=role?t*.57+role:t*(w.city?walkPaces[profession(w,a.id)]*.845:1)+a.id
      const cheer=listening&&w.people.some(p=>(p.dance??0)>now&&dist(p,a)<4)
      const closeUp=!reduced&&!q&&!w.raid&&dist(a,cam.position)<7
      const age=hold?26000-((a.pause??0)-now):0
      const wave=closeUp&&hold?(cheer?1:Math.max(0,Math.sin(pi*Math.max(0,Math.min(1,age/1020))))*.73):0
      const talk=closeUp&&listening&&!cheer?Math.max(0,Math.min(1,(age-540)/530,((a.pause??0)-now)/600)):0
      const game=role?w.city?.acts?.[subject]:undefined
      const cue=game?.id===a.id?(role===11?answer(game):game.pattern[sample(game,now)]??-1):-1
      const habit=role||listening||q||w.raid?undefined:a.routine
      const greeting=habit==='cheer'||habit==='wave'? .79 :wave
      const brisk=habit&&habit!=='walk' ? 0 : .86
      m.pose(phase,role||hold||q&&a.id>=0||reduced?0:brisk,habit==='phone'?1:0,
        habit==='phone'?.34:0,0,0,greeting,cheer||habit==='cheer',role,cue,habit,talk,
        !role && !q && !w.raid && a.order === undefined ? shelter(w.city?.clock, a.id) : undefined, a.bag)
      if(closeUp)m.express(a.id,now,hold ? streetSpeech(a.id) : 0)
      if(role===11)this.canine?.(phase,cue)
      if(role===9&&!game&&!q&&!w.raid&&dist(a,cam.position)<15){
        const beat=Math.floor(now/439)
        if(beat!==this.strum){
          this.strum=beat
          pluck([0,1,2,1,0,2,3,4,3,4,2,0,1,0,1,-1][beat%16],Math.max(0,1-dist(a,cam.position)/15)*.71,true)
        }
      }
    }
    if (!q) return
    const age = now - q.start,
      driver = q.car !== undefined,
      lead = w.people[q.lead]
    const close = q.phase === 'snap'
    const wrestling = q.phase === 'wrestle' && !!lead
    const down = driver
      ? close
        ? 1
        : wrestling
          ? 0.46
          : 0
      : ease(age, 0, 460) * (1 - (q.phase === 'recover' ? ease(now, q.until - 1300, q.until - 120) : 0))
    const m = walker(q.style)
    const k = ease(age, 0, driver ? q.ready - q.start : 480)
    const face = lead ?? w.van
    m.root.position.set(mix(q.origin.x, q.x, k), pavement(q) ? 0.15 : 0.012, mix(q.origin.z, q.z, k))
    m.root.rotation.y = pi - toward(q, face) + (driver ? 0 : pi / 2)
    m.pose(t, driver && k < 1 ? 1 : 0, driver && !close ? k : 0)
    m.hips.rotation.x = (-down * pi) / 2
    m.hips.position.y = 1 - 0.795 * down
    if (driver) {
      m.hips.position.y -= 0.5 * (1 - k)
      if (wrestling) {
        m.torso.rotation.y = 0.26 * Math.sin(t * 2)
        m.shins[1].rotation.x = 0.84
      }
    } else if (lead && q.carrying) {
      this.carry(q, m, w, now, subject === q.lead, reduced, actors[q.lead])
    } else if (q.phase === 'revive') {
      m.torso.rotation.x += lead ? (reduced ? 0 : -pressDepth(now) * 1.49) : 0.039 * Math.sin(t)
      m.shins[0].rotation.x = 0.49
      m.thighs[0].rotation.x = -0.26
    }
    if (!lead && !q.carrying) {
      const pin = q.phase === 'revive' ? this.aid : this.warning
      pin.visible = true
      pin.position.set(q.x, (driver ? 2.34 : 1.16) + 0.05 * Math.sin(t), q.z)
      pin.quaternion.copy(cam.quaternion)
    }
    if (!lead) return
    if (close) {
      cam.position.set(lead.x, 1.65, lead.z)
      cam.lookAt(q.x, 1.34, q.z)
      cam.fov = 54
      cam.updateProjectionMatrix()
      if (people[q.lead]) people[q.lead].visible = false
      this.phone.root.visible = true
      this.phone.pose(now - q.until + snapMs, reduced)
      return
    }
    if (q.lead === subject && wrestling) {
      cam.position.set(lead.x, 1.43, lead.z)
      cam.lookAt(q.x, 1.04, q.z)
    } else if (q.lead === subject && q.phase === 'revive') {
      const yaw = toward(lead, q), gap = Math.min(0.68, dist(lead, q))
      const x = q.x - 0.355 * Math.cos(yaw), z = q.z - 0.355 * Math.sin(yaw), y = m.root.position.y + 0.384
      cam.position.set(x - gap * Math.sin(yaw), y + 0.76, z + gap * Math.cos(yaw))
      cam.lookAt(x, y, z)
    }
  }

  private carry(q: Incident, m: StreetPerson, w: World, now: number, own: boolean, reduced: boolean, actor: Actor) {
    const p = w.people[q.lead],
      bin = q.bin
    const k = bin ? ease(now, q.until - disposeMs + 220, q.until - 240) : 0
    const yaw = bin ? toward(p, bin) : p.yaw
    const step = carryStep(p.speed, now, reduced)
    // Follow the actual animated grip, including uneven ground and stride.
    // Use a body-relative rest position if the carrier's mesh has not loaded.
    const grip = this.shoulder.set(p.x + Math.sin(yaw) * 0.36, 0.955 + 0.027 * step, p.z - Math.cos(yaw) * 0.36)
    if (!own && actor?.j.handL && actor.j.handR) {
      actor.j.handL.getWorldPosition(grip)
      grip.lerp(actor.j.handR.getWorldPosition(this.knee), 0.5)
    }
    const x = grip.x + Math.sin(yaw) * 0.124, z = grip.z - Math.cos(yaw) * 0.124
    m.root.rotation.y = pi / 2 - yaw
    m.root.position.set(mix(x, bin?.x ?? x, k), 0, mix(z, bin?.z ?? z, k))
    m.hips.position.y = (mix(grip.y + 0.079, 0.56, k) + 1.032 * Math.sin(pi * k)) / m.root.scale.y
    m.thighs[1].rotation.x = 0.24
    m.head.rotation.x = -0.22 + 0.07 * step
    m.torso.rotation.x = 0.14
    if (own && !bin) {
      // The near sleeve rests in the left hand. The chest sits farther
      // forward on broader builds so the fingers stay outside the jacket.
      const depth = 0.585 + 0.344 * m.root.scale.x
      m.root.position.set(0, carryHeight(step), -depth).applyQuaternion(this.cam.quaternion).add(this.cam.position)
      m.root.quaternion.copy(this.cam.quaternion)
      m.root.rotateY(pi / 2)
      m.hips.position.y = 0
    } else if (bin && own) {
      this.cam.position.set(p.x, 2.12, p.z)
      this.cam.lookAt(bin.x, 1.45, bin.z)
    }
  }
}
