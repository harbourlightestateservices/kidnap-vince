import type { RoomState } from '../shared/data'
import { visiting } from '../shared/visits'

export function voiceAvailable(s: RoomState, me: string) {
  return !s.solo && !s.listed && !!me && s.players.some(p => p.id === me && p.online)
}

export function voiceLevel(distance: number, separated = false) {
  if (separated || !Number.isFinite(distance)) return 0
  const t = Math.max(0, Math.min(1, (distance - 6) / 32))
  return 1 - t * t * (3 - 2 * t)
}

function nearby(s: RoomState, me: string, id: string) {
  const w = s.world
  if (s.phase !== 'WORLD' || !w) return 1
  const a = s.players.findIndex(p => p.id === me)
  const b = s.players.findIndex(p => p.id === id)
  if (!w.people[a] || !w.people[b]) return 0
  const guest = visiting(w,a), friend = visiting(w,b)
  const p = guest || w.people[a], q = friend || w.people[b]
  const apart = guest?.place !== friend?.place ||
    w.people[a].inside !== w.people[b].inside ||
    (w.step === 'house' && w.people[a].inside) ||
    !!s.players[a].caught !== !!s.players[b].caught
  return voiceLevel(Math.hypot(p.x-q.x,p.z-q.z),apart)
}

type Signal = {
  op: 'hello'|'ack'|'offer'|'answer'|'ice'|'off'
  id: string
  for?: string
  sdp?: string
  ice?: RTCIceCandidateInit
}
export function incomingSignal(value: unknown, session: string): value is Signal {
  if (!value || typeof value !== 'object') return false
  const m = value as Signal
  if (typeof m.id !== 'string' || !/^[a-zA-Z0-9-]{1,50}$/.test(m.id)) return false
  if (m.op === 'hello') return true
  if (m.for !== session) return false
  if (m.op === 'ack' || m.op === 'off') return true
  if (m.op === 'offer' || m.op === 'answer')
    return typeof m.sdp === 'string' && m.sdp.length < 11700 && m.sdp.startsWith('v=0')
  return m.op === 'ice' && typeof m.ice?.candidate === 'string' && m.ice.candidate.length < 1024
}

type Peer = {
  pc: RTCPeerConnection
  session: string
  incoming: RTCIceCandidateInit[]
  sink?: HTMLAudioElement
  gain?: GainNode
  source?: MediaStreamAudioSourceNode
  failTimer?: number
}
type Send = (to: string, data: Signal) => void

/** Private, opt-in, ephemeral calls. Room snapshots never contain microphone data. */
export class CrewVoice {
  private stream?: MediaStream
  private context?: AudioContext
  private peers = new Map<string,Peer>()
  private roster = new Set<string>()
  private session = ''
  private me = ''
  private send?: Send
  private current?: RoomState
  private lastMix = 0
  private quiet = false
  private epoch = 0
  private ignored = new Set<string>()
  private failed = new Set<string>()
  private listening = false
  muted = false
  proximity = false
  joining = false
  error = ''
  onChange: () => void = () => {}

