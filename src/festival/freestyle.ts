import {keys as gameKeys} from '../bindings'
import { flickKeys, type Stroke } from '../../shared/festival/flick'
import { atPeak, freestyleMove, linkOffer, loadCharge, type Freestyle } from '../../shared/festival/freestyle'
import {
  marker,
  parkFeature,
  railRide,
  runAt,
  curve,
  clamp,
  type Run,
} from '../../shared/festival/alpine-course'
import type { Rider } from '../../shared/festival/alpine'
import { FlickPad, gesturePad, within, type Wheel } from './flick-pad'
import { panel, text, cream, gold, aqua, warn, dark, deep, loading } from './sports-hud'
import type { MountainFrame } from './alpine-rider'
import type { TouchPoint } from './view'
const { abs, min, max } = Math
const tricks: Stroke[] = ['pop', 'kick', 'heel', 'shove', 'front', 'varial', 'hard', 'tre', 'laser']
const gestures = ['Tap', '↖', '↗', '←', '→', '↓ ← ↑', '↓ → ↑', '↓ ← ↗', '↓ → ↖']
const keys = ['Space', 'J', 'K', 'L', 'O', 'U', 'Y', 'T', 'G']
const button = (o: Wheel) => ({ x: o.x, y: o.y - o.r - 32, w: 96, h: 42 })
const moveName = (r: Run, slide: boolean, key: Stroke) => freestyleMove(r, slide, key).name
export const setName = (r: Run, set: Freestyle) =>
  set.moves.map((key) => moveName(r, set.slide, key)).join(' + ')
