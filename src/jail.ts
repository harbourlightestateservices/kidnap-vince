import * as T from 'three'
import { names, type RoomState } from '../shared/data'
import { vehicleOf } from '../shared/fleet'
import { clamp, dist, nearVenue, pi, type Point, type World } from '../shared/sim'
import {
  beamLength,
  cabinets,
  cellDoor,
  exitDoor,
  halfCone,
  intercom,
  jailAction,
  jailTarget,
  jailTurn,
  keyRacks,
  type Jailer,
  type JailState,
} from '../shared/jail'
import { box, ball, group, ring, tube, pools } from './art'
import { plate, finish, metal, cream, amber, glass } from './town'
import { StreetPerson } from './street-people'
import './jail.css'

const teal = 0x317578,
  navy = 0x21374a,
  mint = 0x83ffda,
  orange = 0xff7740
function roadside(scene: T.Scene) {
  const root = group(scene),
    g = group(root)
  box(g, 0x51616c, 0, 0.18, -1.85, 8, 0.22, 4)
  box(g, navy, 0, 1.8, -3, 7.65, 3.4, 1.35)
  box(g, teal, 0, 3.67, -3, 8, 0.3, 2.35)
  for (const sign of [-1, 1]) {
    box(g, 0x7ea6ac, sign * 2.51, 1.93, -2.25, 1.8, 1.34, 0.12)
    for (let x = -0.9; x <= 0.91; x += 0.3) box(g, metal, sign * 2.51 + x, 1.93, -2.16, 0.055, 1.42, 0.08)
    tube(g, metal, sign * 1.78, 1.05, -0.26, 0.085, 1.68)
    ball(g, sign < 0 ? orange : mint, sign * 1.78, 1.91, -0.26, 0.125)
    box(g, glass, sign * 0.68, 1.51, -2.16, 1.28, 2.51, 0.19)
    box(g, cream, sign * 0.18, 1.46, -2.04, 0.06, 0.4, 0.1)
  }
  for (let n = -5; n <= 5; n++) box(g, n % 2 ? orange : cream, n * 0.31, 1.22, -0.25, 0.31, 0.23, 0.11)
  finish(g)
  plate(root, 'DISTRICT JAIL', 0, 3.15, -2.1, 4.25, 0.58, 0, '#173249', '#a7ffdc')
  const sign = group(root, -2.81, 0, -0.63)
  sign.rotation.y = -1.08
  tube(sign, metal, 0, 1.85, 0, 0.08, 3.7)
  plate(sign, '←  JAIL', 0, 3.36, 0.1, 3.55, 1.07, 0, '#ffb545', '#122536')
  return root
}

function bars(parent: T.Group, x: number, z: number, width: number, yaw = 0) {
  const g = group(parent, x, 0, z)
  g.rotation.y = yaw
  for (let k = 0; k <= Math.round(width * 5); k++) tube(g, metal, -width / 2 + k / 5, 1.77, 0, 0.038, 3.49)
  for (const y of [0.21, 1.1, 2.64, 3.49]) box(g, metal, 0, y, 0, width, 0.089, 0.101)
}

