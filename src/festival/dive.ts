import type { GameView, TouchPoint } from './view'
import { effectsContext, prefs } from '../audio'
import { FlightAudio } from './dive-audio'
import { airRadius, leapBy, steerAt } from '../../shared/festival/dive-course'
import { readyAt, type DiveState } from '../../shared/festival/dive'
import { FlightScene, frameSize, type Flight } from './dive-scene'
import { overlay, stickAt, type Steering } from './dive-ui'

interface Contact {
  id: number
  pad: boolean
  start: number
  fromX: number
  fromY: number
  moved: boolean
  goal?: { x: number; z: number }
  x: number
  y: number
}
export default function create(): GameView<DiveState> {
  let scene: FlightScene | undefined
  let target: Contact | undefined
  let sent = -1000
  let aimed = -1000
  let previous:
    | { time: number; jump: number; hit: number; wave: number; out: number; roll: number; winner: number }
    | undefined
  const keys = new Set<string>()
  const aim: Steering = { x: 0, z: 0 }
  const audio = new FlightAudio()

  function release(f: Flight) {
    if (target) f.axis(0, 0)
    target = undefined
    aim.x = aim.z = 0
    aim.goal = undefined
  }
  function move(f: Flight) {
    const d = f.event.data,
      p = d.crew[f.me],
      finger = target
    if (!p || p.out || p.locked || d.winner >= 0 || f.time < steerAt) {
      release(f)
      return
    }
    if (!finger || !scene) {
      aim.goal = p.aim
      aim.x =
        Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'))
      aim.z =
        Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp'))
      return
    }
    if (finger.pad) {
      aim.goal = undefined
      const q = stickAt(scene.frame, f)
      aim.x = (finger.x - q.x) / (q.r * 0.712)
      aim.z = (finger.y - q.y) / (q.r * 0.712)
    } else {
      // Capture one point per tap. Otherwise the target runs away from
      // the player every time the camera moves toward it.
      const goal = (finger.goal ??= scene.ground(finger.x, finger.y))
      const fraction = Math.min(1, airRadius / Math.max(0.001, Math.hypot(goal.x, goal.z)))
      const x = goal.x * fraction,
        z = goal.z * fraction
      aim.goal = { x, z }
      // Aim for the point beneath the finger. Brake before reaching it.
      aim.x = (x - p.x - p.vx * 0.072) / 0.915
      aim.z = (z - p.z - p.vz * 0.072) / 0.915
    }
    const length = Math.max(1, Math.hypot(aim.x, aim.z))
    aim.x /= length
    aim.z /= length
    f.axis(aim.x, -aim.z)
  }
  function press(f: Flight) {
    const d = f.event.data,
      p = d.crew[f.me]
    if (!p || p.out || p.locked || d.winner >= 0 || f.time - sent < 166 || f.time < 0) return
    if (p.jump < 0 && f.time <= leapBy) {
      f.send('jump')
      sent = f.time
    } else if (p.jump >= 0 && f.time >= steerAt && f.time >= readyAt(p, f.event.edges[f.me] ?? 0)) {
      f.send('roll')
      sent = f.time
    }
  }
  function pointer(f: Flight, e: TouchPoint) {
    if (e.type === 'down') {
      const p = f.event.data.crew[f.me]
      if (!p || p.locked || p.out || f.event.data.winner >= 0) return
      if (f.time < steerAt) {
        press(f)
        return
      }
      const l = scene?.frame ?? frameSize(f.w, f.h)
      if (Math.hypot(e.x - l.rollX, e.y - l.rollY) <= l.buttonRadius + 9) {
        press(f)
        return
      }
      if (target) return
      const s = stickAt(l, f)
      const pad = (f.touch || !l.wide) && Math.hypot(e.x - s.x, e.y - s.y) <= s.r + 15
      target = { x: e.x, y: e.y, id: e.id, pad, start: f.time, fromX: e.x, fromY: e.y, moved: false }
      move(f)
    } else if (target && target.id === e.id) {
      if (e.type === 'up' || e.type === 'cancel') {
        const point =
          e.type === 'up' && !target.pad && !target.moved && f.time - target.start < 274
            ? aim.goal
            : undefined
        release(f)
        if (point && f.time - aimed >= 150) {
          f.send('aim:' + Math.round(point.x * 100) + ':' + Math.round(point.z * 100))
          aimed = f.time
        }
      } else {
        target.x = e.x
        target.y = e.y
        target.goal = undefined
        if (Math.hypot(e.x - target.fromX, e.y - target.fromY) > 11) target.moved = true
        move(f)
      }
    }
  }
  function sound(f: Flight) {
    const d = f.event.data,
      p = d.crew[f.me]
    if (previous && p && f.time > previous.time) {
      if (d.winner >= 0 && previous.winner < 0) f.sound('win')
      else if ((p.out && !previous.out) || p.hit > previous.hit) f.sound('hit')
      else if ((p.jump >= 0 && previous.jump < 0) || p.roll > previous.roll) f.sound('go')
      else if (previous.wave < d.wave && !p.out) f.sound('good')
    }
    if (p)
      previous = {
        time: f.time,
        jump: p.jump,
        hit: p.hit,
        wave: d.wave,
        out: p.out,
        roll: p.roll,
        winner: d.winner,
      }
  }
  return {
    how: [
      'Dodge red. Fly through green rings.',
      'Steer with WASD, drag or tap the radar. Space jumps, then rolls.',
    ],
    draw(f) {
      scene ??= new FlightScene(f)
      const wave = scene.render(f)
      audio.update(effectsContext(), prefs.effects, f.time, scene.view, f.event.data.crew[scene.actor].roll)
      move(f)
      sound(f)
      overlay(f, scene, wave, aim)
    },
    key(f, code, down) {
      if (!down) {
        keys.delete(code)
        return
      }
      if (code === 'Space' || code === 'Enter') {
        press(f)
        return
      }
      if (
        ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'].includes(code)
      ) {
        release(f)
        keys.add(code)
      }
    },
    pointer,
    dispose() {
      audio.dispose()
      scene?.dispose()
      scene = target = previous = undefined
      keys.clear()
    },
  }
}
