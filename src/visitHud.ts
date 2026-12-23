import {keys as gameKeys} from './bindings'
import { earnsGold, goalText, optionalRound, rewardsFor } from '../shared/activity-perks'
import { names } from '../shared/data'
import {
  restrooms,
  airport,
  bank,
  forest,
  hospital,
  market,
  peak,
  place,
  taxi,
} from '../shared/city'
import {
  reliefTime,
  autoFlush,
  attendant,
  deskLabels,
  desks,
  hasRound,
  sessionFor,
  visiting,
  type Visit,
} from '../shared/visits'
import {
  cabFare,
  canSearch,
  canWire,
  care,
  counterThanks,
  destinationFor,
  errandHelp,
  errandSteps,
  itemsFor,
} from '../shared/services'
import { assignments, jobFor, procured } from '../shared/commerce'
import { paradeGoal, paradeRunner, parades, paradeStreet } from '../shared/fair'
import { pickupIcon } from './propIcon'
import type { Controls } from './drive'
import './visit.css'

const $ = (id: string) => document.getElementById(id)
const safe = (s: string) => s.replace(/[<>&]/g, (k) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[k]!)
export const deskUp = () => !!$('roomService')
// The picture follows the choice as the positions change each turn.
const taskArt: Record<string, string> = {
  Soap: 'M9 7h6V4h-6zM12 4V2h5m-5 5c-5 0-5 4-5 7v7h10v-7c0-3 0-7-5-7M7 13h10m-10 5h10',
  Scrub: 'M2 13l4-4 8 8 4-4 4 4-5 5H8zM10 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0M18 3a1 1 0 1 0 2 0 1 1 0 1 0-2 0',
  Rinse: 'M12 2C11 5 5 11 5 15a7 7 0 0 0 14 0c0-4-6-10-7-13M8 15q0 3 3 3',
  Dry: 'M2 5h20M6 6v15h12V6M6 17h12M16 6v9',
  Wipes: 'M2 12h20v9H2zM8 12 6 3l5 2 6-3-1 10m-6 0-1-3',
  Gauze: 'M8 6h8v16H8a5 5 0 0 1 0-10h8m0 0a5 5 0 1 0 0-10H8a5 5 0 0 0 0 10m0 5h8M11 7h2m-1-1v2',
  Ice: 'M12 2v20M3 7l18 10m0-10L3 17M9 4l3 3 3-3M9 20l3-3 3 3M3 10l4-1-1-4M18 19l-1-4 4-1M3 14l4 1-1 4M18 5l-1 4 4 1',
  Collar: 'M7 3h10l5 5-5 6-5-4-5 4-5-6zM7 3l5 7 5-7M12 10v12',
  Hair: 'M3 5h18v4H3zM5 9v9m3-9v9m3-9v9m3-9v9m3-9v9m3-9v9',
  Smile: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 14q4 6 8 0M9 9v1m6-1v1',
}
function taskSymbol(label: string) {
  return (
    '<svg width="25" height="25" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="' +
    taskArt[label] +
    '"/></svg>'
  )
}
function button(value: string, title: string, detail = '', cost = '', disabled = false, art = '') {
  return (
    '<button type="button" data-visit="' +
    value +
    '"' +
    (disabled ? ' disabled' : '') +
    '>' +
    art +
    '<span><b>' +
    safe(title) +
    '</b>' +
    (detail ? '<small>' + safe(detail) + '</small>' : '') +
    '</span>' +
    (cost ? (cost==='E' || value.startsWith('desk:tap:') ? '<strong class="deskShortcut">' : '<strong>') +
      safe(cost==='E'?gameKeys.label('KeyE'):cost) + '</strong>' : '') +
    '</button>'
  )
}
export class VisitHud {
  private token = ''
  private surface?: HTMLDivElement
  private confirm = false
  constructor(private c: Controls) {}
  clear() {
    this.surface?.remove()
    this.surface = undefined
    this.token = ''
    this.confirm = false
    $('fp')?.classList.remove('inVenue', 'checkingIn', 'transferring')
  }
  key(code: string) {
    const el = $('roomService')
    if (!el) return false
    const match = /^(?:Digit|Numpad)([1-9])$/.exec(code)
    if (match) {
      el.querySelectorAll<HTMLButtonElement>('.roomOptions button')[Number(match[1]) - 1]?.click()
      return true
    }
    if (code === 'Escape') {
      el.querySelector<HTMLButtonElement>('.closeRoom')?.click()
      return true
    }
    if (code === 'KeyE' || code === 'ArrowUp' || code === 'ArrowDown') {
      const choices = [...el.querySelectorAll<HTMLButtonElement>('.roomOptions button:enabled')]
      const current = choices.findIndex(b => b === document.activeElement)
      if (code === 'KeyE') (choices[current] ?? choices[0])?.click()
      else if (choices.length) {
        const dir = code === 'ArrowUp' ? -1 : 1
        const next = current < 0 && dir < 0 ? -1 : current + dir
        choices[(next + choices.length) % choices.length].focus()
      }
      return true
    }
    return !['KeyP', 'KeyR', 'KeyM', 'Space', 'Enter', 'Tab'].includes(code)
  }
  private send = (e: Event) => {
    const btn = (e.target as HTMLElement)?.closest<HTMLButtonElement>('button[data-visit]')
    if (!btn || !this.surface?.contains(btn) || btn.disabled) return
    e.stopPropagation()
    const cmd = btn.dataset.visit!
    if (cmd === 'confirm' || cmd === 'stay') {
      this.confirm = cmd === 'confirm'
      this.update()
      return
    }
    this.confirm = false
    if (cmd === 'map') {
      this.c.atlas.toggle()
      return
    }
    this.c.act(cmd)
  }
  private choices(v: Visit) {
    const s = this.c.state!,
      c = s.world!.city!,
      k = v.place,
      q = place(k),
      i = this.c.me,
      a = s.players[i],
      cash = a.cash ?? 0
    const task = care(v),
      lookup = itemsFor(v, c, i),
      thanks = counterThanks(v, c, i),
      has = hasRound(q),
      name = attendant(k)
    let heading = deskLabels(k)[desks.indexOf(v.menu!)],
      subtitle = name[0] + ' · ' + name[1],
      text = thanks ? thanks.name + ' left $' + thanks.amount + ' for your next item. Prices include the discount.' : name[2],
      list = '',
      close = 'visit:close'
    if (restrooms.includes(k)) {
      subtitle = 'Public restrooms · ' + q.name
      text =
        v.menu === 'counter'
          ? 'Wash up to lower your visibility. The toilets are in the stalls on either side.'
          : v.menu === 'back'
            ? 'Straighten up to lower Group Sus.'
            : 'Search the lockers for loose change or supplies.'
    }
    const aRound = sessionFor(c, i)
    const record = c.scores?.[k]?.[i]
    const rewards = optionalRound(q) ? rewardsFor(k, record, !!a.safetyPass) : undefined
    const terms = rewards ? '<div class="roundTerms"><b>'+rewards.boost+'</b><strong>'+rewards.add+'</strong><span>'+rewards.risk+' '+rewards.team+'</span></div>' : ''
    const rank = Object.entries(c.scores?.[k] ?? {})
      .map(([id, r]) => [Number(id), r.best])
      .sort((a, b) => b[1] - a[1])
    const players = (ids: number[]) => ids.map((n) => names[n]).join(' · ')
    const joining = (c.sessions ?? []).filter((x) => x.place === k && x.stage === 'waiting')
    const best = record ? 'Best ' + record.best + ' / 100 · ' : ''
    if (this.confirm) {
      heading = 'Leave the round?'
      subtitle = q.game
      text = 'Your friends can keep playing. Leaving forfeits your score.'
      list = button('stay', 'Keep playing') + button('visit:quit', 'Return to reception')
      close = 'stay'
    } else if (aRound) {
      const host = i === aRound.host
      heading = host ? 'Who’s in?' : names[aRound.host] + ' is hosting'
      subtitle = q.name + ' · ' + Math.ceil(aRound.remaining / 1000) + 's'
      text = 'Checked in · ' + players(aRound.members)
      list =
        (host
          ? button(
              'visit:start',
              'Start with ' + aRound.members.length,
              'Only players who joined will play.',
              'E',
            )
          : '') +
        button('visit:quit', 'Leave group', 'People at this address can join until the host starts.') + terms
      close = 'visit:quit'
    } else if (v.result) {
      subtitle = v.result.text
      heading = 'Best rating · ' + v.result.best + ' / 100'
      text = v.result.benefit
      const row=v.result.rows.find(r=>r.i===i)
      if (rewards && row) {
        const status = earnsGold(k,row) ? (q.kind==='break'?'Flawless':'Gold') : row.score >= 60 ? 'Cleared' : 'Try again'
        heading = status + ' · ' + row.score + ' / 100'
      }
      list =
        '<div class="roomStandings">' +
        v.result.rows
          .map(
            (r, n) =>
              '<div><i>' +
              String(n + 1) +
              '</i><span><b>' +
              names[r.i] +
              '</b><small>' +
              safe(r.detail) +
              '</small></span><strong>' +
              r.score +
              '</strong></div>',
          )
          .join('') +
        '</div>' +
        button(close, 'Back to the room', (rewards ? best + (row && row.score >=60 ? (record?.perfect?'All rewards claimed':rewards.brief) : goalText(k)) : 'Explore here or leave for your next stop.'), 'E')
    } else if (v.errand) {
      const e = v.errand,
        steps = errandSteps[e.kind]
      heading = steps[e.pattern[e.step]]
      subtitle =
        { wash: 'Wash up', stock: 'Night shift', mirror: 'Mirror check' }[e.kind] +
        ' · ' +
        (e.step + 1) +
        ' of ' +
        e.pattern.length
      text = e.errors
        ? 'One more miss costs the crew 2 Sus.'
        : {
            wash: 'Follow the sink routine before the water stops.',
            stock: 'Pack the item the nurse asks for before the buzzer.',
            mirror: 'Match the pose before the next flash.',
          }[e.kind]
      list =
        '<div class="roomTask ' +
        e.kind +
        '"><div class="taskClock"><progress id="clockTrack" max="' +
        (e.kind === 'wash' ? 9000 : 7000) +
        '"></progress><time id="taskSeconds"></time></div>' +
        steps
          .map((_, j) => {
            const n = (j + e.step + k) % steps.length
            return button('desk:tap:' + n, steps[n], '', String(j + 1), false, taskSymbol(steps[n]))
          })
          .join('') +
        '</div>'
    } else {
      if (task)
        list += button(
          'desk:help',
          task === 'wash' ? 'Wash up' : task === 'stock' ? 'Help the night shift' : 'Straighten up',
          errandHelp[task],
        )
      if (k === hospital && v.menu === 'counter')
        list += button('desk:treat', 'Check in', 'Get sober and halve your visibility.', '$12', cash < 12)
      if (k === bank && v.menu === 'counter') {
        text =
          'Savings $' +
          (a.savings ?? 0) +
          ' · Earn 10% per completed competition, up to $6. Withdraw here to spend.'
        list +=
          button(
            'desk:save',
            'Deposit',
            'Move up to $10 to savings.',
            '+$' + Math.min(10, cash),
            cash === 0,
          ) +
          button(
            'desk:withdraw',
            'Withdraw',
            'Collect up to $10 from savings.',
            '$' + Math.min(a.savings ?? 0, 10),
            !a.savings,
          )
      }
      if (k === bank && (v.menu === 'counter' || v.menu === 'back')) {
        if (v.menu === 'back') text = 'Send cash to another player online, anywhere in town.'
        const recipients = s.players.flatMap((p, j) =>
          canWire(s, i, j)
            ? [button('desk:wire:' + j, 'Send to ' + p.id, 'Instant bank transfer', '$10', cash < 10)]
            : [],
        )
        list += recipients.join('') || (v.menu === 'back' ? '<p>No friends online to transfer to.</p>' : '')
      }
      if (canSearch(v))
        list += button(
          'desk:search',
          'Search here',
          'Check for loose change or supplies.',
          c.grants?.[i]?.includes(-k) ? 'Checked' : 'Free',
          c.grants?.[i]?.includes(-k),
        )
      for (const it of lookup) {
        const why = procured(s, i, it)
        list += button(
          'desk:buy:' + it.key,
          it.name,
          (it.key === 'flowers' || it.key === 'chocolate') && !s.world!.people[i].phone ? 'Carry to a friend and offer it through Pack → Trade.' : it.desc,
          why || '$' + it.price,
          !!why || cash < it.price,
          it.prop !== undefined ? '<i>' + pickupIcon(it.prop) + '</i>' : '',
        )
      }
      if (k === market)
        text =
          v.menu === 'counter'
            ? 'I’ll beat the high street price. There are two more stalls either side.'
            : 'Market special · $2 off each item.'
      if ([forest, peak, taxi].includes(k) && v.menu === 'counter') {
        const target = destinationFor(s, i, v)!,
          ride = k === taxi
        const fare = ride ? cabFare(k, target) : 0
        list += button(
          'desk:ride',
          'Ride to ' + place(target).name,
          ride ? 'Travel to your map pin.' : 'Take in the view on the cable car.',
          fare ? '$' + fare : 'Free',
          k === target || cash < fare,
        )
        if (ride) list += button('map', 'Choose destination', 'Set a new pin and close the map.')
      }
      if ([forest, peak, taxi].includes(k) && v.menu === 'back')
        list += button(
          'map',
          'Explore the map',
          k === taxi ? 'Pin your next stop.' : 'Look for the mountain courses along Summit Drive.',
        )
      if (
        has &&
        ((v.menu === 'counter' && k !== bank) ||
          (v.menu === 'back' && [bank, airport].includes(k)) ||
          (k === bank && v.menu === 'shelf'))
      ) {
        const risk =
          k === bank ? 'Play the singing safe. Eight locks pay up to $86. Three errors bring SWAT.' : q.note
        const game = k === bank ? 'Rob the bank' : q.game
        list += joining
          .map((j) =>
            button(
              'visit:join:' + j.id,
              'Join ' + names[j.host],
              players(j.members),
              j.members.length + ' in',
            ),
          )
          .join('')
        list += button('visit:solo', game + ' · Solo', best + risk, 'Play')
        list += button(
          'visit:invite',
          'Start a group',
          'Invite friends at this address. You decide when to begin.',
          '1–6',
        )
        if (rewards) {
          text = goalText(k)+' · '+rewards.brief
          list += terms
        }
      } else if (has && v.menu === 'back') {
        heading = 'High scores'
        text = q.game + ' · Best this night'
        list =
          '<div class="roomStandings">' +
          (rank.length
            ? rank
                .map(
                  ([j, n], pos) =>
                    '<div><i>' +
                    (pos + 1) +
                    '</i><span>' +
                    names[j] +
                    '</span><strong>' +
                    n +
                    '</strong></div>',
                )
                .join('')
            : '<p>Be the first to set a score.</p>') +
          '</div>'
      }
      const fair = c.fair
      if (v.menu === 'counter' && !v.errand && fair?.site === k) {
        const story = parades[fair.season]
        const me = jobFor(c, i)
        const live = assignments(c).find(j => j.kind === 7)
        if (fair.result) {
          text = (fair.result === 'encore' ? 'They’re still asking for an encore!' :
            fair.result === 'quiet' ? 'Every last guest made it. Even the best man’s plus-three.' :
            'We packed up early. The gulls did the catering.') + ' ' + paradeStreet(fair) + ' is open.'
        } else if (me?.kind === 7) {
          heading = story.title
          text = 'GPS set for ' + place(me.to).name + '. Look for the handoff outside.'
          list = button('visit:leave', 'Step outside', paradeGoal(fair, me), 'GPS') + list
        } else {
          heading = story.title + ' · ' + heading
          text = story.story
          if (me) text += ' Finish your errand to help.'
          else if (live) {
            const runner = paradeRunner(live, s)
            if (live.progress && runner !== undefined) text += ' ' + names[runner] + ' is on the way back.'
            else if (live.progress) list += button('desk:parade:join', 'Take over the handoff',
              'The others are away. Step outside to finish their run.', live.code ? 'Up to $' + (36 - live.damage * 4) : '$20')
            else list += button('desk:parade:join', 'Join ' + names[live.owner],
              'Share the run. The finisher gets the main payout.', '$8 help')
          } else {
            text += ' Bring ' + story.parcel + ' back from ' + place(fair.shop).name + '.'
            list += button('desk:parade:quiet', story.quiet, 'Return the supplies · −8 Group Sus', '$20')
            list += button('desk:parade:encore', story.loud, 'Return and hit 3 cues · +2 Group Sus', 'Up to $36')
          }
        }
      }
    }
    const note = (v.until ?? 0) > this.c.clock() ? v.note || '' : ''
    return (
      '<section id="roomService" aria-labelledby="venueName" role="dialog"><div class="roomPanel"><div class="roomTitle"><span>' +
      safe(subtitle) +
      '</span><strong>$' +
      cash +
      '</strong><button class="closeRoom" aria-label="Close" data-visit="' +
      close +
      '">×</button></div><h2 id="venueName">' +
      safe(heading) +
      '</h2><p>' +
      safe(text) +
      '</p><div class="roomOptions">' +
      list +
      '</div>' +
      (note ? '<div class="roomNote" role="status">' + safe(note) + '</div>' : '') +
      '</div></section>'
    )
  }
  update() {
    const s = this.c.state,
      w = s?.world,
      fp = $('fp'),
      i = this.c.me
    const event = w?.festival && w.step === 'activity'
    const v = w && (event ? w.city?.guests?.[i] : visiting(w, i))
    if (!fp || !s || !w || !v || !this.c.active()) {
      this.clear()
      return
    }
    if (!this.surface?.isConnected) {
      const el = (this.surface = document.createElement('div'))
      this.token = ''
      el.id = 'venueHud'
      el.onclick = this.send
      el.onpointerdown = (e) => e.stopPropagation()
      fp.append(el)
    }
    if (!event) this.confirm = false
    const modal = !!(this.confirm || (!event && (v.result || v.menu || v.session !== undefined)))
    fp.classList.toggle('inVenue', !event)
    fp.classList.toggle('checkingIn', modal)
    fp.classList.toggle('transferring', !!(v.ride || v.stall))
    if (modal && document.pointerLockElement) document.exitPointerLock()
    let html = ''
    if (modal) html = this.choices(v)
    else if (event)
      html = '<button id="leaveRound" aria-label="Leave round" data-visit="confirm">Exit</button>'
    else if (v.stall) {
      const b = v.stall,
        ready = b.elapsed >= reliefTime,
        waiting = Math.ceil((45000 + (w.people[i].relievedAt ?? -60000) - this.c.clock()) / 1000)
      const label =
        b.flush !== undefined
          ? 'Flushing…'
          : ready
            ? 'Ready to flush'
            : b.elapsed < 1000
              ? 'Closing the door…'
              : 'A moment of peace'
      const extra =
        b.flush !== undefined
          ? 'Back to the sinks'
          : waiting > 0
            ? 'Recovery available in ' + waiting + 's'
            : !w.people[i].buzz?.units
              ? 'Already sober'
              : ready
                ? 'Auto flush in ' + Math.ceil((autoFlush - b.elapsed) / 1000) + 's'
                : 'Reduces intoxication'
      html =
        '<div id="stallInfo"><strong>' +
        label +
        '</strong><span>' +
        extra +
        '</span><progress id="reliefProgress" max="' +
        reliefTime +
        '"></progress>' +
        (b.flush !== undefined
          ? ''
          : ready
            ? '<button class="flush" data-visit="visit:flush" >' +
              (fp.classList.contains('touch') ? 'Flush' : 'Flush · '+gameKeys.label('KeyE')) +
              '</button>'
            : '<button data-visit="visit:cancel">Cancel</button>') +
        '</div>'
    } else if (v.ride)
      html =
        '<div class="enroute">To ' +
        safe(place(v.ride.target).name) +
        ' · ' +
        Math.ceil(v.ride.end / 1000) +
        's</div>'
    else {
      const a = w.city!.sessions?.find((q) => q.place === v.place && q.stage === 'waiting')
      html =
        '<div id="roomTools"><button data-visit="visit:leave">Leave</button>' +
        (a ? '<button data-visit="visit:join:' + a.id + '">Join ' + names[a.host] + '</button>' : '') +
        '</div>'
      if ((v.until ?? 0) > this.c.clock() && v.note) html += '<div class="enroute">' + safe(v.note) + '</div>'
    }
    const gathering = w.city?.gather
    if (gathering && !v.ride && gathering.until > this.c.clock()) {
      const who = names[gathering.host] + ' is ready for ' + safe(place(gathering.place).game)
      if (modal)
        html = html.replace(
          '<div class="roomOptions">',
          '<div class="roomOptions"><p class="clubRules">' + who + ' · leave to regroup</p>',
        )
      else if (!event) html += '<div class="readyBanner">' + who + ' · Leave to regroup</div>'
      else html = html.replace('>Exit</button>', '>Crew waiting · Exit</button>')
    }
    const timer = () => {
      if (v.stall) {
        const progress = $('reliefProgress') as HTMLProgressElement | null
        if (progress) progress.value = v.stall.elapsed
      }
      if (!v.errand) return
      const clock = $('clockTrack') as HTMLProgressElement | null,
        timer = $('taskSeconds')
      if (clock && timer) {
        clock.value = v.errand.time
        const seconds = Math.ceil(v.errand.time / 1000) + 's'
        if (timer.textContent !== seconds) timer.textContent = seconds
        clock.classList.toggle('warning', v.errand.time < 2200)
      }
    }
    if (this.token === html) {
      timer()
      return
    }
    this.token = html
    const menus = this.surface.querySelector('.roomOptions')
    const pos = menus?.scrollTop ?? 0
    const active = document.activeElement
    const previous = active instanceof HTMLButtonElement && this.surface.contains(active) ? active : undefined
    this.surface.innerHTML = html
    timer()
    const after = this.surface.querySelector('.roomOptions')
    if (after) after.scrollTop = pos
    // A sale, a countdown tick and a player joining can all rebuild this list.
    // Preserve the action the player selected, even when its price changed.
    if (after && (previous || !menus) && !fp.classList.contains('touch') &&
        !$('overlay')?.textContent && !document.querySelector('#atlas, #streetDesk, #cell:not([hidden]), #contents:not([hidden])')) {
      const list = [...after.querySelectorAll<HTMLButtonElement>('button:enabled')]
      const close = this.surface.querySelector<HTMLButtonElement>('.closeRoom')
      const chosen = previous?.classList.contains('closeRoom') ? close :
        list.find(b => b.dataset.visit === previous?.dataset.visit)
      const target = chosen ?? list[0] ?? close
      target?.focus({ preventScroll: true })
      if (target && target !== close) target.scrollIntoView({ block: 'nearest' })
    }
  }
}
