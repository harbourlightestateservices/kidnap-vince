import type { Input } from '../sim.ts'

export const stageNames = [
  'poker',
  'pottery',
  'brawl',
  'golf',
  'dive',
  'bumper',
  'break',
  'sports',
  'alpine',
  'flight',
  'counter',
  'vault',
  'court',
  'workout',
  'tabletop',
  'skate',
] as const
export type StageName = (typeof stageNames)[number]
export const stageName = (stop: number): StageName =>
  stop === 47
    ? 'flight'
    : stop === 49
      ? 'vault'
      : stop >= 53 && stop <= 59
        ? 'alpine'
        : stop === 51
          ? 'court'
          : stop === 52
            ? 'workout'
            : stop === 62
              ? 'tabletop'
              : stop === 63
                ? 'skate'
                : stop === 61
                  ? 'sports'
                  : [1, 3, 5, 7].includes(stop)
                    ? 'counter'
                    : stop >= 10 && stop <= 15
                      ? stageNames[stop - 10]
                      : 'break'

export interface Entrant {
  i: number
  active: boolean
  bot: boolean
  // 0 is sober and 1 is blackout. Locked players lose control for the duration.
  impairment: number
  locked: boolean
  edge: number // -1 / 0 / 1, a mushroom handicap or bonus on entry
  pad: Input
}
export interface Match {
  stop: number
  /** Time in ms since GO. All simulation, animation and deadlines use this clock.
   * Frozen across a raid. Simulation only runs while elapsed >= 0. */
  elapsed: number
  duration: number
  difficulty: number // 0/1/2
  /** Always six slots in cast order. Anyone captured or sent home becomes inactive. */
  people: Entrant[]
  random: () => number
}
export type Standing = { i: number; score: number; detail: string; perfect?: boolean; goal?: string }
export interface Competition<T> {
  /** Hard cap in ms. Sudden death must guarantee a winner before this. */
  duration: number
  init(m: Match): T
  /** dt in seconds, maximum .08. Return true to end before the cap. */
  tick(data: T, m: Match, dt: number): boolean | void
  /** Discrete commands. Live active, unlocked human players only. */
  act(data: T, m: Match, i: number, command: string): void
  /** Best to worst, one entry per active player. detail is a short result for the podium. */
  rank(data: T, m: Match): Standing[]
  /** Send ONLY a sanitized copy to a viewer. Viewer -1 is a spectator. */
  view?(data: T, viewer: number): T
}
export type Festival<T = unknown> = {
  kind: StageName
  elapsed: number
  duration: number
  data: T
  results?: Standing[]
  edges: number[]
}

export function practice(stop: number, duration: number, seed = 7): Match {
  return {
    stop,
    elapsed: 0,
    duration,
    difficulty: 1,
    people: Array.from({ length: 6 }, (_, i) => ({
      i,
      active: true,
      bot: true,
      impairment: 0,
      locked: false,
      edge: 0,
      pad: { go: 0, steer: 0, yaw: 0, pitch: 0, seq: 1 },
    })),
    random: () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  }
}
