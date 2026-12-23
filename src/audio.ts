import {speechLevel} from './dialogue'
import {HarbourMix} from './mixer'
import type {RoomState} from '../shared/data'
import {asset} from './assets'
import { streetScripts, phoneTrack } from '../shared/voiceClips'
import { phoneRate, type Line } from '../shared/dialogue'
let context: AudioContext | undefined
let mixer:HarbourMix|undefined
let current:RoomState|null=null, listener=-1
let interval:number|undefined
let paused=false
export function effectsContext(){return prefs.muted?undefined:context}
// Vehicle and activity engines already scale with the effects preference.
export function effectsOutput(ctx:AudioContext){return mixer?.ctx===ctx?mixer.scaledEffects:ctx.destination}
export function listen(s:RoomState|null,i:number){
  if(current?.phase==='WORLD'&&s?.phase!=='WORLD')stopLine()
  if(s?.world?.raid && channel==='street') stopStreetLine()
  current=s;listener=i
}
function savedSettings(){
  try{return JSON.parse(globalThis.localStorage?.getItem('kvs.settings')||'{}')}
  catch{return {}}
}
export const prefs = Object.assign(
  {
    music: 24,
    ambience: 48,
    muted: false,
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
  ambience: number
  muted: boolean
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
  if (!context || !mixer || prefs.muted || document.hidden || !prefs[channel]) return
  const ctx = context,
    osc = ctx.createOscillator(),
    env = ctx.createGain(),
    t = ctx.currentTime + delay
  osc.type = channel === 'effects' ? 'sine' : 'triangle'
  osc.frequency.setValueAtTime(n, t)
  osc.frequency.exponentialRampToValueAtTime(end, t + sec)
  env.gain.setValueAtTime(0.0001, t)
  env.gain.linearRampToValueAtTime(volume * 0.142, t + 0.012)
  env.gain.exponentialRampToValueAtTime(0.0001, t + sec)
  osc.connect(env)
  env.connect(mixer.bus[channel])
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
function fill(){
  if (!context || !mixer || document.hidden || paused || context.state!=='running') return
  const panel=!!document.querySelector('.settings,#streetDesk,#atlas,[aria-modal="true"]')
  mixer.tick(current,listener,panel)
}
export function refreshVolume(){
  mixer?.refresh(document.hidden || paused)
  if(!prefs.voices || prefs.muted)stopLine()
}
function rest(){
  paused=true
  stopLine()
  refreshVolume()
  if(interval!==undefined){window.clearInterval(interval);interval=undefined}
  if(context?.state==='running')void context.suspend().catch(()=>{})
}
function activate(){
  if(document.hidden||!context)return
  paused=false
  refreshVolume()
  if(context.state!=='running')void context.resume().catch(()=>{})
  if(interval===undefined)interval=window.setInterval(fill,58)
}
export function audio() {
  if (!context && window.AudioContext) {
    try{
      const ctx=new AudioContext()
      mixer=new HarbourMix(ctx,prefs)
      context=ctx
    }catch{return}
    document.addEventListener('visibilitychange',()=>document.hidden?rest():activate())
    window.addEventListener('pagehide',rest)
    window.addEventListener('pageshow',activate)
  }
  if(context&&(interval===undefined||context.state!=='running'))activate()
}
export function sound(type: string) {
  if(type==='podium'){
    for(const [i,hz] of [293.66,369.99,440,587.33,739.99,880].entries()){
      const start=.05+i*.103
      tone(hz,i<3?.34:1.03,'effects',start,hz,.52)
      tone(hz*2,.3,'effects',start,hz*2,.14)
    }
    tone(146.83,1.24,'effects',.566,146.83,.61)
  }else if (type==='tag-fire'||type==='tag-hit') {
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

const recordings = new Map<string, Promise<AudioBuffer>>()
let playing: AudioBufferSourceNode | undefined
let cue = 0
function recording(ctx: AudioContext, line: string) {
  let clip = recordings.get(line)
  if (!clip) {
    clip = fetch(asset('/voices/' + line + '.mp3'))
      .then((r) => {
        if (!r.ok) throw new Error('Voice unavailable')
        return r.arrayBuffer()
      })
      .then((data) => ctx.decodeAudioData(data))
    // Keep only the immediately useful voices decoded on memory-limited phones.
    if(recordings.size>=18)recordings.delete(recordings.keys().next().value!)
    recordings.set(line, clip)
    clip.catch(() => { if(recordings.get(line)===clip)recordings.delete(line) })
  }
  return clip
}
let channel:'street'|'phone'|undefined
let browserLine:SpeechSynthesisUtterance|undefined
let speakingId:number|undefined, onset=0
export function streetSpeech(id:number){
  if(channel!=='street' || speakingId!==id || !context || prefs.muted || !prefs.voices || context.state!=='running')return 0
  if(browserLine) return .32+.23*Math.sin(context.currentTime*34)
  const b=playing?.buffer
  if(!b || !playing)return 0
  return speechLevel(b.getChannelData(0),b.sampleRate,(context.currentTime-onset)*playing.playbackRate.value)
}
export function warmCalls(i:number,seed:number) {
  if (context && prefs.voices && !prefs.muted)
    for (const line of ['okay','friends','safe','whisper','fine','good'] as const)
      void recording(context, phoneTrack(line,i,seed))
}
export function stopLine() {
  speakingId=undefined
  cue++
  if (browserLine)window.speechSynthesis?.cancel()
  browserLine=undefined
  playing?.stop()
  playing = undefined
  channel = undefined
  mixer?.unduck()
}
export function stopStreetLine(){ if(channel==='street')stopLine() }
function ended(turn:number){
  if(cue!==turn)return
  channel=undefined
  playing=browserLine=undefined
  mixer?.unduck()
}
// Fixed dialogue travels with the download. Only dynamic phrases (a driver's
// name in a warning, for example) need an installed, local speech voice.
export async function streetLine(text:string,name:string,seed=0,personId?:number){
  const ctx=context
  if(!ctx || !mixer || !prefs.voices || prefs.muted || document.hidden || channel==='phone')return
  stopLine()
  channel='street'
  speakingId=personId
  const turn=cue, key=streetScripts.get(text)
  const signature=Array.from(name).reduce((a,ch)=>a+ch.charCodeAt(0),Math.abs(seed))
  if(key){
    try{
      const sample=await recording(ctx,key)
      if(cue!==turn || !prefs.voices || prefs.muted || document.hidden)return
      const node=ctx.createBufferSource(), eq=ctx.createBiquadFilter(), gain=ctx.createGain()
      node.buffer=sample
      node.playbackRate.value=.944+(signature%7)*.018
      eq.type='peaking'
      eq.frequency.value=190+(signature%5)*63
      eq.gain.value=2.5
      gain.gain.value=1.62
      node.connect(eq).connect(gain).connect(mixer.bus.voices)
      node.onended=()=>ended(turn)
      mixer.duck(sample.duration/node.playbackRate.value+.1)
      playing=node
      onset=ctx.currentTime
      node.start()
      return
    }catch{ /* Retain captions and try a local speech voice. */ }
  }
  if(turn!==cue)return
  try{
    const synth=window.speechSynthesis
    const local=synth?.getVoices().filter(v=>v.localService && v.lang.startsWith('en'))
    if(local?.length && !synth.speaking && typeof SpeechSynthesisUtterance!=='undefined'){
      const speech=new SpeechSynthesisUtterance(text)
      speech.voice=local[signature%local.length]
      speech.pitch=.85+(signature%7)*.05
      speech.volume=prefs.voices/100
      speech.rate=1.1
      browserLine=speech
      speech.onend=speech.onerror=()=>ended(turn)
      mixer.duck(3)
      synth.speak(speech)
      return
    }
  }catch{ /* Some browsers disable synthesis when a web view is embedded. */ }
  ended(turn)
}
export async function playLine(line: Line, i: number, seed: number, female: boolean, soft = false) {
  stopLine()
  const ctx = context,
    turn = cue
  if (!ctx || !prefs.voices || prefs.muted || document.hidden) return
  try {
    channel='phone'
    const key=phoneTrack(line,i,seed)
    const buffer = await recording(ctx,key).catch(()=>recording(ctx,line))
    if (turn !== cue || !prefs.voices || prefs.muted || !mixer || document.hidden) return
    const source = ctx.createBufferSource(),
      gain = ctx.createGain(),
      filter = ctx.createBiquadFilter()
    playing = source
    source.onended=()=>ended(turn)
    source.buffer = buffer
    source.playbackRate.value = phoneRate(line,i,seed,female,soft)
    filter.type = soft ? 'highpass' : female ? 'bandpass' : 'lowpass'
    filter.frequency.value = soft ? 700 : female ? 1550 : 4800
    filter.Q.value = female ? 0.48 : 0.65
    gain.gain.value = soft ? 1.2 : female ? 2.5 : 1.9
    mixer.duck(buffer.duration / source.playbackRate.value+.15)
    source.connect(filter).connect(gain).connect(mixer.bus.voices)
    source.start()
  } catch {
    ended(turn)
    /* Captions and timing still work if audio can't be decoded. */
  }
}
