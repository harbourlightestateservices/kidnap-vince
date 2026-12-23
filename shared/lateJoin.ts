import { active, type RoomState } from './data.ts'

// Everyone uses the same list. An NPC keeps his current ride, wallet,
// kit and progress. Never expose a reserved seat as an NPC to a guest.
export function openCrew(s: RoomState) {
  return s.players.filter((p) => active(p) && !p.nick && !p.online)
}
export function betweenEvents(s: RoomState) {
  const w = s.world
  return !!(
    s.phase === 'WORLD' &&
    !s.solo &&
    !s.roomLocked &&
    s.host &&
    w?.city &&
    ['road', 'return', 'hunt', 'meet'].includes(w.step) &&
    !w.incident &&
    !w.raid &&
    !w.jail &&
    !w.festival &&
    !w.chase &&
    !w.city.gather
  )
}
