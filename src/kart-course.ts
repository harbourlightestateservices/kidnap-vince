import * as T from 'three'
import { bankDepth, courseAt, halfStrip, type Bank, type Course } from '../shared/circuit-course'
import { track, type World } from '../shared/sim'

// Change the floor markings and safety rails without rebuilding the hall.
// One static instance buffer plus three independently lit rows of arrows.
export function raceFurniture(root: T.Group) {
  const box = new T.BoxGeometry()
  const batch = (capacity: number) => {
    const mesh = new T.InstancedMesh(box, new T.MeshBasicMaterial(), capacity)
    mesh.frustumCulled = false
    mesh.count = 0
    root.add(mesh)
    return mesh
  }
  const paint = batch(192)
  const arrows = [batch(12), batch(12), batch(12)]
  const at = new T.Object3D(), color = new T.Color()
  function block(
    mesh: typeof paint, ink: number, x: number, y: number, z: number,
    width: number, height: number, length: number, yaw: number,
  ) {
    at.position.set(x, y, z)
    at.rotation.y = yaw
    at.scale.set(width, height, length)
    at.updateMatrix()
    mesh.setMatrixAt(mesh.count, at.matrix)
    mesh.setColorAt(mesh.count++, color.setHex(ink))
  }
  // The simulation's raceWidth measures to the centre of the kart.
  // Offset the painted face of the rail by the same shoulder clearance.
  function barrier(bank: Bank) {
    const edge = (t: number) => track(t, 11 - bank.side * (4.85 - bankDepth(bank, t)))
    let a = edge(bank.t - bank.half)
    const pieces = 22
    for (let j = 1; j <= pieces; j++) {
      const t = bank.t + bank.half * ((2 * j) / pieces - 1)
      const b = edge(t)
      const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2
      const yaw = -Math.atan2(b.x - a.x, a.z - b.z)
      const span = Math.hypot(b.x - a.x, b.z - a.z)
      block(paint, j % 4 < 2 ? 0xfc6530 : 0xfff3dc, x, 0.35, z, 0.44, 0.62, span + 0.03, yaw)
      block(paint, 0x171e28, x, 0.73, z, 0.47, 0.14, span + 0.04, yaw)
      block(paint, j % 4 < 2 ? 0xffc448 : 0x171e28, x, 0.83, z, 0.47, 0.06, span + 0.04, yaw)
      a = b
    }
  }
  let active: Course | undefined
  function arrange(course: Course) {
    paint.count = 0
    for (const row of arrows) row.count = 0
    for (const bank of course.banks) barrier(bank)
    for (const strip of course.strips) {
      const q = track(strip.t, strip.r), h = halfStrip(strip)
      const ink = strip.gold ? 0xffbc21 : 0x17dcff
      const sin = Math.sin(q.yaw), cos = Math.cos(q.yaw)
      block(paint, strip.gold ? 0xc06106 : 0x096496, q.x, 0.066, q.z, h * 2, 0.031, 3.56, -q.yaw)
      block(paint, strip.gold ? 0xf99c08 : 0x1786de, q.x, 0.085, q.z, h * 1.79, 0.018, 3.29, -q.yaw)
      for (const d of [-1, 1]) {
        const side = d * (h - 0.044)
        block(paint, ink, q.x + side * cos, 0.09, q.z + side * sin, 0.088, 0.05, 3.56, -q.yaw)
        for (let i = 0; i < 3; i++) {
          const x = d * h * 0.37, z = i - 1
          block(arrows[i], strip.gold ? 0xfff3ad : 0xdbfcff, q.x + x * cos - z * sin,
            0.117, q.z + x * sin + z * cos, h * 0.91, 0.023, 0.22, -q.yaw - d * 0.54)
        }
      }
    }
    for (const mesh of [paint, ...arrows]) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    active = course
  }
  return (w: World, now: number, reduced: boolean) => {
    const course = courseAt(w)
    if (course !== active) arrange(course)
    const peak = Math.floor(((now % 683) / 683) * 3)
    for (let i = 0; i < 3; i++) arrows[i].material.color.setScalar(reduced || i === 2 - peak ? 1 : 0.57)
  }
}
