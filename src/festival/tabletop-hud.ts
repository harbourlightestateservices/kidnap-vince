import { names } from '../../shared/data'
import { keys as gameKeys } from '../bindings'
import {
  distance,
  boardNames,
  boardRating,
  gain,
  gaps,
  lanePlan,
  touching,
  unit,
  type BoardName,
  type Tabletop,
} from '../../shared/festival/tabletop-rules'
import { panel, text, sparkle, type Brush, aqua, dark, cream, gold, warn } from './sports-hud'
import { tau } from './sports-art'
import { faceColor, stamp } from './tabletop-print'
import type { Frame, Bounds, Spot } from './tabletop-room'
import {
  goalLine,
  guideMove,
  lastMoveGoal,
  moveResult,
  readFace,
  rivalOpportunity,
  seatName as name,
  watchedSeat,
} from './tabletop-guide'

const paper = '#102638f5',
  line = '#ffffff40',
  pale = '#bcdbdb'
const { min, max } = Math
const rules: Record<BoardName, string> = {
  'Pearl Cove': 'Collect pearls before the rafts sink.',
  'Star Stack': '+1 per matching neighbour. +3 per line of three.',
  'Lantern Lane': 'Close a square to claim its block.',
  'Match Catch': 'Find the pairs. Watch every turn.',
}
const instructions: Record<BoardName, string> = {
  'Pearl Cove': 'Move one space. Stranded boats drift to the next raft.',
  'Star Stack': 'Drop your chip into a column. Diagonals count.',
  'Lantern Lane': 'Add one road. Leave no easy squares for rivals.',
  'Match Catch': 'Flip two tiles. Take the most pairs to win.',
}

export function help(d: Tabletop): [string, string] {
  const b = d.board
  if (!b)
    return [
      'Pick a game from the table.',
      d.order.length === 1
        ? 'Play against Reese, the games librarian.'
        : 'Vote for your favourite. Ties are settled at random.',
    ]
  return [rules[b.kind], instructions[b.kind]]
}

function plate(c: Brush, x: number, y: number, w: number, h: number, color = line) {
  panel(c, x, y + 3, w, h, '#06142175', 13)
  panel(c, x, y, w, h, paper, 13, color)
}
function disc(c: Brush, x: number, y: number, r: number, color: string, outline = dark) {
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fillStyle = color
  c.fill()
  c.strokeStyle = outline
  c.lineWidth = 1.7
  c.stroke()
}

export function layout(f: Frame) {
  const { w, h } = f,
    flat = h < 413
  const side = flat ? w / h > 1.26 && w >= 448 : w / h > 1.48 && w >= 562
  const margin = min(18, max(6, min(w, h) * 0.019))
  const rail = min(239, w * (flat ? 0.175 : 0.183))
  // On a landscape phone use more of the spare horizontal space for the
  // instructions, while fitting the camera between the two panels.
  const info = max(142, side && flat ? min(202, w * 0.25) : rail)
  const head = flat ? 49 : 56
  const roster = flat ? 49 : 64
  const status = flat ? 75 : 91
  const beside = side && !!f.event.data.board
  const buttons: Bounds = {
    x: beside ? margin + info / 2 : w / 2,
    y: beside && !flat ? margin * 2 + head + 31 + 22 : h - margin - 22,
    w: beside ? info : min(274, w - margin * 2),
    h: 44,
  }
  const reserveButtons = beside ? 0 : buttons.h + margin
  let area: Bounds
  if (!f.event.data.board) {
    const top = flat ? 54 : min(h * 0.048, 42) + 83
    const bottom = h - margin - reserveButtons
    area = { x: w * 0.5, y: (top + bottom) * 0.5, w: w * 0.953, h: max(80, bottom - top) }
  } else if (side) {
    const reserve = flat ? 0 : status - 8
    area = {
      x: (w + info - rail) * 0.5,
      y: (h - reserve) * 0.5,
      w: w - info - rail - 2 * (margin + 5),
      h: h - reserve - 2 * margin,
    }
  } else {
    const top = head + roster + 3 * margin
    const bottom = h - status - 2.1 * margin - reserveButtons
    area = { x: w * 0.5, y: (top + bottom) / 2, w: w * 0.978, h: max(80, bottom - top) }
  }
  return { area, flat, side, margin, info, rail, head, roster, status, buttons, reserveButtons }
}

