import * as T from 'three'
import { group, ball, box, tube, line, ring } from '../art'
import { venueSet, plaque } from '../venueArt'
import { ModelKit } from './kit'
import { StreetPerson } from '../street-people'
import type { ViewFrame } from './view'
import { intox } from '../../shared/buzz'
import { batch, orders, partsFor, type CounterState } from '../../shared/festival/counter'
import { bands, cardFace, slide, table, type BreakState } from '../../shared/festival/break'
import { CounterHands } from './counter-hands'

const dark = 0x132636,
  gold = 0xffc257,
  copper = 0xaf693e,
  mint = 0x53beae,
  red = 0xd54f42,
  white = 0xfff2d1,
  steel = 0x9baeb8
const sweets = [0xe99c4c, 0xf9bf91, 0x9ed9be, 0xf78086, 0xae7760]
const { smoothstep: ease, clamp, lerp } = T.MathUtils
type Frame = ViewFrame<CounterState> | ViewFrame<BreakState>
type Area = { left: number; width: number; top: number; bottom: number }
export class CounterScene {
  private kit = new ModelKit()
  private scene = new T.Scene()
  private cam = new T.PerspectiveCamera(55, 1, 0.018, 32)
  private host: StreetPerson
  private hands: CounterHands
  private packed: T.Group[] = []
  private tip = new T.Vector3()
  private props: T.Group[] = []
  private place: number
  private steam: T.Group[] = []
  constructor(k: number) {
    this.place = k
    const scene = this.scene,
      kit = this.kit
    const sun = new T.DirectionalLight(0xfff5d6, 2.25)
    sun.position.set(-4, 7, 4)
    scene.add(sun, new T.HemisphereLight(0xf3f7ff, 0xf5cdbc, 1.84))
    scene.background = new T.Color(dark)
    venueSet(kit, scene, k, true)
    const a = (this.host = new StreetPerson('walker', (k * 11 + 3) % 8))
    a.root.position.set(-0.51, 0, -3.51)
    a.root.rotation.y = 0.19
    a.root.scale.multiplyScalar(1.08)
    scene.add(a.root)
    const focus = group(scene, 0, 1.11, -2.28)
    this.hands = new CounterHands(focus, kit)
    const b = group(focus)
    const front = k === 16 ? 0.535 : 0.292
    const back = k === 16 || k === 18 ? -0.422 : -0.292
    box(b, 0x142b35, 0, 0.016, (front + back) / 2, 1.855, 0.032, front - back)
    box(b, mint, 0, 0.032, front - 0.027, 1.805, 0.008, 0.014)
    const add = (x = 0, y = 0, z = 0) => {
      const p = group(focus, x, y, z)
      this.props.push(p)
      return p
    }
    if (k === 1) {
      const mug = add()
      const shell = kit.mesh(
        focus,
        new T.CylinderGeometry(0.18, 0.145, 0.353, 30, 1, true),
        new T.MeshStandardMaterial({ color: white, side: T.DoubleSide }),
      )
      shell.position.set(0, 0.207, 0)
      const sleeve = kit.mesh(
        focus,
        new T.CylinderGeometry(0.181, 0.166, 0.185, 30, 1, true),
        new T.MeshStandardMaterial({ color: 0xb87538 }),
      )
      sleeve.position.set(0, 0.195, 0)
      ring(mug, white, 0, 0.385, 0, 0.18, 0.014).rotation.x = Math.PI / 2
      plaque(kit, focus, 'GULL', 0, 0.185, 0.19, 0.184, 0.099, '#f8eed6', '#1e554f')
      const liquid = add(0, 0.393, 0)
      tube(liquid, 0xffffff, 0, 0, 0, 0.168, 0.022)
      ring(liquid, 0xfff1cf, 0, 0.009, 0, 0.149, 0.01).rotation.x = Math.PI / 2
      const spout = add(0.34, 0.605, 0.023)
      tube(spout, steel, 0.084, 0.082, 0, 0.186, 0.296, 0.77)
      tube(spout, 0x442a1d, 0.084, 0.239, 0, 0.141, 0.011)
      line(spout, steel, [-0.028, 0.155, 0], [-0.304, 0.164, -0.017], 0.033)
      ring(spout, dark, 0.25, 0.063, 0, 0.116, 0.036)
      const stream = add(0, 0.393, 0)
      tube(stream, 0xffffff, 0, 0.5, 0, 0.019, 1, 0.82)
      const measure = add(-0.24, 0.234, 0.1)
      box(measure, mint, 0, 0, 0, 0.127, 0.022, 0.062)
      const spoon = add()
      line(spoon, steel, [0, -0.052, 0], [0.042, 0.39, 0.047], 0.014)
      ball(spoon, steel, 0, -0.03, 0, 0.043, 0.066, 0.012)
      const foam = add()
      for (let j = 0; j < 5; j++) {
        const petal = ball(foam, white, 0, 0.015, 0, 0.025, 0.008, 0.072)
        petal.rotation.y = (j * Math.PI) / 5
      }
    } else if (k === 3) {
      box(b, steel, 0, 0.111, -0.019, 1.01, 0.145, 0.552)
      box(b, 0x79412b, 0, 0.188, -0.021, 0.96, 0.036, 0.501)
      const mesh = add(0, 0.25, 0)
      for (let j = -5; j <= 5; j++) box(mesh, steel, j * 0.069, 0.002, 0, 0.013, 0.026, 0.423)
      for (const z of [-0.203, 0.203]) {
        box(mesh, steel, 0, 0.154, z, 0.745, 0.028, 0.028)
        for (const x of [-0.354, 0.354]) box(mesh, steel, x, 0.081, z, 0.018, 0.166, 0.018)
      }
      line(mesh, dark, [0.351, 0.119, 0.04], [0.616, 0.211, 0.212], 0.038)
      for (let j = 0; j < 4; j++) {
        const chips = add()
        for (let i = 0; i < 18; i++) {
          const x = (i % 6) * 0.097 - 0.243,
            z = Math.floor(i / 6) * 0.118 - 0.143
          const fry = box(
            chips,
            [0xffedb0, 0xf3cc82, 0xffa735, 0x814021][j],
            x,
            0.089,
            z,
            0.047,
            0.052,
            0.193,
          )
          fry.rotation.y = i * 0.71
          fry.rotation.x = 0.3 * Math.cos(i * 1.18)
        }
      }
      const shaker = add()
      tube(shaker, white, 0, 0, 0, 0.068, 0.168, 0.86)
      tube(shaker, red, 0, 0.002, 0, 0.068, 0.061)
      tube(shaker, steel, 0, -0.093, 0, 0.069, 0.032)
      for (let j = 0; j < 8; j++)
        ball(
          shaker,
          dark,
          0.039 * Math.cos(j * 0.785),
          -0.11,
          0.039 * Math.sin(j * 0.785),
          0.007,
          0.005,
          0.007,
        )
      const grains = add()
      for (let j = 0; j < 24; j++)
        ball(grains, white, 0.067 * Math.cos(7 * j), -j * 0.008, Math.sin(j) * 0.06, 0.006, 0.008, 0.006)
      const bubbles = add()
      for (let j = 0; j < 14; j++)
        ring(
          bubbles,
          0xffc569,
          Math.cos(7 * j) * 0.409,
          0,
          Math.sin(7 * j) * 0.197,
          0.013 + (j % 3) * 0.007,
          0.004,
        ).rotation.x = Math.PI / 2
    } else if (k === 5) {
      const cone = add()
      const scoopHandle = add()
      line(scoopHandle, steel, [0, -0.056, 0.019], [0.39, -0.028, 0.073], 0.019)
      ball(scoopHandle, steel, 0, -0.059, 0.019, 0.136, 0.041, 0.127)
      tube(cone, copper, 0, 0.169, 0, 0.046, 0.26, 3.03)
      tube(cone, 0xdeb06f, 0, 0.29, 0, 0.156, 0.072)
      for (let j = 0; j < 6; j++) {
        const scoop = add()
        ball(scoop, sweets[j % 5], 0, 0, 0, 0.124, 0.097, 0.127)
        for (let i = 0; i < 6; i++)
          ball(scoop, white, Math.sin(i * 7) * 0.086, 0.038, Math.cos(i * 7) * 0.084, 0.014, 0.015, 0.02)
      }
    } else if (k === 7 || k === 16) {
      if (k === 7) {
        box(b, 0xeed0a2, 0, 0.062, 0.212, 1.07, 0.035, 0.316)
        for (const d of [-1, 1]) box(b, copper, d * 0.53, 0.095, 0.212, 0.019, 0.087, 0.312)
        box(b, copper, 0, 0.086, 0.359, 1.076, 0.046, 0.018)
      }
      for (let j = 0; j < 3; j++) {
        const tray = add((j - 1) * 0.512, 0.055, 0)
        if (k === 7) tube(b, white, (j - 1) * 0.512, 0.061, -0.13, 0.205, 0.036)
        else tube(tray, white, 0, 0.024, 0, 0.224, 0.036)
        if (k === 16) {
          tube(tray, [0xffb449, 0x7b4133, 0xd7434e][j], 0, 0.173, 0, 0.126, 0.314, 1.12)
          ring(tray, creamColor(j), 0, 0.324, 0, 0.129, 0.018).rotation.x = Math.PI / 2
          for (let n = 0; n < 7; n++)
            ball(tray, white, 0.077 * Math.sin(n * 2), 0.338, 0.073 * Math.cos(n * 2), 0.055, 0.047, 0.055)
          if (j < 2) ring(tray, white, 0.142, 0.179, 0, 0.069, 0.018)
          else tube(tray, red, 0.08, 0.372, 0, 0.012, 0.204).rotation.z = -0.23
        } else if (j === 0) {
          ring(tray, 0xe69547, 0, 0.135, 0, 0.11, 0.065).rotation.x = Math.PI / 2
          ring(tray, 0xff918b, 0, 0.163, 0, 0.11, 0.057).rotation.x = Math.PI / 2
        } else if (j === 1) {
          ball(tray, 0xde8f4b, 0, 0.134, 0, 0.151, 0.084, 0.142)
          for (let a = 1; a <= 3; a++)
            ring(tray, white, 0, 0.222 - 0.01 * a, 0, 0.035 * a, 0.013).rotation.x = Math.PI / 2
        } else {
          tube(tray, 0xeeae56, 0, 0.103, 0, 0.128, 0.121, 1.21)
          tube(tray, red, 0, 0.164, 0, 0.143, 0.022)
          ball(tray, white, 0, 0.189, 0, 0.067, 0.044, 0.063)
        }
      }
    } else if (k === 17) {
      tube(b, copper, 0, 0.177, 0, 0.251, 0.291, 1.13)
      tube(b, mint, 0, 0.321, 0, 0.27, 0.019)
      for (const y of [0.081, 0.273])
        ring(b, steel, 0, y, 0, 0.249 + y * 0.13, 0.018).rotation.x = Math.PI / 2
      const scoop = add()
      tube(scoop, 0xdc9357, 0, 0, 0, 0.116, 0.158)
      line(scoop, copper, [0, 0, 0], [0.399, 0.11, 0.14], 0.024)
      const flow = add()
      tube(flow, 0x75ccdf, 0, 0.5, 0, 0.024, 1, 0.83)
    } else if (k === 18) {
      box(b, copper, 0, 0.108, -0.333, 1.46, 0.152, 0.162)
      box(b, 0x6d3f28, 0, 0.127, 0, 0.834, 0.218, 0.526, 1)
      box(b, gold, 0, 0.216, 0, 0.83, 0.036, 0.52)
      for (let n = 0; n < 3; n++) {
        const cigar = add((n - 1) * 0.22, 0.299, 0)
        tube(cigar, 0x784228, 0, 0, 0, 0.068, 0.421).rotation.x = 1.57
        tube(cigar, [gold, mint, red][n], 0, 0, 0.069, 0.071, 0.084).rotation.x = 1.57
      }
    } else if (k === 19) {
      for (let i = 0; i < 10; i++) {
        const card = add(
          ((i % 3) - 1) * 0.313,
          0.141 - Math.floor(i / 3) * 0.074,
          Math.floor(i / 3) * 0.251 - 0.149,
        )
        box(card, 0x3f8888, 0, 0, 0, 0.233, 0.032, 0.314, 1)
        box(card, gold, 0, 0.018, 0, 0.172, 0.012, 0.26)
        box(card, navyColor, 0, 0.027, 0, 0.158, 0.014, 0.246)
        const pip = add()
        ball(pip, 0xffffff, 0, 0.039, 0, 0.058, 0.018, 0.058)
      }
    } else if (k === 20) {
      const mic = add(0.343, 0.29, 0.166)
      tube(mic, 0x202f44, 0, 0, 0, 0.056, 0.389, 0.84)
      ball(mic, steel, 0, 0.255, 0, 0.11, 0.123, 0.11)
      ring(mic, navyColor, 0, 0.249, 0, 0.11, 0.009).rotation.x = Math.PI / 2
      tube(mic, gold, 0, 0.16, 0, 0.056, 0.033)
    } else {
      const camera = add()
      line(b, steel, [0, 0.05, -0.072], [0, 0.344, -0.072], 0.035)
      tube(b, navyColor, 0, 0.062, -0.072, 0.2, 0.041)
      box(camera, navyColor, 0, 0, 0, 0.49, 0.318, 0.148, 1)
      box(camera, steel, 0.034, 0.157, 0, 0.273, 0.077, 0.127)
      for (let j = 0; j < 3; j++)
        tube(
          camera,
          [steel, navyColor, 0x367486][j],
          0,
          0,
          0.098 + 0.043 * j,
          0.127 - j * 0.025,
          0.044,
        ).rotation.x = 1.57
      ball(camera, red, 0.181, 0.101, 0.08, 0.024)
      const lens = add()
      ring(lens, gold, 0, 0, 0, 0.109, 0.014)
    }
    if ([1, 3, 17].includes(k))
      for (let j = 0; j < 8; j++) {
        const puff = group(focus)
        ball(puff, 0xf6ead9, 0, 0, 0, 0.03, 0.05, 0.026)
        kit.pack(puff)
        const m = (puff.children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>).material
        m.transparent = true
        m.opacity = 0.23
        m.depthWrite = false
        this.steam.push(puff)
      }
    for (const p of [b, ...this.props]) kit.pack(p)
    if (k === 7 || k === 18)
      for (let j = 0; j < (k === 7 ? 4 : 6); j++) {
        const copy = group(focus)
        this.packed.push(copy)
      }
  }
  // The hand, the ingredient and its destination share one contact point.
  // Copy only the mesh transform so every tray reuses its three source meshes.
  private pack(slot: number, kind: number, x: number, y: number, z: number, scale: number) {
    const piece = this.packed[slot]
    if (piece.userData.kind !== kind) {
      piece.clear()
      piece.add(this.props[kind].children[0].clone())
      piece.userData.kind = kind
    }
    piece.visible = true
    piece.position.set(x, y, z)
    piece.scale.setScalar(scale)
    return piece
  }

