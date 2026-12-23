import { StreetPose } from './stylist-contact'
import { prefs } from './audio'
import { PropEffects } from './propEffects'
import { Visions } from './buzz'
import { perceivedProp } from '../shared/buzz'
import * as T from 'three'
import { box, ball, line, tube, group, ring } from './art'
import { prop } from './venues'
import { clamp, pi, type World, type Driver } from '../shared/sim'
import type { Actor } from './actors'
import { handColor, partyGrip } from './stylist-grip'

const cycle = (q: Driver, now: number) => Math.sin(pi * clamp((now - (q.punchAt ?? -999)) / 440, 0, 1))
const poses = new WeakMap<Actor, StreetPose>()
const palms = new WeakMap<T.Group, T.Object3D>()
const handsBusy = (p: Driver) =>
  p.stance === 'prone' || p.ring?.kind === 'phantom' || (p.phone?.state === 'talking' && !p.phone.paused)
export function posture(a: Actor, g: T.Group, q: Driver, i: number, w: World, now: number) {
  g.rotation.order = 'YXZ'
  g.rotation.x = 0
  if (!a.j.head || q.seat >= 0 || q.kart >= 0 || (q.inside && w.stop !== 2)) return
  palms.set(g, a.j.handL)
  let pose = poses.get(a)
  if (!pose) poses.set(a, (pose = new StreetPose(a)))
  pose.apply(g, q, i, w, now, prefs.motion, cycle(q, now))
}