function picker(f: Frame, spots: Spot[], focus: number, held: boolean) {
  const {
    w,
    h,
    ctx: c,
    event: { data: d },
    touch,
  } = f
  const { flat } = layout(f)
  const multi = d.order.length > 1
  const time = Math.max(0, Math.ceil((d.until - max(0, f.time)) / 1000))
  const gap = flat ? 6 : min(h * 0.048, 42)
  const high = flat ? 42 : 75,
    bw = min(w - 18, flat ? 337 : 493),
    y = gap + high * 0.5
  const voted = d.votes[f.me] >= 0
  plate(c, w * 0.5, y, bw, high, '#f2bb61')
  const preview = boardNames[focus]
  const title = preview
    ? preview.toUpperCase()
    : f.me < 0
      ? 'CHOOSING A GAME'
    : multi
      ? voted
        ? 'VOTE CAST'
        : 'VOTE FOR A GAME'
      : 'PICK A GAME'
  text(c, title, w * 0.5, y - (flat ? 7 : 13), bw - 25, flat ? 21 : 36, cream)
  const note = preview
    ? held ? 'Release to choose · Slide off to cancel' : rules[preview]
    : f.me < 0
      ? 'Waiting for the table'
    : multi
      ? voted
        ? 'Change your vote until everyone picks'
        : 'Pick your favourite · Random tiebreak'
      : touch ? 'Tap a box to play Reese' : 'Click a box or press 1–4 to play Reese'
  text(c, note + '  ·  ' + time + 's', w * 0.5, y + (flat ? 11 : 17), bw - 22, flat ? 11 : 15, aqua, true)
  for (const { k, x, y, w, h, corners } of spots) {
    const mine = d.votes[f.me] === k
    if ((mine || k === focus) && corners) {
      c.strokeStyle = mine ? aqua : gold
      c.lineWidth = 4
      c.lineJoin = 'round'
      c.beginPath()
      for (const p of corners) c.lineTo(p.x, p.y)
      c.closePath()
      c.stroke()
    }
    if (!touch) {
      const r = min(19, max(12, w * 0.067))
      const px = corners?.[0].x ?? x - 0.43 * w,
        py = corners?.[0].y ?? y - 0.462 * h
      disc(c, px, py, r, gold)
      text(c, String(k + 1), px, py, r * 1.6, r * 1.43, dark)
    }
    const voters = d.order.filter((i) => d.votes[i] === k)
    if (voters.length) {
      const r = min(22, w / (2.56 * voters.length), h * 0.088)
      const cy = y + h * 0.099
      panel(c, x, cy, (2.11 * voters.length + 0.56) * r, 2.53 * r, dark, 1.26 * r)
      voters.forEach((i, j) => f.face(i, x + (j - (voters.length - 1) * 0.5) * r * 2.1, cy, r))
    }
  }
}

