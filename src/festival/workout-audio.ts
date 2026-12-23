import { effectsContext, effectsOutput, prefs } from '../audio'
import { activeTime, score, stars, type Athlete, type Station } from '../../shared/festival/workout-rules'
import { cue } from './sports-audio'

// Short envelopes use the game effects volume. A voice ends on its own
// even if a raid disposes of the view in the middle of a stroke.
function thud(hz: number, duration: number, delay = 0) {
  const ctx = effectsContext()
  if (!ctx || ctx.state !== 'running' || !prefs.effects || document.hidden) return
  const t = ctx.currentTime + delay
  for (const factor of [1, 3.71]) {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain()
    osc.type = factor === 1 ? 'sine' : 'triangle'
    const length = duration / Math.sqrt(factor)
    osc.frequency.setValueAtTime(hz * factor, t)
    osc.frequency.exponentialRampToValueAtTime(42 * factor, t + length)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.linearRampToValueAtTime((prefs.effects * 0.0023) / factor, t + 0.006)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
    osc.connect(gain).connect(effectsOutput(ctx))
    osc.start(t)
    osc.stop(t + length + 0.02)
  }
}

export class GymAudio {
  private stamp = ''
  private score?: number
  private marks = 0
  update(s: Station, t: number, set: number, p: Athlete) {
    // Unfinished combinations can still lose points up to the buzzer.
    const partial = s.type === 'box' && p.plan !== 'pro' && p.points[set] < 25 && t < activeTime
    const total = score(p) - (partial ? s.step : 0)
    const marks = stars(p)
    if (this.score !== undefined) {
      if ((this.score < 60 && total >= 60) || (this.score < 90 && total >= 90)) cue('bell')
      else if (marks > this.marks) cue('pearl')
    }
    this.score = total
    this.marks = marks
    const token = [set, s.at, s.type === 'row' ? s.held : s.type === 'wall' ? s.last : 0].join('/')
    if (this.stamp === token) return
    this.stamp = token
    if (s.type === 'row' && s.held >= 0 && t - s.held < 290) {
      cue('throw')
      return
    }
    if (s.type === 'wall' && s.last >= 0 && t - s.at < 795) {
      thud(182, 0.213)
      return
    }
    if (t - s.at > 380 || s.at < 0) return
    if (s.type === 'box') {
      if (!s.ok) cue('slip')
      else if (s.move === 'S') cue('throw')
      else thud(s.move === 'A' ? 203 : 154, 0.173, 0.071)
    }
    if (s.type === 'bench') cue(s.slip ? 'bail' : 'weight')
    if (s.type === 'row' && s.last < 15) cue(s.last === 12 && p.plan !== 'pro' ? 'press' : 'slip')
    if (s.type === 'wall') cue('throw')
  }
}
