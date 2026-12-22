import * as T from 'three'
import { giftPrice } from '../shared/commerce'
import { approachMs, shops, visitMs, type Gift } from '../shared/gifts'
import { phonePaused, wifeOf, partnerLook } from '../shared/phone'
import { clamp, dist, roadZ, type World } from '../shared/sim'
import { vehicleOf } from '../shared/fleet'
import { group, box, ball, ring, tube, batch, ink, snow, gold } from './art'
import { plate } from './town'
import type { Actor } from './actors'

function parcel(g: T.Group, kind: Gift) {
  if (kind === 'chocolate') {
    box(g, 0x512333, 0, 0, 0, 0.34, 0.17, 0.25, 0.03)
    box(g, 0xa93e44, 0, 0.07, 0, 0.35, 0.055, 0.26)
    box(g, gold, 0, 0, 0, 0.053, 0.2, 0.27)
    for (const d of [-1, 1]) ring(g, gold, d * 0.046, 0.135, 0, 0.043, 0.013).scale.y *= 0.62
  } else {
    tube(g, 0xf7bc8e, 0, 0, 0, 0.053, 0.31, 2.6)
    tube(g, 0x348466, 0, 0.016, 0, 0.1, 0.043)
    for (let n = 0; n < 7; n++) {
      const x = Math.sin(n * 2.4) * 0.119,
        z = Math.cos(n * 2.4) * 0.119
      ball(g, 0x30765f, x, 0.164, z, 0.085, 0.112, 0.07)
      ball(g, [0xea4a6a, 0xffc24f, 0xffeee8][n % 3], x, 0.246, z, 0.08)
    }
    ball(g, 0xf56c88, 0, 0.29, 0, 0.102)
  }
}
function counter(kind: Gift) {
  const g = new T.Group(),
    flowers = kind === 'flowers',
    accent = flowers ? 0xcd4164 : 0x6d3944
  box(g, 0x2c4444, 0, 0.51, 0.52, 3.54, 1.02, 1.04)
  box(g, 0xb37c55, 0, 1, 0.49, 3.72, 0.13, 1.27)
  for (const d of [-1, 1]) {
    box(g, snow, d * 1.62, 1.66, 0.65, 0.108, 2.26, 0.105)
    ball(g, gold, d * 1.62, 2.07, 0.34, 0.114)
  }
  for (let k = -4; k <= 4; k++) {
    const color = k % 2 ? snow : accent
    box(g, color, k * 0.42, 2.53, 0.47, 0.42, 0.096, 1.79).rotation.x = -0.18
    box(g, color, k * 0.42, 2.27, -0.38, 0.42, 0.28, 0.09, 0.04)
  }
  for (let j = -2; j <= 2; j++) {
    const item = group(g, j * 0.61, flowers ? 1.23 : 1.166, 0.24)
    parcel(item, kind)
    if (!flowers) parcel(group(item, -0.036, 0.21, 0.016), kind)
  }
  batch(g)
  plate(
    g,
    flowers ? 'FLOWERS' : 'CHOCOLATE',
    0,
    2.95,
    0.07,
    3.51,
    0.61,
    Math.PI,
    flowers ? '#993352' : '#542b36',
    '#ffedb5',
  )
  plate(g, (flowers ? 'BOUQUET  $' : 'GIFT BOX  $') + giftPrice[kind], 0, 0.58, -0.01, 2.18, 0.36, Math.PI, '#203d44')
  return g
}
function partner(i: number) {
  const { glasses: red, wavy, skin, hair } = partnerLook(i),
    blonde = i === 5
  const dress = red ? 0x248980 : blonde ? 0x658ad4 : wavy ? 0x874c86 : 0xcc4d59
  const root = new T.Group(),
    body = group(root)
  tube(body, dress, 0, 0.908, 0, 0.25, 0.47, 0.69)
  tube(body, dress, 0, 1.203, 0, 0.166, 0.31, 1.18)
  tube(body, 0xffc779, 0, 1.072, 0, 0.195, 0.039)
  tube(body, skin, 0, 1.39, 0, 0.079, 0.185)
  ball(body, skin, 0, 1.575, 0.012, 0.178, 0.223, 0.164)
  ball(body, hair, 0, 1.596, -0.074, 0.209, 0.258, 0.169)
  ball(body, hair, -0.07, 1.746, 0.049, 0.155, 0.091, 0.122).rotation.z = 0.33
  ball(body, hair, 0.111, 1.733, 0.039, 0.11, 0.093, 0.118).rotation.z = -0.44
  for (const d of [-1, 1]) {
    for (let n = 0; n < (wavy ? 6 : 1); n++) {
      const x = d * (0.174 + (wavy ? Math.sin(n * 2) * 0.025 : 0))
      ball(
        body,
        hair,
        x,
        wavy ? 1.654 - n * 0.078 : 1.48,
        -0.038,
        wavy ? 0.084 : 0.062,
        wavy ? 0.096 : red ? 0.19 : 0.282,
        0.108,
      )
    }
    ball(body, ink, d * 0.073, 1.582, 0.163, 0.017, 0.024, 0.012)
    ball(body, snow, d * 0.073 + 0.005, 1.589, 0.174, 0.005)
    box(body, hair, d * 0.073, 1.646, 0.158, 0.058, 0.012, 0.012).rotation.z = d * 0.19
    if (red) ring(body, ink, d * 0.073, 1.582, 0.18, 0.059, 0.009)
    ball(body, gold, d * 0.179, 1.494, 0.074, 0.018, 0.03, 0.018)
  }
  if (red) box(body, ink, 0, 1.584, 0.185, 0.038, 0.012, 0.013)
  ball(body, 0xaa465b, 0, 1.493, 0.162, 0.043, 0.012, 0.007)
  batch(body)
  const legs = [-1, 1].map((d) => {
    const leg = group(root, d * 0.093, 0.74, 0)
    tube(leg, skin, 0, -0.342, 0, 0.073, 0.66)
    box(leg, ink, 0, -0.676, 0.042, 0.152, 0.127, 0.245, 0.025)
    return leg
  })
  const arms = [-1, 1].map((d) => {
    const a = group(root, d * 0.218, 1.304, 0)
    ball(a, dress, 0, -0.055, 0, 0.084, 0.145, 0.084)
    tube(a, skin, 0, -0.274, 0, 0.062, 0.33)
    ball(a, skin, 0, -0.478, 0, 0.069, 0.091, 0.065)
    a.rotation.z = d * 0.13
    return a
  })
  const bouquet = group(arms[0], 0, -0.465, 0.02),
    choc = group(arms[0], 0, -0.469, 0.02)
  parcel(bouquet, 'flowers')
  parcel(choc, 'chocolate')
  const label = plate(root, wifeOf(i), 0, 2.09, 0, 0.84, 0.225, 0, '#7c3052')
  return { root, arms, legs, bouquet, choc, label }
}
function handset() {
  const g = new T.Group()
  box(g, 0x142035, 0, 0, 0, 0.033, 0.224, 0.119, 0.012)
  box(g, 0x50f1d7, -0.018, 0.012, 0, 0.006, 0.18, 0.102)
  ball(g, ink, -0.023, 0.072, 0.026, 0.008, 0.018, 0.018)
  return g
}
export class GiftScene {
  private stalls: T.Group[] = []
  private visitors = new Map<number, ReturnType<typeof partner>>()
  private phones = new Map<number, T.Group>()
  constructor(private scene: T.Scene) {
    const stock = { flowers: counter('flowers'), chocolate: counter('chocolate') }
    this.stalls = shops.map((q) => {
      const stall = stock[q.gift].clone()
      stall.position.set(q.x, 0, q.z + 0.55)
      stall.rotation.y = -Math.atan((roadZ(q.x + 1) - roadZ(q.x - 1)) / 2)
      scene.add(stall)
      return stall
    })
  }
  resetPhones() {
    for (const phone of this.phones.values()) phone.visible = false
  }
  update(w: World, cam: T.Camera, actors: Actor[], now: number, subject: number, reduced: boolean) {
    this.stalls.forEach((g, k) => (g.visible = !w.jail && Math.abs(shops[k].x - cam.position.x) < 85))
    for (const v of this.visitors.values()) v.root.visible = false
    this.resetPhones()
    if (phonePaused(w)) return
    w.people.forEach((p, i) => {
      const c = p.phone
      if (!c || p.arrestedAt !== undefined) return
      if (c.state === 'talking' && !p.ring && !c.talk?.paused && actors[i]?.j.head) {
        const b = actors[i].j,
          arm = b.upper_armR,
          fore = b.forearmR
        let phone = this.phones.get(i)
        if (!phone) {
          phone = handset()
          this.phones.set(i, phone)
          b.head.add(phone)
          phone.position.set(-0.093, -0.006, 0.055)
          phone.rotation.set(-0.28, 0.3, -0.13)
        }
        phone.visible = true
        if (b.handR) {
          arm.quaternion.setFromUnitVectors(
            fore.position.clone().normalize(),
            new T.Vector3(-0.04, -0.096, 0.243).normalize(),
          )
          const lift = new T.Vector3(0.072, 0.257, -0.141)
            .normalize()
            .applyQuaternion(arm.quaternion.clone().invert())
          fore.quaternion.setFromUnitVectors(b.handR.position.clone().normalize(), lift)
          b.head.rotation.z = 0.116
        }
      }
      if (
        c.paused ||
        !(c.state === 'visit' || c.state === 'thanks' || c.state === 'home') ||
        dist(p, w.people[subject]) > 80
      )
        return
      let v = this.visitors.get(i)
      if (!v) {
        v = partner(i)
        this.visitors.set(i, v)
        this.scene.add(v.root)
      }
      const happy = c.state === 'thanks',
        leaving = happy ? clamp(1 - (c.due - now) / 3400, 0, 1) : 0
      const walk =
        c.state === 'home'
          ? 0
          : happy
            ? clamp((leaving - 0.41) / 0.59, 0, 1)
            : clamp((c.due - now - visitMs + approachMs) / approachMs, 0, 1)
      const yaw = c.approach ?? p.yaw,
        seated = p.seat >= 0
      const a = seated ? vehicleOf(w, p.seat).yaw + (p.seat % 2 ? 1 : -1) * 1.25 : yaw
      const range = (seated ? 2.45 : 1.95) + walk * 5.7
      v.root.visible = true
      v.root.position.set(p.x + Math.sin(a) * range, 0, p.z - Math.cos(a) * range)
      v.root.rotation.y = -a + Math.PI * clamp((leaving - 0.32) * 6, 0, 1)
      v.root.rotation.z = c.state === 'home' && !reduced ? 0.045 * Math.sin(now * 0.01) : 0
      const step = walk && !reduced ? Math.sin(now * 0.011) * 0.47 : 0
      v.legs[0].rotation.x = step
      v.legs[1].rotation.x = -step
      v.arms[0].rotation.x = happy ? -1.13 : -step * 0.6
      v.arms[1].rotation.z = happy ? 2.44 + (reduced ? 0 : 0.26 * Math.sin(now * 0.014)) : 0.18
      v.arms[1].rotation.x = step * 0.6
      v.choc.visible = happy && c.received === 'chocolate'
      v.bouquet.visible = happy && c.received === 'flowers'
      v.bouquet.rotation.x = 1.13
      v.label.lookAt(cam.position)
      // The windshield and the B-pillar otherwise hide the handoff from a seated player.
      if (i === subject && seated && !w.raid && !w.incident && Math.abs(vehicleOf(w, p.seat).speed) < 1.5) {
        cam.position.set(p.x + Math.sin(a) * 1.06, 1.72, p.z - Math.cos(a) * 1.06)
        cam.lookAt(v.root.position.x, 1.21, v.root.position.z)
      }
    })
  }
}
