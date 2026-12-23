import { airport, bank, boardGames, court, gym, hospital, market, place, shops, skate, taxi } from './city.ts'
import { angle, dist, toward, type World } from './sim.ts'

export const photoFee = 8
export const albumRelief = 9
// Drawing a route must never advance the game or affect votes, loot or a raid.
const requests = [
  shops.filter((_, i) => [1, 3, 4].includes(i % 6)),
  [airport, hospital, bank, market, taxi],
  [court, gym, boardGames, skate],
]
export function photoStops(w: World) {
  let n = (w.voiceSeed ?? 0) >>> 0
  return requests.map((stops) => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    return stops[(n >>> 13) % stops.length]
  })
}
export function photoTarget(w: World, i: number) {
  const c = w.city,
    id = c?.photoPins?.[i]
  if (!c || id === undefined || c.personalPins?.[i] !== id || c.album?.[id] !== undefined) return
  return place(id)
}

export function photoFrame(w: World, i: number, yaw: number, pitch: number) {
  const q = photoTarget(w, i),
    p = w.people[i],
    c = w.city
  if (
    !q ||
    !p ||
    !c ||
    w.step !== 'road' ||
    w.raid ||
    w.incident ||
    w.jail ||
    c.guests?.[i] ||
    c.acts?.[i] ||
    p.inside ||
    p.ring ||
    p.phone?.talk ||
    p.phone?.state === 'visit' ||
    p.phone?.state === 'seeking'
  )
    return
  const distance = dist(p, q)
  const turn = angle(toward(p, q) - yaw)
  const tilt = Math.atan2(1.45, distance) - pitch
  const front = (p.z - q.z) * Math.sign(q.road - q.z)
  const hint =
    p.seat >= 0
      ? 'Get out for the photo'
      : distance > 22
        ? 'Get closer to the sign'
        : front < 3.5
          ? 'Walk to the street side'
          : distance < 6
            ? 'Back up a few steps'
            : front < distance * 0.43
              ? 'Move in front of the sign'
              : Math.abs(turn) > 0.19
                ? turn > 0
                  ? 'Turn right'
                  : 'Turn left'
                : Math.abs(tilt) > 0.24
                  ? tilt > 0
                    ? 'Look up'
                    : 'Look down'
                  : ''
  return { id: q.id, distance, turn, tilt, hint, ready: hint === '' && Number.isFinite(tilt + turn) }
}
