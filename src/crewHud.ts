import {crewRoles} from '../shared/crew-roles'
import {patchFor} from '../shared/patches'
import {pairHint} from '../shared/item-pairs'
import {durationText, riskFactors, roleDescription} from './risk-help'
import {keys as gameKeys} from './bindings'
import {tradeUi} from './exchange'
import {pickupIcon} from './propIcon'
import {props,names as cast} from '../shared/data'
import {effectText} from '../shared/party'
import {perceivedProp} from '../shared/buzz'
import {usableBag,limitUse,canSendCash,pizzaRound,slicePrice,pizzaGuests,dinerPrice,boxPrice,counter,pillHint} from '../shared/commerce'
import { kitIcon } from './propIcon'
import type { RoomState } from '../shared/data'
import type { World } from '../shared/sim'
import { kartHUD } from './kart-hud'
import { detectionFactor, visibility, visibilityMax, outfitStats, kits } from '../shared/loadout'
import { susRate, lostCount, beers, blackoutUnits } from '../shared/buzz'
import { streetLine } from './audio'
import './crewHud.css'

const $ = (id: string) => document.getElementById(id)!
function label(id: string, text: string) {
  const el = $(id)
  if (el.textContent !== text) el.textContent = text
}
// Players keep their seats in the strip even when the local camera switches to a spectator.
export function crewStrip(s: RoomState, me: number, portraits: Record<string, string>) {
  let strip = $('crewStrip')
  if (!strip) {
    strip = document.createElement('div')
    strip.id = 'crewStrip'
    strip.setAttribute('role', 'group')
    strip.setAttribute('aria-label', 'Crew')
    const count = document.createElement('strong')
    count.setAttribute('aria-live', 'polite')
    strip.append(count)
    for (const player of s.players) {
      const slot = document.createElement('span')
      slot.textContent = player.id[0]
      strip.append(slot)
    }
    $('fp').append(strip)
  }
  let left = 0
  s.players.forEach((player, i) => {
    if (!player.caught) left++
    const slot = strip.children[i + 1] as HTMLElement
    const state = player.sentHome ? 'home' : player.caught ? 'busted' : player.passed ? 'safe' : 'active'
    const speaking = s.world?.voice?.car?.speaker === i && s.world.step === 'road' &&
      s.world.people[me]?.seat >= 0 && !s.world.city?.guests?.[me] && !s.world.jail && !s.world.raid
    const key = state + (i === me ? ' self' : '') + (speaking ? ' speaking' : '')
    if (slot.className !== key || (slot.dataset.patch || '') !== (player.patch || '')) {
      const patch = patchFor(player.patch)
      slot.dataset.patch = patch?.[0] ?? ''
      slot.style.setProperty('--patch', patch?.[5] ?? '')
      slot.className = key
      slot.title = player.id + (i === me ? ' (you)' : '') + ' · ' + state + (patch ? ' · ' + patch[1] : '')
      slot.setAttribute('role', 'img')
      slot.setAttribute('aria-label', slot.title)
    }
    if (!slot.firstElementChild && portraits[player.id]) {
      const img = new Image()
      img.alt = ''
      img.src = portraits[player.id]
      slot.replaceChildren(img)
    }
  })
  const count = strip.firstElementChild!
  const text = left + '/' + s.players.length + ' left'
  if (count.textContent !== text) count.textContent = text
}

function meter(id: string, n: number, max: number) {
  const el = $(id)
  const value = Math.min(max, Math.max(0, Math.round(n * 10) / 10)),
    pct = (100 * value) / max
  if (el.getAttribute('aria-valuenow') === String(value)) return
  el.setAttribute('aria-valuenow', String(value))
  el.style.setProperty('--fill', pct + '%')
  el.style.setProperty(
    '--tint',
    pct >= 70 ? '#ff796a' : pct >= 38 ? '#ffcc52' : id === 'suspicion' ? '#68ead1' : '#83caff',
  )
  label(id + 'Level', value + '/' + max)
}
const template = (id: string, name: string, max: number) =>
  '<div role="meter" id="' +
  id +
  '" aria-label="' +
  name +
  '" aria-valuemin="0" aria-valuemax="' +
  max +
  '"><b>' +
  name +
  '<em id="' +
  id +
  'Rate"></em></b><span id="' +
  id +
  'Level"></span><i></i></div>'
