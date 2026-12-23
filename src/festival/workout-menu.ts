import { choiceTime, planNames, type Plan } from '../../shared/festival/workout-rules'
import { aqua, cream, dark, gold, panel, text, type Brush } from './sports-hud'
import type { GymFrame } from './workout-scene'
import type { TrainingLog } from './workout-log'
import { menuLayout } from './workout-layout'

const coral = '#ff694a',
  teal = '#1e9b9f'
const hints: Record<Plan, string> = {
  box: 'Hit on the beat',
  bench: 'Balance the bar',
  row: 'Release in gold',
  wall: 'Lead the target',
  all: 'One set of each',
  pro: 'Only stars score',
}
const { min, max, PI } = Math

function icon(c: Brush, plan: Plan, x: number, y: number, size: number) {
  c.save()
  c.translate(x, y)
  c.scale(size / 92, size / 92)
  const bar = (x: number, y: number, w: number, h: number, color: string, r = 3, line = '') =>
    panel(c, x, y, w, h, color, r, line)
  const circle = (x: number, y: number, r: number, fill: string, stroke = '') =>
    bar(x, y, r * 2, r * 2, fill, r, stroke)
  const beam = (x: number, y: number, a: number, b: number, color: string, weight: number) => {
    c.strokeStyle = color
    c.lineWidth = weight
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(a, b)
    c.stroke()
  }
  if (plan === 'box') {
    c.rotate(0.309)
    bar(-1, -8, 54, 59, '#b92839', 23, dark)
    bar(0, -12, 49, 47, coral, 19)
    bar(-11, -24, 19, 6, '#ffca99', 3)
    bar(-23, -1, 21, 35, '#e54536', 10, dark)
    bar(1, 23, 45, 25, cream, 5, dark)
    bar(1, 23, 44, 15, '#31546c', 3)
    bar(1, 23, 16, 5, gold, 2)
  } else if (plan === 'bench') {
    c.rotate(-0.321)
    bar(0, 0, 93, 10, '#a2c1cc', 5, dark)
    bar(0, -2, 87, 2, cream)
    for (const side of [-1, 1]) {
      bar(side * 21, 0, 15, 58, '#eb4935', 5, dark)
      bar(side * 19, -2, 6, 48, coral, 3)
      bar(side * 35, 0, 12, 41, teal, 4, dark)
      bar(side * 33, -4, 5, 29, aqua, 2)
      bar(side * 9, 0, 4, 17, gold)
    }
  } else if (plan === 'row') {
    beam(-28, 24, 38, 24, cream, 5)
    for (const x of [-26, 32]) beam(x, 25, x, 33, '#afc9d8', 8)
    beam(-23, 16, -10, -21, teal, 9)
    beam(-13, -26, 1, -19, cream, 7)
    beam(-8, -6, 10, 1, cream, 3)
    beam(9, 4, 13, -3, gold, 6)
    bar(28, 15, 24, 11, coral, 4, dark)
    circle(-24, 2, 23, aqua, dark)
    circle(-24, 2, 17, '#213d59')
    for (let j = 0; j < 6; j++)
      beam(-24, 2, -24 + Math.cos((j * PI) / 3) * 13, 2 + Math.sin((j * PI) / 3) * 13, teal, 4)
    circle(-24, 2, 5, gold)
  } else if (plan === 'wall') {
    c.rotate(0.265)
    circle(0, 0, 34, '#ff762a', dark)
    c.beginPath()
    c.arc(0, 0, 33, 0, 2 * PI)
    c.clip()
    for (const side of [-1, 1]) {
      c.strokeStyle = '#ac3530'
      c.lineWidth = 4
      c.beginPath()
      c.ellipse(0, 0, side < 0 ? 15 : 28, 36, 0, 0, 2 * PI)
      c.stroke()
    }
    bar(0, 0, 72, 27, dark)
    text(c, '6 KG', 0, 0, 46, 20, cream)
  } else if (plan === 'pro') {
    for (const s of [-1, 1]) beam(s * 9, 2, s * 21, 35, coral, 16)
    circle(0, -6, 32, gold, dark)
    circle(0, -6, 25, dark)
    text(c, '★', 0, -5, 46, 39, gold)
  } else {
    circle(0, 0, 35, dark)
    c.fillStyle = gold
    c.beginPath()
    c.moveTo(6, -32)
    c.lineTo(-19, 5)
    c.lineTo(-3, 5)
    c.lineTo(-6, 31)
    c.lineTo(19, -7)
    c.lineTo(3, -7)
    c.fill()
    for (const s of [-1, 1]) beam(s * 33, -19, s * 39, -7, dark, 4)
  }
  c.restore()
}

