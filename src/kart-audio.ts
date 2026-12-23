import { effectsOutput } from './audio'
import { effectsContext, prefs } from './audio'
import { clamp, type Driver } from '../shared/sim'
import { padLeft } from '../shared/karts'

// The synth renews a short envelope only while live race snapshots arrive.
// Pausing solo, losing the socket or leaving the race always fades the motor.
function engine(ctx: AudioContext) {
  const motor = ctx.createOscillator(),
    filter = ctx.createBiquadFilter(),
    amp = ctx.createGain()
  motor.type = 'sawtooth'
  filter.type = 'lowpass'
  filter.Q.value = 1.6
  amp.gain.value = 0
  motor.connect(filter).connect(amp).connect(effectsOutput(ctx))
  const hiss = ctx.createBufferSource(),
    tyres = ctx.createBiquadFilter(),
    skid = ctx.createGain()
  const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.29), ctx.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  hiss.buffer = noise
  hiss.loop = true
  skid.gain.value = 0
  tyres.type = 'bandpass'
  tyres.Q.value = 6
  hiss.connect(tyres).connect(skid).connect(effectsOutput(ctx))
  motor.start()
  hiss.start()
  return { ctx, motor, filter, amp, hiss, tyres, skid, end: 0, pulse: 0 }
}

let active: ReturnType<typeof engine> | undefined
export function kartAudio(p: Driver, elapsed: number) {
  const ctx = effectsContext()
  if (!ctx || ctx.state !== 'running' || !prefs.effects || document.hidden || p.finish) return
  const now = ctx.currentTime
  if (!active || active.ctx !== ctx || active.end <= now) active = engine(ctx)
  const s = active,
    c = p.circuit,
    surge = padLeft(p, elapsed),
    motion = clamp(Math.abs(p.speed) / 18, 0, 1)
  const volume = prefs.effects / 100
  const envelope = (gain: AudioParam, value: number) => {
    gain.cancelScheduledValues(now)
    gain.setTargetAtTime(value * volume, now, 0.034)
    gain.setTargetAtTime(0.00001, now + 0.138, 0.077)
  }
  s.motor.frequency.setTargetAtTime(
    49 + motion * 89 + Math.sin(elapsed * 0.02) * 1.65 + surge * 14,
    now,
    0.042,
  )
  s.filter.frequency.setTargetAtTime(215 + motion * 446, now, 0.04)
  s.tyres.frequency.setTargetAtTime(1280 + motion * 760, now, 0.05)
  envelope(s.amp.gain, 0.017 + motion * 0.017)
  envelope(s.skid.gain, (c?.drift ?? 0) * 0.064)
  s.end = now + 0.66
  s.motor.stop(s.end)
  s.hiss.stop(s.end)
  if (c && surge > 0.7 && c.turbo !== s.pulse) {
    s.pulse = c.turbo
    const chirp = ctx.createOscillator(),
      amp = ctx.createGain()
    chirp.type = 'triangle'
    chirp.frequency.setValueAtTime(c.source === 'pad' ? 218 : 310, now)
    chirp.frequency.exponentialRampToValueAtTime(1080, now + 0.22)
    amp.gain.value = 0
    amp.gain.linearRampToValueAtTime(0.055 * volume, now + 0.03)
    amp.gain.exponentialRampToValueAtTime(0.0001, now + 0.244)
    chirp.connect(amp).connect(effectsOutput(ctx))
    chirp.start(now)
    chirp.stop(now + 0.25)
  }
}
