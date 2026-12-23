import {recapCareer,crest} from './career-panel'
import {lastNight,reelMarkup,switchReel} from './last-night'
import { photoStops } from '../shared/album'
import { place } from '../shared/city'
import { negative } from './field-camera'
import { makeReport, ordinal, type Report } from '../shared/report'
import { colors, names, type RoomState } from '../shared/data'
import './recap.css'

const clean = (message: string) =>
  message.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

export function nightSheet(
  s: RoomState,
  me: string,
  portraits: Record<string, string>,
  photos: Record<string, string>,
  actions: string,
  quiet = false,
) {
  const r = makeReport(s, me)
  const stats =
    r.passed +
    '/6 home   ·   ' +
    r.count +
    '/' +
    r.target +
    ' events   ·   ' +
    r.raids +
    ' raid' +
    (r.raids === 1 ? '' : 's')
  const hostPhoto = s.group ? photos.after : ''
  const image = hostPhoto || photos.before
  const caption = hostPhoto ? 'The wedding' : 'Before the party'
  const faces = names
    .map((name) => (portraits[name] ? '<img alt="' + name + '" src="' + portraits[name] + '">' : ''))
    .join('')
  const rows = r.rows
    .map(
      (a) => `<li class="standRow"${a.id === me ? ' aria-current="true"' : ''}>
    <span class="standPlace">${a.rank}</span>
    ${portraits[a.id] ? '<img alt="" src="' + portraits[a.id] + '" style="background:' + colors[names.indexOf(a.id)] + '">' : '<i></i>'}
    <div><b>${clean(a.id)}</b>${crest(s.players[names.indexOf(a.id)]?.patch)}${a.id === me ? ' <small>YOU</small>' : ''}<span class="${a.home ? 'arrived' : ''}">${clean(a.result)}</span></div>
    <span class="wins">${a.wins || '–'}</span><strong>${a.points}</strong></li>`,
    )
    .join('')
  const w = s.world
  const album = w?.city?.album
    ? photoStops(w).flatMap((id) => {
        const by = w.city!.album![id]
        if (by === undefined || !names[by]) return []
        const image = negative(w, id)
        const location = clean(place(id).name)
        const label = '<span><strong>' + location + '</strong><small>By ' + names[by] + '</small></span>'
        return [
          image
            ? '<button type="button" data-act="photo"><img alt="' +
              location +
              '" src="' +
              image +
              '">' +
              label +
              '</button>'
            : '<div>' + label + '</div>',
        ]
      })
    : []
  const events = r.events
    .map(
      (a, index) => `<details class="reportLine"><summary>
    <span>${index + 1}</span><b>${clean(a.label)}</b>
    <span>${a.winner || '—'}</span><strong>${a.rank ? ordinal(a.rank) : '—'}</strong></summary>
    <ol>${a.order.length ? a.order.map((name, j) => '<li' + (name === me ? ' aria-current="true"' : '') + '>' + ordinal(j + 1) + ' &nbsp;' + name + '</li>').join('') : '<li>Finishes unavailable in this save</li>'}</ol>
  </details>`,
    )
    .join('')
  const awards = s.awards
    .filter((v) => !v.startsWith('SWAT raids') && !v.startsWith('High Score'))
    .map((v) => '<li>' + clean(v) + '</li>')
    .join('')
  const highlights=reelMarkup()
  const tab = (id: string, text: string, on: boolean) =>
    '<button type="button" data-report="' +
    id +
    '" aria-controls="report-' +
    id +
    '" aria-pressed="' +
    on +
    '">' +
    text +
    '</button>'
  return `<section class="recap" ${quiet ? 'data-quiet' : ''} aria-label="Final results">
    <div class="endPhoto">
      <small>Bachelor Party &nbsp; / &nbsp; Final results</small>
      <h1>${r.outcome}</h1>
      <p>${stats}</p>
      <div class="endFrame">
        ${image ? '<button data-act="photo" aria-label="Enlarge ' + caption.toLowerCase() + '"><img alt="' + caption + '" class="endShot" src="' + image + '"></button>' : '<div class="endFaces">' + faces + '</div>'}
        <div class="endTools"><b>${caption}</b>
        ${hostPhoto && photos.before ? '<button class="beforeShot" data-act="photo" aria-label="See the crew before the party"><img alt="Before the party" src="' + photos.before + '">Before</button>' : ''}
        <button data-act="souvenir"><svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M10 1V13m-5-5 5 5 5-5M2 13v5h16v-5"/></svg>Save postcard</button></div>
      </div>
    </div>
    <div class="resultsBook">
      ${!s.practicing && !s.lesson ? recapCareer() : ''}
      <div class="reportSwitch">${tab('crew','Standings',true)}${events?tab('events','Events',false):''}${tab('awards','Awards',false)}${highlights?tab('reel','Reel',false):''}${album.length ? tab('album', 'Album', false) : ''}</div>
      <section id="report-crew" aria-label="Crew standings">
        <div class="standHeader"><span>Place</span><span>Crew</span><span>Wins</span><span>Pts</span></div>
        <ol>${rows}</ol>
        ${awards ? '<ul class="nightAwards">' + awards + '</ul>' : ''}
      </section>
      <section id="report-events" aria-label="Event results" hidden>
        <div class="reportLine reportKey"><span>#</span><span>Event</span><span>Winner</span><span>You</span></div>
        ${events}
      </section>
      ${album.length ? '<section id="report-album" aria-label="Wedding album" hidden><h3>Wedding album · ' + album.length + '/3</h3><p>Only photos taken on this device are available to save. Save them before leaving.</p>' + album.join('') + '</section>' : ''}
      ${lastNight(s,me,portraits)}${highlights}
      <div class="endButtons">${actions}</div>
    </div></section>`
}
export function showReport(which: string) {
  document.querySelectorAll<HTMLButtonElement>('.recap [data-report]').forEach((button) => {
    const id = button.dataset.report!
    const section = document.getElementById('report-' + id)
    button.setAttribute('aria-pressed', String(id === which))
    if (section) section.hidden = id !== which
  })
  switchReel(which==='reel')
  if (innerWidth<=760 && which!=='crew')document.querySelector('.recap .reportSwitch')?.scrollIntoView({block:'start'})
}

