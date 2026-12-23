import { phonePaused } from './phone.ts'
export type Challenge = 'vince' | 'swat' | 'wrestle' | 'revive' | 'phantom' | 'talk'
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
  helper?: number
  difficulty: number
  last?: 'hit' | 'miss' | 'retry'
}
export const ringInput = (r: Ring) => (r.kind === 'talk' ? 'say:' : 'ring:') + r.id + ':' + r.turn
export const inArc = (r: Ring, now: number) => Math.abs(now - r.center) <= r.half
export const pointerAngle = (r: Ring, now: number) =>
  r.angle + ((r.turn % 2 ? -1 : 1) * 360 * (now - r.center)) / r.period

export function controlRing(w: import('./sim.ts').World | undefined, i: number) {
  const p = w?.people[i]
  if (!w || !p || p.arrestedAt !== undefined) return
  if (p.ring) return p.ring
  if (phonePaused(w) || w.incident || p.phone?.talk?.paused) return
  return p.phone?.talk?.ring
}
