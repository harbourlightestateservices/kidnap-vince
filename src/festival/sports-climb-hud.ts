import { keys as gameKeys } from '../bindings'
import {
  afterGrip,
  braceTime,
  clipGain,
  climbingRoute,
  dropSize,
  gripGain,
  jumpCost,
  rating,
  shakeGain,
  stamina,
  steep,
  summit,
  type Climber,
} from '../../shared/festival/sports-rules'
import type { Frame } from './sports-art'
import { action, aqua, badge, cream, dark, deep, gold, loading, panel, text, warn } from './sports-hud'
import { climbLayout } from './sports-climb-input'
import { climbActionAt } from './climb-guide'

export const ropeBlue = '#99daff'
type Row = ReturnType<typeof climbingRoute>
type Box = ReturnType<typeof climbLayout>

function actionState(p: Climber) {
  if (p.fall === 'sliding') return 'SLIP!'
  if (p.fall === 'caught' || p.fall === 'clipped') return 'SAFE'
  if (p.feedback === 'shake') return 'REST'
  return p.miss > p.held ? 'RESET' : 'PULL'
}
function meter(f: Frame, p: Climber, box: Box, row: Row, busy: boolean) {
  const { w, side, meterW: width, meterH: h, meterY: y, shakeW, shakeX } = box
  const c = f.ctx
  const energy = stamina(p)
  const cost = jumpCost(p, row)
  const fill = energy < cost ? warn : energy < 30 ? gold : aqua
  const left = (w - width) / 2,
    space = side ? width : width - shakeW
  const track = side ? width - 20 : space * 0.54 - 13
  const cx = side ? shakeX : left + 9 + track / 2
  const barY = side ? y - 80 : y,
    labelY = side ? y - 40 : y
  panel(c, side ? shakeX : w / 2, labelY, width, side ? h + 80 : h, deep)
  text(c, 'STAMINA  ' + energy, cx, barY - 6, track, h * 0.39, fill)
  loading(c, cx, barY + 8, track, 6, energy / 100, fill)
  // The notch marks what this particular jump costs, including a long traverse.
  if (cost) panel(c, cx + track * (cost / 100 - 0.5), barY + 8, 2, 10, cream)
  const mark = side ? shakeX : left + space * 0.77
  const labelW = side ? width - 12 : space * 0.43
  const tall = row.steep && !p.clipped
  const status = p.clipped
    ? 'CLIPPED'
    : tall
      ? 'STEEP'
      : row.clip >= 0
        ? 'CLIP NOW'
        : row.next
          ? 'CLIP IN'
          : 'TOP IN'
  const detail = p.clipped
    ? '1 save'
    : tall
      ? '1 m fall'
      : row.clip >= 0
        ? '1 save'
        : ((row.next ?? summit) - p.height) / 2 + ' m'
  text(c, status, mark, labelY - 7, labelW, h * 0.37, tall ? gold : ropeBlue)
  text(c, detail, mark, labelY + 8, labelW, h * 0.27, cream, true)
  if (busy || energy === 100 || f.me < 0) {
    text(c, busy ? actionState(p) : energy === 100 ? 'FULL' : 'WATCH', shakeX, y, shakeW - 8, h * 0.35, cream)
  } else {
    const gain = Math.min(100 - energy, shakeGain)
    const key = f.touch ? '' : gameKeys.prompt('E · ')
    action(c, shakeX, y, shakeW, h, 'SHAKE', key + '+' + gain, energy < cost ? gold : ropeBlue)
  }
}

function feedback(p: Climber) {
  if (p.height >= summit) return 'Summit!  ' + rating(p) + ' pts'
  if (p.feedback === 'shake') return 'Shaking out · ' + stamina(p) + ' stamina'
  if (p.feedback === 'clip') return 'Clipped · one free catch'
  if (p.feedback === 'perfect') return 'Perfect!  +1 m · saved 5'
  if (p.feedback === 'double') return 'Double!  +1 m'
  if (p.feedback === 'steady') return steep(p.from) ? 'Steep pull · +0.5 m' : '+0.5 m'
  const reason =
    p.feedback === 'early'
      ? 'Early'
      : p.feedback === 'late'
        ? 'Late'
        : p.feedback === 'spent'
          ? 'Tired'
          : 'Loose hold'
  if (p.fall === 'caught') return reason + ' · rope caught!'
  if (p.fall === 'clipped') return reason + ' · clip saved you'
  if (p.fall === 'dropped') return reason + ' · −' + (p.from - p.height) / 2 + ' m'
  if (p.fall === 'sliding') return reason + ' · save ' + dropSize(p.from) / 2 + ' m'
  return reason + (p.feedback === 'spent' ? ' · try SHAKE' : ' · try GRIP')
}

