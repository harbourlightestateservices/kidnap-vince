import { clerkAt } from './job-kiosks'
import { artist, demoLength, metLocal, sample, question, triedPocket } from '../shared/streetActs'
import { pluck, prefs, stopStreetLine, streetLine } from './audio'
import { chapter,sceneAnswer,sceneFor } from '../shared/stories'
import { conversation, localOffer, locals, profession, storyFor, memory, wary } from '../shared/locals'
import { active, names, type RoomState } from '../shared/data'
import {
  assignments,
  counter,
  canChat,
  neighbour,
  streetPerson,
  citizen,
  notes,
  risk,
  procured,
  stockAt,
  serviceAction,
  jobs,
  ribbon,
} from '../shared/commerce'
import { place } from '../shared/city'
import { detour, paradeGoal, paradeCue, parades } from '../shared/fair'
import { choiceFor, pendingExtra, requestFor, weddingExtras } from '../shared/weddingExtras'
import { pickupIcon } from './propIcon'
import type { Controls } from './drive'
import './shops.css'

const $ = (id: string) => document.getElementById(id)!
export const shopOpen = () => !!$('streetDesk')

function option(
  index: number,
  key: string,
  symbol: string,
  title: string,
  desc: string,
  cost: string,
  disabled = false,
) {
  return (
    '<button data-buy="' +
    key +
    '" ' +
    (disabled ? 'disabled' : '') +
    '><i>' +
    symbol +
    '</i><div><b>' +
    title +
    '</b><span>' +
    desc +
    '</span></div><strong>' +
    cost +
    '</strong><kbd>' +
    (index + 1) +
    '</kbd></button>'
  )
}
export class ShopView {
  private current = ''
  private token = ''
  private guest = -1
  private since = 0
  private openedAt = 0
  private tips = ''
  private playing = false
  private storyOpen=false
  private said=""
  private anchor?:HTMLElement
  private riff = ''
  constructor(private controls: Controls) {}
  private frameArea?: {width:number;height:number;edge:number;bottom:boolean}
  private framing(){
    if(!this.frameArea||this.frameArea.width!==innerWidth||this.frameArea.height!==innerHeight){
      const panel=$('streetDesk')?.firstElementChild?.getBoundingClientRect()
      const bottom=innerHeight>=innerWidth && innerWidth<=820
      const edge=panel?(bottom?panel.top/innerHeight:panel.left/innerWidth):.43
      this.frameArea={width:innerWidth,height:innerHeight,edge,bottom}
    }
    return {...this.frameArea,story:this.storyOpen,openedMs:performance.now() - this.openedAt}
  }
  lookingAt() {
    if (this.current === 'local:job') {
      const w = this.controls.state?.world,
        i = this.controls.me
      const q = w && counter(w, i)
      if (q?.kind === 'job' && w!.people[i].seat < 0)
        return { person: { id: q.id, ...clerkAt(q) }, ...this.framing(),clerk:true }
    }
    if (this.current !== 'local:chat') return
    const w = this.controls.state?.world
    const person = w && streetPerson(w, this.guest)
    if (person) return { person, ...this.framing(),clerk:false }
  }
  close() {
    if (!shopOpen()) return
    this.playing = false
    if(this.said)stopStreetLine()
    this.said=''
    this.riff = ''
    $('streetDesk').remove()
    if (this.current === 'local:chat') this.controls.flush('local:bye:' + this.guest)
    if(this.anchor?.isConnected)this.anchor.focus({preventScroll:true})
    this.anchor=undefined
    this.storyOpen=false
    this.current = ''
    this.token = ''
    this.controls.release()
  }
  key(code: string) {
    if (code === 'Escape' || code === 'KeyX') this.close()
    const n = code.match(/^(?:Digit|Numpad)([1-9])$/)?.[1]
    if (n)
      (
        $('streetDesk')?.querySelectorAll('button[data-buy]')[Number(n) - 1] as HTMLButtonElement | undefined
      )?.click()
  }
  begin(command: string) {
    const c = this.controls,
      s = c.state,
      w = s?.world
    if (!w?.city || !c.active()) return
    const speaking = command === 'local:chat'
    const target = speaking ? neighbour(w, w.people[c.me]) : undefined
    if (speaking ? !target : serviceAction(w, c.me)?.id !== command) return
    if (shopOpen()) this.close()
    c.release(false)
    c.flush(target ? command + ':' + target.id : command)
    if (document.pointerLockElement) document.exitPointerLock()
    this.anchor=document.activeElement instanceof HTMLElement? document.activeElement : undefined
    this.storyOpen=false
    this.current = command
    this.openedAt = performance.now()
    this.since = c.clock()
    this.guest = target?.id ?? -1
    this.tips = ''
    const root = document.createElement('div')
    root.id = 'streetDesk'
    root.setAttribute('role', 'dialog')
    root.setAttribute('aria-modal', 'true')
    root.setAttribute('aria-labelledby','deskTitle')
    root.setAttribute('aria-describedby','deskPitch')
    root.onkeydown=(e)=>{
      if(e.key!=='Tab')return
      const buttons=[...root.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
      if(!buttons.length)return
      e.preventDefault()
      const focus=buttons.indexOf(document.activeElement as HTMLButtonElement)
      buttons[(focus+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus()
    }
    root.innerHTML =
      '<section><div class="countertop"><div><small id="deskTag"></small><h2 id="deskTitle"></h2></div><b id="deskWallet"></b><button aria-label="Close" id="deskClose">×</button></div><p id="deskPitch"></p><div id="deskMenu"></div><div role="status" id="deskNote"></div></section>'
    document.body.appendChild(root)
    // Mobile browsers can retarget the synthetic click at the sheet which
    // was created during the opening pointerdown. Accept only a fresh press
    // beginning here, while retaining keyboard and screen-reader activation.
    let pressed: Element | null = null
    const item = (el: EventTarget | null) => (el as Element).closest('button') ?? (el as Element)
    root.onpointerdown = (e) => {
      pressed = item(e.target)
    }
    root.onpointercancel = () => {
      pressed = null
    }
    root.onclick = (e) => {
      const origin = pressed
      pressed = null
      if (e.detail && origin !== item(e.target)) return
      const el = e.target as HTMLElement,
        btn = el.closest('button')
      if (el === root || btn?.id === 'deskClose') {
        this.close()
        return
      }
      const key = btn?.dataset.buy
      if (!key) return
      if(key==='story'||key==='back'){
        this.storyOpen=key==='story'
        this.token=''
        this.update()
        $('deskMenu').scrollTop=0
        $('deskMenu').querySelector<HTMLButtonElement>('button:enabled')?.focus({preventScroll:true})
        return
      }
      if (key.startsWith('job:finish:') && w.city?.job?.kind === 4) pluck(Number(key.split(':')[2]) - 1)
      c.act(key)
      if (key.startsWith('job:parade:')) return
      if (artist(this.guest) && /^social:(help|play|again)/.test(key)) {
        if (key.startsWith('social:play') && this.guest === 7101) pluck(Number(key[11]))
        return
      }
      if (
        key.startsWith('social') ||
        (key.startsWith('job') && (!key.startsWith('job:finish') || w.city?.job?.kind !== 4))
      )
        this.close()
      else {
        if (key.startsWith('job:')) return
        this.since = c.clock() - 50
        this.tips = 'Checking out…'
        $('deskNote').textContent = this.tips
      }
    }
    this.update()
    $('deskClose')?.focus({ preventScroll: true })
  }
  update() {
    const c = this.controls,
      s = c.state,
      w = s?.world,
      i = c.me,
      p = w?.people[i],
      j = w?.city?.job
    const hud = $('sideMission')
    if (hud) {
      hud.hidden =
        !j || !w || !p || !!w.raid || !!w.incident || !!w.jail || !['road', 'return'].includes(w.step)
      if (j && !hud.hidden) {
        const hint =
          c.clock() - this.since < 3500 && j.progress === 0 && j.total - j.ms < 5000
            ? j.kind === 1
              ? ' · ' + ribbon[j.code % 3]
              : j.kind === 4
                ? ' · ' + notes(j.code).join(' ')
                : ''
            : j.kind === 2
              ? ' · ' + (3 - j.damage) + ' tiers'
              : ''
        const extra = pendingExtra(j)
        const nearby = !extra && p && j.target && Math.hypot(p.x - j.target.x, p.z - j.target.z) < 35
        const run = extra ? weddingExtras[extra.kind].title : j.kind === 7 && w?.city?.fair ? paradeGoal(w.city.fair, j) : ''
        const text =
          (nearby ? 'Search gold bin' : (run || (j.kind===6?locals[Math.floor(j.code/3)].name:place(j.from).name)) + ' → ' + place(j.to).name) +
          ' · ' +
          Math.ceil(j.ms / 1000) +
          's' +
          hint
        if (hud.textContent !== text) hud.textContent = text
        hud.title = (run || (j.kind===6?sceneFor(j.code).clues[sceneAnswer(j.code)]:jobs[j.kind].goal)) + ' · ' + place(j.to).name
      }
    }
    if (!shopOpen()) return
    if (
      !w?.city ||
      !s ||
      !p ||
      !c.active() ||
      (this.current === 'local:chat' ? !canChat(w, p) : w.step !== 'road') ||
      !!w.raid ||
      w.incident ||
      w.jail ||
      p.phone?.state === 'call' ||
      p.ring
    )
      return this.close()
    const q = counter(w, i),
      a = s.players[i]
    const person = streetPerson(w, this.guest)
    if (this.current === 'local:chat') {
      if (!person || Math.hypot(p.x - person.x, p.z - person.z) > 4.7) return this.close()
    } else if (serviceAction(w, i)?.id !== this.current) return this.close()
    const act =
      w.city.acts?.[i]?.id === this.guest && this.current === 'local:chat' ? w.city.acts[i] : undefined
    if (this.playing && !act) return this.close()
    this.playing = !!act
    const now = c.clock()
    const show = !!act && now - act.start < demoLength(act) && demoLength(act) > 0
    const beat = act && show ? sample(act, now) : -1
    const light = act?.pattern[beat] ?? -1
    if (act) {
      const clock = $('actTimer')
      if (clock) clock.textContent = Math.max(0, Math.ceil((act.until - now) / 1000)) + 's'
      const tap = act.start + '|' + beat
      if (this.riff !== tap && act.id === 7101 && light >= 0) pluck(light)
      this.riff = tap
    }
    if (this.current==='local:finish' && j)
      $('deskTag').textContent = place(j.to).name + '   /   ' + Math.ceil(j.ms / 1000) + 's'
    if (j?.kind === 7 && j.progress >= 2 && $('paradeMeter')) {
      const cue = paradeCue(j)
      const meter = $('paradeMeter')
      if (meter.hidden !== prefs.motion) meter.hidden = prefs.motion
      if (!prefs.motion) meter.style.setProperty('--pointer', (cue.pointer * 100) + '%')
      const prompt = cue.ready ? 'Now!' : 'Wait'
      if ($('paradeCue').textContent !== prompt) {
        $('paradeCue').textContent = prompt
        $('paradeCue').classList.toggle('ready', cue.ready)
      }
    }
    const signature = [
      act?.step,
      act?.misses,
      act?.repeat,
      beat,
      show,
      q?.id,
      a.cash,
      a.bag,
      a.silent,
      a.safetyPass,
      a.slippers,
      p.gift,
      w.city.met,
      person && triedPocket(w.city, person.id),
      w.city.localVisits?.[i],
      person && memory(w, i, person.id)?.last,
      person && Math.round(risk(s, i, person) * 100),
      person && localOffer(s, i, person).why,
      j?.progress,
      j?.damage,
      j?.code,
      j?.request?.filled,
      this.current === 'local:job' && assignments(w.city).find(a => a.from === q?.id)?.owner,
      j?.source,
      j?.kind,
      person && assignments(w.city).find(a=>a.source===person.id)?.owner,
      this.storyOpen,
      w.city.contacts?.[i]&&JSON.stringify(w.city.contacts[i]),
      p.flair,
      p.phone?.state,
    ].join('/')
    if (signature === this.token) return
    this.token = signature
    this.frameArea=undefined
    $('deskWallet').textContent = '$' + (a.cash ?? 0)
    let title = '',
      tag = '',
      menu = '',
      pitch = '',
      note = ''
    if (this.current === 'local:shop' && q) {
      title = q.name
      tag = q.game + '   /   ' + (a.bag?.length ?? 0) + ' of 4 packed'
      pitch = 'Store supplies in your pack. Tap Pack to use them during play.'
      for (const [index, item] of stockAt(q.id).entries()) {
        const why = procured(s, i, item)
        const symbol =
          item.prop !== undefined
            ? pickupIcon(item.prop)
            : (
                { flowers: '✿', chocolate: '♥', shield: '★', slippers: '☾', hush: '♫' } as Record<
                  string,
                  string
                >
              )[item.key]
        menu += option(
          index,
          'shop:' + q.id + ':' + item.key,
          symbol,
          item.name,
          (item.key === 'flowers' || item.key === 'chocolate') && !w.people[i].phone ? 'Carry to a friend and offer it through Pack → Trade.' : item.desc,
          why || '$' + item.price,
          !!why || item.price > (a.cash ?? 0),
        )
      }
      note = 'Short on cash? Search dumpsters or try a side job.'
    } else if (this.current === 'local:chat' && person) {
      const local = citizen(w, person),
        special = artist(person.id),
        visited = metLocal(w.city, i, person.id)
      const request=special ? undefined : storyFor(w,person)
      const teamJob=assignments(w.city).find(a=>a.source===person.id)
      const known=!!w.city.contacts?.[i]?.[profession(w,person.id)]
      const past = memory(w, i, person.id)
      const canAsk=!!request && !known && !j && !wary(past) && (!visited||!!teamJob)
      $('streetDesk').classList.add('localHero')
      $('streetDesk').classList.toggle('perform', !!act)
      title = local.name
      tag = local.role
      pitch = '“' + conversation(s, i, person) + '”'
      if(request)tag+=' · '+request.story.shift[chapter(w)]
      if(this.storyOpen&&request&&canAsk){
        const story=request.story
        const code=teamJob?.code??request.code
        title=story.title
        tag=local.name+' · '+place(teamJob?.to??request.to).name
        pitch='“'+story.hook+' '+story.ask+' '+story.clues[sceneAnswer(code)]+'”'
        menu=option(0,'social:story:'+person.id,story.icon,teamJob?'Count me in':'I’ll handle it',
          (teamJob?'Help '+names[teamJob.owner]+' at ':'Remember the clue for ')+place(teamJob?.to??request.to).name+'.','Go')
        menu+=option(1,'back','‹','Maybe later','Keep talking.','Back')
        note='Right order +$18 · Helpers +$7 · Group Sus −6. Wrong order +3 Sus.'
      } else if (act && special) {
        const { text, choices } = question(act)
        const playing = light >= 0 && show
        tag = special.story
        title = show ? (playing ? choices[light] : beat < 0 ? 'Get ready' : 'Your turn') : local.name
        pitch = show
          ? act.id === 7101
            ? 'Watch the frets. Repeat the tune after Jules.'
            : 'Watch Lou’s moves. Mirror left and right after the routine.'
          : text
        menu =
          '<div class="riffLine"><span>' +
          (show ? 'Watch' : 'Your turn') +
          '</span>' +
          act.pattern
            .map(
              (_, index) =>
                '<i class="' +
                (index < act.step
                  ? 'hit'
                  : (show && index === beat) || (!show && index === act.step)
                    ? 'live'
                    : '') +
                '"></i>',
            )
            .join('') +
          '<b id="actTimer">' +
          Math.max(0, Math.ceil((act.until - now) / 1000)) +
          's</b></div>'
        const symbols =
          act.id === 7101
            ? ['♪', '♫', '♬']
            : act.id === 7102
              ? ['←', '→', '↑', '↓']
              : act.id === 7103
                ? ['↓', '✋', '♪', '×']
                : ['A', 'B', 'C']
        choices.forEach((label, k) => {
          menu += option(
            k,
            'social:play' + k + '-' + act.step + '-' + act.round + ':' + person.id,
            symbols[k],
            label,
            '',
            show && light === k ? '●' : '',
            show,
          )
        })
        if (demoLength(act))
          menu += option(
            choices.length,
            'social:again:' + person.id,
            '↻',
            'Replay',
            '',
            '×' + (2 - act.repeat),
            show || act.repeat >= 2,
          )
        note = act.misses
          ? 'One miss. Get the rest right to finish.'
          : 'Two misses end your turn. Beat the clock for a reward.'
      } else if (!visited && special) {
        menu = option(0, 'social:help:' + person.id, special.icon, special.story, special.detail, 'Play')
        menu += option(
          1,
          'social:give:' + person.id,
          '♥',
          special.tip,
          'Help out and lose 3 Group Sus.',
          '$4',
          (a.cash ?? 0) < 4,
        )
        menu += option(
          2,
          'social:tip:' + person.id,
          '?',
          'Ask for directions',
          'Get a tip on the next competition.',
          'Free',
        )
        note = 'Play or give once per person. Your friends can join in too.'
      } else if (!visited) {
        const spent = triedPocket(w.city, person.id)
        menu = option(
          0,
          'social:dance:' + person.id,
          '♫',
          'Dance for tips',
          'Show off your wedding moves. +2 Group Sus',
          '+$2–7',
        )
        menu += option(
          1,
          'social:pick:' + person.id,
          '$',
          'Pickpocket',
          spent ? 'Someone already tried this pocket.' : 'Take cash · +4 Sus. Caught? +15 Sus and SWAT.',
          spent ? 'Tried' : 'Risk ' + Math.round(risk(s, i, person) * 100) + '%',
          spent,
        )
        menu += option(
          2,
          'social:tip:' + person.id,
          '?',
          'Ask for directions',
          'Find a nearby event for the crew.',
          'Free',
        )
        const f = localOffer(s, i, person)
        const hands = f.id === 7 ? ['left', 'right'] : ['help']
        for (const [idx, side] of hands.entries()) {
          menu += option(
            3 + idx,
            'social:' + side + ':' + person.id,
            f.icon,
            f.title + (f.id === 7 ? ' · ' + side : ''),
            f.detail,
            f.why || (f.price ? '$' + f.price : 'Free'),
            !!f.why,
          )
        }
        note = spent ? 'You can still dance or ask a favour. Directions are free.'
          : 'Choose one favour, dance or pickpocket. Directions are always free.'
      } else {
        menu = option(
          0,
          'social:tip:' + person.id,
          '?',
          'Ask for directions',
          'Find your next event.',
          'Free',
        )
        note = special ? 'You already met ' + local.name + ' tonight.'
          : 'You already made a choice here. Directions are always free.'
      }
      if(request&&canAsk&&!this.storyOpen){
        const offer=option(0,'story',request.story.icon,teamJob?'Help '+names[teamJob.owner]:request.story.title,
          teamJob?'Join the errand from this corner.':'Ask what happened. You can decide after.','Story')
        menu=offer+menu
        note = 'One choice per local · ' + (teamJob ? 'Help a friend' : 'Story pays $18') + ' · Directions are free.'
      } else if(known)note='You’ve met '+local.name+' before. Ask for directions any time.'
      if (wary(past) && !this.storyOpen) {
        const owed = past?.owed ?? 0
        const short = owed > (a.cash ?? 0)
        menu = option(0, 'social:return:' + person.id, '↺', owed ? 'Return the cash' : 'Apologize',
          owed ? 'Rebuild trust and lose 4 Group Sus.' : 'Get back on speaking terms.',
          owed ? (short ? 'Need $' : '$') + owed : 'Free', short) + menu
        note = short ? 'Earn tips or take a side job to pay them back.'
          : 'They remember you. Favours are on hold and they’re watching their pockets.'
      }
    } else if (this.current === 'local:job' && q) {
      const live = assignments(w.city).find((j) => j.from === q.id)
      const a = w.city.offers?.find((o) => o.from === q.id) ?? live
      if (!a) return this.close()
      const g = jobs[a.kind]
      $('streetDesk').classList.add('localHero')
      title = q.name
      tag = g.clerk + '   /   Side job   ·   $' + g.pay
      pitch = '“' + g.ask + '”'
      const clue =
        a.kind === 1
          ? ribbon[a.code % 3] + ' ribbon'
          : a.kind === 4
            ? 'Play ' +
              notes(a.code)
                .map((k) => ['Low', 'Middle', 'High'][k - 1])
                .join(' · ')
            : g.goal
      menu = option(
        0,
        'job:' + q.id,
        '→',
        (live ? 'Join ' + names[live.owner] + ' · ' : 'Accept job · ') + place(a.to).name,
        clue,
        '+$' + (g.pay + (live?.request?.filled ? 10 : 0)),
      )
      if (!live) {
        const r = requestFor(a, detour(w.city))
        menu += option(1, 'job:' + q.id + ':extra', '+', weddingExtras[r.kind].title,
          'Extra stop at ' + place(r.stop).name + '. Pick the right item for $10 more, then finish the job.', 'Up to $' + (g.pay + 10))
      }
      note =
        'Run solo or have friends join here. Helpers earn $12 and the rest get $6. The clock stops during raids.'
      if (a.kind === 4 && this.riff !== 'request') {
        this.riff = 'request'
        const opened = this.since
        notes(a.code).forEach((v, n) =>
          window.setTimeout(
            () => {
              if (this.current === 'local:job' && this.since === opened && shopOpen()) pluck(v - 1, 0.84)
            },
            185 + n * 382,
          ),
        )
      }
    } else if (this.current === 'local:finish' && j) {
      title = place(j.from).name
      tag = place(j.to).name + '   /   ' + Math.ceil(j.ms / 1000) + 's'
      pitch = jobs[j.kind].goal
      const extra = pendingExtra(j)
      if (extra) {
        const request = weddingExtras[extra.kind]
        title = request.title
        pitch = '“' + request.ask + '”'
        for (const k of [0, 1]) menu += option(k, 'job:extra:' + k, '◈',
          k === choiceFor(j.code, extra) ? request.right : request.wrong, 'Pack with the order', 'Pick')
        note = 'Right item adds $10 on delivery. Next stop · ' + place(extra.destination).name
      } else if (j.kind === 7 && w.city.fair) {
        const fair = w.city.fair
        const story = parades[fair.season]
        const step = j.progress
        title = story.title
        pitch = step ? j.code ? 'Hit three cues for the wedding party. Three misses end the show.' :
          'Return the ' + story.parcel + ' and get everyone home quietly.' :
          'The ' + story.parcel + ' are ready. Take them back to ' + place(fair.site).name + '.'
        if (step >= 2) {
          const { target, margin } = paradeCue(j)
          menu += '<div class="paradeTiming"><b>' + story.part[step - 2] + ' · ' + (step - 1) +
            '/3</b><b id="paradeCue" role="status">Wait</b></div><div id="paradeMeter" aria-hidden="true">' +
            '<div style="left:' + ((target - margin) * 100) + '%;width:' + (2 * margin * 100) + '%"></div></div>'
          note = 'Misses ' + j.damage + '/3 · −$4 each · +2 Group Sus on success'
        }
        menu += option(0, 'job:parade:' + step + ':' + j.damage, story.mark, paradeGoal(fair, j),
          step >= 2 ? 'Press when you see “Now!”' : !step ? 'Load the supplies' :
            j.code ? 'Start the first cue' : '−8 Group Sus', step ? '$' + (j.code ? 36 - 4 * j.damage : 20) : 'GPS')
      } else if(j.kind===6){
        const scene=sceneFor(j.code)
        title=scene.title
        pitch=scene.question
        note=locals[Math.floor(j.code/3)].name+' · '+scene.hook
        for(const [k,choice] of scene.choices.entries()) menu+=option(k,'job:finish:'+k,scene.icon,choice,'Tell the clerk','Pick')
      } else if (j.kind === 1 || j.kind === 4) {
        for (let k = 0; k < 3; k++)
          menu += option(
            k,
            'job:finish:' + (k + (j.kind === 4 ? 1 : 0)),
            j.kind === 4 ? '♫' : '⚑',
            j.kind === 4 ? ['Low', 'Middle', 'High'][k] : ribbon[k],
            j.kind === 4 ? 'Note ' + (j.progress + 1) + ' of 3' : 'Choose the ribbon colour',
            String(k + 1),
          )
      } else menu = option(0, 'job:finish:0', '✓', 'Make delivery', jobs[j.kind].ask, 'Finish')
    }
    if (!title) return this.close()
    if(this.current==='local:chat'&&person&&!act&&pitch.startsWith('“')&&pitch!==this.said){
      this.said=pitch
      void streetLine(pitch.slice(1,-1),citizen(w,person).name,w.voiceSeed,person.id)
    }
    $('deskTitle').textContent = title
    $('deskTag').textContent = tag
    $('deskPitch').textContent = pitch
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.buy : undefined
    $('deskMenu').innerHTML = menu
    $('deskMenu').querySelectorAll<HTMLButtonElement>('button[data-buy]').forEach((b, k) => {
      const digit=b.querySelector('kbd')
      if (digit) digit.textContent=String(k+1)
      if (focused && (b.dataset.buy===focused || (focused.startsWith('job:parade:') && b.dataset.buy?.startsWith('job:parade:'))) && !b.disabled) b.focus({preventScroll:true})
    })
    if (this.current === 'local:finish' && j?.kind === 1 && !pendingExtra(j)) {
      $('deskMenu')
        .querySelectorAll<HTMLElement>('button i')
        .forEach((n, i) => {
          n.style.color = ['#f57762', '#ffcd36', '#65e7bd'][i]
          n.style.background = '#10283b'
        })
    }
    $('deskNote').textContent = !act && !this.storyOpen && p.flair && (p.flairUntil ?? 0) > this.since + 3300 ? p.flair : note
  }
}
