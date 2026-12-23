import { keys as gameKeys } from '../bindings'
import { cap, entries } from '../../shared/festival/park-layout'
import type { ParkState } from '../../shared/festival/skate'
import type { ViewFrame } from './view'
import { panel, text, cream, aqua, gold, deep, dark, type Brush } from './sports-hud'

type Frame = ViewFrame<ParkState>
type Button = {
  x: number
  y: number
  w: number
  h: number
  label: string
  key: string
  hot?: boolean
  sub?: string
}
export const inside = (a: Button, p: { x: number; y: number }) =>
  Math.abs(p.x - a.x) <= a.w * 0.5 && Math.abs(p.y - a.y) <= a.h * 0.5
export const drawButton = (c: Brush, b: Button) => {
  const { x, y, w, h, label, hot } = b
  panel(c, x, y, w, h, hot ? gold : deep, 10, hot ? dark : '#ffffff68')
  const two = b.sub && h >= 41
  text(c, label, x, y - (two ? 8 : 0), w - 9, cap(h * 0.351, 12, 17), hot ? dark : cream, true)
  if (two) text(c, b.sub!, x, y + 10, w - 12, 12, hot ? dark : aqua, true)
}
export function buttons(f: Frame) {
  const { w, h, touch } = f,
    flat = h < 393
  const margin = cap(Math.min(w, h) * 0.022, 7, 16)
  const span = cap((w - 82 - margin * 2) * 0.29, 61, 103)
  const y = margin + (flat ? 22 : 24)
  const left = w - 73 - margin
  const r = Math.max(42, Math.min(77, (w - 114) * 0.216, h * 0.189))
  const bottom = h - r - Math.min(30, margin * 1.6)
  const pad = { x: w - r - margin * 1.53, y: bottom, r }
  const steer = { x: r + margin * 1.53, y: bottom, r }
  const top: Button[] = [
    {
      x: left - span * 0.5,
      y,
      w: span - 3,
      h: flat ? 41 : 46,
      key: 'book',
      label: touch ? 'Tricks' : gameKeys.prompt('H  Tricks'),
    },
    {
      x: left - span * 1.5 - 4,
      y,
      w: span - 3,
      h: flat ? 41 : 46,
      key: 'map',
      label: touch ? 'Spots' : gameKeys.prompt('Q  Spots'),
    },
  ]
  const holdW = cap(w - 4 * r - 4 * margin - 10, 64, 92)
  const adj = touch && w < 530
  const hor = adj ? w * 0.5 : pad.x - pad.r - holdW / 2 - 19
  const yy = adj ? bottom : h - margin - 56
  const hold: Button[] = [
    { x: hor, y: yy - 24, w: holdW, h: 44, key: 'grab', label: touch ? 'Grab' : gameKeys.prompt('E  Grab') },
    {
      x: hor,
      y: yy + 25,
      w: holdW,
      h: 44,
      key: 'manual',
      label: touch ? 'Manual' : gameKeys.prompt('M  Manual'),
    },
  ]
  return { top, pad, steer, margin, flat, hold, scoreWidth: Math.min(288, left - span * 2 - 2 * margin - 9) }
}

