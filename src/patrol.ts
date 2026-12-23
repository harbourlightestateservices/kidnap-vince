import { homeAddress } from '../shared/bedrooms'
import { frontZ } from '../shared/homes'
import * as T from 'three'
import { plate } from './town'
import { imaginedRaid } from '../shared/buzz'
import { active } from '../shared/data'
import { arrestAge, clamp, pi, stopX, type World } from '../shared/sim'
import { type RoomState } from '../shared/data'
import { box, ball, ring, group, tube, line } from './art'
import { StreetPerson } from './street-people'
import { deckHeight } from './charter'
import { custodyView } from '../shared/raid'
import { RaidView } from './raid'
import { sound, streetSpeech } from './audio'
import { witnessId } from '../shared/commerce'
import type { Actor } from './actors'
const ease = (t: number) => T.MathUtils.smoothstep(t, 0, 1)
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
function cuffs(root: T.Group) {
  const set = group(root)
  const loops = [-1, 1].map(() => {
    const g = group(set)
    for (const d of [-1, 1]) {
      const link = ring(g, 0xadbac1, 0, d * 0.009, 0, 0.048, 0.0065)
      link.rotation.x = pi / 2
    }
    box(g, 0x75858d, 0, 0, -0.047, 0.041, 0.028, 0.014)
    return g
  })
  const chain = Array.from({ length: 9 }, (_, j) => {
    const r = ring(set, 0xa9b6be, 0, 0, 0, 0.012, 0.0038)
    r.rotation.x = j % 2 ? pi / 2 : 0
    return r
  })
  return { set, loops, chain }
}
function observer(root: T.Group) {
  const mount = group(root),
    camera = group(mount, 0, 3.42, 0)
  tube(mount, 0x384349, 0, 1.72, 0, 0.058, 3.44)
  tube(mount, 0x2d343c, 0, 0.338, 0, 0.091, 0.675)
  tube(mount, 0x61707a, 0, 0.144, 0, 0.125, 0.05)
  box(camera, 0x172630, 0, 0.014, 0.183, 0.105, 0.1, 0.38)
  box(camera, 0xe2dfd4, 0, 0.105, 0.36, 0.27, 0.205, 0.422, 1).rotation.x = 0.29
  box(camera, 0x283439, 0, 0.041, 0.552, 0.231, 0.185, 0.061, 1).rotation.x = 0.29
  const lens = tube(camera, 0x192739, 0, 0.036, 0.6, 0.065, 0.077)
  lens.rotation.x = pi / 2 + 0.29
  box(camera, 0xd5d5cb, 0, 0.185, 0.41, 0.311, 0.032, 0.573).rotation.x = 0.29
  const light = ball(camera, 0x62deaf, 0.087, 0.005, 0.584, 0.021)
  light.material = new T.MeshBasicMaterial({ color: 0x57ffc2 })
  return { mount, camera, light }
}
function dropped(parent: T.Group) {
  const phone = group(parent)
  box(phone, 0x101518, 0, 0, 0, 0.089, 0.019, 0.159, 1)
  box(phone, 0x8ad6fb, 0, 0.012, 0, 0.081, 0.005, 0.143)
  return phone
}
function reach() {
  const g = new T.Group()
  line(g, 0xbd8667, [0.23, -0.28, 0.37], [0, 0, 0], 0.04)
  ball(g, 0xc59170, 0, 0, 0, 0.052, 0.064, 0.026)
  for (let i = 0; i < 4; i++) {
    ball(
      g,
      0xcd997b,
      -0.032 + i * 0.022,
      0.078 - 0.009 * Math.abs(i - 1),
      -0.012,
      0.011,
      0.055,
      0.013,
    ).rotation.x = -0.21
  }
  ball(g, 0xc28f6e, -0.057, 0.023, -0.013, 0.016, 0.038, 0.018).rotation.z = 0.66
  return g
}
// First-person hands on the driver's wheel. No gameplay input is read here.
export function wheelGrip(parent: T.Group) {
  const hands = group(parent)
  for (const d of [-1, 1]) {
    const g = group(hands, d * 0.184, 0.042, 0.004)
    g.rotation.z = d * 0.16
    ball(g, 0xbf8766, 0, 0, 0.022, 0.041, 0.057, 0.036)
    for (let i = 0; i < 4; i++) ball(g, 0xcf9876, -d * 0.01, 0.033 - i * 0.021, -0.003, 0.032, 0.013, 0.032)
    ball(g, 0xd09a75, -d * 0.024, 0.012, 0.033, 0.017, 0.036, 0.018).rotation.z = d * 0.8
    line(g, 0xbd8464, [0, -0.018, 0.023], [0.036 * d, -0.165, 0.235], 0.042)
  }
  return hands
}

