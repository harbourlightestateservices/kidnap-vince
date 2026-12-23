import {prizeTip,replaces} from '../shared/gear'
import { kitIcon } from './propIcon'
import { cfg, colors, costumes, costumeIcons, names, rides, wear, type RoomState } from '../shared/data'
import { rideLabel,capacity } from '../shared/fleet'
import { normalVisibility, visibilityMax, kits, outfitStats, vehicleStats } from '../shared/loadout'
import { prizeArt } from './prizeArt'
import './ballot.css'

// Local line art keeps the ballot legible on devices with older emoji fonts.
function rideIcon(id: number) {
  const shapes = [
    'M3 23V8H27L35 16H42V23H3ZM26 8V16H35M19 8V23',
    'M3 23V15H19V8H29L35 15H42V23H3ZM19 15H35M24 8V15',
    'M6 20L10 15H18L23 22H28L34 11H30M34 11L36 21M7 14H16M33 9H38',
    'M3 23V17L10 15L16 9H28L34 15L42 18V23H3ZM10 15H34M22 9V15',
    'M3 23V6H38L42 16V23H3ZM3 16H42M11 6V16M20 6V16M29 6V16M36 6V16',
    'M1 23V17L7 15L12 10H31L36 15L44 17V23H1ZM7 15H36M18 10V15M25 10V15',
    'M5 23V18H29L34 14H40V23H5ZM8 5H34M10 5V18M31 5L34 14M16 13H22V18',
    'M10 23L15 13L22 23L27 13L35 23M10 23H22L33 13H15M35 23L32 9H36M12 10H17M24 10H28',
    'M4 23V17H40V23H4ZM8 17V8H36V17M4 8L12 4H32L40 8ZM14 12V17M22 12V17M30 12V17',
    'M3 23V10H28L34 16H42V23H3ZM28 10V16H34M6 13H23V18H6ZM13 6A4 4 0 1 1 21 6Z',
  ]
  return `<svg class="rideArt" aria-hidden="true" viewBox="0 0 46 30" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="${shapes[id]}"/><circle cx="10" cy="23" r="4" fill="var(--sea)"/><circle cx="35" cy="23" r="4" fill="var(--sea)"/></svg>`
}

export function decisionClock(label: string, heading: string, seconds: number) {
  return `<div class="decisionHeading">
    <div><div class="eyebrow">${label}</div><h2 role="status">${heading}</h2></div>
    <div role="timer" class="decisionTime"><span id="timer">${seconds}</span>s</div>
  </div><div class="countTrack" aria-hidden="true"><i id="countFill"></i></div>`
}

export function tickDecision(s: RoomState, now: number) {
  const bar = document.getElementById('countFill')
  if (!bar) return
  const left = Math.max(0, s.end - now)
  const fraction = Math.min(1, left / Math.max(s.end - s.start, 1))
  bar.style.transform = `scaleX(${fraction})`
  bar.closest('.sheet')?.classList.toggle('urgent', left <= (s.phase === 'DRAFT' ? 2000 : 5000) && !s.reveal)
}

const label = (round: number, id: number) =>
  round === 0 ? rideLabel(id) : round === 1 ? costumes[id] : kits[id].name
const art = (round: number, id: number) =>
  round === 0 ? rideIcon(id) : round === 1 ? costumeIcons[id] : kitIcon(id)
const signed = (amount: number, benefit = false) =>
  `<b class="${!amount ? '' : amount > 0 === benefit ? 'quiet' : 'loud'}">${amount > 0 ? '+' + amount : amount}</b>`
