import { names, type RoomState } from '../shared/data'
import { place, competitions } from '../shared/city'
import { patchFor, patches } from '../shared/patches'
import {
  activeProfile,
  career,
  earned,
  isTemporary,
  pin,
  profile,
  progressFor,
  selectProfile,
  slots,
  unlocks,
} from './career'
import './career.css'

const symbols = {
  sun: 'M3 15h18M5 19h14M7 15a5 5 0 1 1 10 0M12 3v3M4 6l2 2m14-2-2 2',
  moon: 'M19 16A9 9 0 0 1 9 4a9 9 0 1 0 10 12Zm-3-9h5m-2.5-2.5v5',
  flag: 'M5 21V4m0 0c6-4 9 5 15 1v10c-6 4-9-5-15-1',
  heart: 'M12 20 4 12C-1 5 8 1 12 7c4-6 13-2 8 5Z',
  star: 'm12 2 3 6 6.5 1-4.7 4.8L18 21l-6-3-6 3 1.2-7.2L2.5 9 9 8Z',
  key: 'M12.5 11.5a5 5 0 1 0-1.6-5L3 14v6h5v-3h3v-3Z M16.5 7h.1',
  wheel: 'M12 3a9 9 0 1 1-.01 0ZM4 10h5l3 3 3-3h5m-8 3v7',
  pulse: 'M2 12h5l3-8 4 16 3-8h5',
  phone: 'M6 3h3l2 5-3 2q1.5 4 6 6l2-3 5 2v3q-2 5-7 2Q5 16 3 7q0-3 3-4Z',
  lens: 'M3 7h4l2-3h6l2 3h4v13H3Zm9 2a4 4 0 1 0 .1 0Z',
  hand: 'M3 8l4-3 5 1 4-1 5 3v7l-3 2-5 3-4-2-6-3ZM12 6 8 10l3 2 3-2 5 6m-9-2 5 4',
  bolt: 'm13 2-9 12h7l-1 8 10-13h-7Z',
  diamond: 'M3 9 8 4h8l5 5-9 12Zm0 0h18M9 9l3 12 3-12',
  crown: 'm3 6 5 5 4-8 4 8 5-5-2 11H5ZM6 20h12',
  mask: 'M3 6c6 2 12 2 18 0l-1 8-4 3-4-2-4 2-4-3Zm4 5 2 1m8-1-2 1',
  cup: 'M7 4h10v5a5 5 0 0 1-10 0Zm0 2H3q0 6 5 6m9-6h4q0 6-5 6m-4 2v6m-4 0h8',
}
export function crest(id?: unknown, locked = false) {
  const row = patchFor(id)
  return row
    ? `<svg viewBox="0 0 36 40" class="crest" aria-hidden="true" style="--tint:${locked ? '#b7c5c6' : row[5]}">
  <path d="M18 1 34 6V23Q34 32 18 39 2 32 2 23V6Z" fill="var(--tint)" stroke="#112c40" stroke-width="1.8"/>
  <path d="M18 5 30 9V23Q30 30 18 34 6 30 6 23V9Z" fill="#132e42" stroke="#132e42" stroke-width="2.6"/>
  <path transform="translate(6 6)" d="${symbols[row[4]]}" fill="none" stroke="var(--tint)" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round"/>
 </svg>`
    : ''
}
export function displayPatch(id?: string) {
  const v = patchFor(id)
  return v ? ' ' + v[1] : ''
}
export function launcher() {
  const p = career()
  return `<button class="careerLaunch" data-act="career" aria-label="Career and patches">${crest(p.patch || 'circuit')}<span>Career<small>${earned(p).length} / ${patches.length} patches</small></span></button>`
}
export function recapCareer() {
  const ids = unlocks()
  return `<button class="recapCareer" data-act="career">
 ${
   ids.length
     ? ids
         .slice(0, 3)
         .map((id) => crest(id))
         .join('')
     : crest(career().patch || 'circuit')
 }
 <span>${ids.length === 1 ? 'Patch unlocked · ' + patchFor(ids[0])![1] : ids.length ? ids.length + ' new patches' : 'My career'}</span> <b aria-hidden="true">›</b></button>`
}
type Page = 'patches' | 'stats' | 'history'
const panes: Record<Page, string> = { patches: 'Patches', stats: 'Records', history: 'Nights' }
function rows(page: Page) {
  const p = career(),
    t = p.totals
  if (page === 'patches') {
    const first = unlocks()
    const order = [...patches].sort((a, b) => Number(first.includes(b[0])) - Number(first.includes(a[0])))
    return `<p>Finish a night to bank your progress. Pin one earned patch to your crew portrait. Practice is unscored.</p>
 <div class="patchGrid">${order
   .map(([id, title, desc, goal]) => {
     const wear = p.patch === id,
       score = Math.min(goal, progressFor(p, id)),
       ok = score >= goal
     return `<div class="patch" data-locked="${!ok}">${crest(id, !ok)}<div>
 <h4>${title}</h4><p>${desc}</p>
 ${ok ? `<button data-pin="${id}" aria-label="${wear ? 'Unpin' : 'Pin'} ${title}" aria-pressed="${wear}">${wear ? '✓ Pinned' : 'Pin patch'}</button>` : `<div class="patchProgress"><meter min="0" max="${goal}" value="${score}" aria-label="${title}"></meter><small>${score} / ${goal}</small></div>`}
 </div></div>`
   })
   .join('')}</div>`
  }
  if (page === 'history') {
    return p.history.length
      ? `<p>Your last 12 nights on this device, newest first.</p><ol class="history">${p.history
          .map(
            (h) => `<li>
 <small>${new Date(h.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</small>
 <div><b>${names[h.actor]} · ${h.home ? 'Home safe' : 'Out'}</b><p>${h.count}/${h.target} events · ${h.won} won · ${h.raids} raid${h.raids === 1 ? '' : 's'}</p></div>
 <strong>${h.points} pts</strong></li>`,
          )
          .join('')}</ol>`
      : `<div class="noNights">${crest('first')}<h3>Your first night awaits</h3><p>Reach the morning report to see your results here. Even a bust counts.</p></div>`
  }
  const records = [
    ['Nights played', t.nights],
    ['Group wins', t.groups],
    ['Home safe', t.home],
    ['Events played', t.events],
    ['Event wins', t.wins],
    ['Top three', t.top3],
    ['Best night', p.best.points + ' pts'],
    ['Most wins in a night', p.best.wins],
    ['Cash record', '$' + p.best.cash],
    ['Clean drives', t.clean],
    ['Jobs & favours', t.help + t.delivery],
    ['Successful calls', t.calls],
    ['Raids', t.raids],
    ['Slipped cuffs', t.cuffs],
    ['Busted', t.busted],
    ['Jailbreaks', t.rescues],
    ['Pedestrians revived', t.revivals],
    ['Cheers sent', t.cheers],
  ]
  return `<h3>Event wins · ${p.wins.length} / 11</h3><div class="circuit">${competitions.map((id) => `<span data-won="${p.wins.includes(id)}">${p.wins.includes(id) ? '✓ ' : ''}${place(id).game}</span>`).join('')}</div>
 <dl class="totals">${records.map(([name, n]) => `<div><dt>${name}</dt><dd>${n}</dd></div>`).join('')}</dl>
 <p>Results follow the character you started with, even if you took over an NPC later.</p>`
}
export function shelf(canSwitch: boolean, page: Page = 'patches') {
  const p = career()
  return `<div class="dimmer"><section class="sheet modal careerSheet" aria-label="Career">
 <header><div><small>Profile ${activeProfile() + 1} · ${isTemporary() ? 'This visit only' : 'On this device'}</small>
 <h2>My career</h2></div><button data-act="close" autofocus class="yellow">Done</button></header>
 ${canSwitch ? `<div class="slotPicker" role="group" aria-label="Play as local profile">${slots.map((i) => `<button aria-pressed="${i === activeProfile()}" data-profile="${i}">Player ${i + 1}<small>${profile(i).totals.nights} night${profile(i).totals.nights === 1 ? '' : 's'}</small></button>`).join('')}</div>` : ''}
 <nav aria-label="Career">${(Object.keys(panes) as Page[]).map((k) => `<button data-shelf="${k}" aria-pressed="${page === k}">${panes[k]}${k === 'patches' ? ' · ' + earned(p).length : ''}</button>`).join('')}</nav>
 <div class="careerRows" tabindex="0">${rows(page)}</div>
 </section></div>`
}
export function handleShelf(
  b: HTMLButtonElement,
  overlay: HTMLElement,
  canSwitch: boolean,
  redraw: () => void,
) {
  const { act, shelf: page, profile: choice, pin: id } = b.dataset
  if (act === 'career') {
    overlay.innerHTML = shelf(canSwitch)
    return true
  }
  const container = overlay.querySelector<HTMLElement>('.careerRows')
  if (!container) return false
  const tab = overlay.querySelector<HTMLElement>('[data-shelf][aria-pressed=true]')?.dataset.shelf as Page
  let selector = ''
  if (choice !== undefined && canSwitch) {
    selectProfile(+choice)
    selector = '[data-profile="' + activeProfile() + '"]'
  } else if (id !== undefined && pin(career().patch === id ? '' : id)) {
    selector = '[data-pin="' + id + '"]'
  } else if (page && Object.prototype.hasOwnProperty.call(panes, page)) {
    selector = '[data-shelf="' + page + '"]'
  } else return false
  if (canSwitch) redraw()
  overlay.innerHTML = shelf(canSwitch, (page as Page) || tab)
  if (id !== undefined) overlay.querySelector<HTMLElement>('.careerRows')!.scrollTop = container.scrollTop
  overlay.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true })
  return true
}
let lastPatch = ''
export function syncPatch(
  s: RoomState,
  me: string,
  room: string,
  send: (kind: string, value: string) => void,
) {
  const v = career().patch
  const key = s.phase === 'LOBBY' && me ? room + '/' + me + '/' + v : ''
  if (key === lastPatch) return
  lastPatch = key
  const a = s.players.find((a) => a.id === me)
  if (key && a && (a.patch || '') !== v) send('patch', v)
}
