import { moves } from '../../shared/festival/flick'
import { cap, curve } from '../../shared/festival/park-layout'
import { holdPower, pushPhase, trickLength, truckPitch, type Rider } from '../../shared/festival/skater'

const { min, max, sin, PI, sign } = Math

// The tail snaps first, then the boot flicks the rail. A second tap
// changes the remaining rotation without changing the current angle or
// angular velocity. The cubic ends at rest, just before the catch.
function turnProgress(p: Rider, t: number) {
  const age = t - p.began
  const total = trickLength(p) - 110
  if (!p.doubleAt) return curve((age - 46) / total)
  const single = moves[p.move === 'double' ? 'kick' : 'heel'].ms - 110
  const at = max(46, p.doubleAt - p.began)
  const u = cap((min(age, at) - 46) / single)
  const left = total + 46 - at
  const v = cap((age - at) / left)
  const first = curve(u) * 0.5
  const speed = (3 * u * (1 - u)) / single
  return first + (1 - first) * curve(v) + speed * left * v * (1 - v) ** 2
}

export function skateMotion(p: Rider, t: number) {
  const trick = moves[p.move]
  const age = t - p.takeoff
  const active = p.air && p.began >= 0
  const elapsed = active ? t - p.began : 0
  const lift = active ? curve(elapsed / 115) * curve((trickLength(p) - elapsed - 24) / 126) : 0
  const turn = active ? turnProgress(p, t) : 0
  const roll = 2 * PI * trick.roll * turn
  const spin = PI * trick.spin * turn
  // A delayed flick moves the feet but never pops the tail a second time.
  const snap = active ? curve(age / 89) * curve((226 - age) / 137) : 0
  const before = p.air ? p.power * (1 - curve(age / 107)) : holdPower(p, t)
  const grab =
    p.air && p.grab ? curve((t - p.catchAt) / 169) * (p.released ? 1 - curve((t - p.released) / 118) : 1) : 0
  const u = pushPhase(p, t)
  const push = p.air || p.grind >= 0 || p.manual ? 0 : curve(u / 0.18) * curve((0.89 - u) / 0.39)
  const landing = cap((t - p.land) / 373)
  const impact = sin(PI * Math.sqrt(landing)) * (1 - landing) * (0.53 + 0.59 * p.impact)
  const pump = sin(PI * cap((t - p.pumpAt) / 276))
  const slide = p.grind >= 0 || p.manual ? curve((t - p.railAt) / 115) : 0
  const tip = truckPitch(p, t)
  const stance = (p.stance < 0 ? PI : 0) - p.spin + p.skid + p.slide * slide + p.exit * (1 - slide)
  const pitch = (p.nose ? -0.31 : 0.31) * snap + (p.grab === 'Nosegrab' ? -0.21 : 0.15) * grab
  const twist = (sign(trick.spin) * 0.38 + sign(trick.roll) * 0.18) * lift + 0.37 * p.skid

  function foot(side: number) {
    const front = side === p.stance
    const flick = front !== p.nose
    const reach = flick ? sign(trick.roll) * 0.184 : sign(trick.spin) * 0.116
    const height = (trick.roll ? (flick ? 0.243 : 0.185) : trick.spin ? 0.135 : 0.012) * lift
    let x = reach * lift
    let y = 0.026 + height
    let z = -side * (0.242 + (flick ? 0.089 : 0.031) * lift)
    let yaw = PI / 2 + side * (front ? 0.426 : 0.162)
    const toe = lift * (flick ? -0.18 : 0.103)
    if (front) yaw += side * 0.704 * push
    else {
      const plant = cap((u - 0.18) / 0.32)
      const travel = (plant - 0.36) * cap(p.speed * 0.176, 0.38, 0.91)
      x += 0.265 * push
      y += 0.196 * sin(PI * push) - 0.137 * push
      z += (p.stance * travel - z) * push
      yaw += ((p.stance > 0 ? PI : 0) - yaw) * push
    }
    return { x, y, z, yaw, toe }
  }
  return {
    spin,
    roll,
    lift,
    snap,
    before,
    grab,
    push,
    impact,
    pump,
    slide,
    tip,
    stance,
    pitch,
    twist,
    left: foot(1),
    right: foot(-1),
  }
}