function roster(f: Frame) {
  const {
    w,
    h,
    ctx: c,
    event: { data: d },
    me,
  } = f
  const { side, rail, info, head, margin, roster, flat } = layout(f)
  const board = d.board!
  const turn = d.phase === 'turn' ? d.turn : -1
  const first = Math.min(...d.order.map((i) => d.plays[i]))
  const left =
    board.kind === 'Lantern Lane'
      ? board.lots.filter((i) => i < 0).length
      : board.kind === 'Match Catch'
        ? board.claimed.filter((i) => i < 0).length / 2
        : 0
  const noun = unit(board.kind)
  const progress = d.rounds
    ? 'ROUND ' + min(d.rounds, first + 1) + ' / ' + d.rounds
    : left + ' ' + (left === 1 ? noun.slice(0, -1) : noun).toUpperCase() + ' LEFT'
  const cx = side ? margin + info * 0.5 : w * 0.5
  const top = margin + head * 0.5
  const seat = watchedSeat(f)
  const goal = (me < 0 ? name(d, seat) + ' · ' : '') + goalLine(d, seat)
  if (side) {
    const hh = head + (flat ? 15 : 31)
    plate(c, cx, margin + hh * 0.5, info, hh, '#d9ac60')
    text(c, board.kind.toUpperCase(), cx, margin + hh * 0.235, info - 14, flat ? 21 : 30)
    text(c, progress, cx, margin + hh * 0.544, info - 12, flat ? 14 : 18, aqua)
    text(c, goal, cx, margin + hh * 0.803, info - 12, flat ? 11 : 13, gold, true)
  } else {
    const bw = min(452, w - 2 * margin)
    plate(c, cx, top, bw, head, '#d9ac60')
    text(c, board.kind.toUpperCase(), cx - bw * 0.23, top, bw * 0.46, min(25, 0.076 * bw))
    text(c, progress, cx + bw * 0.235, top - head * 0.177, bw * 0.473, 16, aqua)
    text(c, goal, cx + bw * 0.235, top + head * 0.184, bw * 0.461, 12, gold, true)
  }
  const n = d.order.length
  const dx = side ? rail : min(169, (w - margin * 2) / n),
    dy = side ? min(60, (h - margin * 2) / n) : roster
  const rowH = dy - (side ? 5 : 0)
  const narrow = dx < 116
  for (const [j, i] of d.order.entries()) {
    const x = side ? w - margin - rail * 0.5 : w * 0.5 + (j - (n - 1) * 0.5) * dx
    const y = side ? margin + dy * (j + 0.5) : margin * 2 + head + roster * 0.5
    const own = i === me,
      active = i === turn,
      color = faceColor[i]
    const bw = dx - 3
    plate(c, x, y, bw, rowH, active ? gold : line)
    const score = d.points[i],
      nm = own ? 'You' : name(d, i)
    if (narrow) {
      const r = min(rowH * 0.187, dx * 0.218)
      disc(c, x - r * 0.89, y - rowH * 0.146, r, color)
      stamp(c, i, x - r * 0.89, y - rowH * 0.146, r * 0.82)
      text(c, String(score), x + r * 0.963, y - rowH * 0.146, dx * 0.413, 20, active ? gold : cream)
      text(c, nm, x, y + rowH * 0.224, bw - 5, 14, active ? gold : cream)
    } else {
      const r = min(rowH * 0.318, dx * 0.119)
      const left = x - dx * 0.5
      disc(c, left + r + 10, y, r, color)
      stamp(c, i, left + r + 10, y, r * 0.81)
      const midL = left + 2 * r + 17,
        midR = x + dx * 0.5 - 46
      const nmX = (midL + midR) * 0.5
      const rich = dx > 182 && rowH >= 48
      text(
        c,
        nm.toUpperCase(),
        nmX,
        y - (rich ? 7 : 0),
        max(33, midR - midL),
        rich ? 21 : 17,
        active ? gold : cream,
      )
      if (rich)
        text(
          c,
          own ? names[i] : i === d.house ? 'Librarian' : me < 0 && i === seat ? 'Watching' : 'Player ' + (j + 1),
          nmX,
          y + 12,
          midR - midL,
          12,
          pale,
          true,
        )
      text(c, String(score), x + dx * 0.5 - 26, y, 33, min(30, rowH * 0.61), active ? gold : cream)
    }
  }
}

