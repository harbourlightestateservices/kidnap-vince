import { names } from '../../shared/data'
import { crewRoles } from '../../shared/crew-roles'
import { publicRead } from '../../shared/festival/poker-style'
import { keys as gameKeys } from '../bindings'
import {
  callPrice,
  drawCards,
  finalHand,
  house,
  options,
  pot,
  raisePreview,
  ranks,
  sizedRaise,
  type PokerState,
} from '../../shared/festival/poker'
import type { GameView } from './view'
import { PokerRoom, type Sight } from './poker-room'
import {
  bestFive,
  chairOrder,
  shownHand,
  type Reading,
  tableLayout,
  text,
  rect,
  circle,
  gradient,
  lobster,
  pip,
  visibleHand,
  type Frame,
  type Layout,
} from './poker-table'
type Brush = CanvasRenderingContext2D
type Seat = PokerState['seats'][number]
type Hit = { x: number; y: number; w: number; h: number; id: string }

const ink = '#0c2134',
  gold = '#ffcf46',
  ivory = '#fff7df',
  coral = '#ff765f',
  mint = '#50e3cb',
  mist = '#bbd7d6'
const tau = 2 * Math.PI
const name = (i: number) => (i === house ? 'House' : names[i])
const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(v, max))
const chips = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
const inside = (r: Hit, x: number, y: number) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h

function chip(c: Brush, x: number, y: number, r: number, color: string, count = 1) {
  c.save()
  c.translate(x, y)
  c.scale(r / 16, r / 20)
  for (let n = 0; n < count; n++) {
    const z = -4 * n
    circle(c, 0, z + 2, 16, '#111c2a')
    circle(c, 0, z, 15.5, color, '#132939')
    for (let j = 0; j < 8; j++) {
      c.save()
      c.translate(0, z)
      c.rotate((j * tau) / 8)
      rect(c, -1.9, -15, 3.8, 4.8, 0.45, ivory)
      c.restore()
    }
  }
  circle(c, 0, -4 * (count - 1), 9, '#ffffff19', ivory, 1.2)
  lobster(c, 0, -4 * (count - 1), 14, ivory)
  c.restore()
}

function strength(d: PokerState, q: Seat) {
  if (!q?.hole.length) return ''
  if (!d.board.length) {
    const [a, b] = q.hole
    return a % 13 === b % 13
      ? 'Pocket pair'
      : Math.floor(a / 13) === Math.floor(b / 13)
        ? 'Suited'
        : 'High card'
  }
  return shownHand(q.hole, d.board)
}

function guidance(f: Frame) {
  const d = f.event.data,
    q = d.seats[f.me],
    o = options(d, f.me)
  if (d.phase === 'deal') return 'Biggest stack wins · Play chips only'
  if (d.phase === 'cards')
    return d.board.length === 0
      ? 'Here comes the flop…'
      : d.board.length === 3
        ? 'Turning the fourth card…'
        : 'One last card…'
  if (o) {
    if (!o.call) return o.canRaise ? 'Check for free or bet to put pressure on the table' : 'Check for free'
    const price = callPrice(d, f.me)!
    const cost = o.call === q.stack ? 'All in for ' : 'Call '
    return (
      cost + chips(o.call) + ' · ' + chips(price.after) + ' in reach · ' + price.percent + '% to break even'
    )
  }
  if (q && !q.dealt) return 'Out of chips · Watching ' + name(d.turn)
  if (q?.folded) return 'Folded · Back in on the next deal'
  if (q && !q.stack) return 'All in · Watch the board'
  return d.turn < 0
    ? 'Biggest stack wins'
    : name(d.turn) + ' is deciding · ' + (d.top ? 'Bet to match ' + chips(d.top) : 'No bet yet')
}

