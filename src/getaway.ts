import * as T from 'three'
import { angle, clamp, type World } from '../shared/sim'
import { vehicleIndex } from '../shared/fleet'
import { garages } from '../shared/getaway'
import { batch, box, ball, tube, group, shade } from './art'
import { plate } from './town'

const dark = 0x162433,
  rubber = 0x17202a,
  cream = 0xfff1cc,
  teal = 0x48f5ce
const brakeGlow = new T.MeshBasicMaterial({ color: 0xff3027, toneMapped: false })
const amberGlow = new T.MeshBasicMaterial({ color: 0xffbe37, toneMapped: false })
function civilian(i: number) {
  const root = new T.Group(),
    shell = group(root)
  const color = [0xe8b34c, 0x527394, 0xcf5749, 0x419487, 0xf4ecdc, 0x653c55][i % 6]
  const wagon = i % 3 === 1
  box(shell, color, 0, 0.68, 0, 1.83, 0.72, 4.21, 1)
  box(shell, color, 0, 1.03, 0, 1.77, 0.2, 3.95, 1)
  box(shell, dark, 0, 1.15, 0.26, 1.7, 0.23, wagon ? 2.97 : 2.48)
  box(shell, color, 0, 1.68, wagon ? 0.49 : 0.21, 1.62, 0.13, wagon ? 2.54 : 1.96, 1)
  box(shell, dark, 0, 0.78, -2.12, 0.77, 0.26, 0.04)
  for (const d of [-1, 1]) {
    box(shell, dark, 0, 0.49, d * 2.1, 1.87, 0.2, 0.12)
    box(shell, cream, 0, 0.51, d * 2.17, 0.45, 0.13, 0.02)
    box(shell, cream, d * 0.65, 0.86, -2.1, 0.44, 0.2, 0.072)
    box(shell, 0xff473b, d * 0.66, 0.88, 2.1, 0.44, 0.21, 0.072)
    box(shell, color, d * 0.96, 1.25, -0.74, 0.21, 0.14, 0.22)
    box(shell, dark, d * 0.8, 1.39, 0.17, 0.08, 0.63, 0.13)
    box(shell, color, d * 0.78, 1.36, -0.91, 0.083, 0.77, 0.1).rotation.x = 0.55
    box(shell, color, d * 0.77, 1.35, wagon ? 1.7 : 1.31, 0.11, 0.71, 0.24).rotation.x = -0.31
    for (const end of [-1, 1]) {
      tube(shell, rubber, d * 0.854, 0.35, end * 1.36, 0.35, 0.212).rotation.z = Math.PI / 2
      tube(shell, 0xadbcc3, d * 0.966, 0.35, end * 1.36, 0.213, 0.023).rotation.z = Math.PI / 2
      tube(shell, dark, d * 0.984, 0.35, end * 1.36, 0.111, 0.018).rotation.z = Math.PI / 2
    }
    // Seats, rear passengers and a driver visible through the side windows.
    box(shell, 0x34323a, d * 0.41, 1.24, 0.05, 0.62, 0.62, 0.19, 1)
    if (d < 0 || i % 2) {
      ball(shell, 0x384164, d * 0.41, 1.18, -0.33, 0.29, 0.29, 0.22)
      ball(shell, i % 2 ? 0x995f48 : 0xd59770, d * 0.41, 1.45, -0.36, 0.154, 0.17, 0.16)
      ball(shell, 0x362d2e, d * 0.41, 1.55, -0.33, 0.16, 0.097, 0.17)
    }
  }
  box(shell, 0x425568, 0, 1.36, wagon ? 1.69 : 1.32, 1.53, 0.56, 0.044).rotation.x = -0.32
  box(shell, 0x637786, 0, 1.38, -0.916, 1.51, 0.62, 0.03).rotation.x = 0.55
  batch(shell)
  shade(root, 0, 0, 1.55, 2.71)
  // The lights ride on the same pooled model as the body, including
  // on slopes. Only the active signals require additional draw calls.
  const brake = box(root, dark, 0, 0.94, 2.13, 0.72, 0.088, 0.028)
  brake.material = brakeGlow
  const signal = group(root)
  for (const end of [-1, 1])
    box(signal, dark, 0, 0.88, end * 2.148, 0.146, 0.18, 0.026).material = amberGlow
  return Object.assign(root, { brake, signal })
}