function buildBlock(scene: T.Scene) {
  const root = group(scene, 0, 0.14),
    g = group(root)
  // Two-tone concrete, floor tile joints, conduit and fluorescent strips.
  box(g, 0x9da9ad, 16, -0.074, -141, 20, 0.14, 14)
  for (let i = 0; i < 20; i++) box(g, 0x757f88, 6 + i, 0.003, -141, 0.015, 0.008, 14)
  for (let i = 0; i < 14; i++) box(g, 0x757f88, 16, 0.003, -134 - i, 20, 0.008, 0.015)
  box(g, 0x394550, 16, 3.9, -141, 20.5, 0.3, 14.5)
  for (const d of [-1, 1]) {
    for (const [y, h, col] of [
      [1.85, 3.82, 0xb4c6be],
      [0.82, 1.64, teal],
      [1.67, 0.09, amber],
      [0.08, 0.16, navy],
    ]) {
      box(g, col, 16, y, -141 + d * 7.08, 20.1, h, h > 3 ? 0.18 : 0.21)
      box(g, col, 16 + d * 10.08, y, -141, h > 3 ? 0.18 : 0.21, h, 14.1)
    }
    for (const y of [3.42, 3.62]) tube(g, metal, 16 + d * 9.79, y, -141, 0.069, 14).rotation.x = pi / 2
    for (const z of [-146, -141, -136]) {
      box(g, navy, 16 + d * 9.93, 2.54, z, 0.145, 1.26, 3.16)
      box(g, 0x83adbb, 16 + d * 9.83, 2.54, z, 0.081, 1.06, 2.96)
      for (let l = -1.44; l <= 1.5; l += 0.32) box(g, metal, 16 + d * 9.73, 2.54, z + l, 0.06, 1.15, 0.044)
    }
  }
  for (const x of [8.5, 13.5, 18.5, 23.5]) {
    for (const z of [-144, -137.5]) {
      box(g, metal, x, 3.61, z, 2.44, 0.2, 0.56)
      for (const d of [-1, 1]) box(g, 0xe1fff7, x, 3.493, z + 0.14 * d, 2.34, 0.054, 0.097)
    }
  }
  // Metal archive stacks provide full-height cover on both sides.
  for (const { x, z, w, d } of cabinets) {
    box(g, navy, x, 1.02, z, w, 2.04, d)
    for (const sign of [-1, 1]) {
      const face = z + (sign * d) / 2
      for (let k = -1; k <= 1; k++) {
        const cx = x + (k * w) / 3
        box(g, 0x536d7e, cx, 1.04, face, w / 3 - 0.045, 1.94, 0.05)
        for (const y of [1.75, 1.81, 1.87]) box(g, metal, cx, y, face + 0.03 * sign, w * 0.2, 0.025, 0.04)
        box(g, cream, cx, 1.48, face + 0.03 * sign, 0.27, 0.115, 0.04)
        box(g, metal, cx - 0.21, 0.93, face + 0.046 * sign, 0.056, 0.261, 0.076)
      }
    }
  }
  bars(g, 21, cellDoor.z, 2)
  bars(g, 25, cellDoor.z, 2)
  bars(g, 20, -146.23, 3.4, pi / 2)
  box(g, navy, 23, 3.48, -144.5, 6, 0.66, 0.33)
  box(g, 0x856545, 23, 0.42, -147.35, 5.5, 0.14, 0.66)
  for (const x of [20.55, 25.45]) box(g, metal, x, 0.2, -147.35, 0.12, 0.4, 0.58)
  for (const rack of keyRacks) {
    box(g, navy, rack.x, 1.44, -147.8, 1.63, 1.97, 0.3)
    box(g, 0x668192, rack.x, 1.45, -147.64, 1.47, 1.65, 0.057)
    for (const dx of [-0.54, -0.27, 0, 0.27, 0.54])
      for (const y of [0.9, 1.51, 2]) box(g, cream, rack.x + dx, y, -147.57, 0.056, 0.09, 0.09)
  }
  box(g, navy, 8, 1.43, -134.13, 1.12, 1.48, 0.21)
  box(g, orange, 8, 1.43, -134.26, 1, 1.34, 0.088)
  for (let i = 0; i < 5; i++) box(g, navy, 8, 1.59 + i * 0.07, -134.31, 0.67, 0.034, 0.03)
  tube(g, cream, 8, 1.18, -134.33, 0.199, 0.11).rotation.x = pi / 2
  for (const d of [-1, 1]) {
    box(g, navy, 16 + d * 0.77, 1.43, -134.1, 1.55, 2.86, 0.17)
    box(g, teal, 16 + d * 0.77, 1.41, -134.23, 1.44, 2.75, 0.14)
    box(g, 0x93b9c3, 16 + d * 0.77, 2, -134.32, 0.85, 0.81, 0.06)
    box(g, cream, 16 + d * 0.77, 1.2, -134.42, 1.18, 0.09, 0.15)
  }
  finish(g, false)
  pools(
    root,
    0x172434,
    0.65,
    cabinets.map((c) => [c.x, 0.018, c.z, c.w * 0.74, c.d * 1.14]),
  )
  pools(root, 0x9fffe2, 0.55, [
    [8, 0.019, -134.61, 1.76, 1.65],
    [16, 0.019, -134.61, 2.09, 1.65],
  ])
  plate(root, 'C  /  HOLDING', 23, 3.47, -144.32, 5.84, 0.52, 0, '#183245', '#ffbc4c')
  plate(root, 'EXIT', 16, 3.11, -134.19, 2.1, 0.49, pi, '#186053', '#bcffe3')
  plate(root, 'INTERCOM', 8, 2.42, -134.26, 2.36, 0.43, pi, '#f9a24a', '#152936')
  plate(root, 'INTERCOM', 8, 2.96, -134.97, 1.82, 0.41, pi / 2, '#f9a24a', '#152937')
  keyRacks.forEach((q, i) => plate(root, 'KEYS   /   ' + (i ? 'B' : 'A'), q.x, 2.7, -147.59, 2, 0.43))
  const key = group(root)
  ring(key, amber, 0, 0.14, 0, 0.136, 0.04)
  box(key, amber, 0, -0.2, 0, 0.068, 0.46, 0.086)
  for (const dy of [-0.3, -0.415]) box(key, amber, 0.059, dy, 0, 0.17, 0.061, 0.08)
  plate(key, 'CELL', 0.24, 0.14, 0, 0.35, 0.14, 0, '#ffc44e', '#152937')
  const slider = group(root, cellDoor.x, 0, cellDoor.z + 0.08)
  bars(slider, 0, 0, 2)
  box(slider, amber, -0.84, 1.14, 0.063, 0.31, 0.38, 0.115)
  box(slider, navy, -0.84, 1.14, 0.13, 0.047, 0.1, 0.02)
  finish(slider, false)
  return { root, key, slider, guards: [0, 1].map((i) => guard(root, i)) }
}