export function tableMessage(f: Frame, focus: number, held: boolean, invalid: boolean) {
  const {
    event: { data: d },
    me,
    touch,
  } = f
  const b = d.board!
  const mine = me >= 0 && me === d.turn,
    who = mine ? 'You' : name(d, d.turn)
  const last = d.last
  let title = mine ? 'Your move' : who + '’s move',
    tip = rules[b.kind],
    sub = instructions[b.kind]
  if (d.phase === 'end') {
    const best = Math.max(...d.order.map((i) => d.points[i]))
    const winners = d.order.filter((i) => d.points[i] === best)
    title =
      best === 0
        ? 'Game over'
        : winners.length > 1
          ? 'Draw'
          : winners[0] === me
            ? 'You win!'
            : name(d, winners[0]) + ' wins!'
    tip =
      d.order.length > 3
        ? 'Winning score  ·  ' + best
        : d.order.map((i) => (i === me ? 'You' : name(d, i)) + ' ' + d.points[i]).join('  ·  ')
    const noun = d.clear === 1 ? unit(b.kind).slice(0, -1) : unit(b.kind)
    const seat = watchedSeat(f)
    sub =
      d.points[seat] >= d.gold
        ? 'Gold  ·  ' + boardRating(d, seat) + '/100'
        : d.points[seat] >= d.clear
          ? 'Cleared  ·  ' + boardRating(d, seat) + '/100'
          : d.clear + ' ' + noun + ' to clear'
    if (me < 0) sub = name(d, seat) + ' · ' + sub
  } else if (d.phase === 'show' && last) {
    const noun = unit(b.kind)
    title =
      last.move < 0
        ? who + ' passed'
        : last.points
          ? who + '  +' + last.points + ' ' + (last.points === 1 ? noun.slice(0, -1) : noun)
          : b.kind === 'Match Catch'
            ? 'No pair'
            : b.kind === 'Lantern Lane'
              ? 'Road laid'
              : 'Chip placed'
    const fewest = Math.min(...d.order.map((i) => d.plays[i]))
    const next = d.order.find((i) => d.plays[i] === fewest)!
    const done = d.rounds
      ? fewest === d.rounds
      : b.kind === 'Match Catch'
        ? !b.claimed.includes(-1)
        : b.kind === 'Lantern Lane'
          ? !b.edges.includes(-1)
          : false
    sub = moveResult(d, me) ?? tip
    if (b.kind === 'Match Catch' && b.first >= 0 && b.second >= 0) {
      const first = readFace(b, b.first),
        second = readFace(b, b.second)
      if (first && second)
        sub = last.points ? 'Matched the ' + first : 'Remember the ' + first + ' and ' + second
    }
    tip = done ? 'Final scores' : next === me ? 'You’re up next' : name(d, next) + ' goes next'
  } else if (mine) {
    const preview = guideMove(d, focus)
    if (preview)
      return {
        ...preview,
        sub: held
          ? 'Release to play · Slide off to cancel'
          : touch
            ? 'Tap ' + (b.kind === 'Match Catch' ? 'Flip' : 'Play') + ' or browse with the arrows'
            : gameKeys.prompt('Enter to play · Q / E to browse'),
      }
    if (held)
      return {
        risk: false,
        title: 'Choose a move',
        tip: 'Lift here to cancel',
        sub: 'Slide onto the board to preview',
      }
    const tap = touch ? 'Tap' : 'Click'
    switch (b.kind) {
      case 'Pearl Cove':
        tip = b.pearls.some((n, k) => n > 0 && distance(b.size, k, b.pawns[d.turn]) === 1)
          ? tap + ' a gold raft' + (touch ? ' · Hold to preview' : ' or use the arrows')
          : 'The tide gives you a lift · Pick a gold raft'
        sub = rules[b.kind]
        break
      case 'Star Stack':
        tip = tap + ' a column' + (touch ? ' · Hold to preview' : ' · 1–6 to drop · Arrows to preview')
        sub = rules[b.kind]
        break
      case 'Lantern Lane':
        tip = touch ? 'Tap a dotted road · Hold to preview' : 'Click a dotted road or use arrows + Enter'
        sub = rules[b.kind]
        break
      case 'Match Catch':
        tip =
          b.first < 0
            ? touch
              ? 'Tap a face-down tile'
              : 'Click a tile or use arrows + Enter'
            : 'Find the ' + (readFace(b, b.first) ?? 'matching tile')
        sub = rules[b.kind]
        break
    }
    sub = lastMoveGoal(d) ?? sub
    if (invalid) {
      title = 'Try again'
      tip = {
        'Pearl Cove': 'Choose a raft with a gold ring',
        'Star Stack': 'Choose a column with space',
        'Lantern Lane': 'Choose a dotted road',
        'Match Catch': 'Choose a face-down tile',
      }[b.kind]
    }
  } else if (b.kind === 'Match Catch' && b.first >= 0) {
    const face = readFace(b, b.first)
    if (face) tip = 'Remember the ' + face
  } else {
    tip = rivalOpportunity(d, watchedSeat(f)) ?? tip
    if (d.turn === d.house && b.kind === 'Match Catch') sub = 'Reese remembers earlier flips'
  }
  return { title, tip, sub, risk: invalid }
}

