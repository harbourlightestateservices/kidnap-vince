import {asset} from './assets'
import { dialogue, voicePitch, type Line } from '../shared/dialogue'
let context: AudioContext | undefined
export function effectsContext(){return context}
function savedSettings(){
  try{return JSON.parse(globalThis.localStorage?.getItem('kvs.settings')||'{}')}
  catch{return {}}
}
export const prefs = Object.assign(
  {
    music: 24,
    effects: 60,
    voices: 40,
    steering: 1,
    recentre: true,
    bigButtons: false,
    low: globalThis.matchMedia?.('(max-width:680px)').matches??false,
    motion: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false,
  },
  savedSettings(),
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
// Short pluck with a softer octave and fifth. Street music follows the music
// preference while playable cues use effects and also light up on screen.
export function pluck(note:number,volume=1,street=false){
 const hz=[196,246.94,293.66,392,329.63][note]
 if(!hz||volume<=0)return
 const channel=street?'music':'effects'
 tone(hz,.58,channel,0,hz*.999,volume*.83)
 tone(hz*2,.191,channel,.006,hz*1.996,volume*.49)
 tone(hz*3,.112,channel,.014,hz*3,volume*.22)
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
  if (type==='tag-fire'||type==='tag-hit') {
    tone(793,.127,'effects',0,132,.53)
    tone(1010,.079,'effects',.017,250,.34)
    if(type==='tag-hit') {
      tone(983,.092,'effects',.074,1010,.73)
      tone(1360,.147,'effects',.149,1479,.61)
    }
  } else if(type==='tagged') {
    tone(460,.31,'effects',0,186,.87)
    tone(520,.34,'effects',.07,211,.47)
  } else if(type==='cast') {
    tone(346,.23,'effects',0,947,.34)
    tone(837,.139,'effects',.19,195,.41)
    tone(520,.126,'effects',.319,92,.25)
  } else if(type==='splash') {
    for (let j=0;j<6;j++)tone(175+j*88,.13,'effects',j*.024,665+j*79,.26)
  } else if(type==='axe') {
    tone(140,.153,'effects',0,58,.87)
    tone(765,.049,'effects',0,201,.47)
    tone(328,.23,'effects',.026,178,.48)
  } else if(type==='bullseye'||type==='caught-fish') {
    tone(type==='bullseye'?172:452,.19,'effects',0,91,.82)
    for (const [j,n] of [628,786,942,1256].entries()) tone(n,.19,'effects',.056+j*.067,n,.61)
  } else if(type==='fall') {
    tone(489,.41,'effects',0,121,.71)
    tone(171,.19,'effects',.376,49,.93)
    tone(89,.22,'effects',.418,53,.63)
  } else if (type === 'pursuit') {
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
    clip = fetch(asset('/voices/' + line + '.mp3'))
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
