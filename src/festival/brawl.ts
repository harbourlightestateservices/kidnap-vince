import { cabinetLayout, cabinetControls, monitor, consoleTop } from './arcade-cabinet'
import { keys as gameKeys } from '../bindings'
import { harbours, spouts } from '../../shared/festival/brawl-docks'
import {
  arena,
  canVault,
  canFinish,
  pickup,
  rising,
  springRest,
  type BrawlState,
  type Fighter,
} from '../../shared/festival/brawl'
import type { GameView, TouchPoint } from './view'
import {
  background,
  box,
  camera,
  clamp,
  cream,
  disk,
  docks,
  framing,
  gold,
  grad,
  ink,
  label,
  mint,
  mix,
  path,
  pink,
  stroke,
  tau,
  waves,
  type Brush,
  type Camera,
  type Frame,
  type Framing,
  type Scenery,
} from './brawl-stage'
import {
  damageTone,
  effect,
  fighter,
  marker,
  markerSpot,
  nick,
  paint,
  portrait,
  shade,
  victory,
  type Effect,
  type Position,
} from './brawl-fighters'

type Key = 'jab' | 'smash' | 'dash' | 'jump'
type Pad = Key | 'stick'
interface Button extends Position {
  r: number
  id: Pad
}
interface Finger {
  id: Pad
  dx: number
  dy: number
  flick: boolean
}
const keys: Record<string, Key> = {
  KeyJ: 'jab',
  KeyE: 'jab',
  KeyK: 'smash',
  Space: 'jump',
  KeyW: 'jump',
  ArrowUp: 'jump',
  KeyF: 'dash',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
}
const captions: Record<Key, string> = { jab: 'JAB', smash: 'SMASH', jump: 'JUMP', dash: 'DODGE' }
const colors: Record<Key, string> = { jab: gold, smash: pink, jump: mint, dash: '#bdadff' }

export function controls(w: number, h: number): Button[] {
  const small = h < 408
  const r = small ? 23.5 : clamp(w * 0.083, 25, 33)
  const far = w - r - (small ? 12 : 18),
    near = far - 2 * r - (small ? 10 : 14)
  const low = h - r - (small ? 9 : 16),
    top = low - 2 * r - (small ? 10 : 14)
  const sr = small ? 40 : clamp(w * 0.135, 44, 58)
  return [
    { id: 'stick', x: sr + (small ? 17 : 22), y: (low + top) * 0.5, r: sr },
    { id: 'dash', x: near, y: top, r },
    { id: 'jump', x: far, y: top, r },
    { id: 'jab', x: near, y: low, r },
    { id: 'smash', x: far, y: low, r },
  ]
}

function glyph(c: Brush, id: Key, x: number, y: number, r: number) {
  c.save()
  c.translate(x, y)
  c.scale(r / 14, r / 14)
  c.lineWidth = 3
  c.lineJoin = 'round'
  c.lineCap = 'round'
  if (id === 'jab') {
    path(c, ink, [-11, 2, -10, -5, -6, -9, 9, -8, 12, -5, 12, 2, 8, 6, -7, 6])
    box(c, -7, 7, 15, 4, 1, ink)
    stroke(c, gold, 1.8, [-10, -2, -4, -2, 0, 2])
  } else if (id === 'smash') {
    path(c, ink, [-12, 9, -1, -2, 0, -8, 6, -13, 13, -6, 8, 0, 3, 2, -8, 13])
    stroke(c, pink, 2, [1, -8, 8, -1])
    stroke(c, ink, 2.5, [-9, -6, -5, -5])
    stroke(c, ink, 2.5, [-5, -11, -4, -8])
  } else if (id === 'jump') {
    for (const y of [0, 9]) stroke(c, ink, 4.4, [-9, y, 0, y - 9, 9, y])
  } else {
    path(c, ink, [-10, -10, 4, -10, 12, 0, 4, 10, -10, 10, -3, 0])
    stroke(c, '#bdadff', 3, [-8, 0, 4, 0])
  }
  c.restore()
}

