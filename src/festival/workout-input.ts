import { activeTime, bell, benchRest, rowRest, throwCycle } from '../../shared/festival/workout-rules'
import type { GymFrame } from './workout-scene'

// The display can lead the room by 100 ms. Keep the animation smooth but
// never light up a fresh action before the room will accept it.
export function stationTime(f: GymFrame, i = f.me) {
  const d = f.event.data
  const s = d.players[i]?.station
  const start = bell(d)
  const room = f.event.elapsed - start
  if (room < 0) return room
  const ready = !s
    ? 0
    : s.type === 'box'
      ? s.ready
      : s.at + (s.type === 'row' ? rowRest : s.type === 'wall' ? throwCycle : benchRest)
  return room < ready ? Math.min(f.time - start, ready - 1) : f.time - start
}

export function available(f: GymFrame) {
  const d = f.event.data
  return (
    !f.interrupted &&
    f.me >= 0 &&
    !!(d.mask & (1 << f.me)) &&
    !d.players[f.me].locked &&
    f.event.elapsed >= 0 &&
    (d.set < 0 || (stationTime(f) >= 0 && stationTime(f) < activeTime))
  )
}

// A single late input may carry through a recovery. Never repeat a punch,
// silently substitute the right glove or start a second pull from one press.
export class GymInput {
  private strike?: { key: string; set: number; at: number; expiry: number }
  private lastMove = -2000
  private lastStroke = -2000
  private stroke?: { set: number; started: boolean }
  get queued() {
    return !!this.stroke && !this.stroke.started
  }
  get pulling() {
    return !!this.stroke?.started
  }
  punch(f: GymFrame, key: string) {
    const d = f.event.data,
      s = d.players[f.me]?.station
    if (!key || s?.type !== 'box' || !available(f) || this.strike || f.time - this.lastMove < 130) return
    const t = f.event.elapsed - bell(d)
    if (t < s.ready - 125) return
    this.strike = { key, set: d.set, at: s.at, expiry: Math.max(t, s.ready) + 240 }
    this.update(f)
  }
  startRow(f: GymFrame) {
    if (this.stroke || !available(f)) return
    this.stroke = { set: f.event.data.set, started: false }
    this.update(f)
  }
  endRow(f: GymFrame, action: 'cancel' | 'release') {
    if (this.stroke?.started && this.stroke.set === f.event.data.set && available(f)) {
      this.sendRow(f, action)
    }
    this.stroke = undefined
  }
  cancel(f?: GymFrame) {
    if (f) this.endRow(f, 'cancel')
    this.strike = this.stroke = undefined
  }
  private sendRow(f: GymFrame, action: 'pull' | 'release' | 'cancel') {
    this.lastStroke = f.time
    f.send('row:' + f.event.data.set + ':' + action)
  }
  update(f: GymFrame) {
    const d = f.event.data,
      s = d.players[f.me]?.station
    if (!available(f) || !s) return this.cancel()
    const t = f.event.elapsed - bell(d)
    if (this.strike) {
      const { set, at, key, expiry } = this.strike
      if (s.type !== 'box' || d.set !== set || s.at !== at || t > expiry) this.strike = undefined
      else if (t >= s.ready) {
        this.strike = undefined
        this.lastMove = f.time
        f.send('box:' + set + ':' + key)
      }
    }
    if (s.type !== 'row' || this.stroke?.set !== d.set) this.stroke = undefined
    if (s.type !== 'row') return
    // If a blocked overlay intercepted the cancel command, clean up the
    // orphan on resume. Allow time for a normal release to arrive first.
    if (s.held >= 0 && !this.pulling && f.time - this.lastStroke > 160) this.sendRow(f, 'cancel')
    if (this.stroke && !this.stroke.started && s.held < 0 && t >= s.at + rowRest) {
      this.stroke.started = true
      this.sendRow(f, 'pull')
    }
  }
}