// Keep main and side pots separate. A player can win both, or split just
// one. The seat labels above show each person's combined share.
function receipts(f: Frame, l: Layout) {
  const {
    ctx: c,
    event: { data: d },
  } = f
  const { w, h, H, mid, short, portrait } = l
  const count = d.payouts.length
  const refund = d.seats.findIndex((q) => q.refund)
  const change = refund >= 0 ? '  ·  ' + chips(d.seats[refund].refund!) + ' back to ' + name(refund) : ''
  const header = !count ? 'NO CONTEST' : d.reveal ? 'SHOWDOWN' : 'UNCONTESTED'
  const free = h - H - (f.me < 0 ? 120 : 6)
  // Spectators have the gallery controls below this strip. The stacks and
  // dealer button are still visible even with five different side awards.
  const visible = f.me < 0 && count > 1 ? 1 : count
  const step = Math.min(31, free / (1 + visible))
  const y = H + free * 0.5 - step * visible * 0.5
  text(c, header + change, mid, y, Math.min(16, step * 0.81), gold, w - 18)
  if (visible < count) {
    text(c, count + ' pots  ·  ' + chips(d.paid) + ' chips paid', mid, y + step, 16, ivory, w - 18)
    return
  }
  d.payouts.forEach(({ amount, winners }, k) => {
    const split = winners.length > 1
    const who = winners.length > 2 ? winners.length + ' players' : winners.map(name).join(' & ')
    const award = chips(amount)
    const potName = k === 0 ? 'Main' : count === 2 ? 'Side' : 'Side ' + k
    const line =
      count > 1
        ? potName + ' ' + award + '  ·  ' + who + (split ? ' split' : '')
        : who + (split ? ' split ' : ' wins ') + award
    const value = d.reveal ? strength(d, d.seats[winners[0]]) : 'Everyone else folded'
    const font = Math.min(short ? 19 : portrait ? 22 : 26, step * 0.84)
    text(c, line + '  ·  ' + value, mid, y + step * (k + 1), font, ivory, w - 18)
  })
}

function readout(f: Frame, i: number) {
  const q = f.event.data.seats[i]
  const { pace } = publicRead(q)
  const role = i === house ? 'Croupier' : f.s.players[i]?.online ? '' : crewRoles[i]?.label
  const style = role ? ' · ' + role : ''
  if (!q.moves) return name(i) + style + ' · First move pending'
  const raises = q.raises + (q.raises === 1 ? ' raise' : ' raises')
  const folds = q.folds + (q.folds === 1 ? ' fold' : ' folds')
  const latest =
    q.action && q.action !== 'Out' && !q.action.startsWith('Auto') && !q.action.endsWith('blind')
      ? ' · ' + pace + ' ' + q.action.split(' ')[0].toLowerCase().replace(/^all$/, 'all-in')
      : style
  const moves = q.moves + (q.moves === 1 ? ' move' : ' moves')
  return name(i) + latest + ' · ' + raises + ' / ' + folds + ' in ' + moves
}

function caption(
  c: Brush,
  s: string,
  x: number,
  y: number,
  size: number,
  color: string,
  width: number,
  sans = false,
) {
  c.save()
  c.shadowColor = '#010d16'
  c.shadowBlur = 5
  c.shadowOffsetY = 1
  text(c, s, x, y, size, color, width, sans)
  c.restore()
}
function miniCards(c: Brush, cards: number[], x: number, top: number, width: number) {
  const height = width * 0.74
  for (let k = 0; k < cards.length; k++) {
    const id = cards[k],
      cx = x + (k - (cards.length - 1) * 0.5) * (width + 2)
    const suit = Math.floor(id / 13),
      tint = suit === 1 || suit === 2 ? '#be1c35' : ink
    rect(c, cx - width * 0.5, top, width, height, 4, ivory, ink)
    text(
      c,
      id % 13 === 8 ? '10' : ranks[id % 13],
      cx - width * 0.198,
      top + height * 0.49,
      0.69 * width,
      tint,
      width * 0.48,
    )
    pip(c, suit, cx + width * 0.228, top + height * 0.506, width * 0.176, tint)
  }
}

