import { landmarks, type Spot } from './hiding.ts'
import { dist, type Action, type Point, type World } from './sim.ts'

export type Crossing = Point & {
  id: number
  style: number
  yaw: number
  pause?: number
  routine?: import('./stories.ts').Routine
  witnessWalk?: number
  order?: number
  bag?: boolean
}
export type Incident = Point & {
  style: number
  start: number
  ready: number
  until: number
  phase: 'revive' | 'wrestle' | 'body' | 'recover' | 'snap' | 'dispose'
  lead: number
  helpers: number[]
  carrying?: boolean
  car?: number
  origin: Point
  bin?: Spot
}

export const snapMs = 2580,
  disposeMs = 1280

// Use the same fixed dumpsters as hide-and-seek. Re-evaluate as the carrier
// walks so turning toward a different dumpster needs no separate selection.
export function nearestDumpster(p: Point) {
  let best: Spot | undefined
  for (const q of landmarks()) if (q.kind === 'Dumpster' && (!best || dist(p, q) < dist(p, best))) best = q
  return best!
}
export function incidentTarget(w: World, i: number): Point {
  const q = w.incident!
  if (q.carrying && q.lead === i) return q.bin || nearestDumpster(w.people[i])
  return q.carrying ? w.people[q.lead] : q
}

export function incidentAction(w: World, i: number): Action | undefined {
  const q = w.incident!,
    p = w.people[i]
  const offer = (id: string, label: string, target: Point, range: number, y = 1) => {
    if (dist(target, p) <= range) return { id, label, x: target.x, z: target.z, range, y }
  }
  if (q.phase === 'snap' || q.phase === 'dispose' || q.phase === 'recover') return
  if (w.step === 'hunt' && i === 5) return
  if (q.carrying) {
    if (q.lead === i) return offer('dispose', 'Use dumpster', nearestDumpster(p), 2.4)
    return
  }
  if (p.seat >= 0) return offer('exit', 'Get out', p, 0)
  if (q.phase === 'body') return offer('carry', 'Pick up body', q, 2.18, 0.45)
  if (q.lead >= 0) {
    if (q.phase === 'wrestle' && q.lead !== i) return offer('assist', 'Hold to help', q, 2.5)
    return
  }
  return q.phase === 'revive'
    ? offer('revive', 'Resuscitate', q, 2.18, 0.45)
    : offer('wrestle', 'Wrestle', q, 2.18)
}
