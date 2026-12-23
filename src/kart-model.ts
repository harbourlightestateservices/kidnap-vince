import * as T from 'three'
import type { Actor } from './actors'
import { ball, box, group, line, pools, ring, shade, tube } from './art'
import { finish, metal, plate } from './town'
import { kartColors, padLeft } from '../shared/karts'
import { clamp, pi, type Driver } from '../shared/sim'

const rubber = 0x171c25,
  enamel = 0xfff3db,
  alloy = 0x8d9eab
const up = new T.Vector3(0, 1, 0),
  grip = new T.Vector3(),
  wrist = new T.Vector3()

export function kart(root: T.Group, k: number) {
  const kart = group(root),
    a = group(kart),
    color = kartColors[k]
  const no = String(k + 1).padStart(2, '0')
  // Tubular safety frame, pods, striped front fairing and rear engine.
  box(a, rubber, 0, 0.218, 0, 1.16, 0.19, 1.69, 1)
  box(a, metal, 0, 0.279, 0.08, 0.69, 0.129, 0.95, 1)
  box(a, color, 0, 0.317, -0.731, 1.271, 0.287, 0.44, 1)
  box(a, rubber, 0, 0.211, -0.92, 1.224, 0.115, 0.088, 1)
  box(a, rubber, 0, 0.256, 0.826, 1.19, 0.132, 0.11, 1)
  box(a, color, 0, 0.476, 0.657, 1.07, 0.23, 0.348, 1)
  box(a, metal, 0, 0.562, 0.352, 0.56, 0.592, 0.117, 1).rotation.x = 0.15
  box(a, rubber, 0, 0.427, 0.24, 0.54, 0.073, 0.39, 1)
  box(a, color, 0, 0.454, -0.606, 0.485, 0.106, 0.415, 1).rotation.x = 0.225
  for (const d of [-1, 1]) {
    box(a, color, d * 0.542, 0.377, 0.01, 0.202, 0.274, 0.763, 1)
    box(a, enamel, d * 0.644, 0.382, -0.039, 0.027, 0.062, 0.51)
    box(a, rubber, d * 0.643, 0.327, -0.007, 0.031, 0.031, 0.424)
    box(a, enamel, d * 0.086, 0.508, -0.642, 0.064, 0.014, 0.369).rotation.x = 0.225
    box(a, rubber, d * 0.417, 0.477, 0.825, 0.215, 0.125, 0.056, 1)
    box(a, rubber, d * 0.292, 0.395, -0.924, 0.165, 0.058, 0.035, 1)
    line(a, metal, [d * 0.45, 0.28, 0.72], [d * 0.25, 0.66, 0.354], 0.029)
    line(a, alloy, [d * 0.481, 0.318, 0.331], [d * 0.468, 0.312, -0.45], 0.023)
    for (let vent = 0; vent < 4; vent++)
      box(a, metal, d * (0.093 + vent * 0.075), 0.597, 0.657, 0.042, 0.015, 0.163)
  }
  line(a, metal, [0, 0.397, -0.612], [0, 0.738, -0.438], 0.034)
  line(a, alloy, [-0.53, 0.2, -0.596], [0.53, 0.2, -0.596], 0.041)
  line(a, alloy, [-0.53, 0.2, 0.585], [0.53, 0.2, 0.585], 0.041)
  finish(a)
  shade(kart, 0, 0, 0.98, 1.21, 0.068)
  plate(kart, no, 0, 0.469, 0.838, 0.392, 0.207, 0, '#162637', '#fff2d0', 128)
  const wheels: { fork: T.Group; axle: T.Group; steer: boolean }[] = []
  for (const d of [-1, 1])
    for (const front of [true, false]) {
      const fork = group(kart, 0.546 * d, 0.213, front ? -0.596 : 0.585),
        axle = group(fork)
      const width = front ? 0.2 : 0.242,
        side = (width * 0.5 + 0.008) * d
      tube(axle, rubber, 0, 0, 0, 0.216, width).rotation.z = pi / 2
      tube(axle, metal, 0, 0, 0, 0.14, width + 0.009).rotation.z = pi / 2
      ring(axle, alloy, side, 0, 0, 0.133, 0.009).rotation.y = pi / 2
      tube(axle, color, 0, 0, 0, 0.06, width + 0.034).rotation.z = pi / 2
      for (let j = 0; j < 3; j++) box(axle, alloy, side, 0, 0, 0.008, 0.235, 0.023).rotation.x = (j * pi) / 3
      box(axle, enamel, side, 0.174, 0, 0.008, 0.032, 0.022)
      finish(axle)
      wheels.push({ fork, axle, steer: front })
    }
  // The wheel is a separate steering column. In first person the gauntlets
  // turn with the rim, with sleeves tracking the wrists at every steering lock.
  const joint = group(kart, 0, 0.746, -0.449),
    wheel = group(joint),
    rim = group(wheel)
  joint.rotation.x = -0.406
  ring(rim, rubber, 0, 0, 0, 0.184, 0.024)
  box(rim, color, 0, 0.183, 0, 0.023, 0.047, 0.048)
  for (const angle of [pi * 0.43, -pi * 0.43, pi]) {
    const spoke = group(rim)
    spoke.rotation.z = angle
    box(spoke, alloy, 0, 0.109, 0, 0.042, 0.15, 0.022)
    box(spoke, metal, 0, 0.103, 0.014, 0.017, 0.109, 0.01)
  }
  tube(rim, rubber, 0, 0, 0, 0.079, 0.045).rotation.x = pi / 2
  ring(rim, color, 0, 0, 0.025, 0.073, 0.008)
  for (const d of [-1, 1])
    box(rim, d === -1 ? 0xee8b3e : 0x48cfc4, d * 0.122, 0.026, 0.024, 0.016, 0.017, 0.014)
  finish(rim)
  plate(wheel, no, 0, 0, 0.024, 0.096, 0.064, 0, '#171c25', '#fffae5', 96)
  const hands = group(wheel),
    arms = group(kart)
  const sleeves = [-1, 1].map((d) => {
    const glove = group(hands, d * 0.181, 0.019, 0.003)
    box(glove, 0x192330, 0, 0, 0, 0.106, 0.136, 0.112, 1)
    box(glove, enamel, d * 0.009, 0.004, 0.048, 0.087, 0.095, 0.034, 1)
    box(glove, color, d * 0.009, 0.008, 0.067, 0.065, 0.027, 0.008)
    box(glove, color, 0, -0.061, 0.02, 0.116, 0.034, 0.131, 1)
    ball(glove, 0x243447, -d * 0.047, 0.021, 0.029, 0.036, 0.056, 0.035)
    for (const j of [-1, 0, 1]) box(glove, rubber, d * 0.049, j * 0.029, -0.017, 0.022, 0.017, 0.079, 1)
    const sleeve = tube(arms, 0x20283b, 0, 0, 0, 0.058, 1, 0.89)
    return { sleeve, d }
  })
  finish(hands)
  const lamps = new T.MeshBasicMaterial({ color: 0xff462f })
  const flame = group(kart)
  const jet = new T.MeshBasicMaterial({ color: 0x7efbff })
  const jets = new T.Mesh(new T.ConeGeometry(0.059, 1, 9), jet)
  for (const d of [-1, 1]) {
    box(kart, 0xff462f, d * 0.42, 0.478, 0.859, 0.155, 0.06, 0.014).material = lamps
    const nozzle = tube(kart, alloy, d * 0.344, 0.329, 0.808, 0.085, 0.168)
    nozzle.rotation.x = pi / 2
    const cone = jets.clone()
    cone.rotation.x = pi / 2
    cone.position.set(d * 0.344, 0.327, 1.312)
    flame.add(cone)
  }
  const glow = pools(kart, 0x17e6ff, 0.57, [[0, 0.091, 0.713, 0.9, 1.24]])
  const sparks = group(kart)
  for (let j = 0; j < 8; j++)
    box(sparks, 0xffce5e, j % 2 ? 0.55 : -0.55, 0.08, 0.94, 0.022, 0.019, 0.15).material = jet
  return Object.assign(kart, {
    cockpit: { wheels, joint, wheel, hands, sleeves, arms, lamps, flame, glow, sparks, jet, surge: 0 },
  })
}
type RaceKart = ReturnType<typeof kart>
export function animateKart(
  k: RaceKart,
  p: Driver | undefined,
  dt: number,
  elapsed: number,
  first: boolean,
  reduced: boolean,
) {
  const { wheels, wheel, joint, hands, arms, sleeves, flame, glow, sparks, jet, lamps } = k.cockpit
  const c = p?.circuit,
    turn = c?.turn ?? 0,
    speed = p?.speed ?? 0
  const turbo = p && padLeft(p, elapsed) > 0
  const skid = c?.drift ?? 0
  wheel.rotation.z = -turn * 0.88
  for (const { fork, axle, steer } of wheels) {
    if (steer) fork.rotation.y = -turn * 0.435
    if (!reduced) axle.rotation.x -= speed * dt * 0.0046
  }
  hands.visible = arms.visible = first
  if (first)
    for (const { d, sleeve } of sleeves) {
      grip
        .set(d * 0.18, -0.043, 0.041)
        .applyQuaternion(wheel.quaternion)
        .applyQuaternion(joint.quaternion)
        .add(joint.position)
      wrist.set(d * 0.285, 0.423, 0.075)
      sleeve.position.lerpVectors(wrist, grip, 0.5)
      sleeve.scale.y = grip.distanceTo(wrist)
      sleeve.quaternion.setFromUnitVectors(up, grip.sub(wrist).normalize())
    }
  k.cockpit.surge += (Number(!!turbo) - k.cockpit.surge) * (1 - Math.exp(-dt * 0.009))
  const power = k.cockpit.surge
  flame.visible = power > 0.05 && !reduced
  glow.visible = power > 0.1
  glow.scale.setScalar(0.8 + 0.45 * power)
  flame.scale.z = power * (0.99 + 0.13 * Math.sin(elapsed * 0.079))
  flame.position.z = 0.884 * (1 - flame.scale.z)
  sparks.visible = !reduced && skid > 0.18
  jet.color.setHex(c?.source === 'gold' ? 0xffb832 : c?.source === 'pass' ? 0xb0a6ff : turbo ? 0x8efaff : 0xffc238)
  if (sparks.visible)
    sparks.children.forEach((spark, j) => {
      const f = (((elapsed * 0.0047 + j * 0.37) % 1) + 1) % 1
      spark.position.set(
        (j % 2 ? 1 : -1) * (0.56 + f * 0.23),
        0.084 + Math.sin(f * pi) * 0.16,
        0.75 + f * 0.86,
      )
      spark.scale.y = 0.024 * skid
      spark.scale.z = 0.147 * (1 - f)
      spark.rotation.x = (f - 0.5) * 0.9
    })
  lamps.color.setHex(turbo ? 0x71faff : c?.charge === 1 ? 0xffce51 : 0xff462f)
}

