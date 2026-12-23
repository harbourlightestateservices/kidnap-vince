import type { GameView, TouchPoint } from './view'
import { active } from '../../shared/data'
import { effectsContext, prefs } from '../audio'
import { FlightAudio } from './dive-audio'
import {
  airRadius, deployment, finals, gust, leapBy, maxWaves, steerAt, strikeAt,
} from '../../shared/festival/dive-course'
import { flareOpen, flareClose, readyAt, type DiveState } from '../../shared/festival/dive'
import { FlightScene, frameSize, type Flight } from './dive-scene'
import { overlay, stickAt, brakeAt, type Steering } from './dive-ui'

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
  let brakeFinger: number | undefined
  let sent = -1000
  let aimed = -1000
  let previous:
    | { time: number; jump: number; hit: number; wave: number; out: number; roll: number; winner: number }
    | undefined
  const keys = new Set<string>()
  const aim: Steering = { x: 0, z: 0 }
  const audio = new FlightAudio()

  const braking = () => brakeFinger !== undefined || keys.has('KeyE')
  function controls(f: Flight) {
    aim.braking = braking()
    f.axis(target ? aim.x : 0, target ? -aim.z : 0, aim.braking)
  }
  function release(f: Flight) {
    const finger = target
    target = undefined
    aim.x = aim.z = 0
    aim.goal = undefined
    if (finger) controls(f)
  }
  function cancelInputs(f: Flight) {
    const p = f.event.data.crew[f.me]
    if (p?.aim && !p.out && f.event.data.winner < 0) f.send('stop')
    brakeFinger = undefined
    keys.clear()
    release(f)
    controls(f)
  }
  function move(f: Flight) {
    const d = f.event.data,
      p = d.crew[f.me],
      finger = target
    if (!p || p.out || p.locked || d.winner >= 0 || f.time < steerAt || f.interrupted) {
      if (target || braking() || keys.size) cancelInputs(f)
      release(f)
      return
    }
    if (!finger || !scene) {
      aim.goal = keys.size ? undefined : p.aim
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
    controls(f)
  }
  function press(f: Flight) {
    const d = f.event.data,
      p = d.crew[f.me]
    if (!p || p.out || p.locked || f.interrupted || f.time - sent < 166 || f.time < 0) return
    if (d.winner >= 0) {
      const age = f.time - d.won
      if (d.winner === f.me && d.flare === undefined && age >= flareOpen && age <= flareClose) {
        f.send('flare')
        sent = f.time
      }
      return
    }
    if (p.jump < 0 && f.time <= leapBy) {
      f.send('jump')
      sent = f.time
    } else if (p.jump >= 0 && f.time >= steerAt && f.time >= readyAt(p, f.event.edges[f.me] ?? 0)) {
      f.send('roll')
      sent = f.time
    }
  }
  function pointer(f: Flight, e: TouchPoint) {
    if (f.interrupted) return
    if (e.id === brakeFinger) {
      if (e.type === 'up' || e.type === 'cancel') {
        brakeFinger = undefined
        controls(f)
      }
      return
    }
    if (e.type === 'down') {
      const p = f.event.data.crew[f.me]
      if (!p || p.locked || p.out) return
      if (f.time < steerAt || f.event.data.winner >= 0) {
        press(f)
        return
      }
      const l = scene?.frame ?? frameSize(f.w, f.h)
      const brake = brakeAt(l)
      if (Math.hypot(e.x - brake.x, e.y - brake.y) <= brake.r + 4) {
        brakeFinger ??= e.id
        controls(f)
        return
      }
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
        if (point && !braking() && f.time - aimed >= 150) {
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
    cancelInputs,
    remaining(f) {
      const d = f.event.data
      let end = f.event.duration
      if (d.winner >= 0) end = d.won + deployment
      else if (d.wave >= finals) {
        const alive = d.crew.filter((p, i) => !p.out && active(f.s.players[i])).length
        const last = Math.min(maxWaves - 1, d.wave + Math.max(0, alive - 2))
        end = strikeAt(last) + deployment
      }
      return Math.max(0, Math.min(f.event.duration, end) - Math.max(f.time, 0))
    },
    how: [
      'Dodge red. Fly through rings. Last one flying wins.',
      'WASD or radar to steer. Space rolls. Hold E against wind.',
    ],
    draw(f) {
      scene ??= new FlightScene(f)
      const wave = scene.render(f)
      const pilot = f.event.data.crew[scene.actor]
      const wind = wave ? gust(wave, f.time) : 0
      audio.update(effectsContext(), prefs.effects, f.time, scene.view, pilot.roll, wind, pilot.braking)
      move(f)
      sound(f)
      overlay(f, scene, wave, aim)
    },
    key(f, code, down) {
      if (!down) {
        if (keys.delete(code) && code === 'KeyE') controls(f)
        return
      }
      if (f.interrupted) return
      if (code === 'KeyE' && f.time >= steerAt && f.event.data.winner < 0) {
        keys.add(code)
        controls(f)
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
      brakeFinger = undefined
      keys.clear()
    },
  }
}