export function workoutMenu(f: GymFrame, index: number, best: number, log?: TrainingLog) {
  if (f.event.elapsed < 0) return
  const { w, h, ctx: c } = f
  const d = f.event.data,
    p = d.players[index]
  const { stack, small, cards, footer, top } = menuLayout(w, h, log?.unlocked || p.plan === 'pro')
  const m = w / 2
  const gradient = c.createLinearGradient(0, max(0, top - (small ? 102 : 202)), 0, h)
  gradient.addColorStop(0, '#07192900')
  gradient.addColorStop(0.43, '#071929dc')
  gradient.addColorStop(1, '#071929ff')
  c.fillStyle = gradient
  c.fillRect(0, 0, w, h)
  const members = d.players.filter((_, i) => d.mask & (1 << i))
  const ready = members.filter((a) => a.plan).length
  const seconds = Math.max(0, Math.ceil((choiceTime - f.time) / 1000))
  const size = small ? 26 : stack ? 36 : 48
  c.save()
  c.shadowColor = '#071929'
  c.shadowBlur = 6
  text(c, index === f.me ? 'CHOOSE YOUR WORKOUT' : 'WATCHING', m, top - size * 2.24, w - 18, size, cream)
  text(
    c,
    '4 sets    /    60 to clear    /    90 for gold',
    m,
    top - size * 1.32,
    w - 23,
    small ? 13 : stack ? 15 : 18,
    aqua,
    true,
  )
  const progress =
    index !== f.me
      ? p.plan
        ? planNames[p.plan]
        : 'Choosing a workout…'
      : log?.unlocked
        ? 'Pro circuit  ·  Only starred moves score'
        : 'Earn a star in each exercise to unlock Pro  ·  ' + (log?.trained ?? 0) + '/4'
  text(c, progress, m, top - size * 0.62, w - 18, small ? 12 : stack ? 14 : 16, gold, true)
  c.restore()
  for (const [i, r] of cards.entries()) {
    const { x, y, w: bw, h: bh, plan } = r
    const all = plan === 'all',
      pro = plan === 'pro',
      chosen = plan === p.plan
    const key = String(i + 1),
      bright = all || chosen
    const fill = chosen ? aqua : all ? gold : pro ? '#522838' : '#15374e'
    const line = chosen ? cream : all || pro ? '#ffe89d' : '#54758b'
    const title = bright ? dark : cream
    const base = y + bh / 2
    const radius = small ? 11 : 16
    panel(c, x, y + 4, bw, bh, '#020e1d', radius)
    panel(c, x, y, bw, bh, fill, radius, line)
    const horizontal = (stack && bw > 220) || (!stack && small && bw > 186)
    const iconSize = horizontal ? min(74, bh * 0.77) : min(81, bh * 0.5)
    const left = x - bw / 2
    const tx = horizontal ? x + iconSize * 0.328 : x
    const tw = horizontal ? bw - iconSize - 18 : bw - 16
    const iy = horizontal ? y : y - bh * 0.202
    const titleSize = min(30, max(16, bh * (stack ? 0.247 : 0.206)))
    icon(c, plan, horizontal ? left + iconSize * 0.635 : x, iy, iconSize)
    text(
      c,
      planNames[plan].toUpperCase(),
      tx,
      horizontal ? y - bh * 0.106 : base - bh * 0.301,
      tw,
      titleSize,
      title,
    )
    const record = log?.best[plan]
    text(
      c,
      record ? 'Best ' + record : hints[plan],
      tx,
      horizontal ? y + bh * 0.153 : base - bh * 0.129,
      tw,
      min(16, max(11, bh * (stack ? 0.146 : 0.111))),
      bright ? dark : pro ? gold : '#a5e6e7',
      true,
    )
    const stars = plan !== 'all' && plan !== 'pro' ? log?.form[plan] : 0
    if (stars) {
      const size = min(22, max(16, bh * 0.2))
      const sx = left + bw - size * 0.98,
        sy = y - bh / 2 + size * 0.75
      panel(c, sx, sy, 1.5 * size, size, dark, 5)
      text(c, '★' + stars, sx, sy, size * 1.3, size * 0.7, gold)
    }
    if (!f.touch && bw > 94) {
      const k = min(24, bh * 0.225),
        kx = left + k * 0.844,
        ky = y - bh / 2 + k * 0.816
      panel(c, kx, ky, k, k, bright ? dark : '#081f33', 5)
      text(c, key, kx, ky, k, k * 0.719, bright ? fill : gold)
    }
  }
  const notice =
    members.length > 1
      ? ready + ' / ' + members.length + ' ready   ·   Starts in ' + seconds + 's'
      : 'Full circuit starts in ' + seconds + 's'
  text(
    c,
    notice + (best ? '    ·    Best ' + best : ''),
    m,
    h - footer * 0.435,
    w - 16,
    small ? 12 : 14,
    cream,
    true,
  )
}
