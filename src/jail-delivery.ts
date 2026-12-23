import * as T from 'three'
import { bayDoor, cabinets, hatch, pickupBay, trays, type JailState } from '../shared/jail'
import { clamp, pi, type World } from '../shared/sim'
import { ball, box, group, ring, tube } from './art'
import { amber, cream, finish, metal, plate } from './town'

const rose = 0xff7193,
  mint = 0x83ffda,
  navy = 0x21374a,
  jam = 0x9e3355

/** The painted pickup zone matches the street's authoritative sensor.
 * The public street never gets a copy of the floor or its guard state. */
export function pickupFrontage(parent: T.Group) {
  const root = group(parent, pickupBay.x)
  const g = group(root)
  const { width, depth } = pickupBay
  const z = 6.48 + pickupBay.z
  for (const side of [-1, 1]) {
    box(g, mint, (side * width) / 2, 0.052, z, 0.14, 0.026, depth)
    box(g, mint, 0, 0.052, z + (side * depth) / 2, width, 0.026, 0.14)
    for (let n = 0; n < 6; n++)
      box(g, mint, side * (3.25 - n * 0.11), 0.053, z - 1.8 + 0.69 * n, 1.15, 0.024, 0.18).rotation.y =
        side * 0.56
    box(g, navy, side * 1.87, 1.65, -2.75, 0.65, 3.3, 1.4)
    box(g, metal, side * 1.55, 1.38, -1.97, 0.09, 2.76, 0.16)
    tube(g, metal, side * 1.81, 0.72, -1.01, 0.082, 1.44)
    ball(g, mint, side * 1.81, 1.45, -1.01, 0.12)
  }
  box(g, navy, 0, 1.63, -3.06, 4.32, 3.34, 1.43)
  box(g, 0x286b6c, 0, 1.32, -2.19, 3.05, 2.64, 0.24)
  for (let n = 0; n < 10; n++) box(g, 0x488985, 0, 0.19 + n * 0.25, -2.06, 3, 0.047, 0.05)
  box(g, mint, 0, 3.39, -2.94, 4.65, 0.16, 2.18)
  finish(g)
  plate(root, 'PICKUP   /   STOP HERE', 0, 2.98, -1.99, 4.02, 0.61, 0, '#143c46', '#93ffe0', 512)
  plate(root, 'PICKUP', 0, 0.076, z, 4.2, 1.15, 0, '#175d5d', '#baffdd', 384).rotation.x = -pi / 2
  return root
}

// A wide ring curves around existing headwear. Keep the middle open for
// crowns, the banana stem and the crew's individual hairstyles.
function courierCap(root: T.Group) {
  const cap = group(root)
  cap.name = 'Doughnut cap'
  ring(cap, 0xc67935, 0, 0, 0, 0.345, 0.066).rotation.x = pi / 2
  ring(cap, rose, 0, 0.03, 0, 0.345, 0.061).rotation.x = pi / 2
  for (let n = 0; n < 23; n++) {
    const a = (n * 2 * pi) / 23
    const sprinkle = box(
      cap,
      [mint, amber, cream, jam][n % 4],
      Math.sin(a) * 0.344,
      0.091,
      Math.cos(a) * 0.344,
      0.041,
      0.012,
      0.014,
    )
    sprinkle.rotation.y = a * 2
  }
  box(cap, navy, 0, -0.016, 0.335, 0.242, 0.061, 0.162)
  box(cap, cream, 0, -0.011, 0.415, 0.153, 0.029, 0.014)
  for (const d of [-1, 1]) {
    box(cap, jam, 0.225 * d, -0.027, 0.016, 0.184, 0.038, 0.043)
    ball(cap, amber, 0.31 * d, 0, 0.056, 0.035)
  }
  finish(cap, false)
  return cap
}

