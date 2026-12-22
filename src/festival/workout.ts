import {
  activeTime,
  bell,
  flight,
  plans,
  score,
  sets,
  setTime,
  throwCycle,
  wallHeight,
  wallWidth,
  type Plan,
  type Workout,
} from '../../shared/festival/workout-rules'
import { clamp } from '../../shared/festival/sports-rules'
import { gym } from '../../shared/city'
import type { GameView, TouchPoint } from './view'
import { Gym, type GymFrame } from './workout-scene'
import { workoutMenu } from './workout-menu'
import { menuLayout, wallPoint } from './workout-layout'
import { gymHud, instruction, type Aim } from './workout-hud'
import { GymAudio } from './workout-audio'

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
// The interpolated display clock can run ahead of the room by 100 ms.
// Reveal actionable cues only once the server will accept that input.
function clock(f: GymFrame) {
  const start = bell(f.event.data)
  return (f.event.elapsed < start ? f.event.elapsed : f.time) - start
}
const available = (f: GymFrame) => {
  const d = f.event.data
  return (
    f.me >= 0 &&
    d.mask & (1 << f.me) &&
    !d.players[f.me].locked &&
    f.event.elapsed >= 0 &&
    (d.set < 0 || (clock(f) >= 0 && clock(f) < activeTime))
  )
}
const bestKey = 'kvs.workout.best'
function localBest() {
  try {
    return clamp(Math.floor(Number(localStorage.getItem(bestKey)) || 0), 0, 100)
  } catch {
    return 0
  }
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
  private best = localBest()
  private lastLaunch = -2000
  private lastMove = -2000
  private lastStroke = -2000

  constructor(private readonly stop: number) {}

  remaining(f: GymFrame) {
    const d = f.event.data
    const end = d.start < 0 ? f.event.duration : d.start + sets * setTime
    return end - Math.max(0, f.time)
  }

  private cancel() {
    if (this.finger !== undefined) this.frame?.axis(0, 0)
    this.finger = this.aim = this.held = undefined
    this.keys.clear()
  }
  private pick(f: GymFrame, plan?: Plan) {
    if (!plan) return
    f.send('pick:' + plan)
    f.sound('tap')
  }
  private strike(f: GymFrame, key: string) {
    const d = f.event.data,
      s = d.players[f.me].station
    if (!key || s?.type !== 'box' || clock(f) < s.ready - 16 || f.time - this.lastMove < 130) return
    f.send('box:' + d.set + ':' + key)
    this.lastMove = f.time
  }
  private rowing(f: GymFrame, action: 'pull' | 'cancel' | 'release') {
    this.lastStroke = f.time
    f.send('row:' + f.event.data.set + ':' + action)
  }
  private launch(f: GymFrame) {
    const d = f.event.data,
      s = d.players[f.me].station
    if (s?.type !== 'wall' || clock(f) - s.at < throwCycle || f.time - this.lastLaunch < throwCycle - 48)
      return
    const { x, y } = this.aim ?? { x: 0, y: 0 }
    if (Math.abs(x) > wallWidth || Math.abs(y) > wallHeight) return
    f.send('wall:' + d.set + ':' + Math.round(x) + ':' + Math.round(y))
    this.lastLaunch = f.time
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
        if (available(f)) this.rowing(f, 'release')
      }
      return
    }
    if (!available(f)) return
    const d = f.event.data,
      s = d.players[f.me].station
    if (!s) {
      const number = /^(?:Digit|Numpad)([1-5])$/.exec(code)
      if (number) this.pick(f, plans[Number(number[1]) - 1])
      if (code === 'Enter' || code === 'Space') this.pick(f, 'all')
      return
    }
    const fire = code === 'Space' || code === 'Enter'
    if (s.type === 'box') this.strike(f, strikeKey[code])
    if (s.type === 'row' && fire && this.finger === undefined && !this.held) {
      this.held = code
      this.rowing(f, 'pull')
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
      if (q.id === this.finger) this.cancel()
      return
    }
    const s = d.players[f.me].station
    if (q.type === 'down') {
      if (!s) {
        const card = menuLayout(f.w, f.h).cards.find(
          (c) => Math.abs(c.x - q.x) <= c.w / 2 && Math.abs(c.y - q.y) <= c.h / 2,
        )
        this.pick(f, card?.plan)
        return
      }
      if (s.type === 'box') {
        const pad = this.callAt?.(q.x, q.y) ?? this.scene?.box.padAt(f, q.x, q.y)
        this.strike(f, pad ?? (q.x < f.w / 3 ? 'A' : q.x < (2 * f.w) / 3 ? 'S' : 'D'))
        return
      }
      if (this.finger !== undefined || this.held) return
      this.finger = q.id
      if (s.type === 'row') this.rowing(f, 'pull')
    }
    if (q.id !== this.finger || !s) return
    const end = q.type === 'up' || q.type === 'cancel'
    if (s.type === 'bench') f.axis(end ? 0 : q.x < f.w / 2 ? -1 : 1, 0)
    if (s.type === 'row' && end) this.rowing(f, q.type === 'cancel' ? 'cancel' : 'release')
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
    const i = f.me >= 0 && d.mask & (1 << f.me) ? f.me : d.players.findIndex((_, j) => d.mask & (1 << j))
    if (i < 0) return
    if (!this.scene || this.scene.index !== i) {
      this.scene?.dispose()
      this.scene = new Gym(f, i)
    }
    const p = d.players[i],
      s = p.station,
      t = s ? clock(f) : f.time
    if (d.set !== this.set || p.locked || t >= activeTime) this.cancel()
    this.set = d.set
    const best = Math.max(this.best, f.s.world?.city?.scores?.[this.stop]?.[i]?.best ?? 0)
    this.scene.draw(f, s, t)
    if (!s) {
      this.how = pickHelp
      workoutMenu(f, i, best)
      return
    }
    this.how = instruction(s, f.touch)
    if (s.type === 'wall') this.steer(clamp(f.time - this.previous, 0, 72))
    this.previous = f.time
    this.callAt = gymHud(f, i, p, s, t, best, this.aim)
    if (f.me !== i || t < 0) return
    // Opening Settings clears local input while the room rejects commands.
    // Drop an orphaned pull on resume, allowing a normal release to arrive first.
    if (
      s.type === 'row' &&
      s.held >= 0 &&
      !this.held &&
      this.finger === undefined &&
      f.time - this.lastStroke > 160 &&
      available(f)
    )
      this.rowing(f, 'cancel')
    const total = score(p)
    this.audio.update(s, t, d.set, total)
    if (d.set === sets - 1 && t >= activeTime + flight && total > this.best) {
      this.best = total
      try {
        localStorage.setItem(bestKey, String(total))
      } catch {}
    }
  }
  dispose() {
    this.cancel()
    this.scene?.dispose()
    this.scene = undefined
    this.frame = undefined
  }
}

export default function workout(stop = gym): GameView<Workout> {
  return new WorkoutView(stop)
}
