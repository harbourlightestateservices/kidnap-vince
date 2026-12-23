import * as T from 'three'
import { box, group, line, tube } from '../art'
import {
  bank,
  bend,
  grade,
  heading,
  lipHeight,
  railLength,
  railRide,
  ramp,
  surface,
  type Marker,
  type Run,
} from '../../shared/festival/alpine-course'
import { track, coral, ink, sunny, cream } from './alpine-land'
import type { ModelKit } from './kit'

const cobalt = 0x345dce,
  purple = 0x763bb5,
  metal = 0xc6d7dc

// Each feature sits on the same sloping, curved surface used by the
// authoritative rider physics. The marker is the lip, not its base.
export function snowStation(kit: ModelKit, parent: T.Group, r: Run, m: Marker, index: number) {
  const kind = m.feature
  if (!kind) return
  const rail = railRide(kind),
    high = kind === 'big air'
  const color = m.pro ? 0x392450 : kind === 'box' ? purple : kind === 'rail' ? cobalt : high ? 0xe4325b : coral
  const w = m.radius * 2
  const lip = lipHeight(kind)
  const g = group(parent)
  const start = m.s - 6.5
  // Filled banks and striped edge lines on both sides of the takeoff.
  for (let j = 0; j < 10; j++) {
    const s = start + (j + 0.5) * 0.65
    const h = ramp(r, m, s, m.x)
    const x = bend(r, s) + m.x
    const q = group(g, x, surface(r, s, m.x, 0), -s)
    q.rotation.set(grade(r, s, m.x, 0), -heading(r, s), bank(r, s, m.x, 0), 'YXZ')
    const tint = j === 9 ? sunny : j % 3 === 0 ? 0xe0effe : 0xb4d0ee
    box(q, tint, 0, h * 0.5 - 0.163, 0, w - 0.011, h + 0.294, 0.752)
    for (const sign of [-1, 1]) {
      const side = m.radius - 0.127,
        y = surface(r, s, m.x + sign * side, 0) + h
      const strip = group(g, x + sign * side, y, -s)
      strip.rotation.copy(q.rotation)
      box(strip, j % 3 === 2 ? sunny : color, 0, -0.024, 0, 0.19, 0.212, 0.822)
    }
  }
  if (rail) {
    const len = railLength(r)
    const width = kind === 'box' ? 1.56 : 0.7
    // Long polished edge on the rail. The skis glide on two
    // parallel runners while a board can press across them.
    const segments = Math.ceil(len / 1.55)
    for (let j = 0; j < segments; j++) {
      const a = m.s + (len * j) / segments,
        b = m.s + (len * (j + 1)) / segments,
        s = (a + b) / 2
      const q = group(g)
      q.position.copy(track(r, s, m.x, lip, 0))
      q.rotation.set(grade(r, s, m.x, 0), -heading(r, s), bank(r, s, m.x, 0), 'YXZ')
      const body = kind === 'box' ? 0.932 : 0.163
      const long = track(r, a, m.x, lip, 0).distanceTo(track(r, b, m.x, lip, 0)) + 0.036
      box(q, color, 0, -body / 2 - 0.034, 0, width, body, long)
      box(q, ink, 0, -0.037, 0, width + 0.055, 0.115, long)
      for (const sign of [-1, 1]) {
        box(q, j % 3 === 0 ? sunny : metal, sign * (width / 2 - 0.058), 0.038, 0, 0.132, 0.057, long)
        if (kind === 'box') box(q, cream, sign * width * 0.501, -0.429, 0, 0.022, 0.104, long * 0.766)
      }
      if (kind === 'rail') {
        tube(q, color, 0, -lip * 0.612, 0, 0.092, lip)
        box(q, ink, 0, -lip + 0.027, 0, 0.517, 0.132, 0.242)
      }
    }
  } else {
    // Bright launch lip and the landing marker line farther down the hill.
    for (let j = 0; j < 12; j++) {
      const x = m.x + ((j + 0.5) / 12 - 0.5) * w
      const q = group(g)
      q.position.copy(track(r, m.s, x, lip * 0.42, 0))
      q.rotation.z = bank(r, m.s, x, 0)
      box(q, j % 2 ? color : ink, 0, 0, 0, w / 12 + 0.035, lip + 0.16, 0.218)
      box(q, j % 2 ? cream : sunny, 0, lip * 0.56, 0, w / 12 + 0.039, 0.077, 0.28)
    }
  }
  // Taller poles sit outside the playable gate. The central view remains
  // clear even when the player is passing a marker at ground level.
  for (const side of [-1, 1]) {
    const x = m.x + side * (m.radius + 0.19)
    const q = group(g)
    q.position.copy(track(r, m.s, x, lip, 0))
    tube(q, ink, 0, 0.49 - lip / 2, 0, 0.049, lip + 1.51)
    if (m.pro) {
      const diamond = group(q, 0, 1.26, 0)
      diamond.rotation.z = Math.PI * 0.25
      box(diamond, sunny, 0, 0, 0, 0.65, 0.65, 0.132)
      box(diamond, ink, 0, 0, 0.084, 0.486, 0.486, 0.043)
      box(diamond, sunny, 0, 0, 0.118, 0.222, 0.222, 0.029)
    }
    if (!rail && !m.pro) {
      for (let j = 0; j < 3; j++) {
        const distance = r.stop === 55 ? 12.4 : 18.2
        const p = group(g)
        p.position.copy(track(r, m.s + distance + j * 1.027, side * (r.edge - 0.85), 0.048, 0))
        p.rotation.set(
          grade(r, m.s + distance, x, 0),
          -heading(r, m.s + distance),
          bank(r, m.s + distance, side * (r.edge - 0.85), 0),
          'YXZ',
        )
        box(p, j === 1 ? cream : color, 0, 0, 0, 0.827, 0.088, 0.966)
      }
    }
  }
  // Feather banners on the outside of the turn.
  const sign = m.x > 0 ? 1 : -1
  const edge = sign * (r.edge + 0.81)
  const flag = group(g)
  flag.position.copy(track(r, m.s + 1.8, edge, 0, 0))
  flag.rotation.y = -heading(r, m.s) - sign * 0.17
  const height = high ? 6.24 : 4.64
  tube(flag, ink, 0, height * 0.448, 0, 0.064, height * 1.13)
  box(flag, color, 0.59 * sign, height * 0.589, 0, 1.186, height * 0.768, 0.072)
  box(flag, sunny, 0.59 * sign, height * 0.27, 0, 1.192, 0.147, 0.089)
  for (let n = 0; n < 3; n++)
    for (const s of [-1, 1])
      box(
        flag,
        n === 1 ? sunny : cream,
        0.59 * sign + s * 0.175,
        height * (0.479 + n * 0.14),
        0.056,
        0.162,
        0.516,
        0.049,
      ).rotation.z = s * 0.831
  if ((high && !m.pro) || index === 0) {
    const base = group(g)
    const anchor = track(r, m.s + 1, -edge, 0, 0)
    base.position.copy(anchor)
    base.rotation.y = -heading(r, m.s) + 0.12 * sign
    for (const s of [-1, 1]) {
      line(base, ink, [s * 1.42, -0.63, 0], [s * 0.98, 3.82, 0], 0.074)
    }
    box(base, ink, 0, 3.48, 0, 3.809, 1.54, 0.191)
    box(base, color, 0, 2.687, 0, 3.91, 0.144, 0.251)
    const tex = kit.paint(384, 144, (c) => {
      c.fillStyle = '#11263f'
      c.fillRect(0, 0, 384, 144)
      c.font = 'italic 900 46px "Barlow Condensed",sans-serif'
      c.textAlign = 'center'
      c.fillStyle = '#ffcb43'
      c.fillText('GULL SUMMIT', 192, 44)
      c.font = 'italic 900 87px "Barlow Condensed",sans-serif'
      c.fillStyle = '#effffd'
      c.fillText(high ? 'BIG AIR' : 'PARK LINE', 192, 123, 359)
    })
    const signBoard = kit.mesh(
      parent,
      new T.PlaneGeometry(3.75, 1.459),
      new T.MeshBasicMaterial({ map: tex }),
    )
    signBoard.position.copy(new T.Vector3(0, 3.48, 0.11).applyQuaternion(base.quaternion).add(anchor))
    signBoard.rotation.copy(base.rotation)
  }
  kit.pack(g)
}
