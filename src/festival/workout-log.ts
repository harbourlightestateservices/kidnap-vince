import {
  activeTime,
  bell,
  exerciseAt,
  exercises,
  plans,
  score,
  sets,
  type Exercise,
  type Plan,
  type Workout,
} from '../../shared/festival/workout-rules'
import { preference, remember } from '../preferences'

const legacyKey = 'kvs.workout.best'
const temporary = new Map<string, string>()
const valid = (n: unknown, max: number): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n > 0 && n <= max

// A profile keeps its best rating for each plan and best single set of
// stars for each exercise. These affect the local menu, never a payout.
export class TrainingLog {
  readonly best: Partial<Record<Plan, number>> = {}
  readonly form: Partial<Record<Exercise, number>> = {}
  private readonly key: string
  private readonly legacy: boolean
  private previous = 0
  private finished = false
  newPro = false
  newBest = false

  constructor(
    slot: number,
    readonly practice: boolean,
  ) {
    this.key = 'kvs.workout.1.' + slot + (practice ? '.practice' : '.night')
    this.legacy = slot === 0 && !practice
    this.read()
  }

  get record() {
    return Math.max(this.previous, ...Object.values(this.best))
  }
  get trained() {
    return exercises.filter((k) => this.form[k]).length
  }
  get unlocked() {
    return this.trained === exercises.length
  }

  private read() {
    if (this.legacy) {
      const old = Number(preference(legacyKey))
      if (valid(old, 100)) this.previous = old
    }
    const raw = temporary.get(this.key) ?? preference(this.key)
    if (!raw) return
    try {
      const data = JSON.parse(raw)
      for (const k of plans) {
        const rating = data?.best?.[k]
        if (valid(rating, 100)) this.best[k] = Math.max(this.best[k] ?? 0, rating)
      }
      for (const k of exercises) {
        const stars = data?.form?.[k]
        if (valid(stars, 20)) this.form[k] = Math.max(this.form[k] ?? 0, stars)
      }
    } catch {}
  }

  finish(d: Workout, me: number, elapsed: number) {
    if (this.finished || d.set !== sets - 1 || me < 0 || !(d.mask & (1 << me))) return
    const p = d.players[me]
    // Wait for the room clock, including a throw released at the buzzer.
    if (elapsed < bell(d) + activeTime || !p?.plan || !p.station) return
    if (p.station.type === 'wall' && p.station.last === -1) return
    this.finished = true
    const rating = score(p)
    if (!rating) return
    this.read()
    const pro = this.unlocked
    const record = this.record
    this.newBest = rating > (this.best[p.plan] ?? 0)
    if (this.newBest) this.best[p.plan] = rating
    for (let j = 0; j < sets; j++) {
      const key = exerciseAt(p.plan, j)
      const marks = p.form?.[j] ?? 0
      if (marks > (this.form[key] ?? 0)) this.form[key] = marks
    }
    this.newPro = !pro && this.unlocked
    const raw = JSON.stringify({ best: this.best, form: this.form })
    remember(this.key, raw)
    if (preference(this.key) !== raw) temporary.set(this.key, raw)
    else temporary.delete(this.key)
    if (this.legacy && rating > record) remember(legacyKey, String(rating))
  }
}
