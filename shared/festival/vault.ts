import type { Competition } from './index.ts'

// The wedding band has locked tonight’s tips in a singing safe. Each ring plays
// one of four notes. Hit the lit key when the brass pointer reaches that note.
export const notes = ['C', 'E', 'G', 'B']
export type VaultState = {
  melody: number[]
  crew: { step: number; bad: number; start: number; last: number; key: number; clean: number }[]
}
export function vaultBeat(d: VaultState, i: number, now: number, impairment: number) {
  const a = d.crew[i],
    n = Math.min(7, a.step)
  const key = d.melody[n]
  const team = d.crew.reduce((sum, v, j) => sum + (j !== i && v.step >= n + 1 ? 1 : 0), 0)
  const width = (0.185 - n * 0.008 + Math.min(2, team) * 0.018) * (1 - impairment * 0.32)
  const speed = (0.56 + n * 0.046) * (1 + 0.32 * impairment)
  const t = Math.max(0, now - a.start) * 0.001 * speed
  const wave = t % 2
  const value = wave > 1 ? 2 - wave : wave
  const gap = Math.abs(value - (key * 0.22 + 0.17))
  return { value, key, team, width, gap }
}
export default {
  duration: 32500,
  init(m) {
    return {
      melody: Array.from({ length: 8 }, () => Math.floor(m.random() * 4)),
      crew: m.people.map(() => ({ step: 0, bad: 0, start: 0, last: -500, key: -1, clean: 0 })),
    }
  },
  act(d, m, i, cmd) {
    if (!/^[0-3]$/.test(cmd)) return
    const a = d.crew[i]
    if (a.step >= 8 || a.bad >= 3 || m.elapsed < a.start + 90) return
    const hit = vaultBeat(d, i, m.elapsed, m.people[i].impairment)
    a.key = Number(cmd)
    a.last = m.elapsed
    if (a.key === hit.key && hit.gap < hit.width) {
      a.step++
      if (hit.gap <= hit.width / 2) a.clean++
      a.start = m.elapsed + 490
    } else {
      a.bad++
      a.start = m.elapsed + 840
    }
  },
  tick(d, m) {
    return m.people.every(
      (p) =>
        !p.active || ((d.crew[p.i].bad >= 3 || d.crew[p.i].step >= 8) && m.elapsed - d.crew[p.i].last > 930),
    )
  },
  rank(d, m) {
    return m.people
      .filter((a) => a.active)
      .map(({ i }) => {
        const a = d.crew[i]
        const score = a.step === 8 ? Math.max(60, 92 + a.clean - a.bad * 14) : 6 * a.step
        return {
          i,
          score,
          perfect: score >= 90,
          detail:
            a.step === 8
              ? 'Vault open · ' + a.clean + ' clean'
              : a.bad >= 3
                ? 'Alarm tripped'
                : a.step + ' / 8 locks',
        }
      })
      .sort((a, b) => b.score - a.score || d.crew[a.i].last - d.crew[b.i].last || a.i - b.i)
  },
} satisfies Competition<VaultState>
