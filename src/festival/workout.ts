import {
  activeTime,
  plans,
  readyAt,
  sets,
  setTime,
  wallReturn,
  wallHeight,
  wallWidth,
  type Plan,
  type Workout,
} from '../../shared/festival/workout-rules'
import { clamp } from '../../shared/festival/sports-rules'
import { gym } from '../../shared/city'
import { activeProfile } from '../career'
import { TrainingLog } from './workout-log'
import type { GameView, TouchPoint } from './view'
import { Gym, type GymFrame } from './workout-scene'
import { workoutMenu } from './workout-menu'
import { menuLayout, wallPoint } from './workout-layout'
import { gymHud, instruction, type Aim } from './workout-hud'
import { GymAudio } from './workout-audio'
import { available, GymInput, stationTime } from './workout-input'

const pickHelp: [string, string] = [
  'Choose one exercise or try the full circuit.',
  'Four sets · 60 to clear · 90 for gold',
]
const strikeKey: Record<string, string> = {
  ArrowLeft: 'A',
  KeyA: 'A',
  ArrowRight: 'D',
  KeyD: 'D',
  ArrowDown: 'S',
  KeyS: 'S',
  Space: 'S',
}

// A gallery camera only follows seats included in this workout.
// The input and training log still belong to f.me alone.
export function gymSeat(f: Pick<GymFrame, 'event' | 'me' | 'follow'>) {
  const { players, mask } = f.event.data
  const participating = (i: number) => players[i] && mask & (1 << i)
  if (participating(f.me)) return f.me
  if (f.follow !== undefined && participating(f.follow)) return f.follow
  return players.findIndex((_, i) => participating(i))
}

class WorkoutView implements GameView<Workout> {
  how = pickHelp
  private scene?: Gym
  private frame?: GymFrame
  private audio = new GymAudio()
  private finger?: number
  private held?: string
  private keys = new Set<string>()
  private aim?: Aim
  private callAt?: (x: number, y: number) => string | undefined
  private previous = -1
  private set = -1
  private book?: TrainingLog
  private lastLaunch = -2000
  private input = new GymInput()

  constructor(private readonly stop: number) {}

  private training(f: GymFrame) {
    return (this.book ??= new TrainingLog(activeProfile(), !!f.s?.practicing))
  }

  remaining(f: GymFrame) {
    const d = f.event.data
    const end = d.start < 0 ? f.event.duration : d.start + sets * setTime
    return end - Math.max(0, f.time)
  }

