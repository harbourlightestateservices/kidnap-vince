import { planNames, type Athlete } from './workout-stations.ts'
export * from './workout-stations.ts'
export interface Workout {
  seed: number
  mask: number
  start: number
  set: number
  players: Athlete[]
}

// Four identical windows for every plan. The only variable time is the
// initial choice, which skips ahead once all visitors have picked.
export const choiceTime = 10000
export const intro = 1850
export const activeTime = 11500
export const setTime = intro + activeTime + 900
export const sets = 4
export const bell = (d: Workout) => d.start + d.set * setTime + intro
export const score = (p: Athlete) => p.points.reduce((a, b) => a + b, 0)
export const stars = (p: Athlete) => p.form?.reduce((a, b) => a + b, 0) ?? 0

function effort(p: Athlete) {
  const n = p.total
  switch (p.plan) {
    case 'box':
      return 'Boxing · ' + n + (n === 1 ? ' combo' : ' combos')
    case 'bench':
      return 'Bench · ' + n + (n === 1 ? ' rep' : ' reps')
    case 'row':
      return 'Rowing · ' + n + ' m'
    case 'wall':
      return 'Wall balls · ' + n + (n === 1 ? ' hit' : ' hits')
    default:
      return planNames[p.plan ?? 'all'] + ' · ' + p.points.filter((v) => v >= 15).length + '/4 sets'
  }
}

export function detail(p: Athlete) {
  const n = stars(p)
  return effort(p) + (n ? ' · ★' + n : '')
}
