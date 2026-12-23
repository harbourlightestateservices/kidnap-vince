import { place, type City } from './city.ts'
import { names, type RoomState } from './data.ts'

// A player may have returned from jail, swapped into a spare seat or sat out
// a round. Keep the exact placing at prize time, including tie breaks.
export function recapPlaces(c: City, id: number): string[] {
  const order = c.placings?.[id]
  if (
    !Array.isArray(order) ||
    !c.done.includes(id) ||
    order.length > names.length ||
    !order.every((i) => Number.isInteger(i) && !!names[i]) ||
    new Set(order).size !== order.length
  )
    return []
  return order.map((i) => names[i])
}
export function ordinal(rank: number) {
  return rank + (['', 'st', 'nd', 'rd'][rank] ?? 'th')
}
export function eventRecap(c: City, id: number, i: number) {
  const order = recapPlaces(c, id)
  const rank = order.indexOf(names[i]) + 1
  const entries = order.slice(0, 3).map((name, j) => j + 1 + ' ' + name)
  if (rank > 3) entries.push('You ' + ordinal(rank))
  return entries.join('   ·   ')
}
export function makeReport(s: RoomState, me: string) {
  const c = s.world?.city
  const passed = s.players.filter((p) => p.passed).length
  const outcome = s.group
    ? 'Party passed!'
    : !passed
      ? 'Nobody made it home'
      : s.players.find((a) => a.id === 'Vince')?.passed
        ? 'Vince made it alone'
        : 'The morning report'
  const events =
    c?.done.map((id) => {
      const order = recapPlaces(c, id)
      return { id, label: place(id).game, winner: order[0] ?? '', rank: order.indexOf(me) + 1, order }
    }) ?? []
  const rows = s.players
    .slice()
    .sort((a, b) => b.total - a.total)
    .map((p) => ({
      id: p.id,
      points: p.total,
      rank: 1 + s.players.filter((a) => a.total > p.total).length,
      result: p.passed
        ? 'Made it home'
        : p.sentHome
          ? p.caught || 'Sent home'
          : p.caught
            ? p.caught==='Bedroom' && p.last && p.last!=='Caught' ? p.last : 'Caught · ' + p.caught
            : 'Out',
      home: p.passed,
      wins: events.filter((e) => e.winner === p.id).length,
      cash: (p.cash ?? 0) + (p.savings ?? 0),
    }))
  const target = c?.target ?? s.night ?? (s.full ? 5 : 1)
  const count = c?.done.length ?? Math.max(0, ...s.players.map((p) => p.history.length))
  return { passed, outcome, events, rows, target, count, raids: s.interrupts }
}
export type Report = ReturnType<typeof makeReport>
