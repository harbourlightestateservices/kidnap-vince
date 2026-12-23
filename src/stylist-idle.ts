import type { Actor } from './actors'
import type { ActionMotion } from './stylist-action'
import { envelope } from './street-action'

const { sin } = Math

// A short gesture follows a quiet beat. Interrupting it releases the arm
// before the next interaction takes the hand. Keep this off pose previews,
// portraits, podiums and every reduced-motion frame.
export class StreetIdle {
  private clock = 0
  private amount = 0
  advance(i: number, free: boolean, dt: number, reset: boolean) {
    if (reset) {
      this.clock = 0
      this.amount = 0
    } else if (free) {
      this.clock += dt
      const t = this.clock % (9.31 + 0.41 * i) - 2.59 - 0.64 * i
      this.amount = envelope(t, 0, 0.504, 1.271, 1.996)
    } else {
      this.clock = 0
      this.amount *= Math.exp(-21 * dt)
    }
    if (this.amount < 0.003) this.amount = 0
    return this.amount
  }

  gesture(actor: Actor, motion: ActionMotion, index: number, time: number) {
    const b = actor.j, w = this.amount, side = index % 2 ? -1 : 1
    const fidget = sin(8.84 * this.clock)
    const tilt = sin(3 * this.clock + index)
    const h = b.pelvis.position.y + 0.492
    const face = actor.expression
    actor.model.position.x += 0.037 * side * w
    actor.model.position.y -= 0.013 * w
    b.spine01.rotation.z += side * 0.052 * w
    b.chest.rotation.z -= 0.095 * side * w
    b.head.rotation.z += w * (0.061 * side + 0.061 * tilt)
    if (face) face.x += 0.0023 * sin(time * 2.65 + index) * w
    switch (actor.name) {
      case 'Brandon': // Tug the opposite cuff.
        b.head.rotation.x += 0.314 * w
        motion.reach('L', 0.112, h - 0.239, 0.296, w, -1.601, -1.15)
        motion.reach('R', 0.026 + 0.032 * fidget, h - 0.221, 0.332, w, -1.413, 1.216)
        break
      case 'Dominic': // Shade the eyes and glance down the street.
        b.head.rotation.y += w * (0.361 + 0.123 * tilt)
        b.chest.rotation.y += 0.114 * w
        motion.reach('R', -0.199, h - 0.379, 0.138, w, -0.596, 0.77)
        motion.reach('L', 0.158, h + 0.214 + 0.025 * tilt, 0.182, w, -2.83, -0.806)
        break
      case 'Brody': // Roll the shoulders, then work the knuckles.
        b.head.rotation.x += 0.128 * w
        b.chest.rotation.x -= w * (0.091 + 0.054 * tilt)
        motion.reach('L', 0.087, h - 0.088 + 0.024 * fidget, 0.389, w, -1.745, -1.279)
        motion.reach('R', -0.091, h - 0.067 + 0.024 * fidget, 0.347, w, -1.945, 0.989)
        if (face) face.z = face.w = w * 0.757
        break
      case 'Cameron': // Push the frames up at the bridge.
        b.head.rotation.x += 0.166 * w
        b.head.rotation.y *= 1 - w
        motion.reach('R', -0.098, h + 0.169 + 0.029 * tilt, 0.185, w, -2.62, 0.44)
        if (face) face.w = w * 0.278
        break
      case 'Grant': // Loosen the collar.
        b.head.rotation.z += 0.128 * w
        b.head.rotation.x -= 0.094 * w
        motion.reach('L', 0.046 + 0.029 * fidget, h - 0.056, 0.196, w, -2.401, -0.675)
        if (face) face.z = w * 0.557
        break
      case 'Vince': // Check over a shoulder while rubbing the back of the neck.
        b.chest.rotation.y += 0.204 * w
        b.head.rotation.y += w * (0.433 + 0.117 * tilt)
        b.head.rotation.x += 0.151 * w
        motion.reach('R', -0.148, h + 0.081 + 0.027 * fidget, -0.175, w, -2.731, 0.579)
    }
  }
}
