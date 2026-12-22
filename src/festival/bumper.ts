import { living, podium, stunned, tideStarts, waveAt, type BumperState } from '../../shared/festival/bumper'
import { BumperScene, controls } from './bumper-scene'
import { drawHud, seats, type Stick } from './bumper-hud'
import { clamp, type BasinFrame } from './bumper-art'
import type { GameView, TouchPoint } from './view'

class BumperGame implements GameView<BumperState> {
  how: [string, string] = [
    'Ram with your nose. Three hits and out.',
    'WASD to drive · Space to boost · Last kart standing wins',
  ]
  private scene?: BumperScene
  private aim?: Stick
  private cursor?: TouchPoint
  private frame?: BasinFrame
  private target = -1
  private pedal?: { id: number; go: number }
  private serial = -1
  private warning = 0
  private lastPress = -1e5
  private winner = -1
  private release = () => {
    if (this.aim || this.pedal) this.frame?.axis(0, 0)
    this.pedal = undefined
    this.aim = undefined
    this.cursor = undefined
  }
  constructor() {
    if (typeof window !== 'undefined') window.addEventListener('blur', this.release)
  }
  private focus(f: BasinFrame, next = false) {
    const d = f.event.data
    if (d.finish) return d.winner
    if (f.me >= 0 && d.cars[f.me]?.hp) return f.me
    const options = living(d, podium(d, seats(f)))
    const n = options.indexOf(this.target)
    return options[next ? (n + 1) % options.length : Math.max(n, 0)] ?? 0
  }
  private action(f: BasinFrame) {
    const {
      time: t,
      me,
      event: { data: d },
    } = f
    if (me < 0 || t < 0 || d.finish || t - this.lastPress < 235) return
    const car = d.cars[me]
    if (!car.hp) {
      this.target = this.focus(f, true)
      this.lastPress = t
      f.sound('tap')
    } else if (t >= car.ready && !stunned(car, t)) {
      f.send('boost')
      this.lastPress = t
      f.sound('go')
    }
  }
  key(f: BasinFrame, code: string, down: boolean) {
    if (down && ['Space', 'KeyE', 'ShiftLeft', 'ShiftRight', 'Enter'].includes(code)) this.action(f)
  }
  private steer(f: BasinFrame) {
    const s = this.aim,
      p = this.cursor
    if (s && p) {
      const dx = p.x - s.x,
        dy = s.y - p.y,
        range = s.mouse ? 46 : controls(f).stick.r * 0.68
      s.dx = Math.abs(dx) <= 5 ? 0 : clamp(dx / range, -1, 1)
      s.dy = Math.abs(dy) <= 6 ? 0 : clamp(dy / range, -1, 1)
    }
    f.axis(s?.dx ?? 0, this.pedal?.go ?? s?.dy ?? 0)
  }
  pointer(f: BasinFrame, p: TouchPoint) {
    if (p.type === 'up' || p.type === 'cancel') {
      if (this.aim?.id === p.id) {
        this.aim = undefined
        this.cursor = undefined
      } else if (this.pedal?.id === p.id) this.pedal = undefined
      else return
      this.steer(f)
      return
    }
    const {
      me,
      time: t,
      event: { data: d },
    } = f
    if (me < 0 || t < 0 || d.finish) return
    const { trigger, stick, pedal: b } = controls(f)
    const fire = Math.hypot(p.x - trigger.x, p.y - trigger.y) <= trigger.r + 6
    const gas = p.x >= b.x - 5 && p.y >= b.y - 3
    const go = p.x >= b.x + b.bw + 3 ? 1 : -1
    if (p.type === 'down') {
      if (fire) {
        this.action(f)
        return
      }
      if (!d.cars[me].hp) return
      if (gas) {
        if (!this.pedal) {
          this.pedal = { id: p.id, go }
          this.steer(f)
        }
        return
      }
      if (this.aim) return
      const near = f.touch && Math.hypot(p.x - stick.x, p.y - stick.y) <= stick.r * 1.44
      this.aim = { id: p.id, x: near ? stick.x : p.x, y: near ? stick.y : p.y, dx: 0, dy: 0, mouse: !f.touch }
    } else if (p.id === this.pedal?.id) {
      if (fire) {
        this.pedal.go = 1
        this.action(f)
      } else if (gas) this.pedal.go = go
      this.steer(f)
      return
    }
    if (p.id === this.aim?.id) {
      this.cursor = p
      this.steer(f)
    }
  }
  private sounds(f: BasinFrame) {
    const {
      me,
      time: t,
      event: { data: d },
    } = f
    if (this.serial < 0) this.serial = d.serial
    for (const e of d.events) {
      if (e.id <= this.serial) continue
      this.serial = e.id
      if (me >= 0 && (e.from === me || e.to === me)) {
        if (e.kind === 'ram' || e.kind === 'out' || e.kind === 'tide') f.sound(e.to === me ? 'bad' : 'good')
        else if (e.kind === 'charge') f.sound('good')
        else if (e.kind === 'shield') f.sound('tap')
        else f.sound('hit')
      } else if (e.kind === 'out') f.sound('hit')
    }
    if (d.finish && this.winner !== d.winner) {
      this.winner = d.winner
      f.sound(me === d.winner ? 'win' : 'good')
    }
    if (!d.finish && t >= tideStarts) {
      const seconds = Math.ceil((waveAt(d.wave) - t) / 1000)
      if (seconds <= 3 && seconds !== this.warning && d.cars[me]?.hp) f.sound('tap')
      this.warning = seconds
    }
  }
  draw(f: BasinFrame) {
    if (!this.scene) {
      this.scene = new BumperScene(f)
      if (f.touch)
        this.how = [
          'Ram with your nose. Three hits and out.',
          'Steer left thumb · GO or REV right thumb · Tap BOOST',
        ]
    }
    this.frame = f
    this.target = this.focus(f)
    const l = controls(f)
    this.scene.render(f, this.target)
    if (f.me !== this.target || f.event.data.finish) this.release()
    this.sounds(f)
    drawHud(f, l, this.scene, this.target, this.aim, this.lastPress, this.pedal?.go)
  }
  dispose() {
    if (typeof window !== 'undefined') window.removeEventListener('blur', this.release)
    this.release()
    this.scene?.dispose()
    this.scene = undefined
    this.frame = undefined
  }
}
export default function create(): GameView<BumperState> {
  return new BumperGame()
}
