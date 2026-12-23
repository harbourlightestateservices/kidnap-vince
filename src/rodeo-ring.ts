import * as T from 'three'
import { ball, box, group, line, ring, tube } from './art'
import { loft, part } from './street-people'
import { finish } from './town'
import { releaseStreets } from './street-lifetime'
import { nextBuck } from '../shared/rodeo'
import type { Driver, World } from '../shared/sim'

const brass = 0xe7a942, leather = 0x42261d, seam = 0xe2b068

export function riderStrap(root: T.Group) {
  const strap = part(root, 'Rodeo grip', g => {
    line(g, 0x845035, [-0.153, -0.09, 0], [0.153, -0.09, 0], 0.026)
    for (let n = -3; n <= 3; n++) {
      const coil = ring(g, n % 2 ? 0xc59555 : 0xf0c28b, n * 0.015, -0.09, 0, 0.026, 0.008)
      coil.rotation.y = Math.PI / 2 - 0.184
    }
    for (const d of [-1, 1]) {
      line(g, 0x78422e, [d * 0.21, -0.279, -0.036], [d * 0.153, -0.09, 0], 0.023)
      ring(g, brass, d * 0.147, -0.09, 0, 0.029, 0.007).rotation.y = Math.PI / 2
    }
  })
  strap.castShadow = strap.receiveShadow = false
  return strap
}

export const ribbonColors = [0xf5a432, 0x5c9eb9, 0xce6555, 0x669b7d, 0xb38ccf, 0xe4c078]

// Animate six pivots, but submit only the shared shell, coloured trim and
// straps. Leave the local strap out when the close-up rope is in hand.
export function mountBulls(root: T.Group, bulls: T.Group[], body: T.Group, trim: T.Group, strap: T.Group) {
  const rigs = group(root)
  function instances(source: T.Group, name: string) {
    finish(source)
    const mesh = source.children[0] as T.Mesh
    const copies = new T.InstancedMesh(mesh.geometry, mesh.material, bulls.length)
    copies.name = name
    copies.castShadow = copies.receiveShadow = true
    copies.instanceMatrix.setUsage(T.DynamicDrawUsage)
    rigs.add(copies)
    return copies
  }
  const heads = instances(body, 'Mechanical bulls')
  const colors = instances(trim, 'Bull ribbons')
  const straps = instances(strap, 'Saddle straps')
  for (let i = 0; i < bulls.length; i++) colors.setColorAt(i, new T.Color(ribbonColors[i]))
  function update(rider: number) {
    let visible = 0
    for (let i = 0; i < bulls.length; i++) {
      const bull = bulls[i]
      bull.updateMatrix()
      heads.setMatrixAt(i, bull.matrix)
      colors.setMatrixAt(i, bull.matrix)
      if (i !== rider) straps.setMatrixAt(visible++, bull.matrix)
    }
    straps.count = visible
    heads.instanceMatrix.needsUpdate = colors.instanceMatrix.needsUpdate = straps.instanceMatrix.needsUpdate = true
  }
  update(-1)
  for (const layer of [heads, colors, straps]) {
    layer.computeBoundingSphere()
    layer.boundingSphere!.radius += 0.68
  }
  return {
    update,
    dispose() {
      rigs.removeFromParent()
      releaseStreets(rigs)
    },
  }
}

export function harness(b: T.Group, trim: T.Group) {
  // Chrome ram, saddle skirt and a brass-framed direction plate in the
  // rider's sightline. The moving strap stays independent of the shell.
  tube(b, 0xb3b9af, 0, -0.374, 0, 0.179, 0.433)
  tube(b, 0x1f2d36, 0, -0.419, 0, 0.264, 0.071)
  for (const d of [-1, 1]) {
    line(b, leather, [d * 0.282, 0.402, 0.572], [d * 0.176, 0.562, 0.659], 0.042)
    line(trim, 0xffffff, [d * 0.282, 0.413, 0.561], [d * 0.176, 0.571, 0.645], 0.018)
    line(b, leather, [d * 0.346, 0.257, 0.763], [d * 0.199, 0.104, 1.242], 0.03)
    line(b, brass, [d * 0.365, 0.348, 0.224], [d * 0.365, 0.348, -0.359], 0.018)
    for (let n = -3; n <= 3; n++)
      box(b, seam, d * 0.296, 0.439, n * 0.087 - 0.036, 0.012, 0.012, 0.044)
    line(b, seam, [d * 0.087, 0.615, 0.657], [d * 0.165, 0.52, 0.512], 0.012)
    ball(b, 0xce8a68, d * 0.395, 0.459, 0.753, 0.106, 0.042, 0.038).rotation.z = 0.33 * d
  }
  const gauge = group(b, 0, 0.54, 0.52)
  gauge.rotation.x = 0.56
  box(gauge, brass, 0, 0, 0, 0.236, 0.192, 0.038)
  box(gauge, 0x1d2a35, 0, 0, -0.023, 0.213, 0.168, 0.022)
  for (const d of [-1, 1]) for (const h of [-1, 1])
    box(gauge, seam, d * 0.093, h * 0.069, -0.035, 0.012, 0.012, 0.006)
}