  draw(f: Frame, n: number, level: number, selected: number, area: Area) {
    const k = this.place,
      cam = this.cam,
      now = Math.max(0, f.time),
      t = f.reduced ? 0 : now / 1000
    const i = f.me < 0 ? (f.follow ?? 0) : f.me
    const p = this.props,
      hands = this.hands
    // Centre the work surface in the space the HUD actually leaves. In
    // landscape the instructions sit beside the tray instead of on top.
    const width = k === 7 || k === 16 || k === 19 ? 1.74 : k === 5 ? 1.81 : 1.56
    const height = k === 19 ? 0.55 : k === 16 || k === 7 || k === 18 ? 0.71 : k === 5 ? 1.06 : 1
    const px = Math.max(68, Math.min(area.width / width, (area.bottom - area.top) / height, f.h / 1.43))
    cam.fov = f.w / f.h < 0.72 ? 67 : 53
    const dist = clamp(f.h / (2 * px * Math.tan((cam.fov * Math.PI) / 360)), 1.32, 3.91)
    const aim = k === 19 ? 0.15 : k === 7 || k === 16 ? 0.222 : k === 18 ? 0.281 : k === 5 ? 0.435 : 0.403
    const pitch = k === 19 ? 0.52 : k === 7 || k === 18 ? 0.406 : 0.296
    cam.position.set(
      k === 1 && f.w < f.h ? 0.079 : 0,
      1.11 + aim + dist * Math.sin(pitch),
      -2.28 + dist * Math.cos(pitch),
    )
    cam.rotation.set(-pitch + Math.sin(t * 1.82) * 0.002, 0, 0, 'YXZ')
    cam.setViewOffset(
      f.w,
      f.h,
      f.w / 2 - area.left - area.width / 2,
      f.h / 2 - (area.top + area.bottom) / 2,
      f.w,
      f.h,
    )
    this.host.pose(t * 2.81, 0, 0, 0.098, 0, 0, f.time < 0 ? 0.79 : 0)
    hands.reset(i, f.s.players[i]?.style ?? '', dist, t)
    for (const copy of this.packed) copy.visible = false
    if (k < 10) {
      const d = f.event.data as CounterState,
        q = d.crew[i]
      const cue = batch(d, i, now, intox(f.s.world!.people[i]), f.event.edges?.[i] ?? 0)
      const done = q.n >= orders || (q.next > now && q.part === 0 && q.n > 0)
      const pile = done ? q.finalPile : q.stack
      const parts = partsFor(d.mode, n)
      const age = f.reduced
        ? 9999
        : now - (done ? q.last : q.next - (k === 7 ? 260 : k === 3 && q.part > 1 ? 365 : 415))
      if (k === 1) {
        const milk = done ? parts > 1 : q.part > 0
        const swirling = done ? parts > 2 : cue.kind === 'stir'
        const height = 0.079 + Math.min(1, level) * 0.306
        p[1].position.y = height
        p[1].scale.setScalar(0.84 + 0.16 * Math.min(1, level))
        const tilt = q.pour ? (f.reduced ? 1 : ease(now - (q.pourSince ?? 0), 0, 125)) : 0
        p[2].visible = !swirling
        p[2].rotation.z = 0.033 + 0.365 * tilt
        p[2].position.set(0.394 - 0.047 * tilt, 0.466 + 0.032 * tilt, 0)
        const tip = this.tip.set(-0.304, 0.164, -0.017).applyQuaternion(p[2].quaternion).add(p[2].position)
        p[3].position.set(tip.x, height, tip.z)
        p[3].scale.y = Math.max(0, tip.y - height)
        p[3].visible = q.pour && tilt > 0.15
        p[4].position.y = 0.079 + (milk ? 0.875 : (d.targets[n] ?? 0.73)) * 0.306
        for (const j of [1, 3]) {
          const mesh = p[j].children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
          mesh.material.color.setHex(milk ? (j === 1 ? 0xd0a376 : 0xffedce) : j === 1 ? 0x623828 : 0x82472a)
        }
        hands.grip(-1, -0.177, 0.219, 0.064, 1.18, 0.54, -0.12, -0.23)
        p[5].visible = swirling
        p[6].visible = milk && level > 0.65
        p[6].position.set(0, height, 0)
        const direction = pile.at(-1) === 0 ? -1 : 1
        const stirAge = f.reduced || !pile.length ? 1 : ease(now - (done ? q.last : q.next - 195), 0, 238)
        const angle = direction * stirAge * Math.PI
        p[6].rotation.y = angle
        p[6].scale.setScalar(0.52 + 0.29 * pile.length)
        if (swirling) {
          const spoon = p[5]
          spoon.position.set(Math.sin(angle) * 0.092, height, 0.068 * Math.cos(angle))
          spoon.rotation.z = -0.42 - 0.18 * Math.sin(angle)
          const contact = this.tip
            .set(0.035, 0.293, 0.033)
            .applyQuaternion(spoon.quaternion)
            .add(spoon.position)
          hands.grip(1, contact.x, contact.y, contact.z, -1.28, 0.81, 0.12)
        } else {
          const handle = this.tip.set(0.365, 0.063, 0).applyQuaternion(p[2].quaternion).add(p[2].position)
          hands.grip(1, handle.x, handle.y, handle.z, -1.26 + p[2].rotation.z, 0.82, 0.05, 0.21)
        }
      } else if (k === 3) {
        const tossed = done && parts >= 3 && q.result > 0
        const toss = tossed ? Math.sin(Math.PI * clamp(age / 510, 0, 1)) : 0
        const up = q.part > 0 || done ? (q.part > 1 || tossed ? 1 : ease(age, 0, 173)) : 0
        const lift = 0.17 + up * 0.196 + toss * 0.082
        p[0].position.y = lift
        p[0].rotation.z = toss * 0.186
        for (let j = 0; j < 4; j++) {
          const chips = p[j + 1]
          chips.visible = j === (level < 0.34 ? 0 : level < 0.6 ? 1 : level < 0.86 ? 2 : 3)
          chips.position.y = lift + toss * 0.223
          chips.rotation.z = -toss * 0.16
        }
        const handle = this.tip.set(0.586, 0.201, 0.19).applyQuaternion(p[0].quaternion).add(p[0].position)
        hands.grip(1, handle.x, handle.y, handle.z, -0.29, 0.79, -0.16, 0.36)
        const dust = pile.length > 0 && age < 350 && !tossed
        const shaker = p[5],
          grains = p[6]
        shaker.visible = (cue.kind === 'season' && !done) || dust
        grains.visible = dust
        const kind = dust ? pile.at(-1)! : cue.recipe
        const x = (kind - 1) * 0.205 + (dust ? 0.114 * Math.sin(age * 0.016) : 0)
        if (shaker.visible) {
          const y = 0.811 + (dust ? 0.043 * Math.cos(age * 0.05) : 0)
          shaker.position.set(x, y, 0)
          shaker.rotation.z = 0.13 + 0.12 * Math.sin(t * 11)
          grains.position.set(x + 0.015, y - 0.129 - ((t * 0.78) % 0.055), 0)
          for (const j of [5, 6]) {
            const mesh = p[j].children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
            mesh.material.color.setHex([0xfff7de, 0x523936, 0xff5d39][kind])
          }
          hands.grip(-1, x - 0.041, y + 0.022, 0.035, 1.51, 0.68, -0.15, -0.2)
        }
        p[7].position.y = 0.211 + 0.004 * Math.sin(t * 23)
        p[7].scale.setScalar(0.952 + 0.04 * Math.sin(t * 16))
      } else if (k === 5) {
        const shift = done ? 0 : cue.shift,
          coneX = shift * 0.91
        p[0].position.x = coneX
        hands.grip(-1, coneX - 0.049, 0.155, 0.046, 1.31, 0.64, -0.083, -0.11)
        const dropping = (done || pile.length > 0) && age < 340
        const missed = done && !q.result && q.issue.startsWith('Fell')
        const incoming = done ? level : cue.level
        const heldX = dropping && !missed ? (pile.at(-1) ?? 0.5) + shift : incoming
        const base = 0.542 + Math.max(0, pile.length - (dropping && !missed ? 1 : 0)) * 0.137
        const fall = ease(age, 0, 252)
        for (let j = 0; j < 6; j++) {
          const item = p[j + 2]
          const resting = j < pile.length
          item.visible = resting || (j === pile.length && ((!done && !dropping) || missed))
          if (!item.visible) continue
          const x = ((resting ? pile[j] + shift : incoming) - 0.5) * 0.91
          const y = 0.362 + j * 0.137
          const settling = resting && j === pile.length - 1 && dropping
          item.position.set(
            x,
            missed && !resting
              ? lerp(y + 0.182, 0.128, fall)
              : y + (!resting ? 0.182 : settling ? 0.182 * (1 - fall) : 0),
            missed && !resting ? 0.144 * fall : 0,
          )
          item.scale.y = settling ? 1 - 0.18 * Math.sin(Math.PI * fall) : 1
        }
        const spoon = p[1]
        spoon.visible = !done || dropping
        spoon.position.set((heldX - 0.5) * 0.91 + (dropping ? 0.162 * fall : 0), base, 0)
        spoon.rotation.z = dropping ? -0.72 * Math.sin(Math.PI * fall) : 0
        if (spoon.visible) {
          const handle = this.tip
            .set(0.348, -0.03, 0.069)
            .applyQuaternion(spoon.quaternion)
            .add(spoon.position)
          hands.grip(1, handle.x, handle.y, handle.z, -0.24, 0.78, 0.11, 0.36)
        }
      } else {
        for (const item of p) {
          item.position.z = -0.13
          item.scale.setScalar(0.86)
        }
        for (let j = 0; j < pile.length; j++) {
          const last = j === pile.length - 1,
            item = pile[j],
            u = last ? ease(age, 33, 250) : 1
          const x = lerp((item - 1) * 0.512, (j - (parts - 1) / 2) * 0.243, u),
            z = lerp(-0.13, 0.205, u)
          const y = 0.065 + 0.195 * Math.sin(Math.PI * u)
          this.pack(j, item, x, y, z, 0.7)
          if (last && age < 300) {
            const side = item === 0 ? -1 : 1
            hands.grip(side, x + side * 0.056, y + 0.16, z + 0.064, -side * 0.29, 0.54, -0.36, side * 0.15)
          }
        }
      }
    } else {
      const d = f.event.data as BreakState,
        b = d.crew[i]
      const touch = f.reduced ? 9999 : now - b.at
      const reach = ease(touch, -16, 77) * (1 - ease(touch, 145, 350))
      if (k === 16) {
        const last = Math.max(0, n - 1),
          sent = now - b.last
        const active = b.selected >= 0,
          j = active ? b.selected : d.pattern[last]
        const passing =
          n > 0 &&
          !active &&
          sent < 810 &&
          (b.blink > 0 || b.reason === 'Too early' || b.reason === 'Too late')
        for (let k = 0; k < 3; k++) {
          p[k].position.set((k - 1) * 0.512, 0.055, -0.167)
          p[k].scale.setScalar(1)
        }
        if (active || passing) {
          const track = slide(d, active ? n : last, active ? now : b.last)
          const pos = clamp(track.position - 1, -1.14, 1.14) * 0.48
          const enter = f.reduced ? 1 : ease(touch, 0, 225)
          const push = passing ? (f.reduced ? 1 : ease(sent, 0, 566)) : 0
          const x = lerp((j - 1) * 0.512, pos, enter)
          const z = lerp(-0.167, 0.29, enter) - push * 0.903
          p[j].position.set(
            x,
            0.055 + 0.061 * Math.sin(enter * Math.PI) + 0.063 * Math.sin(push * Math.PI),
            z,
          )
          p[j].scale.setScalar(passing ? 1 - ease(sent, 480, 805) : 1)
          if (push < 0.72)
            hands.grip(
              j === 0 ? -1 : 1,
              x,
              p[j].position.y + 0.073,
              z + 0.194,
              j === 0 ? 0.41 : -0.41,
              0.28,
              -0.34,
            )
        }
      } else if (k === 17) {
        const scoop = p[0],
          cool = b.selected === 0,
          hot = b.selected === 2
        scoop.position.set(
          0.05 + Math.cos(2 * t) * 0.086,
          0.59 + level * 0.14 + 0.035 * reach,
          Math.sin(t * 2) * 0.099,
        )
        scoop.rotation.z = cool ? 0.83 : hot ? -0.56 : 0.03
        const handle = this.tip.set(0.33, 0.092, 0.112).applyQuaternion(scoop.quaternion).add(scoop.position)
        hands.grip(1, handle.x, handle.y, handle.z, -0.39, 0.72, 0.03, 0.32)
        p[1].visible = cool
        p[1].position.set(scoop.position.x - 0.125, 0.325, scoop.position.z)
        p[1].scale.y = Math.max(0.01, scoop.position.y - 0.335)
        hands.grip(-1, -0.245, 0.222, 0.044, 1.29, 0.47)
      } else if (k === 18) {
        const order = bands(Math.min(21, n))
        const set = now < order.open ? bands(n - 1) : order
        const count = n - set.start
        for (let j = 0; j < 3; j++) {
          p[j].position.set((j - 1) * 0.48, 0.254, -0.333)
          p[j].rotation.y = Math.PI * 0.5
        }
        for (let j = 0; j < count; j++) {
          const ix = j + set.start,
            kind = d.pattern[ix]
          if (!(b.cleared & (1 << ix))) continue
          const u = j === count - 1 ? ease(touch, 0, 277) : 1
          const x = lerp((kind - 1) * 0.48, (j - (set.end - set.start - 1) * 0.5) * 0.129, u),
            z = lerp(-0.333, 0.055, u)
          const y = lerp(0.254, 0.296, u) + 0.184 * Math.sin(u * Math.PI)
          this.pack(j, kind, x, y, z, 0.84).rotation.y = (1 - u) * Math.PI * 0.5
          if (u < 1) hands.grip(kind ? 1 : -1, x, y + 0.049, z + 0.035, kind ? -0.2 : 0.2, 0.56, -0.33)
        }
      } else if (k === 19) {
        const pack = table(n),
          cols = pack.size / 2
        for (let j = 0; j < 10; j++) {
          const card = p[j * 2],
            pip = p[j * 2 + 1]
          card.visible = j < pack.size
          const face = card.visible ? cardFace(d, b, j, now) : -1
          pip.visible = face >= 0
          if (!card.visible) continue
          const moved = (b.pair >= 0 ? b.pair : b.selected) === j
          const turning = moved ? 1 - ease(touch, 62, 251) : 0
          const row = Math.floor(j / cols)
          const x = ((j % cols) - (cols - 1) / 2) * 0.313,
            y = 0.116 - row * 0.044,
            z = row * 0.32 - 0.154
          card.position.set(x, y + 0.123 * Math.sin(Math.PI * turning), z)
          card.rotation.set(0, 0, face < 0 ? Math.PI : Math.PI * turning)
          if (face >= 0) {
            pip.position.copy(card.position)
            pip.rotation.copy(card.rotation)
            const dot = pip.children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
            dot.material.color.setHex([gold, mint, red, 0xf99bd3, 0xa8afff][face])
          }
          if (moved && reach > 0) {
            const side = x < 0 ? -1 : 1
            hands.grip(
              side,
              lerp(0.521 * side, x, reach),
              card.position.y + 0.036,
              z + 0.209 - 0.122 * reach,
              -0.31 * side,
              0.19,
              -0.44,
              0.11 * side,
            )
          }
        }
      } else if (k === 20) {
        const singing = b.noteEnd ? 1 : ease(touch, -30, 93) * (1 - ease(touch, 184, 453))
        const pitch = selected >= 0 ? selected : (d.pattern[n] ?? 1)
        p[0].position.set(
          0.317 - 0.109 * singing,
          0.291 + 0.085 * singing + 0.032 * (pitch - 1) + Math.sin(t * 4) * 0.025,
          0.134 + 0.233 * singing,
        )
        p[0].rotation.z = 0.36 + 0.34 * singing
        const handle = this.tip.set(0, -0.057, 0).applyQuaternion(p[0].quaternion).add(p[0].position)
        hands.grip(1, handle.x, handle.y, handle.z, -1.35, 0.74, 0.12, 0.082)
        hands.grip(
          -1,
          -0.394,
          0.175 + 0.065 * Math.sin(5 * t) + 0.171 * singing,
          0.264,
          0.38,
          0.16,
          0.14 + 0.47 * singing,
        )
      } else {
        p[0].position.set(0, 0.368, -0.072)
        p[1].visible = now - b.last < 205 && b.last >= 0
        p[1].position.set(0, 0.368, 0.151)
        if (b.selected >= 0)
          for (const d of [-1, 1]) {
            const u = f.reduced ? 1 : ease(touch, 0, 140)
            const flex = b.selected === 0,
              cheer = b.selected === 1
            hands.grip(
              d,
              lerp(0.477, flex ? 0.473 : cheer ? 0.358 : 0.133, u) * d,
              lerp(0.156, flex ? 0.451 : cheer ? 0.614 : 0.296, u),
              cheer ? 0.205 : 0.353,
              d * (flex ? -1.22 : cheer ? 0.21 : 0.94),
              flex ? 0.98 : cheer ? 0.135 : 0.38,
              flex ? 0.96 : cheer ? 1.27 : 0.665,
              d * (flex ? 0.32 : cheer ? -0.23 : 0.27),
            )
          }
      }
    }
    for (const [j, g] of this.steam.entries()) {
      const cycle = (t * 0.65 + j * 0.125 + 5) % 1
      g.visible = !f.low || j % 2 === 0
      g.position.set(Math.sin(t + j) * 0.16, 0.33 + cycle * 0.38, ((j % 3) - 1) * 0.078)
      g.scale.setScalar((0.24 + Math.sin(Math.PI * cycle)) * (k === 17 ? 0.41 + level * 1.42 : 1))
    }
    f.gl.render(this.scene, cam)
  }
  dispose() {
    this.kit.dispose()
    this.scene.clear()
  }
}
function creamColor(j: number) {
  return [0xf6eed2, 0xf8cd66, 0xec6b51][j]
}
const navyColor = 0x254659
