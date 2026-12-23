import { vehicleOf } from '../shared/fleet'
import type { RoomState } from '../shared/data'
import { transport } from '../shared/raid'
import { clamp, rideHandling, type Point } from '../shared/sim'
import { asset } from './assets'
import type { Mix } from './soundtrack'

type Bed = 'waterline' | 'cab' | 'response'
type Clip = Bed | 'applause'
type Detail = { gain: number; pan: number; speed: number }
type Layers = Partial<Record<Bed, Detail>>
const textures: Bed[] = ['waterline', 'cab', 'response']

// Local scene only. Distance to a vehicle is audible, an officer's hidden
// search path, a private phone or a different player's activity never is.
export function sceneSounds(s: RoomState | null, i: number, clock: number, m: Mix): Layers {
  if (s?.phase === 'PAINTBALL' && s.paint) {
    const game = s.paint
    if (clock >= game.intro) {
      const player = game.players.find(a => a.seat === i)
      return { waterline: { speed: 0.95, pan: 0, gain: clock < game.go ? 0.25 : 0.05 + 0.09 * clamp(-(player?.z ?? 0) / 33, 0, 1) } }
    }
    const t = (clock - game.start) / 1000
    const layers: Layers = {}
    const sirens = clamp((t - 16.2) / 2, 0, 1) * clamp((24.4 - t) / 1.3, 0, 1)
    if (sirens > 0) layers.response = { pan: Math.sin(t * 1.85) * 0.43, gain: sirens * 0.36, speed: 0.97 }
    if (t < 46) layers.cab = { pan: 0, speed: t < 24 ? 1.04 : t < 37 ? 0.86 : 1.12 + 0.21 * Math.sin(t * 0.78), gain: t < 37 ? 0.105 : 0.32 * clamp((46 - t) / 3, 0, 1) }
    return layers
  }
  const w = s?.phase === 'WORLD' ? s.world : undefined
  const p = w?.people[i]
  if (!s || !w || !p || m.hidden || w.jail || w.step === 'house') return {}
  const layers: Layers = {}
  const guest = w.step === 'road' && !w.raid && !w.incident ? w.city?.guests?.[i] : undefined
  const riding =
    !guest &&
    p.seat >= 0 &&
    !w.incident &&
    (w.step === 'hunt' || w.step === 'road' || w.raid?.pursuit?.kind === 'road')
  const vehicle = riding ? vehicleOf(w, p.seat) : undefined
  const heading = m.yaw + (vehicle?.yaw ?? 0)
  const delta = (point: Point) => Math.hypot(point.x - m.x, point.z - m.z)
  const direction = (v: Point) =>
    0.82 *
    clamp(((v.x - m.x) * Math.cos(heading) + (v.z - m.z) * Math.sin(heading)) / Math.max(2, delta(v)), -1, 1)
  const duck = m.duck ? 0.34 : 1
  // The waterfront shares the sea weather mix with southern streets. Only
  // hear the pilings close to the water or on the boat itself.
  const dock =
    m.setting === 'sea'
      ? guest || (w.stop === 6 && p.inside) || w.raid?.pursuit?.kind === 'sea'
        ? 1
        : clamp((m.z + 45) / 41, 0, 1)
      : 0
  if (dock > 0.03)
    layers.waterline = {
      pan: 0,
      gain: dock * (riding ? 0.1 : 0.64),
      speed: w.raid?.pursuit?.kind === 'sea' ? 1.19 : 1,
    }
  if (vehicle) {
    const id = w.ride ?? 0
    if (![6, 7, 8].includes(id)) {
      const pace = clamp(Math.abs(vehicle.speed) / rideHandling[id].speed, 0, 1.2)
      const rev = pace * 0.82 - (pace > 0.36 ? 0.13 : 0) - (pace > 0.72 ? 0.15 : 0)
      layers.cab = {
        pan: 0,
        gain: duck * (0.18 + pace * (vehicle.braking ? 0.06 : 0.24)),
        speed: (id === 2 ? 1.32 : id === 4 ? 0.75 : 0.9) + rev,
      }
    }
  } else if (
    !guest &&
    !p.inside &&
    !w.incident &&
    p.kart < 0 &&
    ['road', 'hunt', 'meet', 'return'].includes(w.step)
  ) {
    let near = 31
    for (const v of w.traffic ?? []) {
      const distance = delta(v)
      if (distance >= near || Math.abs(v.speed) < 0.65) continue
      near = distance
      const closing =
        (((m.x - v.x) * Math.sin(v.yaw) - (m.z - v.z) * Math.cos(v.yaw)) * v.speed) / Math.max(2, distance)
      layers.cab = {
        pan: direction(v),
        speed: clamp(0.98 + Math.abs(v.speed) * 0.019 + closing * 0.006, 0.65, 1.65),
        gain: duck * 0.32 * (1 - distance / 31) ** 1.45,
      }
    }
  }
  const r = w.raid
  if (r && (r.mode === 'van' || r.mode === 'boat' || r.pursuit) && !r.escaped?.[i]) {
    // As the search starts the siren dies away. On the road it moves with
    // the nearest pursuing vehicle and recedes when the crew opens a gap.
    const fade = r.pursuit ? 1 : clamp(1 - (clock - r.searchAt) / 3600, 0, 1)
    const candidates = r.pursuit
      ? r.pursuit.police
      : [r.approach?.length >= 2 ? transport(r, clock) : r.landing]
    let nearest = 118
    for (const unit of candidates) {
      if (!unit || unit.x < -200) continue
      const d = delta(unit)
      if (d >= nearest) continue
      nearest = d
      if (fade > 0)
        layers.response = {
          pan: direction(unit),
          gain: duck * fade * (p.inside ? 0.16 : 0.33) * (1 - d / 118),
          speed: r.mode === 'boat' ? 0.89 : 1,
        }
    }
  }
  return layers
}