  get joined() { return !!this.stream }
  get available() { return !!this.current && voiceAvailable(this.current,this.me) }
  get supported() {
    return !!globalThis.navigator?.mediaDevices?.getUserMedia && typeof RTCPeerConnection !== 'undefined'
  }
  status(id: string) {
    const peer = this.peers.get(id)
    if (this.failed.has(id)) return 'No audio'
    if (!peer) return 'Off'
    return peer.pc.connectionState === 'connected' ? this.ignored.has(id) ? 'Silenced' : 'Connected' : 'Connecting'
  }
  update(state: RoomState, me: string, send: Send, quiet: boolean) {
    if (this.me !== me || !voiceAvailable(state,me)) {
      if (this.stream || this.joining) this.disconnect()
    }
    this.current = state
    this.me = me
    this.send = send
    this.quiet = quiet
    if (!this.stream) return
    const seats = new Set(state.players.filter(p => p.online && p.id !== me).map(p => p.id))
    for (const id of this.roster) {
      if (seats.has(id)) continue
      this.drop(id)
      this.ignored.delete(id)
      this.failed.delete(id)
    }
    for (const to of seats) if (!this.roster.has(to))
      this.send(to,{ op:'hello', id:this.session })
    this.roster = seats
    if (performance.now()-this.lastMix>100) this.mix()
  }
  async join() {
    if (!this.available || this.joining || this.stream) return
    this.error = ''
    if (!this.supported) {
      this.error = 'Voice needs a secure browser with microphone support.'
      this.onChange()
      return
    }
    this.joining = true
    this.onChange()
    const epoch = ++this.epoch
    try {
      // Resume directly on the user gesture for browsers that gate playback.
      if (typeof AudioContext !== 'undefined') {
        this.context = new AudioContext()
        void this.context.resume().catch(() => {})
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio:{ echoCancellation:true, noiseSuppression:true, autoGainControl:true, channelCount:1 },
        video:false,
      })
      if (!this.available || epoch !== this.epoch || document.hidden) {
        stream.getTracks().forEach(t => t.stop())
        if (epoch === this.epoch) this.disconnect()
        return
      }
      this.stream=stream
      this.joining=false
      this.session=crypto.randomUUID()
      this.muted=false
      stream.getAudioTracks()[0].onended = () => {
        if (epoch !== this.epoch) return
        this.disconnect()
        this.error='Microphone disconnected. Join again when it’s ready.'
        this.onChange()
      }
      if (!this.listening) {
        this.listening=true
        window.addEventListener('pagehide', this.hide)
        document.addEventListener('visibilitychange', this.visibility)
      }
      this.update(this.current!,this.me,this.send!,this.quiet)
    } catch (e) {
      if (epoch !== this.epoch) return
      this.disconnect()
      this.error = (e as Error).name === 'NotAllowedError'
        ? 'Microphone access is off. Allow it in your browser to join voice.'
        : 'No microphone available. Check the device and try again.'
    }
    this.onChange()
  }

  private hide = () => this.disconnect()
  private visibility = () => {
    if (this.stream && document.hidden) this.muted = true
    this.mix()
    this.onChange()
  }
  private mix() {
    if (!this.stream) return
    this.lastMix = performance.now()
    for (const track of this.stream.getAudioTracks()) track.enabled = !this.muted && !document.hidden
    for (const [id, peer] of this.peers) {
      const gain = this.quiet || document.hidden || this.ignored.has(id) ? 0 :
        this.proximity && this.current ? nearby(this.current,this.me,id) : 1
      if (peer.gain) peer.gain.gain.setTargetAtTime(gain, peer.gain.context.currentTime,.075)
      else if (peer.sink) {
        peer.sink.muted = gain === 0
        peer.sink.volume = gain
      }
    }
  }
  toggle(id?:string) {
    if (!this.stream) return
    if (id) {
      if (this.ignored.has(id)) this.ignored.delete(id)
      else this.ignored.add(id)
    } else this.muted = !this.muted
    this.mix()
    this.onChange()
  }
  range(enabled:boolean) {
    this.proximity=enabled
    this.mix()
    this.onChange()
  }
  private drop(id:string) {
    const peer=this.peers.get(id)
    if (!peer) return
    this.peers.delete(id)
    clearTimeout(peer.failTimer)
    peer.pc.ontrack = null
    peer.pc.onicecandidate = null
    peer.pc.onconnectionstatechange = null
    peer.pc.close()
    peer.source?.disconnect()
    peer.gain?.disconnect()
    if (peer.sink) {
      peer.sink.pause()
      peer.sink.srcObject=null
    }
  }
  disconnect() {
    this.epoch++
    for (const [id,peer] of this.peers) {
      try { this.send?.(id,{op:'off',id:this.session,for:peer.session}) } catch {}
      this.drop(id)
    }
    if(this.listening){
      window.removeEventListener('pagehide',this.hide)
      document.removeEventListener('visibilitychange',this.visibility)
      this.listening=false
    }
    this.stream?.getTracks().forEach(t=>{ t.onended=null; t.stop() })
    this.stream=undefined
    void this.context?.close().catch(()=>{})
    this.context=undefined
    this.roster.clear()
    this.failed.clear()
    this.ignored.clear()
    this.error=''
    this.muted=this.joining=false
    this.session=''
    this.onChange()
  }
  private open(id:string, session:string) {
    this.drop(id)
    this.failed.delete(id)
    // Peers connect directly. Do not spend game traffic on audio streams.
    const pc = new RTCPeerConnection({
      iceServers:[{urls:'stun:stun.l.google.com:19302'}],
      bundlePolicy:'max-bundle',
    })
    const peer:Peer = {pc,session,incoming:[]}
    this.peers.set(id,peer)
    for (const track of this.stream!.getAudioTracks()) pc.addTrack(track,this.stream!)
    pc.onicecandidate = e => {
      if (e.candidate && this.peers.get(id)===peer)
        this.send?.(id,{op:'ice',id:this.session,for:session,ice:e.candidate.toJSON()})
    }
    pc.ontrack = e => {
      if(e.track.kind!=='audio'||peer.sink || this.peers.get(id)!==peer)return
      const sink = new Audio()
      peer.sink=sink
      const incoming = new MediaStream([e.track])
      sink.muted=true
      sink.srcObject=incoming
      if (this.context && this.context.state!=='closed') {
        peer.source = this.context.createMediaStreamSource(incoming)
        peer.gain = this.context.createGain()
        peer.gain.gain.value=0
        peer.source.connect(peer.gain).connect(this.context.destination)
      }
      this.mix()
      void sink.play().catch(()=>{})
    }
    const giveUp = () => {
      if (this.peers.get(id)!==peer || pc.connectionState==='connected') return
      this.drop(id)
      this.failed.add(id)
      this.onChange()
    }
    peer.failTimer=window.setTimeout(giveUp,22000)
    pc.onconnectionstatechange = () => {
      if(this.peers.get(id)!==peer)return
      if (pc.connectionState==='connected') clearTimeout(peer.failTimer)
      if (pc.connectionState==='failed') return giveUp()
      if (pc.connectionState==='disconnected') {
        clearTimeout(peer.failTimer)
        peer.failTimer=window.setTimeout(giveUp,9000)
      }
      this.onChange()
    }
    return peer
  }
  async receive(from:string, value:unknown) {
    if (!this.stream || !this.available || !this.roster.has(from) || !incomingSignal(value,this.session)) return
    const m=value, epoch=this.epoch
    let peer=this.peers.get(from)
    if (m.op==='off') {
      if (peer?.session===m.id) {this.drop(from);this.onChange()}
      return
    }
    try {
      if (m.op==='hello'||m.op==='ack') {
        if (m.op==='hello') this.send?.(from,{op:'ack',id:this.session,for:m.id})
        if (peer?.session===m.id) return
        peer=this.open(from,m.id)
        this.onChange()
        // The lower seat name always makes the offer, including simultaneous joins.
        if (this.me>from) return
        await peer.pc.setLocalDescription(await peer.pc.createOffer())
        if (this.peers.get(from)===peer)
          this.send?.(from,{op:'offer',sdp:peer.pc.localDescription!.sdp,id:this.session,for:m.id})
        return
      }
      if (!peer || peer.session!==m.id) return
      const pc=peer.pc
      if (m.op==='ice' && m.ice) {
        if (pc.remoteDescription) await pc.addIceCandidate(m.ice)
        else if (peer.incoming.length<32) peer.incoming.push(m.ice)
        return
      }
      if (m.op==='offer' && this.me>from && pc.signalingState==='stable') {
        await pc.setRemoteDescription({type:'offer',sdp:m.sdp})
        await pc.setLocalDescription(await pc.createAnswer())
        if (this.peers.get(from)===peer)
          this.send?.(from,{op:'answer',sdp:pc.localDescription!.sdp,id:this.session,for:m.id})
      } else if (m.op==='answer' && this.me<from && pc.signalingState==='have-local-offer') {
        await pc.setRemoteDescription({type:'answer',sdp:m.sdp})
      } else return
      for (const ice of peer.incoming.splice(0)) await pc.addIceCandidate(ice)
    } catch {
      if(epoch!==this.epoch || this.peers.get(from)!==peer || m.op==='ice')return
      this.drop(from)
      this.failed.add(from)
      this.onChange()
    }
  }
}

export const voice = new CrewVoice()
