import { classic, sameRules, validRules, type HouseRules } from '../shared/rules'
import type {RoomState} from '../shared/data'

const checks=['Relaxed','Regular','Frequent']
export function roomRules(s: RoomState) {
  const rules=s.rules??classic
  return `<button class="houseRules" data-act="houseRules" aria-haspopup="dialog">
    <b>${sameRules(rules)?'House rules':'Custom rules'}</b>
    <small>${rules.clock}s · $${rules.wallet} · ${checks[rules.checkIns]}</small>
  </button>`
}
const sets=[
  ['clock','Group Sus','Seconds per point when everyone is sober. Drinks still slow the timer.',[[4,'4 sec'],[3,'3 sec'],[2,'2 sec']]],
  ['wallet','Starting cash','Each player gets their own spending money.',[[25,'$25'],[45,'$45'],[70,'$70']]],
  ['checkIns','Check-ins from home','Changes how often texts arrive. You have 60 seconds to reply and 3 seconds to pick up a call.',checks.map((v,i)=>[i,v])],
] as const

export function houseSheet(s: RoomState,me:string){
  const allowed=s.phase==='LOBBY'&&s.host===me&&!s.resume
  const r=s.rules??classic
  return `<div class="dimmer">
    <section class="sheet modal ruleSheet" role="dialog" aria-labelledby="rulesTitle">
      <div class="space"><div><small>${s.resume?'Saved night':allowed?'Host settings':'Set by the host'}</small><h2 id="rulesTitle">House rules</h2></div>
      <button data-act="close">${allowed?'Cancel':'Done'}</button></div>
      ${sets.map(([key,title,hint,choices])=>`
      <div role="group" aria-label="${title}"><h3>${title}</h3>
        <p>${hint}</p>
        <div class="ruleChoices">${choices.map(([id,name])=>`<button data-choice="${key}" value="${id}" aria-pressed="${id===r[key]}" ${allowed?'':'disabled'}>${name}</button>`).join('')}</div>
      </div>`).join('')}
      ${allowed?`${s.solo?'':'<p>Changing the rules asks everyone else to ready up again.</p>'}
      <div class="row"><button data-act="classicRules">Defaults</button><button class="yellow" data-act="applyRules">Apply rules</button></div>`:''}
    </section>
  </div>`
}

function showChoice(el:HTMLElement, key:keyof HouseRules, n:number){
  for(const b of el.querySelectorAll<HTMLButtonElement>('[data-choice="'+key+'"]'))
    b.setAttribute('aria-pressed',String(Number(b.value)===n))
}
export function selectRule(b:HTMLButtonElement, s:RoomState, me:string, apply:(rules:HouseRules)=>void){
  const sheet=b.closest<HTMLElement>('.ruleSheet')
  if(!sheet||b.dataset.act==='close')return false
  if(s.host!==me || s.phase!=='LOBBY'||s.resume)return true
  if(b.dataset.choice)showChoice(sheet,b.dataset.choice as keyof HouseRules,+b.value)
  else if(b.dataset.act==='classicRules')for(const [key] of sets)showChoice(sheet,key,classic[key])
  else if(b.dataset.act==='applyRules'){
    const rules=Object.fromEntries(sets.map(([key])=>[key,Number(sheet.querySelector<HTMLButtonElement>('[data-choice="'+key+'"][aria-pressed=true]')?.value)]))
    if(validRules(rules)) apply(rules)
  }
  return true
}
