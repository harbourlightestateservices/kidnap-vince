import { dialogue, voicePitch, type Line } from '../shared/dialogue'
let context: AudioContext | undefined
export const prefs = Object.assign(
  {
    music: 24,
    effects: 60,
    voices: 40,
    steering: 1,
    recentre: true,
    bigButtons: false,
    low: matchMedia('(max-width:680px)').matches,
    motion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  },
  JSON.parse(localStorage.getItem('kvs.settings') || '{}'),
) as {
  music: number
  effects: number
  voices: number
  low: boolean
  motion: boolean
  steering: number
  recentre: boolean
  bigButtons: boolean
}
function tone(
  n: number,
  sec: number,
  channel: 'music' | 'effects' | 'voices' = 'effects',
  delay = 0,
  end = n,
  volume = 1,
) {
  if (!context || !prefs[channel]) return
  const ctx = context,
    osc = ctx.createOscillator(),
    env = ctx.createGain(),
    t = ctx.currentTime + delay
  osc.type = channel === 'effects' ? 'sine' : 'triangle'
  osc.frequency.setValueAtTime(n, t)
  osc.frequency.exponentialRampToValueAtTime(end, t + sec)
  env.gain.setValueAtTime(0.0001, t)
  env.gain.linearRampToValueAtTime(volume * prefs[channel] * 0.00142, t + 0.012)
  env.gain.exponentialRampToValueAtTime(0.0001, t + sec)
  osc.connect(env)
  env.connect(ctx.destination)
  osc.start(t)
  osc.stop(t + sec + 0.003)
}
let bar = 0
export function audio() {
  if (!context && window.AudioContext) {
    context = new AudioContext()
    setInterval(() => {
      if (document.hidden) return
      const n = [146, 220, 293, 220, 130, 196, 261, 196, 123, 185, 246, 185, 110, 165, 220, 165][bar % 16]
      tone(n, 0.35, 'music')
      if (bar % 4 === 0) tone(n / 2, 0.63, 'music')
      bar++
    }, 435)
  }
  if (context?.state === 'suspended') context.resume().catch(() => {})
}
export function sound(type: string) {
  if (type === 'pursuit') {
    for (const t of [0, 1.23, 2.46, 3.69]) {
      tone(490, 0.61, 'effects', t, 930)
      tone(930, 0.59, 'effects', t + 0.61, 490)
    }
  } else if (type === 'arrest') {
    tone(265, 0.31, 'effects', 0, 86)
    for (const t of [2.09, 2.33]) {
      tone(1470, 0.046, 'effects', t, 530)
      tone(1020, 0.059, 'effects', t + 0.036, 340)
    }
  } else if (type === 'watch') {
    tone(710, 0.08)
    tone(1120, 0.12, 'effects', 0.095)
  } else if (type === 'clatter') {
    tone(520, 0.11, 'effects', 0, 180)
    tone(133, 0.08, 'effects', 0.57, 63)
  } else if (type === 'door') {
    tone(144, 0.14, 'effects', 0, 74)
    tone(96, 0.12, 'effects', 0.13, 42)
  } else if (type === 'hit') tone(673, 0.1)
  else if (type === 'voice') {
    ;[181, 156, 198, 139].forEach((n, i) => tone(n, 0.138, 'voices', i * 0.125, n * 0.78))
  } else if (type === 'CAUGHT' || type === 'ENCOUNTER') tone(495, 0.606, 'effects', 0, 83)
  else if (type === 'squeak') tone(610, 0.184, 'effects', 0, 1250)
  else if (type === 'bed') tone(114, 0.52, 'effects', 0, 69)
  else if (type === 'MORNING' || type === 'WEDDING' || type === 'banner') {
    ;[98, 294, 370, 440, 588].forEach((n, i) => tone(n, 0.35, 'effects', i * 0.104))
  } else tone(332, 0.115, 'effects', 0, 460)
}

export function phoneSound(ringing: boolean, volume: number) {
  if (ringing) {
    for (const d of [0, 0.15, 0.3]) {
      tone(740, 0.12, 'effects', d, 740, volume * 0.75)
      tone(880, 0.12, 'effects', d, 880, volume * 0.52)
    }
  } else {
    tone(784, 0.15, 'effects', 0, 880, volume)
    tone(1175, 0.3, 'effects', 0.105, 1175, volume)
  }
}

const recordings = new Map<Line, Promise<AudioBuffer>>()
let playing: AudioBufferSourceNode | undefined
let cue = 0
function recording(ctx: AudioContext, line: Line) {
  let clip = recordings.get(line)
  if (!clip) {
    clip = fetch('/voices/' + line + '.mp3')
      .then((r) => {
        if (!r.ok) throw new Error('Voice unavailable')
        return r.arrayBuffer()
      })
      .then((data) => ctx.decodeAudioData(data))
    recordings.set(line, clip)
    clip.catch(() => recordings.delete(line))
  }
  return clip
}
export function warmCalls() {
  if (context && prefs.voices)
    for (const line of Object.keys(dialogue) as Line[]) void recording(context, line)
}
export function stopLine() {
  cue++
  playing?.stop()
  playing = undefined
}
export async function playLine(line: Line, i: number, seed: number, female: boolean, soft = false) {
  stopLine()
  const ctx = context,
    turn = cue
  if (!ctx || !prefs.voices) return
  try {
    const buffer = await recording(ctx, line)
    if (turn !== cue || !prefs.voices) return
    const source = ctx.createBufferSource(),
      gain = ctx.createGain(),
      filter = ctx.createBiquadFilter()
    playing = source
    source.buffer = buffer
    const worried = line === 'worried' || line === 'scared' || line === 'looking'
    source.playbackRate.value = voicePitch(i, seed, female) * (worried ? 1.055 : soft ? 0.965 : 1)
    filter.type = soft ? 'highpass' : female ? 'bandpass' : 'lowpass'
    filter.frequency.value = soft ? 700 : female ? 1550 : 4800
    filter.Q.value = female ? 0.48 : 0.65
    gain.gain.value = (soft ? 0.012 : female ? 0.025 : 0.019) * prefs.voices
    source.connect(filter).connect(gain).connect(ctx.destination)
    source.start()
  } catch {
    /* Captions and timing still work if audio can't be decoded. */
  }
}
