import type { ParkState } from '../../shared/festival/skate'
import { moveName, flickKeys, type Stroke } from '../../shared/festival/flick'
import { cap, entries, groundAt, nearby, across, forward, direction } from '../../shared/festival/park-layout'
import {
  holdPower,
  closestSpin,
  gravity,
  pumpWindow,
  spinError,
  cleanAngle,
  comboMs,
  type Rider,
} from '../../shared/festival/skater'
import type { GameView, ViewFrame, TouchPoint } from './view'
import { parkScene } from './skate-rider'
import { FlickPad, gesturePad, steerPad, within } from './flick-pad'
import { book, buttons, drawButton, inside, type Page } from './skate-book'
import { cream, aqua, gold, warn, deep, dark, panel, loading, text } from './sports-hud'

type Frame = ViewFrame<ParkState>
const { abs, cos, sin, max, min, PI } = Math
export function approach(p: Rider, touch = false) {
  const at = groundAt(p.x, p.z)
  if (at.part?.kind === 'pipe' || at.part?.kind === 'quarter') {
    const q = at.part
    if (p.speed > 2.3) {
      if (pumpWindow(q, at.d, p.yaw))
        return p.driving
          ? touch
            ? 'Release and push up'
            : 'Release and tap W'
          : touch
            ? 'Push up to pump!'
            : 'Tap W to pump!'
      const ahead = at.d + cos(p.yaw - direction(q)) * p.speed * 0.29
      if (pumpWindow(q, ahead, p.yaw))
        return p.driving
          ? touch
            ? 'Ease off the pad to pump'
            : 'Release W to set up a pump'
          : 'Pump at the bottom'
    }
    return at.part.name + ' · pop up the wall'
  }
  if (at.part?.kind === 'stairs' && at.d < 0) return at.part.name + ' · pop off the top'
  if (at.part?.kind === 'gap') return 'Dock gap · pop before the stripe'
  for (let d = 1; d < 10; d += 1) {
    const x = p.x + d * sin(p.yaw),
      z = p.z - d * cos(p.yaw)
    for (const q of nearby(x, z)) {
      if (q.kind !== 'box' && q.kind !== 'rail') continue
      if (abs(across(q, x, z)) > q.wide + 0.43) continue
      if (forward(q, x, z) < q.start || forward(q, x, z) > q.end) continue
      if (abs(cos(direction(q) - p.yaw)) < 0.66) return 'Pop over the ' + q.name.toLowerCase()
      return q.name + ' • ' + d + ' m · pop onto it'
    }
  }
  return at.part?.name ?? ''
}
function summary(f: Frame, p: Rider) {
  const { ctx: c, time: t, touch, w, h } = f
  const { margin, flat, scoreWidth: width } = buttons(f)
  const goal = f.event.data.goal
  const start = margin + width * 0.5
  const narrow = width < 177
  panel(c, start, margin + (flat ? 20.5 : 23), width, flat ? 41 : 46, deep, 11)
  const goldTarget = Math.ceil(1.5 * goal)
  const goldRun = p.points >= goldTarget,
    passed = p.points >= goal
  const target = passed ? goldTarget : goal
  const score = goldRun
    ? '★ ' + p.points
    : (passed ? '✓ ' : '') + p.points + ' / ' + (passed && narrow ? '★' : '') + target
  text(
    c,
    (narrow ? '' : goldRun ? 'GOLD  ' : passed ? 'NEXT ★  ' : 'SCORE  ') + score,
    start,
    margin + (flat ? 14 : 16),
    width - 17,
    flat ? 19 : 22,
    goldRun ? gold : passed ? aqua : cream,
  )
  loading(c, start, margin + (flat ? 32 : 35), width - 21, 5, p.points / target, passed ? gold : aqua)
  const track = p.air || p.grind >= 0 || p.manual || (p.reason && t - p.noteAt < 1410)
  const name = entries[p.reset].name
  const focus = p.air
    ? [closestSpin(p) ? closestSpin(p) + '°' : '', p.began >= 0 ? moveName(p.move, p.nose) : 'Air', p.grab]
        .filter(Boolean)
        .join(' ')
    : p.style
  const textAt = p.streak > 1 ? '  ×' + p.streak : ''
  const quick = p.placed >= 0 && t - p.placed < 1390
  const prompt =
    t < 0
      ? ''
      : p.speed < 0.98
        ? touch
          ? 'Push up on the left pad'
          : 'Hold W to push'
        : t < 1950
          ? touch
            ? 'Hold POP • flick ↖ to kickflip'
            : 'Hold Space, tap J to kickflip'
          : approach(p, touch)
  // Aim for the deck's next contact, including uneven terrain. Start the
  // prompt just before the release window to allow for human reaction time.
  let release = false
  if (p.air && p.grab && !p.released && p.held > 55) {
    const d = p.speed * 0.23
    const floor = groundAt(p.x + d * sin(p.yaw), p.z - d * cos(p.yaw)).h
    const eta = (p.vy + Math.sqrt(p.vy ** 2 + 2 * gravity * max(0, p.y - floor))) / gravity
    release = eta < 0.451 && eta > 0.076
  }
  const msg =
    (release ? (touch ? 'Release Grab' : 'Release E') + ' · ' + p.grab : focus) ||
    (!p.load && track && p.reason + (p.bank ? '  +' + p.bank + textAt : '')) ||
    (!p.load && (quick ? name : prompt))
  const y = flat ? margin + 64 : margin + 76
  const panelW = min(w - margin * 2, max(141, String(msg).length * (flat ? 7.2 : 9.4) + 41))
  if (msg && t >= 170) {
    panel(c, w / 2, y, panelW, flat ? 29 : 37, deep, 11)
    text(
      c,
      String(msg),
      w / 2,
      y,
      panelW - 15,
      flat ? 16 : 21,
      p.stun > t ? warn : track && !focus && p.bank ? aqua : gold,
    )
  }
  const balance = p.manual || p.grind >= 0
  if (balance || (p.air && abs(p.spin) > 0.14)) {
    const x = w / 2,
      b = y + (flat ? 27 : 33)
    const err = balance ? p.balance : spinError(p) / (PI * 0.5)
    panel(c, x, b, 164, 18, deep, 9)
    panel(c, x, b, balance ? 79 : (146 * cleanAngle) / (PI * 0.5), 7, '#278b72', 3)
    panel(c, x + err * 73, b, 8, 14, abs(err) > 0.6 ? warn : cream, 3)
  } else if (p.streak > 1 && t < p.until) {
    const size = min(127, width)
    const at = margin + (flat ? 62 : 68)
    const overlaps = !!msg && (w - panelW) * 0.5 < margin + size + 5
    if (overlaps) {
      const left = start - width * 0.5 + 10.5
      loading(
        c,
        left + (width - 21) * 0.5,
        margin + (flat ? 40 : 44),
        width - 21,
        3,
        (p.until - t) / comboMs,
        aqua,
      )
      return
    }
    panel(c, margin + size * 0.5, at, size, 31, deep, 8)
    text(c, p.streak + ' IN A ROW', margin + size * 0.5, at - 4, size - 15, 15, aqua)
    loading(c, margin + size * 0.5, at + 8, size - 16, 3, (p.until - t) / comboMs, gold)
  }
}
export default function skate(): GameView<ParkState> {
  let scene: ReturnType<typeof parkScene> | undefined,
    reset = true
  let page: Page = '',
    stick = -1,
    grab = -1,
    manual = -1,
    x = 0,
    y = 0
  const keys = new Set<string>(),
    pad = new FlickPad()
  let selected: Stroke = 'pop',
    pending = false
  function axis(f: Frame) {
    f.axis(page ? 0 : x, page ? -1 : y, grab >= 0)
  }
  function cancel(f: Frame) {
    reset = true
    stick = grab = manual = -1
    pending = false
    x = y = 0
    keys.clear()
    pad.done()
    axis(f)
  }
  function sheet(f: Frame, k: string) {
    if (k === 'book' || k === 'riding' || k === 'map' || k === 'close') {
      page = (k === 'close' || k === page ? '' : k) as Page
    } else {
      page = ''
      f.send(k)
    }
    cancel(f)
    f.sound('tap')
  }
  function fire(f: Frame, key: Stroke, nose = false) {
    f.send((nose ? 'nose:' : 'pop:') + key)
    pending = false
    selected = 'pop'
  }
  function stickMove(f: Frame, p: TouchPoint) {
    const q = buttons(f).steer
    const dx = (p.x - q.x) / (q.r * 0.72),
      dy = (q.y - p.y) / (q.r * 0.72)
    const amount = (v: number) => Math.sign(v) * cap((abs(v) - 0.15) / 0.82)
    x = amount(dx)
    y = amount(dy)
    axis(f)
  }
  return {
    get readingGuide() {
      return page !== ''
    },
    how: [
      'Build a line. Pop onto a rail or off a ramp.',
      'Push forward to ride. Hold POP or Space, then flick or release.',
    ],
    key(f, k, down) {
      if (down) {
        if (keys.has(k)) return
        if (k === 'KeyH' || k === 'KeyQ' || k === 'KeyR' || k === 'KeyB') {
          sheet(f, k === 'KeyH' ? 'book' : k === 'KeyQ' ? 'map' : k === 'KeyB' ? 'riding' : 'retry')
          return
        }
        if (/^Digit[0-9]$/.test(k)) {
          sheet(f, 'spot:' + ((Number(k.slice(-1)) || 10) - 1))
          return
        }
        if (page) {
          if (k === 'Escape' || k === 'Space') sheet(f, 'close')
          return
        }
        keys.add(k)
        if (k === 'KeyM') f.send('tail')
        if (k === 'Space' && !pending) {
          pending = true
          selected = 'pop'
          f.send('load')
        }
        const move = flickKeys[k]
        if (move) {
          if (pending) {
            selected = move
            fire(f, selected, keys.has('KeyN'))
          } else fire(f, move, keys.has('KeyN'))
        }
      } else {
        if (k === 'Space' && pending) fire(f, selected, keys.has('KeyN'))
        if (k === 'KeyM' && keys.has(k)) f.send('flat')
        keys.delete(k)
      }
    },
    pointer(f, p) {
      const { id, type } = p,
        b = buttons(f)
      if (type === 'down') {
        if (page) {
          const k = book(f, page, false).find((o) => inside(o, p))?.key
          if (k) sheet(f, k)
          else if (p.y < 27 || p.y > f.h - 27) sheet(f, 'close')
          return
        }
        const hit = b.top.find((o) => inside(o, p))
        if (hit) {
          sheet(f, hit.key)
          return
        }
        if (inside(b.hold[0], p)) {
          grab = id
          axis(f)
          return
        }
        if (inside(b.hold[1], p)) {
          manual = id
          f.send('tail')
          return
        }
        if (stick < 0 && within(p, b.steer, 16) && f.touch) {
          stick = id
          stickMove(f, p)
          return
        }
        if (pad.finger < 0) {
          pad.start(p, b.pad)
          f.send('load')
        }
      } else if (type === 'move') {
        if (id === stick) stickMove(f, p)
        if (id === pad.finger) pad.track(p)
      } else {
        if (id === stick) {
          stick = -1
          x = y = 0
          axis(f)
        }
        if (id === grab) {
          grab = -1
          axis(f)
        }
        if (id === manual) {
          manual = -1
          f.send('flat')
        }
        if (id === pad.finger) {
          if (type === 'up') {
            pad.track(p)
            fire(f, pad.key, pad.nose || keys.has('KeyN'))
          } else f.send('relax')
          pad.done()
        }
      }
    },
    cancelInputs(f) {
      page = ''
      cancel(f)
    },
    draw(f) {
      scene ??= parkScene(f)
      scene.draw(f)
      const p = f.event.data.riders[f.me]
      if (!p) return
      if (reset && !f.interrupted && f.time >= 0) {
        if ((p.load || p.buffer) && !pending && pad.finger < 0) f.send('relax')
        if (p.tail && !keys.has('KeyM') && manual < 0) f.send('flat')
        reset = false
      }
      const { ctx: c, h, w, time: t } = f
      const b = buttons(f)
      if (!page) summary(f, p)
      if (!page) for (const button of b.top) drawButton(c, button)
      if (page) {
        book(f, page)
        return
      }
      for (const [i, button] of b.hold.entries()) {
        button.hot = i === 0 ? grab >= 0 || keys.has('KeyE') : manual >= 0 || keys.has('KeyM')
        drawButton(c, button)
      }
      if (f.touch) steerPad(c, b.steer, x, y, stick >= 0)
      else {
        const panelW = min(351, w - b.pad.r * 2 - 229)
        if (panelW >= 180) {
          const bx = b.margin + panelW / 2,
            by = h - b.margin - 46
          panel(c, bx, by, panelW, 92, deep, 14)
          text(
            c,
            Math.round(p.speed * 3.6) +
              ' km/h   •   ' +
              (p.stance < 0 ? 'SWITCH' : 'REGULAR') +
              '   •   ' +
              entries[p.reset].name,
            bx,
            by - 26,
            panelW - 20,
            19,
            gold,
          )
          text(c, 'WASD   Ride     Space   Pop     R   Retry', bx, by + 1, panelW - 20, 14, cream, true)
          text(c, 'J   Kickflip    K   Heelflip    L   Pop shuvit', bx, by + 25, panelW - 20, 14, aqua, true)
        }
      }
      const label =
        pad.finger >= 0
          ? moveName(pad.key, pad.nose)
          : pending
            ? 'LOAD'
            : p.buffer
              ? 'NEXT'
              : p.air
                ? 'FLICK'
                : 'POP'
      gesturePad(c, b.pad, pad, label, f.touch ? (p.air ? 'Trick' : 'Flick') : 'Space', holdPower(p, t))
    },
    dispose() {
      scene?.dispose()
    },
  }
}
