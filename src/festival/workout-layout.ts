import { plans } from '../../shared/festival/workout-rules'
import { clamp } from '../../shared/festival/sports-rules'

const { min, max } = Math

export function menuLayout(w: number, h: number, unlocked = false) {
  const choices = unlocked ? plans : plans.filter((plan) => plan !== 'pro')
  const stack = (w < 660 || w < 0.956 * h) && h > 424
  const small = h < 430
  const gap = clamp(min(w, h) * 0.019, 7, 16)
  const width = min(w - 2 * gap, stack ? 534 : 1112)
  const height = stack ? clamp(h * 0.13, 60, 104) : clamp(h * 0.211, 82, 157)
  const bw = stack ? (width - gap) / 2 : (width - gap * (choices.length - 1)) / choices.length
  const footer = small ? 26 : stack ? 45 : 52
  const y = h - footer - height / 2
  const cards = choices.map((plan, i) => ({
    plan,
    w: stack && !unlocked && i === 4 ? width : bw,
    h: height,
    x:
      w / 2 +
      (stack ? (!unlocked && i === 4 ? 0 : (i % 2) - 0.5) : i - (choices.length - 1) / 2) * (bw + gap),
    y: y - (stack ? 2 - Math.floor(i / 2) : 0) * (gap + height),
  }))
  return { stack, small, gap, cards, footer, top: cards[0].y - height / 2 }
}

export function hudLayout(w: number, h: number) {
  const compact = h < 440,
    narrow = w < 560
  const gap = clamp(min(w, h) * 0.024, 7, 18)
  const button = compact ? 48 : clamp(0.1 * h, 55, 76)
  const base = h - button / 2 - gap
  const head = compact ? 43 : narrow ? 56 : 66
  const dw = compact && w >= 470 ? min(182, w * 0.295) : min(212, w * 0.46 - gap)
  return { compact, narrow, gap, button, base, head, dw, top: gap + head, bottom: base - 0.5 * button }
}

// The lens looks straight at a vertical wall 3.04 m ahead. Its crosshair
// and hit tests share this projection even when a phone rotates mid-set.
export function wallProjection(w: number, h: number) {
  const scale = min(w / 3.65, h / 3.7)
  return { x: w / 2, y: h / 2 - 0.25 * scale, scale }
}

export function wallPoint(w: number, h: number, x: number, y: number) {
  const p = wallProjection(w, h)
  return { x: Math.round(((x - p.x) * 1000) / p.scale), y: Math.round(((p.y - y) * 1000) / p.scale) }
}
