import {keys as gameKeys} from './bindings'
import { betweenEvents, openCrew } from '../shared/lateJoin'
import { active, type RoomState } from '../shared/data'
import { phonePaused, concern, wifeOf } from '../shared/phone'
import { dialogue } from '../shared/dialogue'
import { controlRing, pointerAngle, inArc, ringInput, type Ring } from '../shared/struggle'
import { sound } from './audio'
import './struggle.css'

const titles = {
  talk: 'Speak clearly',
  vince: 'Break free',
  swat: 'Slip the cuffs',
  revive: 'Resuscitate',
  phantom: 'Resuscitate',
  wrestle: 'Stop the call',
}
const $ = (id: string) => document.getElementById(id)!
const ticks = Array.from(
  { length: 40 },
  (_, j) => '<path transform="rotate(' + j * 9 + ' 100 100)" d="M100 8v' + (j % 5 ? 4 : 8) + '"/>',
).join('')
export const overlayMarkup = `<div id="check" hidden>
 <div id="callCaption" hidden><div><b id="speaker"></b><span id="tone"></span></div><p id="spoken"></p><meter id="concern" min="0" max="100" low="45" high="65" optimum="0" aria-label="Concern"></meter></div>
 <strong id="checkTitle"></strong>
 <button id="checkFace" data-role="timing" aria-label="Hit the green zone">
  <svg viewBox="0 0 200 200" aria-hidden="true">
    <circle cx="100" cy="100" r="98" fill="#10263df5" stroke="#fff0bf" stroke-width="3"/>
    <g stroke="#ffedbe" stroke-width="2">${ticks}</g>
    <circle cx="100" cy="100" r="72" stroke="#37516b" stroke-width="22" fill="none"/>
    <circle id="safeArc" cx="100" cy="100" r="72" stroke="#61f4ca" stroke-width="22" pathLength="360" fill="none"/>
    <path id="aimTick" d="M94 9h12l-6 12Z" fill="#fff7d9"/>
    <g id="checkHand"><path d="M94 40L100 8l6 32-6 14Z" stroke="#0a2038" stroke-width="2.5" fill="#ffcd3e"/></g>
  </svg>
  <span><b id="checkVerb"></b><em id="checkDots"></em><small id="missLabel"></small></span>
 </button>
 <span id="checkInfo"></span>
 </div><div id="standins" hidden></div>`

