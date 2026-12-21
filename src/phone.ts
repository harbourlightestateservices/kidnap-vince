import { names } from '../shared/data'
import { phoneTaps } from '../shared/buzz'
import {
  wifeOf,
  inboxOwners,
  messages,
  ringMs,
  warningMs,
  concern,
  questions,
  replies,
} from '../shared/phone'
import { clamp, dist, type World } from '../shared/sim'
import { phoneSound } from './audio'
import './phone.css'

const byId = (id: string) => document.getElementById(id)!
export class PhoneView {
  private heard: string[] = []
  private open = false
  private last = ''
  private flash = 0
  private clock = 0
  private mutedUntil = 0
  private remaining = (_act: string) => 1
  constructor(private send: (id: string) => void) {}
  answer() {
    this.send('answer')
    if (this.remaining('answer') > 1) return
    this.open = false
    this.mutedUntil = this.clock + 500
    byId('cell').hidden = true
    byId('checkin').setAttribute('aria-expanded', 'false')
  }
  toggle() {
    const key = byId('checkin')
    if (!key || key.hidden) return
    this.open = !this.open
    if (this.open && document.pointerLockElement) document.exitPointerLock()
    this.last = ''
    byId('cell').hidden = !this.open
    key.setAttribute('aria-expanded', String(this.open))
  }
  private relay(w: World, now: number, owner: number) {
    const queue = messages(w, owner),
      first = queue[0]
    const btn = byId('checkin'),
      alert = byId('incoming'),
      cell = byId('cell')
    btn.hidden = false
    cell.hidden = !this.open
    const left = (ms: number) => Math.max(0, Math.ceil((ms - now) / 1000)) + 's'
    const percent = first ? Math.round(concern(first.phone, now)) : 0
    btn.style.setProperty('--worry', percent + '%')
    const meter = btn.querySelector('b')!
    meter.setAttribute('aria-label', 'Crew concern')
    meter.setAttribute('aria-valuenow', String(percent))
    btn.dataset.state = first ? 'text' : 'quiet'
    btn.querySelector('strong')!.textContent = 'Inbox'
    alert.dataset.state = first?.phone.state === 'call' ? 'urgent' : 'text'
    btn.querySelector('span')!.textContent = first ? left(first.deadline) : 'Inbox'
    alert.hidden = !first || this.open
    if (first) {
      const n = names[first.i]
      const text = wifeOf(first.i) + ' · ' + n + ' · ' + left(first.deadline)
      if (alert.textContent !== text) alert.textContent = text
    }
    if (!this.open) return
    const signature =
      'inbox' +
      queue
        .map((q) => [q.i, q.phone.alerted, q.phone.forwarded, this.remaining('warn' + q.i)].join('/'))
        .join()
    if (signature !== this.last) {
      this.last = signature
      cell.innerHTML = `<div class="contact"><i>✉</i><div><strong>${names[owner]}’s inbox</strong><small>${first ? 'Missing person warnings' : 'No new messages'}</small></div><button data-phone="close" aria-label="Close phone">×</button></div>
     <div class="conversation">${
       first
         ? queue
             .map(
               ({ i, phone }) => `
     <p><strong>${wifeOf(i)}</strong> · <span data-clock="${i}"></span></p>
     <div class="bubble">If ${names[i]} doesn’t call me <strong>RIGHT NOW</strong>, I’m reporting him missing!</div>
     <button data-phone="warn${i}" ${phone.forwarded !== undefined ? 'disabled' : ''}>${phone.forwarded !== undefined ? 'Warning sent' : 'Warn ' + names[i] + this.count('warn' + i)}</button>`,
             )
             .join('')
         : '<p>The guys’ wives will text you before they report anyone missing. Warn the right friend so he can call home.</p>'
     }</div>`
    }
    for (const q of queue)
      cell.querySelector('[data-clock="' + q.i + '"]')!.textContent = left(q.deadline) + ' until report'
  }
  private count(act: string) {
    return this.remaining(act) > 1 ? ' ×' + this.remaining(act) : ''
  }
  update(w: World, i: number, now: number, live: boolean) {
    this.clock = now
    const fp = byId('fp')
    if (!byId('checkin')) {
      this.last = ''
      this.open = false
      this.flash = 0
      this.mutedUntil = 0
      this.heard = []
      fp.insertAdjacentHTML(
        'beforeend',
        `<button id="checkin" aria-label="Phone · P" aria-keyshortcuts="P" aria-controls="cell" title="Press P to open your phone or answer a call" aria-expanded="false"><svg width="17" height="20" viewBox="0 0 17 22" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="1" width="13" height="20" rx="3"/><path d="M7 17h3M6 4h5"/></svg><strong>Phone</strong><kbd>P</kbd><span>Phone</span><b role="meter" aria-label="Wife’s concern" aria-valuemin="0" aria-valuemax="100">★★★★</b></button><button id="incoming" hidden aria-live="polite"></button><div id="cell" role="dialog" aria-label="Phone" hidden></div>`,
      )
      for (const id of ['checkin', 'incoming'])
        byId(id).onclick = () => {
          if (byId('checkin').dataset.state === 'call') {
            this.answer()
            return
          }
          this.toggle()
        }
      byId('cell').onclick = (e) => {
        const id = (e.target as Element).closest('button')?.dataset.phone
        if (!id) return
        if (id === 'answer') {
          this.answer()
          return
        }
        if (id !== 'close') {
          this.send(id)
          if (this.remaining(id) > 1) return
        }
        this.toggle()
      }
    }
    const p = w.people[i],
      c = p?.phone
    this.remaining = (act) => {
      const f = p?.buzz?.phone
      if (!p) return 1
      return phoneTaps(p) - (f?.act === act && now - f.at < 3200 ? f.taps : 0)
    }
    const btn = byId('checkin'),
      alert = byId('incoming'),
      cell = byId('cell')
    const paused =
      !live || !!w.jail || ['places', 'prizes', 'morning', 'house'].includes(w.step) || w.zone === 3
    for (const [j, q] of w.people.entries()) {
      const ph = q.phone
      const time = ph?.sound ?? q.inboxAt
      if (time === undefined || paused) continue
      const ringing = ph?.state === 'call'
      const d = dist(p, q)
      if (d > 18 || now - time >= (ringing ? ringMs : 1200)) continue
      const key = time + '-' + (ringing ? Math.floor((now - time) / 960) : 0)
      if (this.heard[j] !== key) {
        this.heard[j] = key
        if (ringing || ph?.state === 'text' || q.inboxAt === time)
          phoneSound(ringing, j === i ? 1 : clamp(1 - d / 18, 0, 1) * 0.72)
      }
    }
    if (!paused && inboxOwners.includes(i)) return this.relay(w, now, i)
    btn.hidden = !c || paused
    if (!c || paused) {
      cell.hidden = alert.hidden = true
      this.open = false
      btn.setAttribute('aria-expanded', 'false')
      return
    }
    const wife = wifeOf(i)
    const value = Math.round(concern(c, now)),
      ring = c.state === 'call',
      message = c.state === 'text',
      reported = c.state === 'reported'
    const seconds = Math.max(0, Math.ceil((c.due - now) / 1000))
    const cooldown = c.last !== undefined ? Math.max(0, Math.ceil((c.last + 10000 - now) / 1000)) : 0
    const stars = btn.querySelector('b')!
    stars.setAttribute('aria-label', wife + '’s concern')
    stars.setAttribute('aria-valuenow', String(value))
    btn.style.setProperty('--worry', value + '%')
    btn.dataset.state = alert.dataset.state = c.state
    btn.querySelector('strong')!.textContent = ring ? 'Answer' : 'Phone'
    btn.querySelector('span')!.textContent = ring || message ? seconds + 's' : reported ? 'SOS' : 'Phone'
    const key = c.state + '-' + c.due
    if (c.sound !== undefined && this.flash !== c.sound) {
      this.flash = c.sound
      alert.classList.remove('pop')
      void alert.offsetWidth
      alert.classList.add('pop')
    }
    cell.hidden = !this.open
    alert.hidden = this.open || (!ring && !message && !reported) || now < this.mutedUntil
    const urgent = message && c.due - now <= warningMs
    const text = ring
      ? '☎ ' +
        wife +
        ' · ' +
        (fp.classList.contains('touch') ? 'Answer' : 'P to answer') +
        this.count('answer') +
        ' · ' +
        seconds +
        's'
      : reported
        ? 'Reported missing · SWAT alerted'
        : c.forwarded !== undefined
          ? names[c.recipient!] + ' · Call ' + wife + '! ' + seconds + 's'
          : 'Text from ' +
            wife +
            (fp.classList.contains('touch') ? ' · ' : ' · P to reply · ') +
            seconds +
            's'
    if (alert.textContent !== text) alert.textContent = text
    if (!this.open) return
    const id =
      key +
      !!cooldown +
      w.step +
      urgent +
      !!c.forwarded +
      ['answer', 'callback', 'text0', 'text1', 'text2'].map((act) => this.remaining(act)).join()
    if (id !== this.last) {
      this.last = id
      cell.innerHTML = `<div class="contact"><i>♥</i><div><strong>${wife}</strong><small id="phoneTime"></small></div><button data-phone="close" aria-label="Close phone">×</button></div>
     <div class="conversation">
     <div class="bubble">${ring ? 'Incoming call…' : reported ? 'I called the police. I thought you were missing!' : message ? questions[c.message] : cooldown ? 'Thanks for checking in ❤️' : 'Let me know how it’s going ❤️'}</div>
     <p>${reported ? 'The crew has been reported.' : ring ? 'SWAT can hear your ringtone.' : message ? 'Reply before she calls. You’ll have 3 seconds to answer.' : 'Send an update before she gets worried.'}</p>
     ${urgent ? '<button data-phone="callback">☎ Call home now' + this.count('callback') + '</button>' : ''}
     ${
       reported
         ? ''
         : ring
           ? '<button data-phone="answer">☎ Answer call' + this.count('answer') + '</button>'
           : replies(w)
               .map(
                 (r, j) =>
                   '<button data-phone="text' +
                   j +
                   '" ' +
                   (cooldown ? 'disabled' : '') +
                   '>' +
                   r +
                   this.count('text' + j) +
                   '</button>',
               )
               .join('')
     }
     </div>`
    }
    byId('phoneTime').textContent = reported
      ? 'Missing person report'
      : ring
        ? 'Pick up · ' + seconds + 's'
        : message
          ? 'Reply · ' + seconds + 's'
          : cooldown
            ? 'Sent · wait ' + cooldown + 's'
            : 'Next check-in · ' + seconds + 's'
  }
}
