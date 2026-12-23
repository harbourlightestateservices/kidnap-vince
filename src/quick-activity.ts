import { earnsGold, optionalRound, rewardsFor } from '../shared/activity-perks'
import {
  court,
  skate,
  ski,
  snowboard,
  toboggan,
  surf,
  wake,
  paraglide,
  wingsuit,
  airport,
  bank,
  competitions,
  refreshers,
  places,
  place,
  isEvent,
} from '../shared/city'
import { kartTime } from '../shared/karts'
import type { RoomState } from '../shared/data'
import type { Game } from '../server/game'
import { select } from '../server/city'

// Solo-only practice. Nothing here is dispatched over the network. Use
// the regular venue entry points so courses, controls and scoring match.
const actionSports = [skate, ski, snowboard, toboggan, surf, wake, paraglide, wingsuit]
export const choices = [
  { name: 'Games', ids: competitions },
  {
    name: 'Sports',
    ids: [
      ...actionSports,
      ...places.filter((p) => p.kind === 'sport' && !actionSports.includes(p.id)).map((q) => q.id),
    ],
  },
  { name: 'Breaks', ids: refreshers },
  { name: 'City', ids: [airport, bank] },
]
export function startActivity(g: Game, id: number) {
  const s = g.s,
    seat = g.seat('local')
  if (!s.solo || s.phase !== 'LOBBY' || s.resume || !seat || !choices.some((a) => a.ids.includes(id)))
    return false
  const i = s.players.indexOf(seat)
  if (i < 0) return false
  const q = place(id)
  s.full = true
  s.ride = 0
  s.outfit = 0
  g.setup()
  g.open()
  const t = g.street!,
    w = t.w
  t.practice = true
  s.practicing = true
  delete w.hunt
  delete w.chase
  w.join = true
  select(w, id)
  Object.assign(w.van, { x: q.x - 2, z: q.road + 2.48, yaw: Math.PI / 2, speed: 0 })
  w.checkpoint = { ...w.van }
  w.people.forEach((p, j) => Object.assign(p, { seat: j, stamp: 0, yaw: 0, pitch: -0.1 }))
  t.convoy.start()
  t.step('road')
  t.syncSeats()
  s.sus = 0
  if (isEvent(id)) {
    t.enterVenue(w.people[i])
    // The street entrance is a walk-in. For practice, check the whole crew
    // in at the track / station so the selected player cannot miss the start.
    if (id === 0) w.people.forEach((_, j) => t.mount(j, j))
    else if (id < 10) w.people.forEach((_, j) => t.outing.use(j, 'order'))
  } else {
    t.side.open(i)
    const visit = w.city?.guests?.[i]
    if (visit) {
      if (id === bank) visit.x = -4
      visit.menu = id === bank ? 'shelf' : 'counter'
      t.side.control(i, 'visit:solo')
    }
  }
  return true
}
export function practiceList(section = 0) {
  const selected = choices[section] ?? choices[0]
  return `<div class="dimmer"><section class="sheet modal practicePicker" role="dialog" aria-label="Try an activity" aria-modal="true">
 <div class="space"><div><small>Solo practice</small><h2>Try an activity</h2></div>
 <button data-act="close" class="flat" aria-label="Close activity list">Back</button></div>
 <p>Play one round without calls or raids. Your saved night stays untouched.</p>
 <div class="practiceTabs">${choices.map((o, j) => `<button aria-pressed="${o === selected}" data-activities="${j}">${o.name}</button>`).join('')}</div>
 <div class="practiceCards">${selected.ids
   .map((id) => {
     const q = place(id)
     const title = id === airport ? 'Helicopter flight' : id === bank ? 'Crack the vault' : q.game
     const hint =
       id === skate
         ? 'Pick a line. Flick for flips, launch off the vert wall and grind the rails.'
         : id === ski
           ? 'Race the gates, grind the rail and jump the kickers.'
           : id === snowboard
             ? 'Hit the park, link tricks and stick your landings.'
             : id === airport
               ? 'Slip past the ground crew and take off.'
               : id === bank
                 ? 'Time the locks before the alarm sounds.'
                 : q.note
     return `<button data-try="${id}"><span>${q.mark}</span><strong>${title}</strong><small>${q.name}</small><em>${hint}</em>${optionalRound(q)?'<strong class="previewPerk">'+rewardsFor(id).brief+'</strong>':''}</button>`
   })
   .join('')}</div>
 </section></div>`
}