function risk(stats: { sus: number; visibility: number; delay: number }) {
  return `<span class="risk"><span>Start Sus ${signed(stats.sus)}</span><span>Visibility ${signed(stats.visibility)}</span><span>Drink bonus ${signed(stats.delay, true)}%</span></span>`
}
function performanceStats(id: number) {
  const { speed, turn, grip, brake } = vehicleStats[id]
  return `${Math.round(speed * 3.6)} km/h · ${capacity[id]} seat${capacity[id]===1?'':'s'} · Turn ${Math.round((turn * 180) / Math.PI)}°/s<span class="roadTest">Stops in ${(speed*speed/(2*brake)).toFixed(1)} m · ${grip>10?'High grip':grip>8.3?'Balanced grip':'Loose tail'}</span>`
}
export function quickRide(id: number) {
  return `<div class="quickStats">${rideIcon(id)}<span>${performanceStats(id)}</span>${risk(vehicleStats[id])}</div>`
}
function choice(round: number, id: number) {
  const detail =
    round === 0
      ? performanceStats(id)
      : round === 1
        ? `<b>${outfitStats[id].ability}</b> · ${outfitStats[id].detail}`
        : kits[id].detail
  return `<span class="choiceTitle"><span class="choiceArt" aria-hidden="true">${art(round, id)}</span>${label(round, id)}</span>
  <span class="choiceDetail">${detail}</span>
  ${round === 2 ? '' : risk((round === 0 ? vehicleStats : outfitStats)[id])}`
}
const polls = ['Ride', 'Outfit', 'Supply kit']
function results(s: RoomState, me: string, seconds: number) {
  const { round, picks, winner } = s.reveal!
  const votes = Object.entries(picks)
  const agreed = votes.filter(([, id]) => id === winner).length
  const tied = votes.some(
    ([, id]) => id !== winner && id >= 0 && votes.filter(([, other]) => other === id).length === agreed,
  )
  const verdict = !agreed
    ? 'Random pick'
    : tied
      ? 'Tie-break'
      : agreed <= votes.length / 2
        ? 'Most votes'
        : agreed === votes.length
          ? 'Unanimous'
          : 'Majority'
  return `<section class="sheet poll decisions tally">
    ${decisionClock(`${polls[round]} results · ${verdict}`, label(round, winner), seconds)}
    <div class="tallyBody">
      <div class="winningChoice">${choice(round, winner)}</div>
      <div class="voters">${
        votes
          .map(
            ([name, id]) => `<div class="voter ${winner === id ? 'agreed' : ''}">
        <b><i style="background:${colors[names.indexOf(name)]}"></i>${name}${name === me ? ' (you)' : ''}</b>
        <span>${id < 0 ? 'Skipped' : label(round, id)}</span>
      </div>`,
          )
          .join('') || '<p>No crew votes. A random pick for the groom!</p>'
      }</div>
    </div>
    <div class="eyebrow">${round < 2 ? `Next · ${polls[round + 1]} vote` : 'Final poll · Get ready!'}</div>
  </section>`
}

export function ballot(s: RoomState, me: string, picked: number | undefined, seconds: number) {
  if (s.reveal) return results(s, me, seconds)
  const r = s.round
  const watching = !me || me === 'Vince'
  const locked = watching || s.locked.includes(me) || s.votesDone
  const voters = s.players.filter((p) => p.id !== 'Vince' && p.nick).length
  const help = [
    'Stops are from top speed. More grip means less slide. Drink bonus slows Group Sus while riding.',
    'Outfit stats apply all night. Use your ability once from the Pack.',
    'One kit for everyone. Each player gets one use from the Pack, separate from pocket loot.',
  ][r]
  const footer = s.votesDone
    ? 'Waiting for Vince'
    : watching
      ? 'Watching the crew vote'
      : locked
        ? 'Vote locked'
        : 'Lock vote'
  return `<section class="sheet poll ballot decisions">
    ${decisionClock(`Crew poll · ${r + 1} / 3`, ['Pick your ride', 'Dress the crew', 'Choose a supply kit'][r], seconds)}
    <p>${help}</p>
    <div class="gallery pollGrid" data-poll="${r}">
      ${[rides, costumes, kits][r].map((_, id) => `<button id="poll-${r}-${id}" data-ballot="${id}" class="tile ${picked === id ? 'selected' : ''}" aria-pressed="${picked === id}" ${locked ? 'disabled' : ''}>${choice(r, id)}</button>`).join('')}
    </div>
    <div class="space decisionFooter">
      <div><small>${s.locked.length} / ${voters} locked in</small>${picked != null ? `<b>${label(r, picked)}</b>` : ''}</div>
      ${locked ? `<strong role="status">${footer}</strong>` : `<button data-act="lock" class="yellow" ${picked == null ? 'disabled' : ''}>${footer}</button>`}
    </div>
  </section>`
}

