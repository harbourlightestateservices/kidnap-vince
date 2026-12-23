import * as T from 'three'
import { group, box, tube, line, pools } from './art'
import { plate, finish, paving, metal, cream } from './town'
import { track, loop, pi } from '../shared/sim'
import { decorateHall, trackSignals } from './kart-arena'

// The concrete sides and back are part of the permanent city shell. The
// track inside can only be seen from the room itself or the road in front.
// Leave some room for a passenger's eye and the arrest / chase cameras.
export function hallSightline(p: { x: number; z: number }, padding = 0) {
  return p.x < 110 + padding && p.x > -112 - padding && p.z > -160 - padding &&
    (p.z < -21 + padding ||
      (p.x > 11 - padding && p.x < 85 + padding && p.z < 29 + padding))
}

const rubber = 0x151d2a
export function circuit(root: T.Group, low: boolean) {
  const set = group(root),
    a = group(set),
    lit = group(set),
    signs = group(set)
  decorateHall(set, a, lit, low)
  const signals = trackSignals(set, a, lit, low)
  paving(set, 0x393e45, 47, 0.023, 1.68, 65.91, 48.4)
  for (let z = -22; z <= 25; z += 6) {
    box(a, metal, 47, 7.86, z, 65.96, 0.27, 0.275)
    for (let x = 16; x < 79; x += 6.2) {
      box(a, 0x92a0a6, x, 7.949, z, 4.95, 0.27, 0.655)
      box(lit, 0xf7feff, x, 7.773, z, 4.75, 0.095, 0.531)
      line(a, metal, [x, 7.92, z], [x + 3, 8.96, z], 0.061)
      line(a, metal, [x + 3, 8.96, z], [x + 6, 7.92, z], 0.061)
    }
    for (let x of [15, 80]) box(a, metal, x, 4, z, 0.34, 8, 0.34)
  }
  const tires = group(set)
  for (let i = 0; i < 12; i++) {
    const q = track(i * 12.85, 16.63)
    const rack = group(tires, q.x, 0, q.z)
    rack.rotation.y = -q.yaw
    for (const d of [-1, 1]) {
      for (let j = 0; j < 4; j++)
        tube(rack, j === 2 ? 0xf8ae37 : rubber, 0, 0.164 + j * 0.28, d * 0.535, 0.5, 0.251)
      tube(rack, 0x070b11, 0, 1.135, d * 0.535, 0.211, 0.016)
    }
  }
  finish(tires)
  const bays: number[][] = [],
    edges: number[][] = []
  for (let x = 20; x < 80; x += 11.8) for (let z = -17; z < 25; z += 12) bays.push([x, 0.03, z, 8.46, 7.45])
  pools(set, 0xc1dcf8, 0.105, bays)
  for (const side of [1, -1]) {
    for (let k = 0; k < 160; k++) {
      const t = (loop * k) / 160,
        q = track(t, 11 + side * 4.875)
      if (side === 1 && q.z < -19 && q.x > 29.5 && q.x < 42.41) continue
      if (k % 2 === 0) edges.push([q.x, 0.039, q.z, 1.22, 2.449, -q.yaw])
      const p0 = track(t - loop / 320, 11 + side * 4.875),
        p1 = track(t + loop / 320, 11 + side * 4.875)
      const dx = p1.x - p0.x,
        dz = p1.z - p0.z
      const length = Math.hypot(dx, dz)
      const d = group(a, (p0.x + p1.x) * 0.5, 0, (p0.z + p1.z) * 0.5)
      d.rotation.y = -Math.atan2(dx, -dz)
      const depth = Math.abs(length - loop / 160) < 0.0001 ? length : length + 0.032
      box(d, k % 8 < 4 ? 0xde4129 : 0xf5ebce, 0, 0.314, 0, 0.52, 0.577, depth)
      box(d, rubber, 0, 0.635, 0, 0.541, 0.105, depth)
      box(d, 0xffc650, -side * 0.447, 0.045, 0, 0.106, 0.024, depth + 0.04)
      if (side < 0) {
        const kerb = group(lit, q.x, 0.074, q.z)
        kerb.rotation.y = -q.yaw
        box(kerb, k % 6 < 3 ? 0xf1eedc : 0xc83929, 0.761, 0, 0, 0.346, 0.026, depth + 0.017)
      }
    }
  }
  pools(set, 0x0f171f, 0.5, edges)
  for (let j = 0; j < 6; j++) {
    const x = 40.7 - Math.floor(j / 2) * 2.85,
      z = j % 2 ? -14.26 : -17.74
    for (const d of [-1, 1]) box(a, cream, x, 0.052, z + d * 0.95, 2.154, 0.019, 0.085)
    box(a, cream, x + 1.071, 0.052, z, 0.086, 0.019, 1.981)
  }
  const bulbs = Array.from({ length: 3 }, () => new T.MeshBasicMaterial({ color: 0x363c45 }))
  for (let j = 0; j < 6; j++) {
    const z = -17.71 + j * 0.683
    box(a, rubber, 43.804, 3.022, z, 0.276, 0.542, 0.543)
    const lens = tube(set, rubber, 43.643, 3.022, z, 0.172, 0.061)
    lens.rotation.z = pi / 2
    lens.material = bulbs[Math.floor(j / 2)]
  }
  for (let j = 0; j < 24; j++)
    for (let k = 0; k < 3; k++)
      box(a, (j + k) % 2 ? cream : rubber, 44 + 0.379 * k, 0.063, -20.431 + j * 0.384, 0.38, 0.02, 0.385)
  for (const z of [-20.96, -11.02]) box(a, metal, 44, 2.168, z, 0.342, 4.355, 0.345)
  box(a, metal, 44, 4.181, -16, 0.453, 1.441, 10.38)
  plate(signs, 'START     /     FINISH', 43.732, 4.141, -16, 9.83, 1.286, -pi / 2, '#173344')
  plate(signs, 'HARBOUR   CIRCUIT', 44.28, 4.141, -16, 9.83, 1.286, pi / 2, '#173344')
  for (let j = 0; j < 7; j++) box(a, 0x657480, 33 + j * 4, 3.5, 2, 0.56, 7, 0.56)
  signals.build()
  finish(a)
  return {
    update(...args: Parameters<typeof signals.update>) {
      const [w, , now] = args
      const left = w.trackStart - now
      for (let j = 0; j < bulbs.length; j++) {
        const on = w.step === 'grid' && w.trackStart && left <= (3 - j) * 1000 + (j ? 0 : 500)
        bulbs[j].color.setHex(w.step === 'race' ? 0x35ff89 : on ? j < 2 ? 0xff3025 : 0xffbd00 : 0x353c44)
      }
      tires.visible = args[0].step === 'race'
      signals.update(...args)
    },
  }
}