function touchPanel(f: Frame, pressed: Set<Pad>, stick?: Finger) {
  const {
    ctx: c,
    w,
    h,
    event: { data: d },
    me,
    time: t,
  } = f
  const p = d.fighters[me]
  const vault = canVault(p, t)
  const counter = t < (p.counterUntil ?? -Infinity)
  const ready = d.fighters.some((q) => canFinish(q, me, t))
  for (const { x, y, r, id } of controls(w, h)) {
    const down = pressed.has(id)
    if (id === 'stick') {
      disk(c, x, y, r + 4, '#0e193ca9', '#fff3c687', 2)
      disk(c, x, y, r * 0.83, '#253761a6', '#7ddcfa74', 1.8)
      c.save()
      c.translate(x, y)
      for (let k = 0; k < 4; k++) {
        const wide = k % 2 ? 6 : 10
        path(c, k % 2 ? '#82c3de' : cream, [r * 0.5, -wide, r * 0.5, wide, r * 0.77, 0])
        c.rotate(tau / 4)
      }
      c.restore()
      const dx = (stick?.dx ?? 0) * r * 0.61,
        dy = (stick?.dy ?? 0) * r * 0.61
      disk(c, x + dx, y + dy + 4, r * 0.415, '#101428')
      disk(c, x + dx, y + dy, r * 0.415, down ? mint : cream, ink, 2.4)
      disk(c, x + dx, y + dy - r * 0.1, r * 0.28, '#ffffff6c', undefined, 0, r * 0.21)
      continue
    }
    const waiting = id === 'dash' ? Math.max(0, (p.dashAt - t) / 1150) : 0
    const spent =
      (id === 'jump' && p.deck < 0 && !p.air && !vault) || (id === 'dash' && p.deck < 0 && !p.airDash)
    const disabled = spent || waiting > 0
    const color = disabled ? '#91a1ba' : colors[id]
    const yy = y + (down ? 4 : 0)
    if ((id === 'jump' && vault) || (id === 'smash' && (ready || counter)) || (id === 'jab' && counter))
      disk(c, x, yy, r + 5, counter || vault ? mint : gold)
    disk(c, x, y + 4, r + 2, '#071426', '#08172b', 2.6)
    disk(c, x, y + 5, r - 1, disabled ? '#414967' : '#6d374d')
    disk(c, x, yy, r, color, ink, 3)
    disk(c, x, yy - r * 0.08, r * 0.855, '#ffffff15', '#fffbd87e', 1.8, r * 0.823)
    if (waiting > 0) {
      c.beginPath()
      c.arc(x, y, r * 0.95, -tau / 4, -tau / 4 + tau * (1 - waiting))
      c.lineWidth = 3.7
      c.strokeStyle = mint
      c.stroke()
    }
    const sy = yy - r * 0.225
    if (waiting > 0) label(c, (waiting * 1.15).toFixed(1), x, sy, r * 0.61, ink)
    else glyph(c, id, x, sy, r * 0.466)
    const text =
      id === 'jump' && vault
        ? 'VAULT'
        : id === 'jab' && rising(p, t)
          ? 'UPPER'
          : id === 'smash' && p.deck < 0 && stick && stick.dy > 0.6
            ? 'DIVE'
            : captions[id]
    label(c, text, x, yy + r * 0.39, r * 0.465, ink, r * 1.57)
    if (id === 'jump') {
      const count = p.deck >= 0 ? 2 : p.air ? 1 : 0
      for (let i = 0; i < 2; i++)
        disk(c, x + (i - 0.5) * 12, yy - r * 0.97, 4, count > i ? cream : ink, ink, 1.6)
    }
  }
}

