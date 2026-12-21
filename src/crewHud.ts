import { kitIcon } from './propIcon'
import type { RoomState } from '../shared/data'
import { gates, laps, type World } from '../shared/sim'
import { detectionFactor, visibility, visibilityMax, outfitStats, kits } from '../shared/loadout'
import { susRate, lostCount, beers, blackoutUnits } from '../shared/buzz'
import { prefs } from './audio'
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
    '<button id="pack" aria-expanded="false" aria-controls="contents"></button><div id="contents" hidden><strong>YOUR PACK · ONE USE EACH</strong><button data-role="kit"><b id="kitName"></b><span id="kitText"></span></button><button data-role="outfit"><b id="perkName"></b><span id="perkText"></span></button><div id="packRates"><b id="clockHelp"></b><div id="drinkHelp"></div><div id="riskHelp"></div></div></div><div id="lights" hidden><span></span><span></span><span></span><b id="startCount"></b></div><div id="lap" hidden></div>',
  )
  $('pack').onclick = () => togglePack()
}
export function togglePack(show?: boolean) {
  const el = $('contents')
  if (!el) return
  el.hidden = !(show ?? el.hidden)
  $('pack').setAttribute('aria-expanded', String(!el.hidden))
}
function talk(w: World, now: number) {
  const msg = w.voice
  if (!msg || msg.until <= now || w.raid) return ''
  const el = $('fp')
  if (el.dataset.spoken !== String(msg.id)) {
    el.dataset.spoken = String(msg.id)
    if (
      !w.people.some((p) => p.phone?.talk) &&
      prefs.voices &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined'
    ) {
      const local = speechSynthesis.getVoices().filter((v) => v.localService && v.lang.startsWith('en'))
      if (local.length && !speechSynthesis.speaking) {
        const speech = new SpeechSynthesisUtterance(msg.line)
        const slot = Array.from(msg.name).reduce((a, ch) => a + ch.charCodeAt(0), w.voiceSeed || 0)
        speech.voice = local[slot % local.length]
        speech.pitch = 0.85 + (slot % 7) * 0.05
        speech.volume = prefs.voices / 100
        speech.rate = 1.1
        speechSynthesis.speak(speech)
      }
    }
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
  label('pack', 'Pack ' + (2 - Number(!!me.kitUsed) - Number(!!me.outfitUsed)))
  const title = $('kitName')
  const key = String(s.kit ?? 0) + touch
  if (title.dataset.kit !== key) {
    title.dataset.kit = key
    title.innerHTML = (touch ? '' : 'K  ·  ') + kitIcon(s.kit ?? 0) + ' ' + kit.name
  }
  label('kitText', me.kitUsed ? 'Used' : kit.detail)
  label('perkName', (touch ? '' : 'O  ·  ') + perk.ability)
  label('perkText', me.outfitUsed ? 'Used' : perk.detail)
  ;($('contents').children[1] as HTMLButtonElement).disabled = !!me.kitUsed
  ;($('contents').children[2] as HTMLButtonElement).disabled = !!me.outfitUsed
  const start = w.step === 'grid' && w.trackStart > 0,
    green = w.step === 'race' && now - w.since < 1400
  $('lights').hidden = !start && !green
  if (start || green) {
    const sec = Math.max(1, Math.min(3, Math.ceil((w.trackStart - now) / 1000)))
    $('lights').dataset.signal = green ? 'green' : sec > 1 ? 'red' : 'amber'
    label('startCount', green ? 'GO!' : String(sec))
  }
  $('lap').hidden = p.kart < 0 || w.step !== 'race' || !!p.finish
  if (!$('lap').hidden)
    label('lap', 'LAP  ' + Math.min(laps, 1 + Math.floor(Math.max(0, p.gate) / gates)) + ' / ' + laps)
  return talk(w, now)
}