export class PartyView {
  visions: Visions
  effects = new PropEffects()
  fists: T.Group[] = []
  private skin = new T.MeshStandardMaterial({ color: 0xc48760, roughness: 0.83 })
  private appearance = ''
  private subject = -1
  cache = new Map<number, T.Group[]>()
  pool: T.Group[] = []
  constructor(
    public scene: T.Scene,
    public camera: T.Camera,
  ) {
    this.visions = new Visions(scene, camera)
    for (const d of [-1, 1]) {
      const g = group(camera)
      const skin = 0xc48760
      line(g, skin, [d * 0.09, -0.13, 0.34], [0, 0, 0.042], 0.048)
      line(g, 0x134051, [d * 0.025, -0.04, 0.13], [d * 0.011, -0.017, 0.087], 0.055)
      line(g, 0xf6bc36, [d * 0.018, -0.026, 0.107], [d * 0.013, -0.022, 0.1], 0.057)
      box(g, skin, 0, 0, 0, 0.103, 0.09, 0.13, 1)
      for (let k = 0; k < 4; k++) ball(g, skin, 0, 0.035 - k * 0.021, -0.059, 0.049, 0.016, 0.025)
      ball(g, skin, -d * 0.041, 0.034, -0.012, 0.025, 0.024, 0.049)
      // Skin belongs to this view. Art helpers share their materials globally.
      for (const child of g.children) {
        if (child instanceof T.Mesh && child.material.color.getHex() === skin) child.material = this.skin
      }
      this.fists.push(g)
    }
  }
  // A short pinching movement replaces the attack animation for a lift.
  // Build it only when needed, reusing the same rig on each success.
  private cash?: T.Group
  private cashHand() {
    const palm = group(this.camera)
    const skin = 0xc48760
    line(palm, skin, [0.21, -0.16, 0.25], [0.033, -0.014, 0.027], 0.042)
    line(palm, 0x134051, [0.11, -0.077, 0.122], [0.083, -0.055, 0.089], 0.048)
    line(palm, 0xf6bc36, [0.093, -0.062, 0.102], [0.089, -0.059, 0.097], 0.049)
    ball(palm, skin, 0.012, 0, 0, 0.053, 0.045, 0.031)
    for (let i = 0; i < 4; i++) {
      const h = 0.026 - 0.015 * i
      line(palm, skin, [0, h, -0.012], [-0.065 + i * 0.007, h + 0.017, -0.025], 0.011)
      ball(palm, skin, -0.065 + i * 0.007, h + 0.017, -0.025, 0.011)
    }
    const notes = group(palm, -0.038, 0.007, 0.001)
    for (let i = -1; i <= 1; i++) {
      const note = group(notes, 0, 0, i * 0.003)
      note.rotation.z = i * 0.33 + 0.26
      box(note, 0xb7e795, 0, 0.04, 0, 0.072, 0.144, 0.002)
      box(note, 0x28735d, 0, 0.04, 0.0011, 0.064, 0.136, 0.0005)
      box(note, 0x7fd198, 0, 0.04, 0.0015, 0.057, 0.129, 0.0003)
      if (i === 1) {
        ball(note, 0x23604b, 0, 0.049, 0.002, 0.021, 0.026, 0.001)
        ball(note, 0xffdd76, 0, 0.049, 0.003, 0.016, 0.019, 0.001)
        box(note, 0x23604b, 0, 0.049, 0.004, 0.007, 0.023, 0.001)
        for (const x of [-0.021, 0.021]) ball(note, 0x28614b, x, 0.093, 0.002, 0.005, 0.006, 0.001)
      }
    }
    line(palm, skin, [0.015, 0.007, 0.013], [-0.034, 0.027, 0.017], 0.014)
    ball(palm, skin, -0.034, 0.027, 0.017, 0.014)
    for (const child of palm.children) {
      if (child instanceof T.Mesh && child.material.color.getHex() === skin) child.material = this.skin
    }
    return palm
  }
  private liftCash(age: number) {
    if (age < 0 || age > 1160) {
      if (this.cash) this.cash.visible = false
      return
    }
    const palm = (this.cash ??= this.cashHand())
    const reach = T.MathUtils.smootherstep(age, 0, 430)
    const away = T.MathUtils.smootherstep(age, 680, 1160)
    palm.visible = true
    palm.position.set(
      0.063 + 0.153 * away,
      -0.158 - 0.34 * away - 0.18 * (1 - reach),
      -0.484 - 0.22 * (1 - reach) - 0.084 * away,
    )
    palm.rotation.set(-0.21, 0.13 - 0.27 * reach, 0.21 * reach - 0.9 * away)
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
      this.skin.color.setHex(handColor(subject, style))
    }
    this.visions.update(w, own && !arrest ? subject : -1, now)
    this.effects.update(this.scene, w, now, this.camera)
    const p = w.people[subject],
      grab =
        w.step === 'meet' && w.chase && w.chase.holder >= 0 && (subject === 5 || w.chase.holder === subject)
    const punch = cycle(p, now)
    const showCash =
      own &&
      !arrest &&
      !grab &&
      !w.raid &&
      !handsBusy(p) &&
      !p.inside &&
      !prefs.motion &&
      p.seat < 0 &&
      p.kart < 0 &&
      punch < 0.01 &&
      p.swipeAt !== undefined &&
      now - p.swipeAt < 1160
    this.liftCash(showCash ? now - p.swipeAt! : -1)
    this.fists.forEach((g, j) => {
      const d = j ? 1 : -1,
        u = j ? punch : 0
      if (own && !arrest && p.ring?.kind === 'phantom') {
        g.visible = true
        g.position.set(d * 0.035, -0.21 + 0.04 * Math.sin(now * 0.011), -0.49)
        g.rotation.set(0.9, 0, d * 1.42)
        return
      }
      g.visible = !arrest && (!!grab || u > 0.01)
      g.position.set(
        d * (0.211 - u * 0.15),
        -0.231 + u * 0.126 + (grab ? 0.019 * Math.sin(now * 0.017 + d) : 0),
        -0.361 - 0.36 * u - (grab ? 0.22 : 0),
      )
      g.rotation.y = d * 0.19
      g.rotation.z = d * (0.29 + 0.56 * u)
    })
    for (const g of this.pool) g.visible = false
    if (arrest) return
    const counts = new Map<number, number>()
    for (const item of w.loot) {
      if (item.who < -1) continue
      const id = own ? perceivedProp(p, item.id) : item.id,
        k = counts.get(id) || 0
      counts.set(id, k + 1)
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
      const g = bucket[k],
        owner = w.people[item.who]
      g.visible = true
      g.getObjectByName('beacon')!.visible = !!item.ground && item.who < 0
      g.scale.setScalar(1)
      g.rotation.set(0, 0, 0)
      if (item.who === subject) {
        if (
          showCash ||
          grab ||
          handsBusy(p) ||
          p.inside ||
          p.kart >= 0 ||
          p.seat >= 0 ||
          punch > 0.01 ||
          w.step === 'squad'
        )
          g.visible = false
        g.position.set(0.26, -0.207, -0.55).applyQuaternion(this.camera.quaternion).add(this.camera.position)
        g.quaternion.copy(this.camera.quaternion)
        g.scale.setScalar(0.47)
      } else if (owner) {
        const body = people[item.who],
          hand = palms.get(body)
        g.visible =
          !w.raid?.hiding?.[item.who]?.inside &&
          body.visible &&
          !handsBusy(owner) &&
          !(
            w.step === 'meet' &&
            w.chase &&
            w.chase.holder >= 0 &&
            (item.who === 5 || item.who === w.chase.holder)
          ) &&
          owner.seat < 0 &&
          owner.kart < 0 &&
          !owner.inside
        if (!g.visible) continue
        g.scale.setScalar(0.79)
        g.quaternion.copy(body.quaternion)
        if (hand) partyGrip(g, hand, id)
        else g.position.set(0.33, 0.914, 0.18).applyQuaternion(body.quaternion).add(body.position)
      } else {
        g.position.set(item.x, item.ground ? 0.62 + 0.037 * Math.sin(now * 0.003 + id) : 1.093, item.z)
        g.rotation.y = item.ground ? now * 0.00083 : -pi / 2
      }
    }
  }
}
