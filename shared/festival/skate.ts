import { gestures, type Stroke } from './flick.ts'
import type { Competition } from './index.ts'
import { entries } from './park-layout.ts'
import { copyRider, startRider, targets, progress, gridScore, pop, placeBoard, type Rider } from './skater.ts'

export type ParkState = { riders: Record<number, Rider>; goal: number }
const skate: Competition<ParkState> = {
  duration: 112000,
  init(m) {
    let lane = 0
    const riders: Record<number, Rider> = {}
    for (const a of m.people)
      if (a.active) {
        const p = (riders[a.i] = startRider())
        placeBoard(p, 0, -999, [0, -0.86, 0.86, -2.23, 2.23, 2.92][lane++])
      }
    return { riders, goal: targets[m.difficulty] ?? 2500 }
  },
  act(d, m, i, command) {
    const a = m.people[i],
      p = d.riders[i],
      now = m.elapsed
    if (!p || !a.active || a.bot || a.locked || now < 0 || now >= m.duration) return
    if (command === 'next' || command === 'retry' || /^spot:(10|[0-9])$/.test(command)) {
      if (now - p.placed < 340) return
      const n =
        command === 'retry'
          ? p.reset
          : command === 'next'
            ? (p.reset + 1) % entries.length
            : Number(command.slice(5))
      placeBoard(p, n, now)
      return
    }
    if (p.stun > now) return
    if (command === 'load' && !p.load) p.load = Math.max(0.001, now)
    if (command === 'relax') {
      p.load = 0
      p.buffer = undefined
    }
    if (command === 'tail') p.tail = true
    if (command === 'flat') p.tail = false
    if (command.startsWith('pop:') || command.startsWith('nose:')) {
      const key = command.slice(command.indexOf(':') + 1) as Stroke
      if (gestures.includes(key)) pop(p, key, command.startsWith('nose:'), now)
    }
  },
  tick(d, m, dt) {
    if (m.elapsed < 0 || dt <= 0 || !Number.isFinite(dt)) return
    const n = Math.ceil(dt * 100),
      step = dt / n
    for (const [k, p] of Object.entries(d.riders)) {
      const i = Number(k),
        a = m.people[i]
      if (!a.active) {
        delete d.riders[i]
        continue
      }
      for (let j = 1; j <= n; j++) progress(p, a, m.elapsed - (n - j) * 1000 * step, step)
    }
    return m.elapsed >= m.duration
  },
  view(d) {
    const riders: Record<number, Rider> = {}
    for (const [key, value] of Object.entries(d.riders)) riders[Number(key)] = copyRider(value)
    return { goal: d.goal, riders }
  },
  rank(d, m) {
    return m.people
      .filter((a) => a.active && d.riders[a.i])
      .map(({ i }) => {
        const p = d.riders[i],
          score = gridScore(p, d.goal)
        return {
          i,
          score,
          perfect: score >= 90,
          goal: 'Score ' + d.goal + ' pts',
          detail: p.points + ' pts · ' + p.best + ' combo',
        }
      })
      .sort(
        (a, b) =>
          d.riders[b.i].points - d.riders[a.i].points || d.riders[b.i].best - d.riders[a.i].best || a.i - b.i,
      )
  },
}
export default skate