export class FreestylePad {
  private wheel = new FlickPad()
  private open = false
  get readingGuide() {
    return this.open
  }
  private openGuide(f: MountainFrame) {
    this.cancel()
    this.open = true
    f.send('reset')
  }
  private charging = false
  private recent = -3000
  private reset = true
  cancel() {
    this.open = false
    this.wheel.done()
    this.charging = false
    this.reset = true
  }
  private send(f: MountainFrame, key: Stroke) {
    this.recent = f.time
    this.charging = false
    f.send('style:' + key)
    f.sound('tap')
  }
  key(f: MountainFrame, k: string, down: boolean) {
    if (k === 'KeyH' && down) {
      if (this.open) this.open = false
      else this.openGuide(f)
      return
    }
    if (this.open && down) {
      this.open = false
      return
    }
    if (k === 'Space' || k === 'Enter') {
      if (down && !this.charging) {
        this.charging = true
        f.send('charge')
      } else if (!down && this.charging) this.send(f, 'pop')
    } else if (down && flickKeys[k]) this.send(f, flickKeys[k])
    else if (down && (k === 'KeyE' || k === 'ShiftLeft')) this.send(f, 'pop')
  }
  pointer(f: MountainFrame, p: TouchPoint, o: Wheel) {
    if (p.type === 'down') {
      if (this.open) {
        this.open = false
        return true
      }
      const b = button(o)
      if (abs(p.x - b.x) <= b.w / 2 && abs(p.y - b.y) <= b.h / 2) {
        this.openGuide(f)
        return true
      }
      if ((!within(p, o, 16) && (p.x < f.w * 0.63 || p.y < f.h * 0.38)) || this.wheel.finger >= 0)
        return false
      this.wheel.start(p, o)
      f.send('charge')
      return true
    }
    if (p.id !== this.wheel.finger) return false
    if (p.type === 'move') this.wheel.track(p)
    else {
      if (p.type === 'cancel') f.send('reset')
      else {
        this.wheel.track(p)
        this.send(f, this.wheel.key)
      }
      this.wheel.done()
    }
    return true
  }
  guide(f: MountainFrame) {
    if (!this.open) return
    const { ctx: c, w, h, touch } = f,
      r = runAt(f.event.data.stop)
    const width = min(w - 16, 645),
      height = min(h - 14, 500),
      top = (h - height) / 2,
      x = w / 2,
      y = top + 28,
      left = x - width / 2
    const flat = h < 395
    const row = (height - (flat ? 72 : 128)) / 9
    panel(c, x, h / 2, w, h, '#07172889', 0)
    panel(c, x, h / 2, width, height, '#0d2338fa', 15, '#9fc1d2')
    text(
      c,
      (r.stop === 55 ? 'FREESKI' : 'SNOWBOARD') + '   /   TRICK LIST',
      x,
      top + (flat ? 14 : 23),
      width - 139,
      flat ? 16 : 22,
      gold,
    )
    const cols = touch ? [0.15, 0.47, 0.82] : [0.12, 0.28, 0.53, 0.83]
    const span = touch ? [0.235, 0.34, 0.31] : [0.194, 0.125, 0.317, 0.281]
    function print(j: number, strings: string[]) {
      if (touch) strings.splice(1, 1)
      const cy = y + (flat ? 4 : 25) + (j + 1) * row
      if (j >= 0 && !(j % 2)) panel(c, x, cy, width - 15, row, '#223e52', 4)
      for (const [index, value] of strings.entries()) {
        text(
          c,
          value,
          left + width * cols[index],
          cy,
          width * span[index] - 0.012 * width,
          flat ? 12 : w < 450 ? 13 : 15,
          j < 0 ? gold : index === 0 ? aqua : cream,
          true,
        )
      }
    }
    print(-1, ['Flick', 'Key', 'Air', 'Rail / box'])
    tricks.forEach((key, j) =>
      print(j, [gestures[j], gameKeys.prompt(keys[j]), moveName(r, false, key), moveName(r, true, key)]),
    )
    if (!flat)
      text(
        c,
        'Hold for height. Link ' + (r.stop === 55 ? 'two' : 'three') + ' moves. Level out to land.',
        x,
        top + height - 39,
        width - 31,
        14,
        aqua,
        true,
      )
    text(
      c,
      f.s?.practicing ? 'Practice paused • Tap to resume' : 'Run stays live • Tap anywhere to close',
      x,
      top + height - (flat ? 11 : 16),
      width - 36,
      flat ? 11 : 13,
      cream,
      true,
    )
  }
  draw(f: MountainFrame, r: Run, p: Rider, o: Wheel) {
    if (this.reset && !f.interrupted && f.time > 0) {
      if ((p.load || p.queue || p.set?.pending) && !this.charging && this.wheel.finger < 0) f.send('reset')
      this.reset = false
    }
    const { ctx: c, time: t } = f,
      set = p.set
    const active = !!set && !set.caught
    const upcoming = parkFeature(r, p.next)
    const rail = active ? set!.slide : railRide(upcoming)
    const m = marker(r, f.event.data.seed, p.next)
    const eta = (m.s - p.s) / max(p.speed, r.pace * 0.62)
    const ready = eta < (upcoming ? 0.458 : 0.549) && eta >= 0 && p.next < r.count
    const held = this.wheel.finger >= 0
    const key = this.wheel.key
    const caption = held
      ? moveName(r, rail, key)
      : active
        ? rail
          ? 'SLIDE'
          : 'TRICK'
        : !upcoming
          ? 'PUSH'
          : ready
            ? 'POP'
            : 'LOAD'
    const charge = loadCharge(p, t)
    gesturePad(c, o, this.wheel, caption, f.touch ? 'Flick' : gameKeys.label('Space'), charge)
    if (!held) {
      const b = button(o)
      panel(c, b.x, b.y, b.w - 5, b.h - 5, deep, 10, '#b0c3d0')
      text(c, f.touch ? 'Tricks' : gameKeys.prompt('H  Tricks'), b.x, b.y, b.w - 13, 14, cream, true)
    }
    const flat = f.h < 402
    const w = min(f.w - o.r * 4 - 78, flat ? 203 : 284)
    if (w < 63) return
    const x = f.w / 2,
      y = f.h - (flat ? 65 : 89)
    const small = w < 160
    const queued = p.queue
    const begun = active && set!.moves.length
    const late = begun && set!.at + set!.duration > set!.end + 33
    const free = active && set && linkOffer(r, set, t)
    let status = '',
      tint = cream
    if (active && set) {
      if (late) {
        status = small ? 'Too late' : 'Too late to finish'
        tint = warn
      } else if (set.pending) {
        status = (small ? '+ ' : 'Next  ') + moveName(r, rail, set.pending)
        tint = aqua
      } else if (rail && abs(set.balance) > 0.6) {
        status = set.balance > 0 ? 'Lean left' : 'Lean right'
        tint = warn
      } else if (!rail && set.end - t < 422 && abs(p.vx / r.steer) > 0.44) {
        status = small ? 'Level out' : 'Level out to land'
        tint = warn
      } else if (free) {
        status = begun
          ? small
            ? 'Link!'
            : 'Link a different trick'
          : rail
            ? 'Press'
            : atPeak(set, p.jump, t)
              ? 'Peak!'
              : 'Flick now'
        tint = gold
      } else if (begun && t < set.at + set.duration) {
        status = moveName(r, rail, set.moves.at(-1)!)
        tint = aqua
      } else status = rail ? 'Balance' : 'Land flat'
    } else if (queued) {
      status = moveName(r, rail, queued.key)
      tint = aqua
    } else if (ready) {
      status = upcoming ? (small ? 'Pop now' : 'Flick at the lip') : 'Push now'
      tint = gold
    } else if (t - this.recent < 650 && t - p.move > 850 && t - p.at > 550)
      status = small ? 'Early' : 'Wait for the lip'
    else if (!small && p.next === 0 && t < r.start + 4300)
      status = f.touch ? '↖ Grab    → Spin' : gameKeys.prompt('J  Grab    L  Spin')
    if (status) {
      panel(c, x, y, w, active ? 41 : 29, deep, 10)
      text(c, status, x, y - (active ? 6 : 0), w - 8, small ? 13 : 16, tint, true)
      if (active && set) {
        const cy = y + 10
        if (set.slide) {
          panel(c, x, cy, w - 22, 4, '#76a7bd', 3)
          panel(c, x, cy, (w - 22) * 0.53, 6, '#30bd96', 4)
          panel(c, x + (w - 25) * set.balance * 0.5, cy, 7, 12, abs(set.balance) > 0.68 ? warn : cream, 3)
        } else loading(c, x, cy, w - 22, 4, (set.end - t) / (set.end - p.jump), late ? warn : aqua)
      }
    }
  }
}

