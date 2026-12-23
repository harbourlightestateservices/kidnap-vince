import { MathUtils } from 'three'
import {
  goals,
  goldHeight,
  rating,
  reachTime,
  summit,
  type Climber,
} from '../../shared/festival/sports-rules'

export const rise = 0.366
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
export function motionAge(p: Climber, t: number) {
  // Reuse the same animation at either tempo. An intervening slip must
  // never rewind the last pull or move the camera back down the wall.
  if (p.miss >= p.held) return Math.max(reachTime, t - p.held)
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
