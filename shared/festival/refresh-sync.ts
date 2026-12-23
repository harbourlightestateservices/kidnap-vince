import type { Match } from './index.ts'

// Only guests at this table can help. One clock stamp per successful task
// also lets two players finish neighbouring actions between snapshots.
export type RefreshSync = Record<number, number[]>
export const syncGoal = 3
export const syncRelief = 2
export const syncWindow = 800

export function startSync(m: Match, tasks: number): RefreshSync | undefined {
  const crew = m.people.filter((p) => p.active && !p.bot)
  if (crew.length > 1) return Object.fromEntries(crew.map((p) => [p.i, Array(tasks).fill(-1)]))
}

export function markSync(sync: RefreshSync | undefined, i: number, task: number, t: number) {
  const row = sync?.[i]
  if (row?.[task] === -1 && t >= 0) row[task] = Math.round(t)
}

export function bestSync(sync: RefreshSync | undefined, i: number, members: number[]) {
  let other = -1,
    hits = 0
  const row = sync?.[i]
  if (row)
    for (const j of members) {
      const partner = sync?.[j]
      if (!partner || i === j) continue
      let paired = 0
      for (let n = 0; n < row.length; ++n) {
        if (row[n] >= 0 && partner[n] >= 0 && Math.abs(row[n] - partner[n]) <= syncWindow) paired++
      }
      if (paired > hits || other === -1) {
        other = j
        hits = paired
      }
    }
  return { other, hits }
}
