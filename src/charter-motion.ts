import type { PerspectiveCamera } from 'three'
import { sailingMs, voyage } from '../shared/activities'
import { clamp, pi, stopX, type World } from '../shared/sim'
import { weatherFront } from '../shared/weather'

const ease = (n: number) => {
  const t = clamp(n, 0, 1)
  return t * t * (3 - 2 * t)
}

// One moving plane for hull, cleats, crew and the first-person eye. The
// charter turns in clear water, outside the two rows of channel buoys.
export function deckFrame(w: World, now: number, reduced: boolean) {
  const trip = voyage(w, now)
  const time = w.goal ? (now - w.goal) / 1000 : 0
  const weather = weatherFront(w.city?.clock)
  const returning = trip.returning ? clamp(1 - (w.limit - now) / sailingMs, 0, 1) : 0
  const turn = reduced ? 0 : ease(returning * 4) - ease((returning - 0.75) * 4)
  const yaw = pi * turn
  const swell = reduced ? 0 : 1 + weather * 0.84
  const y = 0.765 + swell * (0.035 * Math.sin(time * 2) + 0.023 * Math.cos(time * 3.35)) + 0.066 * trip.wake
  const pitch = swell * (0.01 * Math.sin(time * 1.66) - 0.026 * trip.wake)
  const roll = swell * (0.014 * Math.cos(time * 1.43) - 0.047 * Math.sin(yaw * 2))
  const cinematic = !reduced && !w.raid && !!w.goal && w.step === 'activity' && (trip.returning || time < 6.22)
  return { ...trip, time, now, yaw, y, pitch, roll, weather, reduced, cinematic, home: returning }
}

type DeckFrame = ReturnType<typeof deckFrame>

// A later check-in cannot overtake a crewmate in the narrow passage.
// Break simultaneous arrivals in favour of the two centre stations.
function boardDistance(w: World, i: number, now: number) {
  const file = (i < 3 ? [2, 1, 0] : [3, 4, 5])
    .map(j => w.people[j])
    .filter(p => p?.inside && !p.tries && p.firedAt !== undefined)
    .sort((a, b) => a.firedAt! - b.firedAt!)
  let distance = Infinity
  for (const p of file) {
    distance = Math.min(distance - 0.92, (now - p.firedAt!) * 0.00227 + 1.84)
    if (p === w.people[i]) break
  }
  return Math.max(0, distance)
}

// Two files come through the transom gate, pass either side of the cabin,
// then peel off into the six rail positions. Keep the authoritative seat
// untouched so boarding a jet ski can interrupt any part of this animation.
export function stepAboard(w: World, i: number, deck: DeckFrame) {
  const p = w.people[i], centre = stopX(w.trip)
  const seat = p.x - centre
  const side = Math.sign(seat)
  let x = seat, z = 0, speed = 0, yaw = p.yaw
  if (!deck.reduced && !p.tries && !w.raid && p.firedAt !== undefined && deck.now - p.firedAt < 5000) {
    const progress = boardDistance(w, i, deck.now)
    const turns = [[0.34, -7.49], [2.18, -6.21], [2.18, -1.34], [Math.abs(seat), 0]]
    let walked = 0
    for (let j = 1; j < turns.length; j++) {
      const [a, b] = turns[j - 1]
      const dx = turns[j][0] - a, dz = turns[j][1] - b
      const length = Math.hypot(dx, dz)
      if (progress < walked + length) {
        const t = (progress - walked) / length
        x = side * (a + dx * t)
        z = b + dz * t
        yaw = Math.atan2(side * dx, -dz)
        speed = 2.27
        break
      }
      walked += length
    }
  }
  // Pair off while under way, then settle at the rail before rods come out.
  if (!speed && deck.cinematic) {
    const moving = deck.returning ? deck.wake : ease((deck.time - 4) / 0.61) * (1 - ease((deck.time - 5.49) / 0.73))
    const turn = moving * (i % 2 ? -1 : 1)
    z = turn * 0.242
    yaw += turn * (0.436 + 0.157 * Math.sin(deck.time * 1.3 + i * 1.681))
  }
  // Apply the same YXZ rotation used by the hull, in local deck space.
  const u = x * Math.cos(deck.roll)
  const h = x * Math.sin(deck.roll)
  const v = h * Math.sin(deck.pitch) + z * Math.cos(deck.pitch)
  return {
    x: centre + u * Math.cos(deck.yaw) + v * Math.sin(deck.yaw),
    y: deck.y + h * Math.cos(deck.pitch) - z * Math.sin(deck.pitch),
    z: deck.z + v * Math.cos(deck.yaw) - u * Math.sin(deck.yaw),
    yaw: yaw - deck.yaw,
    speed,
  }
}

// The opening shot travels from the boarding gate to the bow. Cut directly
// to the angler's eye before casting, avoiding a sweep through the cabin.
export function voyageShot(cam: PerspectiveCamera, centre: number, deck: DeckFrame) {
  const t = ease(deck.time / 6.22)
  const yaw = deck.returning ? 1.54 - 0.97 * deck.home : 2.78 - 2.05 * t
  const cx = centre - 1.84 * Math.sin(deck.yaw)
  const cz = deck.z - 1.84 * Math.cos(deck.yaw)
  cam.fov = cam.aspect < 0.84 ? 69 : 47
  const r = Math.max(15.9, 6.65 / (cam.aspect * Math.tan(cam.fov * pi / 360)))
  const y = deck.returning ? 6.6 : 7.36 - 1.05 * t
  cam.position.set(cx + r * Math.sin(yaw), y, cz + r * Math.cos(yaw))
  cam.rotation.set(-Math.atan2(y - deck.y - 0.37, r), yaw, 0, 'YXZ')
  cam.updateProjectionMatrix()
}
