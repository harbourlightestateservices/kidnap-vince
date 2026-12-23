import * as T from 'three'
import {
  barrierAt,
  barrierWidth,
  bend,
  deckSurface,
  surface,
  type Marker,
  type Run,
} from '../../shared/festival/alpine-course'
import { box, group, tube } from '../art'
import { coral, cream, ink, mint, sunny, track } from './alpine-land'
import type { ModelKit } from './kit'

// Pad the outside of a chicane. The amber chevrons face the open lane.
function chicane(root: T.Group, r: Run, m: Marker) {
  const x = barrierAt(m),
    direction = Math.sign(m.x)
  const segments = 5,
    span = barrierWidth / segments
  for (let i = 0; i < segments; i++) {
    const section = group(root)
    section.position.copy(track(r, m.s, x + span * (i - 2), 0.44))
    box(section, ink, 0, 0, 0, span + 0.024, 1.49, 0.775)
    box(section, coral, 0, 0.278, 0.052, span + 0.018, 0.739, 0.829, 1)
    box(section, i % 2 ? ink : cream, 0, 0.653, 0, span, 0.091, 0.793)
    for (const k of [-1, 1]) {
      box(section, cream, 0, 0.275 + k * 0.117, 0.48, 0.111, 0.359, 0.063).rotation.z = k * direction * 0.728
    }
    if (i === 0 || i === 4) {
      tube(section, ink, 0, 0.942, 0, 0.079, 0.626)
      tube(section, sunny, 0, 1.302, 0, 0.132, 0.275)
    }
  }
}

// Exposed ice at the lip and two flanks follow the bank even where the
// launch straddles the sloped wall. The deck itself uses the common pad.
export function sledGate(kit: ModelKit, root: T.Group, r: Run, m: Marker) {
  if (m.sled === 'boost') return
  const body = group(root)
  if (m.sled === 'chicane') chicane(body, r, m)
  else {
    for (let i = 0; i < 14; i++) {
      const x = m.x + (i / 7 - 13 / 14) * m.radius
      const lip = group(body)
      lip.position.copy(track(r, m.s, x))
      box(lip, i % 2 ? mint : ink, 0, 0.353, 0, m.radius / 7 + 0.042, 1.016, 0.197)
      box(lip, sunny, 0, 0.893, 0, m.radius / 7 + 0.042, 0.112, 0.218)
    }
    for (const side of [-1, 1]) {
      const x = m.x + side * (m.radius - 0.109)
      for (let j = 0; j < 10; j++) {
        const s = m.s - (j + 0.5) * 0.65
        const y = surface(r, s, x, 0)
        const h = deckSurface(r, m, s, x, 0) - y
        const stanchion = group(body, bend(r, s) + x, y, -s)
        box(stanchion, j % 2 ? 0x16818e : ink, 0, h * 0.5 - 0.064, 0, 0.206, h + 0.204, 0.782)
        box(stanchion, j % 2 ? sunny : cream, 0, h + 0.112, 0, 0.204, 0.095, 0.806)
      }
    }
  }
  kit.pack(body)
}
