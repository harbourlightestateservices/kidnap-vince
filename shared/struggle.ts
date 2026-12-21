export type Challenge = 'vince' | 'swat' | 'wrestle' | 'revive' | 'phantom'
export interface Ring {
  id: number
  kind: Challenge
  turn: number
  hits: number
  misses: number
  need: number
  start: number
  center: number
  half: number
  period: number
  angle: number
  helpers: number
  difficulty: number
  last?: 'hit' | 'miss'
}
export const ringInput = (r: Ring) => 'ring:' + r.id + ':' + r.turn
export const inArc = (r: Ring, now: number) => Math.abs(now - r.center) <= r.half
export const pointerAngle = (r: Ring, now: number) =>
  r.angle + ((r.turn % 2 ? -1 : 1) * 360 * (now - r.center)) / r.period
