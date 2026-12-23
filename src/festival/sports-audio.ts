import { effectsOutput } from '../audio'
import { effectsContext, prefs } from '../audio'

// Each cue is a short, self-ending voice on the game's unlocked effects bus.
type Cue =
  | 'net'
  | 'rim'
  | 'throw'
  | 'weight'
  | 'press'
  | 'climb'
  | 'slip'
  | 'pearl'
  | 'crab'
  | 'pop'
  | 'grind'
  | 'bail'
  | 'bell'
  | 'wheels'
export function cue(name: Cue) {
  const ctx = effectsContext()
  if (!ctx || ctx.state !== 'running' || !prefs.effects || document.hidden) return
  const master = Math.min(1, prefs.effects / 100)
  function note(
    from: number,
    to: number,
    duration: number,
    amp: number,
    delay = 0,
    wave: OscillatorType = 'sine',
  ) {
    const t = ctx!.currentTime + delay
    const osc = ctx!.createOscillator(),
      gain = ctx!.createGain()
    osc.type = wave
    osc.frequency.setValueAtTime(from, t)
    osc.frequency.exponentialRampToValueAtTime(to, t + duration)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.linearRampToValueAtTime(amp * master, t + 0.009)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    osc.connect(gain).connect(effectsOutput(ctx!))
    osc.start(t)
    osc.stop(t + duration + 0.02)
  }
  function air(start: number, end: number, duration: number, amp: number, delay = 0) {
    const t = ctx!.currentTime + delay
    const src = ctx!.createBufferSource(),
      filter = ctx!.createBiquadFilter(),
      gain = ctx!.createGain()
    src.buffer = ctx!.createBuffer(1, Math.floor(duration * ctx!.sampleRate), ctx!.sampleRate)
    const values = src.buffer.getChannelData(0)
    for (let i = 0; i < values.length; i++) values[i] = 2 * Math.random() - 1
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(start, t)
    filter.frequency.exponentialRampToValueAtTime(end, t + duration)
    filter.Q.value = 0.8
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.linearRampToValueAtTime(amp * master, t + duration * 0.17)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    src.connect(filter).connect(gain).connect(effectsOutput(ctx!))
    src.start(t)
  }
  switch (name) {
    case 'throw':
      air(630, 1640, 0.24, 0.116)
      break
    case 'net':
      air(3800, 1500, 0.42, 0.19)
      note(154, 75, 0.135, 0.158)
      note(880, 880, 0.22, 0.057, 0.088)
      break
    case 'rim':
      note(478, 415, 0.33, 0.084)
      note(1278, 1055, 0.22, 0.053)
      note(170, 76, 0.284, 0.15, 0.185)
      break
    case 'weight':
      note(104, 42, 0.25, 0.25)
      note(556, 466, 0.5, 0.08, 0.04)
      note(1131, 944, 0.43, 0.055, 0.07)
      air(2163, 1368, 0.21, 0.18)
      break
    case 'press':
      note(105, 145, 0.12, 0.12, 0, 'triangle')
      air(250, 547, 0.182, 0.11)
      break
    case 'climb':
      air(1200, 3350, 0.315, 0.164)
      note(245, 120, 0.139, 0.135)
      break
    case 'slip':
      air(1500, 210, 0.341, 0.23)
      note(247, 102, 0.326, 0.116)
      break
    case 'pearl':
      note(646, 646, 0.17, 0.103)
      note(967, 967, 0.34, 0.078, 0.052)
      break
    case 'crab':
      note(233, 201, 0.16, 0.107, 0, 'triangle')
      note(410, 337, 0.102, 0.088, 0.031)
      break
    case 'pop':
      note(257, 69, 0.127, 0.18)
      air(950, 1746, 0.28, 0.131)
      break
    case 'grind':
      air(880, 240, 0.525, 0.31)
      note(173, 59, 0.226, 0.15)
      note(254, 94, 0.183, 0.129, 0.085)
      break
    case 'wheels':
      note(157, 92, 0.095, 0.033)
      note(138, 79, 0.081, 0.021, 0.041)
      air(532, 417, 0.213, 0.045)
      break
    case 'bail':
      air(1069, 478, 0.566, 0.372)
      note(156, 41, 0.37, 0.27)
      break
    case 'bell':
      for (const [i, hz] of [586, 738, 880, 1173].entries()) note(hz, hz, 0.429, 0.081, i * 0.076)
  }
}