export function kartCamera(cam: T.PerspectiveCamera, k: RaceKart, p: Driver, reduced: boolean) {
  if (reduced) return
  cam.rotation.z -= (p.circuit?.turn ?? 0) * clamp(Math.abs(p.speed) / 15, 0, 1) * 0.035
  cam.fov += Math.min(3, Math.abs(p.speed) * 0.16) + k.cockpit.surge * 3.7
  cam.updateProjectionMatrix()
}

const target = new T.Vector3(),
  axis = new T.Vector3(),
  elbow = new T.Vector3(),
  direction = new T.Vector3()
const wristRoll = new T.Quaternion()
const hands = [
  ['L', 1],
  ['R', -1],
] as const

// The driver's torso is rotated 180 degrees from the kart model. Solve
// shoulder and elbow in the shoulder parent's space after posing the spine,
// keeping each avatar's original bone lengths and hand on the rolling rim.
export function kartPose(a: Actor, k: RaceKart, p: Driver, time: number, reduced: boolean, won: boolean) {
  const rig = a.j
  if (!rig.head) return
  const lean = reduced ? 0 : (p.circuit?.turn ?? 0) * clamp(p.speed / 13, 0, 1)
  rig.head.rotation.y -= lean * 0.26
  rig.chest.rotation.z += lean * 0.133
  rig.chest.rotation.x += 0.081
  const wheel = k.cockpit.wheel
  wheel.updateWorldMatrix(true, false)
  for (const [side, d] of hands) {
    const upper = rig['upper_arm' + side],
      fore = rig['forearm' + side],
      hand = rig['hand' + side]
    if (!upper?.parent || !fore || !hand) continue
    if (won && d > 0 && !reduced) {
      const lift = T.MathUtils.smoothstep(time, 0, 620)
      upper.rotation.x += (-0.16 - upper.rotation.x) * lift
      upper.rotation.z += (2.22 - upper.rotation.z) * lift
      fore.rotation.z = (0.671 + 0.16 * Math.sin(time * 0.007)) * lift
      continue
    }
    const l1 = fore.position.length(),
      l2 = hand.position.length()
    if (l1 < 0.001 || l2 < 0.001) continue
    target.set(-d * 0.177, 0.016, 0.042).applyMatrix4(wheel.matrixWorld)
    upper.parent.worldToLocal(target)
    target.sub(upper.position)
    axis.copy(target).normalize()
    const length = clamp(target.length(), Math.abs(l1 - l2) + 0.001, l1 + l2 - 0.003)
    const along = (l1 * l1 - l2 * l2 + length * length) / (2 * length)
    elbow.set(d * 0.59, -1, 0)
    elbow.addScaledVector(axis, -elbow.dot(axis)).normalize()
    elbow.multiplyScalar(Math.sqrt(Math.max(0, l1 * l1 - along * along))).addScaledVector(axis, along)
    target.copy(axis).multiplyScalar(length).sub(elbow)
    upper.quaternion.setFromUnitVectors(direction.copy(fore.position).normalize(), elbow.normalize())
    target.applyQuaternion(wristRoll.copy(upper.quaternion).invert()).normalize()
    fore.quaternion.setFromUnitVectors(direction.copy(hand.position).normalize(), target)
  }
}

export function kartLineup(cam: T.PerspectiveCamera, time: number, reduced: boolean) {
  const f = reduced ? 0 : Math.sin(Math.min(time, 4700) * 0.00066)
  const wide = cam.aspect > 1.92
  cam.position.set(wide ? 55.64 : 56.88, 4.04 + 0.25 * f, -16.21 + 0.45 * f)
  cam.lookAt(47.64, wide ? 3.15 : cam.aspect < 0.86 ? 3.12 : 2.76, -16.04)
  cam.fov = cam.aspect < 0.86 ? 91 : 64
  cam.updateProjectionMatrix()
}
