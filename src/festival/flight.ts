import { pads } from '../../shared/festival/flight-map'
import type { FlightState, Pilot } from '../../shared/festival/flight'
import type { GameView, TouchPoint } from './view'
import { buttons, inside, overlay, pick, type FlightTouch, type Mark } from './flight-hud'
import { RotorAudio, type Frame } from './flight-rig'
import { SkyRoute } from './flight-world'

const done = (p: Pilot) => p.mode === 'landed' || p.mode === 'caught'

export default function create(): GameView<FlightState> {
  let scene: SkyRoute | undefined,
    hits: Mark[] = []
  let axis: number | undefined, up: number | undefined, down: number | undefined
  let map = -1,
    follow = -1,
    pressed = -991
  let last: Pilot | undefined
  const keys = new Set<string>(),
    rotor = new RotorAudio()
  const finger: FlightTouch = { x: 0, y: 0, up: false, down: false }

  function send(f: Frame, cmd: string) {
    if (f.time - pressed < 128) return
    pressed = f.time
    f.send(cmd)
    f.sound('tap')
  }
  function update(f: Frame) {
    if (map >= 0) {
      // The shell adds its keyboard axes to our touch axes. Brake to a hover
      // while reading the chart, even if the pilot was holding W to cruise.
      const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
      f.axis(
        held('KeyA', 'ArrowLeft') - held('KeyD', 'ArrowRight'),
        held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp'),
      )
    } else {
      finger.up = up !== undefined
      finger.down = down !== undefined
      f.axis(finger.x, -finger.y, finger.up, finger.down || keys.has('Space'))
    }
  }
  function release(f: Frame) {
    axis = up = down = undefined
    finger.x = finger.y = 0
    keys.clear()
    update(f)
  }
  function aim(f: Frame, e: TouchPoint) {
    const { x, y, r } = buttons(f).stick,
      dx = e.x - x,
      dy = e.y - y
    const len = Math.max(r * 0.716, Math.hypot(dx, dy))
    finger.x = dx / len
    finger.y = dy / len
    if (Math.hypot(finger.x, finger.y) < 0.094) finger.x = finger.y = 0
    update(f)
  }
  function cycle(f: Frame) {
    const seats = f.event.data.crew
    for (let k = 1; k <= seats.length; k++) {
      const i = ((scene?.who ?? Math.max(f.me, 0)) + k) % seats.length
      if (seats[i].active && !done(seats[i])) {
        follow = i
        break
      }
    }
  }
  function action(f: Frame, id: string, e?: TouchPoint) {
    const p = f.event.data.crew[f.me]
    if (id === 'watch') {
      cycle(f)
      return
    }
    if (!p?.active || done(p)) return
    if (map >= 0) {
      const k = pads.findIndex((q) => q.id === map)
      if (id === 'map' && e) map = pick(f, e.x, e.y)
      if (id === 'prev' || id === 'next')
        map = pads[(k + (id === 'prev' ? -1 : 1) + pads.length) % pads.length].id
      if (id === 'confirm') send(f, 'pin:' + map)
      if (id === 'close' || id === 'confirm') {
        map = -1
        update(f)
      } else f.sound('tap')
      return
    }
    if (id === 'chart' && (p.mode === 'fly' || p.mode === 'lift')) {
      map = p.target
      axis = up = down = undefined
      finger.x = finger.y = 0
      update(f)
      f.sound('tap')
    } else if (id === 'call' || id === 'stamp' || id === 'align') send(f, id)
    else if (e && id === 'up' && up === undefined) {
      up = e.id
      update(f)
    } else if (e && id === 'down' && down === undefined) {
      down = e.id
      update(f)
    }
  }
  function pointer(f: Frame, e: TouchPoint) {
    if (e.type === 'up' || e.type === 'cancel') {
      if (axis === e.id) {
        axis = undefined
        finger.x = finger.y = 0
      }
      if (up === e.id) up = undefined
      if (down === e.id) down = undefined
      update(f)
    } else if (e.type === 'move') {
      if (axis === e.id) aim(f, e)
    } else {
      const hit = hits.find((b) => inside(b, e.x, e.y))
      if (hit) {
        action(f, hit.id, e)
        return
      }
      if (map >= 0) return
      const p = f.event.data.crew[f.me]
      if (!p?.active || done(p)) return
      if (p.mode === 'check') {
        action(f, 'stamp')
        return
      }
      if (e.x < f.w * 0.514 && e.y > f.h * 0.39 && axis === undefined) {
        axis = e.id
        aim(f, e)
      }
    }
  }
  return {
    how: [
      'Find the green hangar. Avoid orange beams.',
      'WASD or stick to move. Press E or tap Distract to send in the cake.',
    ],
    draw(f) {
      const pilots = f.event.data.crew,
        local = pilots[f.me]
      scene ??= new SkyRoute(f)
      if (local) {
        if (last) {
          if (local.mode === 'landed' && last.mode !== 'landed') f.sound('win')
          else if (local.mode === 'yard' && local.callAt > last.callAt) f.sound('go')
          else if (
            local.alarms > last.alarms ||
            local.misses > last.misses ||
            (local.mode === 'caught' && last.mode !== 'caught')
          )
            f.sound('bad')
          else if (
            (local.mode === 'lift' && last.mode !== 'lift') ||
            (local.mode === 'check' && last.mode !== 'check')
          )
            f.sound('go')
          else if (
            local.bags !== last.bags ||
            local.stamps > last.stamps ||
            (local.mode === 'settle' && last.mode !== 'settle')
          )
            f.sound('good')
          if ((done(local) && !done(last)) || (local.mode === 'check' && last.mode === 'yard')) {
            map = -1
            release(f)
          }
        }
        if (
          done(local) &&
          f.time - local.at > 2080 &&
          (follow < 0 || done(pilots[follow]) || !pilots[follow].active)
        )
          cycle(f)
        if (!done(local)) follow = -1
        last = { ...local }
      }
      const p = scene.draw(f, follow)
      rotor.draw(p, f.time)
      hits = overlay(f, p, scene, finger, map)
    },
    key(f, code, pressed) {
      if (pressed) keys.add(code)
      else {
        keys.delete(code)
        update(f)
        return
      }
      if (map >= 0) {
        if (code === 'ArrowLeft' || code === 'ArrowRight') action(f, code === 'ArrowLeft' ? 'prev' : 'next')
        if (code === 'Enter' || code === 'NumpadEnter') action(f, 'confirm')
        if (code === 'Escape' || code === 'KeyM') action(f, 'close')
        update(f)
        return
      }
      const p = f.event.data.crew[f.me]
      if (!p?.active || done(p)) {
        if (code === 'KeyC') action(f, 'watch')
        return
      }
      if (code === 'KeyM') action(f, 'chart')
      if (code === 'KeyR' && p.mode === 'fly') action(f, 'align')
      if (['KeyE', 'Space', 'Enter'].includes(code)) {
        if (p.mode === 'yard') action(f, 'call')
        if (p.mode === 'check') action(f, 'stamp')
      }
    },
    pointer,
    dispose() {
      rotor.dispose()
      scene?.dispose()
      scene = undefined
      keys.clear()
      hits = []
      last = undefined
    },
  }
}
