import type { City } from './city.ts'
import type { World } from './sim.ts'

// Time is the room's elapsed play time. Store only the last whole second
// so maps, reduced-motion clients, saves and the simulation share a front.
export type StreetClock = {
  start: number
  seconds: number
  leg: number
  changed: number
  season: number
  offset: number
}

export function advanceClock(w: World, now: number, season: number) {
  const c = w.city!
  const clock = (c.clock ??= {
    start: now, seconds: 0, leg: c.done.length, changed: 0, season,
    offset: (w.voiceSeed ?? 0) % 164,
  })
  clock.seconds = Math.max(0, Math.floor((now - clock.start) / 1000))
  if (clock.leg !== c.done.length) {
    clock.changed = clock.seconds
    clock.leg = c.done.length
  }
}

// Exploring a district nudges the sun along. Reaching the next competition
// always advances the hour and the last one still brings nightfall.
export function dayProgress(c: City) {
  const time = c.clock
  const visit = time && time.leg === c.done.length ? time.seconds - time.changed : 0
  const elapsed = 0.84 * (1 - Math.exp(-Math.max(0, visit) / 178))
  return Math.min(1, (c.done.length + elapsed) / c.target)
}

const ease = (x: number) => {
  const u = Math.max(0, Math.min(1, x))
  return u * u * (3 - 2 * u)
}
export function weatherFront(time?: StreetClock, paving = false) {
  if (!time) return 0
  const phase = (time.seconds + time.offset) % 164
  return ease((phase - 21) / 25) * (1 - ease(paving ? (phase - 78) / 61 : (phase - 68) / 27))
}

const conditions = [
  ['Clear', 'Sea mist'],
  ['Crisp', 'High winds'],
  ['Flurries', 'Snow squall'],
  ['Blossoms', 'Showers'],
]
export function forecast(c: City) {
  const hour = Math.round(14 * 60 + 9 * 60 * dayProgress(c))
  const time = (Math.floor(hour / 60) % 12 || 12) + ':' + String(hour % 60).padStart(2, '0') + ' pm'
  const sky = conditions[c.clock?.season ?? 0]?.[Number(weatherFront(c.clock) >= 0.45)]
  return time + ' · ' + sky
}

export type Shelter = 'umbrella' | 'shiver' | 'brim' | 'mist'
// People respond at slightly different points in the front. A shift in
// weather never starts or ends a conversation, nor pauses a walking route.
export function shelter(time: StreetClock | undefined, id: number): Shelter | undefined {
  if (!time || weatherFront(time) < 0.4 + Math.abs(id % 7) * 0.063) return
  if (time.season === 3) return id % 3 === 0 ? 'brim' : 'umbrella'
  if (time.season === 2) return 'shiver'
  if (id % 3) return time.season === 1 ? 'brim' : 'mist'
}
