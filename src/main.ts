import { controlRing } from '../shared/struggle'
import { tickCheck } from './struggle'
import { rideLabel } from '../shared/fleet'
import { Controls } from './drive'
import '@fontsource/barlow-condensed/latin-900.css'
import '@fontsource/barlow-condensed/latin-900-italic.css'
import '@fontsource/nunito-sans/latin-700.css'
import '@fontsource/nunito-sans/latin-900.css'
import './style.css'
import { ballot, decisionClock, draft, quickRide, tickDecision } from './ballot'
import { preparePrizes } from './prizeArt'
import { Client, type Room } from '@colyseus/sdk'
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
import { audio, prefs, sound } from './audio'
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
let room: Room | undefined,
  s: RoomState | null = null,
  me = '',
  code = '',
  token = '',
  lan = '',
  publicUrl = '',
  time0 = 0,
  stamp = 0,
  speed = 1,
  rtt = 0,
  view = 'menu',
  nick = localStorage.getItem('kvs.nick') || '',
  pick: number | undefined,
  errTimer: number,
  trying = false,
  closed = false,
  signature = '',
  lastEpoch = -1,
  hit = 0,
  skipAuto = false,
  version = 0
const clock = () => time0 + (performance.now() - stamp) * speed
const countdown = () => (s ? Math.max(0, Math.ceil((s.end - clock()) / 1000)) : 0)
let linkCode =
  new URLSearchParams(location.search)
    .get('room')
    ?.toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6) || ''
