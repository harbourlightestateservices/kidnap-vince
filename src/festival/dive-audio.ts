import { effectsOutput } from '../audio'
import { rollTime } from '../../shared/festival/dive-course'
import type { FlightPose } from './dive-flight'

const { sin, max, min, PI, tanh } = Math
const clamp = (x: number) => max(0, min(1, x))

// Match time drives the sound as well as the camera, including on a late join.
export function flightMix(t: number, pose: FlightPose, roll: number, wind = 0, braking = false) {
  const { exit, age, open, flare } = pose
  const speed = tanh(max(0, exit - 204) / 2890) * (1 - open)
  const rush = sin(PI * clamp((t - roll) / rollTime)) * (1 - open)
  const gust = 1 + 0.073 * sin(t * 0.0026) + 0.041 * sin(t * 0.0117)
  const snap = sin(PI * clamp((age - 609) / 420))
  const buffeting = clamp(wind) * speed * (braking ? 0.12 : 1)
  return {
    engine: 0.019 * (1 - clamp((exit - 179) / 1220)),
    wind: (0.036 + speed * 0.104 + snap * 0.123 + rush * 0.05 + buffeting * 0.048) * (1 - flare) * gust,
    cutoff: 340 + speed * 1160 * gust + snap * 1940 + rush * 1011 + buffeting * 851,
  }
}

// One filtered air loop and two low propeller harmonics. The game's shared
// context is unlocked by a user gesture and lives longer than this view.
function loop(ctx: AudioContext) {
  const volume = ctx.createGain()
  const prop = ctx.createGain()
  const air = ctx.createGain()
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 340
  filter.Q.value = -3
  prop.connect(volume)
  air.connect(volume)
  volume.connect(effectsOutput(ctx))
  volume.gain.value = prop.gain.value = air.gain.value = 0

  const source = ctx.createBufferSource()
  source.buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * 1.87), ctx.sampleRate)
  const data = source.buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1
  source.loop = true
  source.connect(filter).connect(air)
  const low = ctx.createOscillator(),
    high = ctx.createOscillator()
  low.frequency.value = 82
  low.type = 'triangle'
  high.frequency.value = 123.6
  low.connect(prop)
  high.connect(prop)
  source.start()
  low.start()
  high.start()
  source.onended = () => {
    for (const node of [source, low, high, filter, prop, air, volume]) node.disconnect()
  }
  return {
    ctx,
    update(level: number, mix: ReturnType<typeof flightMix>) {
      const now = ctx.currentTime
      volume.gain.setTargetAtTime(clamp(level / 100), now, 0.023)
      prop.gain.setTargetAtTime(mix.engine, now, 0.068)
      air.gain.setTargetAtTime(mix.wind, now, 0.057)
      filter.frequency.setTargetAtTime(mix.cutoff, now, 0.061)
    },
    close() {
      const now = ctx.currentTime
      volume.gain.setTargetAtTime(0, now, 0.012)
      for (const node of [source, low, high]) node.stop(now + 0.092)
    },
  }
}

export class FlightAudio {
  private bed?: ReturnType<typeof loop>
  private then = -Infinity
  private visibility = () => {
    if (document.hidden) this.dispose()
  }

  update(ctx: AudioContext | undefined, level: number, t: number, pose: FlightPose, roll: number,
    gust = 0, braking = false) {
    if (!ctx || ctx.state !== 'running' || !level || document.hidden) {
      if (this.bed) this.dispose()
      return
    }
    if (this.bed?.ctx !== ctx) {
      this.dispose()
      this.bed = loop(ctx)
      document.addEventListener('visibilitychange', this.visibility)
    }
    if (t >= this.then && t - this.then < 50) return
    this.then = t
    this.bed.update(level, flightMix(t, pose, roll, gust, braking))
  }

  dispose() {
    if (!this.bed) return
    document.removeEventListener('visibilitychange', this.visibility)
    this.bed.close()
    this.bed = undefined
    this.then = -Infinity
  }
}