const shortcuts = [
  ['KeyA', 'MOVE'],
  ['Space', 'JUMP ×2'],
  ['KeyJ', 'JAB'],
  ['KeyK', 'SMASH'],
  ['KeyF', 'DODGE'],
  ['KeyS', 'DROP'],
]
function keyPanel(f: Frame, l: Framing, pressed: Set<Pad>) {
  const { ctx: c, w, h } = f
  const compact = l.short || w < 760
  const rail = compact ? 44 : 68
  const width = Math.min(w - 8, 1025)
  const slot = width / shortcuts.length
  const row = h - rail * 0.48
  c.fillStyle = '#0e173459'
  box(c, 5, h - rail + 2, w - 10, rail, 13, c.fillStyle)
  const p = f.event.data.fighters[f.me]
  shortcuts.forEach(([code, title], j) => {
    const x = w / 2 - width / 2 + j * slot + slot * 0.5
    const id = keys[code]
    const key = (gameKeys.label(code) + (code === 'KeyA' ? ' ' + gameKeys.label('KeyD') : '')).toUpperCase()
    if (id === 'jab' && rising(p, f.time)) title = 'UPPER'
    if (id === 'jump' && canVault(p, f.time)) title = 'VAULT'
    const highlighted = pressed.has(id)
    const color = id ? colors[id] : cream
    const kw = Math.min(slot - 6, Math.max(23, 10 + key.length * 8))
    const kh = compact ? 19 : 26
    const split = slot < 100 || kw > slot * 0.34
    const keyX = split ? x : x - slot * 0.28,
      keyY = split ? row - (compact ? 11 : 13) : row
    box(c, keyX - kw / 2, keyY - kh / 2 + 2, kw, kh, 4, ink, color, 1.2)
    box(c, keyX - kw / 2, keyY - kh / 2 + (highlighted ? 2 : 0), kw, kh, 4, highlighted ? cream : color)
    label(c, key, keyX, keyY, compact ? 11 : 13, ink, kw - 3, undefined, true)
    if (id === 'dash' && p.dashAt > f.time) {
      const k = clamp(1 - (p.dashAt - f.time) / 1150)
      box(c, keyX - kw / 2, keyY + kh / 2 - 3, kw, 4, 2, ink)
      box(c, keyX - kw / 2, keyY + kh / 2 - 3, kw * k, 4, 2, mint)
    }
    label(
      c,
      title,
      split ? x : x + slot * 0.13,
      split ? row + (compact ? 10 : 14) : row,
      compact ? 13 : 17,
      highlighted ? color : cream,
      slot * (split ? 0.9 : 0.52),
    )
  })
}