// Animate a loaded crouch, each linked trick and the release towards
// the snow. Keep a level horizon in first person, even during a cork.
export function snowPose(r: Run, p: Rider, t: number, first: boolean, reduced: boolean) {
  const set = p.set
  const safe = first || reduced
  const stance = p.switch && !safe ? Math.PI : 0
  const landing = set?.caught && !set.slipped ? clamp((t - set.end) / 383, 0, 1) : 0
  const compression = Math.sin(Math.PI * Math.sqrt(landing)) * (1 - landing)
  const loaded = max(loadCharge(p, t), p.queue?.power ?? 0)
  const approach = set && !set.caught ? set.boost * (1 - curve((t - p.jump) / 117)) : loaded
  const skate = set?.landing === 'skid' ? compression : 0
  const resting = {
    yaw: stance - Math.sign(p.vx) * skate * (safe ? 0.065 : 0.28),
    tilt: 0,
    bank: 0,
    grip: 0,
    side: 0,
    splay: 0,
    crouch: max(approach * 0.78, compression * 0.67 + skate * 0.21),
    twist: 0,
    impact: compression,
    fall: 0,
  }
  if (!set || set.caught || !set.moves.length) {
    if (set?.slipped && p.moment === 'bail') {
      const down = Math.sin(Math.PI * Math.min(1, max(0, (t - p.hit) / 730)))
      resting.fall = down
      resting.crouch = max(resting.crouch, down)
      resting.bank = down * (reduced ? 0.15 : 0.61)
    }
    return resting
  }
  const key = set.moves.at(-1)!
  const m = freestyleMove(r, set.slide, key)
  const u = min(1, max(0, (t - set.at) / set.duration))
  const ease = curve(u)
  const swing = curve(u / 0.428) * curve((1 - u) / 0.324)
  const rotation = 2 * Math.PI
  if (set.slide) {
    // Keep pressure on the old end through the start of the transfer.
    // A 270 only needs a quarter-turn to ride away.
    const prior = set.moves.at(-2)
    const old = prior ? freestyleMove(r, true, prior) : undefined
    const blend = curve(u / 0.76)
    const out = curve((set.end - t) / 171)
    const mix = (a: number | undefined, b: number) => (a ?? 0) * (1 - blend) + b * blend
    const turn = mix(old?.spin, m.spin)
    const yaw = safe ? turn * 0.67 * out : (turn - (turn - Math.round(turn)) * (1 - out)) * rotation
    return {
      ...resting,
      yaw: stance + yaw,
      tilt: mix(old?.press, m.press) * out,
      bank: (mix(old?.roll, m.roll) * (safe ? 0.5 : rotation) + set.balance * 0.22) * out,
      twist: -Math.sin(yaw) * 0.41,
      crouch: max(resting.crouch, (0.48 + 0.16 * abs(set.balance)) * out * (prior ? 1 : blend)),
    }
  }
  const prior = !safe && (set.moves.at(-2) === 'laser' || set.moves.at(-3) === 'laser') ? Math.PI : 0
  const flip = safe ? m.flip * 0.38 * swing : m.flip * rotation * ease
  const roll =
    abs(m.roll) < 0.5 || safe ? m.roll * (safe ? 0.49 : rotation) * swing : m.roll * rotation * ease
  const spin = safe ? m.spin * 0.337 * swing : m.spin * rotation * ease
  const star = key === 'pop' && r.stop === 55
  const grabbing = !star && (key === 'kick' || key === 'heel' || key === 'pop')
  return {
    ...resting,
    yaw: stance + prior + spin,
    tilt: flip + m.press * swing,
    bank: roll,
    grip: grabbing ? swing : 0,
    side: key === 'kick' ? -1 : 1,
    splay: star ? swing : 0,
    // Shoulders lead into the spin and open before the bindings catch up.
    twist:
      Math.sign(m.spin) * 0.47 * Math.sin(rotation * u) +
      (key === 'heel' ? 0.38 : key === 'kick' ? -0.25 : 0) * swing,
    crouch: max(resting.crouch, (grabbing ? 0.95 : star ? 0.12 : 0.62) * swing),
  }
}
