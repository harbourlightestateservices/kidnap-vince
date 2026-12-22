import {prefs} from './audio'
import { PropEffects } from './propEffects'
import { Visions } from './buzz'
import { perceivedProp } from '../shared/buzz'
import * as T from 'three'
import { box, ball, line, tube, group, ring } from './art'
import { prop } from './venues'
import { clamp, pi, type World, type Driver } from '../shared/sim'
import type { Actor } from './actors'
import { decodeStyle } from '../shared/style'
import { skinColors } from './stylist-colors'

const cycle = (q: Driver, now: number) => Math.sin(pi * clamp((now - (q.punchAt ?? -999)) / 440, 0, 1))
export function posture(a: Actor, g: T.Group, q: Driver, i: number, w: World, now: number) {
  const b = a.j,
    c = w.step === 'meet' ? w.chase : undefined,
    hold = c && c.holder >= 0
  g.rotation.order = 'YXZ'
  g.rotation.x = 0
  if (!b.head || q.seat >= 0 || q.kart >= 0 || (q.inside && w.stop !== 2)) return
  const crawl = Math.sin(now * 0.009) * Math.min(1, q.speed)
  const punch = cycle(q, now)
  const revive = q.ring?.kind === 'phantom'
  if (revive) {
    a.model.position.y -= 0.54
    b.chest.rotation.x = 0.81 + 0.09 * Math.sin(now * 0.011)
    b.head.rotation.x = 0.23
  } else if ((q.dance??0)>now&&!q.stance&&!w.incident&&!hold&&!q.ring&&q.phone?.state!=='talking'){
    // Alternate the weight-bearing leg, with the shoulders a beat behind.
    const left=(q.dance??0)-now
    const amount=prefs.motion?.28:Math.min(1,left/320)
    const beat=prefs.motion?1:left*.0096,rock=Math.sin(beat),kick=Math.cos(beat)
    b.chest.rotation.y=amount*.32*rock
    b.chest.rotation.z=amount*.16*kick
    b.head.rotation.x=amount*.125*Math.sin(beat*2)
    a.model.position.y-=amount*(1-Math.cos(beat*2))*.048
    for(const [d,side] of [[1,'L'],[-1,'R']] as const){
      const lift=Math.max(0,d*rock)*amount
      b['upper_arm'+side].rotation.set(-.75*amount-lift*.9,0,d*amount*(1.03+kick*d*.54))
      b['forearm'+side].rotation.x=-.55*amount-.52*lift
      b['thigh'+side].rotation.set(-.39*lift,0,d*(.066+.16*lift))
      b['shin'+side].rotation.x=.62*lift+.11*amount
    }
    return
  } else if (q.stance === 'prone') {
    g.rotation.x = pi / 2
    g.position.y += 0.255
    g.translateY(-0.75)
    b.head.rotation.x = -0.76
  } else if (q.stance === 'crouch') {
    a.model.position.y -= 0.54
    b.chest.rotation.x = 0.52
    b.head.rotation.x = -0.31
  }
  for (const [side, d] of [
    ['L', 1],
    ['R', -1],
  ] as const) {
    const arm = b['upper_arm' + side],
      fore = b['forearm' + side]
    if (revive) {
      b['thigh' + side].rotation.x = -1.18
      b['shin' + side].rotation.x = 1.62
      arm.rotation.set(-0.52 + 0.12 * Math.sin(now * 0.011), 0, -d * 0.19)
      fore.rotation.x = -0.21
    } else if (q.stance === 'prone') {
      arm.rotation.set(-2.28 + 0.34 * crawl * d, 0, 0.35 * d)
      fore.rotation.x = -1.13
      b['thigh' + side].rotation.x = 0.29 * d * crawl
      b['shin' + side].rotation.x = 0.32 - 0.26 * d * crawl
    } else if (q.stance === 'crouch') {
      b['thigh' + side].rotation.x = -1.3 + 0.17 * d * crawl
      b['shin' + side].rotation.x = 2.21 - 0.3 * d * crawl
      arm.rotation.x = 0.25
      fore.rotation.x = -1.14
    }
    if (hold && (i === 5 || i === c.holder)) {
      const s = Math.sin(now * 0.019 + d)
      arm.rotation.set(i === 5 ? -0.45 + 0.48 * s : -1.35 + s * 0.06, 0, d * (i === 5 ? 0.72 : 0.19))
      fore.rotation.x = i === 5 ? -1.18 : -0.37
      b.chest.rotation.y = 0.18 * s
    } else if (side === 'R' && punch > 0) {
      arm.rotation.x = -1.49 * punch
      fore.rotation.x = -1.2 * (1 - punch)
      b.chest.rotation.y = -punch * 0.36
    }
  }
}

export class PartyView {
  visions: Visions
  effects = new PropEffects()
  fists: T.Group[] = []
  private skin = new T.MeshStandardMaterial({ color: 0xc48760, roughness: 0.83 })
  private appearance = ''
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
  update(
    w: World,
    subject: number,
    people: T.Group[],
    now: number,
    arrest: boolean,
    own: boolean,
    style = '',
  ) {
    if (this.appearance !== style) {
      this.appearance = style
      this.skin.color.setHex(skinColors[decodeStyle(style).skin] || 0xc48760)
    }
    this.visions.update(w, own && !arrest ? subject : -1, now)
    this.effects.update(this.scene, w, now, this.camera)
    const p = w.people[subject],
      grab =
        w.step === 'meet' && w.chase && w.chase.holder >= 0 && (subject === 5 || w.chase.holder === subject)
    const punch = cycle(p, now)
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
        if (grab || p.inside || p.kart >= 0 || p.seat >= 0 || punch > 0 || w.step === 'squad')
          g.visible = false
        g.position.set(0.26, -0.207, -0.55).applyQuaternion(this.camera.quaternion).add(this.camera.position)
        g.quaternion.copy(this.camera.quaternion)
        g.scale.setScalar(0.47)
      } else if (owner) {
        g.visible =
          !w.raid?.hiding?.[item.who]?.inside &&
          people[item.who].visible &&
          owner.seat < 0 &&
          owner.kart < 0 &&
          !owner.inside
        g.position
          .set(0.33, 0.914, 0.18)
          .applyQuaternion(people[item.who].quaternion)
          .add(people[item.who].position)
        g.scale.setScalar(0.79)
      } else {
        g.position.set(item.x, item.ground ? 0.62 + 0.037 * Math.sin(now * 0.003 + id) : 1.093, item.z)
        g.rotation.y = item.ground ? now * 0.00083 : -pi / 2
      }
    }
  }
}