export class Patrol {
  private lastPursuit = -1
  root = new T.Group()
  private raid = new RaidView(this.root)
  prepare() {
    this.raid.prepare()
  }
  team = [0, 1, 2].map((i) => new StreetPerson('officer', i))
  walkers: StreetPerson[] = []
  phones: T.Group[] = []
  private reportSigns: T.Mesh[] = []
  swatHand = reach()
  camera = observer(this.root)
  cuffs = cuffs(this.root)
  lastArrest = -1
  lastAlert = -1
  lastDrop = -1
  light = new T.PointLight(0x6a99ff, 0, 6)
  arresting = false
  constructor(scene: T.Scene) {
    scene.add(this.root)
    this.root.add(this.light, ...this.team.map((a) => a.root))
  }
  civilians(w: World, now: number, cam: T.PerspectiveCamera, reduced: boolean, film: boolean) {
    const state = w.watch
    if (!this.swatHand.parent) cam.add(this.swatHand)
    this.swatHand.visible = false
    const seen = !!state && !film
    this.camera.mount.visible = seen
    for (const a of this.walkers) if (a) a.root.visible = false
    for (const q of this.phones) if (q) q.visible = false
    for (const sign of this.reportSigns) if (sign) sign.visible = false
    if (!state || !seen) return
    const eye = state.lens,
      alarm = state.flash > now
    this.camera.mount.position.set(eye.x, 0, eye.z)
    this.camera.camera.rotation.y = eye.yaw
    this.camera.light.material.color.setHex(alarm ? 0xff3021 : 0x63ffae)

    this.camera.light.scale.setScalar(alarm ? 0.044 : 0.021)
    if (alarm && state.flash !== this.lastAlert) {
      this.lastAlert = state.flash
      sound('watch')
    }
    for (const q of state.crowd) {
      const d = Math.hypot(q.x - cam.position.x, q.z - cam.position.z)
      if (d < 0.44 || d > 46) continue
      if (q.reporting && q.until > now && (w.scanUntil || 0) > now) {
        const sign = (this.reportSigns[q.id] ??= plate(
          this.root,
          'REPORTING',
          0,
          0,
          0,
          1.38,
          0.32,
          0,
          '#ad1f43',
        ))
        sign.visible = true
        sign.position.set(q.x, 2.32, q.z)
        sign.quaternion.copy(cam.quaternion)
      }
      const actor = (this.walkers[q.id === 6 ? 6 : q.style] ??= new StreetPerson(
        'walker',
        q.id === 6 ? 6 : q.style,
      ))
      if (!actor.root.parent) this.root.add(actor.root)
      actor.root.visible = true
      actor.root.position.set(q.x, 0.148, q.z)
      actor.root.rotation.y = q.yaw
      const progress = q.call ? ease((now - q.call) / 300) : 0
      const walking = q.call || q.dropped || (q.pause ?? 0) > now ? 0 : 0.72
      const time = q.walk * (5.4 + 0.33 * (q.id % 4)) + q.id
      const talking = !q.call && !q.dropped && (q.pause ?? 0) > now
      actor.pose(time, walking, progress, q.look + (q.react > now ? 0.46 : 0), 0, 0, 0, false, 0, -1, undefined, talking ? 1 : 0)
      if (!reduced && d < 7) {
        const id = witnessId(w, q.id)
        actor.express(id, now, talking ? streetSpeech(id) : 0)
      }
      if (q.dropped) {
        const t = clamp((now - q.dropped) / 645, 0, 1)
        if (t < 1 && q.by === this.local) {
          this.swatHand.visible = true
          this.swatHand.position.set(
            0.31 - 0.46 * t,
            -0.36 + (reduced ? 0.17 : 0.33) * Math.sin(t * pi),
            -0.53,
          )
          this.swatHand.rotation.z = 0.5 + t * 0.96
        }
        actor.torso.rotation.x = -0.19 * Math.sin(t * pi)
        actor.head.rotation.x =
          0.41 * ease((now - q.dropped) / 800) * (1 - ease((now - q.dropped - 2000) / 900))
        if (this.lastDrop !== q.dropped) {
          this.lastDrop = q.dropped
          sound('clatter')
        }
        const phone = (this.phones[q.id] ??= dropped(this.root))
        phone.visible = true
        const x = -0.105 - 0.52 * t,
          z = 0.045 + 0.24 * t
        phone.position.set(
          q.x + x * Math.cos(q.yaw) + z * Math.sin(q.yaw),
          0.17 + 1.59 * (1 - t * t) + 0.19 * Math.sin(pi * t),
          q.z + z * Math.cos(q.yaw) - x * Math.sin(q.yaw),
        )
        phone.rotation.set((1 - t) * (reduced ? 1 : 7.95), q.id + 4 * t, 0)
      }
    }
  }
  local = -1
  update(
    s: RoomState,
    now: number,
    me: number,
    cam: T.PerspectiveCamera,
    players: T.Group[],
    actors: Actor[],
    reduced: boolean,
  ) {
    this.local = me
    const w = s.world!,
      a = arrestAge(w.people[me], now)
    const inShot = w.step === 'squad',
      home = w.step === 'house'
    const caught = w.people.map((p) => arrestAge(p, now))
    const focus = a >= 0 ? me : caught.findIndex((t) => t >= 0)
    const spectator = me < 0 && focus >= 0
    this.arresting = a >= 0 || spectator
    const age = focus >= 0 ? caught[focus] : -1
    const elapsed = (now - (w.squadAt ?? w.since)) / 1000
    const origin = stopX(w.trip)
    const opening = w.openingAlert
    this.civilians(w, now, cam, reduced, this.arresting)
    this.cuffs.set.visible = false
    this.light.intensity = 0
    for (const officer of this.team) officer.root.visible = false
    if (w.raid?.pursuit?.kind === 'road' && this.lastPursuit !== w.raid.started && elapsed < 1.5) {
      this.lastPursuit = w.raid.started
      sound('pursuit')
    }
    const projected = !this.arresting && s.players[me] && active(s.players[me]) ? imaginedRaid(w, me, now) : w
    this.raid.update(projected, now, cam, reduced, this.arresting)
    if (inShot && w.raid && !this.arresting) {
      const q = w.raid.officers.find((o) => o.alert) || w.raid.officers[0]
      this.light.position.set(q.x, 1.8 + q.y, q.z)
      this.light.color.setHex(reduced || Math.sin(elapsed * 6.6) > 0 ? 0x568fff : 0xf2584a)
      this.light.intensity = reduced ? 0 : w.zone === 1 ? 6.3 : 2.1
    }
    if (age < 0 || (home && !this.arresting)) return
    const started = w.people[focus].arrestedAt!
    if (this.arresting && started !== this.lastArrest) {
      this.lastArrest = started
      sound('arrest')
    }
    const turn = ease((age - 0.87) / 1.38),
      wrists = ease((age - 1.2) / 1.17),
      departing = ease((age - 2.82) / 2.5)
    const distance = Math.max(2.84, 1.76 / cam.aspect)
    // Stage marine arrests on the working deck, even if the rider was intercepted offshore.
    // Look in from the bow so the wheelhouse cannot block the shot.
    const sea = w.raid?.pursuit?.kind === 'sea' ? w.raid.pursuit : undefined
    const floor = sea ? deckHeight(w, now, reduced) : 0.148
    const view = sea
      ? { x: origin, z: sea.anchor + distance, yaw: pi }
      : w.raid
        ? custodyView(w, w.people[focus], distance)
        : undefined
    const yaw = view?.yaw ?? 0,
      c = Math.cos(yaw),
      d = Math.sin(yaw)
    // A private arrest plays outside that player's own porch.
    const address = homeAddress(w, focus)
    const x = sea
      ? origin - 0.24 + departing * 1.12
      : (address
          ? address.x + address.front + 0.25
          : w.raid
            ? w.people[focus].x
            : opening
              ? 4.65
              : origin + (home ? 1 : 1.8)) -
        departing * 1.8 * c
    const z = sea
      ? sea.anchor
      : w.raid
        ? w.people[focus].z - departing * 1.8 * d
        : opening
          ? -8.67
          : home
            ? address
              ? address.z + frontZ - 2.1
              : -17.46
            : -26.68
    if (this.arresting) for (const g of players) g.visible = false
    const friend = players[focus],
      actor = actors[focus]
    friend.visible = true
    friend.position.set(x, floor, z)
    friend.rotation.set(0, -2.95 + turn * 1.76 - yaw, 0)
    actor.fit(s.players[focus].gear, s.outfit, s.players[focus].style)
    actor.detained(age, wrists, departing)
    friend.updateMatrixWorld(true)
    const hands = [actor.j.handR, actor.j.handL]
    if (wrists > 0.83 && hands.every(Boolean)) {
      const { set, loops, chain } = this.cuffs
      set.visible = true
      hands.forEach((b, i) => {
        b.getWorldPosition(loops[i].position)
        b.getWorldQuaternion(loops[i].quaternion)
      })
      chain.forEach((link, i) => {
        const u = i / (chain.length - 1)
        link.position.lerpVectors(loops[0].position, loops[1].position, u)
        link.position.y -= 0.03 * Math.sin(pi * u)
      })
    }
    const lead = this.team[1],
      support = this.team[0],
      arrive = ease(age / 1.65)
    lead.root.visible = true
    const sx = 0.54 + (1 - arrive) * 2.09,
      sz = 0.094 + (1 - arrive) * (sea ? 1 : 1.62)
    lead.root.position.set(x + sx * c - sz * d, floor, z + sx * d + sz * c)
    lead.root.rotation.y = -1.72 - 0.19 * (1 - turn) - yaw
    lead.pose(age * 8.2, arrive < 0.97 ? 0.9 : departing > 0 ? 0.72 : 0, 0, -0.14, 1)
    support.root.visible = true
    support.root.position.set(x - 1.32 * c - 1.12 * d, floor, z - 1.32 * d + 1.12 * c)
    support.root.rotation.y = 2.55 - yaw
    support.pose(age * 2.2, 0, 0, -0.14)
    this.team[2].root.visible = false
    if (this.arresting) {
      // Only the eliminated client's camera cuts away. The survivors retain free look.
      const pivot = x + 0.085
      cam.fov = cam.aspect < 0.86 ? 68 : 50
      cam.position.set(view?.x ?? pivot + 0.62, floor + 1.372, view?.z ?? z - distance)
      cam.lookAt(pivot, floor + 0.987, z + 0.04)
      cam.updateProjectionMatrix()
    }
  }
}