function seatLabels(f: Frame, l: Layout, sight: Sight, studying: number) {
  const c = f.ctx,
    d = f.event.data
  const span = Math.min(l.w * 0.164, 137),
    compact = l.w < 640 && !l.short
  const font = clamp(l.w * 0.026, 11, l.short ? 12 : 16)
  for (const { x: screenX, y: screenY, i } of sight.seats) {
    const seat = d.seats[i],
      active = i === d.turn,
      won = !!seat.award
    const hidden = !seat.dealt || seat.folded
    const label = !seat.dealt ? 'OUT' : won ? '+' + chips(seat.award) : chips(seat.stack)
    const w = compact ? span : Math.min(span, l.short ? 99 : 126)
    const h = compact ? font * 2.48 : l.short ? 18 : 27
    const x = clamp(screenX, w * 0.55, l.w - w * 0.55)
    const y = screenY + (compact ? 4 : 0)
    const accent = won || studying === i ? gold : active ? mint : '#d8c69d88'
    const fill = hidden ? '#101724ce' : won ? '#5c3616f2' : active ? '#082f38f6' : '#091525df'
    const e = x - w * 0.5
    const border = hidden && studying !== i ? '#858886b7' : accent
    rect(c, e, y - h * 0.5, w, h, 7, fill, border, studying === i ? 3.2 : active ? 2.3 : 1.1)
    const tag = name(i).toUpperCase()
    if (compact) {
      text(c, tag, x, y - h * 0.208, font, hidden ? mist : ivory, w - 6)
      text(c, label, x, y + h * 0.221, font - 1, hidden ? mist : gold, w - 5, true)
    } else {
      text(c, tag, x - w * 0.198, y, font, hidden ? mist : ivory, w * 0.51)
      text(c, label, x + w * 0.259, y, font * 0.82, hidden ? mist : gold, w * 0.411, true)
    }
    if (i === d.dealer) {
      const r = l.short || compact ? 7 : 9
      circle(c, e, y - h * 0.417, r, ivory, ink, 1.5)
      text(c, 'D', e, y - h * 0.417, r * 1.44, ink)
    }
    const secs = Math.max(0, Math.ceil((d.until - f.time) / 1000))
    const a =
      d.phase === 'show'
        ? ''
        : active
          ? 'THINKING · ' + secs + 's'
          : seat.folded
            ? 'FOLDED'
            : !seat.dealt
              ? ''
              : !seat.stack
                ? 'ALL IN'
                : seat.action === 'Small blind'
                  ? 'SB · ' + seat.bet
                  : seat.action === 'Big blind'
                    ? 'BB · ' + seat.bet
                    : seat.action.toUpperCase()
    const cards = visibleHand(d, i, f.me)
    const chipY = y + h * 0.5
    if (a) {
      const v = compact ? 11 : l.short ? 11 : 14,
        bw = clamp((a.length + 2) * v * 0.58, 37, w)
      const back = won ? gold : active ? mint : '#071a25ce'
      rect(c, x - bw * 0.5, chipY - 1, bw, v * 1.38, 4, back)
      text(c, a, x, chipY + v * 0.604, v, won || active ? ink : ivory, bw - 4)
    }
    if (cards.length) miniCards(c, cards, x, chipY + 1, Math.min(w * 0.45, l.short ? 23 : 33))
    if (active) {
      const remain = clamp((d.until - f.time) / (d.until - d.since))
      rect(c, e + 3, y - h * 0.5 - 2, w - 6, 3, 1.5, '#10212a')
      rect(c, e + 3, y - h * 0.5 - 2, (w - 6) * remain, 3, 1.5, remain < 0.25 ? coral : gold)
    }
  }
}
function status(f: Frame, l: Layout, sight: Sight, drawHint: string, studying: number, offer?: number) {
  const {
    ctx: c,
    event: { data: d },
    time: t,
  } = f
  const { w, H, h, short, portrait, own, wide } = l
  const cap = short ? 12 : portrait ? 13 : 16
  const header = cap * 2
  const shade = gradient(c, 0, header * 1.72, '#081022a3', '#08102200')
  c.fillStyle = shade
  c.fillRect(0, 0, w, header * 1.72)
  const handNo =
    finalHand(d, f.event.duration, t) ? 'FINAL HAND' : 'HAND ' + String(d.handNo).padStart(2, '0')
  const stage =
    d.phase === 'show'
      ? d.reveal
        ? 'SHOWDOWN'
        : 'UNCONTESTED'
      : !d.board.length
        ? 'PRE-FLOP'
        : d.board.length === 3
          ? 'FLOP'
          : d.board.length === 4
            ? 'TURN'
            : 'RIVER'
  caption(c, handNo, w < 500 ? 36 : 49, header * 0.597, cap, gold, 80)
  caption(
    c,
    'BLINDS  ' + d.blind / 2 + ' / ' + d.blind,
    w - (w < 500 ? 51 : 75),
    header * 0.597,
    cap,
    ivory,
    w < 500 ? 95 : 130,
  )
  seatLabels(f, l, sight, studying)
  const amount = d.phase === 'show' ? d.paid : pot(d),
    { x, y } = sight.pot
  const pw = clamp(w * 0.205, d.phase === 'show' ? 128 : 103, short ? 132 : 164),
    ph = short ? 21 : portrait ? 26 : 29
  rect(c, x - pw * 0.5, y - ph * 0.5, pw, ph, ph * 0.49, '#0b292ae6', '#d4ac62', 1.5)
  const side = d.pots > 1 ? d.pots + ' POTS' : 'POT'
  text(c, stage, x - pw * 0.265, y, ph * 0.498, mist, pw * 0.385)
  text(c, side + ' ' + chips(amount), x + pw * 0.204, y, ph * 0.636, gold, pw * 0.463)
  const fade = gradient(c, H - H * 0.068, h - H + H * 0.068, '#04131d00', '#04131de1', '#061426f6', '#061426')
  c.fillStyle = fade
  c.fillRect(0, H - H * 0.068, w, h - H + H * 0.068)
  const q = d.seats[sight.hero]
  if (!q) return
  const watching = f.me < 0,
    turn = d.turn === sight.hero && !watching
  const place = 1 + d.seats.filter((seat) => seat.dealt && seat.stack > q.stack).length
  const right = wide ? w * 0.844 : l.mid + Math.min(w * 0.352, own.size * 2.076)
  const left = wide ? right : l.mid - Math.min(w * 0.352, own.size * 2.076)
  const line = clamp(own.size * 0.207, wide ? 14 : portrait ? 17 : 15, 24),
    extent = Math.min(w * (portrait ? 0.253 : 0.205), 182)
  const cy = wide ? H * 0.854 : own.y - 0.022 * own.size
  const at = wide ? H * 0.616 : cy - line * 1.26
  const owned =
    (watching
      ? 'WATCHING'
      : turn
        ? 'YOUR TURN · ' + Math.max(0, Math.ceil((d.until - t) / 1000)) + 's'
        : 'YOUR STACK') + (d.dealer === sight.hero ? '  ·  D' : '')
  const preview = offer === undefined ? undefined : raisePreview(d, f.me, offer)
  const hero = watching
    ? name(sight.hero).toUpperCase()
    : preview
      ? chips(preview.left) + ' LEFT'
      : chips(q.stack)
  caption(c, owned, left, at, line * 0.69, turn ? mint : ivory, extent)
  caption(c, hero, left, at + line * 1.19, line * 1.33, gold, extent)
  if (!wide)
    caption(
      c,
      preview
        ? 'Add ' + chips(preview.add)
        : d.phase === 'show'
          ? 'Stack #' + place
          : 'In pot  ' + chips(q.total),
      left,
      at + line * 2.31,
      line * 0.684,
      mist,
      extent,
      true,
    )
  const details = !q.dealt
    ? 'Eliminated'
    : q.folded
      ? 'Folded'
      : visibleHand(d, sight.hero, f.me).length
        ? strength(d, q)
        : 'Hidden cards'
  if (!wide)
    caption(c, watching ? 'SPECTATOR' : 'YOUR HAND', right, cy - line * 1.26, line * 0.69, ivory, extent)
  caption(c, details.toUpperCase(), right, cy, line, mint, extent)
  const result = q.award ? 'Paid ' + chips(q.award) : d.phase === 'show' && !wide ? 'No payout' : 'Stack #' + place
  const stock = preview ? chips(preview.risk) + ' at risk' : drawHint || result
  caption(c, stock, right, cy + line * 1.12, line * 0.658, q.award || drawHint ? gold : mist, extent, true)
  if (turn) {
    const length = clamp((d.until - t) / (d.until - d.since))
    const edge = length > 0.3 ? mint : coral
    const aw = Math.min(l.actionW, 720)
    rect(c, l.mid - 0.5 * aw, H, aw, 3, 1, '#7799a688')
    rect(c, l.mid - 0.5 * aw, H, aw * length, 3, 1, edge)
  }
}