const svg: Record<string, string> = {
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
const controls = new Controls(send, clock, portraits)
let stage!: Stage
try {
  stage = new Stage($('world') as HTMLCanvasElement, () => render())
  stage.low = prefs.low
  stage.reduced = prefs.motion
  stage.resize()
  stage.time = clock
  stage.controls = controls
} catch (e) {
  console.error(e)
  $('reconnect').textContent = '3D unavailable. Enable WebGL 2 or try another browser.'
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
 <p>Catch Vince, survive five events and dodge SWAT on the way to the wedding.</p>
 <div class="actions">${[
   ['host', 'Host game'],
   ['join', 'Join game'],
   ['solo', 'Play solo'],
 ]
   .map(
     ([a, t]) =>
       `<button class="action ${a}" data-go="${a}">${icon(a)}<span>${t}${a === 'solo' ? '' : '<small>' + (a === 'host' ? 'Private or public' : 'Browse or use a code') + '</small>'}</span>${icon('next')}</button>`,
   )
   .join('')}
 <div class="footer">${btn('settings', icon('settings') + ' Settings', 'flat')}<small>1–6 PLAYERS</small></div></div></section>
 <div class="postmark"><b>STAG DAY</b><span>${icon('anchor')} 08:00 AM</span></div>
 <div class="load" id="load">${stage?.ready ? '' : 'Getting the crew together…'}</div>`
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
            `<button class="roomRow" data-room="${esc(g.code)}"><span><b>${esc(g.host)}</b><small>${g.online}/6 · ${g.playing ? 'In game' : g.open ? g.open + (g.open === 1 ? ' seat open' : ' seats open') : 'Full'}</small></span><strong>${g.open ? 'Join' : 'Watch'} ${icon('next')}</strong></button>`,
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
  const rooms = `<div class="directory"><div class="space"><h3>Public games</h3>${btn('refresh', 'Refresh', 'flat')}</div><div id="rooms" aria-live="polite"><p>Finding games…</p></div></div>`
  return `<section class="sheet entry ${join ? 'find' : ''}">${btn('back', icon('back') + ' Back', 'flat')}${banner(join && linkCode ? 'Crew invitation' : view === 'solo' ? 'One player' : 'Online multiplayer', view === 'solo' ? 'Play solo' : host ? 'Host a game' : 'Join a game')}
 <form id="entry"><label>Nickname<input id="nick" maxlength="18" required autocomplete="nickname" placeholder="Your nickname" value="${esc(nick)}"></label>
 ${host ? modes : ''}
 ${join ? `<label>Room code<input id="joincode" minlength="6" maxlength="6" required autocomplete="off" placeholder="ABC123" value="${esc(linkCode)}"></label>` : ''}
 ${btn('enter', trying ? 'Connecting…' : (join ? 'Join with code ' : 'Meet the crew ') + icon('next'), 'yellow wide', trying)}</form>
 ${join ? rooms : '<p>' + (host ? 'No account needed. Empty seats go to NPCs.' : 'Pick any friend. The other five play as NPCs.') + '</p>'}</section>`
}
let practiceStart = 0
function settings() {
  return `<div class="dimmer"><section class="sheet modal settings">${banner('Make it yours', 'Settings')}<div class="preferences">
${(['music', 'effects', 'voices'] as const).map((k) => `<label class="row">${k}<input type="range" data-setting="${k}" value="${prefs[k]}" min="0" max="100"></label>`).join('')}
${(['low', 'motion'] as const).map((k) => `<label class="row">${k === 'low' ? 'Reduced graphics' : 'Reduced motion'}<input type="checkbox" data-setting="${k}" ${prefs[k] ? 'checked' : ''}></label>`).join('')}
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
<a class="sourceLink" href="https://github.com/harbourlightestateservices/kidnap-vince" target="_blank" rel="noopener noreferrer">View source on GitHub ↗</a>
</div><div class="row">${s ? btn('leave', 'Leave room', 'flat wide') : ''}${btn('close', 'Done', 'yellow wide')}</div></section></div>`
}
function lobby(a: RoomState) {
  const mine = a.players.find((p) => p.id === me),
    host = a.host === me,
    online = a.players.filter((p) => p.online),
    ready = online.every((p) => p.ready)
  return `<section class="sheet lobby"><div class="space"><div><small>${a.solo ? 'SOLO RUN' : a.listed ? 'PUBLIC ROOM' : 'PRIVATE ROOM'}${roomEnd ? ' · <span data-room-time>' + roomTime() + '</span>' : ''}</small><h2 id="roomcode">${code}</h2></div>${a.solo ? '' : btn('copy', icon('copy') + ' Invite', 'blue')}${btn('settings', icon('settings') + '<span class="sr">Settings</span>', 'square')}</div>
 <div class="space"><h3>Choose your character</h3><small>${online.length} / 6</small></div>
 <div class="crew">${a.players
   .map(
     (
       p,
       i,
     ) => `<button data-claim="${p.id}" class="card ${me === p.id ? 'selected' : ''}" style="--t:${colors[i]}" ${p.nick && p.id !== me ? 'disabled' : ''}>
 <div class="picture">${profile(p.id)}</div><b>${tag(p.id)}</b><small>${p.nick ? (p.ready ? '✓ ' : p.online ? '● ' : '○ ') + (p.id === me ? 'You' : esc(p.nick)) : 'Open · NPC'}</small></button>`,
   )
   .join('')}</div>
 <div class="options"><label>NPC skill<select id="skill" ${host ? '' : 'disabled'}>${hostOptions.map((v, i) => `<option ${a.skill === i ? 'selected' : ''} value="${i}">${v}</option>`).join('')}</select></label>
 <label>${btn('quick', 'Quick start ' + (a.quick ? '✓' : '○'), a.quick ? 'blue' : '', !host)}</label>
 ${a.quick ? `<label>Ride<select id="quickride" ${host ? '' : 'disabled'}>${rides.map((v, i) => `<option value="${i}" ${a.ride === i ? 'selected' : ''}>${rideLabel(i)}</option>`).join('')}</select></label>` : '<small>5 events · 4 food stops</small>'}</div>
 ${a.quick ? quickRide(a.ride) : ''}
 <div class="row">${btn('ready', mine?.ready ? '✓ Ready' : 'Ready up', mine?.ready ? 'blue' : 'yellow', !mine)}
 ${host ? btn('start', 'Start game ' + icon('next'), 'yellow', !ready) : '<small>Waiting for host</small>'}</div>
 <small>${a.quick ? 'Skip the polls with a random outfit and kit. All five events stay in.' : 'Vote for a ride, outfit and supply kit.'}</small></section>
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
  if (ph === 'RECAP')
    return `<section class="sheet recap">${banner('Stag day • final results', a.group ? 'Party passed!' : 'The morning report')}
 <div class="photos"><div><small>Before</small>${photos.before ? '<button class="photoButton" data-act="photo" aria-label="Enlarge crew photo"><img class="snapshot" alt="The crew at the harbour" src="' + photos.before + '"></button>' : names.map(profile).join('')}</div><div><small>${a.group ? 'Wedding photo' : 'Made it'}</small>${
   a.group && photos.after
     ? '<button class="photoButton" data-act="photo" aria-label="Enlarge wedding photo"><img class="snapshot" alt="Wedding group" src="' +
       photos.after +
       '"></button>'
     : a.players
         .filter((p) => p.passed)
         .map((p) => profile(p.id))
         .join('') || '—'
 }</div></div>
 ${a.players.map((p) => `<div class="score"><b>${tag(p.id)}</b><span>${p.passed ? '✓ Mission passed' : p.sentHome ? p.caught : 'Caught • ' + p.caught}</span><strong>${p.total}</strong></div>`).join('')}
 ${a.awards.map((v) => `<p>★ ${v}</p>`).join('')}
 <div class="row">${btn('leave', 'Main menu')}${a.host === me ? btn('rematch', 'Rematch', 'yellow') : '<small>Waiting for host</small>'}</div></section>`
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
  } else if (ph === 'MORNING') {
    middle = '<div class="stamp pass">' + (p?.passed ? 'MISSION PASSED' : 'Morning after') + '</div>'
    caption = '⏰ 7:00 AM. Somehow still dressed.'
  } else if (ph === 'WEDDING') {
    middle = '<div class="stamp pass">PARTY PASSED</div>'
    caption = 'Vince got married. The dress code barely survived.'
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
  if (ph === 'MORNING' && elapsed < 0.85) middle += '<div class="fade"></div>'
  if (['INTRO', 'REVEAL', 'WEDDING', 'MORNING'].includes(ph) && !c && !p?.caught)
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
  if (stage) {
    stage.s = s
    stage.me = me
    stage.panel = view
    stage.focus = me || 'Vince'
  }
  const page = s?.phase || view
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
  if (s?.phase === 'WORLD') {
    if (stage && s.world?.step === 'places') preparePrizes(stage.gl, s.hand)
    return
  }
  const scroll = ui.querySelector('.gallery, .crew')?.scrollTop,
    focus = (document.activeElement as HTMLElement)?.id
  if (view === 'menu' && !s) ui.innerHTML = home()
  else if (!s) {
    if (!$('entry') || ui.dataset.entry !== view) {
      ui.innerHTML = entry()
      ui.dataset.entry = view
      if (view === 'join') browse()
    }
  } else ui.innerHTML = s.phase === 'LOBBY' ? lobby(s) : s.phase === 'VOTE' ? vote(s) : body(s)
  const list = ui.querySelector('.gallery, .crew')
  if (scroll && list) list.scrollTop = scroll
  if (groomState && $('scene')) {
    ;($('scene') as HTMLSelectElement).value = groomState.scene
    ;($('season') as HTMLSelectElement).value = groomState.season
    document
      .querySelectorAll<HTMLInputElement>('[data-power-pick]')
      .forEach((el) => (el.checked = groomState!.pool.includes(el.dataset.powerPick!)))
  }
  if (focus && $(focus)) $(focus).focus({ preventScroll: true })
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
function roomTime() {
  const mins = Math.ceil((roomEnd - Date.now()) / 60000)
  return mins <= 0 ? 'Closing' : mins + ' min left'
}
function updateRoomTime() {
  if (!s || !roomEnd) return
  for (const label of document.querySelectorAll('[data-room-time]')) label.textContent = roomTime()
  const remaining = roomEnd - Date.now()
  const minutes = remaining <= 60000 ? 1 : remaining <= 300000 ? 5 : 0
  if (minutes && minutes !== roomWarning) {
    roomWarning = minutes
    notify(minutes === 1 ? 'Room closes in under a minute.' : 'Room closes in 5 minutes.')
  }
}
async function roomServer(roomCode: string) {
  if (import.meta.env.VITE_ROOM_SERVICE !== 'vercel') return { origin: location.origin, remainingMs: 0 }
  const response = await fetch('/api/session' + (roomCode ? '?code=' + encodeURIComponent(roomCode) : ''), {
    method: 'POST',
    cache: 'no-store',
    signal: AbortSignal.timeout(48000),
  })
  if (response.status === 404)
    throw new RoomClosed('That room has closed. Start a new game or check the code.')
  if (!response.ok) throw new SessionError('The room server is unavailable. Please try again shortly.')
  const { endpoint, remainingMs } = await response.json()
  const target = new URL(endpoint)
  if (target.protocol !== 'https:') throw new SessionError('Could not connect to the room server.')
  return { origin: target.origin, remainingMs }
}
async function connect(retry = false) {
  if (trying || (closed && retry)) return
  const mine = ++version
  trying = true
  try {
    const enterButton = ui.querySelector<HTMLButtonElement>('[data-act=enter]')
    if (enterButton) {
      enterButton.disabled = true
      enterButton.textContent = code ? 'Finding room…' : 'Starting game…'
    }
    const { origin, remainingMs } = await roomServer(code)
    if (mine !== version) return
    const api = new Client(origin)
    const seed = import.meta.env.DEV
      ? Number(new URLSearchParams(location.search).get('seed')) || undefined
      : undefined
    const scenario = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('scenario')) : 0
    const opt = {
      nick,
      token,
      seed,
      scenario,
      solo: view === 'solo',
      listed: view === 'host' && ($('listed') as HTMLInputElement | null)?.checked === true,
    }
    const r = code ? await api.joinById(code, opt) : await api.create('crew', opt)
    if (mine !== version) {
      r.leave()
      return
    }
    room = r
    roomEnd = remainingMs ? Date.now() + remainingMs : 0
    r.reconnection.enabled = false
    code = r.roomId
    r.onMessage('welcome', (m: any) => {
      token = m.token
      lan = m.lan
      publicUrl = m.publicUrl || ''
      sessionStorage.setItem('kvs.join', JSON.stringify({ code, token, nick }))
    })
    r.onMessage('pong', (m: any) => {
      rtt = Math.min(350, performance.now() - m.echo)
    })
    r.onMessage('state', (m: { me: string; now: number; s: RoomState; speed: number }) => {
      if (mine !== version) return
      s = m.s
      me = m.me
      time0 = m.now + rtt * 0.5 * m.speed
      stamp = performance.now()
      speed = m.speed
      attempt = 0
      $('reconnect').textContent = ''
      if (s.epoch !== lastEpoch) {
        if (overlay.querySelector('[data-call]')) overlay.innerHTML = ''
        if (s.phase === 'LOBBY') {
          groomState = undefined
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
      const k =
        JSON.stringify(s, (k, v) => (k === 'turn' && typeof v === 'number' ? 0 : v)) +
        String(s.players.find((p) => p.id === me)?.turn) +
        me +
        (s.phase === 'REVEAL'
          ? [4000, 7000, 11000, 12900, 14000, 18000].filter((v) => elapsed > v).length
          : s.phase === 'MORNING'
            ? +(elapsed > 850)
            : 0)
      if (k !== signature) {
        signature = k
        render()
      }
    })
    clearInterval(interval)
    interval = window.setInterval(() => {
      r.send('ping', performance.now())
      updateRoomTime()
    }, 2600)
    r.onLeave((status: number) => {
      if (mine !== version || closed) return
      clearInterval(interval)
      if (status === 4001) {
        leave(false)
        notify('Seat opened in a different tab.')
        return
      }
      reconnect()
    })
  } catch (e) {
    if (mine !== version) return
    console.warn(e)
    if (retry && e instanceof RoomClosed) {
      leave(false)
      notify('Room closed. Start a new game to play again.')
    } else if (retry) reconnect()
    else {
      notify(
        e instanceof SessionError ? e.message : 'Could not enter the room. Check the code and connection.',
      )
      code = ''
      room = undefined
    }
  } finally {
    trying = false
    const button = ui.querySelector<HTMLButtonElement>('[data-act=enter]')
    if (button) {
      button.disabled = false
      button.textContent = view === 'join' ? 'Join with code' : 'Meet the crew'
    }
  }
}
function reconnect() {
  if (closed) return
  attempt++
  $('reconnect').innerHTML =
    'Reconnecting • your seat is saved ' + btn('retry', 'Retry') + btn('abandon', 'Leave')
  const request = version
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
  version++
  closed = true
  clearInterval(interval)
  if (exit && room) {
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
  sessionStorage.removeItem('kvs.join')
  history.replaceState({}, '', '/')
  render()
}
function enter() {
  if (trying) return
  nick = get('nick').trim().slice(0, 18)
  if (!nick) return notify('Choose a nickname.')
  code = view === 'join' ? get('joincode').trim().toUpperCase() : ''
  if (view === 'join' && !/^[A-Z0-9]{6}$/.test(code)) return notify('Enter your six-character room code.')
  localStorage.setItem('kvs.nick', nick)
  closed = false
  connect()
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
  if (d.go) {
    if (trying) version++
    view = d.go
    render()
    return
  }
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
  if (a === 'settings') {
    controls.release()
    overlay.innerHTML = settings()
    return
  }
  if (a === 'photo') {
    const src = b.querySelector('img')!
    overlay.innerHTML = `<div class="dimmer photoView" role="dialog" aria-modal="true" aria-label="${src.alt}"><img alt="${src.alt}" src="${src.src}">${btn('close', icon('exit') + ' Close', 'yellow')}</div>`
    overlay.querySelector('button')?.focus()
    return
  }
  if (a === 'back') {
    if (linkCode) {
      linkCode = ''
      history.replaceState({}, '', '/')
    }
    view = 'menu'
    render()
  }
  if (a === 'close') {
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
  if (d.standin) send('standin', d.standin)
  if (d.claim) send('claim', d.claim)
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
document.addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement
  if (el.id === 'skill') send('option', +el.value)
  const k = el.dataset.setting
  if (!k) return
  Object.assign(prefs, {
    [k]: el.type === 'checkbox' ? el.checked : +el.value,
  })
  localStorage.setItem('kvs.settings', JSON.stringify(prefs))
  if (stage) {
    stage.low = prefs.low
    stage.reduced = prefs.motion
    stage.resize()
  }
})
window.addEventListener('keydown', (e) => {
  if (e.repeat || /INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName)) return
  if (e.code === 'Space' && $('train')) {
    e.preventDefault()
    document.querySelector<HTMLButtonElement>('[data-act=tap]')?.click()
    return
  }
  if (e.key === 'Escape') {
    if (document.pointerLockElement) document.exitPointerLock()
    overlay.innerHTML = ''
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
  if ($('train')) $('train').style.left = ((performance.now() - practiceStart) % 4000) / 40 + '%'
  if (!s) return
  const check=s.phase==='WORLD' && controlRing(s.world,controls.me)
  if(check)tickCheck(check,clock())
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
requestAnimationFrame(timing)
const again = JSON.parse(sessionStorage.getItem('kvs.join') || 'null')
if (again && (!linkCode || again.code === linkCode)) {
  code = again.code
  token = again.token
  nick = again.nick
  connect(true)
} else if (linkCode) view = 'join'
render()
if (import.meta.env.DEV && stage) import('./dev').then((m) => m.debug(stage))

addEventListener('change', (e) => {
  const el = e.target as HTMLSelectElement
  if (el.id === 'quickride') send('option', { ride: +el.value })
})