export function deliveryFixtures(root: T.Group, shell: T.Group) {
  // The bell stays at the hatch after the courier takes the cap.
  const counter = group(shell, hatch.x, 0, -134.25)
  box(counter, jam, 0, 1.41, 0.1, 2.8, 2.8, 0.17)
  box(counter, navy, 0, 1.4, 0, 2.48, 1.31, 0.071)
  box(counter, cream, 0, 0.77, -0.082, 2.74, 0.09, 0.59)
  for (let k = -4; k <= 4; k++) {
    box(counter, k % 2 ? rose : cream, k * 0.308, 2.21, -0.018, 0.31, 0.27, 0.44)
    ball(counter, k % 2 ? rose : cream, k * 0.308, 2.067, -0.202, 0.154, 0.099, 0.046)
  }
  for (let k = 0; k < 3; k++) {
    box(counter, k % 2 ? cream : rose, -0.884, 0.88 + k * 0.132, -0.058, 0.575, 0.118, 0.337)
    box(counter, jam, -0.884, 0.89 + k * 0.132, -0.23, 0.118, 0.043, 0.02)
  }
  tube(counter, 0x6894a4, 0, 0.942, -0.16, 0.128, 0.276)
  tube(counter, cream, 0, 1.06, -0.16, 0.219, 0.085)
  tube(counter, metal, 0.866, 0.863, -0.23, 0.23, 0.087)
  const bell = group(root, hatch.x + 0.866, 0.9, -0.23 - 134.25)
  ball(bell, amber, 0, 0.014, 0, 0.207, 0.165, 0.207)
  tube(bell, cream, 0, 0.186, 0, 0.041, 0.086)
  tube(bell, amber, 0, 0.236, 0, 0.088, 0.036)
  finish(bell, false)
  const cap = courierCap(root)
  plate(root, 'DOUGHNUT DETAIL', hatch.x, 2.572, -134.29, 2.72, 0.416, pi, '#781e44', '#fff1d7', 384)
  plate(root, 'CAP', hatch.x, 0.625, -134.34, 0.712, 0.273, pi, '#ffb2c9', '#5e1834', 128)
  plate(root, 'BELL', hatch.x + 0.86, 0.625, -134.34, 0.712, 0.273, pi, '#ffc360', '#4a2221', 128)
  plate(root, 'CAP   ›', hatch.x, 2.915, -134.95, 1.56, 0.437, -pi / 2, '#f89cb7', '#4a1832', 256)
  for (const d of [-1, 1]) box(shell, rose, hatch.x + d * 1.3, 0.022, -135.44, 0.079, 0.02, 1.6)
  box(shell, rose, hatch.x, 0.022, -136.24, 2.65, 0.02, 0.079)

  // The guards turn to an actual speaker or to visible pastry trays.
  const speaker = group(shell, 16, 2.79, -140.55)
  tube(speaker, metal, 0, 0.49, 0, 0.055, 0.97)
  box(speaker, navy, 0, 0, 0, 0.66, 0.43, 0.45)
  for (const d of [-1, 1]) {
    tube(speaker, cream, d * 0.39, 0, 0, 0.236, 0.337, 0.45).rotation.z = (d * pi) / 2
    tube(speaker, metal, d * 0.56, 0, 0, 0.19, 0.019).rotation.z = pi / 2
  }
  const paging = box(root, amber, 16, 2.56, -140.55, 0.41, 0.074, 0.285)
  const samples = group(root)
  trays.forEach((p, k) => {
    const cabinet = cabinets[k * 2]
    const z = cabinet.z - cabinet.d / 2 - 0.205
    box(shell, jam, p.x, 1.032, z, 0.922, 0.061, 0.347)
    for (let n = -1; n <= 1; n++)
      ring(samples, n === 1 ? amber : rose, p.x + n * 0.26, 1.103, z, 0.094, 0.043).rotation.x = pi / 2
    plate(root, 'SAMPLES', p.x, 1.294, z + 0.084, 0.844, 0.217, pi, '#8d2e55', '#fff4cc', 128)
  })
  finish(samples, false)

  // A physical shutter slides up to reveal the alternative way out.
  const dock = group(shell, 25.821, 0, bayDoor.z)
  dock.rotation.y = -pi / 2
  box(dock, navy, 0, 1.48, 0, 2.34, 2.96, 0.094)
  for (let d of [-1, 1]) {
    box(dock, metal, d * 1.183, 1.45, 0.044, 0.118, 2.9, 0.12)
    box(dock, mint, d * 1.185, 0.025, 1.024, 0.079, 0.02, 1.74)
    box(dock, mint, d * 0.215, 1.36, 0.066, 0.528, 0.075, 0.039).rotation.z = d * 0.72
  }
  box(dock, mint, 0, 0.025, 1.91, 2.43, 0.021, 0.075)
  plate(root, 'PICKUP', 25.684, 2.688, bayDoor.z, 2.265, 0.421, -pi / 2, '#1a494c', '#bcffe8', 256)
  const shutter = group(root, 25.721, 0, bayDoor.z)
  for (let k = 0; k < 11; k++) {
    box(shutter, k % 2 ? 0x647d8c : 0x778f9a, 0, 0.11 + k * 0.221, 0, 0.036, 0.218, 2.174)
  }
  finish(shutter, false)
  const ready = box(root, mint, 25.703, 2.928, bayDoor.z, 0.066, 0.064, 2.18)
  const position = new T.Vector3()
  const orientation = new T.Quaternion()
  let owner: T.Group | undefined, head: T.Object3D | undefined
  let previous = 0
  return (w: World, j: JailState, now: number, actors: T.Group[] | undefined, reduced: boolean) => {
    samples.visible = !!j.radioUntil && j.call === 'bell'
    paging.visible = !!j.radioUntil && !samples.visible
    const gesture = j.caller !== undefined ? w.people[j.caller].gesture : undefined
    const strike = gesture && samples.visible && !reduced ? clamp((now - gesture.at) / 480, 0, 1) : 0
    bell.rotation.z = Math.sin(strike * 5 * pi) * (1 - strike) * 0.185
    bell.position.y = 0.9 - 0.075 * Math.sin(strike * pi)
    ready.visible = j.pickup !== undefined
    const goal = ready.visible ? 2.477 : 0
    const dt = now - previous
    shutter.position.y =
      reduced || dt > 600 || dt < 0 ? goal : T.MathUtils.damp(shutter.position.y, goal, 10, dt * 0.001)
    shutter.scale.y = Math.max(0.01, 1 - shutter.position.y / 2.477)
    previous = now
    const actor = j.cap === undefined ? undefined : actors?.[j.cap]
    if (owner !== actor) {
      owner = actor
      head = actor?.getObjectByName('head')
    }
    // The local player is hidden in first person. Never draw a second
    // character's hat in front of the lens or change a saved outfit.
    cap.visible = j.cap === undefined || !!actor?.visible
    if (!actor || !actor.visible) {
      cap.position.set(hatch.x, 1.165, -134.66)
      cap.rotation.set(-0.56, pi, 0)
      cap.scale.setScalar(1)
      return
    }
    const anchor = head ?? actor
    // The head tilts during crouch, reach and sprint. Offset in the bone's
    // coordinate system so the brim follows the tilt and clears the face.
    position.set(0, head ? 0.175 : 1.845, 0)
    cap.position.copy(root.worldToLocal(anchor.localToWorld(position)))
    anchor.getWorldQuaternion(orientation)
    cap.quaternion.copy(orientation)
    cap.scale.setScalar(.865)
    cap.rotateX(-.115)
    if (!reduced && w.people[j.cap!].speed > 5.2) cap.rotateX(-0.22)
  }
}