export default function create(): GameView<PokerState> {
  let room: PokerRoom | undefined
  const reading: Reading = { cards: [], holding: false, lift: 0 }
  let holdId: number | undefined,
    keyboardHold = false,
    cardsKey = '',
    drawHint = '',
    lastFrame = -1
  function inspect(f: Frame) {
    const d = f.event.data,
      own = visibleHand(d, f.me, f.me)
    const key = [f.me, d.handNo, ...own, ...d.board].join('/')
    if (key !== cardsKey) {
      cardsKey = key
      reading.cards = bestFive(d, f.me)
      const draw = drawCards(own, d.board)
      const type = draw.flush && draw.straight ? 'Combo' : draw.straight ? 'Straight' : 'Flush'
      drawHint = draw.total ? type + ' draw · ' + draw.total : ''
    }
    reading.holding = !!own.length && (keyboardHold || holdId !== undefined)
    const dt = clamp(f.time - lastFrame, 0, 94)
    reading.lift = f.reduced
      ? 0
      : reading.lift + (Number(reading.holding) - reading.lift) * (1 - Math.exp(-dt * 0.022))
    lastFrame = f.time
  }
  let buttons: Hit[] = [],
    pressed: { id: number; button: Hit } | undefined
  let offer: number | undefined,
    turn = '',
    sentUntil = -1
  let audioKey = ''
  let studied = -1,
    studyHand = -1
  let chairs: Sight['seats'] = []
  function study(f: Frame, i: number) {
    if (f.me < 0 || f.event.data.phase === 'show') return
    studied = i === studied ? -1 : i
    studyHand = f.event.data.handNo
    f.sound('tap')
  }
  function sync(f: Frame) {
    const d = f.event.data,
      key = [d.handNo, d.serial, d.turn, f.me].join('/')
    if (studyHand !== d.handNo || d.phase === 'show' || f.me < 0) studied = -1
    if (key !== turn || (offer !== undefined && !raisePreview(d, f.me, offer))) {
      turn = key
      offer = undefined
      pressed = undefined
      sentUntil = -1
    }
    return f.time >= 0 && f.time >= sentUntil && f.time < d.until ? options(d, f.me) : undefined
  }
  function choose(f: Frame, id: string) {
    const o = sync(f)
    if (!o) return
    const d = f.event.data,
      q = d.seats[f.me]
    const commit = (action: string) => {
      f.sound('hit')
      f.send(d.serial + ':' + action)
      offer = undefined
      sentUntil = f.time + 480
    }
    if (offer !== undefined) {
      if (id === 'cancel') offer = undefined
      else if (id === 'send') {
        commit(offer === o.maxTo ? 'all' : 'raise:' + offer)
        return
      } else if (id === 'minus' || id === 'plus') {
        offer = clamp(offer + (id === 'plus' ? 1 : -1) * Math.max(1, d.blind / 2), o.minTo, o.maxTo)
      } else if ((id === 'pot' || id === 'half') && o.canRaise) {
        offer = sizedRaise(d, f.me, id === 'half' ? 0.5 : 1)
      } else if (id === 'all') offer = o.maxTo
      else return
    } else if (id === 'call' && o.call < q.stack) {
      commit(o.call ? 'call' : 'check')
      return
    } else if (id === 'fold') {
      commit('fold')
      return
    } else if (id === 'raise' && o.canRaise) offer = o.minTo
    else if ((id === 'all' || id === 'call') && (o.canRaise || o.call === q.stack)) offer = o.maxTo
    else return
    f.sound('tap')
  }

  function slide(f: Frame, r: Hit, x: number) {
    const o = sync(f)
    if (!o || offer === undefined || !o.canRaise) return
    const u = clamp((x - r.x - 12) / (r.w - 24))
    offer = Math.round(o.minTo + u * (o.maxTo - o.minTo))
  }

  function controls(f: Frame, l: Layout) {
    const {
        ctx: c,
        event: { data: d },
        me,
      } = f,
      { short, portrait, w, h, H, mid, actionW, bh } = l
    if (me < 0 && short) return
    const o = sync(f),
      q = d.seats[me]
    const gap = portrait ? 6 : 9,
      base = h - bh - (short ? 7 : 11)
    const row = (n: number) => (actionW - (n - 1) * gap) / n
    const x0 = mid - actionW / 2
    const button = (
      id: string,
      label: string,
      key: string,
      x: number,
      y: number,
      width: number,
      color: string,
      enabled = true,
    ) => {
      const height = id === 'plus' || id === 'minus' ? 44 : bh
      const bhere = pressed?.button.id === id ? 2 : 0
      const accent = enabled ? color : '#59717f'
      const raised = enabled && id !== 'fold' && id !== 'cancel'
      const fill = raised ? accent : enabled ? '#293346' : '#193446'
      const letters = raised ? ink : enabled ? accent : '#95aeb7'
      rect(c, x, y + 3, width, height, 11, '#061525')
      rect(c, x, y + bhere, width, height, 11, fill, accent, 1.5)
      rect(c, x + 6, y + 2 + bhere, width - 12, 1, 1, enabled ? '#ffffff6e' : '#ffffff20')
      const shortcut = !!key && !f.touch
      const spread = shortcut && width > 105
      const center = x + width * 0.5
      if (shortcut) {
        const xx = spread ? x + 20 : center
        const yy = spread ? y + bh / 2 : y + bh * 0.248
        const kw = key.length > 2 ? 31 : 22
        rect(c, xx - kw / 2, yy - 9, kw, 18, 4, raised ? '#16314622' : '#01172666')
        text(c, key, xx, yy, 12, letters, kw - 2, true)
      }
      text(
        c,
        label,
        center + (spread ? 11 : 0),
        y + height * (shortcut && !spread ? 0.67 : 0.51) + bhere,
        short ? 17 : portrait ? 18 : 22,
        letters,
        width - (spread ? 45 : 10),
      )
      if (enabled) buttons.push({ x, y, w: width, h: height, id })
    }
    if (offer !== undefined && o) {
      const amount = offer

      const top = H + 2
      const stepW = 45
      const unique = o.maxTo === o.minTo
      if (!unique) {
        const box = { id: 'slider', x: x0 + stepW + gap, y: top, w: actionW - 2 * (stepW + gap), h: 44 }
        buttons.push(box)
        const barX = box.x + 12,
          barY = box.y + box.h / 2
        const pct = clamp((amount - o.minTo) / (o.maxTo - o.minTo))
        rect(c, barX, barY - 4, box.w - 24, 8, 4, '#334e61')
        rect(c, barX, barY - 4, (box.w - 24) * pct, 8, 4, gold)
        chip(c, barX + (box.w - 24) * pct, barY, 17, '#db4252')
        button('minus', '−', '', x0, box.y, stepW, mist)
        button('plus', '+', '', x0 + actionW - stepW, box.y, stepW, mist)
      } else text(c, 'This uses your entire stack', mid, top + 21, short ? 14 : 17, coral, w - 20, true)
      const all = amount === o.maxTo,
        bw = row(all ? 4 : 5)
      button('cancel', 'BACK', 'Esc', x0, base, bw, mist)
      if (!all) {
        button('half', '½ POT', '1', x0 + bw + gap, base, bw, gold)
        button('pot', 'POT', '2', x0 + 2 * (bw + gap), base, bw, gold)
      }
      const start = x0 + (all ? 1 : 3) * (bw + gap)
      const label = all
        ? 'CONFIRM ALL IN · ' + chips(q.stack)
        : (d.top ? 'RAISE TO ' : 'BET ') + chips(amount)
      button('send', label, 'Enter', start, base, x0 + actionW - start, all ? coral : mint)
      return
    }
    const title = guidance(f)
    const hint = f.touch
      ? 'Tap a rival for reads · Hold cards for best five'
      : gameKeys.prompt('T · Read a rival      Hold H · Best five')
    const bettor = d.raiser !== me && !d.seats[d.raiser]?.folded ? d.raiser : -1
    const target = studied >= 0 ? studied : o ? bettor : -1
    const note = target >= 0 ? readout(f, target) : hint
    const read = reading.holding && reading.cards.length === 5
    const best = (y: number) => {
      const width = Math.min(37, (w - 18) / 7)
      text(c, 'BEST FIVE', mid - width * 2.69, y + width * 0.373, short ? 14 : 16, gold, width * 1.72)
      miniCards(c, reading.cards, mid + 0.928 * width, y, width)
    }
    if (!o) {
      if (read) {
        best(H + (h - H) * 0.345)
        return
      }
      if (d.phase === 'show') return receipts(f, l)
      const titleY = H + (me < 0 ? (h - H - 120) * 0.5 : (h - H) * 0.64)
      const cap = d.phase === 'deal' ? 'DEALING' : !q?.dealt ? 'WATCHING' : note
      if (me >= 0) text(c, cap, mid, H + (h - H) * 0.345, short ? 13 : 16, mint, w - 20)
      text(c, title, mid, titleY, short ? 19 : portrait ? 23 : 27, ivory, w - 20)
      return
    }
    if (read) best((H + base) * 0.5 - 13)
    else {
      text(c, title, mid, H + (base - H) * 0.356, short ? 13 : portrait ? 14 : 16, ivory, w - 20, true)
      text(c, note, mid, H + (base - H) * 0.74, short ? 13 : 15, target >= 0 ? gold : mist, w - 20)
    }
    const bw = row(4)
    const label = o?.call ? 'CALL ' + chips(o.call) : o ? 'CHECK' : 'CHECK / CALL'
    button('fold', 'FOLD', gameKeys.label('KeyF'), x0, base, bw, coral, !!o)
    button('call', label, gameKeys.label('KeyE'), x0 + bw + gap, base, bw, mint, !!o)
    button('raise', d.top ? 'RAISE' : 'BET', gameKeys.label('KeyR'), x0 + 2 * (bw + gap), base, bw, gold, o.canRaise)
    button(
      'all',
      'ALL IN',
      gameKeys.label('KeyA'),
      x0 + 3 * (bw + gap),
      base,
      bw,
      coral,
      !!o && (o.canRaise || o.call === q?.stack),
    )
  }

  return {
    how: [
      'Biggest stack wins. Check, call, raise or fold.',
      'Tap a rival to read their bets. Hold cards for the best five.',
    ],
    draw(f) {
      const {
        w,
        h,
        event: { data: d },
      } = f

      sync(f)
      const l = tableLayout(w, h, f.me < 0)
      const soundKey = [d.handNo, d.phase, d.serial].join('/')
      if (soundKey !== audioKey) {
        if (f.time > 0) {
          if (d.phase === 'show') f.sound(d.seats[f.me]?.award ? 'win' : 'good')
          else if (d.turn === f.me && f.me >= 0) f.sound('go')
          else if (d.phase === 'cards' || d.phase === 'deal') f.sound('tap')
        }
        audioKey = soundKey
      }
      buttons = []

      room ??= new PokerRoom(f)
      inspect(f)
      const sight = room.draw(l, f, reading)
      if (!sight) return
      chairs = sight.seats
      status(f, l, sight, reading.holding && !d.seats[f.me]?.folded ? drawHint : '', studied, offer)
      controls(f, l)
    },
    pointer(f, p) {
      if (p.id === holdId) {
        if (p.type === 'up' || p.type === 'cancel') holdId = undefined
        return
      }
      if (p.type === 'down' && holdId === undefined && !pressed && f.me >= 0) {
        const l = tableLayout(f.w, f.h)
        const inReach = (a: Layout['own'], extent: number) =>
          Math.abs(p.x - a.x) < a.size * extent && Math.abs(p.y - a.y) < a.size * 0.75
        if (p.y < l.H && (inReach(l.own, 1.25) || inReach(l.board, 2.86))) {
          holdId = p.id
          f.sound('tap')
          return
        }
        if (p.y >= 0 && offer === undefined) {
          const chair = chairs.find((a) => Math.abs(p.x - a.x) < Math.min(85, l.w * 0.093) &&
            p.y > Math.min(a.y - 30, l.H * 0.06) && p.y < a.y + 19)
          if (chair) {
            study(f, chair.i)
            return
          }
        }
      }
      if (!sync(f)) return
      if (p.type === 'down') {
        const hit = buttons.find((b) => inside(b, p.x, p.y))
        if (!hit || pressed) return
        pressed = { id: p.id, button: hit }
      }
      if (pressed?.id !== p.id) return
      const hit = pressed.button
      if (hit.id === 'slider' && p.type !== 'cancel') slide(f, hit, p.x)
      if (p.type === 'up' || p.type === 'cancel') {
        pressed = undefined
        if (p.type === 'up' && hit.id !== 'slider' && inside(hit, p.x, p.y)) choose(f, hit.id)
      }
    },
    key(f, code, down) {
      if (code === 'KeyH') {
        keyboardHold = down
        return
      }
      if (!down) return
      if (code === 'KeyT' && offer === undefined) {
        const { rivals } = chairOrder(f.event.data, f.me)
        study(f, rivals[rivals.indexOf(studied) + 1] ?? -1)
        return
      }
      if (code === 'Escape' && offer === undefined) studied = -1
      const id: Record<string, string> = {
        KeyF: 'fold',
        KeyE: 'call',
        KeyR: 'raise',
        KeyA: 'all',
        Digit1: 'half',
        Digit2: 'pot',
        Enter: 'send',
        NumpadEnter: 'send',
        Escape: 'cancel',
        KeyX: 'cancel',
        ArrowLeft: 'minus',
        ArrowRight: 'plus',
        Minus: 'minus',
        Equal: 'plus',
      }
      if (id[code]) choose(f, id[code])
    },
    cancelInputs() {
      offer = undefined
      pressed = undefined
      holdId = undefined
      keyboardHold = reading.holding = false
      studied = -1
      chairs = []
      reading.lift = 0
    },
    dispose() {
      room?.dispose()
      room = undefined
      buttons = []
      pressed = undefined
    },
  }
}