// Sample the actual clipped beam; a cone drawn through cover would mislead runners.
const segments = 48
function guard(root: T.Group, id: number) {
  const actor = new StreetPerson('officer', id)
  root.add(actor.root)
  const shape = new T.BufferGeometry()
  const points = new T.BufferAttribute(new Float32Array((segments + 2) * 3), 3)
  shape.setAttribute('position', points)
  shape.setIndex(Array.from({ length: segments }, (_, i) => [0, i + 1, i + 2]).flat())
  const beam = new T.Mesh(
    shape,
    new T.MeshBasicMaterial({
      color: orange,
      opacity: 0.44,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  )
  beam.frustumCulled = false
  root.add(beam)
  return (g: Jailer, t: number, diverted: boolean) => {
    actor.root.position.set(g.x, 0, g.z)
    actor.root.rotation.y = pi - g.yaw
    actor.pose(t * 0.009 + id, 0.53)
    beam.material.color.setHex(diverted ? 0xffb44e : 0xff523a)
    beam.position.set(g.x, 0.029, g.z)
    for (let i = 0; i <= segments; i++) {
      const a = g.yaw + halfCone * ((2 * i) / segments - 1),
        d = beamLength(g, a)
      points.setXYZ(i + 1, d * Math.sin(a), 0, -d * Math.cos(a))
    }
    points.needsUpdate = true
  }
}

export class JailView {
  private frontage: T.Group
  private block?: ReturnType<typeof buildBlock>
  constructor(private scene: T.Scene) {
    this.frontage = roadside(scene)
  }
  update(w: World, now: number) {
    const j = w.jail,
      at = jailTurn(w)
    this.frontage.visible = !j
    this.frontage.position.set(at.x, 0, at.z - 6.48)
    if (this.block) this.block.root.visible = !!j
    if (!j) return
    const block = (this.block ??= buildBlock(this.scene))
    block.key.visible = j.carrier < 0
    block.key.position.set(j.key.x, 1.55, j.key.z + 0.12)
    block.slider.position.x = cellDoor.x + (j.opened ? 2 : 0)
    block.guards.forEach((move, i) => move(j.guards[i], now - j.started, !!j.radioUntil))
  }
}

const $ = (id: string) => document.getElementById(id)!
function label(id: string, text: string) {
  const el = $(id)
  if (el.textContent !== text) el.textContent = text
}
function marker(c: CanvasRenderingContext2D, s: RoomState, w: World, i: number) {
  const p = w.people[i],
    car = p.seat < 0 ? p : vehicleOf(w, p.seat),
    gate = jailTurn(w),
    road = w.step === 'road' && !w.incident,
    next = gate.x - car.x,
    locked = w.jailVisited === w.trip,
    count = s.players.filter((a) => a.caught && !a.sentHome && !a.passed).length
  const anchor = road ? 150 + 3.05 * (next - (!w.stop && car.z > -26 ? 5 : 13)) : 260,
    x = clamp(anchor, 51, 249),
    y = road ? clamp(100 + 3.05 * (gate.z - 7 - car.z), 46, 175) : 41
  const color = locked ? '#aab5bb' : count ? '#ffae53' : '#a8ede5'
  c.save()
  c.fillStyle = color
  c.strokeStyle = '#142838'
  c.lineWidth = 3
  c.beginPath()
  c.roundRect(x - 47, y - 38, 94, 32, 7)
  c.fill()
  c.stroke()
  if (road) {
    c.beginPath()
    c.moveTo(x - 8, y - 8)
    c.lineTo(clamp(anchor, 9, 291), y + 7)
    c.lineTo(x + 8, y - 8)
    c.fill()
  }
  c.fillStyle = '#142838'
  c.font = '900 23px "Barlow Condensed",sans-serif'
  c.textAlign = 'center'
  c.fillText(
    (anchor < 5 ? '◀ ' : '') +
      'JAIL' +
      (locked ? ' ×' : count ? ' ' + count : '') +
      (anchor > 295 ? ' ▶' : ''),
    x,
    y - 14,
    84,
  )
  c.restore()
  if (
    road &&
    count &&
    !locked &&
    !nearVenue(w, p) &&
    Math.abs(next) < 31 &&
    dist(car, gate) < (p.seat < 0 ? 10 : 32) &&
    !$('fp').classList.contains('watch')
  ) {
    if (p.seat < 0) {
      label('task', 'Jail entrance')
      // A venue or ride marker can point away from the door while the player is at the jail.
      $('navpoint').hidden = true
    }
    label(
      'goal',
      p.seat < 0
        ? jailAction(w, i, s)
          ? 'One try · anyone spotted gets caught'
          : 'Walk to the jail entrance'
        : Math.abs(next) > 8
          ? 'Jail ' + (next > 0 ? 'ahead' : 'behind') + ' · ' + Math.round(Math.abs(next)) + ' m'
          : Math.abs(car.speed) > 1.5
            ? 'Brake here for a jailbreak'
            : 'One try · anyone spotted gets caught',
    )
    if (!$('use').hidden) $('use').classList.add('available')
  }
}

function radar(c: CanvasRenderingContext2D, w: World, j: JailState, i: number, yaw: number) {
  const p = w.people[i]
  c.save()
  c.clearRect(0, 0, 300, 200)
  c.translate(150, 100)
  c.scale(13.5, 13.5)
  c.translate(-16, 141)
  c.fillStyle = '#223a4c'
  c.fillRect(6, -148, 20, 14)
  c.beginPath()
  c.rect(6, -148, 20, 14)
  c.clip()
  c.lineWidth = 0.15
  c.strokeStyle = '#738a9f'
  c.strokeRect(6, -148, 20, 14)
  c.fillStyle = '#152636'
  c.fillRect(20, -148, 6, 3.5)
  c.strokeRect(20, -148, 6, 3.5)
  c.fillStyle = '#587185'
  for (const q of cabinets) c.fillRect(q.x - q.w / 2, q.z - q.d / 2, q.w, q.d)
  const dot = (pt: Point, color: string, r: number) => {
    c.fillStyle = color
    c.beginPath()
    c.arc(pt.x, pt.z, r, 0, 2 * pi)
    c.fill()
  }
  for (const g of j.guards) {
    c.fillStyle = j.radioUntil ? '#ffa5486e' : '#ff604984'
    c.beginPath()
    c.moveTo(g.x, g.z)
    for (let n = 0; n <= 24; n++) {
      const a = g.yaw + halfCone * (n / 12 - 1),
        d = beamLength(g, a)
      c.lineTo(g.x + Math.sin(a) * d, g.z - Math.cos(a) * d)
    }
    c.fill()
    dot(g, '#ff7158', 0.43)
  }
  const target = jailTarget(w, i)
  for (const pt of [intercom, cellDoor, exitDoor, ...(j.carrier < 0 ? [j.key] : [])]) {
    const x = pt.x,
      z = clamp(pt.z, -147.22, -134.78)
    c.fillStyle = target === pt ? '#ffcf4e' : '#92a9ba'
    c.fillRect(x - 0.61, z - 0.61, 1.22, 1.22)
    if (target === pt) {
      c.strokeStyle = '#fff'
      c.strokeRect(x - 0.68, z - 0.68, 1.36, 1.36)
    }
  }
  w.people.forEach((q, k) => {
    if (k !== i)
      dot(
        q,
        j.exposure[k] > 0
          ? '#ff7957'
          : j.prisoners.includes(k)
            ? '#95caff'
            : k === j.carrier
              ? '#ffdc51'
              : '#fff8e5',
        0.32,
      )
  })
  c.translate(p.x, p.z)
  c.rotate(yaw)
  c.fillStyle = '#5bffda'
  c.lineWidth = 0.12
  c.strokeStyle = '#0f2638'
  c.beginPath()
  c.moveTo(0, -0.92)
  c.lineTo(0.55, 0.6)
  c.lineTo(0, 0.36)
  c.lineTo(-0.55, 0.6)
  c.closePath()
  c.fill()
  c.stroke()
  c.restore()
}

export function jailHUD(s: RoomState, i: number, now: number, yaw: number) {
  const w = s.world!,
    j = w.jail,
    fp = $('fp')
  fp.classList.toggle('jail', !!j)
  const c = ($('map') as HTMLCanvasElement).getContext('2d')!
  if (!j) {
    fp.classList.remove('exposed')
    return marker(c, s, w, i)
  }
  radar(c, w, j, i, yaw)
  const left = (end: number) => Math.max(0, Math.ceil((end - now) / 1000)) + 's'
  const carrying = i === j.carrier,
    waiting = j.opened && dist(w.people[i], exitDoor) < 1.85
  const head =
    j.carrier < 0
      ? j.radioUntil
        ? 'Take the gold key'
        : 'Page the guards'
      : !carrying
        ? 'Cover ' + names[j.carrier]
        : !j.opened
          ? 'Unlock cell C'
          : waiting
            ? 'Get everyone out'
            : 'Lead them to the exit'
  const tip = j.radioUntil
    ? 'Guards distracted · ' + left(j.radioUntil)
    : j.carrier < 0
      ? j.rearm
        ? 'Intercom resets in ' + left(j.rearm)
        : 'Use the orange intercom'
      : !carrying
        ? 'Page the guards again'
        : j.opened
          ? 'Keep the blue dots safe'
          : 'Stay behind the lockers'
  const risk = Math.max(...j.exposure),
    person = j.exposure.indexOf(risk)
  fp.classList.toggle('exposed', risk > 0)
  label(
    'where',
    (fp.classList.contains('watch') ? 'WATCHING ' + names[i].toUpperCase() : 'JAILBREAK') +
      '  /  ' +
      left(j.deadline),
  )
  const watch = fp.classList.contains('watch')
  const touch = fp.classList.contains('touch')
  const next = jailTarget(w, i)
  const step = j.carrier < 0 ? (j.radioUntil ? 2 : 1) : j.opened ? 4 : 3
  const action = jailAction(w, i, s)
  const verb =
    next === intercom
      ? 'Page guards'
      : next === cellDoor
        ? 'Unlock cell'
        : next === exitDoor
          ? 'Get everyone out'
          : 'Take cell key'
  const count = j.prisoners.filter((n) => dist(w.people[n], exitDoor) < 3.2).length
  const near = dist(w.people[i], next) < 1.85
  let hint = (touch ? 'Tap ' : 'Press E · ') + verb
  if (waiting && carrying && count < j.prisoners.length)
    hint = 'Wait here · ' + count + '/' + j.prisoners.length + ' at the exit'
  else if (next === intercom && j.rearm)
    hint = j.radioUntil ? 'Guards distracted · ' + left(j.radioUntil) : 'Page again in ' + left(j.rearm)
  else if (!near)
    hint = 'Go ' + Math.ceil(dist(w.people[i], next)) + ' m, then ' + (touch ? 'tap ' : 'E · ') + verb
  if (!watch && action?.id === 'jailAbort')
    hint = 'Leave without rescuing? ' + (touch ? 'Tap Abort' : 'E to abort')
  label('jailHint', watch ? '' : step + '/4   ' + hint)
  label('task', head)
  label('goal', risk > 0 ? names[person] + ' seen · ' + Math.ceil(risk) + '%' : tip)
  label('gauge', w.people[i].stance ? 'Crouched' : '')
  label(
    'guide',
    fp.classList.contains('watch')
      ? ''
      : 'WASD  Move     Shift  Sprint     Q  Aim     E  Use     C  Crouch     100% seen = caught',
  )
  if (risk > 0) label('notice', 'Break sight!')
  else if (now >= w.until) label('notice', '')
  $('use').classList.toggle('available', !$('use').hidden)
}
