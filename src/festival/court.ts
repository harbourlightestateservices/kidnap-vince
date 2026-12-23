import { names } from '../../shared/data'
import { glassContact } from '../../shared/festival/court-ball'
import {
  captain,
  clamp,
  dribbleStart,
  target,
  receiver,
  stagger,
  type CourtState,
} from '../../shared/festival/court-rules'
import { effectsContext, effectsOutput, prefs } from '../audio'
import { cue } from './sports-audio'
import { CourtScene, type CourtFrame } from './court-scene'
import {
  controls,
  drawHud,
  inside,
  layout,
  passStrip,
  pickReceiver,
  type Stick,
  type Target,
} from './court-hud'
import type { GameView, TouchPoint } from './view'

export function courtSeat(f: Pick<CourtFrame, 'event' | 'me' | 'follow'>) {
  const d = f.event.data
  if (d.crew.includes(f.me)) return f.me
  return f.follow !== undefined && d.crew.includes(f.follow) ? f.follow : d.crew[0]
}

// A short rubber-on-asphalt thump. Voices end on their own, so a tab switch,
// pause or raid cannot leave a loop running underneath the city.
function bounce(volume: number) {
  const ctx = effectsContext()
  if (!ctx || ctx.state !== 'running' || !prefs.effects || document.hidden) return
  const t = ctx.currentTime
  for (const pitch of [162, 435]) {
    const note = ctx.createOscillator(),
      amp = ctx.createGain()
    note.frequency.setValueAtTime(pitch, t)
    note.frequency.exponentialRampToValueAtTime(pitch * 0.34, t + 0.099)
    amp.gain.setValueAtTime(0.0001, t)
    amp.gain.linearRampToValueAtTime(
      (volume * (pitch === 162 ? 0.19 : 0.036) * prefs.effects) / 100,
      t + 0.004,
    )
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.171)
    note.connect(amp).connect(effectsOutput(ctx))
    note.start(t)
    note.stop(t + 0.178)
  }
}

class SunsetCourt implements GameView<CourtState> {
  how: [string, string] = ['First to ' + target + ' wins', 'Hold Space and release on green']
  private scene?: CourtScene
  private frame?: CourtFrame
  private stick?: Stick
  private button: number | string | undefined
  private stamp = -1
  private tags: Target[] = []
  private note = ''
  private last = ''
  private dribble = -1
  private glass = -1
  private winner = -1

  private clear(f = this.frame) {
    if (this.stick) f?.axis(0, 0)
    this.stick = undefined
    this.button = undefined
    this.stamp = -1
  }
  cancelInputs(f: CourtFrame) {
    if (this.button !== undefined) f.send('cancel')
    this.clear(f)
  }
  private send(f: CourtFrame, cmd: string, key: string | number) {
    const d = f.event.data,
      p = d.players[f.me]
    const t = f.event.elapsed
    if (
      !cmd ||
      f.interrupted ||
      t < 0 ||
      t >= f.event.duration ||
      d.winner >= 0 ||
      !p ||
      p.locked ||
      stagger(p, t)
    )
      return
    if (cmd.startsWith('pass')) {
      const to = cmd === 'pass' ? receiver(d, p, t) : Number(cmd.slice(5))
      if (t - d.ball.at < 100 || to === f.me || !d.crew.includes(to) || d.players[to]?.locked) return
    } else if (cmd === 'call' ? p.call > t : cmd !== 'load' && p.ready > t) return
    if (cmd === 'load') {
      if (this.button !== undefined) return
      this.button = key
      this.stamp = f.time
    } else if (cmd === 'cross' || cmd.startsWith('pass')) {
      this.button = undefined
      this.stamp = -1
    }
    f.send(cmd === 'board' ? 'block' : cmd)
  }
  private release(f: CourtFrame, key: string | number, cancel: boolean) {
    if (key !== this.button) return
    this.button = undefined
    this.stamp = -1
    f.send(cancel || f.interrupted ? 'cancel' : 'shoot')
  }
  key(f: CourtFrame, code: string, down: boolean) {
    if (!down) {
      this.release(f, code, globalThis.document?.hasFocus() === false)
      return
    }
    const d = f.event.data,
      p = d.players[f.me]
    if (!p) return
    const set = controls(d, p, f.time)
    if (code === 'Space' || code === 'Enter') this.send(f, set.main, code)
    if (code === 'KeyQ' || code === 'ShiftLeft' || code === 'ShiftRight')
      this.send(f, set.alt || (['cross', 'cut'].includes(set.side) ? set.side : ''), code)
    if (code === 'KeyE')
      this.send(f, set.main === 'call' ? 'call' : ['steal', 'pass'].includes(set.side) ? set.side : '', code)
    const direct = /^(Digit|Numpad)([1-6])$/.exec(code)
    if (direct && set.side === 'pass') this.send(f, 'pass:' + (Number(direct[2]) - 1), code)
  }
  pointer(f: CourtFrame, q: TouchPoint) {
    if (q.type === 'up' || q.type === 'cancel') {
      if (q.id === this.stick?.id) {
        this.stick = undefined
        f.axis(0, 0)
      }
      this.release(f, q.id, q.type === 'cancel')
      return
    }
    const d = f.event.data,
      p = d.players[f.me]
    if (f.interrupted || f.event.elapsed < 0 || !p || d.winner >= 0 || p.locked) return
    const l = layout(f)
    if (q.type === 'down') {
      const set = controls(d, p, f.time)
      for (const slot of ['main', 'alt', 'side'] as const)
        if (set[slot] && inside(q, l[slot], 5)) {
          this.send(f, set[slot], q.id)
          return
        }
      if (set.side === 'pass') {
        const tag = pickReceiver([...passStrip(f, l, d, p), ...this.tags], q)
        if (tag) {
          this.send(f, 'pass:' + tag.i, q.id)
          return
        }
      }
      const { stick: s } = l
      const near = Math.hypot(q.x - s.x, q.y - s.y) <= s.r * 1.42
      if (!this.stick && (near || (f.touch && q.x < f.w * 0.5 && q.y > f.h * 0.36))) {
        const at = near ? s : q
        this.stick = { x: at.x, y: at.y, dx: 0, dy: 0, id: q.id }
      } else if (!f.touch || q.x >= f.w * 0.5) {
        this.send(f, set.main, q.id)
        return
      }
    }
    const s = this.stick
    if (!s || q.id !== s.id) return
    const axis = (d: number) => (Math.abs(d) < 4 ? 0 : clamp(d / (l.stick.r * 0.71), -1, 1))
    s.dx = axis(q.x - s.x)
    s.dy = axis(s.y - q.y)
    f.axis(s.dx, s.dy)
  }

