import { SceneAudio, sceneSounds } from './scene-audio'
import { type Timbre, renderSound, rootNote, sampleRate } from './instruments'
import { mixScene, scoreStep, tempos, type Mix, type Style } from './soundtrack'
import type { RoomState } from '../shared/data'

type Channel = 'music' | 'voices' | 'effects' | 'ambience'
export type Levels = Record<Channel, number> & { muted: boolean }
type Hiss = 'wind' | 'traffic' | 'rain' | 'room'
const bounds = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v))
const channels = ['music', 'voices', 'effects', 'ambience'] as const

// Four independent faders and a single output. Every continuously sounding
// node belongs to the mixer. One-shot notes stop in audio time even if the
// display thread is waiting for a venue or a multiplayer snapshot.
export class HarbourMix {
  readonly bus: Record<Channel, GainNode>
  readonly master: GainNode
  readonly scaledEffects: GainNode
  private bank = new Map<Timbre, AudioBuffer>()
  private values = new Map<AudioParam, number>()
  private layers = {} as Record<Hiss, GainNode>
  private nextFrame = 0
  private nextBeat = 0
  private nextDetail = 0
  private step = 0
  private phrase = 0
  private style?: Style
  private score!: GainNode
  private environment!: GainNode
  private focusUntil = 0
  private nextStep = 0
  private walked = 0
  private last?: Mix
  private lastStep = 0
  private random = 157412
  private count = 0
  private lowpass: BiquadFilterNode
  private location: SceneAudio
  private lastTime = 0
  private send: GainNode
  private stops: AudioBufferSourceNode[] = []
  constructor(
    readonly ctx: AudioContext,
    readonly levels: Levels,
  ) {
    this.master = ctx.createGain()
    this.scaledEffects = ctx.createGain()
    this.scaledEffects.connect(this.master)
    const protect = ctx.createDynamicsCompressor()
    protect.threshold.value = -8
    protect.knee.value = 7
    protect.ratio.value = 5
    protect.attack.value = 0.003
    protect.release.value = 0.14
    this.master.connect(protect).connect(ctx.destination)
    this.bus = Object.fromEntries(channels.map((n) => [n, ctx.createGain()])) as Record<Channel, GainNode>
    for (const n of channels) {
      this.bus[n].gain.value = 0
      this.bus[n].connect(this.master)
    }
    this.score = ctx.createGain()
    this.score.connect(this.bus.music)
    // A short filtered slap-back from the bandstand, only on pitched notes.
    const gap = ctx.createDelay(0.8),
      room = ctx.createBiquadFilter(),
      tail = ctx.createGain()
    this.send = ctx.createGain()
    gap.delayTime.value = 0.243
    tail.gain.value = 0.19
    room.type = 'lowpass'
    room.frequency.value = 2800
    this.send.gain.value = 0.145
    this.send.connect(gap).connect(room).connect(this.score)
    room.connect(tail).connect(gap)
    this.lowpass = ctx.createBiquadFilter()
    this.lowpass.type = 'lowpass'
    this.lowpass.frequency.value = 16400
    this.environment = ctx.createGain()
    this.environment.connect(this.lowpass).connect(this.bus.ambience)
    this.location = new SceneAudio(ctx, this.environment, this.bus.effects)
    this.hiss('wind', 'bandpass', 480, 0.56, 0.89)
    this.hiss('traffic', 'lowpass', 193, 0.48, 0.69)
    this.hiss('rain', 'highpass', 2300, 0.31, 1.13)
    this.hiss('room', 'bandpass', 612, 1.7, 0.61)
    this.refresh(false)
  }
  private set(p: AudioParam, value: number, tau = 0.06) {
    if (this.values.get(p) === value) return
    this.values.set(p, value)
    p.setTargetAtTime(value, this.ctx.currentTime, tau)
  }
  refresh(hidden: boolean) {
    this.set(this.scaledEffects.gain, this.levels.effects ? 1 : 0, 0.012)
    this.set(this.master.gain, hidden || this.levels.muted ? 0 : 0.92, 0.015)
    for (const n of channels)
      this.set(this.bus[n].gain, bounds(Number(this.levels[n]) || 0, 0, 100) / 100, 0.018)
    if (hidden || this.levels.muted) {
      this.location.silence()
      this.nextBeat = 0
      this.last = undefined
      this.walked = 0
    }
  }
  private sample(k: Timbre) {
    let audio = this.bank.get(k)
    if (!audio) {
      const pcm = renderSound(k)
      audio = this.ctx.createBuffer(1, pcm.length, sampleRate)
      audio.getChannelData(0).set(pcm)
      this.bank.set(k, audio)
    }
    return audio
  }
  private hiss(name: Hiss, type: BiquadFilterType, freq: number, q: number, speed: number) {
    const source = this.ctx.createBufferSource(),
      filter = this.ctx.createBiquadFilter(),
      volume = this.ctx.createGain()
    source.buffer = this.sample('noise')
    source.loop = true
    source.playbackRate.value = speed
    filter.type = type
    filter.frequency.value = freq
    filter.Q.value = q
    this.layers[name] = volume
    volume.gain.value = 0
    source.connect(filter).connect(volume).connect(this.environment)
    source.start(0, this.randomValue() * 1.51)
    this.stops.push(source)
  }
  private hit(
    sound: Timbre,
    pitch: number,
    amp: number,
    pan: number,
    t: number,
    length: number,
    music = false,
  ) {
    const ctx = this.ctx
    const sample = this.sample(sound)
    const note = ctx.createBufferSource(),
      env = ctx.createGain()
    note.buffer = sample
    const rate = 2 ** ((pitch - rootNote(sound)) / 12)
    note.playbackRate.value = rate
    const dur = Math.min(length, sample.duration / rate)
    t = Math.max(t, ctx.currentTime)
    const fade = sound === 'pad' || sound === 'horn' ? 0.3 : 0.043
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(amp, t + 0.003)
    env.gain.setValueAtTime(amp, t + Math.max(0.004, dur - Math.min(fade, dur * 0.78)))
    env.gain.linearRampToValueAtTime(0, t + dur)
    note.connect(env)
    const dest = music ? this.score : this.environment
    if (pan && ctx.createStereoPanner) {
      const pos = ctx.createStereoPanner()
      pos.pan.value = bounds(pan, -1, 1)
      env.connect(pos).connect(dest)
    } else env.connect(dest)
    if (music && ['keys', 'steel', 'felt', 'mute'].includes(sound)) env.connect(this.send)
    note.start(t)
    note.stop(t + dur + 0.004)
  }
  private randomValue() {
    this.random = (Math.imul(this.random, 1664525) + 1013904223) >>> 0
    return this.random / 4294967296
  }
  unduck() {
    this.focusUntil = 0
  }
  duck(duration: number) {
    this.focusUntil = Math.max(this.focusUntil, this.ctx.currentTime + duration)
  }
  private song(now: number, m: Mix) {
    const style = m.style
    if (style !== this.style) {
      this.style = style
      this.nextBeat = Math.min(this.nextBeat, now + 0.16)
      this.step = 0
      this.phrase = (this.phrase + 2) % 32
    }
    if (!this.levels.music) {
      this.nextBeat = 0
      return
    }
    if (this.nextBeat < now - 0.052) this.nextBeat = now + 0.014
    const d = 15 / tempos[style]
    // The scheduler looks ahead about a quarter second, with no catch-up
    // burst when a background tab or stalled renderer becomes active.
    while (this.nextBeat < now + 0.218) {
      const accent =
        this.step % 2
          ? d * (style === 'lounge' ? 0.24 : style === 'drive' || style === 'coast' ? 0.13 : 0.035)
          : 0
      const notes = scoreStep(style, this.phrase, this.step, m.pressure)
      for (const h of notes)
        this.hit(
          h.sound,
          h.pitch,
          h.level * 0.44 * (1 - this.randomValue() * 0.1),
          h.pan,
          this.nextBeat + accent + h.offset,
          h.length,
          true,
        )
      if (++this.step === 16) {
        this.step = 0
        this.phrase = (this.phrase + 1) % 32
      }
      this.nextBeat += d
    }
  }
  private steps(now: number, m: Mix) {
    const previous = this.last
    if (
      !m.foot ||
      previous?.foot !== m.foot ||
      previous.setting !== m.setting ||
      now - this.lastTime > 0.54 ||
      m.hidden
    ) {
      this.walked = 0
      return
    }
    const d = Math.hypot(m.x - previous.x, m.z - previous.z)
    if (d > 3.4) {
      this.walked = 0
      return
    }
    this.walked += d
    if (this.walked < 1.16 || now < this.nextStep) return
    this.walked = 0
    this.nextStep = now + 0.204
    this.lastStep ^= 1
    const pan = this.lastStep ? 0.13 : -0.13
    this.hit(
      m.foot,
      57 + this.randomValue() * 6,
      (m.style === 'hush' ? 0.056 : 0.158) * (m.duck ? 0.48 : 1),
      pan,
      now,
      0.42,
    )
  }
  private air(now: number, m: Mix, s: RoomState | null) {
    const sea = m.setting === 'sea',
      city = m.setting === 'street',
      hill = m.setting === 'summit'
    const loud = m.setting === 'crowd',
      forest = m.setting === 'garden',
      room = m.setting === 'inside'
    const wind = m.setting === 'air'
    const swell = 0.62 + Math.sin(now * 0.82) * 0.24 + Math.sin(now * 1.37) * 0.12
    this.set(this.lowpass.frequency, m.hidden ? 670 : m.muffled ? 1900 : 16400, 0.16)
    this.set(
      this.layers.wind.gain,
      sea ? 0.16 * swell : hill || wind ? 0.07 + swell * 0.072 : forest ? 0.017 : 0,
      0.26,
    )
    this.set(this.layers.rain.gain, m.rain * 0.031, 0.5)
    this.set(
      this.layers.traffic.gain,
      city ? 0.14 : sea ? 0.024 : hill || wind ? 0.044 : room ? 0.019 : 0,
      0.26,
    )
    this.set(this.layers.room.gain, loud ? 0.042 + 0.023 * swell : room ? 0.018 : 0, 0.22)
    // Left/right and distance are taken from the listener's street, never
    // another player's side activity or a hidden officer's exact position.
    if (!this.levels.ambience) return
    this.steps(now, m)
    if (now < this.nextDetail || m.duck || m.hidden) return
    const n = this.randomValue(),
      pan = Math.sin(now + this.count) * 0.7
    this.nextDetail = now + 4.5 + 5 * n
    this.count++
    if (sea) {
      if (this.count % 3 === 0) this.hit('horn', 30, 0.068, pan, now, 2.36)
      else this.hit('gull', 57 + n * 5, 0.049, pan, now, 1.15)
    } else if (city || hill || forest) {
      let traffic = false
      if (city)
        for (const v of s?.world?.traffic ?? []) {
          const x = v.x - m.x,
            z = v.z - m.z,
            d = Math.hypot(x, z)
          if (d > 31 || d < 0.3 || Math.abs(v.speed) < 1) continue
          const side = (Math.cos(m.yaw) * x + Math.sin(m.yaw) * z) / d
          this.hit('horn', 50 + n * 3, 0.092 * (1 - d / 37), side * 0.8, now, 0.44)
          traffic = true
          break
        }
      if (!traffic) {
        if (city && n > 0.68) this.hit('bell', 49, 0.063, pan, now, 1.72)
        else this.hit('bird', 52 + n * 9, 0.038, pan, now, 0.84)
      }
    } else if (room) this.hit('click', 48 + n * 11, 0.076, pan, now, 0.21)
    else if (loud)
      for (let k = 0; k < 5; k++)
        this.hit('clap', 52 + this.randomValue() * 10, 0.053, Math.sin(k) * 0.62, now + 0.09 * k, 0.3)
  }
  tick(s: RoomState | null, i: number, overlay = false, clock = 0) {
    const now = this.ctx.currentTime
    if (this.levels.muted || now < this.nextFrame) return
    this.nextFrame = now + 0.043
    const m = mixScene(s, i, clock)
    m.duck ||= overlay || this.focusUntil > now
    this.set(this.score.gain, m.duck ? 0.21 : m.hidden ? 0.39 : m.style === 'hush' ? 0.66 : 1, 0.083)
    this.set(this.environment.gain, m.duck ? 0.31 : 1, 0.122)
    const layers = sceneSounds(s, i, clock, m)
    if (!this.levels.ambience) delete layers.waterline
    if (!this.levels.effects) {
      delete layers.cab
      delete layers.response
    }
    const celebrating = s?.phase === 'WEDDING' || (s?.phase === 'WORLD' && s.world?.step === 'places')
    const episode = s && celebrating
      ? [s.runId, s.epoch, s.phase, s.world?.stop].join('/') : ''
    this.location.update(layers, episode, !!this.levels.effects && !overlay)
    this.song(now, m)
    this.air(now, m, s)
    this.last = m
    this.lastTime = now
  }
  dispose() {
    this.location.dispose()
    for (const source of this.stops) source.stop()
    this.stops = []
    this.master.disconnect()
    this.values.clear()
    this.bank.clear()
  }
}
