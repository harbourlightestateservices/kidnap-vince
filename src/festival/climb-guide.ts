import { MathUtils } from 'three'
import {
  braceTime,
  braceRecovery,
  climbingRoute,
  goals,
  goldHeight,
  rating,
  reachTime,
  shakeTime,
  summit,
  type Climber,
  type SportsState,
} from '../../shared/festival/sports-rules'

export const rise = 0.366
export function climbSeat(d: SportsState, me: number, follow = -1) {
  const active = (i: number) => i >= 0 && i < d.players.length && (d.mask & (1 << i)) !== 0
  if (active(me)) return me
  if (active(follow)) return follow
  return Math.max(
    0,
    d.players.findIndex((_, i) => active(i)),
  )
}
export function climbGuide(p: Climber) {
  const clear = goals[p.game]
  const goal = p.height < clear ? clear : p.height < goldHeight ? goldHeight : summit
  const label =
    p.height >= summit
      ? '24 M  ·  ' + rating(p) + ' PTS'
      : p.height / 2 +
        ' / ' +
        goal / 2 +
        ' M' +
        (goal === goldHeight ? ' GOLD' : goal === summit ? ' TOP' : '')
  return { goal, label }
}
export function climbActionAt(p: Climber) {
  if (p.feedback === 'shake') return p.wait - shakeTime
  if (p.fall === 'caught') return p.wait - braceRecovery
  return Math.max(p.held, p.miss)
}
export function motionAge(p: Climber, t: number) {
  // Reuse the same animation at either tempo. An intervening slip must
  // never rewind the last pull or move the camera back down the wall.
  if (p.miss >= p.held || p.feedback === 'shake') return Math.max(reachTime, t - p.held)
  return ((t - p.held) * reachTime) / Math.max(1, p.wait - p.held)
}
export function climbContact(p: Climber, arm: number, age: number) {
  const reaching = p.hand === arm
  // Let the leading palm close before moving the supporting hand. The
  // bolts never interpolate with the wrist, even on an alternating reach.
  const u = reaching ? MathUtils.smoothstep(age, 0, 324) : MathUtils.smoothstep(age, 357, 805)
  const from = p.from * rise - ((p.prevHand ?? p.hand) === arm ? 0 : 0.104)
  const to = p.height * rise - (reaching ? 0 : 0.104)
  return { u, y: MathUtils.lerp(from, to, u), anchor: u < 0.5 ? from : to, arc: Math.sin(u * Math.PI) }
}

// Resolve every contact against the round clock so a frozen round, a
// spectator joining mid-pull and a low frame rate all see the same hold.
export function climbPose(p: Climber, seed: number, t: number, reduced = false) {
  const { smoothstep: ease, lerp } = MathUtils
  const age = motionAge(p, t)
  const rest = p.feedback === 'shake'
  const failed = !rest && p.miss > p.held
  const slide = t - p.miss
  const dropped = p.fall === 'dropped'
  const fall = dropped ? ease(slide - braceTime, 0, 560) : 0
  const restAge = t - (p.wait - shakeTime)
  const shake = rest ? ease(restAge, 0, 315) * (1 - ease(restAge, 818, shakeTime)) : 0
  const sag = failed ? ease(slide, 0, 410) * ease(p.wait - t, 0, 510) : 0
  // Drive from the feet on a double before pulling up over the new lip.
  const push = p.height - p.from === 2 ? 0.36 : 0.1
  const pull = push * ease(age, 18, 312) + (1 - push) * ease(age, 282, 865)
  const lift = dropped ? fall : pull
  const sway = reduced ? 0 : (p.column - 1) * (0.022 * Math.sin(pull * Math.PI) + 0.013 * shake)
  const body = lerp(p.from, p.height, lift) * rise - (reduced ? 0 : 0.138 * sag + 0.047 * shake)
  const row = failed ? climbingRoute(seed, p.from) : undefined
  const missed = row ? (p.feedback === 'loose' ? 3 - row.steady - row.fast : row.fast) : -1
  const slippingHand = missed === 1 ? 1 - p.hand : Number(missed === 2)
  const rope = p.fall ? ease(slide, 0, 200) * ease(p.wait - t, 0, 180) : 0
  const catchAge = t - (p.wait - braceRecovery)
  const tug = p.fall === 'caught' ? ease(catchAge, 0, 185) * ease(p.wait - t, 0, 240) : 0
  const hands = [0, 1].map((arm) => {
    const lead = p.hand === arm
    const col = arm ? p.right : p.left
    const { u, y, anchor, arc } = climbContact(p, arm, age)
    const slip = failed && slippingHand === arm ? ease(slide, 0, 180) * (1 - ease(slide, 210, 670)) : 0
    const loose = lead ? 0 : shake
    const down = dropped ? ease(slide - braceTime - (lead ? 0 : 88), 0, 485) : 1
    const descent = dropped ? (p.from - p.height) * rise : 0
    const grab = arm === slippingHand ? tug : 0
    const open = Math.max(arc, loose, slip * (1 - grab), Math.sin(down * Math.PI), Math.sin(grab * Math.PI))
    const lane = lerp(lead ? lerp(p.above, col, u) : col, missed, slip * 0.73)
    const liftY = y + (1 - down) * descent + 0.19 * slip - 0.115 * loose
    return {
      lane: lerp(lane, arm ? 1.8 : 0.2, grab),
      bolt: lead && u < 0.5 ? p.above : col,
      y: lerp(liftY, body + 0.138, grab),
      anchor: anchor + (down < 0.5 ? descent : 0),
      open,
      loose,
      grab,
    }
  })
  return { age, body, sway, hands, shake, rope, slippingHand }
}
