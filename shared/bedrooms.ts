import { dist, angle, toward, stopX, type Driver, type World, type Action, type Point } from './sim.ts'

export const chores = {
  alarm: { title: 'Silence the alarm', mode: 'tap' },
  mobile: { title: 'Stop the mobile', mode: 'tap' },
  bear: { title: 'Tuck in Teddy', mode: 'hold' },
  lamp: { title: 'Dim the lamp', mode: 'hold' },
  music: { title: 'Wind the music box', mode: 'release' },
  radio: { title: 'Tune the monitor', mode: 'release' },
} as const
export type Chore = keyof typeof chores
export type Task = Point & { kind: Chore; mark: number }
export type Hazard = Point & { kind: 'board' | 'duck' | 'train' }
export type Bedroom = {
  side: number
  theme: number
  tasks: Task[]
  hazards: Hazard[]
  done: number
  charge: number
  heldEpoch?: number
  wife: number
  baby: number
  contact: number
  warning: string
  cooldown: number
}
export const quietMargin = 0.135
export const isQuiet = (r: Bedroom) => Math.abs(r.charge - r.tasks[r.done].mark) <= quietMargin
export function bedroomTarget(w: World, i: number) {
  const room = w.bedrooms![i]
  return room.tasks[room.done] ?? { x: stopX(w.trip) - room.side * 0.8, z: -10.94 }
}
export function bedroomAction(w: World, i: number): Action | undefined {
  const r = w.bedrooms?.[i],
    p = w.people[i]
  if (!r || !p.inside || r.cooldown > 0 || p.speed > 0.08) return
  const task = r.tasks[r.done],
    q = bedroomTarget(w, i),
    d = dist(p, q)
  const range = task ? 1.52 : 2.04
  if (d > range || (d > 0.42 && Math.abs(angle(toward(p, q) - p.yaw)) > 0.88)) return
  const mode = task && chores[task.kind].mode
  const label = !task
    ? 'Get into bed'
    : mode === 'tap'
      ? 'Tap in green'
      : mode === 'hold'
        ? 'Hold still'
        : 'Hold & release'
  return { id: task ? 'quiet' : 'sleep', label, x: q.x, z: q.z, y: task ? 0.65 : 1, range }
}
export function crib(r: Bedroom, x: number) {
  return { x: x - 3 * r.side, z: -14.49 }
}
export function onHazard(p: Driver, h: Hazard) {
  return h.kind === 'board' ? Math.abs(p.x - h.x) < 0.89 && Math.abs(p.z - h.z) < 0.35 : dist(p, h) < 0.57
}