export function draft(
  s: RoomState,
  me: string,
  seconds: number,
  portraits: Record<string, string>,
  settings: string,
) {
  const index = s.order.indexOf(s.turn)
  const mine = s.turn === me
  const mineIndex = s.players.findIndex((p) => p.id === me)
  const current = normalVisibility(s, mineIndex)
  const extra = (id: number) =>
    mineIndex < 0 ? wear[id].rating : normalVisibility(s, mineIndex, id) - current
  const loot = (id:number) => {
    const delta=extra(id)
    const label=delta>0?'+'+delta:delta<0?'−'+Math.abs(delta):'±0'
    if(!s.world?.city)return '<small>Visibility '+label+'</small>'
    const swap=mineIndex<0?undefined:replaces(s.players[mineIndex].gear,id)
    return '<small class="'+(delta<=0?'subtle':'')+'">Visibility '+label+'</small>'+
      '<span class="tipBadge">+$'+prizeTip(id)+'</span>'+
      (swap===undefined?'':'<span class="swapBadge" title="Replaces '+wear[swap].name+'">↻ '+wear[id].slot+'</span>')
  }
  const message = mine ? 'Your pick!' : `${s.turn} is choosing`
  const next = s.order[index + 1] === me ? 'You’re next! ' : ''
  const last = s.order[index - 1]
  const recent = s.draftPicks?.[last]
  const summary =
    recent == null
      ? s.world?.city?'Louder prizes pay more. ↻ swaps what you’re wearing.':'Visibility raises detection and bedroom noise.'
      : s.draftTimeouts?.includes(last)
        ? `Time up · ${last === me ? 'You' : last} got ${wear[recent].name}`
        : `${last} picked ${wear[recent].name}`
  return `<section class="sheet draft decisions ${mine ? 'myPick' : ''}">
    ${decisionClock(`Bag of Shame · Pick ${index + 1} / ${s.order.length}`, message, seconds)}
    <div class="draftNote"><b>${next}${cfg.draft / 1000}s per pick · Random at zero</b><span>${me ? `Visibility ${current}/${visibilityMax}${s.world?.city?' · $'+s.players[mineIndex]?.cash:''}` : 'Spectating'}</span></div>
    <ol class="pickOrder" aria-label="Pick order">${s.order
      .map((name, n) => {
        const taken = s.draftPicks?.[name]
        const completed = s.draftTimeouts?.includes(name) ? 'Auto' : 'Picked'
        const progress =
          n === index ? 'Picking' : n < index ? completed : n === index + 1 ? 'Next' : 'No. ' + (n + 1)
        return `<li class="${n === index ? 'picking' : ''}" ${n === index ? 'aria-current="step"' : ''}>
        <span class="face" style="background:${colors[names.indexOf(name)]}">${taken != null ? prizeArt(taken) : portraits[name] ? `<img alt="" src="${portraits[name]}">` : ''}</span>
        <b>${name === me ? 'You' : name}</b><small>${progress}</small>
      </li>`
      })
      .join('')}</ol>
    <div class="gallery prizeGrid">${s.hand
      .map(
        (id) => `<button class="tile" data-wear="${id}" ${mine ? '' : 'disabled'}>
      <span class="gearPreview">${prizeArt(id)}</span><b>${id === 9 ? `<span class="sashText">${wear[id].name}</span><span class="sashShort">Party sash</span>` : wear[id].name}</b>
      ${loot(id)}
    </button>`,
      )
      .join('')}</div>
    <div class="draftFoot"><span>${summary}</span>${settings}</div>
  </section>`
}