const tricks = [
  ['Ollie', 'Tap • hold longer for height', 'Space'],
  ['Kickflip / Heel', 'Sweep ↖ or ↗', 'J / K'],
  ['Pop / Front shuv', 'Flick ← or →', 'L / O'],
  ['Varial / Hardflip', 'Scoop ↓ ← ↑ or ↓ → ↑', 'U / Y'],
  ['Tre flip / Laser', 'Scoop ↓ ← ↗ or ↓ → ↖', 'T / G'],
  ['Double flips', 'Kick or heel twice in the air', 'JJ / KK'],
  ['Nollies', 'Start ↑ then flick down', 'Hold N'],
]
const riding = [
  ['Push / brake', 'Left pad up / down', 'W / S'],
  ['Pump', 'Release • push again at the bottom', 'Tap W'],
  ['Carve / spin', 'Steer • let go at 180°', 'A / D'],
  ['Indy / Melon', 'Hold Grab • steer left for Melon', 'E'],
  ['Nose / tail grab', 'Grab + push or brake', 'E + W/S'],
  ['Clean catch', 'Release grab just before landing', 'Let go E'],
  ['50-50', 'Land along a rail or ledge', 'Auto'],
  ['Boardslide', 'Turn across rail in the air', 'A / D'],
  ['Nosegrind / 5-0', 'Grab on rail entry • brake for 5-0', 'E / E+S'],
  ['Manual', 'Hold • steer to balance', 'M'],
]
const lines = [
  ['Late flip', 'Pop first • flick again on the way up', 'Space, J'],
  ['Bigspin', 'Flick ← then turn right 180°', 'L + D'],
  ['Big flip', 'Varial then turn right 180°', 'U + D'],
  ['Switch', 'Land a 180° • next pop pays more', 'A / D'],
  ['Crooked grind', 'Brake as you land along a rail', 'S'],
  ['Nose / tailslide', 'Turn across a bar • Grab + ↑ or ↓', 'E + W/S'],
  ['Pop out', 'Balance, then pop near the end', 'Space'],
  ['Nose manual', 'Start Manual while braking', 'M + S'],
  ['Link tricks', 'Hold Manual to land on two wheels', 'M'],
]
const tips = [
  'Pop at the gold stripe',
  'Learn to grind',
  'Aim for the bar',
  'Pump, then grab',
  'Clear the gap',
  'Flip off the hip',
  'Try a late flip',
  'Load a high pop',
  'Balance and pop out',
  'Spin above the lip',
  'Clear both flights',
]
export const pages = ['book', 'riding', 'lines', 'map'] as const
export type Page = (typeof pages)[number] | ''
export function book(f: Frame, page: Page, render = true, cursor?: number) {
  const { w, h, ctx: c } = f
  const choices: Button[] = []
  if (!page) return choices
  const wide = w > 690,
    short = h < 413
  const bw = Math.min(w - 14, wide ? 694 : 526),
    bh = Math.min(h - 14, 593)
  const top = (h - bh) * 0.5,
    left = (w - bw) * 0.5
  const margin = short ? 8 : 12,
    inner = bw - 2 * margin
  const space = top < 60 ? Math.min(inner, w - 75 - left - margin) : inner
  const navW = (space - 48) / pages.length
  const small = w < 435
  const textSize = small ? 13 : short ? 13 : 15
  const bottom = top + bh - margin
  const base = top + margin + 48
  if (render) {
    panel(c, w / 2, h / 2, w, h, '#04101fa1', 1)
    panel(c, w / 2, h / 2, bw, bh, '#0c2034fa', 19, '#83b6c7')
  }
  for (const [j, key] of [...pages, 'close'].entries()) {
    choices.push({
      key,
      label: ['Flicks', 'Riding', 'Lines', 'Spots', '×'][j],
      x: left + margin + (key === 'close' ? space - 21 : navW * (j + 0.5)),
      y: top + margin + 19,
      w: key === 'close' ? 42 : navW - 6,
      h: 42,
      hot: page === key,
    })
  }
  if (page === 'map') {
    const cols = short ? 4 : 2,
      rows = Math.ceil((entries.length + 1) / cols)
    const cw = inner / cols,
      rh = (bottom - base - (short ? 0 : 65)) / rows
    const p = f.event.data.riders[f.me]
    for (let j = 0; j <= entries.length; j++) {
      const entry = entries[j],
        sel = j === (cursor ?? p?.reset)
      const label = entry ? j + 1 + '  ' + entry.name : f.touch ? 'Retry' : gameKeys.prompt('R  Retry')
      choices.push({
        key: entry ? 'spot:' + j : 'retry',
        label,
        sub: entry ? tips[j] : 'Restart this line',
        x: left + margin + ((j % cols) + 0.5) * cw,
        y: base + (Math.floor(j / cols) + 0.5) * rh,
        w: cw - 6,
        h: Math.min(58, rh - 6),
        hot: sel,
      })
    }
    if (render && !short) {
      text(
        c,
        f.touch ? 'Choose a line or retry your last spot' : '↑ ↓ Choose a spot   •   Enter to ride',
        w / 2,
        bottom - 35,
        inner,
        18,
        gold,
      )
      text(c, 'Points stay banked • current combo ends', w / 2, bottom - 13, inner, 13, cream, true)
    }
  } else if (render) {
    const list = page === 'book' ? tricks : page === 'lines' ? lines : riding
    const rh = (bottom - base - (short ? 0 : 84)) / list.length
    for (const [j, [trick, gesture, key]] of list.entries()) {
      const y = base + (j + 0.5) * rh
      if (j % 2 === 0) panel(c, w / 2, y, inner, rh - 1, '#233c50', 7)
      text(c, trick, left + margin + inner * 0.166, y, inner * 0.3, textSize + 1, aqua, true)
      const scale = f.touch ? 0.65 : 0.51
      text(
        c,
        gesture,
        left + margin + inner * (0.33 + scale * 0.5),
        y,
        inner * scale - 8,
        textSize,
        cream,
        true,
      )
      if (!f.touch)
        text(c, gameKeys.prompt(key), left + margin + inner * 0.921, y, inner * 0.142, textSize, gold, true)
    }
    if (!short) {
      const hint =
        page === 'book'
          ? 'Load the tail ↓ then sweep through the pad'
          : page === 'lines'
            ? 'Mix tricks and hit new spots for more points'
            : 'On rails, steer against the balance dot'
      text(c, hint, w / 2, bottom - 58, inner, 18, gold)
      text(
        c,
        page === 'book'
          ? 'Hold to pop higher • release to launch'
          : page === 'lines'
            ? 'Link within 3.65 s • a manual keeps the line alive'
            : 'Vary tricks and release grabs before landing',
        w / 2,
        bottom - 33,
        inner,
        13,
        cream,
        true,
      )
      text(
        c,
        f.s?.practicing ? 'Practice paused' : 'The run clock keeps moving',
        w / 2,
        bottom - 12,
        inner,
        12,
        '#adccdf',
        true,
      )
    }
  }
  if (render) for (const b of choices) drawButton(c, b)
  return choices
}
