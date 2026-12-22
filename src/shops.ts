import { clerkAt } from './job-kiosks'
import { artist, demoLength, metLocal, sample, question } from '../shared/streetActs'
import { pluck } from './audio'
import { conversation, localOffer } from '../shared/locals'
import { active, names, type RoomState } from '../shared/data'
import {
  assignments,
  counter,
  neighbour,
  citizen,
  notes,
  risk,
  procured,
  stockAt,
  serviceAction,
  jobs,
  ribbon,
} from '../shared/commerce'
import { place } from '../shared/city'
import { pickupIcon } from './propIcon'
import type { Controls } from './drive'
import './shops.css'

const $ = (id: string) => document.getElementById(id)!
export const shopOpen = () => !!$('streetDesk')

function option(
  index: number,
  key: string,
  symbol: string,
  title: string,
  desc: string,
  cost: string,
  disabled = false,
) {
  return (
    '<button data-buy="' +
    key +
    '" ' +
    (disabled ? 'disabled' : '') +
    '><i>' +
    symbol +
    '</i><div><b>' +
    title +
    '</b><span>' +
    desc +
    '</span></div><strong>' +
    cost +
    '</strong><kbd>' +
    (index + 1) +
    '</kbd></button>'
  )
}
export class ShopView {
  private current = ''
  private token = ''
  private guest = -1
  private since = 0
  private tips = ''
  private playing = false
  private riff = ''
  constructor(private controls: Controls) {}
  lookingAt() {
    if (this.current === 'local:job') {
      const w = this.controls.state?.world,
        i = this.controls.me
      const q = w && counter(w, i)
      if (q?.kind === 'job' && w!.people[i].seat < 0)
        return { person: { id: q.id, ...clerkAt(q) }, started: this.since, aside: true }
    }
    if (this.current !== 'local:chat') return
    const person = this.controls.state?.world?.crossings?.find((n) => n.id === this.guest)
    if (person) return { person, started: this.since, aside: !!artist(person.id) }
  }
  close() {
    if (!shopOpen()) return
    this.playing = false
    this.riff = ''
    $('streetDesk').remove()
    this.current = ''
    this.token = ''
    this.controls.release()
  }
  key(code: string) {
    if (code === 'Escape' || code === 'KeyX') this.close()
    const n = code.match(/^(?:Digit|Numpad)([1-6])$/)?.[1]
    if (n)
      (
        $('streetDesk')?.querySelectorAll('button[data-buy]')[Number(n) - 1] as HTMLButtonElement | undefined
      )?.click()
  }
  begin(command: string) {
    const c = this.controls,
      s = c.state,
      w = s?.world
    if (!w?.city || !c.active() || serviceAction(w, c.me)?.id !== command) return
    if (shopOpen()) this.close()
    c.release(false)
    c.flush(command)
    if (document.pointerLockElement) document.exitPointerLock()
    this.current = command
    this.since = c.clock()
    this.guest = neighbour(w, w.people[c.me])?.id ?? -1
    this.tips = ''
    const root = document.createElement('div')
    root.id = 'streetDesk'
    root.setAttribute('role', 'dialog')
    root.setAttribute('aria-modal', 'true')
    root.innerHTML =
      '<section><div class="countertop"><div><small id="deskTag"></small><h2 id="deskTitle"></h2></div><b id="deskWallet"></b><button aria-label="Close" id="deskClose">×</button></div><p id="deskPitch"></p><div id="deskMenu"></div><div role="status" id="deskNote"></div></section>'
    document.body.appendChild(root)
    // Mobile browsers can retarget the synthetic click at the sheet which
    // was created during the opening pointerdown. Accept only a fresh press
    // beginning here, while retaining keyboard and screen-reader activation.
    let pressed: Element | null = null
    const item = (el: EventTarget | null) => (el as Element).closest('button') ?? (el as Element)
    root.onpointerdown = (e) => {
      pressed = item(e.target)
    }
    root.onpointercancel = () => {
      pressed = null
    }
    root.onclick = (e) => {
      const origin = pressed
      pressed = null
      if (e.detail && origin !== item(e.target)) return
      const el = e.target as HTMLElement,
        btn = el.closest('button')
      if (el === root || btn?.id === 'deskClose') {
        this.close()
        return
      }
      const key = btn?.dataset.buy
      if (!key) return
      if (key.startsWith('job:finish:') && w.city?.job?.kind === 4) pluck(Number(key.split(':')[2]) - 1)
      c.act(key)
      if (artist(this.guest) && /^social:(help|play|again)/.test(key)) {
        if (key.startsWith('social:play') && this.guest === 7101) pluck(Number(key[11]))
        return
      }
      if (
        key.startsWith('social') ||
        (key.startsWith('job') && (!key.startsWith('job:finish') || w.city?.job?.kind !== 4))
      )
        this.close()
      else {
        if (key.startsWith('job:')) return
        this.since = c.clock() - 50
        this.tips = 'Checking out…'
        $('deskNote').textContent = this.tips
      }
    }
    this.update()
    $('deskClose')?.focus({ preventScroll: true })
  }
  update() {
    const c = this.controls,
      s = c.state,
      w = s?.world,
      i = c.me,
      p = w?.people[i],
      j = w?.city?.job
    const hud = $('sideMission')
    if (hud) {
      hud.hidden =
        !j || !w || !p || !!w.raid || !!w.incident || !!w.jail || !['road', 'return'].includes(w.step)
      if (j && !hud.hidden) {
        const hint =
          c.clock() - this.since < 3500 && j.progress === 0 && j.total - j.ms < 5000
            ? j.kind === 1
              ? ' · ' + ribbon[j.code % 3]
              : j.kind === 4
                ? ' · ' + notes(j.code).join(' ')
                : ''
            : j.kind === 2
              ? ' · ' + (3 - j.damage) + ' tiers'
              : ''
        const nearby = p && j.target && Math.hypot(p.x - j.target.x, p.z - j.target.z) < 35
        const text =
          (nearby ? 'Search gold bin' : place(j.from).name + ' → ' + place(j.to).name) +
          ' · ' +
          Math.ceil(j.ms / 1000) +
          's' +
          hint
        if (hud.textContent !== text) hud.textContent = text
        hud.title = jobs[j.kind].goal + ' at ' + place(j.to).name
      }
    }
    if (!shopOpen()) return
    if (
      !w?.city ||
      !s ||
      !p ||
      !c.active() ||
      w.step !== 'road' ||
      !!w.raid ||
      w.incident ||
      w.jail ||
      p.phone?.state === 'call' ||
      p.ring
    )
      return this.close()
    const q = counter(w, i),
      a = s.players[i]
    const person = w.crossings?.find((n) => n.id === this.guest)
    if (this.current === 'local:chat') {
      if (!person || Math.hypot(p.x - person.x, p.z - person.z) > 4.7) return this.close()
    } else if (serviceAction(w, i)?.id !== this.current) return this.close()
    const act =
      w.city.acts?.[i]?.id === this.guest && this.current === 'local:chat' ? w.city.acts[i] : undefined
    if (this.playing && !act) return this.close()
    this.playing = !!act
    const now = c.clock()
    const show = !!act && now - act.start < demoLength(act) && demoLength(act) > 0
    const beat = act && show ? sample(act, now) : -1
    const light = act?.pattern[beat] ?? -1
    if (act) {
      const clock = $('actTimer')
      if (clock) clock.textContent = Math.max(0, Math.ceil((act.until - now) / 1000)) + 's'
      const tap = act.start + '|' + beat
      if (this.riff !== tap && act.id === 7101 && light >= 0) pluck(light)
      this.riff = tap
    }
    const signature = [
      act?.step,
      act?.misses,
      act?.repeat,
      beat,
      show,
      q?.id,
      a.cash,
      a.bag,
      a.silent,
      a.safetyPass,
      a.slippers,
      p.gift,
      w.city.met,
      person && localOffer(s, i, person).why,
      j?.progress,
      p.flair,
      p.phone?.state,
    ].join('/')
    if (signature === this.token) return
    this.token = signature
    $('deskWallet').textContent = '$' + (a.cash ?? 0)
    let title = '',
      tag = '',
      menu = '',
      pitch = '',
      note = ''
    if (this.current === 'local:shop' && q) {
      title = q.name
      tag = q.game + '   /   ' + (a.bag?.length ?? 0) + ' of 4 packed'
      pitch = 'Store supplies in your pack. Tap Pack to use them during play.'
      for (const [index, item] of stockAt(q.id).entries()) {
        const why = procured(s, i, item)
        const symbol =
          item.prop !== undefined
            ? pickupIcon(item.prop)
            : (
                { flowers: '✿', chocolate: '♥', shield: '★', slippers: '☾', hush: '♫' } as Record<
                  string,
                  string
                >
              )[item.key]
        menu += option(
          index,
          'shop:' + q.id + ':' + item.key,
          symbol,
          item.name,
          item.desc,
          why || '$' + item.price,
          !!why || item.price > (a.cash ?? 0),
        )
      }
      note = 'Short on cash? Search dumpsters or try a side job.'
    } else if (this.current === 'local:chat' && person) {
      const local = citizen(w, person),
        special = artist(person.id),
        visited = metLocal(w.city, i, person.id)
      $('streetDesk').classList.toggle('localHero', !!special)
      $('streetDesk').classList.toggle('perform', !!act)
      title = local.name
      tag = local.role
      pitch = '“' + conversation(s, i, person) + '”'
      if (act && special) {
        const { text, choices } = question(act)
        const playing = light >= 0 && show
        tag = special.story
        title = show ? (playing ? choices[light] : beat < 0 ? 'Get ready' : 'Your turn') : local.name
        pitch = show
          ? act.id === 7101
            ? 'Watch the frets. Repeat the tune after Jules.'
            : 'Watch Lou’s moves. Mirror left and right after the routine.'
          : text
        menu =
          '<div class="riffLine"><span>' +
          (show ? 'Watch' : 'Your turn') +
          '</span>' +
          act.pattern
            .map(
              (_, index) =>
                '<i class="' +
                (index < act.step
                  ? 'hit'
                  : (show && index === beat) || (!show && index === act.step)
                    ? 'live'
                    : '') +
                '"></i>',
            )
            .join('') +
          '<b id="actTimer">' +
          Math.max(0, Math.ceil((act.until - now) / 1000)) +
          's</b></div>'
        const symbols =
          act.id === 7101
            ? ['♪', '♫', '♬']
            : act.id === 7102
              ? ['←', '→', '↑', '↓']
              : act.id === 7103
                ? ['↓', '✋', '♪', '×']
                : ['A', 'B', 'C']
        choices.forEach((label, k) => {
          menu += option(
            k,
            'social:play' + k + '-' + act.step + '-' + act.round + ':' + person.id,
            symbols[k],
            label,
            '',
            show && light === k ? '●' : '',
            show,
          )
        })
        if (demoLength(act))
          menu += option(
            choices.length,
            'social:again:' + person.id,
            '↻',
            'Replay',
            '',
            '×' + (2 - act.repeat),
            show || act.repeat >= 2,
          )
        note = act.misses
          ? 'One miss. Get the rest right to finish.'
          : 'Two misses end your turn. Beat the clock for a reward.'
      } else if (!visited && special) {
        menu = option(0, 'social:help:' + person.id, special.icon, special.story, special.detail, 'Play')
        menu += option(
          1,
          'social:give:' + person.id,
          '♥',
          special.tip,
          'Help out and lose 3 Group Sus.',
          '$4',
          (a.cash ?? 0) < 4,
        )
        menu += option(
          2,
          'social:tip:' + person.id,
          '?',
          'Ask for directions',
          'Get a tip on the next competition.',
          'Free',
        )
        note = 'Play or give once per person. Your friends can join in too.'
      } else if (!visited) {
        menu = option(
          0,
          'social:dance:' + person.id,
          '♫',
          'Dance for tips',
          'Show off your wedding moves. +2 Group Sus',
          '+$2–7',
        )
        menu += option(
          1,
          'social:pick:' + person.id,
          '$',
          'Pick a pocket',
          'Risk a report and an immediate raid.',
          'Risk ' + Math.round(risk(s, i, person) * 100) + '%',
        )
        menu += option(
          2,
          'social:tip:' + person.id,
          '?',
          'Ask for directions',
          'Find a nearby event for the crew.',
          'Free',
        )
        const f = localOffer(s, i, person)
        const hands = f.id === 7 ? ['left', 'right'] : ['help']
        for (const [idx, side] of hands.entries()) {
          menu += option(
            3 + idx,
            'social:' + side + ':' + person.id,
            f.icon,
            f.title + (f.id === 7 ? ' · ' + side : ''),
            f.detail,
            f.why || (f.price ? '$' + f.price : 'Free'),
            !!f.why,
          )
        }
        note = 'One favour, tip or pickpocket per local. Directions are always free.'
      } else {
        menu = option(
          0,
          'social:tip:' + person.id,
          '?',
          'Ask for directions',
          'Find your next event.',
          'Free',
        )
        note = special ? 'You already met ' + local.name + ' tonight.' : 'Your crew already met this local.'
      }
    } else if (this.current === 'local:job' && q) {
      const live = assignments(w.city).find((j) => j.from === q.id)
      const a = w.city.offers?.find((o) => o.from === q.id) ?? live
      if (!a) return this.close()
      const g = jobs[a.kind]
      $('streetDesk').classList.add('localHero')
      title = q.name
      tag = g.clerk + '   /   Side job   ·   $' + g.pay
      pitch = '“' + g.ask + '”'
      const clue =
        a.kind === 1
          ? ribbon[a.code % 3] + ' ribbon'
          : a.kind === 4
            ? 'Play ' +
              notes(a.code)
                .map((k) => ['Low', 'Middle', 'High'][k - 1])
                .join(' · ')
            : g.goal
      menu = option(
        0,
        'job:' + q.id,
        '→',
        (live ? 'Join ' + names[live.owner] + ' · ' : 'Accept job · ') + place(a.to).name,
        clue,
        '+$' + g.pay,
      )
      note =
        'Run solo or have friends join here. Helpers earn $12 and the rest get $6. The clock stops during raids.'
      if (a.kind === 4 && this.riff !== 'request') {
        this.riff = 'request'
        const opened = this.since
        notes(a.code).forEach((v, n) =>
          window.setTimeout(
            () => {
              if (this.current === 'local:job' && this.since === opened && shopOpen()) pluck(v - 1, 0.84)
            },
            185 + n * 382,
          ),
        )
      }
    } else if (this.current === 'local:finish' && j) {
      title = place(j.from).name
      tag = place(j.to).name + '   /   ' + Math.ceil(j.ms / 1000) + 's'
      pitch = jobs[j.kind].goal
      if (j.kind === 1 || j.kind === 4) {
        for (let k = 0; k < 3; k++)
          menu += option(
            k,
            'job:finish:' + (k + (j.kind === 4 ? 1 : 0)),
            j.kind === 4 ? '♫' : '⚑',
            j.kind === 4 ? ['Low', 'Middle', 'High'][k] : ribbon[k],
            j.kind === 4 ? 'Note ' + (j.progress + 1) + ' of 3' : 'Choose the ribbon colour',
            String(k + 1),
          )
      } else menu = option(0, 'job:finish:0', '✓', 'Make delivery', jobs[j.kind].ask, 'Finish')
    }
    if (!title) return this.close()
    $('deskTitle').textContent = title
    $('deskTag').textContent = tag
    $('deskPitch').textContent = pitch
    $('deskMenu').innerHTML = menu
    if (this.current === 'local:finish' && j?.kind === 1) {
      $('deskMenu')
        .querySelectorAll<HTMLElement>('button i')
        .forEach((n, i) => {
          n.style.color = ['#f57762', '#ffcd36', '#65e7bd'][i]
          n.style.background = '#10283b'
        })
    }
    $('deskNote').textContent = !act && p.flair && (p.flairUntil ?? 0) > this.since + 3300 ? p.flair : note
  }
}
