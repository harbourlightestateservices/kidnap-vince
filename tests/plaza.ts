import type { Street } from '../server/street'
// Isolated mechanics tests start at the plaza. Route tests drive there using public inputs.
export function atPlaza(t: Street) {
  const w = t.w,
    h = w.hunt!
  w.starts = h.bays.map((v) => ({ ...v }))
  w.fleet!.forEach((v, k) => Object.assign(v, h.bays[k]))
  w.people.forEach((p) => {
    p.seat = -1
  })
  delete w.hunt
  t.step('meet', 65000)
  t.party.begin()
  t.s.sus = 0
}