  cancelInputs(f?: GymFrame) {
    this.input.cancel(f)
    if (this.finger !== undefined) (f ?? this.frame)?.axis(0, 0)
    this.finger = this.aim = this.held = undefined
    this.keys.clear()
  }
  private pick(f: GymFrame, plan?: Plan) {
    if (!plan || (plan === 'pro' && !this.training(f).unlocked)) return
    f.send('pick:' + plan)
    f.sound('tap')
  }
  private launch(f: GymFrame) {
    const d = f.event.data,
      s = d.players[f.me].station
    if (
      s?.type !== 'wall' ||
      stationTime(f) < readyAt(s) ||
      f.event.elapsed - this.lastLaunch < wallReturn(s) - 48
    )
      return
    const { x, y } = this.aim ?? { x: 0, y: 0 }
    if (Math.abs(x) > wallWidth || Math.abs(y) > wallHeight) return
    f.send('wall:' + d.set + ':' + Math.round(x) + ':' + Math.round(y))
    this.lastLaunch = f.event.elapsed
  }
  private steer(dt: number) {
    const on = (a: string, b: string) => Number(this.keys.has(a) || this.keys.has(b))
    const dx = on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA')
    const dy = on('ArrowUp', 'KeyW') - on('ArrowDown', 'KeyS')
    if (!dx && !dy) return
    const cursor = (this.aim ??= { x: 0, y: 0 })
    cursor.x = clamp(cursor.x + dt * dx * 1.71, -wallWidth, wallWidth)
    cursor.y = clamp(cursor.y + dt * dy * 1.38, -wallHeight, wallHeight)
  }
  key(f: GymFrame, code: string, down: boolean) {
    if (!down) {
      this.keys.delete(code)
      if (this.held === code) {
        this.held = undefined
        this.input.endRow(f, 'release')
      }
      return
    }
    if (!available(f)) return
    const d = f.event.data,
      s = d.players[f.me].station
    if (!s) {
      const number = /^(?:Digit|Numpad)([1-6])$/.exec(code)
      if (number) this.pick(f, plans[Number(number[1]) - 1])
      if (code === 'Enter' || code === 'Space') this.pick(f, 'all')
      return
    }
    const fire = code === 'Space' || code === 'Enter'
    if (s.type === 'box') this.input.punch(f, strikeKey[code])
    if (s.type === 'row' && fire && this.finger === undefined && !this.held) {
      this.held = code
      this.input.startRow(f)
    }
    if (s.type === 'wall') {
      if (fire) this.launch(f)
      else {
        this.keys.add(code)
        this.steer(54)
      }
    }
    // The shell already maps held A/D and left/right arrows to the pad.
  }
  pointer(f: GymFrame, q: TouchPoint) {
    const d = f.event.data
    if (!available(f)) {
      if (q.id === this.finger) this.cancelInputs(f)
      return
    }
    const s = d.players[f.me].station
    if (q.type === 'down') {
      if (!s) {
        const card = menuLayout(f.w, f.h, this.training(f).unlocked).cards.find(
          (c) => Math.abs(c.x - q.x) <= c.w / 2 && Math.abs(c.y - q.y) <= c.h / 2,
        )
        this.pick(f, card?.plan)
        return
      }
      if (s.type === 'box') {
        const pad = this.callAt?.(q.x, q.y) ?? this.scene?.box.padAt(f, q.x, q.y)
        this.input.punch(f, pad ?? (q.x < f.w / 3 ? 'A' : q.x < (2 * f.w) / 3 ? 'S' : 'D'))
        return
      }
      if (this.finger !== undefined || this.held) return
      this.finger = q.id
      if (s.type === 'row') this.input.startRow(f)
    }
    if (q.id !== this.finger || !s) return
    const end = q.type === 'up' || q.type === 'cancel'
    if (s.type === 'bench') f.axis(end ? 0 : q.x < f.w / 2 ? -1 : 1, 0)
    if (s.type === 'row' && end) this.input.endRow(f, q.type === 'cancel' ? 'cancel' : 'release')
    if (s.type === 'wall') {
      this.aim = wallPoint(f.w, f.h, q.x, q.y)
      if (q.type === 'up') this.launch(f)
      if (end) this.aim = undefined
    }
    if (end) this.finger = undefined
  }
  draw(f: GymFrame) {
    this.frame = f
    const d = f.event.data
    const i = gymSeat(f)
    if (i < 0) return
    if (!this.scene || this.scene.index !== i) {
      this.scene?.dispose()
      this.scene = new Gym(f, i)
    }
    const p = d.players[i],
      s = p.station,
      t = s ? stationTime(f, i) : f.time
    if (d.set !== this.set || p.locked || t >= activeTime || f.interrupted) this.cancelInputs()
    this.set = d.set
    if (f.me === i) this.input.update(f)
    const log = f.me === i ? this.training(f) : undefined
    const best = Math.max(log?.record ?? 0, f.s.world?.city?.scores?.[this.stop]?.[i]?.best ?? 0)
    if (s?.type === 'wall') this.steer(clamp(f.time - this.previous, 0, 72))
    this.scene.draw(f, s, t, this.aim)
    if (!s) {
      this.how = pickHelp
      workoutMenu(f, i, best, log)
      return
    }
    this.how = instruction(s, f.touch, p.plan === 'pro')
    this.previous = f.time
    log?.finish(d, f.me, f.event.elapsed)
    this.callAt = gymHud(f, i, p, s, t, best, this.aim, this.input, log)
    if (f.me !== i || t < 0) return
    this.audio.update(s, t, d.set, p)
  }
  dispose() {
    this.cancelInputs()
    this.scene?.dispose()
    this.scene = undefined
    this.frame = undefined
  }
}

export default function workout(stop = gym): GameView<Workout> {
  return new WorkoutView(stop)
}
