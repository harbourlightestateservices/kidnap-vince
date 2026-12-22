import * as T from 'three'
import { notes, vaultBeat, type VaultState } from '../../shared/festival/vault'
import { intox } from '../../shared/buzz'
import { box, group, ring, ball, tube } from '../art'
import { ModelKit } from './kit'
import { brush } from './break'
import type { GameView } from './view'

const bronze = 0xce874d,
  metal = 0x81929e,
  deep = 0x142b36,
  gunmetal = 0x294251,
  cream = 0xffefce,
  gold = 0xffcc52
const arc = (n: number) => Math.PI * (n - 0.5) * 1.31
class Vault {
  kit = new ModelKit()
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(52, 1, 0.02, 22)
  lock: T.Group
  needle: T.Group
  buttons: T.Group[] = []
  tickets: T.Group[] = []
  open: T.Group
  constructor() {
    const g = this.scene,
      m = this.kit,
      layout = group(g)
    const light = new T.DirectionalLight(0xffecd4, 2.05)
    light.position.set(-4, 4, 2)
    g.add(light, new T.HemisphereLight(0xdbf5ff, 0xcbbca8, 1.67))
    g.background = new T.Color(0x132935)
    box(layout, gunmetal, 0, 0, -1.52, 22, 14, 0.4)
    for (let d of [-1, 1]) {
      for (let j = 0; j < 5; j++) {
        box(layout, j % 2 === 0 ? deep : 0x1c3b39, d * (1.75 + j * 0.97), 0, -0.43, 0.934, 9, 0.26)
        for (let l = 0; l < 5; l++) {
          const y = (l - 2) * 1.03
          box(layout, 0x335269, d * (1.75 + j * 0.97), y, -0.288, 0.874, 0.974, 0.106)
          box(layout, bronze, d * (1.75 + j * 0.97), y - 0.14, -0.214, 0.315, 0.096, 0.14)
          box(layout, cream, d * (1.75 + j * 0.97), y + 0.116, -0.214, 0.229, 0.109, 0.131)
        }
      }
      for (const y of [-0.69, 0.69]) {
        tube(layout, bronze, d * 1.26, y, 0, 0.145, 0.58)
        ring(layout, gunmetal, d * 1.26, y, 0, 0.164, 0.037).rotation.x = 1.57
      }
    }
    const vault = group(layout)
    box(vault, deep, 0, 0, -0.434, 2.9, 2.721, 0.264)
    box(vault, 0x634630, 0, 0, -0.21, 2.209, 2.243, 0.05)
    for (let i = 0; i < 5; i++) {
      const y = (i - 2) * 0.441
      box(vault, 0xb77b46, 0, y - 0.202, -0.06, 1.857, 0.071, 0.28)
      for (let j = 0; j < 5; j++)
        for (let r = 0; r < 2; r++)
          box(vault, 0xe6ab3c, (j - 2) * 0.323, y - 0.06 + 0.131 * r, -0.014, 0.281, 0.128, 0.251, 1)
    }
    m.pack(layout)
    const door = (this.open = group(g, -1.21, 0, 0.117))
    const face = group(door, 1.21, 0, 0)
    this.lock = group(face)
    const dial = group(face)
    const disk = (y: number, r: number, z: number, c: number) => {
      const a = tube(dial, c, 0, y, z, r, 0.073)
      a.rotation.x = Math.PI / 2
    }
    disk(0, 1.195, 0, metal)
    disk(0, 1.115, 0.051, deep)
    for (const [j, r] of [1.164, 1.085, 0.794, 0.623, 0.34].entries())
      ring(dial, j % 2 === 0 ? bronze : metal, 0, 0, 0.108, r, 0.032)
    for (let j = 0; j < 52; j++) {
      const a = group(dial)
      a.rotation.z = (j * 2 * Math.PI) / 52
      box(a, j % 4 ? metal : cream, 0, 0.98, 0.111, 0.023, j % 4 ? 0.078 : 0.154, 0.039)
      if (j % 4 === 0) ball(a, metal, 0, 1.134, 0.131, 0.023)
    }
    for (let j = 0; j < 4; j++) {
      const a = arc(0.17 + 0.22 * j)
      const component = group(dial)
      component.rotation.z = -a
      box(component, gold, 0, 0.91, 0.151, 0.046, 0.248, 0.032)
    }
    for (let j = 0; j < 8; j++) {
      const a = (Math.PI * 2 * j) / 8,
        g = group(face, Math.sin(a) * 0.507, Math.cos(a) * 0.507, 0.151)
      ball(dial, gunmetal, g.position.x, g.position.y, 0.114, 0.078)
      ball(g, 0x67ffba, 0, 0, 0, 0.063)
      this.tickets.push(g)
    }
    this.needle = group(face)
    box(this.needle, gold, 0, 0.508, 0.198, 0.036, 0.899, 0.041)
    box(this.needle, 0xff684a, 0, 0.986, 0.198, 0.125, 0.061, 0.022)
    for (let j = 0; j < 6; j++) {
      const a = group(this.lock)
      a.rotation.z = (Math.PI * j) / 3
      box(a, cream, 0, 0.164, 0.249, 0.028, 0.318, 0.046)
    }
    ring(this.lock, metal, 0, 0, 0.249, 0.287, 0.033)
    ball(this.lock, bronze, 0, 0, 0.249, 0.113, 0.113, 0.078)
    for (const p of [dial, this.lock, this.needle, ...this.tickets]) m.pack(p)
  }
  draw(f: Parameters<GameView<VaultState>['draw']>[0], value: number, step: number, now: number) {
    const cam = this.camera
    cam.aspect = f.w / f.h
    cam.position.set(0, -0.155, 3.43 / Math.min(1, 1.07 * cam.aspect))
    cam.rotation.x = Math.atan(0.02 / cam.position.z)
    cam.updateProjectionMatrix()
    this.needle.rotation.z = -arc(value)
    this.tickets.forEach((el, n) => (el.visible = n < step))
    this.lock.rotation.z = (step * Math.PI) / 4
    if (step === 8) this.open.rotation.y = -Math.min(1.37, Math.max(now, 0) * 0.0021)
    f.gl.render(this.scene, cam)
  }
}
export default function vault(): GameView<VaultState> {
  let last = -1,
    buttons: { x: number; y: number; w: number; h: number; i: number }[] = []
  const art = new Vault()
  return {
    how: [
      'The singing safe',
      'Press the lit note when the needle enters its green zone. Open eight locks before three alarms.',
    ],
    key(f, code, down) {
      const hit = /^(?:Digit|Numpad)([1-4])$/.exec(code)
      if (down && hit) f.send(String(Number(hit[1]) - 1))
    },
    pointer(f, p) {
      const b = buttons.find((q) => p.x >= q.x && p.y >= q.y && p.x <= q.x + q.w && p.y <= q.y + q.h)
      if (p.type === 'down' && b) f.send(String(b.i))
    },
    draw(f) {
      const { time, w, h, ctx: c } = f,
        d = f.event.data,
        i = f.me < 0 ? 0 : f.me,
        p = d.crew[i]
      const b = vaultBeat(d, i, time, intox(f.s.world!.people[i])),
        elapsed = time - p.last
      art.draw(f, b.value, p.step, elapsed)
      const { box, label } = brush(c),
        width = Math.min(w - 18, 530),
        left = (w - width) * 0.5,
        small = h < 440
      const key = b.key,
        good = b.gap < b.width,
        ready = time >= p.start + 90
      const hh = Math.max(39, Math.min(70, h * 0.151)),
        y = h - hh - 9,
        bw = (width - 27) / 4
      if (p.last > last) {
        last = p.last
        f.sound(p.key === d.melody[p.step - 1] ? 'good' : 'bad')
      }
      box(left, 7, width, small ? 34 : 49, 12, '#0b2236ee')
      label(
        p.step + ' / 8  LOCKS',
        left + width * 0.22,
        small ? 24 : 32,
        small ? 16 : 22,
        '#f4e4bb',
        width * 0.37,
      )
      label(
        p.bad + ' / 3  ALARMS',
        left + width * 0.74,
        small ? 24 : 32,
        small ? 16 : 22,
        p.bad ? '#ff9176' : '#77e7cb',
        width * 0.43,
      )
      const cam = art.camera
      if (time > 0 && p.step < 8 && p.bad < 3) {
        const a = new T.Vector3(0, 0, 0.26).project(cam),
          x = ((a.x + 1) * w) / 2,
          cy = ((1 - a.y) * h) / 2
        const r = (new T.Vector3(0.984, 0, 0.26).project(cam).x * w) / 2
        const middle = arc(0.17 + key * 0.22) - Math.PI / 2
        c.beginPath()
        c.arc(x, cy, r, middle - arc(0.5 + b.width), middle + arc(0.5 + b.width))
        c.strokeStyle = good && ready ? '#65ffba' : '#69f8c281'
        c.lineWidth = Math.max(8, r * 0.14)
        c.stroke()
        const msg = !ready
          ? 'Next lock…'
          : good
            ? 'NOW  ·  ' + notes[key]
            : b.team
              ? 'Ally assist  ·  ' + notes[key]
              : 'Watch  ' + notes[key]
        const ww = Math.min(width, small ? 132 : 212)
        box(w / 2 - ww / 2, y - 36, ww, 30, 10, '#071d2de8')
        label(msg, w / 2, y - 21, 18, good ? '#71ebc2' : '#ffeaa7', ww - 12)
      } else if (time > 0) label(p.bad >= 3 ? 'ALARM!' : 'VAULT OPEN', w * 0.5, h * 0.5, 36, '#ffea9f', width)
      buttons = []
      for (let j = 0; j < 4; j++) {
        const x = left + j * (bw + 9),
          lit = j === key && p.step < 8 && p.bad < 3
        box(x, y, bw, hh, 12, lit ? (good && ready ? '#65ebb9' : '#ffcf4d') : '#17334aec')
        label(
          (f.touch ? '' : j + 1 + '  ') + notes[j],
          x + bw * 0.5,
          y + hh * 0.5,
          small ? 20 : 26,
          lit ? '#0f2938' : '#fff1d4',
          bw - 7,
          true,
        )
        buttons.push({ x, y, w: bw, h: hh, i: j })
      }
    },
    dispose() {
      art.kit.dispose()
      art.scene.clear()
    },
  }
}
