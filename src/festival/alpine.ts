import { effectsOutput } from '../audio'
import { FreestylePad } from './freestyle'
import { canMove, type AlpineState, type Rider } from '../../shared/festival/alpine'
import { offWater, recovery, ropeLoad } from '../../shared/festival/alpine-water'
import { clamp, flight, jumps, park, runAt, water, type Run } from '../../shared/festival/alpine-course'
import { effectsContext, prefs } from '../audio'
import { hud, layout, type Stick } from './alpine-hud'
import type { MountainFrame } from './alpine-rider'
import { AlpineScene } from './alpine-scene'
import type { GameView, TouchPoint } from './view'

/** A single looping noise bed becomes a carving hiss, rush of surf or wind.
 * Its gain falls to silence if a pause, raid or tab switch stops rendering. */
class Weather {
  private source?: AudioBufferSourceNode
  private motor?: OscillatorNode
  private filter?: BiquadFilterNode
  private gain?: GainNode
  draw(r: Run, p: Rider, time: number) {
    const ctx = effectsContext()
    if (!ctx || ctx.state !== 'running' || !prefs.effects || document.hidden || time < r.start || p.finish)
      return
    if (!this.source) {
      const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      let n = 817
      const data = b.getChannelData(0)
      for (let j = 0; j < data.length; j++)
        data[j] = (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 2147483648 - 1
      const source = (this.source = ctx.createBufferSource())
      source.buffer = b
      source.loop = true
      const filter = (this.filter = ctx.createBiquadFilter())
      filter.type = 'lowpass'
      filter.Q.value = 1.12
      const gain = (this.gain = ctx.createGain())
      gain.gain.value = 0
      source.connect(filter).connect(gain).connect(effectsOutput(ctx))
      if (r.stop === 54) {
        const motor = (this.motor = ctx.createOscillator())
        const v = ctx.createGain()
        v.gain.value = 0.052
        motor.type = 'triangle'
        motor.connect(v).connect(gain)
        motor.start()
      }
      source.start()
    }
    const t = ctx.currentTime,
      speed = p.speed / r.pace,
      tilt = Math.abs(p.vx / r.steer)
    const gain = this.gain!.gain
    const airborne = water(r) ? offWater(r, p, time) : !flight(r) && p.y > 1.1
    const splash = water(r) && p.landed !== undefined ? clamp(1 - (time - p.landed) / 480, 0, 1) : 0
    const spray = (time - p.hit < 320 ? 1.52 : 1) * (airborne ? 0.4 : 1 + 0.67 * splash)
    const target =
      (water(r) ? 0.00076 : flight(r) ? 0.00103 : 0.00056) * (speed + tilt * 0.37) * prefs.effects * spray
    const cutoff = water(r) ? 962 + 297 * splash - 644 * recovery(p, time) : flight(r) ? 355 : 1419
    this.filter!.frequency.setTargetAtTime(cutoff * (0.61 + 0.61 * speed + 0.65 * tilt), t, 0.127)
    gain.cancelScheduledValues(t)
    gain.setTargetAtTime(target, t, 0.038)
    gain.setTargetAtTime(0, t + 0.14, 0.071)
    this.motor?.frequency.setTargetAtTime(71 * speed + 16 * ropeLoad(r, p), t, 0.113)
  }
  dispose() {
    this.source?.stop()
    this.motor?.stop()
    this.source?.disconnect()
    this.gain?.disconnect()
  }
}
class Alpine implements GameView<AlpineState> {
  how: [string, string]
  private scene?: AlpineScene
  private stick?: Stick
  private tricks?: FreestylePad
  get readingGuide() {
    return !!this.tricks?.readingGuide
  }
  private frame?: MountainFrame
  private sound = new Weather()
  private call = -1e6
  private stamp = -1e6
  private sceneSeed = -1
  private watch = -1
  private waterPress?: string | number
  private waterReset = true
  private stroke(f: MountainFrame, origin: string | number, phase: 'down' | 'up' | 'cancel') {
    const p = f.event.data.crew[f.me]
    if (!p || p.finish) return false
    if (phase === 'down') {
      if (this.waterPress !== undefined) return true
      this.waterReset = false
      this.waterPress = origin
      f.sound('tap')
      f.send('water:down')
      return true
    }
    if (this.waterPress !== origin) return false
    this.waterPress = undefined
    f.send('water:' + phase)
    return true
  }
  private release = () => {
    this.waterReset = true
    if (this.waterPress !== undefined && this.frame) this.stroke(this.frame, this.waterPress, 'cancel')
    this.waterPress = undefined
    if (this.stick) this.frame?.axis(0, 0)
    this.stick = undefined
  }
  cancelInputs() {
    this.release()
    this.tricks?.cancel()
  }
  constructor(stop: number) {
    const r = runAt(stop)
    if (park(r)) this.tricks = new FreestylePad()
    this.how = [r.goal + ' · Score 60 to pass', this.help(r, false)]
    if (typeof window !== 'undefined') window.addEventListener('blur', this.release)
  }
  private help(r: Run, touch: boolean) {
    const controls = flight(r)
      ? touch
        ? 'Stick to steer & climb'
        : 'WASD to steer & climb'
      : touch
        ? 'Drag to steer'
        : 'A / D to steer'
    if (water(r)) {
      const key = touch ? 'the button' : 'Space'
      const drive = touch ? 'stick up' : 'W'
      return (
        controls +
        ' · Hold ' + key +
        (r.stop === 53
          ? ' and release on gold. Add ' + drive + ' at the crest for air.'
          : ' to the ramp. Release on gold in the air. Centre to land.')
      )
    }
    if (park(r))
      return (
        controls +
        (touch
          ? ' · Hold, then flick at takeoff. Link another in the air. Gold ramps pay extra.'
          : ' · Hold Space. J grabs, L spins. Land on the gold line for extra points.')
      )
    if (r.stop === 57)
      return controls + (touch ? ' · Tap Kick on gold.' : ' · Space kicks on gold.') + ' Dodge red blocks. Land level.'
    if (flight(r))
      return controls + ' · ' + (touch ? 'Tap' : 'Space') + ' on gold to ' +
        (r.stop === 58 ? 'ride the lift.' : 'roll for speed.') + ' Flare at the beach.'
    return (
      controls +
      ' · ' +
      (touch ? 'Tap ' : 'Space to ') +
      r.action.toLowerCase() +
      (jumps(r) ? ' in the air' : ' on gold')
    )
  }
  private fire(f: MountainFrame) {
    const d = f.event.data
    const p = d.crew[f.me]
    if (!p || p.finish) {
      const enabled = d.crew.flatMap((a, i) => (a && !a.finish ? [i] : []))
      if (enabled.length) this.watch = enabled[(enabled.indexOf(this.watch) + 1) % enabled.length]
      return
    }
    if (f.time - this.call < 260 || !canMove(runAt(d.stop), p, f.time)) return
    this.call = f.time
    f.send('move')
    f.sound('tap')
  }
  key(f: MountainFrame, code: string, down: boolean) {
    if (this.tricks && !f.event.data.crew[f.me]?.finish) return this.tricks.key(f, code, down)
    if (
      water(runAt(f.event.data.stop)) &&
      ['Space', 'Enter', 'KeyE', 'ShiftLeft', 'ShiftRight'].includes(code)
    ) {
      if (this.stroke(f, code, down ? 'down' : 'up')) return
    }
    if (!down) return
    if (['Space', 'Enter', 'KeyE', 'ShiftLeft', 'ShiftRight'].includes(code)) this.fire(f)
  }
  pointer(f: MountainFrame, q: TouchPoint) {
    const { stick, action } = layout(f)
    const near = (g: { x: number; y: number; r: number }, pad = 10) =>
      Math.hypot(q.x - g.x, q.y - g.y) <= g.r + pad
    if (!f.event.data.crew[f.me]?.finish && this.tricks?.pointer(f, q, action)) return
    const surf = water(runAt(f.event.data.stop))
    if (surf && (q.type === 'up' || q.type === 'cancel') && this.stroke(f, q.id, q.type)) return
    if (q.type === 'down') {
      if (f.event.data.crew[f.me]?.finish) {
        this.fire(f)
        return
      }
      if (!this.tricks && (near(action, 18) || (q.x > f.w * 0.73 && q.y > f.h * 0.52))) {
        if (!surf || !this.stroke(f, q.id, 'down')) this.fire(f)
        return
      }
      if (this.stick) return
      const at = near(stick) ? stick : q
      this.stick = { id: q.id, x: at.x, y: at.y, dx: 0, dy: 0 }
    }
    const aim = this.stick
    if (!aim || aim.id !== q.id) return
    if (q.type === 'up' || q.type === 'cancel') {
      // Steering and preloading can end in either order on a phone.
      // Releasing the thumb to level out must not cancel the other hand.
      this.stick = undefined
      f.axis(0, 0)
      return
    }
    const axis = (x: number) => (Math.abs(x) < 5 ? 0 : clamp(x / (stick.r * 0.732)))
    aim.dx = axis(q.x - aim.x)
    aim.dy = axis(aim.y - q.y)
    f.axis(aim.dx, aim.dy)
  }
  draw(f: MountainFrame) {
    const d = f.event.data,
      r = runAt(d.stop)
    this.frame = f
    const mine = d.crew[f.me]
    // Settings and the phone can swallow both the keyup and the first
    // cancellation. Discard any orphaned charge when control returns.
    if (this.waterReset && !f.interrupted && water(r)) {
      if (this.waterPress === undefined && mine?.press !== undefined) f.send('water:cancel')
      this.waterReset = false
    }
    if (!mine?.finish) this.watch = -1
    if (mine?.finish && this.stick) this.release()
    if (this.watch >= 0 && (!d.crew[this.watch] || d.crew[this.watch]?.finish))
      this.watch = d.crew.findIndex((p) => !!p && !p.finish)
    const focus = this.watch >= 0 ? this.watch : mine ? f.me : d.crew.findIndex((p) => !!p)
    if (focus < 0) return
    if (!this.scene || this.sceneSeed !== d.seed) {
      this.scene?.dispose()
      this.how = [r.goal + ' · Score 60 to pass', this.help(r, f.touch)]
      this.sceneSeed = d.seed
      this.scene = new AlpineScene(f, focus)
      this.call = this.stamp = -1e6
    }
    const guide = this.scene.draw(f, focus, f.firstPerson ?? true)
    const p = guide.me
    if (this.stamp !== p.at && p.moment && f.time >= p.at) {
      this.stamp = p.at
      if (f.time - p.at < 410)
        f.sound(
          p.finish
            ? 'win'
            : p.moment === 'edge' || p.moment === 'bail' || p.moment === 'miss'
              ? 'bad'
              : p.moment === 'launch'
                ? 'go'
                : 'good',
        )
    }
    this.sound.draw(r, p, f.time)
    hud(f, guide, focus, this.stick, this.tricks)
    this.tricks?.guide(f)
  }
  dispose() {
    this.release()
    this.scene?.dispose()
    this.sound.dispose()
    if (typeof window !== 'undefined') window.removeEventListener('blur', this.release)
  }
}
export default function alpine(stop = 53): GameView<AlpineState> {
  return new Alpine(stop)
}
