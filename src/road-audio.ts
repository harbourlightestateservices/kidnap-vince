import { effectsOutput } from './audio'
import { effectsContext, prefs } from './audio'
import { clamp, rideHandling, type Body } from '../shared/sim'
import { slip } from './road-motion'

// Only keep a source alive while the local crew can hear it. A short,
// renewable release handles pauses, visibility changes and disconnects.
function create(ctx: AudioContext) {
  const motor = ctx.createOscillator(),
    resonance = ctx.createBiquadFilter(),
    torque = ctx.createGain()
  const undertone = ctx.createOscillator(),
    bass = ctx.createGain()
  motor.type = 'sawtooth'
  undertone.type = 'triangle'
  resonance.Q.value = 0.54
  torque.gain.value = bass.gain.value = 0
  motor.connect(resonance).connect(torque).connect(effectsOutput(ctx))
  undertone.connect(bass).connect(effectsOutput(ctx))
  const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.74), ctx.sampleRate)
  const buffer = noise.getChannelData(0)
  for (let j = 0; j < buffer.length; j++) buffer[j] = Math.random() * 2 - 1
  const wind = ctx.createBiquadFilter(),
    road = ctx.createGain(),
    wheels = ctx.createBiquadFilter(),
    skid = ctx.createGain()
  wind.type = 'lowpass'
  wheels.type = 'bandpass'
  wheels.Q.value = 5.2
  road.gain.value = skid.gain.value = 0
  const air = ctx.createBufferSource()
  air.buffer = noise
  air.loop = true
  air.connect(wind).connect(road).connect(effectsOutput(ctx))
  air.connect(wheels).connect(skid).connect(effectsOutput(ctx))
  const sources = [motor, undertone, air]
  for (const src of sources) src.start()
  return {
    ctx,
    motor,
    resonance,
    torque,
    bass,
    undertone,
    road,
    wind,
    wheels,
    skid,
    sources,
    end: 0,
    next: 0,
  }
}
let rig: ReturnType<typeof create> | undefined
export function roadAudio(v: Body, id: number) {
  const ctx = effectsContext()
  if (!ctx || ctx.state !== 'running' || !prefs.effects || document.hidden) return
  const t = ctx.currentTime
  if (!rig || rig.ctx !== ctx || rig.end <= t) rig = create(ctx)
  if (rig.next > t) return
  rig.next = t + 0.038
  const volume = prefs.effects / 100
  const level = (p: AudioParam, n: number) => {
    p.cancelScheduledValues(t)
    p.setTargetAtTime(n * volume, t, 0.042)
    p.setTargetAtTime(0.00001, t + 0.14, 0.068)
  }
  const speed = clamp(Math.abs(v.speed) / rideHandling[id].speed, 0, 1.27)
  const pedal = id === 7 || id === 8
  const electric = id === 6
  const rpm = pedal
    ? 4 + speed * 14
    : electric
      ? 130 * speed
      : [42, 48, 79, 51, 37, 39, 0, 0, 0, 46][id] +
        (speed * 76 - (speed > 0.36 ? 12 : 0) - (speed > 0.72 ? 13 : 0))
  const load = v.braking ? 0.28 : 1
  const chain = pedal ? Math.max(0, Math.sin(t * 32 * speed)) ** 6 : 0
  rig.motor.frequency.setTargetAtTime(rpm + Math.sin(t * 7.23) * 1.2, t, 0.062)
  rig.undertone.frequency.setTargetAtTime(rpm * 0.515, t, 0.028)
  rig.resonance.frequency.setTargetAtTime(140 + speed * 204 + rpm * 0.65, t, 0.08)
  rig.wind.frequency.setTargetAtTime(190 + speed * 860, t, 0.055)
  rig.wheels.frequency.setTargetAtTime(780 + speed * 981 + chain * 840, t, 0.064)
  level(rig.torque.gain, pedal ? 0 : electric ? 0.008 * speed : 0.009 + 0.022 * load * speed)
  level(rig.bass.gain, pedal || electric ? 0 : 0.005 + 0.018 * load * speed)
  level(rig.road.gain, speed * (pedal ? 0.086 : 0.054))
  level(rig.skid.gain, slip(v) * 0.068 + chain * speed * 0.022)
  rig.end = t + 0.62
  for (const src of rig.sources) src.stop(rig.end)
}