// Draw only when requested. Photos never leave the device, and the card
// contains cast names, not lobby codes or the players' nicknames.
export function postcard(r: Report, image?: HTMLImageElement | null) {
  const card = document.createElement('canvas')
  card.width = 1080
  card.height = 1350
  const g = card.getContext('2d')!
  const ink = '#132a40',
    cream = '#fff7de',
    gold = '#ffce3b',
    sea = '#5fe2ce'
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    g.fillStyle = color
    g.fillRect(x, y, w, h)
  }
  const print = (
    line: string,
    x: number,
    y: number,
    size: number,
    color = ink,
    hero = false,
    align: CanvasTextAlign = 'left',
    width = 990,
  ) => {
    g.textAlign = align
    g.font =
      (hero ? 'italic ' : '') +
      '900 ' +
      size +
      'px "' +
      (hero ? 'Barlow Condensed' : 'Nunito Sans') +
      '", sans-serif'
    g.fillStyle = color
    g.fillText(line, x, y, width)
  }
  rect(0, 0, 1080, 1350, ink)
  for (let i = 0; i < 18; i++) rect(i * 60, 0, 33, 10, i % 2 ? gold : sea)
  print('BACHELOR PARTY', 52, 119, 106, gold, true)
  print('FINAL RESULTS', 1028, 113, 27, cream, false, 'right', 264)
  rect(48, 150, 984, 533, cream)
  if (image?.complete && image.naturalWidth) g.drawImage(image, 60, 162, 960, 496)
  else {
    print('THE CREW', 540, 362, 120, ink, true, 'center')
    print(names.join('   •   '), 540, 458, 34, ink, false, 'center', 910)
  }
  print(r.outcome.toUpperCase(), 48, 768, 74, cream, true, 'left', 619)
  print(r.passed + '/6 HOME', 1032, 737, 37, sea, false, 'right')
  print(
    r.count + '/' + r.target + ' EVENTS   •   ' + r.raids + (r.raids === 1 ? ' RAID' : ' RAIDS'),
    1032,
    773,
    24,
    cream,
    false,
    'right',
  )
  rect(48, 806, 984, 58, gold)
  print('FINAL STANDINGS', 76, 844, 26)
  print('WINS', 839, 844, 24, ink, false, 'right')
  print('PTS', 1007, 844, 24, ink, false, 'right')
  r.rows.forEach((a, i) => {
    const y = 864 + i * 73
    rect(48, y, 984, 73, i % 2 ? '#f0e8d1' : cream)
    print(String(a.rank), 80, y + 49, 33)
    print(a.id, 145, y + 50, 38)
    print(
      a.home ? 'Made it home' : a.result,
      392,
      y + 48,
      25,
      a.home ? '#097468' : '#9a3522',
      false,
      'left',
      350,
    )
    print(String(a.wins), 839, y + 49, 34, ink, false, 'right')
    print(String(a.points), 1007, y + 50, 39, ink, false, 'right')
  })
  return card.toDataURL('image/jpeg', 0.94)
}
export function saveCard(s: RoomState, me: string) {
  const link = document.createElement('a')
  link.href = postcard(makeReport(s, me), document.querySelector<HTMLImageElement>('.recap .endShot'))
  link.download = 'bachelor-party.jpg'
  link.rel = 'noopener'
  document.body.append(link)
  link.click()
  link.remove()
}