function build() {
  $('stats').innerHTML =
    template('suspicion', 'Group Sus', 100) + template('personal', 'Visibility', visibilityMax) +
    '<button id="inspectMeters" aria-controls="contents" aria-label="Explain risk and recent Group Sus changes" title="Group Sus, visibility and recent changes"></button>'
  $('fp').insertAdjacentHTML(
    'beforeend',
    `<button id="pack" aria-expanded="false" aria-controls="contents"><b id="loadCount"></b><small id="wallet"></small></button>
    <section id="contents" role="dialog" aria-label="Pack and night status" hidden>
      <div id="bagTabs">
        <button id="backToBag" aria-label="Show gear and items" aria-pressed="true">Pack</button>
        <button id="explainRisk" aria-pressed="false">Risk & log</button>
        <button id="openTrades" aria-pressed="false" hidden>Trade</button>
        <button id="closePack" aria-label="Close pack">×</button>
      </div>
      <section id="tradeDesk" aria-label="Crew trades"></section>
      <div id="activeBenefits"></div>
      <div id="pairHelp" hidden><b></b><span></span></div>
      <div id="inHand" hidden></div>
      <button data-role="local:shop" id="curbside" hidden></button>
      <div id="satchel"></div>
      <strong>Once per night</strong>
      <button data-role="kit"><b id="kitName"></b><span id="kitText"></span></button>
      <button data-role="outfit"><b id="perkName"></b><span id="perkText"></span></button>
      <div id="packRates">
        <strong id="riskNumbers">Risk &amp; recent changes</strong>
        <b id="clockHelp"></b>
        <div id="drinkHelp"></div>
        <div id="riskHelp"></div>
        <div id="visibilityBreakdown"></div>
        <div id="bonusHelp"></div>
        <p id="lowerHeat"></p>
        <ol id="nightTrail"></ol>
        <details id="npcBrief"><summary>NPC teammates</summary><div></div></details>
      </div>
    </section>
    <div id="lights" hidden><span></span><span></span><span></span><b id="startCount"></b></div><div id="lap" hidden></div>`
  )
  $('pack').onclick = () => togglePack()
  $('inspectMeters').onclick = () => togglePack(true,true)
  $('closePack').onclick = () => togglePack(false)
  $('backToBag').onclick = () => showRisk(false)
  $('openTrades').onclick=()=>showRisk(false,true)
  $('explainRisk').onclick = () => showRisk(true)
}

function showRisk(risk:boolean,trade=false) {
  const el=$('contents')
  $('backToBag').setAttribute('aria-pressed',String(!risk&&!trade))
  $('openTrades').setAttribute('aria-pressed',String(trade))
  $('explainRisk').setAttribute('aria-pressed',String(risk))
  el.dataset.page=trade?'trade':risk?'risk':'gear'
  el.scrollTop=0
}

export function togglePack(show?: boolean,risk=false) {
  const el = $('contents')
  if (!el) return
  const open=show??el.hidden
  if(open === !el.hidden && !risk)return
  if(open && $('pack').hidden)return
  if(open) {
    document.dispatchEvent(new CustomEvent('game-panel',{detail:'pack'}))
    if(document.pointerLockElement)document.exitPointerLock()
  }
  const focus=el.contains(document.activeElement)
  el.hidden=!open
  $('pack').setAttribute('aria-expanded',String(open))
  if(open) {
    const trade=!risk&&$('pack').classList.contains('invited')
    showRisk(risk,trade)
    if(!$('fp').classList.contains('touch')) $(risk?'explainRisk':trade?'openTrades':'backToBag').focus({preventScroll:true})
  }else if(focus && !$('pack').hidden)$('pack').focus({preventScroll:true})
}

function mealChoices(order:NonNullable<ReturnType<typeof pizzaRound>>,cash:number,buzz:boolean,guests:number) {
  if(order.bought)return '<span>Food ordered · next round after the event</span>'
  const choice=(suffix:string,name:string,price:number,desc:string)=>
    '<button data-role="'+order.id+suffix+'" '+(cash<price?'disabled':'')+'><b>'+name+' · $'+price+'</b><span>'+desc+'</span></button>'
  const relief='−'+order.relief+' Group Sus · −1 visibility'
  return '<strong>Takeout · pick one per leg</strong>'+
    choice('',order.count?'Join the pizza round':'Order a slice',slicePrice,relief)+
    (buzz?choice(':diner','Diner combo',dinerPrice,relief+' · two waters and easier texts for 60s'):'')+
    (guests?choice(':box','Pizza for '+(guests+1),boxPrice,'−'+(order.relief+2)+' Group Sus · −1 visibility for everyone within 6.5 m'):'')
}

function crewHelp(s:RoomState) {
  const host=$('npcBrief') as HTMLDetailsElement
  const roster=crewRoles.flatMap((role,j)=>{
    const a=s.players[j],assist=s.world?.city?.helpers?.[j]
    if(a.nick||a.online)return []
    const status=a.caught?'Out':assist!==undefined?'Helped '+cast[assist]:role.help
    return ['<p><b>'+cast[j]+' · '+role.label+'</b><br>'+status+'</p>']
  }).join('')
  host.hidden=!roster
  if(host.dataset.read!==roster) {
    host.dataset.read=roster
    host.lastElementChild!.innerHTML=roster
  }
}

