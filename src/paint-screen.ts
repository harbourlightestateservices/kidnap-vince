import './paint.css'
import { names, type RoomState } from '../shared/data'
import { pods } from '../shared/last-call'
import {
  COUNTDOWN,
  neutralPad,
  script,
  stairNear,
  teamColor,
  turn,
  cap,
  mag,
  roster,
  type Match,
  type Runner,
} from '../shared/paint'
import { prefs, streetLine, stopStreetLine, phoneSound, sound } from './audio'
import { stickInput, touchLook } from './touch'
import { paintSound } from './paint-sound'
type Send = (type: string, value?: any) => void
const phone = () =>
  matchMedia('(pointer:coarse)').matches || (navigator.maxTouchPoints > 0 && innerWidth < 1024)
export const who = (p: Runner) =>
  p.seat < 6 ? names[p.seat] : ['Sarge', 'Beacon', 'Harbour', 'Atlas', 'Rook', 'Delta'][p.seat - 6]
export function paintChoice(s: RoomState, host: boolean, n: number) {
  return `<label class="pbChoose"><b>Game</b><select id="paintSize" ${host ? '' : 'disabled'}>${[0, 1, 2, 3].map((i) => `<option value="${i}" ${(s.paintSize || 0) === i ? 'selected' : ''} ${i > 0 && n > i * 2 ? 'disabled' : ''}>${i ? 'Paintball · ' + i + ' vs ' + i : 'Bachelor Party'}</option>`).join('')}</select></label>`
}
function board(m: Match, my: number) {
  return `<div class="pbBoard">${[0, 1]
    .map(
      (t) =>
        `<section style="--team:${teamColor[t]}"><h3>${roster(m, t)} <strong>${m.score[t]}</strong></h3><p class="pbLine"><span>Player</span><span>Outs</span><span>Mask</span><span>Falls</span></p>${m.players
          .filter((p) => p.team === t)
          .sort((a, b) => b.outs - a.outs || b.masks - a.masks || a.falls - b.falls)
          .map(
            (p) =>
              `<p class="pbLine ${p.seat === my ? 'pbMine' : ''}"><b>${who(p)}${p.seat === my ? ' •' : ''}</b><span>${p.outs}</span><span>${p.masks}</span><span>${p.falls}</span></p>`,
          )
          .join('')}</section>`,
    )
    .join('')}</div>`
}
export function supplyBearing(p: Runner, m: Match, now: number, yaw = p.yaw) {
  let closest = Infinity,
    heading = 0
  for (const [i, a] of pods.entries()) {
    if (a.item !== 'paint' || m.pickups[i] > now) continue
    const dx = a.x - p.x,
      dz = a.z - p.z,
      d = Math.hypot(dx, dz, p.y - a.y)
    if (d >= closest) continue
    closest = d
    heading = turn(Math.atan2(dx, -dz) - yaw)
  }
  if (!Number.isFinite(closest)) return 'Pods refilling…'
  const arrow = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][(Math.round((heading * 4) / Math.PI) + 8) % 8]
  return (
    'Paint  ' +
    arrow +
    '  ' +
    Math.max(1, Math.round(closest)) +
    ' m' +
    (p.y >= 2.9 ? '  ·  Ground level' : '')
  )
}
const icon = (shape: string) =>
  `<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.45">${shape}</svg>`
