import {pickupIcon} from './propIcon'
import {props,names as cast} from '../shared/data'
import {effectText} from '../shared/party'
import {perceivedProp} from '../shared/buzz'
import {usableBag,limitUse,canSendCash,pizzaRound,slicePrice,counter,pillHint} from '../shared/commerce'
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
    const key = state + (i === me ? ' self' : '')
    if (slot.className !== key) {
      slot.className = key
      slot.title = player.id + (i === me ? ' (you)' : '') + ' · ' + state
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
    template('suspicion', 'Group Sus', 100) + template('personal', 'Visibility', visibilityMax)
  $('fp').insertAdjacentHTML(
    'beforeend',
    '<button id="pack" aria-expanded="false" aria-controls="contents"></button><div id="contents" hidden><strong>SUPPLIES · ONE USE EACH</strong><div id="inHand" hidden></div><button data-role="local:shop" id="curbside" hidden></button><button data-role="kit"><b id="kitName"></b><span id="kitText"></span></button><button data-role="outfit"><b id="perkName"></b><span id="perkText"></span></button><div id="satchel"></div><div id="packRates"><b id="clockHelp"></b><div id="drinkHelp"></div><div id="riskHelp"></div></div></div><div id="lights" hidden><span></span><span></span><span></span><b id="startCount"></b></div><div id="lap" hidden></div>',
  )
  $('pack').onclick = () => togglePack()
}
export function togglePack(show?: boolean) {
  const el = $('contents')
  if (!el) return
  el.hidden = !(show ?? el.hidden)
  if(!el.hidden&&document.pointerLockElement)document.exitPointerLock()
  $('pack').setAttribute('aria-expanded', String(!el.hidden))
}
function talk(w: World, now: number, i: number) {
  const msg = w.voice
  if (!msg || msg.until <= now || w.raid) return ''
  const el = $('fp')
  if (el.dataset.spoken !== String(msg.id)) {
    el.dataset.spoken = String(msg.id)
    if(!w.people[i]?.phone?.talk && !$('streetDesk'))
      void streetLine(msg.line,msg.name,w.voiceSeed)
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
    'Your detection rate is ×' +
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
  label('pack', 'Pack ' + (2 - Number(!!me.kitUsed) - Number(!!me.outfitUsed)+(me.bag?.length??0)))
  const slot=$('satchel')
  const friends=cast.map((_,n)=>n).filter(n=>canSendCash(s,i,n))
  const slice=pizzaRound(s,i)
  const run=w.city?.driving?.[i]
  const curb = p.seat>=0 && !p.ring && !w.city?.guests?.[i] && counter(w,i)
  const stock = $('curbside')
  stock.hidden = !curb || curb.kind!=='shop'
  if (curb && curb.kind==='shop') label('curbside','Shop from vehicle · '+curb.name)
  const hand=$('inHand')
  const description=pillHint(s,i)
  const signature=[description,run?.reward,slice?.id,slice?.count,slice?.bought,touch,me.cash,me.bag,p.held,me.safetyPass,me.slippers,me.silent,p.gift,usableBag(w,i),w.city?.target,limitUse(w,i,10),p.buzz?.doses,p.buzz?.shift,friends].join('/')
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
        (touch?'':'G · ')+pickupIcon(id)+' Use '+props[id]+'</b><span>'+(why||effectText(id,p.buzz?.doses))+'</span></button>'+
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
      (slice?'<button data-role="'+slice.id+'" '+((me.cash??0)<slicePrice||slice.bought?'disabled':'')+'><b>'+
        (slice.bought?'Pizza shared':(slice.count?'Join the pizza round':'Order a slice')+' · $'+slicePrice)+'</b><span>'+
        (slice.bought?'Next round after the event':('−'+slice.relief+' Group Sus · −1 visibility · once per leg'))+'</span></button>':'')+
      (friends.length?'<div class="donate">'+friends.map(j=>'<button data-role="share:'+j+'" '+((me.cash??0)<5?'disabled':'')+'>Give '+cast[j]+' $5</button>').join('')+'</div>':''):''
  }
  const leg=$('cleanLeg')
  if(leg)label('cleanLeg',run?.reward?'Clean drive · +$'+run.reward+' earned':
    'Clean drive · '+Math.floor(run?.metres??0)+'/150 m · earn $2–4 and lower Group Sus')
  const title = $('kitName')
  const key = String(s.kit ?? 0) + touch
  if (title.dataset.kit !== key) {
    title.dataset.kit = key
    title.innerHTML = (touch ? '' : 'K  ·  ') + kitIcon(s.kit ?? 0) + ' ' + kit.name
  }
  label('kitText', me.kitUsed ? 'Used' : kit.detail)
  label('perkName', (touch ? '' : 'O  ·  ') + perk.ability)
  label('perkText', me.outfitUsed ? 'Used' : perk.detail)
  $('contents').querySelector<HTMLButtonElement>('[data-role="kit"]')!.disabled = !!me.kitUsed
  $('contents').querySelector<HTMLButtonElement>('[data-role="outfit"]')!.disabled = !!me.outfitUsed
  kartHUD(w, p, now, touch)
  return talk(w, now,i)
}
