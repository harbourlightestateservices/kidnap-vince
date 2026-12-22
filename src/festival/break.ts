import {
  countFor,
  instructions,
  nextBeat,
  signs,
  spaTarget,
  outcome,
  type BreakState,
} from '../../shared/festival/break'
import type { GameView, ViewFrame } from './view'
import { CounterScene } from './counter-scene'
import { sessionFor } from '../../shared/visits'

type Button = { x: number; y: number; w: number; h: number; i: number }
const inks = ['#ffcd53', '#57e1c2', '#ff846a']
const cream = '#fff1d2',
  navy = '#0d2537',
  mint = inks[1],
  gold = inks[0]
export function brush(c: CanvasRenderingContext2D) {
  const box = (x: number, y: number, w: number, h: number, r: number, color: string) => {
    c.fillStyle = color
    c.beginPath()
    c.roundRect(x, y, Math.max(0, w), Math.max(0, h), r)
    c.fill()
  }
  const disk = (x: number, y: number, r: number, color: string) => {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, Math.max(0, r), 0, Math.PI * 2)
    c.fill()
  }
  const label = (
    v: string,
    x: number,
    y: number,
    size: number,
    color = cream,
    width = 1000,
    sans = false,
  ) => {
    c.fillStyle = color
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '900 ' + size + 'px "' + (sans ? 'Nunito Sans' : 'Barlow Condensed') + '", sans-serif'
    c.fillText(v, x, y, width)
  }
  function medal(x: number, y: number, r: number, k: number, mode: number) {
    c.save()
    c.translate(x, y)
    c.scale(r / 40, r / 40)
    const accent = inks[k]
    if (mode === 0) {
      c.strokeStyle = '#d8f8f5'
      c.lineWidth = 5
      c.beginPath()
      c.roundRect(10, -16, 19, 34, 7)
      c.stroke()
      box(-23, -25, 41, 54, 7, '#dffbf9')
      box(-19, -20, 33, 42, 4, ['#e08e28', '#622f20', '#e26153'][k])
      box(-16, -17, 6, 36, 4, '#ffffff70')
      for (let j = 0; j < 4; j++) disk(-16 + j * 9, -20 - (j % 2) * 4, 8, '#fff3d8')
      for (let j = 0; j < 5; j++) disk(-9 + ((j * 9) % 21), -8 + 5 * j, 1.4, '#fff8e5')
    } else if (mode === 2) {
      c.rotate(-0.88)
      box(-36, -9, 72, 18, 9, '#4e2c23')
      box(-34, -8, 68, 12, 6, '#a95f38')
      box(-29, -6, 54, 2, 1, '#fab771')
      box(-17, -10, 18, 20, 1, accent)
      box(-14, -10, 1.5, 20, 1, navy)
      box(-5, -10, 1.5, 20, 1, navy)
      disk(-8, 0, 5, navy)
      disk(-8, 0, 3, accent)
    } else if (mode === 1) {
      if (k === 0) {
        for (let j = 0; j < 3; j++) {
          box(-28, -2, 56, 4, 2, '#80dfff')
          c.rotate(Math.PI / 3)
        }
        disk(0, 0, 6, cream)
      } else if (k === 1) {
        for (let j = 0; j < 2; j++) box(-18 + 22 * j, -19, 12, 38, 3, mint)
      } else {
        disk(0, 0, 13, gold)
        for (let j = 0; j < 8; j++) {
          box(-2, 19, 4, 11, 3, '#ff8057')
          c.rotate(Math.PI / 4)
        }
      }
    } else if (mode === 3) {
      label(['⚓', '★', '♛'][k], 0, 2, 50, accent, 70)
    } else if (mode === 4) {
      for (let j = 0; j <= k; j++) {
        disk((j - k / 2) * 20 - 5, 14, 7, accent)
        box((j - k / 2) * 20, -20, 4, 35, 2, accent)
        box((j - k / 2) * 20, -20, 13, 6, 3, accent)
      }
    } else {
      c.strokeStyle = accent
      c.lineWidth = 6
      c.lineCap = 'round'
      c.lineJoin = 'round'
      disk(0, -13, 10, accent)
      box(-10, 0, 20, 26, 10, accent)
      for (const dir of [-1, 1]) {
        c.beginPath()
        c.moveTo(0, 5)
        c.lineTo(dir * 22, k === 0 ? 4 : k === 1 ? -12 : 15)
        c.lineTo(dir * (k === 2 ? 10 : 24), k === 2 ? -2 : -17)
        c.stroke()
      }
      if (k === 2) label('♥', 19, -18, 26, '#ff7e90')
    }
    c.restore()
  }
  return { disk, box, label, medal }
}