function result(f: Frame, p: Climber, box: Box) {
  const { w, base, button, catchW, flat } = box
  const c = f.ctx
  if (p.fall === 'sliding') {
    const title = f.touch ? 'CATCH ROPE' : gameKeys.prompt('E · CATCH ROPE')
    action(c, w / 2, base, catchW, button, title, feedback(p), gold)
    loading(c, w / 2, base - button / 2 + 5, catchW - 24, 4, 1 - (f.time - p.miss) / braceTime, dark)
    return
  }
  const top = p.height >= summit
  const start = climbActionAt(p)
  const missed = start === p.miss && p.fall !== 'clipped' && p.fall !== 'caught'
  const color =
    top || p.feedback === 'perfect' ? gold : missed ? warn : p.feedback === 'clip' ? ropeBlue : aqua
  badge(c, feedback(p), w / 2, base - 6, catchW, flat ? 30 : 40, color, dark)
  if (!top) {
    const y = base + (flat ? 14 : 20)
    panel(c, w / 2, y, catchW, 10, dark)
    loading(c, w / 2, y, catchW - 10, 4, (f.time - start) / Math.max(1, p.wait - start))
  }
}

function hint(f: Frame, p: Climber, row: Row, tired: boolean) {
  if (!p.height) return f.touch ? 'Tap GRIP or wait for GO!' : gameKeys.prompt('Use A, S, D or click a hold')
  if (row.clip >= 0)
    return p.clipped ? 'Clips refill stamina · saves don’t stack' : 'CLIP gives stamina and one catch'
  const line = afterGrip(f.event.data.seed, p, row)
  if (line && stamina(p) + gripGain(row) >= line.cost)
    return 'After GRIP · ' + ['left', 'middle', 'right'][line.lane] + ' jump costs ' + line.cost
  if (tired) return 'Too tired to jump · SHAKE or GRIP'
  if (row.steep) return 'Steep · a slip costs 1 m'
  if (Math.abs(p.column - row.fast) === 2) return 'Long reach · jumps cost 8 more'
  if (!p.doubles && p.height < 5) return 'Hit gold to save 5 stamina'
  return ''
}

export function climbHud(f: Frame, p: Climber, row: Row, on: boolean, busy: boolean, box: Box) {
  const { w, h, gap, base, button, meterH, meterY, high } = box
  const top = p.height >= summit
  if (!top) meter(f, p, box, row, busy)
  if (top || busy) return result(f, p, box)
  const cost = jumpCost(p, row),
    tired = cost > stamina(p)
  const tip = hint(f, p, row, tired)
  const tipY = Math.min(h * 0.584, (high ? base - button / 2 : meterY - meterH / 2) - 22)
  if (tip && f.time > 380 && h > 450 && tipY > h * 0.5 + 34 && f.me >= 0)
    badge(f.ctx, tip, w / 2, tipY, Math.min(w - 2 * gap, 299), 28, deep, tired ? gold : cream)
  for (let j = 0; j < 3; j++) {
    const safe = j === row.steady,
      quick = j === row.fast,
      clip = j === row.clip
    const color = clip ? ropeBlue : safe || (quick && on) ? aqua : quick ? (tired ? warn : gold) : deep
    const label = clip ? 'CLIP' : safe ? 'GRIP' : quick ? (tired ? 'TIRED' : on ? 'GO!' : 'WAIT') : '×'
    const key = f.touch ? '' : gameKeys.prompt(['A · ', 'S · ', 'D · '][j])
    const gain = Math.min(100 - stamina(p), clip ? clipGain : gripGain(row))
    const sub =
      quick && cost
        ? '1 m · −' + cost
        : safe || clip || quick
          ? '0.5 m' + (gain ? ' · +' + gain : '')
          : 'Loose'
    action(f.ctx, (w * (j + 0.5)) / 3, base, box.laneW, button, label, key + sub, color)
  }
}