const symbols: Record<string, string> = {
  fire: '<circle cx="16" cy="16" r="11"/><path d="M16 1v9m0 12v9M1 16h9m12 0h9"/><circle cx="16" cy="16" r="2.6" fill="currentColor"/>',
  aim: '<circle cx="16" cy="16" r="11"/><circle cx="16" cy="16" r="3"/><path d="M16 5V1M16 27v4M5 16H1m26 0h4"/>',
  jump: '<path d="M6 15 16 5l10 10M16 6v21M6 27h20"/>',
  crouch: '<circle cx="21" cy="6" r="3"/><path d="M16 11 9 18l11 2 3 7M9 18l3 6-7 3m10-15 4 4h6"/>',
  reload: '<path d="M26 12a11 11 0 1 0 0 9M26 5v8h-8"/>',
  left: '<path d="m15 7-9 9 9 9M25 5v22"/>',
  right: '<path d="m17 7 9 9-9 9M7 5v22"/>',
}
const actions = Object.keys(symbols)
  .map(
    (a) =>
      `<button data-pb="${a}" aria-label="${a === 'right' || a === 'left' ? 'Peek ' : ''}${a}">${icon(symbols[a])}<span>${a === 'right' || a === 'left' ? 'Peek' : a}</span></button>`,
  )
  .join('')
const help = (touch: boolean) =>
  touch
    ? `<b>Left stick</b> Move · push up to sprint<br><b>Right side</b> Drag to look · hold and drag Fire<br><b>Aim / Crouch / Peek</b> Tap to toggle<br><b>Jump</b> Vault low cover or climb at a ladder`
    : `<b>WASD</b> Move &nbsp; <b>Shift</b> Sprint &nbsp; <b>C</b> Crouch<br><b>Mouse</b> Look &nbsp; <b>Left</b> Fire &nbsp; <b>Right</b> Aim<br><b>Q / E</b> Peek &nbsp; <b>R</b> Reload &nbsp; <b>Tab</b> Scores<br><b>Space</b> Jump, vault or climb at a ladder`
const clock = (ms: number) =>
  Math.floor(Math.ceil(ms / 1000) / 60) + ':' + String(Math.ceil(ms / 1000) % 60).padStart(2, '0')
function brief(m: Match, p: Runner | undefined) {
  return `<section class="pbBrief"><div class="pbKicker">Gull Harbour &nbsp; / &nbsp; Paintball</div><h1>Last Call</h1>
 <h3>${p ? 'You’re with ' + roster(m, p.team) : 'Spectating'} &nbsp; · &nbsp; ${m.players.length / 2} vs ${m.players.length / 2}</h3>
 <p>Most outs in <b>10 minutes</b> wins. One mask hit or three body hits sends a player back to base. Each out scores one point. Unlimited respawns.</p>
 <div class="pbKeys">${p ? help(phone()) : 'Follow the crew. Tap the field or press Space to change cameras. Use Scores to see who’s leading.'}</div>
 <p>Run over <b>paint pods</b> and gold upgrades. A tie goes to the next decisive out.</p>
 <strong>${m.story ? 'Beat SWAT to go home. Lose and the whole crew gets busted.' : 'Friendly match. Both teams return to the lobby.'}</strong></section>`
}
const liveHUD = () => `<div class="pbScore"><span></span><strong></strong><span></span></div>
 <button class="pbStats" data-pb="stats">Scores</button><button class="pbGear" data-act="settings" aria-label="Settings">⚙</button>
 <div class="pbStatus"><span></span><div></div></div>
 <div class="pbRounds"><small></small><strong></strong><span></span></div>
 <div class="pbAlert"></div><div class="pbHit"></div><div class="pbDirection"></div><div class="pbSplat"></div><div class="pbScope"></div><div class="pbReticle"><i></i></div>
 <div class="pbCount"></div><div class="pbTip"></div><div class="pbFeed"></div><div class="pbList"></div>
 <div class="pbTouch"><div class="pbStick" data-pb="move"><i></i></div>${actions}</div>`