  private audio(f: CourtFrame) {
    const d = f.event.data,
      b = d.ball,
      t = f.time
    if (t < 0) return
    const note = d.play + d.at
    if (this.note !== note) {
      this.note = note
      if (t - d.at < 261) {
        if (d.play === 'score') {
          if (b.kind === 'dead' && b.finish === 'dunk') cue('rim')
          cue('net')
        }
        if (d.play === 'rim') cue('rim')
        if (d.play === 'block' || d.play === 'board') bounce(1.21)
        if (d.play === 'clock') f.sound('bad')
        if (d.play === 'steal' || d.play === 'pick') f.sound(d.by < captain ? 'good' : 'hit')
      }
    }
    const key = b.kind + (b.kind === 'held' ? dribbleStart(b) : b.at)
    if (key !== this.last) {
      this.last = key
      this.dribble = -1
      if ((b.kind === 'shot' || b.kind === 'pass') && t - b.at < 198) cue('throw')
    }
    if (b.kind === 'shot' && b.finish === 'layup' && b.at !== this.glass && t - b.at >= b.ms * glassContact) {
      this.glass = b.at
      bounce(0.84)
    }
    if (b.kind === 'held' && d.players[b.from]!.held < 0) {
      const elapsed = t - dribbleStart(b) - 290
      const beat = Math.floor(elapsed / 580)
      if (beat !== this.dribble && beat >= 0) {
        this.dribble = beat
        if (elapsed - beat * 580 < 183) bounce(b.from === f.me ? 0.67 : 0.41)
      }
    }
    if (d.winner >= 0 && this.winner !== d.winner) {
      this.winner = d.winner
      if (d.winner === 0) f.sound('win')
    }
  }
  draw(f: CourtFrame) {
    this.frame = f
    const d = f.event.data
    const seat = courtSeat(f)
    if (seat === undefined) return
    this.scene ??= new CourtScene(f, seat)
    if (this.scene.seat !== seat) this.scene.follow(f, seat)
    const me = d.players[seat]!
    if (me.locked || d.winner >= 0 || f.interrupted) this.clear()
    // A phone call or a blocked canvas may swallow the original key-up.
    // Cancel any orphaned gather once controls become available again.
    if (
      f.me === seat &&
      !f.interrupted &&
      me.held >= 0 &&
      this.button === undefined &&
      f.time - me.held > 150
    )
      f.send('cancel')
    if (d.ball.kind !== 'held' || d.ball.from !== seat || (me.held < 0 && f.time - this.stamp > 500)) {
      this.stamp = -1
      this.button = undefined
    }
    const n = d.crew.length
    this.how =
      f.me !== seat
        ? ['Watching ' + names[seat], 'First to ' + target + ' wins']
        : [
            (n === 1 ? 'Beat Malik Reed' : n + 'v' + n + ' Breakers') + ' · First to ' + target,
            f.touch
              ? 'Stick to move · Hold Shoot, release on green' +
                (n > 1 ? ' · Tap names to pass' : ' · Cross forward to drive')
              : 'WASD to move · Q to cross · Hold Space, release on green' +
                (n > 1 ? ' · E to pass' : ' · Run in for a dunk'),
          ]
    const state = this.scene.render(f)
    this.tags = drawHud(f, state, this.scene, me.held >= 0 ? me.held : this.stamp, this.stick)
    this.audio(f)
  }
  dispose() {
    this.clear()
    this.scene?.dispose()
    this.scene = undefined
    this.frame = undefined
  }
}

export default function court(_stop = 51): GameView<CourtState> {
  return new SunsetCourt()
}
