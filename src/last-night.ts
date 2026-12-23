import { names, type RoomState } from '../shared/data'
import { honours, lineFor } from '../shared/journal'
import { memories } from './reel'
import './last-night.css'

export function lastNight(s: RoomState, me: string, faces: Record<string, string>) {
  const order = [...names].sort((a, b) => Number(b === me) - Number(a === me))
  const awards = honours(s)
    .map(
      ({ title, who, detail }) =>
        `<li><div>${who.map((name) => (faces[name] ? '<img alt="" src="' + faces[name] + '">' : '')).join('')}</div>
 <div><b>${title}</b><p>${who.join(' & ')} · ${detail}</p></div></li>`,
    )
    .join('')
  const stats = order
    .map((n) => {
      const row = lineFor(s, names.indexOf(n))
      const figures = [
        ['Events played', row.entered],
        ['Wins', row.wins],
        ['Podiums', row.top3],
        ['Points', row.points],
        ['Cash left', '$' + row.cash],
        ['Stops cleared', row.clears],
        ['Gold stops', row.gold],
        ['Jobs', row.delivery],
        ['Favours', row.help],
        ['Clean drives', row.clean],
        ['Successful calls', row.call],
        ['Photos', row.pictures],
        ['Busted', row.busted],
        ['Slipped cuffs', row.breakout],
        ['Jailbreaks', row.rescue],
        ['Times rescued', row.freed],
        ['Revived NPCs', row.revive],
        ['Phones snapped', row.wrestle],
        ['Hero Trips', row.hero],
        ['Blackouts', row.blackout],
        ['Cheers', row.cheer],
        ...(n === 'Vince' ? [['Heist escapes', row.escapes]] : []),
      ]
      return `<details class="nightRow" ${n === me ? 'open' : ''}><summary><b>${n}${n === me ? ' · You' : ''}</b><span>${row.home ? 'Home safe' : 'Out'} · ${row.points} pts</span></summary>
  <dl>${figures
    .filter(([, v], j) => j < 5 || !!v)
    .map(([label, count]) => '<div><dt>' + label + '</dt><dd>' + count + '</dd></div>')
    .join('')}</dl></details>`
    })
    .join('')
  return `<section id="report-awards" aria-label="Awards and player statistics" hidden>
 ${awards ? '<h3>Tonight’s honours</h3><ul class="honours">' + awards + '</ul>' : ''}
 <h3>Crew records</h3>${stats}</section>`
}
export function reelMarkup() {
  if (!memories.length) return ''
  return `<section id="report-reel" aria-label="Photo highlights" hidden>
 <figure><img alt=""><figcaption>
 <small></small><h3></h3><p></p>
 </figcaption></figure>
 <div class="transport">
 <button data-reel="back" aria-label="Previous highlight">‹</button>
 <button data-reel="play">Play</button>
 <button data-reel="next" aria-label="Next highlight">›</button>
 <a download>Save photo</a>
 </div>
 <p class="fine">Photos stay here until you leave or start the next night.</p></section>`
}
let index = 0,
  timer = 0,
  active: HTMLElement | null = null
function stop() {
  window.clearTimeout(timer)
  timer = 0
  const button = active?.querySelector<HTMLButtonElement>('[data-reel="play"]')
  if (button) button.textContent = 'Play'
}
function paint() {
  const root = active
  if (!root || !root.isConnected || root.hidden || !memories.length) {
    stop()
    active = null
    return
  }
  const i = (index + memories.length) % memories.length
  index = i
  const clip = memories[i]
  const image = root.querySelector('img')!
  image.src = clip.url
  image.alt = clip.title
  const a = root.querySelector('a')!
  a.href = clip.url
  a.download = 'Bachelor-Party-' + String(i + 1).padStart(2, '0') + '.jpg'
  root.querySelector('small')!.textContent = 'Highlight ' + (i + 1) + ' of ' + memories.length
  root.querySelector('h3')!.textContent = clip.title
  root.querySelector('figcaption p')!.textContent = clip.label
}
function play() {
  if (!active || active.hidden || !active.isConnected || document.hidden || memories.length < 2) {
    stop()
    return
  }
  active.querySelector('button[data-reel=play]')!.textContent = 'Pause'
  timer = window.setTimeout(() => {
    if (index >= memories.length - 1 || document.hidden || !active?.isConnected) {
      stop()
      return
    }
    index++
    paint()
    if (index === memories.length - 1) stop()
    else play()
  }, 3100)
}
export function switchReel(open: boolean) {
  stop()
  active = open ? document.getElementById('report-reel') : null
  if (!active) return
  index = 0
  for (const button of active.querySelectorAll<HTMLButtonElement>('[data-reel]'))
    button.disabled = memories.length < 2
  paint()
  if (!document.documentElement.classList.contains('stillHud')) play()
}
export function driveReel(action: string) {
  const was = !!timer
  stop()
  if (!active || memories.length < 2) return
  if (action === 'play') {
    if (!was) {
      if (index === memories.length - 1) {
        index = 0
        paint()
      }
      play()
    }
  } else {
    index += action === 'back' ? -1 : 1
    paint()
  }
}