function scoreboard(f: Frame, a: Camera) {
  const {
    ctx: c,
    w,
    time: t,
    me,
    event: { data: d },
  } = f
  const h = a.hud
  const alive = d.fighters.flatMap((p, i) => (p.out >= 0 ? [i] : []))
  const width = Math.min(w - 8, alive.length * 208)
  const slot = width / alive.length
  const narrow = slot < 99 && !a.short
  const row = h * 0.48
  c.fillStyle = grad(c, 0, h + 8, '#0f1538', '#1b2044f6', '#392661b0', '#3f285900')
  c.fillRect(0, 0, w, h + 8)

  alive.forEach((i, k) => {
    const p = d.fighters[i],
      hero = i === me || (me < 0 && i === f.follow)
    const x = w / 2 - width / 2 + slot * (k + 0.5),
      color = paint(i)
    const r = narrow ? Math.min(slot * 0.273, h * 0.184) : Math.min(slot * 0.14, h * 0.326)
    const fx = narrow ? x : x - slot * 0.418 + r,
      fy = narrow ? h * 0.241 : row
    const textX = narrow ? x : x + r + slot * 0.03
    const available = narrow ? slot - 5 : slot * 0.84 - 2 * r
    const place = alive.length - d.order.indexOf(i)
    const hurt = t - p.hitAt < 185 && !f.reduced
    const size = narrow ? h * 0.25 : Math.min(slot * 0.21, h * 0.418)
    const top = narrow ? h * 0.561 : h * 0.297
    const bottom = narrow ? h * 0.79 : h * 0.651
    c.save()
    if (p.out) c.globalAlpha = 0.59
    if (hero || hurt) {
      const wide = slot * 0.455
      path(c, hero ? '#ffffb71c' : '#ff97764d', [
        x - wide,
        0,
        x + wide,
        0,
        x + wide - 3,
        h * 0.93,
        x - wide + 3,
        h * 0.93,
      ])
      stroke(c, hurt ? pink : gold, 3, [x - wide, h * 0.949, x + wide, h * 0.949])
    }
    disk(c, fx, fy, r + 2.4, hero ? gold : color)
    portrait(f, i, fx, fy, r)
    if (p.out) {
      stroke(c, pink, 3.5, [fx - r * 0.69, fy - r * 0.71, fx + r * 0.69, fy + r * 0.71])
      stroke(c, pink, 3.5, [fx + r * 0.69, fy - r * 0.71, fx - r * 0.69, fy + r * 0.71])
    }
    const title = i === me ? 'YOU' : nick(i).toUpperCase()
    const score = p.out ? '#' + place : p.damage + '%'
    label(
      c,
      title,
      textX,
      top,
      narrow ? h * 0.149 : a.short ? 11 : Math.min(17, h * 0.25),
      hero ? gold : color,
      available,
    )
    label(
      c,
      score,
      textX,
      bottom,
      size * (hurt ? 1.18 : 1),
      p.out ? cream : damageTone(p.damage),
      available,
      ink,
    )
    c.restore()
  })
}

function hints(f: Frame, a: Camera) {
  const {
    w,
    ctx: c,
    touch,
    time: t,
    event: { data: d },
    me,
  } = f
  if (d.endAt || t < 0) return
  const p = d.fighters[me]
  const live = d.fighters.filter((q) => !q.out).length
  const fallen = d.order.at(-1),
    victim = fallen === undefined ? undefined : d.fighters[fallen]
  const latest = victim && t - victim.out < 1360
  const watching = !p || p.out !== 0
  const remain = live + ' afloat'
  let hint = '',
    color = cream
  if (!watching && canVault(p, t, a.scene.decks[0].half)) {
    hint = touch ? 'Steer in + Vault!' : gameKeys.prompt('Steer in + Space to vault!')
    color = mint
  } else if (!watching && t < (p.counterUntil ?? -Infinity)) {
    hint = touch ? 'Perfect dodge · Turn and hit back!' : gameKeys.prompt('Perfect dodge · Turn and press J or K!')
    color = mint
  } else if (latest) {
    const last = victim.last
    const canClaim = last >= 0 && victim.out - victim.hitAt < 4400
    hint = canClaim ? nick(last) + ' knocked out ' + nick(fallen!) : nick(fallen!) + ' went overboard'
    color = gold
  } else if (watching) hint = (p ? 'Out · ' : 'Watching · ') + remain
  else if (p.y < 0 || (p.deck < 0 && Math.abs(p.x) > a.scene.decks[0].half)) {
    hint = p.air
      ? 'Jump again and steer back'
      : p.airDash && p.dashAt < t
        ? 'Dodge toward the dock!'
        : 'Steer back toward the dock'
    color = gold
  } else if (d.jetAt - t < 1750 && d.jetAt > t) {
    const jets = spouts(d)
    hint = jets.length > 1 ? 'Twin jets · Middle lane is clear' :
      jets[0].top < 100 ? 'Low wave · Jump the stripe!' : 'Geyser! Clear the red stripe'
    color = gold
  } else if (t - (p.spikeAt ?? -Infinity) < 870) {
    hint = 'Spike! Steer back on the bounce'
    color = mint
  } else if (t - (p.counterAt ?? -Infinity) < 710 || t - (p.comboAt ?? -Infinity) < 710) {
    hint =
      (p.comboAt ?? -Infinity) >= (p.counterAt ?? -Infinity) ? 'Combo! +5 damage' : 'Counter! +5 damage'
    color = mint
  } else if (t - (p.vaultAt ?? -Infinity) < 720) {
    hint = 'Dock vault! Steer in to land'
    color = mint
  } else if (d.fighters.some((q) => canFinish(q, me, t))) {
    hint = touch ? 'Smash the gold target for +5!' : gameKeys.prompt('Press K on the gold target for +5!')
    color = gold
  } else if (t - p.healAt < 1210) {
    hint = 'Life ring · Damage reduced'
    color = mint
  } else if (a.scene.tide > 0.81) hint = 'Sudden death · Stay in the middle!'
  else if (t >= 23700 && t < 27800) hint = 'High tide · Docks are shrinking!'
  else if (pickup(d, t) && t - d.ringAt < 3300) hint = 'Grab the ring to heal 28%'
  else if (t < 3400) hint = 'Higher damage sends you farther'
  else if (t < 6050)
    hint = touch ? 'Jump + Jab for an uppercut' : gameKeys.prompt('Jump with Space, then J to uppercut')
  else if (t < 7900)
    hint = touch ? 'Hold Jab to keep punching' : gameKeys.prompt('Hold J to keep punching')
  else if (t > 16600 && t < 20700)
    hint = touch ? 'Down + Smash to spike a jumper' : gameKeys.prompt('Over a jumper? Hold S and press K to spike')
  else if (t > 11600 && t < 15500)
    hint = touch ? 'Dodge into a swing to counter' : gameKeys.prompt('Press F into a swing to counter')
  else if (t > 21000 && t < 23500)
    hint = touch ? 'Last chance · Steer in and Jump at the lip' : 'Steer in and jump to vault the edge'
  else hint = remain + (p.kos ? ' · ' + p.kos + (p.kos === 1 ? ' KO' : ' KOs') : '')
  const size = a.short ? 12 : a.portrait ? 14 : 16
  const yy = a.hud + (a.short ? 10 : a.portrait ? 17 : 21)
  const max = w * (a.portrait ? 0.91 : 0.67)
  label(c, hint, w / 2, yy, size, color, max, ink, true)
}