function cue(f: Frame, focus: number, held: boolean, invalid: boolean) {
  const {
    w,
    h,
    ctx: c,
    event: { data: d },
    me,
  } = f
  const { side, flat, info, margin, status, head, buttons, reserveButtons } = layout(f)
  const compact = side && flat
  const bodyW = compact ? info : min(w - 2 * margin, 456)
  const bodyH = compact ? min(146, buttons.y - buttons.h / 2 - head - margin * 3 - 24) : status
  const x = compact ? margin + bodyW * 0.5 : w * 0.5,
    y = compact ? head + 24 + margin * 2 + bodyH * 0.5 : h - margin - bodyH * 0.5 - reserveButtons
  const { title, tip, sub, risk } = tableMessage(f, focus, held, invalid)
  const seconds = Math.max(0, Math.ceil((d.until - f.time) / 1000))
  const live = d.phase === 'turn'
  const highlight = risk ? warn : d.turn === me || d.phase === 'end' ? gold : cream
  const dial = live ? (seconds <= 2 ? warn : d.turn === me ? aqua : gold) : highlight
  plate(c, x, y, bodyW, bodyH, d.turn === me ? highlight : line)
  const bw = bodyW - 16
  const textX = compact ? x : x - (live ? 16 : 0)
  const time = compact && live ? '  ·  ' + seconds + 's' : ''
  text(
    c,
    title.toUpperCase() + time,
    textX,
    y - bodyH * 0.265,
    bw - (compact || !live ? 0 : 48),
    compact ? 21 : 28,
    highlight,
  )
  if (!compact && live) {
    const cx = x + bodyW * 0.5 - 28,
      cy = y - bodyH * 0.254
    const r = bodyH * 0.152
    disc(c, cx, cy, r, dark, '#355067')
    c.beginPath()
    c.arc(cx, cy, r, -tau * 0.25, tau * (max(0, (d.until - f.time) / (d.until - d.since)) - 0.25))
    c.strokeStyle = dial
    c.lineWidth = 2.8
    c.stroke()
    text(c, String(seconds), cx, cy, r * 1.28, r * 1.21, dial)
  }
  if (compact) {
    const lines = (str: string, cy: number, color: string) => {
      if (str.length < 21) {
        text(c, str, x, cy, bw, 14, color, true)
        return
      }
      const cut = str.lastIndexOf(' ', Math.round(str.length * 0.57))
      text(c, str.slice(0, cut), x, cy - 8, bw, 13, color, true)
      text(c, str.slice(cut + 1), x, cy + 8, bw, 13, color, true)
    }
    lines(tip, y - bodyH * 0.026, risk ? warn : aqua)
    lines(sub, y + bodyH * 0.263, cream)
  } else {
    text(c, tip, x, y + bodyH * 0.036, bw, 17, risk ? warn : aqua, true)
    text(c, sub, x, y + bodyH * 0.291, bw, 14, cream, true)
  }
}

