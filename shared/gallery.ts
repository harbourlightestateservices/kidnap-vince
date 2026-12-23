import { active, type RoomState } from './data.ts'

export const cheerGap = 14000,
  cheerDuration = 3000
export type Cheer = { from: number; to: number; at: number }
export function mayCheer(s: RoomState, actor: number, target: number) {
  return (
    s.phase === 'WORLD' &&
    !!s.world &&
    !s.practicing &&
    !s.lesson &&
    (actor < 0 ? !s.solo && !s.listed : !!s.players[actor] && !active(s.players[actor])) &&
    !!s.players[target] &&
    active(s.players[target])
  )
}
export function eligibleViews(s: RoomState) {
  const w = s.world,
    ev = w?.festival
  const live = s.players.flatMap((a, i) => (active(a) ? [i] : []))
  const focus = live.filter((i) => {
    if (w?.jail?.members) return w.jail.members.includes(i)
    if (w?.raid) return true
    if (ev?.kind === 'bumper') return !!(ev.data as { cars: { hp: number }[] }).cars?.[i]?.hp
    if (ev?.kind === 'dive') return !(ev.data as { crew: { out: boolean }[] }).crew?.[i]?.out
    return true
  })
  return focus.length ? focus : live
}
export function followed(s: RoomState, me: number, watch: number) {
  if (s.players[me] && active(s.players[me])) return me
  const seats = eligibleViews(s)
  if (seats.includes(watch)) return watch
  const leader = s.world?.jail?.leader ?? -1
  return seats.includes(leader) ? leader : (seats[0] ?? 0)
}
