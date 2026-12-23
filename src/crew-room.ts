import type {RoomState} from '../shared/data'
import {voice,voiceAvailable} from './voice'
import './crew-room.css'

const microphone = (muted=false) => '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.2" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-4 0h8"/>'+(muted?'<path d="M3 21 21 3" stroke-width="3"/>':'')+'</svg>'
export const roomButton = (s:RoomState, compact=false) => s.solo?'':`<button data-act="crewRoom" class="roomTools ${compact?'':'blue'}" aria-label="Crew and room settings"><svg width="21" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="9" cy="7" r="3.5"/><path d="M2 21v-2a7 5 0 0114 0v2M16 4a3.5 3.5 0 010 7m2 3q4 1 4 5v2"/></svg><span>${compact?'Crew':s.listed?'Manage room':'Crew & voice'}</span></button>`

type Confirm = { action: 'remove'|'handoff'; id: string; nick: string }
export class CrewPanel {
  private s?:RoomState
  private me=''
  private pending?:Confirm
  private badge?:HTMLButtonElement
  private last=''
  constructor(
    private overlay: HTMLElement,
    private send: (action:string, value?:string)=>void,
    private esc: (text:string)=>string,
    private portraits: Record<string,string>,
  ) {
    voice.onChange=()=>this.refresh()
  }
  update(s:RoomState,me:string) {
    this.s=s
    this.me=me
    if (this.visible) this.refresh()
  }
  get visible() {
    return this.overlay.firstElementChild?.id === 'crewTools'
  }
  open() {
    if (!this.s || this.s.solo) return
    this.pending=undefined
    this.last=''
    this.overlay.innerHTML = '<div class="dimmer" id="crewTools"><section class="sheet modal radio" role="dialog" aria-modal="true" aria-labelledby="crewTitle"></section></div>'
    this.refresh()
    this.overlay.querySelector<HTMLElement>('[data-act=close]')?.focus()
  }
  handle(button: HTMLButtonElement) {
    const d=button.dataset
    if (d.mic==='toggle') {
      voice.toggle()
      return true
    }
    if (!this.visible || !this.s) return false
    if (d.mic) {
      if (d.mic==='join') void voice.join()
      if (d.mic==='off') voice.disconnect()
      if (d.mic==='mute'||d.mic==='unmute') voice.toggle()
      if (d.mic==='range') voice.range(!voice.proximity)
      if (d.mic==='silence' && d.peer) voice.toggle(d.peer)
      return true
    }
    if (!d.manage && !d.handoff && !d.remove && !d.confirm) return false
    if (this.s.host!==this.me) return true
    if (d.manage==='lock') this.send('lock')
    else if (this.pending && d.confirm===this.pending.action) {
      const person=this.s.players.find(p=>p.id===this.pending?.id)
      if (person?.online && person.nick===this.pending.nick)
        this.send(this.pending.action,person.id)
      this.pending=undefined
    } else {
      const id=d.remove||d.handoff
      const target=this.s.players.find(p=>p.id===id && p.online)
      this.pending=target && id ? {action:d.remove?'remove':'handoff',id,nick:target.nick} : undefined
    }
    this.refresh()
    if (this.pending) this.overlay.querySelector<HTMLElement>('[data-manage=cancel]')?.focus()
    return true
  }
  private refresh() {
    if (!voice.joined) {
      this.badge?.remove()
      this.badge=undefined
    } else {
      if (!this.badge) {
        this.badge=document.createElement('button')
        this.badge.id='micState'
        this.badge.dataset.mic='toggle'
        document.body.append(this.badge)
      }
      const label = voice.muted?'Microphone muted. Unmute':'Microphone on. Mute'
      this.badge.title=label
      this.badge.setAttribute('aria-label',label)
      this.badge.dataset.muted=String(voice.muted)
      if (this.badge.dataset.glyph !== label) {
        this.badge.dataset.glyph = label
        this.badge.innerHTML=microphone(voice.muted)
      }
    }
    if (!this.visible || !this.s) return
    const s=this.s, host=s.host===this.me
    const locked=s.roomLocked
    if (!host||!s.players.some(p=>p.online&&p.id===this.pending?.id&&p.nick===this.pending.nick))
      this.pending=undefined
    const pending=this.pending
    const mic = voiceAvailable(s,this.me)
    const crew=s.players.filter(p=>p.online)
    const peerStates = crew.map(p=>[p.id,p.nick,p.away,voice.status(p.id),!!this.portraits[p.id]])
    const token=JSON.stringify([s.host,this.me,locked,pending,peerStates,mic,voice.joined,voice.joining,voice.muted,voice.proximity,voice.error])
    if (token===this.last) return
    this.last=token
    const panel=this.overlay.querySelector<HTMLElement>('.radio')!
    const position=panel.scrollTop
    const focus=document.activeElement as HTMLElement
    const button=panel.contains(focus) ? [...panel.querySelectorAll('button')].indexOf(focus as HTMLButtonElement) : -1
    const e=this.esc
    const rows=crew.map(p=>{
      const me=p.id===this.me, name=e(p.nick)
      const status=voice.status(p.id)
      const role=p.id===s.host?'Host':p.away?'Away':''
      const actions=host&&!me ? `<button data-handoff="${p.id}" aria-label="Make ${name} host" ${p.away?'disabled':''}>Make host</button>
          <button data-remove="${p.id}" aria-label="Remove ${name}">Remove</button>`:''
      const silence=voice.joined&&!me&&['Connected','Silenced'].includes(status) ?
        `<button data-mic="silence" data-peer="${p.id}" aria-label="${status==='Silenced'?'Hear':'Mute'} ${name}">${status==='Silenced'?'Hear':'Mute'}</button>`:''
      return `<li><div class="receiver">${this.portraits[p.id]?`<img src="${this.portraits[p.id]}" alt="">`:''}
        <div><b>${name}${me?' · You':''}</b><small>${[p.id,role].filter(Boolean).join(' · ')}</small></div>
        ${voice.joined?`<span>${me?(voice.muted?'Muted':'On air'):status}</span>`:''}</div>
        ${silence||actions?`<div class="radioActions">${silence}${actions}</div>`:''}</li>`
    }).join('')
    const voicePanel = mic ? `<section class="micPanel"><div><strong>${microphone(voice.muted)} ${voice.joined?(voice.muted?'Mic muted':'Mic on'):'Private voice'}</strong>
      ${!voice.joined?`<button class="yellow" data-mic="join" ${voice.joining?'disabled':''}>${voice.joining?'Connecting…':'Join voice'}</button>`:
        `<button class="yellow" data-mic="${voice.muted?'unmute':'mute'}">${voice.muted?'Unmute':'Mute'}</button><button data-mic="off">Leave voice</button>`}</div>
      ${voice.joined?`<button data-mic="range" aria-pressed="${voice.proximity}">Nearby voices · ${voice.proximity?'On':'Off'}</button>
        <p>Nearby mode fades distant voices for you. Everyone on the call can still hear you. Switching tabs mutes your mic.</p>`:
        '<p>Use your mic with friends in this room. Calls connect directly, so peers may see your network address. The game doesn’t record audio.</p>'}
      ${voice.error?'<p role="status">'+e(voice.error)+'</p>':''}</section>`:''
    panel.innerHTML=`<div class="space"><div><small>${s.listed?'PUBLIC':'PRIVATE'} ROOM</small><h2 id="crewTitle">Your crew</h2></div><button class="yellow" data-act="close">Done</button></div>
      ${voicePanel}
      <div class="doorState" data-doors="${locked?'locked':'open'}"><div><b>${locked?'Room locked':'Room open'}</b>
      <small>${locked?'Players with a seat can reconnect.':s.listed?'New players can join.':'Friends can join by code or link.'}</small></div>
      ${host?`<button data-manage="lock">${locked?'Unlock':'Lock'}</button>`:''}</div>
      <ul>${rows}</ul>
      ${pending?`<div class="confirmCrew"><b>${pending.action==='remove'?'Remove '+e(pending.nick)+' and lock the room?':'Make '+e(pending.nick)+' host?'}</b>
        <small>${pending.action==='remove'?'An NPC will take their place.':'They’ll manage the room and its players.'}</small>
        <div class="radioActions"><button data-manage="cancel">Cancel</button><button class="yellow" data-confirm="${pending.action}">${pending.action==='remove'?'Remove':'Transfer'}</button></div></div>`:''}`
    panel.scrollTop=position
    if (button>=0) (panel.querySelectorAll('button')[button]||panel.querySelector('button'))?.focus({preventScroll:true})
  }
}
