import type { Competition } from './index.ts'

export const counterHelp = [
  ['Brew five coffees', 'Hold pour, then release as the coffee reaches the stripe. It keeps dripping.'],
  ['Golden fries', 'Lift the basket as the fries turn golden. The fryer gets faster each batch.'],
  ['Build a sundae', 'Drop the moving scoop over the cone. Keep your stack balanced.'],
  ['Box the orders', 'Match the pastry on the tray to the ticket. A wrong box costs the order.'],
] as const
export const pastry = ['Ring', 'Roll', 'Tart']
export type Order = {
  n: number
  hits: number
  perfect: number
  last: number
  pour: boolean
  level: number
  stamp: number
  next: number
  result: number
  stack: number[]
}
export type CounterState = { mode: number; targets: number[]; crew: Order[] }
export const orders = 5
const speed = [0.38, 0.53, 0.84, 0.62, 0.45]
export function batch(d: CounterState, i: number, elapsed: number, impairment: number) {
  const a = d.crew[i],
    n = Math.min(orders - 1, a.n),
    target = d.targets[n]
  const t = Math.max(0, elapsed - a.stamp) / 1000
  const speedUp = 1 + impairment * 0.3
  const level =
    d.mode === 2
      ? 0.5 + 0.47 * Math.sin(t * (2.05 + n * 0.28) * speedUp + target * 5)
      : d.mode === 1
        ? Math.min(1, t * (0.19 + n * 0.029) * speedUp)
        : a.level
  const mark = d.mode === 2 ? (a.stack.at(-1) ?? 0.5) : d.mode === 1 ? 0.72 : target
  const tolerance = (d.mode === 2 ? 0.19 : d.mode === 1 ? 0.13 : 0.125) * (1 - impairment * 0.3 - n * 0.042)
  return { level, mark, tolerance, recipe: Math.min(2, Math.floor((target - 0.36) * 7)), t }
}
function closeOrder(a: Order, score: number, now: number, level: number) {
  if (score > 0) a.hits++
  if (score === 2) a.perfect++
  a.result = score
  a.last = now
  a.n++
  a.pour = false
  a.next = now + 790
  a.stamp = a.next
  a.level = 0
  if (score > 0) a.stack.push(level)
}
export default {
  duration: 28000,
  init(m) {
    return {
      mode: (m.stop - 1) / 2,
      targets: Array.from({ length: orders }, () => 0.36 + m.random() * 0.42),
      crew: m.people.map(() => ({
        n: 0,
        hits: 0,
        perfect: 0,
        last: -1000,
        pour: false,
        level: 0,
        stamp: 0,
        next: 0,
        result: 0,
        stack: [],
      })),
    }
  },
  act(d, m, i, cmd) {
    const a = d.crew[i],
      time = m.elapsed
    if (time < a.next || a.n >= orders) return
    const { mark, tolerance, recipe, t, level } = batch(d, i, time, m.people[i].impairment)
    if (d.mode === 0) {
      if (cmd === 'pour') {
        a.pour = true
        return
      }
      if (cmd !== 'stop' || !a.pour) return
    } else if (d.mode === 3) {
      if (!/^[0-2]$/.test(cmd)) return
      closeOrder(a, Number(cmd) === recipe ? (t < 1.55 ? 2 : 1) : 0, time, recipe)
      return
    } else if (cmd !== 'take') return
    const gap = Math.abs(level + (d.mode === 0 ? 0.042 : 0) - mark)
    closeOrder(a, gap <= tolerance * 0.43 ? 2 : gap <= tolerance ? 1 : 0, time, level)
  },
  tick(d, m, dt) {
    let done = true
    for (const p of m.people) {
      const a = d.crew[p.i]
      if (!p.active || (a.n >= orders && a.next <= m.elapsed)) continue
      done = false
      if (a.next > m.elapsed) continue
      const b = batch(d, p.i, m.elapsed, p.impairment)
      if (p.bot && !p.locked) {
        if (d.mode === 0) this.act(d, m, p.i, a.level < b.mark - 0.06 ? 'pour' : 'stop')
        else if ((d.mode === 1 && b.level >= 0.7) || (d.mode === 2 && Math.abs(b.level - b.mark) < 0.12))
          this.act(d, m, p.i, 'take')
        else if (d.mode === 3 && b.t >= 1.1) this.act(d, m, p.i, String(b.recipe))
      }
      if (d.mode === 0 && a.pour) a.level += dt * speed[Math.min(4, a.n)] * (1 + 0.36 * p.impairment)
      if (m.elapsed - a.stamp > 5100 || a.level > 1 || (d.mode === 1 && b.level === 1))
        closeOrder(a, 0, m.elapsed, 0)
    }
    return done
  },
  rank(d, m) {
    return m.people
      .filter((p) => p.active)
      .map(({ i }) => {
        const a = d.crew[i]
        return {
          i,
          score: a.hits * 20,
          perfect: a.hits === orders,
          detail: a.hits + ' / 5 served · ' + a.perfect + ' bullseyes',
        }
      })
      .sort(
        (a, b) =>
          b.score - a.score ||
          d.crew[b.i].perfect - d.crew[a.i].perfect ||
          d.crew[a.i].last - d.crew[b.i].last ||
          a.i - b.i,
      )
  },
} satisfies Competition<CounterState>