type Playing = { audio: AudioBufferSourceNode; fader: GainNode; pan?: StereoPannerNode }
type Load = (id: Clip) => Promise<AudioBuffer>
/** One small decode per sound, and one source per live layer. Only the
 * current tick may start a sound. An old network response never can. */
export class SceneAudio {
  private ready = new Map<Clip, AudioBuffer>()
  private loading = new Set<Clip>()
  private next = new Map<Clip, number>()
  private active = new Map<Clip, Playing>()
  private episode = ''
  private celebrated = ''
  private arrived = 0
  private closed = false
  constructor(
    private ctx: AudioContext,
    private ambience: AudioNode,
    private effects: AudioNode,
    private load: Load = async (id) => {
      const request = await fetch(asset('/world/' + id + '.mp3'))
      if (!request.ok) throw Error('Audio offline')
      return ctx.decodeAudioData(await request.arrayBuffer())
    },
  ) {}
  private sample(id: Clip) {
    const cached = this.ready.get(id)
    if (cached || this.loading.has(id) || (this.next.get(id) ?? 0) > this.ctx.currentTime) return cached
    this.loading.add(id)
    this.load(id)
      .then(
        (buffer) => {
          if (!this.closed) this.ready.set(id, buffer)
        },
        () => {
          // Keep the original synthesised effects if a download is unavailable.
          this.next.set(id, this.ctx.currentTime + 45)
        },
      )
      .finally(() => this.loading.delete(id))
    return undefined
  }
  private stop(id: Clip) {
    const v = this.active.get(id)
    if (!v) return
    this.active.delete(id)
    const t = this.ctx.currentTime
    v.fader.gain.setTargetAtTime(0, t, 0.036)
    v.audio.stop(t + 0.18)
  }
  private run(id: Clip, layer: Detail) {
    let v = this.active.get(id)
    if (!v) {
      const buffer = this.sample(id)
      if (!buffer) return false
      const audio = this.ctx.createBufferSource(),
        fader = this.ctx.createGain(),
        pan = this.ctx.createStereoPanner?.()
      audio.loop = id !== 'applause'
      audio.buffer = buffer
      audio.playbackRate.value = layer.speed
      fader.gain.value = 0
      if (pan) {
        pan.pan.value = layer.pan
        audio.connect(pan).connect(fader)
      } else audio.connect(fader)
      fader.connect(id === 'waterline' ? this.ambience : this.effects)
      v = { audio, fader, pan }
      this.active.set(id, v)
      audio.onended = () => {
        if (this.active.get(id)?.audio === audio) this.active.delete(id)
        audio.disconnect()
        pan?.disconnect()
        fader.disconnect()
      }
      audio.start()
    }
    const t = this.ctx.currentTime
    v.audio.playbackRate.setTargetAtTime(layer.speed, t, 0.075)
    v.pan?.pan.setTargetAtTime(layer.pan, t, 0.059)
    v.fader.gain.setTargetAtTime(layer.gain, t, id === 'waterline' ? 0.36 : 0.086)
    return true
  }
  update(scene: Layers, episode: string, celebrations = true) {
    if (this.closed) return
    for (const id of textures) {
      const layer = scene[id]
      if (layer && layer.gain > 0.001) this.run(id, layer)
      else this.stop(id)
    }
    if (this.episode !== episode) {
      this.episode = episode
      this.arrived = this.ctx.currentTime
      this.stop('applause')
      this.celebrated = ''
    }
    // Suppressing the crowd consumes the cue. Closing a menu or turning
    // effects back on is not a fresh finish.
    if (!celebrations) {
      this.stop('applause')
      this.celebrated = episode
      return
    }
    if (episode && episode !== this.celebrated && this.ctx.currentTime - this.arrived < 1.1) {
      if (this.run('applause', { gain: 0.51, pan: 0, speed: 1 })) this.celebrated = episode
    }
  }
  silence() {
    for (const key of this.active.keys()) this.stop(key)
    this.celebrated = this.episode
  }
  dispose() {
    this.closed = true
    this.silence()
    this.ready.clear()
  }
}
