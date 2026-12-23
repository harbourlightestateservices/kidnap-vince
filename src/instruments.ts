// Original one-shots, generated once per visited instrument. Mono 24 kHz
// with a soft tail so even a phone can play the full score without a download.
export const timbres = [
  'keys',
  'mute',
  'bass',
  'steel',
  'felt',
  'pad',
  'kick',
  'snare',
  'hat',
  'brush',
  'clap',
  'sand',
  'shoe',
  'boot',
  'noise',
  'bell',
  'horn',
  'gull',
  'bird',
  'click',
] as const
export type Timbre = (typeof timbres)[number]
export const sampleRate = 24000
export const rootNote = (name: Timbre) => (name === 'bass' ? 40 : name === 'pad' ? 55 : 60)
const lengths: Record<Timbre, number> = {
  keys: 2.25,
  mute: 0.49,
  bass: 1.4,
  steel: 1.7,
  felt: 1.66,
  pad: 3.2,
  kick: 0.41,
  snare: 0.33,
  hat: 0.113,
  brush: 0.266,
  clap: 0.35,
  sand: 0.42,
  shoe: 0.28,
  boot: 0.32,
  noise: 2.6,
  bell: 2.32,
  horn: 2.42,
  gull: 1.12,
  bird: 0.92,
  click: 0.19,
}
const sin = Math.sin,
  exp = Math.exp,
  turn = Math.PI * 2
