import { effectsOutput } from '../audio'
import { effectsContext, prefs, sound } from '../audio'
import type { Contact } from '../../shared/festival/golf'

/** Tiny one-shot envelopes share the game audio context and effects volume.
 * The attack of the metal note lines up with contact after the take-back. */
export function golfImpact(cue: Contact | 'putt', strength = 1, delay = 0) {
  const ctx = effectsContext()
  if (!ctx || ctx.state !== 'running' || document.hidden || !prefs.effects) return
  const start = ctx.currentTime + delay
  const note = (
    pitch: number,
    end: number,
    volume: number,
    duration: number,
    wait = 0,
    shape: OscillatorType = 'sine',
  ) => {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain()
    const t = start + wait
    osc.type = shape
    osc.frequency.setValueAtTime(pitch, t)
    osc.frequency.exponentialRampToValueAtTime(end, t + duration)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.linearRampToValueAtTime(volume * prefs.effects * 0.0014, t + 0.002)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    osc.connect(gain).connect(effectsOutput(ctx))
    osc.start(t)
    osc.stop(t + duration + 0.005)
  }
  if (cue === 'putt') {
    const v = 0.49 + Math.sqrt(strength) * 0.51
    note(412, 168, v * 0.89, 0.068, 0, 'triangle')
    note(1294, 1163, 0.47 * v, 0.083)
    note(2709, 2586, 0.236 * v, 0.045)
  } else if (cue === 'cup' || cue === 'lip') {
    const clink = (wait: number, s: number, volume: number) => {
      note(664 * s, 511 * s, 0.59 * volume, 0.076, wait, 'triangle')
      note(1104 * s, 976 * s, 0.362 * volume, 0.067, wait)
      note(209 * s, 133 * s, 0.652 * volume, 0.104, wait)
    }
    clink(0, 1, 1)
    if (cue === 'cup') {
      clink(0.059, 0.775, 0.69)
      clink(0.112, 0.613, 0.413)
    }
  } else if (cue === 'rail' || cue === 'sweep') {
    note(234, 92, 0.62, 0.128, 0, 'triangle')
    note(638, 315, 0.388, 0.057)
  } else if (cue === 'spring') {
    note(513, 1256, 0.608, 0.116)
    note(1248, 374, 0.28, 0.148, 0.084)
  } else if (cue === 'ramp') {
    note(226, 840, 0.48, 0.133, 0, 'triangle')
    note(618, 1396, 0.26, 0.225, 0.036)
  } else if (cue === 'land') {
    note(128, 64, 0.55, 0.126, 0, 'triangle')
    note(381, 216, 0.33, 0.063)
  } else if (cue === 'ice') {
    note(923, 1066, 0.31, 0.216)
    note(1391, 1606, 0.18, 0.19, 0.059)
  } else if (cue === 'sand') {
    note(106, 72, 0.51, 0.212, 0, 'triangle')
  } else if (cue === 'splash') sound('splash')
}
