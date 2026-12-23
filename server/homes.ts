import type { Outing } from './outing.ts'
import type { Bedroom, Chore, Hazard } from '../shared/bedrooms.ts'
import { archZ, doorZ, frontZ, homePoint, homes } from '../shared/homes.ts'
import { intox } from '../shared/buzz.ts'
import { wifeOf } from '../shared/phone.ts'
import { clamp, toward } from '../shared/sim.ts'

export function dropOff(o: Outing, i: number, card: number): Bedroom {
  const h = homes[i],
    { side } = h,
    { game, w, s } = o,
    p = w.people[i]
  const point = (x: number, z: number) => homePoint(h, x, z)
  const task = (kind: Chore, x: number, z: number) => ({
    kind,
    ...point(x, z),
    mark: 0.33 + game.random() * 0.4,
  })
  const tasks = [
    task(card & 1 ? 'latch' : 'key', h.front, frontZ - 0.36),
    task(
      card & 2 ? 'shoes' : 'keys',
      card & 2 ? h.front + side * 0.65 : (Math.sign(h.front) || side) * (2.13 + game.random() * 0.54),
      -24.92,
    ),
    task(card & 4 ? 'lamp' : 'music', side * (1.97 + game.random() * 0.64), -19.98),
    task(card & 1 ? 'handle' : 'hinge', h.door, doorZ - 0.36),
    task(
      (['mobile', 'bear', 'alarm', 'radio'] as const)[card >> 3],
      side * (1.92 + game.random() * 0.49),
      -14.45,
    ),
  ]
  const train = game.random() * Math.PI * 2
  const flank = game.pick(2) ? 1 : -1
  const hazards: Hazard[] = [
    { kind: 'train', ...point(Math.sin(train) * 3.36, archZ + 1.03) },
    { kind: 'duck', ...point(h.front + side * (1.25 + game.random() * 0.52), -26.62) },
    { kind: 'board', ...point(h.arch + flank * (0.86 + game.random() * 0.73), archZ - 0.82) },
    { kind: 'duck', ...point(h.door + side * (0.85 + game.random() * 0.51), doorZ - 1.22) },
    { kind: 'board', ...point(h.door + side * (1.1 + game.random() * 0.63), doorZ + 1.22) },
    { kind: game.pick(2) ? 'board' : 'duck', ...point(flank * (1.02 + game.random() * 0.67), -12.92) },
  ]
  const start = point(h.front + (game.random() - 0.5) * 1.86, -34.46)
  if (p.seat >= 0) p.lastSeat = p.seat
  Object.assign(p, start, {
    inside: true,
    seat: -1,
    kart: -1,
    stamp: o.now,
    speed: 0,
    tag: '',
    stance: undefined,
    pitch: -0.21,
    yaw: toward(start, tasks[0]),
    lift: 0,
    jumpAt: undefined,
  })
  s.players[i].noise = 0
  s.players[i].stirred = false
  return {
    theme: i,
    side,
    tasks,
    hazards,
    home: {
      screen: flank,
      pet: { ears: 0, stay: 0 },
      impairment: intox(p),
      hushTime: 1.35 - (wifeOf(i) ? Math.min(5, p.trust || 0) * 0.06 : 0),
      frontOpen: 0,
      bedroomOpen: 0,
      steps: 0,
      train,
      tuck: 0,
      listenAt: game.pick(2) ? 2 : 4,
      hush: -1,
    },
    done: 0,
    wife: 0,
    baby: 0,
    charge: 0,
    contact: -1,
    warning: '',
    cooldown: 0,
  }
}

// Advance only on house ticks. Searches, pauses and reconnects leave the
// current door angle, moving train, shoe count and blanket exactly in place.
export function tickHouse(r: Bedroom, dt: number) {
  const h = r.home!
  if (r.done > 0) h.frontOpen = clamp(h.frontOpen + dt * 1.94, 0, 1)
  if (r.done > 3) h.bedroomOpen = clamp(h.bedroomOpen + dt * 1.94, 0, 1)
  h.train += dt * (0.96 + 0.07 * (r.theme % 3))
  r.hazards[0].x = homes[r.theme].x + Math.sin(h.train) * 3.36
}
