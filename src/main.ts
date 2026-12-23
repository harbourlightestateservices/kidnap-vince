import {crewRoles} from '../shared/crew-roles'
import { editKeys, editorMarkup, keyboardEditor } from './key-editor'
import { handleDialogs } from './dialogs'
import { CrewPanel, roomButton } from './crew-room'
import { graphicsHelp, loadingMeter, screenRecovery } from './screen-recovery'
import { preference, remember } from './preferences'
import {practiceList,practiceReport,showPracticeResult} from './quick-activity'
import './practice-picker.css'
import {guideSheet} from './field-guide'
import './field-guide.css'
import {lessonOverlay} from './lessonHud'
import {downloadSheet,connectDownload,checkRevision,updateLabel} from './download'
import {asset,portable} from './assets'
import { finishRun, latest, previousHosted, recoveredHosted, resumeButton, storeRun } from './nightSave'
import type {LocalRoom} from './localRoom'
import { RoomClock } from './room-clock'
import { checkpointRejected, roomExit } from '../shared/connection'
import { SceneReader, type ScenePacket } from '../shared/scene-stream'
import { voice as partyVoice } from './voice'
import {readingGuide} from './festival'
import { openStylist, restoreStyle } from './stylist'
import { controlRing } from '../shared/struggle'
import { tickCheck } from './struggle'
import { rideLabel } from '../shared/fleet'
import { Controls } from './drive'
import '@fontsource/barlow-condensed/latin-900.css'
import '@fontsource/barlow-condensed/latin-900-italic.css'
import '@fontsource/nunito-sans/latin-700.css'
import '@fontsource/nunito-sans/latin-900.css'
import './style.css'
import {roomRules,houseSheet,selectRule} from './house-rules'
import './briefing.css'
import { moreOptions } from './lobby-scroll'
import './readability.css'
import { resetFilm } from './field-camera'
import {driveReel, switchReel} from './last-night'
import {clearReel} from './reel'
import {poses,photoAt,morningLine,ceremonyLine} from '../shared/ceremony'
import {keepCareer} from './career'
import {crest, displayPatch, launcher, syncPatch, handleShelf} from './career-panel'
import { nightSheet, saveCard, showReport } from './recap'
import { ballot, decisionClock, draft, quickRide, tickDecision } from './ballot'
import { preparePrizes } from './prizeArt'
import { Client, ErrorCode, MatchMakeError, ServerError, type Room } from '@colyseus/sdk'
import {
  centre,
  beatHint,
  propGags,
  targetOf,
  padIcons,
  names,
  marks,
  colors,
  rides,
  costumes,
  wear,
  scenes,
  seasons,
  powers,
  powerText,
  standout,
  eventName,
  rounds,
  rules,
  active,
  timeWindow,
  hostOptions,
  fullAvailable,
  treats,
  snackText,
  type RoomState,
} from '../shared/data'
import { Stage, photos, portraits, missing } from './stage'
import { audio, prefs, sound, listen, refreshVolume } from './audio'
const $ = (id: string) => document.getElementById(id)!,
  ui = $('ui'),
  overlay = $('overlay')
const get = (id: string) => ($(id) as HTMLInputElement)?.value
const esc = (s: string) =>
  String(s || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
let room: Room | LocalRoom | undefined,
  s: RoomState | null = null,
  me = '',
  code = '',
  token = '',
  lan = '',
  publicUrl = '',
  roomClock = new RoomClock(true),
  view = 'menu',
  nick = preference('kvs.nick') || '',
  pick: number | undefined,
  errTimer: number,
  trying = false,
  closed = false,
  signature = '',
  lastEpoch = -1,
  hit = 0,
  skipAuto = false,
  version = 0
const clock = () => roomClock.read(performance.now())
const countdown = () => (s ? Math.max(0, Math.ceil((s.end - clock()) / 1000)) : 0)
let linkCode =
  new URLSearchParams(location.search)
    .get('room')
    ?.toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6) || ''