export function hud(f: Frame, spots: Spot[], focus: number, previous?: Spot, held = false, invalid = false) {
  const {
    ctx: c,
    event: { data: d },
  } = f
  const b = d.board
  const radius = Math.hypot(f.w, f.h) * 0.5
  const light = c.createRadialGradient(f.w * 0.5, f.h * 0.51, radius * 0.5, f.w * 0.5, f.h * 0.5, radius)
  light.addColorStop(0, '#17091e00')
  light.addColorStop(1, '#16091a59')
  c.fillStyle = light
  c.fillRect(0, 0, f.w, f.h)
  if (!b) {
    picker(f, spots, focus, held)
    return
  }
  const offered = b.kind === 'Lantern Lane' && focus >= 0 ? lanePlan(b, focus).exposed : []
  if (d.turn === f.me)
    for (const { k, x, y, w, h } of spots) {
      const hot = k === focus
      // Draw the column outline behind its score. In portrait the top
      // edge runs directly through the points badge.
      if (hot) {
        c.beginPath()
        c.roundRect(x - w * 0.428, y - h * 0.446, w * 0.856, h * 0.892, min(12, w * 0.163))
        c.strokeStyle = dark
        c.lineWidth = 6
        c.stroke()
        c.strokeStyle = cream
        c.lineWidth = 3
        c.stroke()
      }
      if (b.kind === 'Pearl Cove') {
        const r = min(14, max(8, min(w, h) * 0.19))
        const bx = x + w * 0.316, by = y - h * 0.31
        disc(c, bx, by, r, hot ? cream : gold)
        text(c, '+' + b.pearls[k], bx, by, r * 1.62, r * 1.39, dark)
      }
      if (b.kind === 'Star Stack') {
        const value = gain(b, k, d.turn).points
        const size = min(w * 0.325, 25),
          cy = y - h * 0.5 + w * 0.389
        disc(c, x, cy, size, hot ? cream : value ? gold : dark, value ? dark : '#9a8cce')
        text(
          c,
          value ? '+' + value : f.touch ? '▼' : String(k + 1),
          x,
          cy,
          size * 1.6,
          size * 1.06,
          hot || value ? dark : cream,
        )
      }
      if (b.kind === 'Lantern Lane') {
        const claims = touching(b, k).filter((lot) => gaps(b, lot) === 1).length
        if (offered.includes(k)) {
          const r = min(17, max(9, min(w, h) * 0.33))
          disc(c, x, y, r, warn)
          text(c, '!', x, y, r * 1.6, r * 1.65, dark)
        } else if (claims) {
          const r = min(17, max(9, min(w, h) * 0.32))
          disc(c, x, y, r, gold)
          text(c, '+' + claims, x, y, r * 1.58, r * 1.08, dark)
        }
      }
    }
  const last = d.last
  if (last && last.points && previous && !f.reduced) {
    const age = f.time - last.at
    const row = b.kind === 'Star Stack' ? Math.floor(last.cells[0] / 6) : -1
    const y = row >= 0 ? previous.y + (previous.h * (row - 1.53)) / 6 : previous.y
    if (age >= 211 && age < 760) {
      sparkle(c, previous.x, y, age - 211, min(f.w, f.h) * 0.12, 523)
      const v = (age - 211) / 549
      const cy = max(17, y - 21 - v * 27)
      c.save()
      c.globalAlpha = 1 - v * v * v
      panel(c, previous.x, cy, 46, 28, dark, 14, faceColor[last.i])
      text(c, '+' + last.points, previous.x, cy, 40, 23, gold)
      c.restore()
    }
  }
  roster(f)
  cue(f, focus, held, invalid)
}