export class TrafficView {
  private pool: ReturnType<typeof civilian>[] = []
  constructor(private scene: T.Scene) {}
  update(w: World, camera: T.Camera, f: number) {
    for (const obj of this.pool) obj.visible = false
    for (const a of w.traffic || []) {
      if (Math.hypot(camera.position.x - a.x,camera.position.z-a.z) > 113) continue
      let obj = this.pool.find((m) => m.userData.id === a.id)
      if (!obj) {
        obj = this.pool.find((m) => !m.visible && !w.traffic?.some((c) => c.id === m.userData.id))
        if (!obj) {
          obj = civilian(this.pool.length)
          this.pool.push(obj)
          obj.userData.onRoad=true
          this.scene.add(obj)
        }
        obj.userData.id = a.id
        obj.position.set(a.x, 0, a.z)
        obj.rotation.y = -a.yaw
      }
      obj.visible = true
      obj.brake.visible = !!a.braking
      obj.signal.visible = !!a.steering
      obj.signal.position.x = Math.sign(a.steering || 0) * 0.82
      const k = Math.hypot(obj.position.x - a.x,obj.position.z-a.z) > 3 ? 1 : f
      obj.position.x += (a.x - obj.position.x) * k
      obj.position.z += (a.z - obj.position.z) * k
      obj.rotation.y += angle(-a.yaw - obj.rotation.y) * k
    }
  }
}

// The two marked entrances connect behind a solid workshop. The ramp covers
// the existing pavement and the service yard is visible even outside a raid.
export function serviceAlleys(parent: T.Group) {
  const row = new T.Group(),
    signs = group(row)
  for (const [j, x] of garages.entries()) {
    const root = group(row, x, 0, 0),
      g = group(root)
    // Loading bays and hazard striping along the rear of the workshop.
    for (const d of [-1, 1]) {
      for (let n = 0; n < 7; n++)
        box(g, 0xe7bf65, d * (0.45 + 1.87 * n), 0.183, -48.15, 0.78, 0.035, 1.31).rotation.y = 0.44
      box(g, 0x68737b, 3 * d, 2, -47.05, 5.14, 3.8, 0.25)
      for (let n = 0; n < 8; n++) box(g, 0x425466, d * 3, n * 0.4 + 0.34, -47.23, 4.78, 0.24, 0.12)
      box(g, 0xffda91, d * 3, 4.09, -47.22, 1.4, 0.12, 0.33)
      for (const s of [-1, 1]) box(g, 0xffbd49, 3 * d + s * 2.14, 0.57, -47.65, 0.2, 1.09, 0.2)
    }
    for (let n = -3; n <= 3; n++) box(g, cream, n * 3.52, 0.185, -56.74, 2.04, 0.021, 0.15)
    const brick = [0xa14e38, 0x36717c, 0x995b4d, 0x586779][j % 4]
    box(g, 0x414a56, 0, 0.01, -49.6, 43, 0.31, 19.2)
    box(g, brick, 0, 2.34, -43.7, 14, 4.7, 6.5)
    box(g, dark, 0, 4.68, -43.7, 14.54, 0.34, 6.88)
    box(g, 0x647787, 0, 4.87, -43.7, 13.8, 0.1, 6.33)
    box(g, 0x768d96, 3, 5.29, -44, 2.33, 0.78, 1.98)
    for (const d of [-1, 1]) {
      box(g, 0x334457, 3.42 * d, 1.84, -40.41, 5.86, 3.63, 0.09)
      for (let h = 0; h < 10; h++) box(g, 0x697c87, 3.42 * d, 0.4 + h * 0.31, -40.34, 5.56, 0.26, 0.06)
      box(g, 0x263643, d * 21.45, 1.04, -49.6, 0.27, 2, 19.2)
      box(g, 0xffc150, d * 21.45, 2.05, -49.6, 0.34, 0.1, 19.23)
      for (const s of [-1, 1]) {
        const dx = d * 15 + 5.6 * s
        box(g, dark, dx, 1.68, -41.2, 0.26, 3.47, 0.34)
        box(g, teal, dx, 2.57, -41, 0.19, 1.8, 0.17)
        for (let k = 0; k < 3; k++) box(g, 0xffc951, dx, 0.52 + 0.38 * k, -41, 0.32, 0.17, 0.28)
      }
      for (let n = 0; n < 3; n++)
        for (const s of [-1, 1])
          box(g, teal, d * 15 + 0.76 * s, 0.194, -41.7 - 2 * n, 1.93, 0.035, 0.35).rotation.y = -s * 0.55
      box(g, dark, d * 15, 3.51, -41.18, 11.51, 0.19, 0.14)
      plate(signs, 'ALLEY', x + d * 15, 3.61, -41, 4.55, 1.04, 0, '#0b343b', '#61ffdf')
      plate(signs, 'EXIT', x + d * 15, 3.61, -41.32, 4.55, 1.04, Math.PI, '#0b343b', '#61ffdf')
    }
    box(g, 0x304557, 0, 1.06, -59.1, 43, 2.1, 0.28)
    box(g, 0xf3a844, 0, 2.17, -59.1, 43, 0.12, 0.33)
    plate(
      signs,
      'SERVICE   /   ' + String(j + 1).padStart(2, '0'),
      x,
      4.04,
      -40.27,
      6.7,
      0.68,
      0,
      '#1c2938',
      '#ffcf6c',
    )
    batch(g)
  }
  parent.add(row)
}