// Called only for in-process practice rooms. Real matches still go through
// their normal awards and draft, including on a single-player night.
export function practiceComplete(s: RoomState, id: number, i: number) {
  const w = s.world
  if (!w) return false
  if (isEvent(id)) return w.step === 'places'
  return w.step === 'road' && w.city?.guests?.[i]?.session === undefined
}

// After a swipe finishes a round Chromium can consume the next tap as a
// fling stop, delivering touchend but no click. Only activate an actual tap
// on the same button. Keep dragging, scrolling and keyboard clicks native.
export function showPracticeResult(overlay: HTMLElement, report: string) {
  overlay.innerHTML = report
  const panel = overlay.querySelector<HTMLElement>('.soloReport')!
  let start: Touch | undefined
  panel.addEventListener('touchstart', (e) => {
    start = e.touches.length === 1 ? e.touches[0] : undefined
  }, { passive: true })
  const near = (t: Touch) => start && t.identifier === start.identifier &&
    Math.hypot(t.clientX - start.clientX, t.clientY - start.clientY) < 12
  panel.addEventListener('touchmove', (e) => {
    if (e.touches.length !== 1 || !near(e.touches[0])) start = undefined
  }, { passive: true })
  panel.addEventListener('touchcancel', () => { start = undefined })
  panel.addEventListener('touchend', (e) => {
    const t = e.changedTouches[0]
    const tap = e.cancelable && !e.touches.length && t && near(t)
    start = undefined
    if (!tap) return
    const b = (e.target as Element).closest('button')
    if (!b || b.disabled || !b.contains(document.elementFromPoint(t.clientX, t.clientY))) return
    e.preventDefault()
    b.click()
  }, { passive: false })
  panel.querySelector<HTMLButtonElement>('[data-act=replayActivity]')?.focus({ preventScroll: true })
}

export function practiceReport(s: RoomState, id: number, me: string) {
  const i = s.players.findIndex((a) => a.id === me)
  const w = s.world
  if (!w || !practiceComplete(s, id, i)) return ''
  const q = place(id),
    v = w.city?.guests?.[i]
  const rows = isEvent(id)
    ? s.order.map((name) => {
        const j = s.players.findIndex((a) => a.id === name)
        const p = w.people[j],
          a = s.players[j]
        const detail =
          w.festival?.results?.find((r) => r.i === j)?.detail ??
          (id === 0
            ? p.finish
              ? kartTime(p.finish)
              : 'Gate ' + Math.max(0, p.gate)
            : id === 6
              ? a.score + ' kg · ' + a.secondary + ' fish'
              : id === 8
                ? (a.score / 10).toFixed(1) + ' s'
                : a.score + ' pts')
        return { name, detail }
      })
    : []
  const side = v?.result?.rows.find((a) => a.i === i)
  const score = side?.score ?? w.city?.scores?.[id]?.[i]?.best
  const rank = rows.findIndex((a) => a.name === me)
  const result =
    rank >= 0
      ? rank === 0
        ? 'You won!'
        : 'You placed ' + (rank + 1) + ' of ' + rows.length
      : score === undefined
        ? 'Round ended'
        : score < 60
          ? side?.goal || 'Reach a 60 rating'
          : id === court
            ? 'You won!'
            : side && earnsGold(id,side)
              ? 'Gold rating'
              : 'Cleared'
  const perks = optionalRound(q) ? rewardsFor(id) : undefined
  const rating = rank < 0 && score !== undefined ? 'Rating ' + score + ' / 100' : ''
  const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  return `<div class="dimmer"><section class="sheet modal soloReport" role="dialog" aria-modal="true" aria-label="Practice results">
 <small>Solo practice · ${q.game}</small>
 <h2>${escape(result)}</h2>
 ${rating ? '<p>' + rating + '</p>' : ''}
 ${side?.detail ? '<p>' + escape(side.detail) + '</p>' : ''}
 ${perks ? '<div class="practicePerks"><b>In a night</b><span>'+perks.boost+'</span><span>'+perks.add+'</span><small>Practice leaves your cash and Group Sus unchanged.</small></div>' : ''}
 ${rows.length ? '<ol>' + rows.map((r, k) => '<li' + (r.name === me ? ' class="mine"' : '') + '><b>' + (k + 1) + '　' + r.name + '</b><span>' + escape(r.detail) + '</span></li>').join('') + '</ol>' : ''}
 <div class="row"><button data-act="replayActivity" class="yellow">Play again</button><button data-act="moreActivities" class="blue">More activities</button></div>
 <button class="flat wide" data-act="leave">Main menu</button>
 </section></div>`
}
