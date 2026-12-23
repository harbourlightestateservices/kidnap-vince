import * as T from 'three'
import { group, ball, box, tube, line, ring } from '../art'
import { venueSet, plaque } from '../venueArt'
import { ModelKit } from './kit'
import { StreetPerson } from '../street-people'
import type { ViewFrame } from './view'
import { intox } from '../../shared/buzz'
import { batch, type CounterState } from '../../shared/festival/counter'
import { table, type BreakState } from '../../shared/festival/break'

const dark = 0x132636,
  gold = 0xffc257,
  copper = 0xaf693e,
  mint = 0x53beae,
  red = 0xd54f42,
  white = 0xfff2d1,
  steel = 0x9baeb8
const sweets = [0xe99c4c, 0xf9bf91, 0x9ed9be, 0xf78086, 0xae7760]
function glove(root: T.Group, d: number) {
  const wrist = group(root)
  const skin = 0xd49369
  line(wrist, 0x2b485f, [d * 1.03, -0.92, 1.51], [d * 0.041, -0.045, 0.096], 0.098)
  line(wrist, mint, [d * 0.095, -0.094, 0.182], [d * 0.041, -0.045, 0.096], 0.113)
  line(wrist, white, [d * 0.081, -0.082, 0.153], [d * 0.068, -0.067, 0.132], 0.122)
  ball(wrist, skin, 0, 0, 0, 0.092, 0.088, 0.14)
  for (let n = 0; n < 4; n++) {
    const x = (n - 1.5) * 0.04,
      z = -0.167 + Math.abs(n - 1) * 0.014
    line(wrist, skin, [x, 0.003, -0.055], [x, -0.014, z], 0.027)
    ball(wrist, skin, x, -0.035, z, 0.026, 0.047, 0.028)
  }
  ball(wrist, skin, -d * 0.078, 0.032, -0.051, 0.047, 0.043, 0.088).rotation.y = d * 0.46
  return wrist
}
export class CounterScene {
  private kit = new ModelKit()
  private scene = new T.Scene()
  private cam = new T.PerspectiveCamera(55, 1, 0.018, 32)
  private host: StreetPerson
  private hands: T.Group[] = []
  private props: T.Group[] = []
  private place: number
  private focus: T.Group
  private steam: T.Group[] = []
  private start = 0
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
    const focus = (this.focus = group(scene, 0, 1.11, -2.28))
    for (const d of [-1, 1]) this.hands.push(kit.pack(glove(focus, d)))
    const b = group(focus)
    box(b, 0x142b35, 0, 0.016, 0, 1.855, 0.032, 0.583)
    box(b, mint, 0, 0.032, 0.265, 1.805, 0.008, 0.014)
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
      for (let j = 0; j < 3; j++) {
        const tray = add((j - 1) * 0.512, 0.055, 0)
        tube(tray, white, 0, 0.024, 0, 0.224, 0.036)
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
    } else if (k === 18) {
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
  }
  draw(f: ViewFrame<CounterState> | ViewFrame<BreakState>, n: number, level: number, selected: number) {
    const k = this.place,
      t = f.reduced ? 0 : f.time / 1000,
      cam = this.cam,
      a = this.host
    const scene = this.scene,
      p = this.props
    const mini = f.h < 380,
      aspect = f.w / f.h
    cam.aspect = aspect
    cam.fov = aspect < 0.72 ? 68 : mini ? 59 : 52
    cam.updateProjectionMatrix()
    const back = Math.max(0, 1.24 / aspect - 1) * 0.527
    cam.position.set(0, 1.743, -0.903 + back)
    cam.rotation.set(-0.245 + Math.sin(t * 1.82) * 0.003, 0, 0, 'YXZ')
    if (k === 5)
      cam.rotation.x += 0.09 + Math.min((f.event.data as CounterState).crew[f.me]?.part ?? 0, 3) * 0.026
    a.pose(t * 2.81, 0, 0, 0.098, 0, 0, f.time < 0 ? 0.79 : 0)
    const [left, right] = this.hands
    left.position.set(-0.452, 0.15 + Math.sin(t * 2.3) * 0.011, 0.464)
    right.position.set(0.493, 0.152 + Math.sin(t * 2.2) * 0.011, 0.456)
    if (k === 1) {
      const d = f.event.data as CounterState,
        q = d.crew[f.me],
        pour = q?.pour
      const height = 0.079 + Math.min(level, 1) * 0.306
      p[1].position.y = height
      p[1].scale.setScalar(0.84 + 0.16 * level)
      p[2].position.set(0.347, 0.498, 0)
      p[2].rotation.z = pour ? 0.396 : 0.03
      p[3].position.y = height
      p[3].scale.y = Math.max(0, 0.54 - height)
      p[3].visible = !!pour
      p[4].position.y = 0.079 + (q?.part ? 0.875 : (d.targets[n] ?? 0.73)) * 0.306
      for (const j of [1, 3]) {
        const mesh = p[j].children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
        mesh.material.color.setHex(q?.part ? (j === 1 ? 0xd0a376 : 0xffedce) : j === 1 ? 0x623828 : 0x82472a)
      }
      right.position.set(0.653, 0.537, 0.113)
      right.rotation.y = -0.12
    } else if (k === 3) {
      const q = (f.event.data as CounterState).crew[f.me]
      const lift = q && (q.part || q.next > f.time) && f.time > 0 ? 0.22 : 0
      p[0].position.y = 0.164 + lift
      for (let j = 0; j < 4; j++) {
        p[j + 1].visible = j === (level < 0.34 ? 0 : level < 0.6 ? 1 : level < 0.86 ? 2 : 3)
        p[j + 1].position.y = p[0].position.y
      }
      right.position.set(0.659, 0.371 + lift, 0.388)
      const sprinkling = !!q && q.next > f.time && q.n >= 3 && q.part === 0 && q.result > 0
      p[5].visible = !!q?.part || sprinkling
      p[6].visible = sprinkling
      if (p[5].visible) {
        const pos = sprinkling
          ? Math.sin(t * 9) * 0.138
          : batch(
              f.event.data as CounterState,
              f.me,
              f.time,
              intox(f.s.world!.people[f.me]),
              f.event.edges[f.me],
            ).level *
              0.52 -
            0.26
        p[5].position.set(pos, 0.828 + (sprinkling ? 0.035 * Math.cos(t * 21) : 0), 0)
        p[5].rotation.z = -0.18 + 0.13 * Math.sin(t * 11)
        p[6].position.set(pos - 0.025, 0.68 - ((t * 0.78) % 0.046), 0)
        left.position.set(pos - 0.085, p[5].position.y, 0.116)
      }
    } else if (k === 5) {
      const q = (f.event.data as CounterState).crew[f.me],
        done = !!q && q.next > f.time && q.part === 0 && q.n > 0,
        pile = (done ? q?.finalPile : q?.stack) ?? []
      for (let j = 0; j < 6; j++) {
        p[j + 2].visible = j < pile.length || (j === pile.length && !done)
        p[j + 2].position.set(
          ((pile[j] ?? level) - 0.5) * 0.91,
          0.362 + j * 0.137 + (j === pile.length ? 0.182 : 0),
          0,
        )
      }
      const x = (level - 0.5) * 0.91,
        y = 0.544 + pile.length * 0.137
      right.position.set(x + 0.395, y - 0.011, 0.154)
      p[1].position.set(x, y, 0)
      p[1].visible = !done
    } else if (k === 7 || k === 16 || k === 18) {
      for (let j = 0; j < 3; j++) {
        const base = k === 18 ? 0.299 : 0.055
        p[j].position.y = base + (selected === j ? 0.144 : 0)
        if (k === 16) {
          const game = f.event.data as BreakState,
            q = game.crew[f.me < 0 ? 0 : f.me]
          const phase = Math.min(1, Math.max(0, (f.time - q.last) / 860))
          const sliding = !f.reduced && n > 0 && q.blink > 0 && game.pattern[n - 1] === j && phase < 1
          const pass = sliding ? 1 - (1 - phase) ** 2 : 0
          p[j].position.x = (j - 1) * 0.512 * (1 - pass) + (game.guests[n - 1] - 1 || 0) * 0.53 * pass
          p[j].position.z = -pass * 0.67
          if (sliding) p[j].position.y = base + Math.sin(phase * Math.PI) * 0.053
          p[j].scale.setScalar(sliding ? Math.min(1, (1 - phase) * 4) : 1)
        }
      }
      if (selected >= 0) right.position.set((selected - 1) * 0.399 + 0.124, 0.266, 0.295)
    } else if (k === 17) {
      p[0].position.set(0.04, 0.425 + level * 0.3, 0.028)
      p[0].rotation.z = (level - 0.5) * 0.91
      right.position.set(0.463, 0.484 + level * 0.29, 0.231)
    } else if (k === 19) {
      const game = f.event.data as BreakState,
        q = game.crew[f.me < 0 ? 0 : f.me],
        pack = table(n),
        cols = pack.size / 2,
        preview = f.time >= q.picture && f.time < q.next && q.pair < 0
      for (let j = 0; j < 10; j++) {
        const card = p[2 * j],
          pip = p[2 * j + 1],
          up = preview || q.selected === j || q.pair === j || !!(q.cleared & (1 << j))
        card.visible = j < pack.size
        pip.visible = card.visible && up
        if (!card.visible) continue
        const row = Math.floor(j / cols)
        card.position.set(
          ((j % cols) - (cols - 1) / 2) * 0.313,
          0.141 - row * 0.074 + (selected === j ? 0.08 : 0),
          row * 0.292 - 0.149,
        )
        card.rotation.x = selected === j ? -0.34 : 0
        card.rotation.z = up ? 0 : Math.PI
        if (pip.visible) {
          pip.position.copy(card.position)
          pip.rotation.copy(card.rotation)
          const dot = pip.children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
          dot.material.color.setHex([gold, mint, red, 0xf99bd3, 0xa8afff][game.cards[pack.group][j]])
        }
      }
    } else if (k === 20) {
      p[0].position.set(0.334, 0.305 + Math.sin(t * 4) * 0.034, 0.271)
      p[0].rotation.z = 0.382
      right.position.set(0.391, 0.266, 0.384)
    } else {
      p[0].position.set(0, 0.393, 0.116)
      p[0].rotation.z = Math.sin(t * 3) * 0.033
      left.position.set(-0.302, 0.33, 0.218)
      right.position.set(0.302, 0.33, 0.218)
    }
    for (const [j, g] of this.steam.entries()) {
      const cycle = (t * 0.65 + j * 0.125 + 5) % 1
      g.position.set(Math.sin(t + j) * 0.16, 0.33 + cycle * 0.38, ((j % 3) - 1) * 0.078)
      g.scale.setScalar(0.24 + Math.sin(Math.PI * cycle))
    }
    f.gl.render(scene, cam)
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