export function renderSound(k: Timbre) {
  const length = lengths[k],
    out = new Float32Array(Math.ceil(length * sampleRate))
  let seed = 102973,
    previous = 0,
    low = 0,
    mid = 0,
    peak = 0.0001,
    phase = 0
  const base = turn * 440 * 2 ** ((rootNote(k) - 69) / 12)
  for (let n = 0; n < out.length; n++) {
    const t = n / sampleRate,
      q = t * base
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const r = seed / 2147483648 - 1
    low += 0.073 * (r - low)
    mid += 0.39 * (r - mid)
    const air = r - previous,
      rasp = mid - low
    previous = r
    let y = 0
    switch (k) {
      case 'keys': {
        const tremolo = 1 - 0.12 * sin(turn * 4.37 * t)
        y =
          (sin(q + 1.17 * exp(-11 * t) * sin(q * 2)) +
            0.135 * sin(q * 2.012) +
            0.41 * exp(-7 * t) * sin(q * 3.986) +
            0.065 * sin(q * 6.09)) *
          exp(-2.13 * t) *
          tremolo
        break
      }
      case 'mute':
        y =
          (sin(q) +
            0.57 * sin(q * 2.002) +
            0.32 * sin(3.01 * q) +
            0.15 * sin(5.04 * q) +
            0.39 * rasp * exp(-62 * t)) *
          exp(-12 * t)
        break
      case 'bass': {
        const a = q + 0.22 * (1 - exp(-53 * t))
        y =
          Math.tanh(
            1.2 * sin(a) +
              0.56 * sin(a * 2 + 0.15) +
              0.31 * exp(-3.2 * t) * sin(a * 3) +
              0.14 * exp(-15 * t) * sin(a * 6) +
              0.09 * rasp * exp(-66 * t),
          ) * exp(-2.59 * t)
        break
      }
      case 'steel': {
        const a = q + 0.08 * sin(30 * t)
        y =
          (sin(a) +
            0.51 * sin(a * 2.004) +
            0.17 * sin(a * 2.99) +
            0.31 * exp(-10 * t) * sin(a * 5.02) +
            0.28 * exp(-20 * t) * sin(a * 7.05)) *
          exp(-3.23 * t)
        break
      }
      case 'felt':
        y =
          (sin(q + 0.011 * sin(12 * t)) +
            0.37 * sin(q * 2.001) +
            0.125 * exp(-9 * t) * sin(q * 3.012) +
            0.16 * low * exp(-22 * t)) *
          exp(-3.34 * t)
        break
      case 'pad':
        y =
          (sin(q * 0.996) + sin(q * 1.004) + 0.84 * sin(q) + 0.31 * sin(q * 2.008)) *
          (1 - exp(-6 * t)) *
          exp(-0.53 * t)
        break
      case 'kick':
        y = sin(turn * (52 * t + 2.2 * (1 - exp(-45 * t)))) * exp(-11 * t) + 0.34 * air * exp(-198 * t)
        break
      case 'snare':
        y =
          (0.6 * sin(turn * 179 * t) + 0.28 * sin(turn * 326 * t)) * exp(-34 * t) +
          (0.56 * air + rasp) * exp(-17 * t)
        break
      case 'hat':
        y = (air + 0.14 * sin(turn * 6807 * t) + 0.1 * sin(turn * 5910 * t)) * exp(-47 * t)
        break
      case 'brush':
        y = air * (1 - exp(-140 * t)) * exp(-23 * t)
        break
      case 'clap':
        y =
          (0.28 * air + rasp) * (t < 0.029 ? (t % 0.009 < 0.0035 ? 1 : 0.16) : 0.74 * exp(-16 * (t - 0.029)))
        break
      case 'shoe':
        y =
          (low + 0.45 * sin(turn * (115 * t - 42 * t * t)) + 0.23 * rasp) * exp(-33 * t) +
          0.25 * rasp * exp(-45 * Math.abs(0.082 - t))
        break
      case 'boot':
        y =
          (0.6 * low + rasp + 0.3 * air + 0.22 * sin(turn * 155 * t)) * exp(-18 * t) +
          0.45 * rasp * exp(-45 * Math.abs(0.077 - t))
        break
      case 'sand':
        y = (low + 0.27 * mid + 0.041 * air) * (1 - exp(-80 * t)) * exp(-15 * t) * (1 + 0.2 * sin(71 * t))
        break
      case 'noise':
        y = r
        break
      case 'bell':
        y =
          (0.78 * sin(q) +
            sin(2.72 * q) +
            0.41 * sin(4.02 * q) * exp(-2 * t) +
            0.18 * sin(7.12 * q) * exp(-8 * t)) *
          exp(-2.25 * t)
        break
      case 'horn':
        y =
          (sin(q) + 0.49 * sin(1.491 * q) + 0.29 * sin(2.009 * q) + 0.15 * sin(3 * q) + 0.064 * low) *
          Math.min(1, t * 4) *
          Math.min(1, Math.max(0, 1.7 - t) * 1.8)
        break
      case 'gull': {
        const u = t < 0.63 ? t : t - 0.63
        phase += (turn * (683 + 304 * sin(Math.min(u * 7, 4.4)) + 20 * sin(t * 29))) / sampleRate
        y =
          (sin(phase + 0.43 * rasp) + 0.6 * sin(phase * 1.983) + 0.19 * sin(phase * 3)) *
          (t > 0.63 ? 0.32 : 1) *
          Math.min(1, u * 7) *
          Math.max(0, 0.58 - u)
        break
      }
      case 'bird': {
        const u = t % 0.295
        phase += (turn * (1750 + 540 * sin(u * 25) + 340 * Math.floor(t / 0.295))) / sampleRate
        y = sin(phase) * Math.min(1, u * 33) * Math.max(0, 1 - u * 5)
        break
      }
      case 'click':
        y = (sin(turn * 760 * t) + 0.25 * sin(turn * 1295 * t) + 0.46 * rasp) * exp(-72 * t)
        break
    }
    y *= Math.min(1, n / (k === 'noise' ? 140 : 32), (out.length - 1 - n) / Math.min(960, out.length * 0.27))
    peak = Math.max(peak, Math.abs(y))
    out[n] = y
  }
  for (let n = 0; n < out.length; n++) out[n] *= 0.96 / peak
  return out
}