// Reuse the cabinet console after a knockout. Players still fighting
// keep their controls in exactly the same place.
function resultsPanel(f: Frame, panel: ReturnType<typeof cabinetLayout>) {
  const { ctx: c, w, event: { data: d } } = f
  const seats = d.fighters.filter((q) => q.out >= 0).length
  const placed = d.winner >= 0 ? [...d.order, d.winner] : d.order
  const y = panel.lip + panel.panel * 0.57
  if (!placed.length) {
    label(c, 'WATCHING  ·  ' + seats + ' AFLOAT', w * 0.5, y, 17, gold)
    return
  }
  const slot = Math.min((w - 12) / placed.length, 138)
  const height = Math.min(60, panel.panel * 0.68)
  placed.forEach((i, k) => {
    const x = w * 0.5 + (k + 0.5 - placed.length / 2) * slot
    const winner = i === d.winner
    box(c, x - slot * 0.46, y - height / 2, slot * 0.92, height, 6, ink, winner ? gold : paint(i), 1.5)
    label(c, winner ? 'WIN' : '#' + (seats - k), x, y - height * 0.2, height * 0.37, gold)
    label(c, i === f.me ? 'YOU' : nick(i).toUpperCase(), x, y + height * 0.2, height * 0.33, cream, slot * 0.81)
  })
}

interface Body extends Position {
  jump: number
  land: number
  hit: number
  heal: number
  ko: number
  damage: number
}
function pose(p: Fighter): Body {
  return {
    x: p.x,
    y: p.y,
    jump: p.jumpAt,
    land: p.landAt,
    hit: p.hitAt,
    heal: p.healAt,
    ko: p.out,
    damage: p.damage,
  }
}