export default function create(): GameView<BreakState> {
  let scene: CounterScene | undefined,
    buttons: Button[] = [],
    blink = 0,
    selected = -1,
    pressed = -1
  const press = (f: ViewFrame<BreakState>, k: number) => {
    if (k < 0 || !buttons.some((b) => b.i === k)) return
    f.send(String(k))
    f.sound('tap')
    selected = k
    pressed = f.time
  }
  return {
    how: ['', ''],
    dispose() {
      scene?.dispose()
    },
    key(f, code, down) {
      if (!down) return
      const i = Number(code.match(/^(?:Digit|Numpad)([1-6])$/)?.[1] ?? 0) - 1
      press(f, i)
    },
    pointer(f, p) {
      if (p.type !== 'down') return
      const b = buttons.find((b) => p.x >= b.x && p.y >= b.y && p.x <= b.x + b.w && p.y <= b.y + b.h)
      if (b) press(f, b.i)
    },
    draw(f) {
      const { ctx: c, w, h, time: t } = f,
        d = f.event.data,
        m = d.mode
      this.how = instructions[m] as [string, string]
      const { box, label, disk, medal } = brush(c)
      const short = h < 395,
        small = w < 510
      const i =
        f.me < 0
          ? Math.max(
              0,
              f.s.players.findIndex((p) => !p.caught && !p.passed),
            )
          : f.me
      const b = d.crew[i],
        count = countFor(m),
        n = b.step,
        done = b.step >= count
      const beat = nextBeat(m, n),
        sym = d.pattern[n] ?? 0
      const flash = t > 0 && Math.abs(b.blink) > t
      if (blink !== b.blink) {
        if (t > 0) f.sound(b.blink > 0 ? 'good' : 'bad')
        blink = b.blink
      }
      scene ??= new CounterScene(m + 16)
      scene.draw(f, n, b.level, t - pressed < 344 ? selected : -1)
      const pad = Math.max(7, Math.min(24, w * 0.023)),
        mid = w / 2
      const width = Math.min(660, w - pad * 2),
        x = mid - width / 2
      const head = short ? 36 : Math.min(64, h * 0.115)
      box(x, 9, width, head - 6, 12, '#0c2134ec')
      const score = b.hits + ' / ' + count
      label(score, x + (small ? 34 : 50), head * 0.5 + 6, short ? 16 : 21, mint, 68)
      const prize = outcome[m],
        crew = small ? [] : (f.s.world?.city && sessionFor(f.s.world.city, i)?.members) || [i]
      label(
        'PERFECT   ·   ' + prize.toUpperCase(),
        x + width * (small ? 0.62 : 0.45),
        head * 0.5 + 6,
        short ? 13 : 17,
        gold,
        width * (small ? 0.62 : 0.5),
      )
      if (!small)
        crew.forEach((j, index) => {
          const q = d.crew[j],
            xx = x + width - 17 - (crew.length - 1 - index) * 24
          f.face(j, xx, head * 0.5 + 4, short ? 8 : 11)
          if (!short) {
            box(xx - 9, head - 7, 18, 3, 1, '#fff3')
            box(xx - 9, head - 7, (18 * q.hits) / count, 3, 1, mint)
          }
        })
      const offset = head + 11
      const low = h - pad,
        foot = m === 3 ? Math.min(h * 0.49, 294) : Math.min(short ? 64 : 102, h * 0.205)
      const bottom = low - foot,
        hCard = Math.max(28, Math.min(m === 3 ? 54 : short ? 97 : 185, (bottom - offset) * 0.51))
      const center = offset + hCard * 0.49
      const r = Math.max(20, Math.min(hCard * 0.24, width * 0.125, 72))
      const y = center
      const maxWidth = m === 0 ? Math.min(528, width) : m === 1 ? width : Math.min(580, width)
      const panel = mid - maxWidth / 2
      const barY = bottom - (short ? 18 : 29)
      if (m !== 3) box(panel, offset, maxWidth, hCard, 13, '#102539cf')
      box(
        mid - Math.min(185, width * 0.44),
        barY - (short ? 15 : 21),
        Math.min(370, width * 0.88),
        short ? 28 : 41,
        11,
        '#102539ec',
      )
      let callout = ''
      if (done) callout = b.hits === count && !b.misses ? 'Flawless!' : 'Order complete'
      else if (m === 0) {
        label('NEXT  ORDER', mid, y - r * 1.14, short ? 13 : 18, gold)
        medal(mid, y, r, sym, 0)
        for (const dir of [-1, 1]) {
          disk(mid + dir * maxWidth * 0.33, y, r * 0.72, '#fff1')
          f.face((i + n + 1 + (dir + 1)) % 6, mid + dir * maxWidth * 0.33, y, r * 0.56)
        }
        callout = 'Serve ' + signs[0][sym]
      } else if (m === 1) {
        const reach = width * 0.79,
          start = mid - reach / 2
        const position = spaTarget(sym, t),
          heat = start + b.level * reach
        const band = 0.215
        const meter = c.createLinearGradient(start, 0, start + reach, 0)
        meter.addColorStop(0, '#75cbfc')
        meter.addColorStop(1, '#ff6d58')
        const y1 = y - (short ? 8 : 16)
        label(
          'BELL IN ' + (Math.max(0, beat - t) / 1000).toFixed(1) + 's',
          mid,
          y1 - (short ? 23 : 34),
          short ? 14 : 21,
        )
        box(start, y1 - 6, reach, 12, 6, '#36566b')
        c.fillStyle = meter
        c.fillRect(start, y1 - 5, reach, 10)
        box(start + (position - band) * reach, y1 - 11, reach * band * 2, 22, 6, mint)
        disk(heat, y1, 12, navy)
        disk(heat, y1, 8, cream)
        label('Adjust before each bell', mid, y1 + (short ? 24 : 37), short ? 14 : 18, gold)
        callout = 'Keep the dot in mint'
      } else if (m === 2) {
        const group = Math.floor(n / 3) * 3,
          shown = t < beat
        for (let j = 0; j < 3; j++) {
          const xx = mid + maxWidth * 0.27 * (j - 1)
          box(xx - r, y - r, r * 2, r * 2, 10, group + j === n && !shown ? '#eac34c70' : '#ffffff16')
          if (shown || group + j < n) medal(xx, y, r * 0.86, d.pattern[group + j], 2)
          else label(group + j === n ? '?' : '·', xx, y, r * 0.9)
        }
        callout = shown ? 'Remember the bands' : 'Pack band ' + ((n % 3) + 1) + ' of 3'
      } else if (m === 3) {
        callout = t < 2400 ? 'Remember the pairs' : 'Match the cards'
      } else if (m === 4) {
        const end = mid - width * 0.28,
          len = width * 0.6
        const line = c.createLinearGradient(end, 0, end + len, 0)
        line.addColorStop(0, mint)
        line.addColorStop(1, '#ffffff20')
        c.fillStyle = line
        c.fillRect(end, y - 1, len, 2)
        disk(end, y, r * 0.69, mint)
        disk(end, y, r * 0.55, navy)
        for (let j = n; j < Math.min(n + 2, count); j++) {
          const off = (nextBeat(m, j) - t) / 3250
          if (off > 1) continue
          const hit = end + len * off
          disk(hit, y, r * 0.455, '#0c2134')
          medal(hit, y, r * 0.5, d.pattern[j], 4)
        }
        const on = Math.abs(beat - t) < 430
        callout = on ? 'Sing ' + signs[m][sym] + '!' : signs[m][sym] + ' on the ring'
      } else {
        const show = t > beat - 2470
        const radius = r * 0.67
        for (const dir of [-1, 1]) {
          const xx = mid + dir * width * 0.234
          const k = dir < 0 ? sym : b.selected
          if (k >= 0 && show) medal(xx, y + radius * 0.32, radius * 1.2, k, 5)
          f.face(dir < 0 ? 5 : i, xx, y - radius * 0.35, radius * 0.55)
        }
        if (show) label(((beat - t) / 1000).toFixed(1), mid, y, r * 0.6, gold)
        callout = show ? 'Copy ' + signs[m][sym] : 'Next photo…'
      }
      if (done && m !== 3) {
        f.face(i, mid, y - r * 0.27, r * 0.86)
      }
      label(
        flash ? (b.blink > 0 ? 'Nicely done!' : 'Missed!') : callout,
        mid,
        barY,
        short ? 16 : Math.max(17, Math.min(24, w * 0.05)),
        flash ? (b.blink > 0 ? mint : inks[2]) : cream,
        width * 0.9,
      )
      buttons = []
      const gap = 9,
        bw = (width - 2 * gap) / 3,
        bh = m === 3 ? (foot - gap) * 0.5 : foot
      for (let j = 0; j < (m === 3 ? 6 : 3); j++) {
        const left = x + (j % 3) * (bw + gap),
          yy = bottom + Math.floor(j / 3) * (bh + gap)
        const xx = left + bw / 2,
          ym = yy + bh / 2,
          card = m === 3
        const k = card ? d.cards[j] : j
        const picked = b.selected === j && [1, 3, 5].includes(m)
        const cleared = card && !!(b.cleared & (1 << j))
        const back = card && t >= 2400 && !cleared && !picked && b.pair !== j
        const fill = cleared ? '#19484a' : picked ? '#315a5d' : back ? '#2c5773' : navy
        box(left, yy + 3, bw, bh - 2, 12, '#0004')
        box(left, yy, bw, bh - 3, 12, picked ? mint : back ? '#77b8d5' : cleared ? '#63d9b5' : '#ffffff65')
        box(left + 2, yy + 2, bw - 4, bh - 7, 11, fill)
        if (!done) buttons.push({ i: j, x: left, y: yy, w: bw, h: bh })
        const rr = Math.min(42, bh * 0.315, bw * 0.3)
        if (back) {
          label('?', xx, ym - 2, rr * 1.4, gold)
          for (let k of [-1, 1]) disk(xx + k * bw * 0.31, ym, 2.5, '#f7eacb7a')
        } else {
          medal(xx, ym - (card ? 0 : bh * 0.13), rr, k, m)
          if (!card)
            label(
              signs[m][k],
              xx,
              yy + bh * 0.765,
              Math.max(13, Math.min(20, bh * 0.225)),
              cream,
              bw * 0.8,
              true,
            )
        }
        if (!f.touch) {
          box(left + 5, yy + 5, 19, 19, 5, '#091820c0')
          label(String(j + 1), left + 14, yy + 15, 13)
        }
      }
    },
  }
}