export function updateCheck(s: RoomState, me: number, touch: boolean) {
  const fp = $('fp'),
    card = $('check')
  const w = s.world,
    p = w?.people[me],
    c = p?.phone
  const available = !!w && !!p && !!s.players[me] && active(s.players[me]) && !phonePaused(w)
  const call = available && !w.incident && !p?.ring && !c?.talk?.paused ? c?.talk : undefined
  const r = available ? controlRing(w, me) : undefined
  card.hidden = !r && !call
  fp.classList.toggle('timing', !!r && r.kind !== 'talk')
  fp.classList.toggle('speaking', !!call)
  $('checkFace').hidden = $('checkInfo').hidden = !r
  $('checkTitle').hidden = !!call
  $('callCaption').hidden = !call
  if (call && c) {
    const key = call.id + '/' + call.at
    if ($('callCaption').dataset.turn !== key) {
      $('callCaption').dataset.turn = key
      const pct = concern(c, 0)
      $('speaker').textContent =
        call.speaker === 'wife' ? '☎  ' + wifeOf(me) : 'You' + (call.whisper ? ' · whispering' : '')
      $('tone').textContent =
        call.line === 'relieved'
          ? 'Reassured'
          : call.misses >= 2
            ? 'Very worried'
            : call.misses
              ? 'Worried'
              : call.whisper
                ? 'Suspicious'
                : 'Checking in'
      $('spoken').textContent = dialogue[call.line]
      ;($('concern') as HTMLMeterElement).value = pct
      $('callCaption').classList.toggle('worried', pct >= 60)
    }
  }
  if (!r) {
    $('checkFace').classList.remove('timely')
    delete card.dataset.id
    return
  }
  const id = ringInput(r)
  if (card.dataset.id !== id) {
    card.dataset.id = id
    $('checkTitle').textContent = titles[r.kind]
    $('checkFace').classList.remove('listening')
    $('checkVerb').textContent = touch ? 'TAP' : gameKeys.label('KeyE')
    $('checkDots').textContent = '●'.repeat(r.hits) + '○'.repeat(r.need - r.hits)
    $('missLabel').textContent = r.last === 'retry' ? 'Retry · Same score' : r.misses ? 'Last chance' : 'One free miss'
    if (!call) sound(r.last === 'hit' ? 'hit' : r.last === 'miss' ? 'clatter' : 'watch')
  }
  const arc = (360 * r.half) / r.period
  $('safeArc').setAttribute('stroke-dasharray', 2 * arc + ' 360')
  $('safeArc').setAttribute('transform', 'rotate(' + (r.angle - 90 - arc) + ' 100 100)')
  $('aimTick').setAttribute('transform', 'rotate(' + r.angle + ' 100 100)')
  const assist =
    r.kind === 'swat' && r.helper !== undefined
      ? ' · ' + s.players[r.helper].id + ' helping'
      : r.helpers
        ? ' · ' + (r.kind === 'vince' ? 1 + r.helpers + ' grabbing' : r.helpers + ' helping')
        : ''
  const msg =
    (touch ? 'Tap' : 'Press ' + gameKeys.label('KeyE')) +
    ' in the green zone' +
    (call ? (call.whisper ? ' · Whisper' : r.misses ? ' · Reassure' : ' · Reply') : assist)
  if ($('checkInfo').textContent !== msg) $('checkInfo').textContent = msg
}
export function tickCheck(r: Ring, now: number) {
  const hand = $('checkHand')
  if (!hand) return
  const listening = r.kind === 'talk' && now < r.start
  if ($('checkFace').classList.contains('listening') !== listening)
    $('checkFace').classList.toggle('listening', listening)
  // Hold just beyond the arc until the next sweep arrives, so a delayed
  // update cannot draw a second pass that the server would never accept.
  const dialTime = Math.min(Math.max(now, r.start), r.center + r.half + 100)
  hand.setAttribute('transform', 'rotate(' + pointerAngle(r, dialTime) + ' 100 100)')
  $('checkFace').classList.toggle('timely', inArc(r, now))
}
export function standins(s: RoomState, me: number, portraits: Record<string, string>) {
  const box = $('standins')
  const guest = me < 0 && !s.solo && !!s.night
  const choices = openCrew(s)
  box.hidden = (guest ? !choices.length : !s.players[me]?.caught) ||
    s.world?.step === 'morning' || s.world?.step === 'house'
  if (box.hidden) return
  if (guest && !betweenEvents(s)) {
    if (box.dataset.key !== 'waiting') {
      box.dataset.key = 'waiting'
      box.innerHTML = '<span class="awaitCrew">Watching · Join on the next safe street</span>'
    }
    return
  }
  const allOut = !s.players.some((a) => a.nick && active(a))
  const key = (guest ? 'guest' : 'player') + choices.map((a) => a.id).join('/') + allOut + s.fastMode + (!guest && s.fast.includes(s.players[me].id))
  if (key === box.dataset.key) return
  box.dataset.key = key
  if (document.pointerLockElement) document.exitPointerLock()
  box.replaceChildren()
  if (choices.length) {
    const drawer = document.createElement('details')
    const label = document.createElement('summary')
    label.textContent = guest ? 'Join the crew' : 'Play as an NPC'
    drawer.append(label)
    const list = document.createElement('div')
    for (const p of choices) {
      const button = document.createElement('button')
      button.dataset.standin = p.id
      if (portraits[p.id]) {
        const image = new Image()
        image.src = portraits[p.id]
        image.alt = ''
        button.append(image)
      }
      button.append(p.id)
      list.append(button)
    }
    drawer.append(list)
    box.append(drawer)
  }
  if (!guest && choices.length && allOut && !s.fastMode) {
    const btn = document.createElement('button')
    btn.dataset.act = 'fast'
    btn.textContent = s.fast.includes(s.players[me].id) ? 'Vote sent' : 'Fast-forward'
    box.append(btn)
  }
}