const svg: Record<string, string> = {
  learn: 'M3 6l9-4 9 4-9 4-9-4m4 3v7q5 6 10 0V9m4-3v10',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  host: 'M12 4v16M4 12h16',
  join: 'M3 12h12m-5-5 5 5-5 5M13 3h7v18h-7',
  solo: 'M6 4v16l14-8z',
  settings: 'M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6M9 15v6',
  back: 'M20 12H4m7-7-7 7 7 7',
  copy: 'M9 9h11v12H9zM5 15H3V3h11v2',
  anchor: 'M12 7v14M3 13q9 15 18 0M3 17v-4h4m10 0h4v4M9 5a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  check: 'M4 13l5 5L21 5',
  next: 'M3 12h17m-7-7 7 7-7 7',
  exit: 'M5 5l14 14M5 19 19 5',
}
const icon = (id: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${svg[id]}"/></svg>`
const btn = (act: string, label: string, cl = '', disabled = false) =>
  `<button class="${cl}" data-act="${act}" ${disabled ? 'disabled' : ''}>${label}</button>`
const tag = (id: string) =>
  `<span class="mark" style="--t:${colors[names.indexOf(id)]}">${marks[names.indexOf(id)]} </span>${id}`
const profile = (id: string) =>
  missing.includes(id)
    ? '<span class="waiting">Stand-in</span>'
    : portraits[id]
      ? `<img alt="" src="${portraits[id]}">`
      : `<span class="waiting">${missing.includes(id) ? 'Stand-in' : '•••'}</span>`
const banner = (k: string, v: string) => `<div class="eyebrow">${k}</div><h2>${v}</h2>`
function notify(msg: string) {
  $('toast').textContent = msg
  clearTimeout(errTimer)
  errTimer = window.setTimeout(() => ($('toast').textContent = ''), 3300)
}
function applyReadability() {
  document.documentElement.classList.toggle('highContrast',prefs.contrast)
  document.documentElement.classList.toggle('stillHud',prefs.motion)
}
applyReadability()
void checkRevision()
import {PaintScreen,paintChoice} from './paint-screen'
const paintScreen = new PaintScreen(send,clock)
const controls = new Controls(send, clock, portraits)
const crewPanel = new CrewPanel(overlay,send,esc,portraits)
let stage!: Stage
try {
  stage = new Stage($('world') as HTMLCanvasElement, () => {
    // Preserve the actual launch buttons if the last model arrives between
    // pointer down and up. Replacing the whole menu cancels a slow tap.
    const loading = ui.querySelector('.home #load')
    if (view === 'menu' && !s && loading && stage?.ready) loading.remove()
    else render()
  }, (ready) => {
    if (!ready) controls.release()
    if (room && 'setScreenReady' in room) room.setScreenReady(ready)
    screenRecovery(ready,!!s?.solo,!stage?.ready)
  })
  stage.highlights = prefs.highlights
  stage.low = prefs.low
  stage.reduced = prefs.motion
  stage.resize()
  stage.time = clock
  stage.controls = controls
  stage.paintInput = paintScreen
} catch (e) {
  console.error(e)
  graphicsHelp(ui, linkCode)
}
function send(type: string, value?: any) {
  room?.send('act', {
    type,
    value,
    epoch: s?.epoch,
    id: s?.cue?.id,
    at: Math.round(clock()),
  })
}
function home() {
  return `<section class="home">
 <div class="logo"><div class="ribbon">${icon('anchor')} BACHELOR PARTY</div>
 <h1><span>Kidnap</span> <strong>Vince</strong> <em>Simulator</em></h1></div>
 ${stage&&!stage.ready?'<div id="load"><img src="'+asset('/crew/before.webp')+'" alt="" />'+loadingMeter()+'</div>':''}
 <p>Catch Vince, choose your events and dodge SWAT on the way to the wedding.</p>
 <div class="actions">${[
   ['host', 'Host game'],
   ['join', 'Join game'],
   ['solo', 'Play solo'],
 ].filter(([mode])=>!portable||mode==='solo')
   .map(
     ([a, t]) =>
       `<button class="action ${a}" data-go="${a}">${icon(a)}<span>${t}${a === 'solo' ? '' : '<small>' + (a === 'host' ? 'Private or public' : 'Browse or use a code') + '</small>'}</span>${icon('next')}</button>`,
   )
   .join('')}
 <div class="footer"><button class="flat learn" data-act="learn">${icon('learn')} How to play</button>${btn('settings', icon('settings') + ' Settings', 'flat')}${portable?'<small>SOLO · OFFLINE</small>':btn('download',icon('download')+' <span id="offlineLabel">'+updateLabel()+'</span>','flat')}</div></div></section>
 ${launcher()}
 <div class="postmark"><b>STAG DAY</b><span>${icon('anchor')} 08:00 AM</span></div>`
}
type Listing = {
  code: string
  host: string
  online: number
  open: number
  playing: boolean
}
let poll = 0
let reading = 0
async function browse() {
  const list = $('rooms')
  if (!list || s || view !== 'join') return
  const request = ++reading
  let html = ''
  clearTimeout(poll)
  try {
    const res = await fetch('/api/lobbies', {
      cache: 'no-store',
      signal: AbortSignal.timeout(6500),
    })
    if (!res.ok) throw Error()
    const games: Listing[] = await res.json()
    html =
      games
        .map(
          (g) =>
            `<button class="roomRow" data-room="${esc(g.code)}"><span><b>${esc(g.host)}</b><small>${g.online}/6 · ${g.playing ? g.open ? 'Playing · ' + g.open + ' free' : 'In game' : g.open ? g.open + (g.open === 1 ? ' seat open' : ' seats open') : 'Full'}</small></span><strong>${g.open ? 'Join' : 'Watch'} ${icon('next')}</strong></button>`,
        )
        .join('') || '<p>No public games yet. Host one to get started.</p>'
  } catch {
    html = '<p>Can’t reach the game list. Try Refresh.</p>'
  }
  if (request !== reading || !list.isConnected) return
  if (list.dataset.rows !== html) {
    list.innerHTML = html
    list.dataset.rows = html
  }
  poll = window.setTimeout(browse, 6000)
}
function entry() {
  const host = view === 'host',
    join = view === 'join'
  const modes = `<fieldset class="modes"><legend>Who can join?</legend>
 <label><input type="radio" name="visibility" value="private" checked><span>Private game</span><small>Invite link or code only</small></label>
 <label><input id="listed" type="radio" name="visibility" value="public"><span>Public game</span><small>Anyone can find it</small></label></fieldset>`
  const saved=join?'':resumeButton(!host)
  const rooms = `<div class="directory"><div class="space"><h3>Public games</h3>${btn('refresh', 'Refresh', 'flat')}</div><div id="rooms" aria-live="polite"><p>Finding games…</p></div></div>`
  return `<section class="sheet entry ${join ? 'find' : ''}">${btn('back', icon('back') + ' Back', 'flat')}${banner(join && linkCode ? 'Crew invitation' : view === 'solo' ? 'One player' : 'Online multiplayer', view === 'solo' ? 'Play solo' : host ? 'Host a game' : 'Join a game')}
 <form id="entry"><label>Nickname<input id="nick" maxlength="18" required autocomplete="nickname" placeholder="Your nickname" value="${esc(nick)}"></label>
 ${saved}
 ${host ? modes : ''}
 ${join ? `<label>Room code<input id="joincode" minlength="6" maxlength="6" required autocomplete="off" placeholder="ABC123" value="${esc(linkCode)}"></label>` : ''}
 ${btn('enter', trying ? 'Connecting…' : (join ? 'Join with code ' : saved?'New night ':'Meet the crew ') + icon('next'), 'yellow wide', trying)}</form>
 ${join ? rooms : '<p>' + (host ? 'Friends can join later and take over a free NPC on the street.' : 'Play on this device. Return here to continue from the last safe street.') + '</p>'}</section>`
}
let practiceStart = 0
handleDialogs(overlay,ui)
function backToSettings() {
  overlay.innerHTML = settings()
  overlay.querySelector<HTMLButtonElement>('[data-act=bindings]')?.focus()
}
keyboardEditor(overlay,backToSettings)
function settings() {
  return `<div class="dimmer"><section class="sheet modal settings">${banner('Make it yours', 'Settings')}<div class="preferences">${s ? roomButton(s) : ''}
${s?.phase==='WORLD'?btn('guide','Help with this objective','blue wide'):''}
${btn('bindings','Keyboard controls','blue wide')}
<h3>Display</h3>
<label class="row">High contrast<input type="checkbox" data-setting="contrast" ${prefs.contrast ? 'checked' : ''}></label>
${(['low', 'motion'] as const).map((k) => `<label class="row">${k === 'low' ? 'Reduced graphics' : 'Reduced motion'}<input type="checkbox" data-setting="${k}" ${prefs[k] ? 'checked' : ''}></label>`).join('')}
<label class="row">Keep highlights until the next night<input type="checkbox" data-setting="highlights" ${prefs.highlights?'checked':''}></label>
<h3>Sound</h3>
<label class="row">Mute all audio<input type="checkbox" data-setting="muted" ${prefs.muted ? 'checked' : ''}></label>
${(['music', 'ambience', 'effects', 'voices'] as const).map((k) => `<label class="row">${k[0].toUpperCase()+k.slice(1)}<span class="slider"><output>${prefs[k]}%</output><input type="range" data-setting="${k}" aria-label="${k}" value="${prefs[k]}" min="0" max="100"></span></label>`).join('')}
<h3>Controls</h3>
<label class="row">Look sensitivity<input id="sensitivity" type="range" min="0.35" max="2.2" step=".05" value="${controls.sensitivity}"></label>
${
  navigator.maxTouchPoints || matchMedia('(pointer: coarse)').matches
    ? `<div class="touchHelp"><strong>Touch controls</strong>
<p>Drag the lower left to move or steer. Push the stick to its edge to sprint on foot. Swipe on the right to look. Hold Aim to face your goal.</p>
<p>Slide from Go to Brake to slow down. Lift your thumb before choosing Rev.</p></div>
<label class="row">Steering sensitivity<input type="range" data-setting="steering" min="0.65" max="1.6" step=".05" value="${prefs.steering}"></label>
<label class="row">Centre driving camera<input type="checkbox" data-setting="recentre" ${prefs.recentre ? 'checked' : ''}></label>
<label class="row">Larger buttons<input type="checkbox" data-setting="bigButtons" ${prefs.bigButtons ? 'checked' : ''}></label>`
    : ''
}
${s && roomEnd ? '<small>Room time · <span data-room-time>' + roomTime() + '</span></small>' : ''}
${s&&!s.lesson&&s.phase!=='LOBBY' ? `<small class="savedNote">${s.solo?'Paused · ':''}${room&&'training' in room&&room.training!==undefined?'Solo practice · Your saved night stays untouched.':s.solo||s.host===me?(latest(s.solo)?.room===code?'Autosaved · Continue from the last safe street.':'Saves automatically on the street after the heist.'):'The host saves between events.'}</small>` : ''}
<a class="sourceLink"  href="https://github.com/harbourlightestateservices/kidnap-vince" target="_blank" rel="noopener noreferrer">View source on GitHub ↗</a>
</div>${room&&'training' in room&&room.training!==undefined?btn('moreActivities','Try another activity','blue wide'):''}
<div class="row">${s ? btn('leave', 'Leave room', 'flat wide') : ''}${btn('close', 'Done', 'yellow wide')}</div></section></div>`
}
function lobby(a: RoomState) {
  const mine = a.players.find((p) => p.id === me),
    host = a.host === me,
    online = a.players.filter((p) => p.online),
    ready = online.every((p) => p.ready)
  const short=a.night??6
  const readyCount=online.filter(p=>p.ready).length
  const overflow=!!a.paintSize&&online.length>a.paintSize*2
  const setupInfo=a.paintSize?(overflow?'Choose a larger team size to include everyone.':'Random teams split live players where possible. NPCs fill empty seats.'):a.resume?'Everyone keeps their wallet and prizes.':a.quick ?
    'Skip the vote. Random outfit and kit.' :
    'Vote on a ride, outfit and kit.'
  return `<section class="sheet lobby briefing${a.quick?' quickSetup':''}" aria-labelledby="roomcode">
 <div class="space roomHeader">
   <div><small>${a.solo ? 'Solo run' : a.listed ? 'Public room' : 'Private room'}${roomEnd ? ' · <span data-room-time>' + roomTime() + '</span>' : ''}</small><h2 id="roomcode">${a.solo?'Your crew':code}</h2></div>
   ${a.solo ? '' : btn('copy', icon('copy') + ' Invite', 'blue')}${roomButton(a,true)}${btn('settings', icon('settings') + '<span class="sr">Settings</span>', 'square')}
 </div>
 <div class="lobbyScroll">
  <div class="space crewIntro"><h3>Pick your character</h3><small>${online.length}/6</small>${btn('style','Customize','blue tailor',!mine || !stage?.ready)}</div>
  <div class="crew" role="group" aria-label="Characters">${a.players.map((p,i)=>{
    const picked=me===p.id
    const unavailable=!!(p.nick&&!picked)||a.resume?.locked?.[i]
    const status=p.nick?(p.away?'Away · ':p.ready?'✓ ':p.online?'':'Offline · ')+(picked?'You':esc(p.nick)):a.resume?.locked?.[i]?'Busted':'NPC<span class="crewRoleName"> · '+crewRoles[i].label+'</span>'
    return `<button data-claim="${p.id}" title="${!p.nick&&!a.resume?.locked?.[i]?crewRoles[i].label+' · '+crewRoles[i].help:''}" class="card${picked?' selected':''}" aria-pressed="${picked}" style="--t:${colors[i]}" ${unavailable?'disabled':''}>
     <span class="picture" title="${displayPatch(p.patch).trim()}">${profile(p.id)}${crest(p.patch)}</span><b>${tag(p.id)}</b><small>${status}</small>
    </button>`
  }).join('')}</div>
  ${a.resume?`<div class="resumeBrief"><strong>Continue · ${a.resume.events}/${a.resume.total} events</strong><span>${rideLabel(a.ride)} · ${costumes[a.outfit]}</span></div>`:`
  ${paintChoice(a,host,online.length)}
  <div class="nightModes" role="group" aria-label="Night length" ${a.paintSize?'style="display:none"':''}>
   ${([3,6,11] as const).map((size,j)=>`<button data-night="${size}" aria-pressed="${short===size}" ${host?'':'disabled'}><b>${['Quick','Medium','Long'][j]}</b><small>${size} events</small></button>`).join('')}
  </div>
  <div class="startOptions">
   <label>NPC skill<select id="skill" ${host?'':'disabled'}>${hostOptions.map((v,i)=>`<option ${a.skill===i?'selected':''} value="${i}">${v}</option>`).join('')}</select></label>
   ${a.paintSize?'':`<button data-act="quick" class="${a.quick?'blue':''}" aria-pressed="${!!a.quick}" ${host?'':'disabled'}>Quick start ${a.quick?'✓':'○'}</button>
   ${a.quick?`<label>Ride<select id="quickride" ${host?'':'disabled'}>${rides.map((_,i)=>`<option value="${i}" ${a.ride===i?'selected':''}>${rideLabel(i)}</option>`).join('')}</select></label>`:roomRules(a)}` }
  </div>
  ${a.quick&&!a.paintSize ? quickRide(a.ride) : ''}
  `}
  <div class="roomExtras" ${a.paintSize?'style="display:none"':''}>
   ${a.quick || a.resume ? roomRules(a):''}
   ${a.solo&&!a.resume&&room&&'quickActivity' in room?btn('activities','Try an activity','blue',!mine):''}
  </div>
  <p class="nightDetail">${setupInfo} ${a.paintSize?'10 minutes at Last Call.':a.resume?'':(short===11?'Play all 11 events':'Play any '+short+' of 11 events')+' in any order. Beat SWAT at paintball, then sneak home.'}</p>
 </div>
 <div class="row startNight"><button type="button" data-act="jumpOptions" hidden>Setup ↓</button>${btn('ready', mine?.ready ? '✓ Ready' : 'Ready up', mine?.ready ? 'blue' : 'yellow', !mine)}
 ${host ? btn('start',(a.paintSize?'Play paintball ':'Start game ')+icon('next'),'yellow',!ready||overflow) : '<small>'+(ready?'Waiting for host':readyCount+' / '+online.length+' ready')+'</small>'}</div>
 </section>
 <div class="nameplate">${me ? tag(me) : 'Spectating'}${missing.includes(me) ? ' · stand-in' : ''}</div>`
}
function vote(a: RoomState) {
  if (me === 'Vince' && !a.setup && !a.reveal)
    return `<section class="sheet poll scenePoll">${decisionClock('Groom’s choice', 'Set the scene', countdown())}
 <label>Starting spot on the same street<select id="scene">${scenes.map((v, i) => `<option value="${i}">${v}</option>`).join('')}</select></label>
 <label>Season<select id="season">${seasons.map((v, i) => `<option value="${i}">${v}</option>`).join('')}</select></label><h3>Pick two power-ups</h3>
 ${powers.map((v, i) => `<label class="row">${v}<input type="checkbox" data-power-pick="${i}" ${i !== 0 ? 'checked' : ''}></label>`).join('')}
 <div class="row">${btn('random', 'Random')}${btn('setup', 'Lock in', 'yellow')}</div></section>`
  return ballot(a, me, pick, countdown())
}
function body(a: RoomState) {
  const p = a.players.find((p) => p.id === me),
    ph = a.phase,
    c = a.cue,
    playing = p && active(p),
    watch = !playing
  const noPeople = a.players.every((x) => !x.nick || x.caught || x.passed)
  const elapsed = (clock() - a.start) / 1000
  const own = p && a.full && a.event === 1 && ph === 'EVENT' && c ? targetOf(a, p, c) : ''
  const match = ph === 'EVENT' && a.full
  const detail =
    match && p
      ? [
          'Three throws · ' + p.score + ' pts',
          (own && own !== p.id ? 'Target · ' + own : 'Arcade targets') + ' · ' + p.score + ' pts',
          p.score + ' fish · ' + p.secondary + ' kg' + (p.hook ? ' · On the line!' : ''),
          'Lane ' + (p.lane + 1) + ' · ' + p.score + '/18 checkpoints',
          p.score + ' beats · ' + p.hits + ' clean',
        ][a.event]
      : ''
  const top = `<header><div class="meter"><small>Party Sus</small> <b>${a.sus}</b><div><i style="width:${a.sus}%"></i></div></div>
 <div class="event"><small>${a.full ? 'EVENT ' + ((a.world?.round ?? a.event) + 1) + ' / 5' : 'SHORT RUN'}</small><strong>${({ REVEAL: 'The surprise', RESULTS: 'Scoreboard', DRAFT: 'Bag of Shame', SNACK: 'Snack stop', TRAVEL: 'On the road', HOME: 'Head home', BEDROOM: 'Quiet now', CAUGHT: 'CAUGHT', ENCOUNTER: 'SWAT INCOMING', MORNING: 'Morning after', WEDDING: 'The big day', BONUS: 'Groom’s rematch' } as any)[ph] || eventName(a)}</strong></div>
 <div class="meter"><small>Standout</small><b>${standout(p?.gear || [])}/8</b><div><i style="width:${standout(p?.gear || []) * 12.5}%"></i></div></div>
 ${btn('settings', icon('settings') + '<span class="sr">Settings</span>', 'square')}</header>
 <div class="roster">${a.players.map((o) => `<div class="chip ${o.caught ? 'danger' : ''} ${o.id === me ? 'mine' : ''}">${tag(o.id)} <b>${o.passed ? '✓' : o.caught ? '✕' : o.out ? '–' : ph === 'EVENT' ? o.score : o.online ? '●' : 'NPC'}</b></div>`).join('')}</div>
 <div class="side">${watch ? '<small>Watching</small>' : tag(me)}${p?.status ? '<b>' + p.status + '</b>' : ''}${p?.gear.map((i) => `<small>${wear[i].name}</small>`).join('') || ''}</div>`
  let middle = '',
    bottom = '',
    caption = ''
  if (ph==='MORNING' || ph==='WEDDING') {
    const married=ph==='WEDDING'
    const passed=a.players.filter(person=>person.passed).length
    const city=a.world?.city
    const events=city?city.done.length+'/'+city.target+' events':a.full?'Full night':'Short run'
    const line=married?'Party passed!':p?.passed?'Made it home':'Morning after'
    const text=married?ceremonyLine(a):morningLine(a,me)
    const takingPhoto=married&&p?.passed&&clock()<photoAt(a)
    const poseRow=takingPhoto ? '<div class="photoPoses" role="group" aria-label="Choose your wedding pose"><span>Pose · <b id="shutter">'+Math.max(1,Math.ceil((photoAt(a)-clock())/1000))+'</b>s</span>'+
      poses.map((label,i)=>'<button id="pose-'+i+'" data-pose="'+i+'" aria-pressed="'+((p.pose||0)===i)+'">'+label+'</button>').join('')+'</div>':''
    const skip=!p?.caught ? btn('skip',a.skip.includes(me)?'Vote sent':'Skip ›','',a.skip.includes(me)):''
    return `<section class="finaleTitle">
      <div><small>${events} · ${passed}/6 home</small><b>${line}</b></div>
      ${skip}${btn('settings',icon('settings')+'<span class="sr">Settings</span>','square')}
    </section><div class="bottom finalCaption">${poseRow}<div class="caption" role="status">${esc(text)}</div></div>`+
      (!married&&elapsed<.85&&!prefs.motion?'<div class="fade"></div>':'')
  }
  if (ph === 'RECAP') {
    const next = room && 'training' in room && room.training !== undefined
      ? btn('moreActivities', 'Try another activity', 'yellow')
      : a.host===me ? btn('rematch','Rematch','yellow') : '<small>Waiting for host</small>'
    return nightSheet(a, me, portraits, photos, btn('leave', 'Main menu')+next, prefs.motion)
  }
  if (ph === 'DRAFT') {
    if (stage) preparePrizes(stage.gl, [...a.hand, ...Object.values(a.draftPicks || {})])
    return draft(
      a,
      me,
      countdown(),
      portraits,
      btn('settings', icon('settings') + '<span class="sr">Settings</span>', 'square'),
    )
  }
  if (ph === 'RESULTS') {
    middle = `<section class="sheet board">${banner('Event results • <span id="timer">' + countdown() + '</span>s', eventName(a))}
 ${a.order.map((id, i) => `<div class="score"><b>${i + 1}　${tag(id)}</b><strong>${a.players.find((p) => p.id === id)?.score}</strong></div>`).join('')}
 ${me === 'Vince' && playing && !a.call ? `<small>Groom’s Call • choose once</small><div class="row">${btn('bonus', 'Bonus rematch', 'yellow')}${!a.full || a.event < rounds(a) - 1 ? btn('call', 'Pick snack') : ''}</div>` : ''}</section>`
    caption =
      a.call === 'bonus' ? 'Groom’s Call! A bonus round for bragging rights.' : 'First place gets first pick.'
  } else if (ph === 'SNACK') {
    caption = a.pick >= 0 ? treats[a.pick] + ' • ' + snackText[a.pick] : 'Pick a treat with the crew.'
    if (playing && a.pick < 0)
      bottom = `<div class="row">${treats.map((v, i) => `<button data-snack="${i}" ${a.locked.includes(me) ? 'disabled' : ''}>${v}</button>`).join('')}</div>`
  } else if (ph === 'CAUGHT') {
    middle = `<div class="stamp">CAUGHT <small>${a.gag.join(' + ')}</small><div class="booth">${a.gag.map(profile).join('')}</div></div>`
    caption = 'In custody • watching the rest of the crew.'
  } else if (ph === 'INTRO') {
    caption = rules[eventName(a)]
  } else if (ph === 'REVEAL' && !c) {
    if (elapsed > 12 && elapsed < 19) middle = '<div class="stamp pass surprise">SURPRISE, VINCE!</div>'
    caption =
      elapsed < 4
        ? scenes[a.scene] + ' • ' + seasons[a.season] + ' morning'
        : elapsed < 7
          ? 'Vince agreed to a surprise. He regrets the wording.'
          : elapsed < 11
            ? 'Here comes the ' + rides[a.ride].toLowerCase() + '…'
            : elapsed < 14
              ? 'Get ready for the banner…'
              : elapsed < 18
                ? a.props.includes(3)
                  ? 'Vince: “Whose idea was the flamingo?”'
                  : 'Vince: “You couldn’t just text me?”'
                : a.props.length
                  ? a.props.map((i) => propGags[i]).join(' ')
                  : 'One spare shirt. Six lifelong regrets.'
  } else if (c) {
    const recovery = !!p?.strikes && ['ENCOUNTER', 'BEDROOM', 'EVENT'].includes(ph)
    caption = recovery
      ? ph === 'BEDROOM'
        ? 'The baby stirred! Catch this beat to settle them.'
        : 'Recovery beat! Match this cue.'
      : ph === 'ENCOUNTER'
        ? 'Stay or shift to the matching panel on the beat.'
        : ph === 'BEDROOM'
          ? 'Keep it quiet. Press when the marker hits yellow.'
          : ph === 'REVEAL'
            ? 'Everyone together! Press in the yellow zone.'
            : 'Press the matching button in the yellow zone.'
    if (match && a.event === 0) caption = 'Release when the marker reaches the middle of the gold band.'
    if (match && a.event === 2)
      caption = c.number % 2 ? 'Hook on the bite.' : 'Match the tension arrow to land the catch.'
    if (ph === 'REVEAL') caption = costumes[a.outfit] + ' • Unroll the banner in the yellow zone.'
    if (ph === 'TRAVEL' || ph === 'HOME') caption = rides[a.ride] + ' • Match the prompt in the yellow zone.'
    const can = playing && !p.out && !(ph === 'REVEAL' && me === 'Vince')
    bottom = `${detail ? '<div class="readout">' + detail + '</div>' : ''}<div class="prompt"><div class="space"><small>${c.number} / ${c.count}</small><b>${c.label} ${c.choices.length > 1 ? ' · ' + c.choices[c.key] : ''}</b><small id="beat"></small></div>
 <div class="track"><div class="good" style="width:${(p ? timeWindow(a, p) : c.span) / (match && a.event === 0 ? 60 : 20)}%"></div><i id="pointer"></i></div>
 ${can ? `<div class="pad">${c.choices.map((v, i) => `<button data-hit="${i}" class="${c.key === i ? 'yellow' : ''}" ${hit === c.id || p.turn === c.id ? 'disabled' : ''}>${ph === 'ENCOUNTER' ? padIcons[i] + ' ' : ''}${v}</button>`).join('')}</div>` : `<b>${p?.out ? (match && a.event === 1 ? 'Recharging for one turn' : 'Finished this round') : p?.id === 'Vince' && ph === 'REVEAL' ? 'Act surprised, Vince!' : 'Spectating'}</b>`}</div>`
    if (can && !p.used)
      middle += `<div class="powers"><small>ONE USE</small>${a.pool.map((i) => `<button title="${powerText[i]}" data-use="${i}" ${i === 0 && !p.status ? 'disabled' : ''}>${['💧', '🧤', '🍗'][i]} <span>${powers[i]}</span></button>`).join('')}</div>`
  } else if (ph === 'ENCOUNTER')
    caption = elapsed < 2.65 ? '⚠ Incoming! Pick a painted panel at the cue.' : p?.last || 'Get ready…'
  else if (ph === 'BEDROOM')
    caption = p?.strikes ? '⚠ Baby stirring! One chance to recover.' : p?.last || 'Don’t wake the baby.'
  else caption = p?.last || 'Ready…'
  if (ph === 'BEDROOM' && playing)
    middle += `<div class="noise ${p.noise ? 'stir' : ''}">${p.noise ? '⚠ Baby stirring!' : p.stirred ? '☾ Settled • no more noise!' : '☾ Quiet'} <meter value="${p.noise}" max="2"></meter></div>`
  if (ph === 'ENCOUNTER' && !c && !p?.last) middle += '<div class="stamp">SWAT INCOMING</div>'
  if (['INTRO', 'REVEAL'].includes(ph) && !c && !p?.caught)
    middle += btn('skip', a.skip.includes(me) ? 'Skip requested' : 'Skip ›', 'skip', a.skip.includes(me))
  if (c && match && a.event === 1 && own && own !== p?.id)
    middle += '<div class="pip">' + profile(own) + '<small>' + esc(own) + '</small></div>'
  if (p?.caught && noPeople && !a.fastMode)
    middle += btn('fast', a.fast.includes(me) ? 'Fast-forward vote ✓' : 'Fast-forward NPCs', 'skip')
  return (
    top +
    middle +
    `<div class="bottom">${a.logs[0] && ph !== 'REVEAL' ? `<div class="news">${a.logs[0].includes('+') ? '📢 ' : ''}${a.logs[0]}</div>` : ''}<div class="caption" role="status">${caption || ' '}</div>${bottom}</div>`
  )
}
function render() {
  if (!stage) return
  stage.s = s
  stage.me = me
  stage.panel = view
  stage.focus = me || 'Vince'
  const page = s?.phase || view
  if (stage && !stage.ready && s && !['LOBBY','VOTE'].includes(page))
    screenRecovery(false,!!s.solo,true)
  document.body.dataset.screen = page
  ui.dataset.phase = page
  ui.dataset.me = me
  if ($('scene') && s?.phase === 'VOTE')
    groomState = {
      scene: get('scene'),
      season: get('season'),
      pool: Array.from(document.querySelectorAll<HTMLInputElement>('[data-power-pick]:checked')).map(
        (b) => b.dataset.powerPick!,
      ),
    }
  controls.set(s || undefined, me)
  lessonOverlay(s)
  if(paintScreen.set(s,me,ui))return
  if (s?.phase === 'WORLD') {
    if (stage && s.world?.step === 'places') preparePrizes(stage.gl, s.hand)
    return
  }
  const previous=document.activeElement as HTMLElement
  const selected=ui.contains(previous) && s?.phase==='LOBBY' ? ['claim','night','act'].find(k=>previous.dataset[k]) : undefined
  const scroll = ui.querySelector('.gallery, .lobbyScroll')?.scrollTop,
    focus = (document.activeElement as HTMLElement)?.id
  if (view === 'menu' && !s) ui.innerHTML = home()
  else if (!s) {
    if (!$('entry') || ui.dataset.entry !== view) {
      ui.innerHTML = entry()
      ui.dataset.entry = view
      if (view === 'join') browse()
    }
  } else ui.innerHTML = s.phase === 'LOBBY' ? lobby(s) : s.phase === 'VOTE' ? vote(s) : body(s)
  const list = ui.querySelector('.gallery, .lobbyScroll')
  if (scroll && list) list.scrollTop = scroll
  moreOptions(ui)
  if (groomState && $('scene')) {
    ;($('scene') as HTMLSelectElement).value = groomState.scene
    ;($('season') as HTMLSelectElement).value = groomState.season
    document
      .querySelectorAll<HTMLInputElement>('[data-power-pick]')
      .forEach((el) => (el.checked = groomState!.pool.includes(el.dataset.powerPick!)))
  }
  if (focus && $(focus)) $(focus).focus({ preventScroll: true })
  else if(selected)ui.querySelector<HTMLElement>('[data-'+selected+'="'+previous.dataset[selected]+'"]')?.focus({preventScroll:true})
}
let interval = 0,
  attempt = 0,
  voice = -1,
  warning = false
let groomState: { scene: string; season: string; pool: string[] } | undefined
class SessionError extends Error {}
class RoomClosed extends SessionError {}
let roomEnd = 0
let roomWarning = 0
let renewAfter = 0
let roomPass = ''
let renewal = ''
async function refreshRoomTime() {
  if (!room || !roomEnd || renewal==='final' || !s || !code || !roomPass ||
      s.solo || !me || document.hidden || ['LOBBY','RECAP'].includes(s.phase)) return
  const remaining = roomEnd - Date.now()
  // The host goes first. Someone else can keep the game going even if
  // the host's browser has been suspended or the connection has dropped.
  if (remaining > (s.host===me ? 11 : 9)*60_000 || Date.now() < renewAfter) return
  const request=version
  renewAfter=Date.now()+85000
  try {
    const service=await roomServer(code,roomPass)
    if (version!==request || !service.remainingMs) return
    roomEnd=Date.now()+service.remainingMs
    renewal=service.renewal || ''
    if (service.remainingMs > 12*60_000) roomWarning=0
  } catch {
    if(version===request)renewAfter=Date.now()+62000
  }
}
function roomTime() {
  const mins = Math.ceil((roomEnd - Date.now()) / 60000)
  if (mins <= 0) return 'Closing'
  return renewal==='auto' && mins>5 ? 'Extends during play · ' + mins + ' min' : mins + ' min left'
}
function updateRoomTime() {
  if (!s || !roomEnd) return
  void refreshRoomTime()
  for (const label of document.querySelectorAll('[data-room-time]')) label.textContent = roomTime()
  const remaining = roomEnd - Date.now()
  const minutes = remaining <= 60000 ? 1 : remaining <= 300000 ? 5 : 0
  if (minutes && minutes !== roomWarning) {
    roomWarning = minutes
    notify((minutes === 1 ? 'Under a minute left. ' : 'Room closes in 5 min. ')+(s.host===me?'Continue from Host game after it closes.':'Rejoin with the host’s new code.'))
  }
}
async function roomServer(roomCode: string, pass?:string) {
  if (import.meta.env.VITE_ROOM_SERVICE !== 'vercel') return { origin: location.origin, remainingMs: 0, renewal:'' }
  const response = await fetch('/api/session' + (roomCode ? '?code=' + encodeURIComponent(roomCode) : ''), {
    method: 'POST',
    cache: 'no-store',
    headers: pass ? { 'x-crew-lease': pass } : undefined,
    signal: AbortSignal.timeout(pass ? 19000 : 48000),
  })
  if (response.status === 404)
    throw new RoomClosed('That room has closed. Start a new game or check the code.')
  if (!response.ok) throw new SessionError('The room server is unavailable. Please try again shortly.')
  const { endpoint, remainingMs, renewal } = await response.json()
  const target = new URL(endpoint)
  if (target.protocol !== 'https:') throw new SessionError('Could not connect to the room server.')
  return { origin: target.origin, remainingMs, renewal }
}
async function connect(retry = false,resume=false) {
  if (trying || (closed && retry)) return
  const mine = ++version
  trying = true
  try {
    const enterButton = ui.querySelector<HTMLButtonElement>('[data-act=enter]')
    if (enterButton) {
      enterButton.disabled = true
      enterButton.textContent = code ? 'Finding room…' : 'Starting game…'
    }
    const seed = import.meta.env.DEV
      ? Number(new URLSearchParams(location.search).get('seed')) || undefined
      : undefined
    const scenario = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('scenario')) : 0
    const local=view==='learn'||(view==='solo'&&!scenario&&!code)
    const save=resume?latest(local):undefined
    if(resume&&!save)throw new SessionError('Could not read the saved night.')
    const opt = {
      receipts: 1,
      compact: 1,
      nick,
      token,
      seed,
      scenario,
      solo: view === 'solo',
      ...(save&&typeof save.data==='string'?{resume:save.data}:{}),
      listed: !resume && view === 'host' && ($('listed') as HTMLInputElement | null)?.checked === true,
    }
    let r:Room|LocalRoom,remainingMs=0,policy=''
    if(local){
      const {LocalRoom}=await import('./localRoom')
      if(mine!==version)return
      r=new LocalRoom({nick,seed,readingGuide,lesson:view==='learn',restore:save&&typeof save.data!=='string'?structuredClone(save.data):undefined})
    }else{
      const service=await roomServer(code)
      if(mine!==version)return
      remainingMs=service.remainingMs
      policy=service.renewal || ''
      const api=new Client(service.origin)
      try {
        r = code ? await api.joinById(code, opt) : await api.create('crew', opt)
      } catch (error) {
        if (mine !== version || code || !save || !(error instanceof MatchMakeError) ||
            error.code !== checkpointRejected) throw error
        const backup = previousHosted(save)
        if (!backup) throw error
        r = await api.create('crew', { ...opt, resume: backup.data })
        if (mine === version) {
          recoveredHosted(save, backup)
          notify('The latest save could not open. Loaded the previous safe street.')
        }
      }
    }
    if (mine !== version) {
      r.leave()
      return
    }
    room = r
    if ('setScreenReady' in r) r.setScreenReady(!!stage?.available)
    roomClock = new RoomClock(local)
    roomEnd = remainingMs ? Date.now() + remainingMs : 0
    renewal=policy
    roomPass=''
    renewAfter=roomWarning=0
    r.reconnection.enabled = false
    r.onMessage('signal', ({ from, data }) => {
      if (!local && mine === version) void partyVoice.receive(from, data)
    })
    r.onMessage('roomPass',(m:string)=>{if(mine===version)roomPass=m})
    code = r.roomId
    let failedSave=false
    r.onMessage('checkpoint',(m:any)=>{
      if (mine !== version || !m?.data) return
      const saved = storeRun(m, r.roomId)
      if (!saved && !failedSave) notify('Could not save. Check storage space on this device.')
      if (saved && failedSave) notify('Autosave is working again.')
      failedSave = !saved
    })
    r.onMessage('welcome', (m: any) => {
      if (mine!==version)return
      token = m.token
      roomPass=m.lease || ''
      lan = m.lan
      publicUrl = m.publicUrl || ''
      try { sessionStorage.setItem('kvs.join', JSON.stringify({ code, token, nick })) } catch {}
    })
    r.onMessage('pong', (m: any) => {
      if(mine!==version)return
      roomClock.ping(performance.now() - m.echo)
    })
    const scenes = new SceneReader()
    let lastScene = performance.now()
    r.onMessage('state', (m: ScenePacket & { me: string; now: number; speed: number }) => {
      if (mine !== version) return
      const next = scenes.read(m)
      if (!local && m.frame) r.send('seen', next ? m.frame : { frame: m.frame, sync: true })
      if (!next) return
      lastScene = performance.now()
      if(next.phase==='RECAP'&&s?.phase!=='RECAP')finishRun(local,code)
      s = next
      me = m.me
      if (!local) {
        partyVoice.update(s, me, (to, data) => r.send('signal', {to, data}), prefs.muted)
        crewPanel.update(s,me)
      }
      keepCareer(s,me,'training' in r && r.training!==undefined)
      syncPatch(s,me,code,send)
      restoreStyle(s, me, code, send)
      roomClock.sync(m.now, m.speed, performance.now())
      attempt = 0
      $('reconnect').textContent = ''
      if (overlay.querySelector('.ruleSheet') && (s.phase!=='LOBBY' ||
        !!overlay.querySelector('[data-act=applyRules]')!==(s.host===me&&!s.resume)))overlay.replaceChildren()
      if (s.epoch !== lastEpoch) {
        if (overlay.querySelector('[data-call]')) overlay.innerHTML = ''
        if (s.phase === 'LOBBY') {
          groomState = undefined
          switchReel(false)
          clearReel()
          resetFilm()
          delete photos.after
        }
        pick = undefined
        lastEpoch = s.epoch
        hit = 0
        sound(s.phase === 'DRAFT' && s.turn === me ? 'watch' : s.phase)
      }
      const elapsed = clock() - s.start
      if (s.phase === 'REVEAL' && elapsed > 13800 && voice !== s.epoch) {
        sound('voice')
        voice = s.epoch
      }
      const stir = s.phase === 'BEDROOM' && !!s.players.find((p) => p.id === me)?.noise
      if (stir && !warning) {
        sound('bed')
        sound('squeak')
      }
      warning = stir
      // Simulation frames always update the HUD. Serialising every piece
      // of scenery here was expensive, particularly on mobile browsers.
      if(s.phase==='PAINTBALL'){
        signature='PAINTBALL'
        render()
        return
      }
      if (s.phase==='WORLD'){
        signature='WORLD'
        render()
        if ('training' in r && r.training!==undefined && !overlay.textContent){
          const report=practiceReport(s,r.training,me)
          if(report){
            controls.release()
            if(document.pointerLockElement)document.exitPointerLock()
            showPracticeResult(overlay,report)
          }
        }
        return
      }
      const k =
        JSON.stringify(s, (k, v) => (k === 'turn' && typeof v === 'number' ? 0 : v)) +
        String(s.players.find((p) => p.id === me)?.turn) +
        me +
        (s.phase === 'REVEAL'
          ? [4000, 7000, 11000, 12900, 14000, 18000].filter((v) => elapsed > v).length
          : s.phase === 'MORNING'
            ? +(elapsed > 850)
            : s.phase==='WEDDING' ? +(clock()>=photoAt(s)) : 0)
      if (k !== signature) {
        signature = k
        render()
      }
    })
    const disconnected = (status: number) => {
      if (mine !== version || closed) return
      // Invalidate queued messages before attempting a replacement join.
      version++
      room = undefined
      roomClock.freeze(performance.now())
      partyVoice.disconnect()
      controls.disconnected()
      clearInterval(interval)
      if (status === roomExit.moved || status === roomExit.removed ||
          status === roomExit.inactive || status === roomExit.closed) {
        leave(false)
        notify(status === roomExit.moved ? 'Seat opened in a different tab.'
          : status === roomExit.removed ? 'The host removed you from the room.'
          : status === roomExit.inactive ? 'Your public seat was released after inactivity.'
          : 'Room closed after inactivity.')
        return
      }
      reconnect()
    }
    r.onLeave(disconnected)
    clearInterval(interval)
    r.send('ping',performance.now())
    interval = window.setInterval(() => {
      if (mine !== version) return
      // An open socket can stop delivering messages after a network switch.
      // Even a stationary lobby sends a heartbeat snapshot every 700 ms.
      if (!('local' in r) && !document.hidden && performance.now() - lastScene > 8_000) {
        disconnected(0)
        void r.leave(false)
        return
      }
      r.send('ping', performance.now())
      updateRoomTime()
    }, 2600)
  } catch (e) {
    if (mine !== version) return
    console.warn(e)
    const failure = e instanceof MatchMakeError || e instanceof ServerError ? e.code : 0
    if (failure === ErrorCode.AUTH_FAILED) {
      leave(false)
      notify('That room is locked or full. Ask the host to reopen it.')
    } else if (retry && (e instanceof RoomClosed || failure === ErrorCode.MATCHMAKE_INVALID_ROOM_ID)) {
      const canResume = latest(false)?.room === code
      leave(false)
      notify(canResume?'Room closed. Open Host game to continue this night.':'Room closed. Ask the host for a new code.')
    } else if (retry) reconnect()
    else {
      notify(
        e instanceof SessionError ? e.message : resume?'Could not load this checkpoint. It may belong to an older game release.':'Could not enter the room. Check the code and connection.',
      )
      code = ''
      room = undefined
    }
  } finally {
    trying = false
    const button = ui.querySelector<HTMLButtonElement>('[data-act=enter]')
    if (button) {
      button.disabled = false
      button.textContent = view === 'join' ? 'Join with code' : latest(view==='solo')?'New night':'Meet the crew'
    }
  }
}
function reconnect() {
  if (closed) return
  attempt++
  $('reconnect').innerHTML =
    (navigator.onLine ? 'Reconnecting… ' : 'Offline · waiting for connection ') + btn('retry', 'Retry') + btn('abandon', 'Leave')
  const request = version
  if (!navigator.onLine) return
  setTimeout(
    () => {
      if (version === request) connect(true)
    },
    Math.min(5000, 500 + attempt * 400),
  )
}
window.addEventListener('online', () => {
  if (attempt && !closed && !trying) connect(true)
})
function leave(exit = true) {
  switchReel(false)
  clearReel()
  partyVoice.disconnect()
  // Finish the final street save while its own listener is still current.
  if (exit && room && 'local' in room) room.leave()
  version++
  closed = true
  clearInterval(interval)
  if (exit && room && !('local' in room)) {
    send('exit')
    room.leave()
  }
  room = undefined
  roomEnd = roomWarning = 0
  s = null
  me = ''
  code = ''
  token = ''
  lastEpoch = -1
  attempt = 0
  view = 'menu'
  signature = ''
  overlay.innerHTML = ''
  $('reconnect').textContent = ''
  linkCode = ''
  try {sessionStorage.removeItem('kvs.join')} catch {}
  if(location.protocol!=='file:')history.replaceState({}, '', '/')
  render()
}
function enter(resume=false) {
  if (trying) return
  nick = get('nick').trim().slice(0, 18)
  if (!nick) return notify('Choose a nickname.')
  code = view === 'join' ? get('joincode').trim().toUpperCase() : ''
  if (view === 'join' && !/^[A-Z0-9]{6}$/.test(code)) return notify('Enter your six-character room code.')
  remember('kvs.nick', nick)
  closed = false
  connect(false,resume)
}
function press(i: number) {
  if (
    !s?.cue ||
    hit === s.cue.id ||
    overlay.textContent ||
    s.cue.choices.length <= i ||
    !document.querySelector('[data-hit]:enabled')
  )
    return
  if (
    clock() <
    centre(
      s,
      s.players.find((p) => p.id === me),
    ) -
      1400
  )
    return notify('Wait for the marker.')
  hit = s.cue.id
  send('hit', i)
  sound('hit')
  document.querySelectorAll<HTMLButtonElement>('[data-hit]').forEach((o) => (o.disabled = true))
}
ui.addEventListener('submit', (e) => {
  e.preventDefault()
  enter()
})
document.addEventListener('pointerdown', (e) => {
  audio()
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-hit]')
  if (b && !b.disabled) press(+b.dataset.hit!)
})
document.addEventListener('click', async (e) => {
  const b = (e.target as Element).closest('button')
  if (!b || b.disabled) return
  const d = b.dataset,
    a = d.act
  audio()
  if (d.hit != null) {
    press(+d.hit)
    return
  }
  sound('click')
  if (a==='jumpOptions') return
  if (editKeys(b)) return
  if (handleShelf(b,overlay,!s,render)) return
  if (s?.phase==='LOBBY' && a==='houseRules') {
    overlay.innerHTML=houseSheet(s,me)
    return
  }
  if(s && selectRule(b,s,me,rules=>{
    send('option',{rules})
    overlay.replaceChildren()
  }))return
  if (a==='bindings') { overlay.innerHTML=editorMarkup(); return }
  if (a==='backSettings') return backToSettings()
  if (a==='crewRoom' && s && !s.solo) {
    controls.release()
    crewPanel.open()
    return
  }
  if (crewPanel.handle(b)) return
  if (d.go) {
    if (trying) version++
    view = d.go
    render()
    return
  }
  if(a==='learn'&&!room&&!trying){
    view='learn'
    code=''
    closed=false
    await connect()
    if(!room){view='menu';render()}
    return
  }
  if ((a==='moreActivities'||a==='replayActivity')&&room&&'training' in room&&room.training!==undefined){
    const previous=me,id=room.training,skill=room.game.s.skill,style=room.game.seat('local')?.style
    leave()
    view='solo'
    closed=false
    await connect()
    if (room&&'quickActivity' in room){
      room.send('act',{type:'claim',value:previous})
      room.send('act',{type:'option',value:skill})
      if(style)room.send('act',{type:'style',value:style})
      if (a==='replayActivity'&&room.quickActivity(id))return
      overlay.innerHTML=practiceList()
    }
    return
  }
  if (room&&'quickActivity' in room&&room.game.s.phase==='LOBBY') {
    if (a==='activities'||d.activities!=null){
      overlay.innerHTML=practiceList(+(d.activities??0))
      overlay.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({preventScroll:true})
      return
    }
    if(d.try!=null){
      if(room.quickActivity(+d.try))overlay.innerHTML=''
      return
    }
  }
  if(s?.lesson&&b.dataset.lesson){
    controls.release()
    const action=b.dataset.lesson
    if(action==='done'||action==='play'){
      leave()
      if(action==='play'){view='solo';render()}
    }else if(room&&'tutorial' in room)room.send('lesson',s.lesson.page+(action==='skip'?1:action==='previous'?-1:0))
    return
  }
  if (a === 'resume')return enter(true)
  if (a === 'refresh') return browse()
  if (d.room && view === 'join') {
    ;($('joincode') as HTMLInputElement).value = d.room
    ;($('entry') as HTMLFormElement).requestSubmit()
    return
  }
  if (a === 'practice') {
    practiceStart = performance.now()
    overlay.innerHTML = `<div class="dimmer"><section class="sheet modal">${banner('Practice • unscored', 'Catch the beat')}<p>Tap or press Space when the white marker reaches the gold band.</p><div class="track"><div class="good" style="width:26.25%"></div><i id="train"></i></div>${btn('tap', 'Tap here', 'yellow wide')}<p id="feedback" role="status">Ready…</p>${btn('close', 'Done', 'flat wide')}</section></div>`
    return
  }
  if (a === 'tap') {
    const delta = ((performance.now() - practiceStart) % 4000) - 2000
    $('feedback').textContent =
      Math.abs(delta) <= 525
        ? 'Nice! You got it.'
        : delta < 0
          ? 'Early. Let it come to you.'
          : 'Late. Catch it on the next pass.'
    sound('hit')
    return
  }
  if (a === 'retry') {
    connect(true)
    return
  }
  if (a === 'abandon') {
    leave(false)
    return
  }
  if(a==='download'&&!portable){
    overlay.innerHTML=downloadSheet()
    connectDownload()
    return
  }
  if(a==='guide'){
    if(document.pointerLockElement)document.exitPointerLock()
    controls.release()
    if(room&&'setPaused' in room)room.setPaused(true)
    overlay.innerHTML=guideSheet(s,controls.me,!!$('fp')?.classList.contains('touch'))
    return
  }
  if (a === 'settings') {
    controls.release()
    if(room&&'setPaused' in room)room.setPaused(true)
    overlay.innerHTML = settings()
    return
  }
  if (d.reel && s?.phase === 'RECAP') { driveReel(d.reel); return }
  if (d.report && s?.phase === 'RECAP') {
    showReport(d.report)
    return
  }
  if (a==='souvenir' && s?.phase==='RECAP') {
    try {saveCard(s, me)}
    catch {notify('Could not save the postcard. Open the crew photo to keep it.')}
    return
  }
  if (a === 'photo') {
    const src = b.querySelector('img')!
    overlay.innerHTML = `<div class="dimmer photoView" role="dialog" aria-modal="true"><div class="photoControls">${btn('close', icon('exit') + ' Close', 'yellow')}</div></div>`
    const view=overlay.firstElementChild!
    view.setAttribute('aria-label',src.alt)
    view.prepend(src.cloneNode(false))
    const starter = new URL(src.src).origin === location.origin && new URL(src.src).pathname === '/crew/before.webp'
    if(starter || /^data:image\/(jpeg|png|webp);/.test(src.src)){
      const link=document.createElement('a')
      link.href=src.src
      link.download='Bachelor-Party-'+src.alt.replace(/[^a-z0-9]+/gi,'-')+'.'+(starter?'webp':src.src.split(';')[0].slice(11))
      link.textContent='Save photo'
      view.querySelector('.photoControls')!.prepend(link)
    }
    overlay.querySelector('button')?.focus()
    return
  }
  if (a === 'back') {
    if (linkCode) {
      linkCode = ''
      if(location.protocol!=='file:')history.replaceState({}, '', '/')
    }
    view = 'menu'
    render()
  }
  if (a === 'close') {
    if(room&&'setPaused' in room)room.setPaused(false)
    overlay.innerHTML = ''
  }
  if (a === 'leave') {
    leave()
    return
  }
  if (a === 'copy') {
    const url = new URL(
      ['localhost', '127.0.0.1'].includes(location.hostname) && publicUrl ? publicUrl : location.origin,
    )
    if (['localhost', '127.0.0.1'].includes(url.hostname) && lan) url.hostname = lan
    url.search = '?room=' + code
    try {
      await navigator.clipboard.writeText(url.href)
      notify('Invite link copied!')
    } catch {
      overlay.innerHTML = `<div class="dimmer"><section class="sheet modal"><label>Share this link<input id="link" readonly value="${esc(url.href)}"></label>${btn('close', 'Done', 'yellow')}</section></div>`
      ;($('link') as HTMLInputElement).select()
    }
  }
  if (s?.phase==='WORLD' && !controls.active()) {
    if (d.watch) {
      controls.gallery.cycle(s,controls.me,Number(d.watch))
      controls.display()
      return
    }
    if (d.cheer) {send('cheer',d.cheer);return}
  }
  if (d.pose!=null && s?.phase==='WEDDING') return send('photoPose', Number(d.pose))
  if (d.standin) send('standin', d.standin)
  if (d.claim) send('claim', d.claim)
  if (a === 'style' && stage && s?.phase === 'LOBBY') return openStylist(stage, send, notify)
  if(d.night)send('option',{night:Number(d.night)})
  if (a === 'quick') send('option', a)
  if (a && ['ready', 'start', 'rematch', 'skip', 'fast'].includes(a)) send(a)
  if (a === 'random') send('setup', 'random')
  if (a === 'setup') {
    const pool = Array.from(document.querySelectorAll<HTMLInputElement>('[data-power-pick]:checked')).map(
      (v) => +v.dataset.powerPick!,
    )
    if (pool.length !== 2) return notify('Choose exactly two power-ups.')
    send('setup', { scene: +get('scene'), season: +get('season'), pool })
  }
  if (d.ballot != null) {
    pick = +d.ballot
    render()
  }
  if (a === 'lock' && pick != null) send('vote', [pick])
  if (d.wear != null) send('draft', +d.wear)
  if (d.snack != null) send('treat', +d.snack)
  if (d.use != null) send('power', +d.use)
  if (a === 'bonus') send('call', 'bonus')
  if (a === 'call' && s?.phase === 'RESULTS')
    overlay.innerHTML = `<div class="dimmer"><section class="sheet modal"><h2>Groom’s Call</h2>${treats.map((x, i) => `<button data-call="${i}">${x}</button>`).join('')}${btn('close', 'Cancel')}</section></div>`
  if (d.call != null) {
    send('call', +d.call)
    overlay.innerHTML = ''
  }
})
document.addEventListener('input', e=>{
  const el=e.target as HTMLInputElement, k=el.dataset.setting
  if(k==='music'||k==='ambience'||k==='effects'||k==='voices'){
    prefs[k]=Number(el.value)
    const meter=el.closest('.slider')?.querySelector('output')
    if(meter) meter.value=el.value+'%'
    refreshVolume()
  }
})
document.addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement
  if (el.id === 'skill') send('option', +el.value)
  const k = el.dataset.setting
  if (!k) return
  Object.assign(prefs, {
    [k]: el.type === 'checkbox' ? el.checked : +el.value,
  })
  refreshVolume()
  remember('kvs.settings', JSON.stringify(prefs))
  applyReadability()
  if (stage) {
    stage.highlights = prefs.highlights
    if (!stage.highlights) clearReel()
    stage.low = prefs.low
    stage.reduced = prefs.motion
    stage.resize()
  }
})
window.addEventListener('keydown', (e) => {
  const escapeSheet = e.key === 'Escape' && overlay.querySelector('.settings')
  if (e.repeat || (!escapeSheet && /INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName))) return
  if (e.code === 'Space' && $('train')) {
    e.preventDefault()
    document.querySelector<HTMLButtonElement>('[data-act=tap]')?.click()
    return
  }
  if(e.key==='Escape'&&overlay.querySelector('.soloReport')){
    overlay.querySelector<HTMLButtonElement>('[data-act=moreActivities]')?.click()
    return
  }
  if (e.key === 'Escape') {
    if (document.pointerLockElement) document.exitPointerLock()
    if(room&&'setPaused' in room)room.setPaused(false)
    overlay.innerHTML = ''
    return
  }
  if(s?.phase==='WEDDING' && !overlay.textContent && /^[123]$/.test(e.key) && !e.repeat && $('shutter')){
    e.preventDefault()
    const pose=$('pose-'+(Number(e.key)-1))
    pose?.focus({preventScroll:true})
    pose?.click()
    return
  }
  if (!s?.cue || overlay.textContent) return
  let i = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].indexOf(e.key)
  if (e.code === 'Space' && s.cue.choices.length === 1) i = 0
  if (/^[1-4]$/.test(e.key)) i = +e.key - 1
  if (i >= 0) {
    audio()
    e.preventDefault()
    press(i)
  }
})
let pinged = 0
function timing() {
  requestAnimationFrame(timing)
  listen(s, s?.phase === 'WORLD' && s.world ? controls.gallery.subject(s,controls.me) : controls.me, s ? clock() : 0)
  if ($('train')) $('train').style.left = ((performance.now() - practiceStart) % 4000) / 40 + '%'
  if (!s) return
  const check=s.phase==='WORLD' && controlRing(s.world,controls.me)
  if(check)tickCheck(check,clock())
  if (s.phase==='WEDDING' && $('shutter')) {
    const left=Math.max(0, Math.ceil((photoAt(s)-clock())/1000))
    if ($('shutter').textContent!==String(left)) $('shutter').textContent = String(left)
  }
  if ($('timer')) {
    const seconds = String(countdown())
    if ($('timer').textContent !== seconds) $('timer').textContent = seconds
    if (s.phase === 'VOTE' || s.phase === 'DRAFT') tickDecision(s, clock())
  }
  if (s.cue && $('pointer')) {
    const d =
      centre(
        s,
        s.players.find((p) => p.id === me),
      ) - clock()
    $('pointer').style.left =
      Math.max(0, Math.min(100, 50 - d / (s.full && s.event === 0 && s.phase === 'EVENT' ? 120 : 40))) + '%'
    $('beat').textContent =
      hit === s.cue.id
        ? 'LOCKED'
        : beatHint(
            s,
            s.players.find((p) => p.id === me),
            d,
          )
    if (d < 50 && s.cue.id !== pinged) {
      pinged = s.cue.id
      sound(s.phase === 'REVEAL' ? 'banner' : 'hit')
    }
  }
}
if (stage) requestAnimationFrame(timing)
function lastSeat(){
  try {
    const seat=JSON.parse(sessionStorage.getItem('kvs.join') || 'null')
    if (seat && /^[A-Z0-9]{6}$/.test(seat.code) && /^[a-f0-9]{48}$/.test(seat.token) &&
        typeof seat.nick==='string') return seat
  } catch {}
}
const again = lastSeat()
if (stage && !portable && again && (!linkCode || again.code === linkCode)) {
  code = again.code
  token = again.token
  nick = again.nick
  connect(true)
} else if (!portable&&linkCode) view = 'join'
render()
if (import.meta.env.DEV && stage) import('./dev').then((m) => m.debug(stage))

addEventListener('change', (e) => {
  const el = e.target as HTMLSelectElement
  if (el.id === 'paintSize') send('option',{paint:+el.value})
  if (el.id === 'quickride') send('option', { ride: +el.value })
})