function ease(n: number) {
  const t = clamp(n, 0, 1)
  return t * t * (3 - 2 * t)
}
export function pursuitCamera(
  cam: T.PerspectiveCamera,
  w: World,
  i: number,
  now: number,
  reduced: boolean,
) {
  const r = w.raid!,
    c = r.pursuit!,
    k = vehicleIndex(w, w.people[i].seat),
    a = c.roads?.[k]
  if (!a) return
  const age = now - r.started,
    portrait = cam.aspect < 0.85,
    v = w.fleet![k]
  const cop = c.police[k]
  if (!a.hide && now>=r.searchAt)return
  const closeup = age >= 1200 && age < 4550
  // End the establishing shot at the actual seat. From the first
  // controllable tick the chase uses normal cockpit steering and look.
  const back=a.hide||reduced?1:Math.min(ease(age/1160),ease((r.searchAt-now)/650))
  const yaw = v.yaw
  const startPitch=cam.rotation.x,startYaw=cam.rotation.y
  const span = portrait ? 8.4 : 7.4
  cam.fov += ((portrait ? 74 : 59)-cam.fov)*back
  cam.updateProjectionMatrix()
  if (closeup) {
    // Track the actual patrol van as it comes out of the service lane.
    const t = ease((age - 1200) / 3350),
      dir = a.dir
    // Follow the van at windscreen height under the alley sign. Lift
    // into the turn only once the van has passed through the gate.
    const clear = ease((cop.z - a.launch.z + 0.7) / 3.3)
    const d = portrait ? 10.5 : 8.1
    cam.position.set(
      cop.x + dir * d * (0.28 + t * 0.48),
      1.48 + 0.48 * t + 1.18 * clear,
      cop.z + d * (0.92 - 0.43 * t),
    )
    cam.lookAt(cop.x, 1.32, cop.z)
  } else if (a.hide) {
    cam.position.set(v.x, portrait ? 24 : 18.9, a.hide.door.z-23.5)
    cam.lookAt(v.x, 0.6, a.hide.door.z-4.7)
  } else {
    const S = Math.sin(yaw),
      C = Math.cos(yaw)
    const x = v.x - S * span,
      z = v.z + C * span
    const y = portrait ? 5.2 : 4.2
    cam.position.x += (x - cam.position.x) * back
    cam.position.y += (y - cam.position.y) * back
    cam.position.z += (z - cam.position.z) * back
    cam.rotation.y=startYaw+angle(-yaw-startYaw)*back
    cam.rotation.x=startPitch+(-Math.atan2(y-1.23,span+4)-startPitch)*back
  }
}
