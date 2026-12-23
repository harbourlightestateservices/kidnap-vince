import {preference, remember} from './preferences'

// Left column is the canonical game action. Rebinding only changes physical
// input. Network messages, touch buttons, bots and replays keep their meaning.
export const keyGroups: [string, Record<string,string>][] = [
  ['Move & drive', {
    KeyW:'Forward · gas', KeyS:'Back · reverse', KeyA:'Left', KeyD:'Right',
    ShiftLeft:'Sprint', Space:'Jump · brake', KeyQ:'Aim at goal', KeyX:'Enter or exit ride',
    KeyC:'Crouch · camera', KeyZ:'Lie down', KeyH:'Horn', KeyR:'Search · reset ride',
  }],
  ['Talk & interact', {
    KeyE:'Use · hold · struggle', KeyP:'Phone · answer', KeyM:'Map', KeyY:'Talk to a local',
    KeyN:'Take a photo', KeyJ:'Punch', KeyI:'Pack',
  }],
  ['Gear & abilities', {
    KeyG:'Use item', KeyV:'Drop', KeyT:'Stash', KeyK:'Use kit', KeyO:'Outfit ability',
    KeyF:'Power-up', KeyB:'Burst',
  }],
]
const stock=keyGroups.flatMap(([,group])=>Object.keys(group))
const symbols:Record<string,string> = {
  ShiftLeft:'Shift',Space:'Space',Comma:',',Period:'.',Slash:'/',Minus:'−',Equal:'=',BracketLeft:'[',
  BracketRight:']',Semicolon:';',Quote:"'",Backslash:'\\',
}
const legal=(key:string)=>/^Key[A-Z]$/.test(key)||Object.hasOwn(symbols,key)
const storage='kvs.keymap.v1'
export class Bindings {
  private keys:Record<string,string>={}
  private reversed=new Map<string,string>()
  private extras=new Map<string,string>()
  private defaults=true
  revision = 0
  constructor(raw?:string|null) {
    this.reset()
    if(!raw)return
    try {
      const data=JSON.parse(raw)
      if(!data||typeof data!=='object'||Array.isArray(data))return
      if (Object.keys(data).some(key=>!stock.includes(key)||typeof data[key]!=='string'||!legal(data[key])))return
      const keys={...this.keys,...data}
      if(new Set(Object.values(keys)).size!==stock.length)return
      this.keys=keys
      this.index()
    }catch {}
  }
  private index(){
    ++this.revision
    this.reversed = new Map(Object.entries(this.keys).map(([k,v])=>[v,k]))
    // L/U belong to trick controls only. When borrowed, move them to the
    // vacant physical keys in stable order, including after a saved reload.
    this.extras.clear()
    const free=stock.filter(k=>!this.reversed.has(k))
    for (const key of ['KeyL','KeyU']) {
      if (this.reversed.has(key) && free.length) this.extras.set(free.shift()!,key)
    }
    this.defaults=stock.every(k=>k===this.keys[k])
  }
  reset(){
    this.keys=Object.fromEntries(stock.map(k=>[k,k]))
    this.index()
  }
  save(){
    return JSON.stringify(Object.fromEntries(Object.entries(this.keys).filter(([a,b])=>a!==b)))
  }
  rebind(action:string, key:string){
    if(!Object.hasOwn(this.keys,action)||!legal(key))return false
    const other=this.reversed.get(key)
    if(other)this.keys[other]=this.keys[action]
    this.keys[action]=key
    this.index()
    return true
  }
  action(code:string, activity=false){
    if(this.defaults)return code
    if(code==='ShiftRight')code='ShiftLeft'
    return this.reversed.get(code)??(activity?this.extras.get(code):undefined)??(Object.hasOwn(this.keys,code)?'':code)
  }
  label(code:string) {
    const assigned=this.keys[code] || [...this.extras].find(([,action])=>action===code)?.[0] || code
    return symbols[assigned]??assigned.replace(/^Key/,'')
  }
  prompt(text:string){
    if(this.defaults || !text)return text
    // Only pass authored control prompts here. Never run this over chat,
    // dialogue, player names or markup.
    return text.replace(/\b(WASD|JJ|KK|Space|SPACE|space|Shift|SHIFT|shift|[A-Z])\b/g,(match,token:string,offset:number)=>{
      if(token==='WASD'||token==='JJ'||token==='KK')return [...token].map(key=>this.label('Key'+key)).join('')
      if((token==='shift'||token==='space') && !/(?:press|hold|tap|hit|use)\s*$/i.test(text.slice(0,offset)))return match
      if(/space/i.test(token))return this.label('Space')
      if(/shift/i.test(token))return this.label('ShiftLeft')
      if((token==='A'||token==='I') &&
        !/(?:press|hold|use|tap|[,+/·])\s*$/i.test(text.slice(0,offset)) &&
        !/^\s*(?:[,+/·]|to\b)/.test(text.slice(offset+1)))return match
      return this.label('Key'+token)
    })
  }
}
export const keys=new Bindings(preference(storage))
export function persistKeys() {
  remember(storage, keys.save())
  if (typeof document!=='undefined') {
    refreshKeyLabels()
    document.dispatchEvent(new Event('gamekeys'))
  }
}
export function refreshKeyLabels() {
  for (const [id,action] of [['rideToggle','KeyX'],['searchSpot','KeyR'],['checkin','KeyP']]){
    const el=document.getElementById(id)
    if(!el)continue
    const name=keys.label(action)
    el.setAttribute('aria-keyshortcuts',name)
    const key=el.querySelector('kbd')
    if(key)key.textContent=name
    if(id==='checkin') {
      el.title='Press '+name+' to open your phone or answer a call'
      el.setAttribute('aria-label','Phone · '+name)
    }
  }
}