function animation() {
  let backdrop: Scenery | undefined
  let last = -100000
  let pan = 0,
    zoom = 1,
    rise = 0
  let actors: Body[] = []
  let flashes: Effect[] = []
  let win = -1,
    jet = -1
  return (f: Frame) => {
    const {
      ctx: c,
      w,
      h,
      time: t,
      me,
      low,
      reduced,
      touch,
      event: { data: d, elapsed },
    } = f
    const l = framing(w, h, touch)
    const key = [w, h, low, touch, d.layout].join('/')
    if (!backdrop || key !== backdrop.key) {
      const dpr = low ? 1 : Math.min(1.62, globalThis.devicePixelRatio || 1)
      backdrop = background(l, dpr, key, d.layout)
    }
    c.lineCap = c.lineJoin = 'round'
    const dt = t - last
    const snap = dt < -105 || dt > 450 || d.fighters.length !== actors.length
    if (snap) {
      actors = d.fighters.map(pose)
      flashes = []
    }
    flashes = flashes.filter((k) => t - k.at < 1000)
    const ease = snap ? 1 : 1 - Math.exp(-clamp(dt, 0, 99) / 34)
    // Extrapolate at most one network packet and ease the residual error.
    const predict = clamp(t - elapsed, 0, 55) * 0.001
    const live = d.fighters.flatMap((p, i) => (p.out === 0 ? [i] : []))
    let cue: Parameters<Frame['sound']>[0] | undefined,
      priority = -1
    const emit = (kind: NonNullable<typeof cue>, weight: number) => {
      if (priority < weight) {
        cue = kind
        priority = weight
      }
    }
    d.fighters.forEach((p, i) => {
      const a = actors[i]
      if (p.out < 0) return
      const mixNow = p.out || Math.abs(p.x - a.x) > 155 ? 1 : ease
      a.x = mix(a.x, p.x + predict * p.vx, mixNow)
      a.y = mix(a.y, p.y + predict * p.vy, mixNow)
      const show = (kind: Effect['kind'], at: number, y: number, amount = 0) => {
        flashes.push({ x: p.x, y, i, kind, at, amount, dir: Math.sign(p.vx) })
      }
      if (p.out && !a.ko) {
        show('ko', p.out, p.y + 17)
        emit(i === me ? 'bad' : 'good', 4)
      }
      if (a.jump !== p.jumpAt) {
        const spring = d.springs.some((end) => Math.abs(end - springRest - p.jumpAt) < 2)
        show(spring ? 'spring' : 'launch', p.jumpAt, p.y - 6)
        if (spring || i === me) emit(spring ? 'go' : 'tap', 1)
      }
      if (a.land !== p.landAt && !p.out) show('land', p.landAt, p.y - 4)
      if (a.hit !== p.hitAt) {
        const amount = p.impact ?? Math.max(0, p.damage - a.damage)
        show(amount > 15 ? 'smash' : 'jab', p.hitAt, p.y + 39, amount)
        emit(i === me ? 'bad' : 'hit', i === me ? 3 : 1)
      }
      if (a.heal !== p.healAt) {
        show('heal', p.healAt, p.y + 43, p.healed ?? Math.max(0, a.damage - p.damage))
        emit('good', 3)
      }
      a.jump = p.jumpAt
      a.land = p.landAt
      a.hit = p.hitAt
      a.heal = p.healAt
      a.ko = p.out
      a.damage = p.damage
    })
    if (t > d.jetAt - 1400 && t < d.jetAt && jet !== d.jetAt) {
      emit('go', 1)
      jet = d.jetAt
    }
    if (d.winner >= 0 && d.winner !== win) {
      win = d.winner
      emit(win === me ? 'win' : 'good', 5)
    }
    if (cue && t >= 0) f.sound(cue)
    const cameraTime = d.endAt ? Math.min(elapsed, d.endAt - 2100) : Math.max(0, t)
    if (d.winner >= 0 && d.fighters[d.winner].deck < 0) {
      // A decisive airborne hit can end the simulation before landing.
      // Finish that arc on the closest dock for the celebration.
      const p = d.fighters[d.winner],
        actor = actors[d.winner]
      const { decks } = arena(cameraTime, d.layout)
      const ledges = decks.filter((k) => Math.abs(k.x - p.x) < k.half && k.y <= p.y)
      const deck = ledges.at(-1) ?? decks[0]
      const progress = reduced ? 1 : clamp((t - cameraTime) / 475)
      actor.x = mix(p.x, clamp(p.x, deck.x - deck.half + 17, deck.x + deck.half - 17), progress)
      actor.y = mix(p.y, deck.y, progress * progress) + 79 * Math.sin(Math.PI * progress)
    }
    const span = live.map((i) => actors[i].x)
    const left = Math.min(0, ...span),
      right = Math.max(0, ...span)
    const high = Math.max(0, ...live.map((i) => actors[i].y))
    const center = (left + right) / 2
    const zoomTo = d.endAt ? 1.28 : live.length <= 3 ? clamp(806 / (right - left + 224), 1, 1.22) : 1
    const panTo = d.winner >= 0 ? actors[d.winner].x * 0.7 : center * (zoomTo - 1) * 2.27
    const riseTo = clamp(high - (l.y0 - l.hud - 108 * l.size) / l.sy, 0, l.short ? 120 : 90)
    const adjust = clamp(dt / 256, 0, 0.41)
    zoom = mix(zoom, zoomTo, adjust)
    pan = mix(pan, panTo, adjust)
    rise = mix(rise, riseTo, adjust)
    const a = camera(
      l, reduced ? 1 : zoom, reduced ? 0 : pan, reduced ? 0 : rise,
      cameraTime, d.layout, reduced ? 0 : high,
    )
    const hurt = d.fighters[me]
    const kick = hurt && !reduced ? 1 - clamp((t - hurt.hitAt) / 146) : 0
    c.save()
    if (kick > 0) c.translate(kick * Math.sin(t * 0.118) * 4, kick * Math.cos(t * 0.087) * 3)
    docks(f, a, backdrop)
    for (const i of live) shade(c, a, actors[i])
    live.sort((x, y) => (x === me ? 1 : y === me ? -1 : actors[y].y - actors[x].y))
    for (const i of live) fighter(f, a, i, actors[i])
    waves(f, a)
    const tracked = me >= 0 ? me : f.follow
    const hero = tracked !== undefined && !d.fighters[tracked]?.out ? actors[tracked] : undefined
    const spots = hero && d.winner < 0 ? [markerSpot(a, hero)] : []
    for (const atom of flashes) effect(f, a, atom, spots)
    if (hero) marker(f, a, hero)
    c.restore()
    if (d.winner >= 0) victory(f, a, actors[d.winner])
    scoreboard(f, a)
    hints(f, a)
    last = t
    return l
  }
}

