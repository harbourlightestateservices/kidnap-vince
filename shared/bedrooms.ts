import { dist, angle, toward, stopX, type Driver, type World, type Action, type Point } from './sim.ts'
import { doorTask, homes, homeWaypoint, type HomeState } from './homes.ts'

export const chores = {
  key: { title: 'Turn the front key', mode: 'release' },
  latch: { title: 'Lift the front latch', mode: 'hold' },
  shoes: { title: 'Slip off both shoes', mode: 'tap' },
  keys: { title: 'Set down the keys', mode: 'tap' },
  hinge: { title: 'Ease the bedroom door', mode: 'hold' },
  handle: { title: 'Turn the bedroom knob', mode: 'release' },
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
  home?: HomeState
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
export const quietZone = (r:Bedroom) => quietMargin - .036*(r.home?.impairment ?? 0)
export const isQuiet = (r: Bedroom) => Math.abs(r.charge - r.tasks[r.done].mark) <= quietZone(r)
export function homeAddress(w: World, i: number) {
  return w.step === 'house' && w.bedrooms?.[i]?.home ? homes[i] : undefined
}
export function bedroomGoal(w: World, i: number) {
  const room = w.bedrooms![i]
  const h = homeAddress(w, i)
  return room.tasks[room.done] ?? { x: (h?.x ?? stopX(w.trip)) - room.side * 0.8, z: (h?.z ?? 0) - 10.94 }
}
export function bedroomTarget(w: World, i: number) {
  const h = homeAddress(w, i),
    goal = bedroomGoal(w, i)
  return h ? homeWaypoint(h, w.people[i], goal, w.bedrooms![i]) : goal
}
export function bedroomAction(w: World, i: number): Action | undefined {
  const r = w.bedrooms?.[i],
    p = w.people[i]
  if (!r || !p.inside || r.cooldown > 0 || r.home?.tuck || p.speed > 0.08) return
  const task = r.tasks[r.done],
    q = bedroomGoal(w, i),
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
  return {
    id: task ? 'quiet' : 'sleep',
    label,
    x: q.x,
    z: q.z,
    y: task ? (r.home && doorTask(r.done) ? 1.28 : 0.65) : 1,
    range,
  }
}
export function crib(r: Bedroom, x: number) {
  const h = r.home ? homes[r.theme] : undefined
  return { x: (h?.x ?? x) - 3 * r.side, z: (h?.z ?? 0) - 14.49 }
}
export function onHazard(p: Driver, h: Hazard) {
  return h.kind === 'board' ? Math.abs(p.x - h.x) < 0.89 && Math.abs(p.z - h.z) < 0.35 : dist(p, h) < 0.57
}