export function ringShow(root: T.Group) {
  const crowd = group(root), fans = group(crowd), pennants: T.Group[] = []
  // The benches already occupy this footprint. Bake the seated crowd as
  // one mesh, with only a handful of waving hands detached at the elbow.
  for (let j = 0; j < 16; j++) {
    const d = j % 2 ? 1 : -1, side = j >= 12, row = Math.floor(j / 2) % 3
    const x = side ? 7.64 : 3.522 + 0.89 * (row * 2 + (j < 6 ? 0 : 1))
    const y = side ? 0.743 : 0.927 - (j < 6 ? 0 : 2) * 0.149
    const z = side ? -9.5 - (j < 14 ? 7 : 0) : j < 6 ? -4.99 : -6.48
    const a = group(fans, d * x, y, z)
    a.rotation.y = side ? -d * Math.PI / 2 : Math.PI + d * 0.22
    const coat = [0x216776, 0xe0a943, 0xb74e3a, 0x3f6b51, 0x45567d][j % 5]
    const face = [0xbc7351, 0x79432e, 0xe1ae7d, 0xcb8762, 0x9b5a38][(j * 3) % 5]
    const hat = j % 3 ? 0x31211f : 0xe2b35d
    const h = 0.783 + 0.037 * Math.cos(j)
    loft(a, coat, [[0, 0.19, 0.142], [0.43, 0.239, 0.142], [0.54, 0.214, 0.138], [0.617, 0.076, 0.07]], 0, 8)
    loft(a, face, [[0.58, 0.067, 0.063], [h - 0.064, 0.117, 0.123],
      [h + 0.067, 0.128, 0.124], [h + 0.136, 0.084, 0.088]], 0, 9)
    tube(a, hat, 0, h + 0.119, -0.012, 0.138, 0.102, 0.68)
    if (j % 3 === 0) tube(a, hat, 0, h + 0.082, 0, 0.221, 0.026, 0.93)
    else box(a, hat, 0, h + 0.067, 0.102, 0.222, 0.022, 0.151)
    box(a, 0xffead1, 0, h - 0.07, 0.114, 0.061, 0.012, 0.01)
    for (const s of [-1, 1]) {
      box(a, leather, s * 0.043, h + 0.012, 0.114, 0.023, 0.017, 0.014)
      box(a, 0x213448, s * 0.098, 0.065, 0.18, 0.168, 0.15, 0.435)
      box(a, 0x24394e, s * 0.098, -0.11, 0.371, 0.145, 0.447, 0.137)
      box(a, 0x221e21, s * 0.098, -0.363, 0.401, 0.149, 0.093, 0.233)
      const wave = !side && j % 3 === 0 && d === s
      const end: [number, number, number] = [s * 0.31, wave ? 0.794 : 0.242, 0.166]
      line(a, coat, [s * 0.18, 0.5, 0], end, 0.077)
      if (wave) {
        const arm = group(crowd)
        arm.position.set(...end).applyQuaternion(a.quaternion).add(a.position)
        line(arm, face, [0, 0, 0], [0, 0.304, 0], 0.055)
        box(arm, face, 0, 0.319, 0, 0.119, 0.128, 0.102)
        box(arm, seam, 0, 0.495, 0, 0.021, 0.372, 0.024)
        box(arm, coat, 0.143 * d, 0.578, 0, 0.278, 0.192, 0.025)
        box(arm, 0xffefd8, 0.144 * d, 0.578, 0, 0.09, 0.091, 0.026).rotation.z = Math.PI / 4
        finish(arm)
        pennants.push(arm)
      } else line(a, face, end, [s * 0.15, 0.172, 0.347], 0.057)
    }
  }
  finish(fans)
  const signal = group(root)
  signal.visible = false
  signal.position.set(0, 0.562, 0.485)
  for (const d of [-1, 1])
    line(signal, 0xffd24d, [0, 0.059, 0], [d * 0.05, 0.012, 0], 0.014)
  line(signal, 0xffd24d, [0, 0.059, 0], [0, -0.056, 0], 0.014)
  finish(signal, false)
  let announced = 0
  return {
    signal,
    dispose() {
      signal.removeFromParent()
      releaseStreets(signal)
      crowd.removeFromParent()
      releaseStreets(crowd)
    },
    update(w: World, p: Driver, bull: T.Group, now: number, reduced: boolean) {
      const t = (now - w.goal) / 1000
      const riding = w.stop === 8 && w.step === 'activity' && !!w.goal && p.inside
      const b = riding && !p.finish && nextBuck(w, t, p.saddle?.since)
      signal.visible = !!b && t < b.due
      if (b && signal.visible) {
        if (signal.parent !== bull) bull.add(signal)
        signal.rotation.set(0.56, 0, b.lean > 0 ? 0 : Math.PI)
      }
      const cheer = b && t >= b.due && p.saddle?.caught
      pennants.forEach((a, k) => {
        a.rotation.z = !riding || reduced ? 0 : (cheer ? 0.67 : 0.21) * Math.sin(t * 5.3 + k * 2.1)
      })
      if (!riding) announced = 0
      if (b && signal.visible && announced !== b.id) {
        announced = b.id
        return b.lean > 0 ? 'buck-forward' : 'buck-back'
      }
    },
  }
}
