import { FirstPersonHands } from './first-person-hands'
import { StreetAction, onCall } from './street-action'
import { StreetPose } from './stylist-contact'
import { prefs } from './audio'
import { PropEffects } from './propEffects'
import { Visions } from './buzz'
import { perceivedProp } from '../shared/buzz'
import * as T from 'three'
import { group, ring } from './art'
import { props } from '../shared/data'
import { prop } from './venues'
import { pi, type World, type Driver } from '../shared/sim'
import type { Actor } from './actors'
import { biteTurn, carriedScale, partyGrip, sipAngle } from './stylist-grip'

const poses = new WeakMap<Actor, StreetPose>()
const bodies = new WeakMap<T.Group, Actor>()
const handsBusy = (w: World, p: Driver) =>
  p.stance === 'prone' || !!p.ring || onCall(w, p)
export function posture(a: Actor, g: T.Group, q: Driver, i: number, w: World, now: number) {
  g.rotation.order = 'YXZ'
  g.rotation.x = 0
  if (!a.j.head || q.kart >= 0 || (q.inside && w.stop !== 2)) return
  bodies.set(g, a)
  let pose = poses.get(a)
  if (!pose) poses.set(a, (pose = new StreetPose(a)))
  pose.apply(g, q, i, w, now, prefs.motion)
}

export class PartyView {
  visions: Visions
  effects = new PropEffects()
  readonly fists: T.Group[]
  private readonly hands: FirstPersonHands
  private readonly actions = Array.from({ length: 6 }, () => new StreetAction())
  private readonly counts = new Uint16Array(props.length)
  private appearance = ''
  private subject = -1
  cache = new Map<number, T.Group[]>()
  pool: T.Group[] = []
  constructor(
    public scene: T.Scene,
    public camera: T.Camera,
  ) {
    this.visions = new Visions(scene, camera)
    this.hands = new FirstPersonHands(camera)
    this.fists = [this.hands.left.palm, this.hands.right.palm]
  }
  update(
    w: World,
    subject: number,
    people: T.Group[],
    now: number,
    arrest: boolean,
    own: boolean,
    style = '',
  ) {
    if (this.appearance !== style || this.subject !== subject) {
      this.subject = subject
      this.appearance = style
      this.hands.fit(subject, style)
    }
    const p = w.people[subject], act = this.actions[subject]
    const blocked = arrest || !!w.incident || !!w.jail
    this.visions.update(w, own && !blocked ? subject : -1, now)
    this.effects.update(this.scene, w, now, this.camera)
    for (let i = 0; i < this.actions.length; i++) this.actions[i].sample(w, i, now, prefs.motion)
    const grab = w.step === 'meet' && w.chase && w.chase.holder >= 0
    const holding = grab && (subject === 5 || w.chase!.holder === subject)
    const cashAge = now - (p.swipeAt ?? -2000)
    const showCash = own && !blocked && !holding && !w.raid && !handsBusy(w, p) && !p.inside &&
      !prefs.motion && p.seat < 0 && p.kart < 0 && (act.kind === 'none' || act.kind === 'pick') && cashAge >= 215 && cashAge < 1160
    const other = holding && subject !== 5 && people[5]?.visible ? bodies.get(people[5]) : undefined
    this.hands.update(w, subject, now, act, prefs.motion, arrest || !own, showCash ? cashAge : -1, other)
    for (const g of this.pool) g.visible = false
    if (blocked) return
    this.counts.fill(0)
    for (const item of w.loot) {
      if (item.who < -1) continue
      const id = own ? perceivedProp(p, item.id) : item.id
      if (item.who < 0) {
        const g = this.take(id, !!item.ground)
        const t = prefs.motion ? 0 : now
        g.position.set(item.x, item.ground ? 0.62 + 0.037 * Math.sin(t * 0.003 + id) : 1.093, item.z)
        g.rotation.y = item.ground ? t * 0.00083 : -pi / 2
        continue
      }
      const owner = w.people[item.who], action = this.actions[item.who]
      if (handsBusy(w, owner) || owner.seat >= 0 || owner.kart >= 0 || owner.inside ||
        (grab && (item.who === 5 || item.who === w.chase!.holder)) ||
        w.raid?.hiding?.[item.who]?.inside || action.kind !== 'none' || w.step === 'squad' ||
        (item.who === subject && showCash)) continue
      this.hold(item.who, id, subject, people, now, own)
    }
    // Consumed inventory has already been removed. Borrow the same mesh
    // through the last frame of the sip, bite or prop activation.
    if (w.effects?.length) {
      for (let i = 0; i < this.actions.length; i++) {
        const use = this.actions[i]
        if (use.item < 0 || (use.kind === 'use' && use.age > 550)) continue
        this.hold(i, use.item, subject, people, now, own)
      }
    }
  }
  private take(id: number, ground = false) {
    const k = this.counts[id]++
    let bucket = this.cache.get(id)
    if (!bucket) this.cache.set(id, (bucket = []))
    if (!bucket[k]) {
      const g = group(this.scene)
      prop(g, id)
      const mark = ring(g, 0x5ee5ce, 0, -0.4, 0, 0.289, 0.022)
      mark.rotation.x = pi / 2
      mark.name = 'beacon'
      bucket.push(g)
      this.pool.push(g)
    }
    const g = bucket[k]
    g.visible = true
    g.getObjectByName('beacon')!.visible = ground
    g.scale.setScalar(1)
    g.rotation.set(0, 0, 0)
    return g
  }
  private hold(who: number, id: number, subject: number, people: T.Group[], now: number, own: boolean) {
    const act = this.actions[who]
    if (who === subject) {
      if (own) this.hands.hold(this.take(id), id, act, now, prefs.motion)
      return
    }
    const body = people[who], actor = bodies.get(body)
    const hand = actor?.j.handL
    if (!body.visible || !hand || actor?.holdingPhone) return
    const g = this.take(id)
    g.scale.setScalar(carriedScale(id))
    g.quaternion.copy(body.quaternion)
    if (act.kind === 'drink') g.rotateX(sipAngle(act.stroke))
    else if (act.kind === 'eat') g.quaternion.multiply(biteTurn(id, act.stroke))
    else if (act.kind === 'use') g.rotateZ(0.244 * act.stroke)
    partyGrip(g, hand, id)
  }
}
