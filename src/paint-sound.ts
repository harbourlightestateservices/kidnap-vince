import { effectsContext, effectsOutput } from './audio'
let air: AudioBuffer | undefined
export function paintSound(effect: 'fire' | 'near' | 'tag' | 'out' | 'tick' | 'go' | 'load', pan = 0) {
  const ctx = effectsContext()
  if (!ctx || ctx.state !== 'running') return
  const now = ctx.currentTime
  let dest: AudioNode = effectsOutput(ctx)
  if (pan && ctx.createStereoPanner) {
    const a = ctx.createStereoPanner()
    a.pan.value = pan
    a.connect(dest)
    dest = a
  }
  function burst(hz: number, to: number, dur: number, vol: number, delay = 0, noise = false) {
    const t = now + delay,
      g = ctx!.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.003)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    if (noise) {
      if (!air) {
        air = ctx!.createBuffer(1, Math.ceil(ctx!.sampleRate * 0.22), ctx!.sampleRate)
        const a = air.getChannelData(0)
        for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
      }
      const src = ctx!.createBufferSource(),
        band = ctx!.createBiquadFilter()
      band.type = 'bandpass'
      band.frequency.value = hz
      band.Q.value = 1.2
      src.buffer = air
      src.connect(band).connect(g).connect(dest)
      src.start(t)
      src.stop(t + dur)
    } else {
      const osc = ctx!.createOscillator()
      osc.frequency.setValueAtTime(hz, t)
      osc.frequency.exponentialRampToValueAtTime(to, t + dur)
      osc.connect(g).connect(dest)
      osc.start(t)
      osc.stop(t + dur)
    }
  }
  if (effect === 'fire' || effect === 'near') {
    const v = effect === 'near' ? 0.23 : 1
    burst(280, 64, 0.098, 0.23 * v)
    burst(1670, 200, 0.101, 0.54 * v, 0, true)
    burst(3500, 100, 0.048, 0.18 * v, 0.029, true)
  } else if (effect === 'load') {
    for (let i = 0; i < 13; i++)
      burst(i % 2 ? 1330 : 2430, 555, 0.066, 0.198, i === 0 ? 0.06 : i === 12 ? 1.28 : 0.53 + i * 0.046, true)
    burst(385, 97, 0.15, 0.13, 1.29)
  } else if (effect === 'tag' || effect === 'out') {
    burst(640, 140, 0.137, 0.47, 0, true)
    burst(1060, 1620, 0.14, 0.13)
    if (effect === 'out') {
      burst(1318, 1318, 0.32, 0.135, 0.07)
      burst(1760, 1760, 0.35, 0.16, 0.14)
    }
  } else if (effect === 'go') {
    burst(884, 880, 0.53, 0.155)
    burst(1318, 1314, 0.56, 0.107)
  } else burst(506, 410, 0.18, 0.145)
}