export default function create(): GameView<BrawlState> {
  const fingers = new Map<number, Finger>(),
    held = new Set<string>()
  const frames = animation()
  const movement = new Set<string>()
  let sent: number[] = []
  const active = (f: Frame) =>
    !f.interrupted &&
    f.me >= 0 &&
    f.time >= 0 &&
    !f.event.data.endAt &&
    f.event.data.fighters[f.me]?.out === 0
  function pressed() {
    return new Set<Pad>([...[...held].map((code) => keys[code]), ...[...fingers.values()].map((a) => a.id)])
  }
  function stick() {
    return [...fingers.values()].find((a) => a.id === 'stick')
  }
  function axis(f: Frame) {
    const pad = stick()
    f.axis(pad?.dx ?? 0, pad ? -pad.dy : 0, pressed().has('jab'))
  }
  function cancelInputs(f: Frame) {
    movement.clear()
    held.clear()
    fingers.clear()
    axis(f)
  }
  function send(f: Frame, id: Key) {
    sent = sent.filter((t) => f.time - t < 1000)
    if (sent.length >= 8) return
    sent.push(f.time)
    f.send(id)
  }

  function pointer(f: Frame, p: TouchPoint) {
    if (p.type === 'cancel' || p.type === 'up') {
      if (fingers.delete(p.id)) axis(f)
      return
    }
    if (!active(f)) return
    const buttons = controls(f.w, f.h)
    if (p.type === 'down') {
      const button = buttons.find((b) => Math.hypot(b.x - p.x, b.y - p.y) < b.r + (b.id === 'stick' ? 21 : 5))
      if (!button || pressed().has(button.id)) return
      fingers.set(p.id, { id: button.id, dx: 0, dy: 0, flick: false })
      if (button.id !== 'stick') {
        axis(f)
        send(f, button.id)
        return
      }
    }
    const bound = fingers.get(p.id)
    if (!bound || bound.id !== 'stick') return
    const b = buttons[0]
    const x = (p.x - b.x) / (b.r * 0.68),
      y = (p.y - b.y) / (b.r * 0.68)
    bound.dx = Math.abs(x) > 0.16 ? clamp(x, -1, 1) : 0
    bound.dy = Math.abs(y) > 0.18 ? clamp(y, -1, 1) : 0
    const magnitude = Math.hypot(bound.dx, bound.dy)
    if (magnitude > 1) {
      bound.dx /= magnitude
      bound.dy /= magnitude
    }
    axis(f)
    if (!bound.flick && bound.dy < -0.72) {
      bound.flick = true
      send(f, 'jump')
    } else if (bound.dy > -0.3) bound.flick = false
  }
  return {
    cancelInputs,
    how: ['Knock everyone off the dock', 'Jab fast, smash hard. Jump twice to recover.'],
    remaining: (f) => (f.event.data.endAt || f.event.duration) - Math.max(0, f.time),
    draw(f) {
      if (f.interrupted && (movement.size || held.size || fingers.size)) cancelInputs(f)
      const { ctx: c, w, h, touch } = f
      const d = f.event.data
      this.how[0] = harbours[d.layout ?? 0] + ' · Last on the docks wins'
      this.how[1] = touch
        ? 'Jab then Smash. Jump twice to recover.'
        : 'J jab · K smash · Space jump ×2 · F dodge'
      const view = cabinetLayout(w, h, touch)
      monitor(c, w, h, view)
      const screen = {
        ...f,
        w: view.width,
        h: view.height + Math.min(view.panel * (touch ? 0.76 : 0.43), touch ? 129 : 59),
      }
      const l = frames(screen)
      consoleTop(c, w, view)
      const p = f.event.data.fighters[f.me]
      if (!p || p.out || f.event.data.endAt) {
        if (movement.size || held.size || fingers.size) cancelInputs(f)
        resultsPanel(f, view)
        return
      }
      cabinetControls(f, view, pressed(), movement)
      if (f.touch) touchPanel(f, pressed(), stick())
      else {
        const side = w >= 624 ? w * 0.218 : 0
        c.save()
        c.translate(side, 0)
        keyPanel({ ...f, w: w - 2 * side }, l, pressed())
        c.restore()
      }
    },
    pointer,
    key(f, code, down) {
      if (['KeyA', 'KeyD', 'KeyS', 'ArrowLeft', 'ArrowRight', 'ArrowDown'].includes(code)) {
        if (down && active(f)) movement.add(code)
        else movement.delete(code)
        return
      }
      if (!keys[code]) return
      if (!down) {
        if (held.delete(code)) axis(f)
        return
      }
      if (!active(f) || held.has(code)) return
      held.add(code)
      axis(f)
      send(f, keys[code])
    },
    dispose() {
      movement.clear()
      held.clear()
      fingers.clear()
      sent = []
    },
  }
}