export class PaintScreen {
  state?: RoomState
  m?: Match
  el?: HTMLElement
  player?: Runner
  seat = -1
  follow = 0
  mode = ''
  yaw = 0
  pitch = 0
  pad = neutralPad()
  private held = new Set<string>()
  private pointers = new Map<number, { x: number; z: number; a: string }>()
  private showScores = false
  private lastSent = -1000
  private prevShot = -1
  private prevMark = 0
  private prevLoad = 0
  private lastHit = 0
  private tick = ''
  private spoken = -1
  private lastBack = 0
  private id = 0
  private wait = 0
  private lastSound = 0
  constructor(
    private send: Send,
    private clock: () => number,
  ) {
    const stop = () => this.stop()
    addEventListener('blur', stop)
    document.addEventListener('visibilitychange', stop)
    document.addEventListener('pointerlockchange', () => {
      if (!document.pointerLockElement && this.m) this.stop()
    })
    addEventListener('keydown', (e) => this.key(e, true), true)
    addEventListener('keyup', (e) => this.key(e, false), true)
    addEventListener('pointermove', (e) => {
      if (!this.active()) return
      if (document.pointerLockElement === this.el && e.pointerType === 'mouse') {
        this.look(e.movementX, e.movementY, false)
        return
      }
      const v = this.pointers.get(e.pointerId)
      if (!v) return
      const dx = e.clientX - v.x,
        dy = e.clientY - v.z
      if (v.a === 'move') {
        const [x, y] = stickInput(dx, dy, false)
        this.pad.right = x
        this.pad.go = y
        this.pad.sprint = y > 0.83
        this.el!.querySelector<HTMLElement>('.pbStick i')!.style.transform =
          'translate(' + x * 36 + 'px,' + -y * 36 + 'px)'
      } else if (v.a === 'look' || v.a === 'fire') {
        this.look(dx, dy, e.pointerType !== 'mouse')
        v.x = e.clientX
        v.z = e.clientY
      }
    })
    const up = (e: PointerEvent) => {
      const item = this.pointers.get(e.pointerId)
      if (!item || !this.m) return
      this.pointers.delete(e.pointerId)
      if (item.a === 'move') {
        this.pad.go = this.pad.right = 0
        this.pad.sprint = false
        const stick = this.el?.querySelector<HTMLElement>('.pbStick i')
        if (stick) stick.style.transform = ''
      }
      if (item.a === 'fire') this.pad.fire = false
      if (e.pointerType === 'mouse') {
        if (e.button === 0) this.pad.fire = false
        if (e.button === 2) this.pad.aim = false
      }
      this.emit()
    }
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
    // Pointer events omit the second button in an aim-and-fire chord.
    const mouse = (e: MouseEvent) => {
      if (
        this.mode !== 'live' ||
        !this.player ||
        !this.active() ||
        !(document.pointerLockElement === this.el || this.pointers.size)
      )
        return
      if (e.type === 'mousedown' && (e.target as Element)?.closest?.('button')) return
      const fire = !!(e.buttons & 1),
        aim = !!(e.buttons & 2)
      if (fire === this.pad.fire && aim === this.pad.aim) return
      this.pad.fire = fire
      this.pad.aim = aim
      this.emit()
    }
    addEventListener('mousedown', mouse)
    addEventListener('mouseup', mouse)
  }
  private active() {
    return !!this.m && !!this.el && !document.hidden && !document.getElementById('overlay')?.textContent
  }
  private look(dx: number, dy: number, touch: boolean) {
    const [a, b] = touch ? touchLook(dx, dy, innerWidth, this.pad.aim) : [dx * 0.00238, -dy * 0.0022]
    const gain = touch ? 1 : this.pad.aim ? 0.44 : 1
    if (this.mode === 'film') {
      this.yaw = cap(this.yaw + a, -1.43, 1.43)
      this.pitch = cap(this.pitch + b, -0.72, 0.67)
      return
    }
    this.yaw = turn(this.yaw + a * gain)
    this.pitch = cap(this.pitch + b * gain, -1.38, 1.38)
  }
  private key(e: KeyboardEvent, down: boolean) {
    if (
      !this.active() ||
      e.altKey ||
      e.metaKey ||
      /INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement)?.tagName)
    )
      return
    const code = e.code
    if (this.mode === 'film') {
      if (down && code.startsWith('Arrow')) {
        e.preventDefault()
        this.look(
          code === 'ArrowLeft' ? -50 : code === 'ArrowRight' ? 50 : 0,
          code === 'ArrowUp' ? -42 : code === 'ArrowDown' ? 42 : 0,
          false,
        )
      }
      return
    }
    if (
      this.mode !== 'live' ||
      ![
        'KeyW',
        'KeyA',
        'KeyS',
        'KeyD',
        'ShiftLeft',
        'ShiftRight',
        'KeyQ',
        'KeyE',
        'KeyC',
        'ControlLeft',
        'Space',
        'KeyR',
        'Tab',
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
        'KeyF',
        'KeyZ',
      ].includes(code)
    )
      return
    if (code === 'Tab' && !document.pointerLockElement && document.activeElement?.tagName === 'BUTTON') return
    e.stopImmediatePropagation()
    e.preventDefault()
    if (down) this.held.add(code)
    else this.held.delete(code)
    if (e.repeat) return
    const h = (v: string) => Number(this.held.has(v))
    this.pad.go = h('KeyW') - h('KeyS')
    this.pad.right = h('KeyD') - h('KeyA')
    this.pad.sprint = !!(h('ShiftLeft') || h('ShiftRight'))
    this.pad.lean = h('KeyE') - h('KeyQ')
    if (code === 'KeyC' && down) this.pad.crouch = !this.pad.crouch
    if (code === 'ControlLeft') this.pad.crouch = down
    if (code === 'Space' && down) {
      if (!this.player) {
        this.follow++
        return
      }
      this.pad.jump = true
    }
    if (code === 'KeyR' && down) this.pad.reload = true
    if (code === 'KeyF') this.pad.fire = down
    if (code === 'KeyZ') this.pad.aim = down
    if (code === 'Tab') this.showScores = down
    this.emit()
  }
  private down(e: PointerEvent) {
    if (!this.active()) return
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-pb],button')
    if (b && !b.dataset.pb) return
    if (this.mode !== 'live' && this.mode !== 'film') return
    const mouse = e.pointerType === 'mouse'
    let a = b?.dataset.pb || (mouse && this.mode === 'live' && e.button === 0 ? 'fire' : 'look')
    if (a === 'stats') {
      this.showScores = !this.showScores
      return
    }
    if (mouse && e.button === 2) this.pad.aim = true
    if (this.mode === 'live' && !this.player && !b) {
      this.follow++
      return
    }
    if (this.mode === 'live' && mouse && !b && !document.pointerLockElement) {
      try {
        this.el!.requestPointerLock()?.catch(() => {})
      } catch {}
    }
    if (a === 'aim' || a === 'crouch') this.pad[a] = !this.pad[a]
    if (a === 'jump' || a === 'reload' || a === 'fire') this.pad[a] = true
    if (a === 'left' || a === 'right') {
      const d = a === 'left' ? -1 : 1
      this.pad.lean = this.pad.lean === d ? 0 : d
    }
    this.pointers.set(e.pointerId, { x: e.clientX, z: e.clientY, a })
    if (!mouse)
      try {
        this.el!.setPointerCapture(e.pointerId)
      } catch {}
    this.emit()
  }
  private emit() {
    if (this.mode !== 'live' || !this.player?.hp || !this.active()) return
    this.lastSent = performance.now()
    this.send('paint', { ...this.pad, yaw: this.yaw, pitch: this.pitch })
    this.pad.jump = this.pad.reload = false
  }
  private stop(flush = true) {
    this.held.clear()
    this.pointers.clear()
    this.pad = neutralPad()
    this.showScores = false
    const stick = this.el?.querySelector<HTMLElement>('.pbStick i')
    if (stick) stick.style.transform = ''
    if (this.m && flush) this.emit()
  }
  set(s: RoomState | null, me: string, ui: HTMLElement) {
    if (!s?.paint || s.phase !== 'PAINTBALL') {
      if (this.m) {
        if (document.pointerLockElement === this.el) document.exitPointerLock()
        this.m = this.player = this.state = undefined
        this.el?.remove()
        this.el = undefined
        this.mode = ''
        this.stop()
        this.spoken = -1
        this.prevMark = this.prevShot = this.lastHit = this.lastBack = 0
        stopStreetLine()
      }
      return false
    }
    const m = (this.m = s.paint),
      seat = (this.seat = names.indexOf(me)),
      now = this.clock()
    this.state = s
    const p = (this.player = m.players.find((a) => a.seat === seat))
    if (!this.el?.isConnected) {
      ui.innerHTML = '<div id="lastCall" role="region" aria-label="Last Call paintball"></div>'
      this.el = ui.firstElementChild as HTMLElement
      this.el.oncontextmenu = (e) => e.preventDefault()
      this.el.onpointerdown = (e) => this.down(e)
    }
    const el = this.el
    const mode = m.finish ? 'final' : now < m.intro ? 'film' : now < m.go - COUNTDOWN ? 'brief' : 'live'
    const q = (v: string) => el.querySelector<HTMLElement>(v)!
    if (this.mode !== mode) {
      this.stop(false)
      this.mode = mode
      this.tick = ''
      this.wait = 0
      this.prevLoad = 0
      this.showScores = false
      this.follow = 0
      el.className = 'pbMode-' + mode + (phone() ? ' pbMobile' : '') + (p ? '' : ' pbWatching')
      el.style.setProperty('--team', teamColor[p?.team ?? 0])
      if (mode !== 'live' && document.pointerLockElement === el) document.exitPointerLock()
      if (mode !== 'film') stopStreetLine()
      const skip = p
        ? '<button data-act="skip" class="pbSkip yellow"></button>'
        : '<div class="pbWatchClock"></div>'
      if (mode === 'brief') el.innerHTML = brief(m, p) + skip
      if (mode === 'film') {
        el.innerHTML =
          '<div class="pbCaption" role="status"></div><div class="pbFade"></div><div class="pbPan"></div>' +
          skip
        this.yaw = this.pitch = 0
      }
      if (mode === 'live') {
        el.innerHTML = liveHUD()
        this.yaw = p?.yaw ?? 0
        this.pitch = p?.pitch ?? 0
        this.wait = now + 6500
      }
      if (mode === 'final') {
        const won = p?.team === m.winner
        sound(won ? 'podium' : 'tagged')
        el.innerHTML = `<div class="pbFinal"><div class="pbKicker">Last Call ${m.overtime ? '· Overtime' : ''}</div><h1>${roster(m, m.winner)} win</h1><strong>${m.story ? (m.winner ? 'The crew got busted.' : 'You’re free to go home.') : 'Friendly match complete.'}</strong>${board(m, seat)}<p></p></div>`
      }
    }
    const set = (a: string, v: string) => {
      const t = q(a)
      if (t.textContent !== v) t.textContent = v
    }
    if (mode === 'final') {
      set(
        '.pbFinal>p',
        (m.story ? (m.winner ? 'Recap' : 'Back to town') : 'Back to lobby') +
          ' in ' +
          Math.max(0, Math.ceil((m.finish - now) / 1000)) +
          's',
      )
      return true
    }
    if (mode === 'film' || mode === 'brief') {
      const next = mode === 'film' ? m.intro : m.go - COUNTDOWN
      if (p) {
        const ready = m.ready.includes(seat)
        q('.pbSkip').toggleAttribute('disabled', ready)
        set(
          '.pbSkip',
          (ready ? 'Waiting for the crew' : mode === 'film' ? 'Skip scene' : 'Ready') +
            ' · ' +
            Math.max(0, Math.ceil((next - now) / 1000)) +
            's',
        )
      } else
        set(
          '.pbWatchClock',
          (mode === 'film' ? 'Briefing' : 'Countdown') +
            ' in ' +
            Math.max(0, Math.ceil((next - now) / 1000)) +
            's',
        )
      if (mode === 'brief') return true
      const t = now - m.start
      const i = script.findLastIndex((line) => t >= line[0])
      if (i !== this.spoken) {
        this.spoken = i
        const line = script[i],
          speaker = line?.[1] === 'Crew' ? names[m.recipient] : 'SWAT'
        set('.pbCaption', line?.[2] && i > 0 ? speaker + '   “' + line[2] + '”' : '')
        if (i === 0) phoneSound(false, 0.93)
        if (i === 1) phoneSound(true, 0.86)
        if (line?.[2] && i > 0) void streetLine(line[2], speaker, speaker === 'SWAT' ? 1 : m.recipient)
      }
      set(
        '.pbPan',
        t >= 24000 && t < 36000
          ? phone()
            ? 'Drag to look around'
            : 'Drag or use the arrow keys to look around'
          : '',
      )
      q('.pbFade').style.opacity = String(cap((t - 45600) / 1220, 0, 1))
      return true
    }
    if (!this.active()) {
      this.stop()
      return true
    }
    if (p && this.lastBack && !p.back) {
      this.stop(false)
      this.yaw = p.yaw
      this.pitch = p.pitch
    }
    this.lastBack = p?.back ?? 0
    if (performance.now() - this.lastSent > 45) {
      const h = (a: string) => Number(this.held.has(a))
      this.look(29 * (h('ArrowRight') - h('ArrowLeft')), 25 * (h('ArrowDown') - h('ArrowUp')), false)
      this.emit()
    }
    const players = m.players,
      view = p || players[this.follow % players.length],
      mine = players.indexOf(view)
    const diff = m.go - now,
      pre = diff > 0,
      down = !view.hp
    const left = m.overtime ? 'OT' : pre ? '10:00' : clock(Math.max(0, m.end - now))
    set('.pbScore span:first-child', 'Crew ' + m.score[0])
    set('.pbScore span:last-child', m.score[1] + ' ' + roster(m, 1))
    set('.pbScore strong', left)
    const counter = pre ? String(Math.ceil(diff / 1000)) : diff > -665 ? 'GO' : ''
    if (this.tick !== counter) {
      this.tick = counter
      if (counter) paintSound(counter === 'GO' ? 'go' : 'tick')
      set('.pbCount', counter)
    }
    el.classList.toggle('pbDown', down)
    el.classList.toggle('pbZoom', !!this.pad.aim && !!p && !down)
    for (const a of ['aim', 'crouch', 'left', 'right'] as const)
      q('[data-pb=' + a + ']').classList.toggle(
        'on',
        a === 'left' ? this.pad.lean < 0 : a === 'right' ? this.pad.lean > 0 : this.pad[a],
      )
    set('.pbStatus>span', (p ? '' : 'Watch · ') + who(view) + '  /  ' + roster(m, view.team))
    const health = q('.pbStatus>div')
    if (health.dataset.hp !== String(view.hp)) {
      health.innerHTML = [1, 2, 3].map((k) => '<i class="' + (view.hp >= k ? 'full' : '') + '"></i>').join('')
      health.dataset.hp = String(view.hp)
    }
    const low = view.ammo + view.stock <= 18 && !down
    el.classList.toggle('pbLow', low)
    set(
      '.pbRounds small',
      view.load
        ? 'Reloading'
        : (view.lens ? 'Optic · ' : '') +
            (view.barrel ? 'Barrel · ' : '') +
            (view.hopper ? 'Hopper' : 'Paint'),
    )
    const rounds = q('.pbRounds')
    rounds.style.setProperty(
      '--fill',
      Math.round(100 * (view.load ? cap(1 - (view.load - now) / 1470, 0, 1) : view.ammo / mag(view))) + '%',
    )
    set('.pbRounds strong', String(view.ammo))
    set('.pbRounds span', ' / ' + view.stock)
    const tagged = m.marks.findLast((a) => a.who === mine && a.target >= 0 && a.at > now - 730)
    if (tagged && tagged.id !== this.prevMark) {
      this.prevMark = tagged.id
      paintSound(tagged.out ? 'out' : 'tag')
      this.lastHit = now
    }
    q('.pbHit').style.opacity = String(cap(1 - (now - this.lastHit) / 260, 0, 1))
    q('.pbSplat').style.opacity = String(view.hurt ? cap(1 - (now - view.hurt) / 420, 0, 0.76) : 0)
    const attacker = players[view.by],
      arc = q('.pbDirection')
    arc.style.opacity = String(attacker && !down ? cap((view.hurt + 1100 - now) / 470, 0, 1) : 0)
    if (attacker && !down && view.hurt + 1100 > now)
      arc.style.transform =
        'translate(-50%,-50%) rotate(' +
        (Math.atan2(attacker.x - view.x, view.z - attacker.z) - (p ? this.yaw : view.yaw)) +
        'rad)'
    if (view.fire && view.fire !== this.prevShot) {
      this.prevShot = view.fire
      paintSound('fire')
    }
    if (view.load && view.load !== this.prevLoad) {
      this.prevLoad = view.load
      paintSound('load')
    }
    if (now > this.lastSound + 118) {
      const near = players.find(
        (a) =>
          a !== view &&
          a.fire > this.lastSound &&
          a.fire > now - 135 &&
          Math.hypot(a.x - view.x, a.z - view.z) < 33,
      )
      if (near) {
        this.lastSound = now
        paintSound(
          'near',
          cap(
            ((near.x - view.x) * Math.cos(view.yaw) + (near.z - view.z) * Math.sin(view.yaw)) * 0.09,
            -1,
            1,
          ),
        )
      }
    }
    const got = pods[view.got]
    set(
      '.pbAlert',
      down
        ? (view.mask ? 'Mask hit' : 'Tagged out') +
            ' by ' +
            (players[view.by] ? who(players[view.by]) : 'a rival') +
            ' · Respawn ' +
            Math.max(1, Math.ceil((view.back - now) / 1000))
        : tagged
          ? tagged.out
            ? '+1  ' + (tagged.mask ? 'Mask hit' : 'Out') + ' · ' + who(players[tagged.target])
            : 'Hit'
          : got && now - view.tag < 2100
            ? {
                paint: '+48 paint',
                lens: 'Zoom optic',
                barrel: 'Precision barrel',
                hopper: '36-ball hopper',
              }[got.item]
            : view.load
              ? 'Reloading…'
              : view.ammo === 0
                ? 'Empty · Find a paint pod'
                : view.safe > now && !pre
                  ? 'Protected until you fire'
                  : '',
    )
    set(
      '.pbTip',
      !p
        ? phone()
          ? 'Tap to follow another player'
          : 'Click or Space to switch player'
        : pre
          ? roster(m, view.team) + '  ·  ' + (phone() ? 'Drag to look' : 'Click to lock mouse')
          : low
            ? supplyBearing(view, m, now, this.yaw)
            : m.overtime
              ? 'Overtime · Next decisive out wins'
              : stairNear(view)
                ? (phone() ? 'Jump' : 'Space') + ' · Climb the ladder'
                : now < this.wait && !phone()
                  ? 'WASD move   /   Click fire   /   Right click aim   /   R reload'
                  : '',
    )
    const out = m.marks.findLast((a) => a.out && a.at > now - 2800)
    set('.pbFeed', out ? who(players[out.who]) + '  ›  ' + who(players[out.target]) : '')
    if (this.showScores) {
      const id = m.score.join('-') + '-' + players.map((q) => q.masks).join('-')
      if (q('.pbList').dataset.key !== id) {
        q('.pbList').innerHTML = board(m, seat)
        q('.pbList').dataset.key = id
      }
    } else if (q('.pbList').childElementCount) {
      q('.pbList').replaceChildren()
      delete q('.pbList').dataset.key
    }
    return true
  }
}