function recentChanges(logs:string[]) {
  const trail=$('nightTrail')
  const key=logs.join('\n')
  if(trail.dataset.lines===key)return
  trail.dataset.lines=key
  trail.replaceChildren(...logs.slice(0,6).map(text=>{
    const item=document.createElement('li')
    const change=text.match(/\s+([+-]\d+(?:\.\d+)?) Sus$/)
    item.textContent=change?text.slice(0,change.index):text
    if(change){
      const amount=document.createElement('span')
      amount.className=change[1].startsWith('+')?'hot':'cool'
      amount.textContent=change[1]+' Sus'
      item.append(amount)
    }
    return item
  }))
}
function talk(w: World, now: number, i: number) {
  const msg = w.voice
  if (!msg || msg.until <= now || w.raid) return ''
  const person = w.people[i]
  if (msg.car && (person?.seat < 0 || person?.phone?.talk || person?.phone?.state === 'call' ||
      w.city?.guests?.[i] || w.step !== 'road' || w.jail || w.incident || $('streetDesk'))) return ''
  const el = $('fp')
  if (el.dataset.spoken !== String(msg.id)) {
    el.dataset.spoken = String(msg.id)
    if(!w.people[i]?.phone?.talk && !$('streetDesk'))
      void streetLine(msg.line,msg.name,w.voiceSeed,undefined,msg.car && { id:msg.id, speaker:msg.car.speaker })
  }
  return msg.name + '  ·  ' + msg.line
}
export function crewHUD(s: RoomState, w: World, i: number, now: number, touch: boolean, active: boolean) {
  if (!$('pack')) build()
  const me = s.players[i],
    p = w.people[i],
    kit = kits[s.kit ?? 0],
    perk = outfitStats[s.outfit]
  meter('suspicion', s.sus, 100)
  meter('personal', visibility(s, i), visibilityMax)
  const hazy = lostCount(p)
  const rate = susRate(s),
    interval = rate ? Math.round(10 / rate) / 10 : 0
  const detection = detectionFactor(s, i).toFixed(2)
  label('suspicionRate', s.sus === 100 ? 'MAX' : rate ? (hazy ? 'Slow' : '+1/' + interval + 's') : 'Ⅱ')
  label('personalRate', '×' + detection)
  label(
    'clockHelp',
    s.sus === 100
      ? 'Group Sus is full'
      : rate
        ? hazy
          ? 'Group Sus is rising more slowly'
          : 'Group Sus rises by 1 every ' + interval + 's'
        : 'Group Sus paused',
  )
  const count = hazy ? 'Lost count' : beers(p) + (beers(p) === 1 ? ' beer' : ' beers')
  label(
    'drinkHelp',
    count +
      ' · Blackout at ' +
      blackoutUnits / 2 +
      ' · Mushrooms ' +
      (p.buzz?.doses || 0) +
      '/3 to Hero Trip',
  )
  label(
    'riskHelp',
    'Base detection ×' +
      detection +
      ' with SWAT and guards. Visibility also affects witnesses and bedroom noise.',
  )
  $('pack').hidden =
    !active ||
    !!w.incident ||
    !!w.jail ||
    !!p.ring ||
    w.zone === 3 ||
    w.step === 'places' ||
    w.step === 'prizes'
  if ($('pack').hidden) togglePack(false)
  $('inspectMeters').hidden=$('pack').hidden
  label('wallet', w.city?'$'+(me.cash??0):'')
  label('loadCount', 'Pack ' + (2 - Number(!!me.kitUsed) - Number(!!me.outfitUsed)+(me.bag?.length??0)))
  if(!$('contents').hidden){
    recentChanges(s.logs)
    if($('contents').dataset.page==='risk')crewHelp(s)
    const factors=riskFactors(s,i,now)
    label('activeBenefits',durationText(s,i,now))
    label('visibilityBreakdown',factors.source)
    label('bonusHelp',factors.pressure)
    const started=p.pair&&now<p.pair.until?p.pair:undefined
    const pair = w.city && p.buzz?.vision!=='props' ? pairHint([p.held,...(me.bag??[])],started?.id) : undefined
    const hint=$('pairHelp')
    hint.hidden=!pair
    if(pair){
      const title=(started?Math.ceil((started.until-now)/1000)+'s':pair.ready?'Combo ready':'Combo')+' · '+pair.order
      if(hint.firstElementChild!.textContent!==title)hint.firstElementChild!.textContent=title
      if(hint.lastElementChild!.textContent!==pair.benefit)hint.lastElementChild!.textContent=pair.benefit
      hint.classList.toggle('ready',pair.ready)
    }
    label('riskNumbers', 'Group Sus '+$('suspicionLevel').textContent+' · Visibility '+$('personalLevel').textContent)
    label('lowerHeat',factors.advice?factors.advice:w.raid ? 'Break sight first. Getting spotted on your way into cover can give you away.' :
      s.sus>=65 ? 'The whole crew is drawing attention. Try a group break or split a pizza before the next stop.' :
      w.city ? 'Clean driving and good breaks cool the group down. Crashes and reports can bring SWAT.' :
      'Drinking slows the clock but makes timing harder. A blackout gives the whole crew away.')
  }
  const slot=$('satchel')
  const friends=cast.map((_,n)=>n).filter(n=>canSendCash(s,i,n))
  tradeUi(s,i,now,active,friends)
  const slice=pizzaRound(s,i)
  const diners=slice&&!slice.bought?pizzaGuests(s,i).length:0
  const run=w.city?.driving?.[i]
  const curb = p.seat>=0 && !p.ring && !w.city?.guests?.[i] && counter(w,i)
  const stock = $('curbside')
  stock.hidden = !curb || curb.kind!=='shop'
  if (curb && curb.kind==='shop') label('curbside','Shop from vehicle · '+curb.name)
  const hand=$('inHand')
  const description=pillHint(s,i)
  const trickMode=w.step==='activity'&&!w.raid&&(w.festival?.kind==='skate'||w.festival?.kind==='alpine')
  const signature=[gameKeys.revision,trickMode,description,run?.reward,slice?.id,slice?.count,slice?.bought,diners,!!p.buzz?.units,touch,me.cash,me.bag,p.held,me.safetyPass,me.slippers,me.silent,p.gift,usableBag(w,i),w.city?.target,limitUse(w,i,10),p.buzz?.doses,p.buzz?.shift,friends].join('/')
  if(slot.dataset.key!==signature){
    slot.dataset.key=signature
    const passive=[me.safetyPass?'Escape ready':'',me.slippers?'Quiet soles':'',me.silent?'Silent mode':'',p.gift].filter(Boolean)
    const full=(me.bag?.length??0)>=4
    hand.hidden = p.held < 0 || !usableBag(w,i)
    if (hand.hidden) hand.replaceChildren()
    else {
      const id=perceivedProp(p,p.held),restricted=limitUse(w,i,p.held)
      const why=restricted?'Use on foot outside':id===35?description:''
      hand.innerHTML='<strong>IN HAND</strong><button data-role="item" '+(restricted?'disabled':'')+'><b>'+
        (touch||trickMode?'':gameKeys.label('KeyG')+' · ')+pickupIcon(id)+' Use '+props[id]+'</b><span>'+(why||effectText(id,p.buzz?.doses))+'</span></button>'+
        (w.city?'<button data-role="stow:'+p.held+'" '+(full?'disabled':'')+'><b>'+(full?'Bag full':'Pack '+props[id]+' for later')+'</b></button>':'')
    }
    slot.innerHTML=w.city?'<strong>$'+me.cash+' · BAG '+(me.bag?.length??0)+'/4</strong>'+
      (passive.length?'<span>'+passive.join(' · ')+'</span>':'')+
      (me.bag??[]).map((n,j)=>{
        const id=perceivedProp(p,n),restricted=limitUse(w,i,n)
        return '<button data-role="bag:'+j+':'+n+'" '+(usableBag(w,i)&&!restricted?'':'disabled')+'><b>'+
          (touch?'':j+1+' · ')+pickupIcon(id)+' Use '+props[id]+'</b><span>'+(restricted?'Use on foot outside':(id===35&&description)||effectText(id,p.buzz?.doses))+'</span></button>'
      }).join('')+
      (slice?'<span id="cleanLeg"></span>':'')+
      (slice?mealChoices(slice,me.cash??0,!!p.buzz?.units,diners):''):''
  }
  const leg=$('cleanLeg')
  if(leg)label('cleanLeg',run?.reward?'Clean drive · +$'+run.reward+' earned':
    'Clean drive · '+Math.floor(run?.metres??0)+'/150 m · earn $2–4 and lower Group Sus')
  const title = $('kitName')
  const key = String(s.kit ?? 0) + touch + gameKeys.revision
  if (title.dataset.kit !== key) {
    title.dataset.kit = key
    title.innerHTML = (touch ? '' : gameKeys.label('KeyK')+'  ·  ') + kitIcon(s.kit ?? 0) + ' ' + kit.name
  }
  label('kitText',roleDescription(s,i,'kit',now))
  label('perkName', (touch ? '' : gameKeys.label('KeyO')+'  ·  ') + perk.ability)
  label('perkText',roleDescription(s,i,'outfit',now))
  $('contents').querySelector<HTMLButtonElement>('[data-role="kit"]')!.disabled = !!me.kitUsed
  $('contents').querySelector<HTMLButtonElement>('[data-role="outfit"]')!.disabled = !!me.outfitUsed
  kartHUD(w, p, now, touch)
  return talk(w, now,i)
}
